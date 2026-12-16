import data from '../data/kenmore-rails.json' with {type:'json'};

export const KENMORE_TRACKS_NORTH_TO_SOUTH=Object.freeze(['70151','71151','71150','70150']);
const axis=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const byStop=new Map();
for(const [id,source] of Object.entries(data.tracks)){
 const direction=id.endsWith('51')?'outbound':'inbound';
 let last=null,chainage=0;
 const points=source.points.map(({node,xz:[x,z]})=>{
  if(last){
   if(Math.sign(x-last.x)!==(direction==='inbound'?1:-1))throw Error('Non-monotonic Kenmore centerline '+id);
   chainage+=Math.hypot(x-last.x,z-last.z);
  }
  return last=Object.freeze({x,z,chainage,node});
 });
 byStop.set(id,Object.freeze({id,direction,way:source.way,version:source.version,length:chainage,
  points:Object.freeze(points),x0:Math.min(points[0].x,points.at(-1).x),x1:Math.max(points[0].x,points.at(-1).x)}));
}
export const KENMORE_SHARED_X=Object.freeze([
 Math.max(...[...byStop.values()].map(p=>p.x0)),
 Math.min(...[...byStop.values()].map(p=>p.x1))
]);
export const kenmoreTrack=id=>byStop.get(String(id))??null;
function interpolate(a,b,t){
 return {x:axis(a.x,b.x,t),z:axis(a.z,b.z,t),chainage:axis(a.chainage,b.chainage,t)};
}
export function atMappedX(id,x){
 const p=kenmoreTrack(id);
 if(!p||!Number.isFinite(x)||x<p.x0||x>p.x1)return null;
 const i=p.points.findIndex((b,j)=>j>0&&x>=Math.min(b.x,p.points[j-1].x)&&x<=Math.max(b.x,p.points[j-1].x));
 const a=p.points[i-1],b=p.points[i];
 return interpolate(a,b,(x-a.x)/(b.x-a.x));
}
const connected=new Map(Object.entries(data.connected??{}).map(([id,{ways,points}])=>{
 const byX=points.map(({xz:[x,z],node})=>Object.freeze({x,z,node})).sort((a,b)=>a.x-b.x);
 return [id,Object.freeze({ways:Object.freeze(ways),points:Object.freeze(byX),west:byX[0].x,east:byX.at(-1).x})];
}));
export function kenmoreConnectedAtX(id,x){
 const r=connected.get(String(id));
 if(!r||!Number.isFinite(x)||x<r.west||x>r.east)return null;
 const b=r.points.findIndex((p,i)=>i>0&&p.x>=x),a=r.points[b-1],q=r.points[b];
 return {x,z:axis(a.z,q.z,(x-a.x)/(q.x-a.x)),ways:r.ways};
}
// Chainage follows the oriented OSM way, not the GTFS trip distance.
// Optional [minX,maxX] restricts a projection to the common station core.
export function projectKenmoreChainage(id,x,z,range=null){
 const p=kenmoreTrack(id);
 if(!p||!Number.isFinite(x)||!Number.isFinite(z))return null;
 const [lo,hi]=range??[p.x0,p.x1],minX=Math.max(lo,p.x0),maxX=Math.min(hi,p.x1);
 if(maxX<minX)return null;
 let best=null;
 for(let i=1;i<p.points.length;i++){
  const a=p.points[i-1],b=p.points[i],dx=b.x-a.x,dz=b.z-a.z;
  const x0=Math.max(minX,Math.min(a.x,b.x)),x1=Math.min(maxX,Math.max(a.x,b.x));
  if(x1<x0)continue;
  const t0=(x0-a.x)/dx,t1=(x1-a.x)/dx;
  const dot=((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),t=Math.max(Math.min(t0,t1),Math.min(Math.max(t0,t1),dot));
  const q=interpolate(a,b,t),distance=Math.hypot(q.x-x,q.z-z);
  if(!best||distance<best.distance)best={...q,distance};
 }
 return best;
}
export function atKenmoreChainage(id,s){
 const p=kenmoreTrack(id);
 if(!p||!Number.isFinite(s)||s<0||s>p.length)return null;
 const i=p.points.findIndex((q,j)=>j>0&&q.chainage>=s),a=p.points[i-1],b=p.points[i];
 return interpolate(a,b,clamp((s-a.chainage)/(b.chainage-a.chainage)));
}

const pairs={outbound:['70151','71151'],inbound:['71150','70150']};
export function kenmoreIslandAtX(direction,x){
 const ids=pairs[direction];
 if(!ids)return null;
 const [north,south]=ids.map(id=>atMappedX(id,x));
 if(!north||!south)return null;
 return {x,north,south,gap:south.z-north.z,centerZ:(south.z+north.z)*.5};
}
