import {southDeweyWalkable,southDeweyWay as W,southDeweyGrade,southDeweySurface} from './south-dewey-walk.js';
import {SOUTH_DEWEY_CROSSING_LAYOUT as D} from './south-dewey-crossing-layout.js';
import {SOUTH_DEWEY_PARK_ART as P} from './south-dewey-park-art.js';

const freeze=Object.freeze,dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const mod=(v,d)=>(v%d+d)%d;
const SAFE=.37, dt=1/60;
const westGate=[4.38,81.05],northGate=[2.41,81.17];
const crossed=[
 [-2.30,43.79],[2.30,43.55],W.terminalReady,...W.terminalSummer,W.fed,[22.65,68.78],[21.42,69.14],W.northReady,
 ...W.northAtlantic.slice(0,-1),[3.96,79.38],[2.54,80.09],northGate,[2.31,83.12],[2.64,85.99],[4.44,86.16],[4.64,83.11],westGate,
 ...[...W.financialSummer].reverse().slice(1),W.financialFill,W.financialTurn,...[...W.terminalAtlantic].reverse(),W.southBranch
];
const park=[
 [-13.91,97.88],[-10.22,99.36],[-6.36,102.46],W.grove,[-2.43,113.80],[5.12,117.40],[11.77,119.57],
 [14.90,120.34],[14.45,121.91],[12.68,122.52],[6.75,121.66],[1.09,120.73],[-4.70,116.03],[-14.46,112.79],[-17.69,105.14]
];
const forecourt=[
 [11,41.29],[9.43,42.53],[7.59,42.83],[5.67,42.34],[4.26,41.66],[3.97,40.41],[5.26,39.76],
 [7.59,39.73],[9.92,39.94],[10.83,40.35]
];
const pathNames=[
 ['transfer-with-tote','station / Federal Reserve / Greenway / Financial corner'],
 ['office-bound','second marked-crosswalk traveler'],
 ['greenway-stroll','walking the paved park perimeter'],
 ['park-errand','passing the grove and open pavers'],
 ['terminal-meetup','public station forecourt']
];

