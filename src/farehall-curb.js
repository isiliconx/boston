import * as T from 'three';
import {project} from './geometry.js';
import {addBox,roadDist2} from './city-geometry.js';
import {hash} from './city-materials.js';
import {ROAD_CAR_MODELS} from './bridge-traffic.js';
import {createRoadVehicleAssets,createVehicleBatch,roadwayPaint} from './road-vehicle-visuals.js';
import {roadVehicleOverlaps,sweptCarHalfLength,sweptCarHalfWidth} from './road-traffic-clearance.js';

// Georectified against the MassGIS Spring 2025 ortho. (x, s) is right and
// forward in metres, from the official public entrance, not the camera.
// Each tuple marks a visible row of stalls, not specific parked vehicles.
const lots={
 'door-river-estairs':{
  rows:[[14.7,19.6,.202,27],[13.7,25.01,.202,27],[11.61,35.37,.205,28],[10.36,40.86,.205,28],[4.54,52.18,.217,31]],
  lights:[[24.2,8.4],[64.9,16.8],[48.57,28.97],[34.6,44.7],[73.4,48.8]],
  // Only the tree belts visible on the aerial. Individual crowns/heights
  // are illustrative, just as for missing canopy data in surveyed parks.
  trees:[[-66,34,-41,53,9,3.7],[-41,56,-35,146,12,3.2],[5,60,91,78,14,3.1],[-66,71,-75,141,11,3.4]],
  camber:.052
 },
 'door-welln-busway':{
  rows:[[25.3,5.8,1.176,25],[30.23,3.47,1.176,25],[41.6,1.32,1.176,25],[46.64,-1.25,1.176,25],
   [59,2.32,1.176,25],[64,0,1.176,25],[-10.78,118.65,1.176,10],[-5.61,116.42,1.176,10]],
  lights:[[25.27,20.68],[45.92,67.93],[42.04,17.04],[59.53,56.123],[-33.23,22.21],[-65.9,30.2]],
  trees:[],camber:.037
 }
};
const C=n=>new T.Color(n);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

function nearPath(frame,option){
 const points=option.path?.points?.map(([lon,lat])=>{
  const p=project(lon,lat);return frame.toLocal(p.x,p.z);
 });
 if(!points)return [];
 const rails=[];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i];
  if(roadDist2(0,0,a,b)<260*260)rails.push([a,b]);
 }
 return rails;
}
const keepOut=(layout,x,z,r)=>layout.roads.some(o=>roadDist2(x,z,o.a,o.b)<(o.width*.52+r)**2)||
 layout.houses.some(h=>x>h.b[0]-r&&x<h.b[2]+r&&z>h.b[1]-r&&z<h.b[3]+r)||
 x>layout.core[0]-r&&x<layout.core[2]+r&&z>layout.core[1]-r&&z<layout.core[3]+r;

