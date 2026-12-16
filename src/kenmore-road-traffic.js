import {project} from './geometry.js';
import {makeKenmoreCirculation} from './kenmore-circulation.js';
import {kenmoreRoadHeight} from './kenmore-street-grade.js';
import {streetFleet} from './landmark-street-fleet.js';

const origin=makeKenmoreCirculation().anchor;
const mapped=([
 [[42.34930514,-71.09523565],[42.34925261,-71.09546363],[42.34919413,-71.09569162],[42.34914755,-71.09589279],[42.34912871,-71.09596521]],
 [[42.34878875,-71.09596521],[42.34879073,-71.09569162],[42.34879271,-71.09545022],[42.34879569,-71.09522894]]
]).map(line=>line.map(([lat,lon])=>{const p=project(lon,lat);return [p.x-origin.x,p.z-origin.z];}));
const ball=(v,a,b)=>Math.max(a,Math.min(b,v));
const paint=[0xb5a99a,0x424f63,0x787b72,0xaaa9a1,0x59474a,0x565d62,0x252930,0xb9b7aa];
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const exitLane=(a,b,x)=>[x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])];
function lane(anchors,limit){
 // Continue the existing marked lane center for the scenery margin only.
 // The eastern junction and all turns remain outside this simulation.
 const row=limit.map((x,i)=>i===0?exitLane(anchors[0],anchors[1],x):exitLane(anchors.at(-2),anchors.at(-1),x));
 const keep=[row[0],...anchors,row[1]];
 const used=keep.filter((p,i)=>i===0||p[0]!==keep[i-1][0]);let d=0;
 const parts=used.slice(1).map((b,i)=>{
  const a=used[i],n=same(a,b),dx=(b[0]-a[0])/n,dz=(b[1]-a[1])/n,r={a,b,d,n,dx,dz,yaw:-Math.atan2(dz,dx)};
  d+=n;return r;
 });
 const sample=(v)=>{
  v=ball(v,0,d);const q=parts.find(r=>v<=r.d+r.n)||parts.at(-1),s=v-q.d;
  const x=q.a[0]+s*q.dx,z=q.a[1]+s*q.dz;
  return {x,z,y:kenmoreRoadHeight(x,z)+.012,yaw:q.yaw};
 };
 function offset(v,x,z){
  let best={j:Infinity};
  for(const q of parts){
   const p=ball((x-q.a[0])*q.dx+(z-q.a[1])*q.dz,0,q.n);
   const px=x-q.a[0]-p*q.dx,pz=z-q.a[1]-p*q.dz,j=px*px+pz*pz;
   if(j<best.j)best={j,u:q.d+p-v};
  }
  return best;
 }
 return {sample,offset,length:d,anchors};
}
// Westbound Beacon, eastbound Commonwealth. Observed outbound endpoints are
// playback cut points, not legal turns or an assertion about real traffic.
export const KENMORE_ROAD_LANES=[
 lane([...mapped[0].filter(([x])=>x<30),[-53,-21.4],[-68,-17.9],[-79,-14.5],[-94,-10.8],[-108,-9.95],[-121.5,-9.28]],[31.05,-123.70]),
 lane([[-122.65,10.86],[-107,11.2],[-91,11.89],[-76,11.72],[-56,11.64],...mapped[1].filter(([x])=>x<30)],[-124.60,29.5])
];
const speedLimit=(d,v)=>Math.min(v,Math.sqrt(Math.max(0,2*3.15*d)));

export function initKenmoreTraffic(){
 const seeds=[[-6,42,91,136],[-10,16,66,119]];
 return seeds.flatMap((group,i)=>group.map((d,j)=>({id:i*group.length+j,travelled:0,d,lane:i,pause:0,speed:d>0?6.3+j*.2:0,
      target:6.3+j*.2,paint:paint[i*group.length+j]})));
}
export function stepKenmoreTraffic(cars,elapsed,time=0,pedestrians=[]){
 const n=ball(Math.ceil(elapsed/.025),1,8),dt=elapsed/n;
 for(let k=0;k<n;k++)for(const car of cars){
  const route=KENMORE_ROAD_LANES[car.lane];
  if(car.d<0){
   if(car.pause>0){car.pause-=dt;continue;}
   const queue=cars.some(c=>c!==car&&c.lane===car.lane&&c.d>=0&&c.d<9.25);
   if(queue)continue;
   car.d+=Math.max(1.4,car.speed)*dt;
   if(car.d<0)continue;
   car.d=0;
  }
  let clear=Infinity;
  for(const other of cars)if(other!==car&&other.lane===car.lane&&other.d>=car.d)clear=Math.min(clear,Math.max(0,other.d-car.d-6.22));

  // A local scenic signal, not a claim about Boston signal timings.
  const phase=((time%52)+52)%52;
  if(phase>=29){
   const stop=car.lane===0?[-113.52,-9.68]:[-120.37,10.94];
   const a=route.offset(car.d,...stop);
   if(a.u>=-.35)clear=Math.min(clear,Math.max(0,a.u-2.16));
  }
  for(const p of pedestrians){
   const a=route.offset(car.d,p.x??p[0],p.z??p[1]);
   if(a.j>1.51**2||a.u< -2.21)continue;
   clear=Math.min(clear,Math.max(0,a.u-3.55));
  }
  const desired=speedLimit(clear,car.target),a=ball(desired-car.speed,-3.9*dt,1.67*dt);
  car.speed=Math.max(0,car.speed+a);
  const move=Math.min(car.speed*dt,clear);
  car.d+=move;car.travelled+=move;
  if(clear<.030)car.speed=0;
  if(car.d>route.length){car.d=-8.4;car.pause=2.2+car.id*.33;car.speed=0;}
 }
 return cars;
}
export function makeKenmoreRoadTraffic(group,quality){
 const cars=initKenmoreTraffic(),fleet=streetFleet(group,cars,'Kenmore Square · mapped Beacon and Commonwealth lanes',quality==='low'?'medium':quality);
 let last=null;
 const poses=()=>cars.filter(c=>c.d>=0).map(c=>({...KENMORE_ROAD_LANES[c.lane].sample(c.d),id:'kenmore-road-'+c.id,lane:c.lane,d:c.d,speed:c.speed}));
 return {update({time=0,night=0,rain=0,camera,obstacles=[],observer}={}){
  if(last!==null&&time>last){
   const p=obstacles.filter(p=>(p.y??1)>0.50);
   if(observer&&observer.y>.5)p.push(observer);
   stepKenmoreTraffic(cars,Math.min(.16,time-last),time,p);
  }last=time;
  for(const c of cars){
   const r=KENMORE_ROAD_LANES[c.lane],p=r.sample(c.d);
   if(c.d<0){fleet.hide(c.id);continue;}
   fleet.set(c.id,p.x,p.y,p.z,p.yaw,c.travelled);
  }
  fleet.update({camera,night,rain});
 },poses,
 traffic:()=>poses().map(p=>({id:p.id,point:[p.x,p.z],speed:p.speed})),
 dispose:fleet.dispose};
}
