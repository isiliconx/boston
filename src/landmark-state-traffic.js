import {streetFleet} from './landmark-street-fleet.js';

// Local east and south, in metres. One westbound right-turn stream from the
// far side of the square. No through movement across the player's crossing.
export const stateLane=x=>-7.11-.197*(x-44);
const extent=187,entry=extent-44,arc=19,exit=135,period=entry+arc+exit;
const wrap=(u,k)=>((u%k)+k)%k;
const curve=t=>{
 const s=1-t;
 return [44*s*s*s+3*37.43*s*s*t+3*33.29*s*t*t+33*t*t*t,
  -7.11*s*s*s-3*5.816*s*s*t-3*10.63*s*t*t-17.99*t*t*t];
};
export function congressPose(u){
 const d=wrap(u,period)-entry;
 if(d<0)return {x:44-d,z:stateLane(44-d),yaw:Math.atan2(-.197,-1)};
 if(d>=arc)return {x:33-(d-arc)*.0394,z:-17.99-(d-arc),yaw:Math.atan2(1,-.0394)};
 const t=d/arc,[x,z]=curve(t),[a,b]=curve(t+.0002);
 return {x,z,yaw:Math.atan2(z-b,a-x)};
}
export const congressOffsets=[0,30.5,58.7,113.1,177.9,196.4,243.7,269.1];
const colours=[0xc5c5c2,0x263b4f,0x884943,0x25252e,0xe8e3d2,0x535352,0x694947,0x5f6b7b];
export function congressTraffic({THREE:T,group,mat}){
 // A few parked cars, tucked along the curb outside the cycle lane.
 const cars=congressOffsets.map((offset,i)=>({offset,paint:colours[i]}));
 for(const [i,z] of [-31,-38,-58,-79].entries()){
  cars.push({x:25.35+(z+13)*.066,z,yaw:-1.505,paint:colours[(i*3+3)%8]});
 }
 const {batches,shadows,head,rear,dispose}=streetFleet(T,group,mat,cars,'State · Congress');
 const pos=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),size=new T.Vector3(),m=new T.Matrix4();
 let moving=[];
 function update({time=0,night=0}={}){
  moving=[];head.emissiveIntensity=.045+night*1.18;rear.emissiveIntensity=.15+night*.74;
  for(const [i,car] of cars.entries()){
   const mobile=car.offset!==undefined;
   const {x,z,yaw}=mobile?congressPose(4.74*time+car.offset):car;
   if(mobile)moving.push({id:'congress-'+i,point:[x,z],speed:4.74});
   pos.set(x,-.112,z);q.setFromAxisAngle(up,yaw);
   size.set(i%5===1?.96:1,i%4===1?1.085:1,i%4===0?1.04:1);
   m.compose(pos,q,size);batches.forEach(o=>o.setMatrixAt(i,m));
   pos.y=-.116;m.compose(pos,q,size);shadows.setMatrixAt(i,m);
  }
  batches.forEach(o=>o.instanceMatrix.needsUpdate=true);shadows.instanceMatrix.needsUpdate=true;
 }
 update();
 return {update,traffic:()=>moving,dispose};
}