// The same orientation, paint, aperture geometry, tyres and SAT footprint
// test as city traffic. Here the engine and brake lamps are off. No time,
// animation callback or change in traffic can change these parked poses.
export function curbParking(layout,p,o,ground){
 const lot=lots[o.entrance?.id],result={cars:[],stalls:[],trees:[],lamps:[],buses:[]};
 if(!lot||!ground)return result;
 const rails=nearPath(layout.frame,o);
 if(!rails.length)return result;
 const {cars,stalls,trees,lamps,buses}=result;
 const gap=(x,z)=>Math.sqrt(Math.min(...rails.map(([a,b])=>roadDist2(x,z,a,b))));
 const candidates=[];
 const budget=[31,51,72][layout.level];
 for(const [row,[x0,s0,tilt,n]]of lot.rows.entries()){
  const u=Math.cos(tilt),v=Math.sin(tilt);
  for(let i=0;i<n;i++){
   const x=x0+2.714*i*u,z=-p.gate-s0-2.714*i*v;
   const weight=hash(i+5,row+71),a=hash(i,row+771);
   const model=ROAD_CAR_MODELS[weight<.29?1:weight<.51?2:0];
   const extent=Math.hypot(sweptCarHalfWidth(model),sweptCarHalfLength(model));
   const away=gap(x,z)-extent;
   if(away<11||keepOut(layout,x,z,extent))continue;
   const distance=Math.hypot(x,z+p.gate),flip=a>.63?-1:1;
   const dx=-v*flip,dz=-u*flip;
   const m=ground(x,z),grade=(ground(x+dx*1.65,z+dz*1.65)-ground(x-dx*1.65,z-dz*1.65))/3.3;
   const cross=(ground(x+dz*.88,z-dx*.88)-ground(x-dz*.88,z+dx*.88))/1.76;
   if(Math.max(Math.abs(grade),Math.abs(cross))>lot.camber)continue;
   // Reject a bay that sits over a mesh crease instead of floating a tyre.
   const fore=V(dx,grade,dz).normalize(),lateral=V(dz,cross,-dx).normalize();
   const up=V().crossVectors(fore,lateral).normalize();
   const basis=new T.Matrix4().makeBasis(lateral.negate(),up,fore.negate());
   const orientation=new T.Quaternion().setFromRotationMatrix(basis).normalize();
   const position=V(x,m+.019,z);
   const ride={position,orientation,viewDistance:distance,live:true,roll:0};
   if([[-.94,-1.4],[-.94,1.4],[.94,-1.4],[.94,1.4]].some(([s,l])=>{
    const v=V(s,0,l).applyQuaternion(orientation).add(position);
    return Math.abs(v.y-ground(v.x,v.z)-.019)>.034;
   }))continue;
   stalls.push([x,z,u,-v]);
   if(hash(i*23+9,row*302+51)<.18)continue;
   candidates.push({model,ride,away,color:roadwayPaint(a*31),rank:distance+hash(i*4+1,row+121)*35});
  }
 }
 for(const item of candidates.sort((a,b)=>a.rank-b.rank)){
  if(cars.some(b=>roadVehicleOverlaps(item.ride,item.model,b.ride,b.model,.053)))continue;
  cars.push(item);
  if(cars.length>=budget)break;
 }
 const open=(x,z,r)=>gap(x,z)>8.5+r&&!keepOut(layout,x,z,r)&&!cars.some(c=>{
  const q=c.ride.position;
  return Math.hypot(q.x-x,q.z-z)<r+2.83;
 });
 for(const [x,s]of lot.lights){
  const z=-p.gate-s;
  if(open(x,z,.33))lamps.push([x,ground(x,z),z]);
 }
 for(const [j,[x0,s0,x1,s1,n,r]]of lot.trees.entries()){
  for(let i=0;i<n;i++){
   const t=(i+.21)/n,x=x0+(x1-x0)*t+hash(i+610,j+830)*2,z=-p.gate-s0-(s1-s0)*t+hash(i+31,j+78)*2;
   const q=hash(i+64,j+3),radius=r*(.78+.42*q);
   if(!open(x,z,radius*.8))continue;
   trees.push([x,z,7.27+q*6.91,i*29+j*517+33,ground(x,z),radius,true]);
  }
 }
 if(p.id==='welln')for(const [x,s,l]of [[3.79,44.24,13.09],[-13.23,46.8,12.12],[-6.23,65.29,11.94],[21.78,56.71,11.94]]){
  const z=-p.gate-s;
  const clearance=gap(x,z)-Math.hypot(l/2,1.39);
  if(clearance<10)continue;
  buses.push({x,z,l,y:ground(x,z)+.03,clearance});
 }
 return result;
}

export function parkedBatch(group,plan,quality){
 if(!plan.cars.length||typeof document==='undefined')return null;
 const assets=createRoadVehicleAssets();
 const batch=createVehicleBatch(group,assets,plan.cars,{quality,label:'Station parking · fixed stalls',parked:true,nearDistance:29,showDistance:175});
 batch.update(v=>v.ride);
 return {update(n,w){assets.atmosphere(n,w)},dispose(){batch.dispose();assets.dispose()}};
}