// Each leg meets its next corner through a quadratic fillet with the same
// tangent. Arc-length resampling makes the straight-to-curve transition a
// change in direction, not speed; every loop closes position and heading.
function makeLoop(points,fillet){
 const rows=points.map((b,i)=>{
  const a=points[mod(i-1,points.length)],c=points[(i+1)%points.length],r=Math.min(fillet,dist(a,b)*.32,dist(c,b)*.32);
  return [mix(b,a,r/dist(a,b)),b,mix(b,c,r/dist(b,c))];
 });
 const segments=[];
 for(let i=0;i<rows.length;i++){
  const [a,b,c]=rows[i],end=rows[(i+1)%rows.length][0];
  segments.push({a,b,c,curve:true},{a:c,b:end,curve:false});
 }
 const point=(s,t)=>s.curve?mix(mix(s.a,s.b,t),mix(s.b,s.c,t),t):mix(s.a,s.b,t);
 const heading=(s,t)=>{
  const v=s.curve?mix([s.b[0]-s.a[0],s.b[1]-s.a[1]],[s.c[0]-s.b[0],s.c[1]-s.b[1]],t):[s.b[0]-s.a[0],s.b[1]-s.a[1]];
  return Math.atan2(v[0],v[1]);
 };
 let arc=0;
 const ws=segments.map(s=>{
  const count=s.curve?Math.max(30,Math.ceil((dist(s.a,s.b)+dist(s.b,s.c))/.018)):Math.max(2,Math.ceil(dist(s.a,s.b)/.04)),lut=[0];
  let past=s.a;
  for(let i=1;i<=count;i++){
   const p=point(s,i/count);lut.push(lut.at(-1)+dist(p,past));past=p;
  }
  const out={s,begin:arc,end:arc+lut.at(-1),lut,count};arc=out.end;return out;
 });
 function at(distance){
  const n=mod(distance,arc);
  let l=0,h=ws.length-1;
  while(l<h){const m=(l+h)>>1;if(n<ws[m].end)h=m;else l=m+1;}
  const {s,begin,lut,count}=ws[l],u=n-begin;
  l=0;h=count;
  while(l+1<h){const m=(l+h)>>1;if(u<lut[m])h=m;else l=m;}
  const t=(l+(u-lut[l])/Math.max(1e-13,lut[h]-lut[l]))/count;
  const [x,z]=point(s,t);
  return {x,z,yaw:heading(s,t)};
 }
 return {at,length:arc};
}
const main=makeLoop(crossed,.52),green=makeLoop(park,.70),apron=makeLoop(forecourt,.67);
const specs=[
 [main,.065,115],[main,.542,115],[green,.175,70],[green,.659,70],[apron,.175,24]
];
export const SOUTH_DEWEY_PEDESTRIANS=freeze(specs.map(([p,phase,period],index)=>freeze({
 index,id:pathNames[index][0],route:pathNames[index][1],length:p.length,phase,period,sampledFromLive:false
})));
export function southDeweyPedestrianAt(index,time){
 if(!Number.isInteger(index)||!specs[index])return null;
 const [route,phase,period]=specs[index],t=Number.isFinite(time)?time:0,speed=route.length/period;
 const at=route.at(phase*route.length+t*speed);
 return {...at,y:southDeweyGrade(at.x,at.z),speed,region:southDeweySurface(at.x,at.z),id:pathNames[index][0]};
}
const circleDistance=(x,z,rows)=>Math.min(...rows.map(c=>Math.hypot(x-c[0],z-c[1])));
export function verifySouthDeweyPedestrians({seconds=0,tick=.025}={}){
 const regions=[];
 let closestFixtures=Infinity,maxDisplacement=0,minPair=Infinity,minPairIds=null,maxTurn=0;
 const errs=[];let spatialSamples=0,pairSamples=0; const angles=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 // Independently verify each entire closed arc at <=2cm spatial cadence.
 for(const [i,[route]] of specs.entries()){
  const unique=new Set(),n=Math.ceil(route.length/.018);
  for(let j=0;j<=n;j++){
   spatialSamples++;const q=route.at(j*route.length/n),f= circleDistance(q.x,q.z,[...P.fixtures.youngTrees,...P.fixtures.publicBenches]);
   closestFixtures=Math.min(closestFixtures,f);
   unique.add(southDeweySurface(q.x,q.z));
   if(!southDeweyWalkable(q.x,q.z,SAFE)||f<.78){
    if(errs.length<3+i*1)errs.push({i,j,x:q.x,z:q.z,region:southDeweySurface(q.x,q.z),fixture:f});
   }
  }
  regions.push([...unique]);
  const period=specs[i][2],start=southDeweyPedestrianAt(i,0),end=southDeweyPedestrianAt(i,period);
  if(Math.hypot(start.x-end.x,start.z-end.z)>1e-6||angles(start.yaw,end.yaw)>1e-6)errs.push({i,error:'loop seam'});
 }
 // Evolve simultaneous actors as well, including the route boundary and
 // every pair with differing periods. All periods are integer seconds.
 const gcd=(a,b)=>b?gcd(b,a%b):a;
 const pairs=[];
 for(let i=0;i<specs.length;i++)for(let j=i+1;j<specs.length;j++){
  const a=specs[i][2],b=specs[j][2];
  const duration=seconds||a*b/gcd(a,b);
  let m=Infinity;
  for(let step=0,n=Math.ceil(duration/tick);step<=n;step++){
   pairSamples++;const t=step*duration/n,p=specs[i][0].at((specs[i][1]+t/a)*specs[i][0].length),q=specs[j][0].at((specs[j][1]+t/b)*specs[j][0].length);
   const d=Math.hypot(p.x-q.x,p.z-q.z);
   if(d<m)m=d;
   if(d<minPair){minPair=d;minPairIds={i,j,t,p,q};}
  }
  pairs.push({i,j,duration,min:m});
 }
 for(const [i,[route,phase,period]] of specs.entries()){
  let p=route.at(phase*route.length);
  for(let j=1;j<=period/dt+1;j++){
   const q=route.at((phase+j*dt/period)*route.length);
   maxDisplacement=Math.max(maxDisplacement,Math.hypot(p.x-q.x,p.z-q.z));
   maxTurn=Math.max(maxTurn,angles(p.yaw,q.yaw));p=q;
  }
 }
 return {clearanceRadius:SAFE,spatialSamples,pairSamples,regions,closestFixtures,maxDisplacement,maxTurn,minPair,minPairIds,pairs,errors:errs};
}
