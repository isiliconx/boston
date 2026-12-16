import {KENMORE_DECK} from './kenmore-fit.js';
import {KENMORE_PLATFORM_X,makeKenmoreFloors,islandAt,kenmoreLocal,kenmoreWorld} from './kenmore-floors.js';
import {atKenmore} from './kenmore-rail-build.js';
import {projectTrack} from './kendall-layout.js';
const clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
let layout;
const fixedPlan=()=>layout??=makeKenmoreFloors();
export function kenmoreDir(stop){return stop.id.endsWith('51')?'outbound':'inbound';}
export function kenmoreNav({route,stop,frame}){
 const plan=fixedPlan(),dir=kenmoreDir(stop),preferredSide=stop.side<0?-1:1;
 const [a,b]=KENMORE_PLATFORM_X.map(x=>atKenmore(frame,stop,x)),start=Math.min(a,b),end=Math.max(a,b);
 const friend=dir==='outbound'?stop.id==='71151'?'70151':'71151':stop.id==='71150'?'70150':'71150';
 const dirIsland=plan.islands.find(l=>l.id===dir),stairSolids=[...plan.cells.values()].filter(c=>c.side===dir);
 const liftSolids=plan.lifts.filter(l=>l.levels.some(q=>q.island===dir));
 const projected=(point)=>{const [x,z]=kenmoreWorld(...point);return projectTrack(frame,stop,x,z)};
 const edgeSign=preferredSide;
 const back=d=>{
  const r=frame.point(d),a=kenmoreLocal(r.x,r.z),s=islandAt(dir,a[0]);if(!s)return edgeSign*3.55;
  const target= Math.abs(a[1]-s.z0)<Math.abs(a[1]-s.z1)?s.z1:s.z0;
  return (target-a[1])/(-Math.sin(frame.yaw(d))||1);
 };
 const samples=new Map();
 function sample(d,side=preferredSide,x){
  if(side!==preferredSide||!Number.isFinite(d))return null;
  const edge=1.405*edgeSign,f=back(d),minX=Math.min(edge,f),maxX=Math.max(edge,f),inBounds=d>=start&&d<=end&&
    (!Number.isFinite(x)||x>=minX&&x<=maxX);
  return {side,inside:true,opposite:false,edge,back:f,minX,maxX,width:maxX-minX,d,start,end,
   y:KENMORE_DECK-frame.point(d).y,floor:KENMORE_DECK-frame.point(d).y,inBounds,street:false};
 }
 function walkSpans(d,{side=preferredSide,radius=.22}={}){
  const p=sample(d,side);if(!p?.inBounds||d<start+radius||d>end-radius)return [];
  const key=String(d.toFixed(3))+'/'+radius;if(samples.has(key))return samples.get(key);
  const clear=u=>{
   const pos=frame.point(d,u),q=kenmoreLocal(pos.x,pos.z);
   if(!dirIsland.contains(...q,Math.max(0,radius-.014)))return false;
   for(const c of stairSolids){
    const x=c.along(...q),z=c.lateral(...q);if(x>.22-radius&&x<c.length+.10&&Math.abs(z)<c.width*.5+radius&&x<c.length*.56)return false;
   }
   return !liftSolids.some(l=>Math.abs(l.at[0]-q[0])<l.width*.5+radius&&Math.abs(l.at[1]-q[1])<l.width*.5+radius);
  };
  const span=[];let edge=null;
  const lo=p.minX+radius,hi=p.maxX-radius,n=Math.max(1,Math.ceil((hi-lo)/.075));
  const binary=(a,b,good)=>{for(let j=0;j<6;j++){const m=(a+b)*.5;if(clear(m)===good)b=m;else a=m}return (a+b)*.5;};
  for(let i=0;i<=n;i++){
   const v=lo+(hi-lo)*i/n,w=lo+(hi-lo)*(i-1)/n;
   if(clear(v)){if(edge===null)edge=i===0?v:binary(w,v,true);if(i===n)span.push([edge,v]);}
   else if(edge!==null){span.push([edge,binary(w,v,false)]);edge=null;}
  }
  if(samples.size>4200)samples.clear();samples.set(key,span);return span;
 }
 const canStand=(d,x,o)=>Number.isFinite(x)&&walkSpans(d,o).some(([a,b])=>x>=a&&x<=b);
 const safe=(d,x,{side=preferredSide,radius=.22}={})=>{
  if(!Number.isFinite(d+x))return null;
  let best=null,score=Infinity;
  for(const ds of [0,-.23,.23,-.53,.53,-.98,.98,-1.7,1.7]){
   const a=clamp(d+ds,start+radius,end-radius);
   for(const [lo,hi] of walkSpans(a,{side,radius})){
    const p=clamp(x,lo,hi),q=Math.hypot(a-d,p-x);if(q<score){score=q;best={d:a,x:p,y:KENMORE_DECK-frame.point(a).y,side};}
   }
  }
  return best;
 };
 const queueOpenings=plan.mouths.filter(a=>a.island===dir).map((a,i)=>{
  const q=projected(a.approach),s=sample(q.d,preferredSide,q.x);
  const foot=projected(a.at);
  return {d:q.d,x:q.x,y:s?.floor??.34,side:preferredSide,id:'kenmore-flight-'+i,weight:i?.7:1,
   mouth:{minD:Math.min(q.d,foot.d)-.50,maxD:Math.max(q.d,foot.d)+.58,minX:Math.min(q.x,foot.x)-.56,maxX:Math.max(q.x,foot.x)+.56}};
 });
 return {start,end,walkEnd:end,sides:[preferredSide],length:end-start,street:false,preferredSide,portals:[],queueOpenings,
  obstructions:[],rampFurniture:[],sample,canStand,walkSpans,clamp:safe,floorAt:(d,x,side)=>sample(d,side,x)?.floor??null,friend};
}
