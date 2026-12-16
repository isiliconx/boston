
import {compileStreetNavigation} from './street-navigation.js';
import {streetGraph,metres,segmentAt,clamp} from './landmark-paths.js';

const lerp=(a,b,u)=>a+(b-a)*u;
const smooth=t=>(t=clamp(t),t*t*(3-2*t));
const TAU=Math.PI*2,PI=Math.PI;
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const heading=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]);
const xy=(u,v)=>{
 const a=23.2*PI/180,c=Math.cos(a),s=Math.sin(a);
 return [c*u+s*v,-s*u+c*v];
};
const slots={
 state:{
  // One walker on each long face, one farther out around Congress Street.
  // Neither follows the visitor through the station door nor crosses the memorial.
  walks:[['side',0,0,3,.45,.95,.15,.78],['side',0,4,8,.31,.84,-.14,.71],
         ['side',1,2,6,.24,.82,.21,.59],['side',0,8,10,.22,.56,-.25,.19]],
  views:[[[15.66,2.87],[3.7,5.52],'idle'],[[14.45,7.84],[12.92,5.04],'phone'],[[7.45,-4.45],[19.9,-8.4],'idle'],
         [[21.36,-23.69],[19.95,-23.2],'idle'],[[19.95,-23.2],[21.36,-23.69],'phone'],
         [[15.14,-15.4],[13.55,-16.0],'idle',true],[[37.85,-19.2],[24.04,-19.58],'idle'],
         [[45.29,-17.43],[41,-17.74],'phone'],[[13.55,-16.0],[15.14,-15.4],'idle',true]],
 },
 common:{
  walks:[['main',0,1,3,.18,.74,-.62,.29],['side',0,1,4,.15,.77,.42,.81],
         ['main',0,6,9,.04,.87,.79,.31],['side',4,1,5,.02,.74,-.61,.68],
         ['main',0,9,12,.17,.90,-.72,.45],['side',3,0,4,.23,.83,.70,.09],
         ['main',0,12,14,.11,.72,.68,.66],['side',2,0,4,.18,.79,-.59,.73]],
  views:[[[18.65,-8.53],[48,-29],'idle'],[[-74.14,-115.02],[-79.5,-111.5],'phone'],
         [[-101.45,-110.52],[-94,-183],'idle'],[[18.05,-13.55],[19.18,-12.47],'idle',true],
         [[19.18,-12.47],[18.05,-13.55],'idle',true]],
 },
 copley:{
  walks:[['main',0,0,2,.57,.80,.81,.59],['main',0,3,4,.14,.85,-.63,.57],
         ['side',0,0,3,.18,.85,.81,.36],['main',0,7,9,.18,.82,-.53,.14],
         ['main',0,11,14,.18,.86,.55,.33],['side',6,0,4,.08,.81,1.18,.22],
         ['side',6,1,3,.06,.78,-1.14,.27],['side',0,0,1,.37,.90,-.76,.61]],
  views:[[xy(91.9,61.5),xy(51,45),'phone'],[xy(132.76,25.4),xy(131.4,23.5),'idle'],
         [xy(161.0,63.93),xy(178,64),'idle'],[xy(103.22,45.24),xy(103.22,47.70),'sit'],
         [xy(87.0,56.2),xy(88.55,56.93),'idle',true],[xy(88.55,56.93),xy(87.0,56.2),'idle',true]],
 },
 kenmore:{
  walks:[['main',0,0,2,.03,.96,.29,.08],['main',0,1,3,.14,.95,-.31,.49],
   ['side',0,0,2,.03,.89,.29,.24],['side',0,1,3,.13,.99,-.43,.62],
   ['side',1,0,2,.10,.91,-.18,.14],['side',2,0,2,.03,.92,.21,.09],
   ['side',3,0,3,.04,.95,.14,.62],['side',3,0,3,.05,.73,-.23,.16],['side',4,0,3,.09,.92,.10,.51]],
  views:[[[9.2,24.38],[6,31.2],'phone'],[[-5.6,-44.1],[-1,-38],'idle'],[[13.9,2.3],[10,2.2],'idle'],
   [[-10.2,25.2],[-10.4,24.35],'idle',true],[[-10.4,24.35],[-10.2,25.2],'idle',true]],
 },
 wharf:{
  walks:[['main',0,3,7,.15,.84,-.50,.29],['side',0,1,6,.1,.81,.76,.83],
         ['main',0,11,13,.18,.90,.70,.46],['main',0,13,16,.16,.85,-.72,.76],
         ['main',0,16,19,.19,.86,.78,.10],['main',0,19,22,.15,.83,-.74,.83],
         ['side',3,1,5,.11,.84,.63,.51]],
  views:[[[61.09,-10.77],[73.1,40],'sit'],[[71.29,.14],[204,62],'idle'],
         [[175.28,-25.66],[173,-45],'phone'],[[302.24,-64.25],[594,-183],'idle'],
         [[22,2.64],[23.35,1.77],'idle',true],[[23.35,1.77],[22,2.64],'idle',true]],
 }
};

