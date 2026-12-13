import * as T from 'three';
import {stationVisits} from './station-visits.js';
import {visitProfile} from './visit-profile.js';
import {fareOutlookLayout} from './farehall-outlook.js';
import {curbParking} from './farehall-curb.js';
import {createVehicleBatch} from './road-vehicle-visuals.js';
import {addBox} from './city-geometry.js';

// Use the same 2025 rows and vehicle poses on the way into a station as
// through the hall glazing. Do not copy the hall's vertical datum: tyre
// contacts belong on the running scene's own grade-adjusted surface.
export function stationRoadside(path,data,terrain,guard){
 const id=path?.route==='Green-D'?'river':path?.route==='Orange'?'welln':null;
 if(!id||!data?.tiles||!guard?.intersects)return null;
 const stop=path.stops.find(s=>s.parentId==='place-'+id);
 const option=stop&&stationVisits(path,stop).find(o=>o.entrance.id===(id==='river'?'door-river-estairs':'door-welln-busway'));
 if(!option)return null;
 const profile=visitProfile(option),layout=fareOutlookLayout({profile,option,data,quality:'medium'});
 if(!layout)return null;
 const {toWorld,entrance,axis,toLocal}=layout.frame;
 const ground=(x,z)=>terrain(...toWorld(x,z))+.079;
 const plan=curbParking(layout,profile,option,ground);
 const basis=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(-axis[0],-axis[1]));
 const cars=[];
 for(const c of plan.cars){
  const p=c.ride.position;
  const [x,z]=toWorld(p.x,p.z);
  const position=new T.Vector3(x,p.y,z),orientation=c.ride.orientation.clone().premultiply(basis);
  if(guard.intersects(position,orientation,c.model))continue;
  cars.push({position,orientation,model:c.model,color:c.color,live:true,roll:0});
 }
 // Reject both isolated trunks and larger billboard crowns in the bays.
 const footprints=plan.stalls.map(([x,z])=>toWorld(x,z));
 const occupied=(x,z,r)=>{
  if((x-entrance.x)**2+(z-entrance.z)**2>190**2)return false;
  return footprints.some(([u,v])=>(x-u)**2+(z-v)**2<(r+2.89)**2);
 };
 return {cars,plan,entrance,ground,toWorld,toLocal,occupied};
}

export function parkRoadside(group,bat,assets,site){
 const {cars,plan,ground,toWorld}=site;
 const ink=new T.Color(0x495058),paper=new T.Color(0xeee8cd),concrete=new T.Color(0x989282);
 const coating=new T.Color(0xaca9a2),stripe=new T.Color(0xf4ebc9);
 const pt=(x,z,h=0)=>{
  const [u,v]=toWorld(x,z);
  return [u,ground(x,z)+h,v];
 };
 for(const [x,z,u,v]of plan.stalls){
  const P=(a,b,h)=>pt(x+u*a-v*b,z+v*a+u*b,h);
  for(let j=-1;j<=0;j++){
   const a=j*2.634,b=a+2.634;
   const corners=[P(-1.357,a),P(1.357,a),P(1.357,b),P(-1.357,b)];
   bat.road.quad(...corners,[0,1,0],corners.map(([x,,z])=>[x*.147,z*.147]),coating);
   bat.paint.quad(P(1.261,a,.018),P(1.352,a,.018),P(1.352,b,.018),P(1.261,b,.018),[0,1,0],null,stripe);
  }
 }
 for(const [x,,z]of plan.lamps){
  addBox(bat.trim,...pt(x,z,-.24),.305,.972,.305,concrete);
  addBox(bat.trim,...pt(x,z),.122,5.96,.122,ink);
  for(const d of [-1,1]){
   addBox(bat.trim,...pt(x+d*.547,z,5.802),1.06,.075,.089,ink);
   addBox(bat.trim,...pt(x+d*.89,z,5.869),.652,.239,.477,ink);
   addBox(bat.bulbs,...pt(x+d*.89,z,5.738),.555,.045,.411,paper);
  }
 }
 const batch=createVehicleBatch(group,assets,cars,{quality:'low',parked:true,label:'Park and ride · fixed bays',showDistance:310});
 if(batch){
  batch.update(c=>c);
  batch.footprints=cars;
 }
 return batch;
}
