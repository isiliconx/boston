import * as T from 'three';
import {ROAD_CAR_MODELS} from './bridge-traffic.js';
import {createRoadVehicleAssets,createVehicleBatch} from './road-vehicle-visuals.js';

// Street clips use the same formed sheet metal, lamps, inset glazing and
// rotating wheels as the train views. These shorter wheelbases fit the
// measured parking stalls and the original turning envelope. Import the
// visuals, never a rail position, traffic generator or shared clock.
const models=ROAD_CAR_MODELS.slice(0,3).map(m=>Object.freeze({...m,
 length:Math.min(4.49,m.length),width:Math.min(1.795,m.width)}));
const choices=[1,0,2,0,0,1,2,0,1,0,2];
const up=new T.Vector3(0,1,0);
export function streetFleet(group,cars,label,quality='medium'){
 const assets=createRoadVehicleAssets();
 const items=cars.map(({paint,parked},i)=>({model:models[choices[i%choices.length]],
  color:paint,parked:!!parked,live:false,position:new T.Vector3(),orientation:new T.Quaternion(),roll:0}));
 const groups=[];
 for(const parked of [true,false]){
  const set=items.filter(row=>row.parked===parked);
  if(!set.length)continue;
  const batch=createVehicleBatch(group,assets,set,{label:label+(parked?' · at curb':' · traffic'),
   quality,nearDistance:quality==='high'?84:58,showDistance:340,parked,projectLights:!parked&&quality!=='low'});
  for(const m of batch.root.children)if(m.geometry.attributes.vehBase)m.castShadow=m.receiveShadow=true;
  groups.push(batch);
 }
 const current=p=>p;
 function set(i,x,y,z,yaw,distance=0){
  const row=items[i];
  row.position.set(x,y,z);
  // District headings are +X forward. Vehicle meshes are -Z forward.
  row.orientation.setFromAxisAngle(up,yaw-Math.PI*.5);
  row.roll=row.parked?0:(distance/row.model.wheel)%(Math.PI*2);
  row.live=true;
 }
 function update({camera,night=0,rain=0}={}){
  assets.atmosphere(night,rain);
  for(const batch of groups)batch.update(current,camera?.position,true);
 }
 function dispose(){for(const batch of groups)batch.dispose();assets.dispose()}
 return {set,hide(i){if(items[i])items[i].live=false;},update,dispose};
}