// Original, low-poly scenery for the Wellington layover. These buses are
// static beyond the fare line, not GTFS vehicles or a boarding interaction.
function bus(batch,vehicle){
 const {x,z,l,y}=vehicle,du=.387,dv=.922;
 const white=C(0xc1c3bd),yellow=C(0xe2a310),blue=C(0x17668a),black=C(0x22272b),glass=C(0x30434c);
 const box=(u,h,v,w,H,d,color)=>addBox(batch,x+u*dv+v*du,y+h,z+u*du-v*dv,w,H,d,color,Math.atan2(du,dv));
 box(0,.353,0,2.415,2.65,l,white);
 box(0,.624,0,2.44,.418,l+.02,yellow);
 box(0,1.04,0,2.455,.079,l+.027,blue);
 box(0,1.135,0,2.46,1.364,l+.036,black);
 box(0,2.79,0,2.455,.062,l+.054,blue);
 box(0,3.008,-l*.177,1.95,.269,l*.58,C(0x93968e));
 for(const d of [-1,1]){
  box(d*.587,1.172,l*.5+.025,1.082,1.24,.023,glass);
  box(d*1.066,.755,l*.5+.049,.214,.163,.055,white);
  box(d*1.08,.898,l*.5+.046,.183,.084,.061,yellow);
  box(d*.918,.735,-l*.5-.045,.307,.371,.051,C(0x933c31));
  for(let j=0;j<7;j++){
   const v=(j-3)*l/7;
   const door=d===1&&(j===2||j===6);
   box(d*1.239,door?.37:1.245,v,.036,door?2.05:1.14,l/7-.09,glass);
   if(door){
    box(d*1.264,.37,v,.017,2.051,.067,black);
    box(d*1.267,.9,v,.017,.071,l/7-.07,yellow);
   }
  }
  // A dark tyre casing and brighter inner hub, built into one static mesh.
  for(const v of [-l*.286,l*.312]){
   const pos=(angle,r,side)=>[x+d*dv*side+du*(v+Math.cos(angle)*r),y+.482+Math.sin(angle)*r,
    z+d*du*side-dv*(v+Math.cos(angle)*r)];
   for(let j=0;j<14;j++){
    const a=j*Math.PI/7,b=(j+1)*Math.PI/7;
    for(const [outer,inner,h,c] of [[.478,.257,1.264,black],[.26,.001,1.265,C(0x767771)]]){
     batch.quad(pos(a,outer,h),pos(b,outer,h),pos(b,inner,h),pos(a,inner,h),[d*dv,0,d*du],undefined,c);
    }
   }
  }
 }
 box(0,.318,l*.5+.048,2.424,.29,.164,black);
 box(0,2.443,l*.5+.034,1.929,.326,.035,black);
 box(0,.304,-l*.5-.064,2.42,.247,.167,black);
 box(0,1.438,-l*.5-.028,1.847,.923,.038,glass);
 for(let j=0;j<5;j++)box(0,1.474+j*.117,-l*.5-.059,1.808,.037,.009,black);
}

function approach(k,p,ground){
 const {box,beam,tube,quad,m}=k;
 const x0=-12.3,s0=p.gate+29.31,dx=.385,dz=.922,span=39.7;
 const at=(u,s,h=0)=>{
  const x=x0+u*dz+s*dx,z=s0-u*dx+s*dz;
  return [x,ground(x,-z)+h,z];
 };
 const pale=m.paint;
 for(let i=0;i<=10;i++){
  const s=i*span/10;
  if(i%2===0){
   tube(...at(0,s),...at(0,s,3.64),.123,m.steam);
   for(const d of [-1,1])beam(...at(0,s,2.46),...at(d*1.983,s,3.888),.124,.116,m.pale);
  }
  beam(...at(-2.31,s,3.954),...at(0,s,3.62),.108,.128,m.pale);
  beam(...at(0,s,3.62),...at(2.31,s,3.954),.108,.128,m.pale);
  if(i===10)continue;
  const e=(i+1)*span/10;
  for(const d of [-1,1]){
   const u=d*2.31;
   beam(...at(u,s,3.95),...at(u,e,3.95),.148,.164,m.pale);
   quad(pale,[at(0,s,3.71),at(u,s,4.02),at(u,e,4.02),at(0,e,3.71)],[[0,0],[2.31,0],[2.31,e-s],[0,e-s]]);
   beam(...at(u,s,.08),...at(u,e,.08),.173,.164,m.yellow);
   quad(m.sand,[at(0,s,.14),at(u,s,.14),at(u,e,.14),at(0,e,.14)],[[0,s],[2.31,s],[2.31,e],[0,e]]);
  }
 }
 // End windbreak and the rectangular post lights along the waiting island.
 for(const s of [1,9,18,26,38]){
  const [x,y,z]=at(.43,s);
  box(x,y+2.795,z,.071,5.584,.081,m.ink);
  box(x,y+5.544,z,.269,.314,.429,m.ink);
  box(x,y+5.359,z,.248,.045,.38,m.bulb);
 }
}