const capPoint=(graph,p,padding=.22)=>{
 const n=graph.nearest(p), r=n?Math.max(0,n.e.r-padding):0;
 return !n||n.d<=r?p:segmentAt(n.p,p,r/n.d);
};

function subtrack(points,a,b,f0,f1){
 a=clamp(a,0,Math.max(0,points.length-2));b=clamp(b,a+1,points.length-1);
 // Single-leg sections take both trims on that one leg.
 if(b===a+1)return [segmentAt(points[a],points[b],Math.min(f0,f1-.05)),segmentAt(points[a],points[b],f1)];
 return [segmentAt(points[a],points[a+1],f0),...points.slice(a+1,b),segmentAt(points[b-1],points[b],f1)];
}

export function promenade(district,graph,points,offset=.2){
 const result=[];
 const add=p=>{
  const q=capPoint(graph,p);
  if(!result.length||metres(q,result.at(-1))>.001)result.push(q);
 };
 const unit=(a,b)=>{
  const d=Math.max(.0001,metres(a,b));
  return [(b[0]-a[0])/d,(b[1]-a[1])/d];
 };
 // Weighted sidewalk offset at each corner. Cut into a quadratic tangent
 // arc, inboard of the capsule. A walking body never follows a raw corner.
 const rt=points.map((p,i)=>{
  const v=unit(points[Math.max(0,i-1)],points[Math.min(points.length-1,i+1)]);
  return capPoint(graph,[p[0]+v[1]*offset,p[1]-v[0]*offset]);
 });
 add(rt[0]);
 for(let i=1;i<rt.length-1;i++){
  const a=rt[i-1],b=rt[i],c=rt[i+1],cut=Math.min(1.08,metres(a,b)*.37,metres(b,c)*.37);
  if(cut<.009){add(b);continue}
  const s0=segmentAt(b,a,cut/metres(a,b)),s1=segmentAt(b,c,cut/metres(b,c));
  for(let j=0;j<=14;j++){
   const u=j/14;
   add(segmentAt(segmentAt(s0,b,u),segmentAt(b,s1,u),u));
  }
 }
 add(rt.at(-1));
 const knots=[0];
 for(let i=1;i<result.length;i++)knots.push(knots.at(-1)+metres(result[i-1],result[i]));
 const length=knots.at(-1);
 function point(d){
  d=clamp(d,0,length);let a=0,b=knots.length-1;
  while(b-a>1){const m=(a+b)>>1;if(knots[m]<d)a=m;else b=m;}
  return segmentAt(result[a],result[b],(d-knots[a])/Math.max(.0001,knots[b]-knots[a]));
 }
 function pose(d,back=false){
  const at=point(d),before=point(d-.38),after=point(d+.38);
  const dir=back?heading(after,before):heading(before,after);
  return {at,yaw:dir,y:district.floor?.(...at)??0};
 }
 return {points:result,knots,length,point,pose};
}

export function ambulant(district,graph,points,{offset=0,pace=1.22,breath=2.6,linger=2.9,phase=.2}={}){
 const path=promenade(district,graph,points,offset),{length}=path;
 if(length<1)return null;
 const ramp=Math.min(.79,length/(pace*1.89)),turn=1.84, leg=length/pace+ramp,cycle=2*(leg+turn)+breath+linger;
 const ends=[path.pose(0),path.pose(length)];
 const position=(t,back)=>{
  const dt=Math.min(t,leg-t);
  const distance=dt<ramp?.5*pace*dt*dt/ramp:pace*(dt-ramp*.5);
  const d=t<=leg/2?distance:length-distance;
  const x=path.pose(back?length-d:d,back);
  return {...x,path:back?length-d:d,speed:pace*clamp(dt/ramp),moving:true};
 };
 const swivel=(idx,t,stay,fromBack,toBack)=>{
  const z=ends[idx];
  const start=z.yaw+(fromBack?PI:0), end=z.yaw+(toBack?PI:0);
  // Clockwise at one end, counterclockwise at the other. The first half
  // of each stand lets the observer actually look at the street.
  return {...z,path:idx?length:0,yaw:wrapAngle(lerp(start,end,smooth((t-stay*.48)/turn))),
   speed:0,moving:false};
 };
 function sample(t){
  let u=((t%cycle)+cycle)%cycle;
  if(u<leg)return position(u,false);
  u-=leg;
  if(u<turn+breath)return swivel(1,u,breath,false,true);
  u-=turn+breath;
  if(u<leg)return position(u,true);
  u-=leg;
  return swivel(0,u,linger,true,false);
 }
 return {sample,cycle,phase:cycle*phase,length,path,pace};
}

