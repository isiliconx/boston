import * as T from 'three';
import {stairSurfaceY} from './train-stairs.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const cl=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=cl(x);return x*x*(3-2*x);};
const hor=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function buildStairHandoff({gate:q,platform,inside,point,frame,nav,safePath}){
 const S=q.stair,s=q.side,g=q.group,D=platform.d,z=q.z;
 if(!S||nav.street)return null;
 const depth=(platform.x-q.wx)*s;
 const ix=inside.x*s;
 if(depth<.59||depth>1.78||Math.abs(D-q.d)>1.27||ix<.28||ix>S.inner-.103||Math.abs(inside.z-z)>.58)return null;
 const f=(x,y,Z=z)=>g.localToWorld(V(s*x,y+.003,Z));
 const plat=(d,x)=>point(frame,d,x,nav.floorAt(d,x,s)+.003);
 const edge=q.wx,theEdge=plat(q.d,edge+s*.166);
 if(!safePath(nav,s,{d:q.d,x:edge+s*.315},platform,[],.302,.29))return null;
 const root0=g.localToWorld(inside.clone());
 const nodes=[{pt:root0,id:'cabin',side:0}];
 const insideMark=f(S.inner-.133,S.floor);
 if(hor(root0,insideMark)>.046)nodes.push({pt:insideMark,id:'landing',side:0});
 const treads=S.treads;
 for(let i=treads.length-1;i>=0;i--){
  const t=treads[i];
  nodes.push({pt:f((t.minX+t.maxX)*.5,t.y),id:'tread'+i,side:0,tread:t});
 }
 nodes.push({pt:theEdge,id:'edge',side:1,d:q.d,x:edge+s*.166});
 const outside=plat(D,platform.x);
 const L2=hor(theEdge,outside), count=Math.ceil(L2/.40);
 for(let i=1;i<=count;i++){
  const k=i/count,d=q.d+(D-q.d)*k,x=edge+s*.166+(platform.x-edge-s*.166)*k;
  nodes.push({pt:plat(d,x),id:i===count?'platform':'deck',side:1,d,x});
 }
 const p=nodes.map(p=>p.pt);
 let length=0;
 const sum=[0],L=[];
 for(let i=0;i+1<p.length;i++){
  const m=p[i].distanceTo(p[i+1]);L.push(m);length+=m;sum.push(length);
 }
 if(length>3.82||length<1.34)return null;
 const lastTreadIndex=nodes.findIndex(v=>v.id==='edge')-1;
 const minTurn=sum[1]??.12,maxTurn=sum[lastTreadIndex+1];
 const local=p.map(v=>g.worldToLocal(v.clone()));
 const planeIndex=Math.max(0,local.findIndex(v=>v.x*s>=S.plane)-1);
 const planeStart=local[planeIndex],planeEnd=local[planeIndex+1],kk=cl((S.plane-planeStart.x*s)/((planeEnd.x-planeStart.x)*s));
 const doorPlane=sum[planeIndex]+L[planeIndex]*kk;
 const riskStart=doorPlane-.35,riskEnd=doorPlane+.40;

 function indexAt(d){
  for(let i=0;i<L.length;i++)if(d<=sum[i+1]||i===L.length-1)return i;
  return L.length-1;
 }
 function at(d,target=V()){
  const i=indexAt(d),k=cl((d-sum[i])/L[i]);
  // Near the sill the torso travels steadily; the independent feet handle
  // the actual vertical risers instead of hopping the body up each surface.
  return target.copy(p[i]).lerp(p[i+1],k);
 }
 function floorWorldAt(target,eps=.007){
  const v=g.worldToLocal(target.clone()), x=v.x*s;
  if(x<=S.outer+eps&&x>=S.inner-.57){
   const y=x<S.inner?S.floor:stairSurfaceY(S,x,v.z,eps);
   return y===null?null:f(x,y,v.z).y-.003;
  }
  let worldClosest=q.d,err=Infinity;
  for(let i=-9;i<=9;i++){
   const d=q.d+i*.16,t=point(frame,d,0,0), dir=V(1,0,0).applyQuaternion(frame(d).quaternion);
   const rx=target.clone().sub(t).dot(dir);
   const v=nav.sample(d,s,rx);
   if(!v?.inBounds)continue;
   const w=point(frame,d,rx,v.floor),dx=(target.x-w.x)**2+(target.z-w.z)**2;
   if(dx<err){err=dx;worldClosest=w.y;}
  }
  return err<.16**2?worldClosest:null;
 }
 function contact(n,leg,dir){
  const {tread:t}=n;
  const lateral=(leg===0?1:-1)*.097*dir;
  if(t){
   // Shift the ankle toward the outer heel on ascent and inward on descent.
   // This leaves enough length on the useful part of the tread for the toe.
   return f((t.minX+t.maxX)*.5-dir*.043,t.y,z-lateral*s);
  }
  if(n.side===1){
   const d=n.d+lateral*s;
   // Feet stay parallel to the entrance until both reach the deck, then
   // step along the platform. Use the rendered ramp/deck height per sole.
   return plat(d,n.x);
  }
  const v=g.worldToLocal(n.pt.clone());
  return f(v.x*s,S.floor,v.z-lateral*s);
 }
 const table=new Map();
 function choreography(dir){
  if(table.has(dir))return table.get(dir);
  const arr=dir>0?nodes:nodes.slice().reverse(),ds=dir>0?sum:sum.slice().reverse().map(x=>length-x);
  const contacts=[contact(arr[0],0,dir),contact(arr[0],1,dir)];
  const frames=[];
  for(let j=1;j<arr.length;j++){
   const leg=(j-1)%2, dest=contact(arr[j],leg,dir), from=contacts[leg], planted=contacts[1-leg];
   const top=Math.max(from.y,dest.y,
    ...arr.slice(Math.max(0,j-2),j+1).map(n=>n.pt.y));
   frames.push({leg,from,dest,plant:planted,top,lo:ds[j-1],hi:ds[j],rise:dest.y-from.y,
    name:arr[j].id,contact:arr[j]});
   contacts[leg]=dest;
  }
  // Close the trailing foot onto the same landing; blended into natural idle
  // at the end of a normal crossing, never left on a riser or in the gap.
  const end=arr.at(-1),last=frames.at(-1);
  const together=contact(end,1-last.leg,dir);
  table.set(dir,{frames,contacts,together,last,arr,ds});
  return table.get(dir);
 }
 function gait(d,dir){
  const {frames,contacts,together,last}=choreography(dir);
  const x=dir>0?d:length-d;
  const j=frames.findIndex(S=>x<=S.hi+1e-7),w=frames[j<0?frames.length-1:j];
  const phase=cl((x-w.lo)/(w.hi-w.lo));
  const terminal=w===last;
  const swing=cl((phase-.055)/(terminal?.67:.84));
  const rising=Math.abs(w.rise)>.059;
  const a=rising?ease((swing-.255)/.51):ease((swing-.13)/.73);
  const foot=w.from.clone().lerp(w.dest,a);
  // Fly over both nosings with the toes before landing. The plant remains
  // completely fixed in world coordinates, even during a reversing close.
  if(rising){
   const high=w.top+.047;
   if(swing<.28)foot.y=w.from.y+(high-w.from.y)*ease(swing/.28);
   else if(swing>.81)foot.y=high+(w.dest.y-high)*ease((swing-.81)/.19);
   else foot.y=high;
  }else foot.y=(1-a)*w.from.y+a*w.dest.y+.074*Math.sin(Math.PI*swing);
  const F=[];
  F[w.leg]=foot;F[1-w.leg]=w.plant.clone();
  let support=1-w.leg;
  if(terminal&&phase>.725){
   // Plant the lead foot, then collect the trailing foot on the landing.
   const k=ease((phase-.725)/.275);
   F[w.leg].copy(w.dest);F[1-w.leg].lerp(together,k);
   F[1-w.leg].y+=.056*Math.sin(Math.PI*k);
   support=w.leg;
  }
  return {feet:F,support,phase,j,direction:dir,level:w.name};
 }
 return {p,sum,length,at,gate:q,stair:S,platform,inside,doorPlane,riskStart,riskEnd,
  firstTurn:minTurn,lastTurn:maxTurn,floorWorldAt,gait,choreography};
}

export function stairOpenHalfWidth(profile,door) {
 const half=profile.doorW*.5;
 // PCC pairs fold into their jambs. Sliding flat leaves have a virtually
 // linear opening; the fold clearance shrinks faster through the middle.
 if(profile.heritage)return Math.max(0,(half-.024)*(1-Math.cos(1.48*cl(door)))-.034);
 return Math.max(0,cl(door)*(half-.023));
}