export function curbDetails(k,batch,p,plan,ground){
 if(!plan)return;
 const {tube,box,beam,m}=k;
 for(const vehicle of plan.buses)bus(batch,vehicle);
 if(p.id==='welln')approach(k,p,ground);
 for(const [x,y,z]of plan.lamps){
  tube(x,y,-z,x,y+5.937,-z,.076,m.ink);
  tube(x,y-.09,-z,x,y+.88,-z,.213,m.step);
  for(const d of [-1,1]){
   box(x+d*.547,y+5.802,-z,1.06,.075,.089,m.ink);
   box(x+d*.892,y+5.869,-z,.652,.239,.477,m.ink);
   box(x+d*.892,y+5.738,-z,.555,.045,.411,m.bulb);
  }
 }
 // Stall delineations sit on the same piecewise-planar mesh as the tyres.
 for(const [x,z,u,v]of plan.stalls){
  const corner=(a,b)=>{
   const X=x+u*a-v*b,Z=z+v*a+u*b;return [X,ground(X,Z)+.021,-Z];
  };
  k.quad(m.paint,[corner(1.317,-2.575),corner(1.397,-2.575),corner(1.397,2.575),corner(1.317,2.575)],
   [[0,0],[.08,0],[.08,5.15],[0,5.15]]);
 }
 if(p.id==='river')yardTracks(k,p);
 if(p.id==='river'||p.id==='welln')walkApron(k,p,ground);
}

// From the hall, the abutments are in line with the D tracks, not across
// them. Use the same cutting in the ground as in the active running scene.
function yardTracks(k,p){
 const {top:t,gate}=p,{quad,m,box,tube,beam}=k;
 const pt=(side,s,h)=>[-25.38-(s-63.4)*.075+side,t+h+(s-63.4)*.0027,gate+s];
 const sheet=(mat,x,a,b,y,z)=>quad(mat,[pt(x,a,y),pt(x,b,y),pt(x,b,z),pt(x,a,z)],[[a,y],[b,y],[b,z],[a,z]]);
 const across=(mat,y,a,b,w)=>quad(mat,[pt(-w,a,y),pt(w,a,y),pt(w,b,y),pt(-w,b,y)],[[0,a],[w*2,a],[w*2,b],[0,b]]);
 const at=(x,s,h,w,H,d,mat)=>box(...pt(x,s,h),w,H,d,mat,.075);
 across(m.step,.028,49,78,5.02);
 for(const s of [49.63,77.37])at(0,s,-2.62,10.28,5.54,1.206,m.step);
 for(const d of [-1,1]){
  sheet(m.paver,d*5.02,49,78,-.742,.61);
  beam(...pt(d*4.952,49,.581),...pt(d*4.952,78,.581),.24,.13,m.sand);
  for(const y of [.932,1.31])tube(...pt(d*4.95,49,y),...pt(d*4.95,78,y),.044,m.lead);
  for(let j=0;j<=12;j++)at(d*4.95,49+29*j/12,.953,.078,.845,.083,m.lead);
  // Ties recede into the tree belt; catenary continues past the deck ends.
  for(const r of [-.751,.751]){
   const off=d*2.178+r;
   beam(...pt(off,12,.411),...pt(off,164,.411),.079,.13,m.lead);
  }
  tube(...pt(d*2.178,12,5.17),...pt(d*2.178,164,5.17),.023,m.lead);
  for(let j=0;j<220;j++)at(d*2.178,12.3+j*.69,.264,2.49,.154,.206,m.olive);
 }
 across(m.charcoal,.182,12,164,4.86);
 for(const s of [18,46,81,112,145]){
  for(const d of [-1,1])tube(...pt(d*4.87,s,-.37),...pt(d*4.87,s,6.21),.062,m.silver);
  beam(...pt(-5.031,s,5.96),...pt(5.031,s,5.96),.159,.129,m.steam);
  for(const d of [-1,1])tube(...pt(d*2.178,s,5.17),...pt(d*2.178,s,5.94),.022,m.lead);
 }
}