// Not guided-tour paths: a handful of ordinary short trips through the
// forecourt/court/promenade rather than every pedestrian doubling back.
// Each closed curve uses one of the actors already budgeted for this site.
const circuits={
 copley:{0:[112,72,7,3,.14,.17,1.19],2:[142,59,9,4,.24,.67,1.20]},
 wharf:{0:[31,11,7,2,-.14,.38,1.21],2:[112,-19,14,5,-.21,.59,1.22]},
 common:{2:[-41,-23,11,5,.4,.52,1.23],4:[-72,-55,13,7,.6,.76,1.16]},
 state:{2:[8.3,-2.4,2.3,.76,-.11,.21,1.12]}
};
const navByDistrict=new WeakMap();
function circuitNav(district){
 if(!district.navigation)return null;
 if(!navByDistrict.has(district))navByDistrict.set(district,compileStreetNavigation(district.navigation()));
 return navByDistrict.get(district);
}
function districtCircuit(district,spec){
 const nav=circuitNav(district);
 if(!nav||!spec)return null;
 const [x,z,w,h,a,start,pace]=spec,C=Math.cos(a),S=Math.sin(a);
 const positions=[],knots=[0],n=120;
 for(let i=0;i<=n;i++){
  const t=(i%n)*TAU/n;
  const u=w*Math.cos(t)+w*.026*Math.sin(t*2),v=h*Math.sin(t)*(1+.08*Math.sin(3*t));
  const lx=x+C*u-S*v,lz=z+S*u+C*v,p=district.id==='copley'?xy(lx,lz):[lx,lz];
  if(!nav.passable(p,.55))return null;
  if(i)knots[i]=knots[i-1]+metres(p,positions[i-1]);
  positions.push(p);
 }
 const length=knots[n],cycle=length/pace;
 function at(d){
  const x=((d%length)+length)%length;let a=0,b=n;
  while(b-a>1){const m=(a+b)>>1;if(knots[m]<x)a=m;else b=m}
  return segmentAt(positions[a],positions[b],(x-knots[a])/(knots[b]-knots[a]));
 }
 function sample(seconds){
  const time=((seconds%cycle)+cycle)%cycle,v=time/cycle;
  const travel=(v+.024*Math.sin(v*TAU)+.0067*Math.sin(v*TAU*2+.4)-.0067*Math.sin(.4))*length;
  const speed=pace*(1+.024*TAU*Math.cos(v*TAU)+.0134*TAU*Math.cos(v*TAU*2+.4));
  const x=at(travel);
  return {at:x,y:district.floor?.(...x)??0,yaw:heading(at(travel-.38),at(travel+.38)),path:travel,speed,moving:true};
 }
 return {sample,cycle,phase:cycle*start,length,nav,pace};
}

export function sceneWalks(district,quality='medium'){
 const d=slots[district.id],graph=streetGraph(district),cast=[];
 if(!d)return {graph,cast};
 const keepWalk=quality==='low'?{state:3,common:4,copley:4,kenmore:4,wharf:4}[district.id]:d.walks.length;
 const walkOrder={state:[0,2,3,1],common:[0,2,4,6,1,3,5,7],copley:[0,2,4,6,1,3,5,7],kenmore:[0,2,4,6,1,3,5,7,8],wharf:[0,2,4,6,1,3,5]}[district.id];
 for(const i of walkOrder.slice(0,keepWalk)){
  const [kind,k,a,b,f0,f1,offset,phase]=d.walks[i];
  const row=district.paths?.[k], points=kind==='main'?district.route:row?.points??row;
  if(points?.length>1){
   const x=districtCircuit(district,circuits[district.id]?.[i])??ambulant(district,graph,subtrack(points,a,b,f0,f1),
    {offset,phase,pace:[1.17,1.09,1.36,1.24,1.29,1.13,1.35,1.22,1.19][i],breath:2.62+i*.57,linger:3.11+i*.46});
   if(x)cast.push({walk:x,id:i,visit:'walk'});
  }
 }
 const lowVisitors={state:[0,2,3,4,5,8],common:[0,1,3,4],copley:[0,1,4,5],kenmore:[0,1,2],wharf:[0,1,4,5]};
 const visitOrder=quality==='low'?lowVisitors[district.id]:d.views.map((_,i)=>i);
 for(const i of visitOrder){
  const [at,look,activity,chat]=d.views[i];
  cast.push({id:(district.id==='kenmore'?12:8)+i,view:{at,look,activity,chat,y:district.floor?.(...at)??0},visit:activity});
 }
 if(quality==='high'&&district.id==='copley'){
  // At the edge of a walking group and a second bench under the grove.
  const watchers=[[94,66,95.7,66.3],[95.7,66.3,94,66],[117.2,59.3,135,47],[95.7,47.3,96,58]];
  for(const [j,[x,z,a,b]]of watchers.entries()){
   const at=xy(x,z),look=xy(a,b);
   cast.push({id:20+j,view:{at,look,activity:j===2?'phone':'idle',y:district.floor(...at)},visit:j===2?'phone':'idle'});
  }
 }
 return {graph,cast};
}
