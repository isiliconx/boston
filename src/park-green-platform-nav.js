import {PARK_GREEN as P,PARK_GREEN_RAIL as R,parkGreenDeck} from './park-green-layout.js';
import {parkGreenCanStand} from './park-green-motion.js';
import {parkGreenDeckDatum,parkRailLocal,parkRailWorld} from './park-green-fit.js';
import {projectTrack} from './kendall-layout.js';

const face={1:-1,2:1,4:1};
const bound=(x,min,max)=>Math.max(min,Math.min(x,max));
const step=.10;

export function parkGreenPlatformNav({frame,stop,terrain}={}){
 const track=frame?.parkGreenTrack,side=face[track];
 if(!side||stop?.parentId!==P.station)return null;
 const kind=track===4?'east':'west',leg=P[kind],datum=parkGreenDeckDatum(terrain);
 const toTrack=([x,s])=>projectTrack(frame,stop,...parkRailWorld(x,s));
 const toLocal=(d,x=0)=>{
  const p=frame.point(d,x);return parkRailLocal(p.x,p.z);
 };
 // The three route frames point in different directions, but the painted deck
 // edges are shared. Intersect their normal with the same plan used by art.
 function bounds(d){
  const [x,s]=toLocal(d),[X,S]=toLocal(d,1),dx=X-x,ds=S-s;
  if(Math.abs(dx)<.10)return null;
  const cuts=[0,1].map(i=>{
   let u=0;
   for(let k=0;k<7;k++)u=(parkGreenDeck(kind,s+ds*u)[i]-x)/dx;
   return u;
  });
  return track===2?[cuts[1],cuts[0]]:cuts;
 }
 const ends=[R.first,R.last].flatMap(s=>parkGreenDeck(kind,s).map(x=>toTrack([x,s]).d));
 const start=Math.min(...ends),end=Math.max(...ends);
 const floorAt=(d)=>datum-frame.point(d).y;
 function sample(d,want=side,x){
  if(want!==side||!Number.isFinite(d))return null;
  const edges=bounds(d);if(!edges)return null;
  const [edge,back]=edges,minX=Math.min(edge,back),maxX=Math.max(edge,back);
  const local=toLocal(d,Number.isFinite(x)?x:(edge+back)/2);
  const [a,b]=parkGreenDeck(kind,local[1]);
  const inBounds=d>=start&&d<=end&&local[1]>=R.first-1e-6&&local[1]<=R.last+1e-6&&local[0]>=a-1e-6&&local[0]<=b+1e-6;
  const y=floorAt(d);
  return {side,inside:track!==4,opposite:false,edge,back,minX,maxX,width:maxX-minX,d,start,end,y,floor:y,inBounds,street:false};
 }
 function canStand(d,x,{side:want=side,radius=.22}={}){
  return want===side&&Number.isFinite(d+x)&&d>=start&&d<=end&&parkGreenCanStand(kind,...toLocal(d,x),radius);
 }
 const cached=new Map();
 function walkSpans(d,{side:want=side,radius=.22}={}){
  if(want!==side||!Number.isFinite(d)||d<start||d>end)return [];
  const key=d+'/'+radius;if(cached.has(key))return cached.get(key);
  const q=sample(d);if(!q)return [];
  const spans=[],length=q.width,n=Math.max(1,Math.ceil(length/step));
  const clear=x=>canStand(d,x,{radius});
  const crossing=(lo,hi,leftClear)=>{
   for(let j=0;j<8;j++){
    const m=(lo+hi)/2;if(clear(m)===leftClear)lo=m;else hi=m;
   }
   return leftClear?lo:hi;
  };
  let prev=q.minX,was=clear(prev),lo=was?prev:null;
  for(let i=1;i<=n;i++){
   const v=q.minX+i*length/n,good=clear(v);
   if(good&&!was)lo=crossing(prev,v,false);
   if(!good&&was){spans.push([lo,crossing(prev,v,true)]);lo=null;}
   if(good&&i===n)spans.push([lo,v]);
   prev=v;was=good;
  }
  if(cached.size>=1600)cached.clear();
  cached.set(key,spans);
  return spans;
 }
 function clamp(d,x,{side:want=side,radius=.22}={}){
  if(want!==side||!Number.isFinite(d+x))return null;
  let best=null,score=Infinity;
  for(const delta of [0,-.2,.2,-.48,.48,-.92,.92,-1.54,1.54,-2.42,2.42]){
   const dd=bound(d+delta,start+radius,end-radius);
   for(const [lo,hi] of walkSpans(dd,{radius})){
    const xx=bound(x,lo,hi),dist=Math.hypot(xx-x,dd-d);
    if(dist<score){best={d:dd,x:xx,y:floorAt(dd),side};score=dist;}
   }
   if(Math.abs(delta)>score)break;
  }
  return best;
 }
 const extent=(lo,hi,half)=>{
  const points=[lo,hi].flatMap(d=>[-half,half].map(x=>toTrack(leg.at(x,d))));
  return {minD:Math.min(...points.map(p=>p.d)),maxD:Math.max(...points.map(p=>p.d)),
   minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x))};
 };
 // Path search uses only the longitudinal limits of this broad-phase box.
 // Actual collision is always the oriented opening, not its bounding box.
 const obstructions=[{id:'park-green-'+kind+'-flight',kind:'stair opening',side,opposite:false,...extent(.12,leg.length+.055,leg.width*.5+.18)}];
 const queueOpenings=[{side,mouth:extent(-.84,.27,leg.width*.5+.18)}];
 return {track,kind,frame,start,end,walkEnd:end,length:end-start,street:false,
  sides:[side],preferredSide:side,portals:[],obstructions,queueOpenings,rampFurniture:[],
  sample,floorAt:(d,x,want=side)=>want===side&&Number.isFinite(d)?floorAt(d):null,canStand,walkSpans,clamp};
}