// Original public-side furnishings seen through the gates. No new navigable
// path, bus departure or right-of-way is implied by these scenic objects.
function walkApron(k,p,ground){
 const {gate:g,top:t,rear}=p,{m,box,decal,tube,plate,beam,quad}=k;
 const grove=p.id==='river',l=grove?11.48:13.71,w=grove?2.73:3.82;
 const a=rear-.04,b=g+l,top=t-.009;
 const groundAt=(x,s)=>ground(x,-s);
 const curb=(x,s)=>[x,Math.max(t-.36,groundAt(x,s)+.008),s];
 const end=curb(0,b)[1]+.145;
 const at=(x,s,h=0)=>[x,top+(end-top)*((s-a)/(b-a))+h,s];
 for(let j=0,n=grove?4:6;j<n;j++){
  const s=a+(b-a)*j/n,z=a+(b-a)*(j+1)/n;
  quad(j%3?m.step:m.sand,[at(-w,s),at(w,s),at(w,z),at(-w,z)],[[0,s],[2*w,s],[2*w,z],[0,z]]);
  beam(...at(-w,s),...at(w,s),.018,.014,m.dull);
 }
 for(const d of [-1,1]){
  const side=d*(w-.091);
  quad(m.concrete,[at(d*w,a,-.64),at(d*w,b,-.64),at(d*w,b),at(d*w,a)],[[0,0],[b-a,0],[b-a,.64],[0,.64]]);
  beam(...at(side,a,.039),...at(side,b,.039),.167,.079,m.yellow);
  if(grove){
   for(const h of [.32,.665,1.041])tube(...at(side,a,h),...at(side,b-.14,h),.035,h===1.041?m.silver:m.green);
   for(let s=a+.073;s<b;s+=1.19)tube(...at(side,s),...at(side,s,1.053),.041,m.green);
   tube(...at(side,b-.14),...at(side,b-.14,1.042),.043,m.green);
  }else{
   for(const s of [a+.789,b-1.267]){
    box(side,t+1.498,s,.248,3.272,.301,m.sand);
    box(side,t+.316,s,.264,.923,.327,m.steam);
   }
  }
 }
 box(0,end-.251,b,2*w,.496,.192,m.step);
 box(0,end-.022,b-.034,2*w,.068,.203,m.yellow);
 // Charcoal-edged green/blue collection bins at the exit, with a recessed
 // aperture. Keep them away from the centre walk and the parked car rows.
 const x=grove?-(w+.58):w-.526,s=b-1.98,y=grove?groundAt(x,s):at(x,s)[1];
 const finish=grove?m.green:m.blue;
 box(x,y+.508,s,.668,1.018,.682,finish);
 box(x,y+.992,s,.702,.123,.71,m.tar);
 box(x,y+.809,s-.344,.48,.167,.014,m.ink);
 for(let j=-3;j<=3;j++)box(x+j*.074,y+.342,s-.344,.011,.653,.012,m.lead);
 if(!grove){
  box(0,t+3.322,(b+a)/2,2*w+1.481,.482,b-a+.074,m.step);
  for(const d of [-1,1])box(d*2.153,t+3.039,(b+a)*.5,.103,.059,b-a,m.bulb);
  for(let j=0;j<=3;j++)box(0,t+2.957,a+.416+j*2.139,2*w+.72,.264,.248,m.sand);
 }
 const panel=decal('curb-direction',744,180,({label,w,h,fill})=>{
  fill('#eeecde',0,0,w,h);fill('#292c27',0,0,w,7);fill('#292c27',0,h-7,w,7);
  fill(grove?'#096446':'#ba541e',0,7,w,76);
  label(grove?'RIVERSIDE':'WELLINGTON',w/2,48,56,'#fffbe8');
  label(grove?'GROVE ST • PARKING':'BUSWAY • PARKING',w/2,129,57,'#1c201f');
 });
 const post=grove?4.107:0,gs=b-.857;
 box(post,t+2.416,gs,2.379,.591,.079,m.ink);
 plate(post,t+2.416,gs-.04,2.333,.564,panel);
 for(const d of [-1,1]){
  const x=post+d*.932;
  if(grove)tube(x,groundAt(x,gs),gs,x,t+2.163,gs,.046,m.dull);
  else tube(x,t+2.656,gs,x,t+3.119,gs,.032,m.dull);
 }
}
