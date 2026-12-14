import * as T from 'three';
import {surfaceSections} from './terminal-leads.js';

const clamp=(t,a=0,b=1)=>Math.max(a,Math.min(b,t));
const cellSize=30;
const fwd=new T.Vector3(0,0,-1);
const side=new T.Vector3(1,0,0);
export const ROAD_PROFILE_PADDING=Object.freeze({side:.205,end:.11,rail:.12});
export const sweptCarHalfWidth=model=>model.width*.5+ROAD_PROFILE_PADDING.side;
export const sweptCarHalfLength=model=>model.length*.5+ROAD_PROFILE_PADDING.end;
const key=(x,z)=>x+','+z;

// Slab intersection in the *oriented vehicle's* frame, not a distance test
// on the center. Inflating the box by the train envelope is conservative at
// its corners, including curve overhang, mirror width and a small air gap.
function hitBox(u,v,x,z,w,h){
 let lo=0,hi=1;
 for(const [k,d,e] of [[u,x,w],[v,z,h]]){
  if(Math.abs(d)<1e-8){if(Math.abs(k)>e)return false;continue;}
  const b=(-e-k)/d,c=(e-k)/d;
  lo=Math.max(lo,Math.min(b,c));hi=Math.min(hi,Math.max(b,c));
  if(lo>hi)return false;
 }
 return true;
}

export function railTrafficGuard(path,frame,{step=3.0,margin=0}={}){
 const bins=new Map(),debug=[];
 const line=path?.route??'';
 // Includes the worst body half breadth and sensible curve swing. Offsets
 // refer to track center, not to the rails inside the standard-gauge pair.
 const reach=(line.startsWith('Green')||line==='Mattapan'?1.65:1.78)+ROAD_PROFILE_PADDING.rail+margin;
 for(const s of surfaceSections(path,frame)){
  if(s.type==='tunnel')continue;
  const count=Math.max(1,Math.ceil((s.end-s.start)/step));
  let starts;
  for(let j=0;j<=count;j++){
   const d=s.start+(s.end-s.start)*j/count,F=frame(d);
   if(!F?.position||!F.quaternion)continue;
   const ends=[F.position,new T.Vector3(-(F.spacing??0),0,0).applyQuaternion(F.quaternion).add(F.position)];
   if(starts)for(let i=0;i<(s.single?1:2);i++){
    const a=starts[i],b=ends[i],r=reach+(s.single?2:0);
    if(a.distanceToSquared(b)<.008)continue;
    const segment={a,b,r};debug.push(segment);
    for(let x=Math.floor((Math.min(a.x,b.x)-r-4.3)/cellSize);x<=Math.floor((Math.max(a.x,b.x)+r+4.3)/cellSize);x++)
     for(let z=Math.floor((Math.min(a.z,b.z)-r-4.3)/cellSize);z<=Math.floor((Math.max(a.z,b.z)+r+4.3)/cellSize);z++){
      const k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(segment);
     }
   }
   starts=ends;
  }
 }
 const X=new T.Vector3(),Z=new T.Vector3();
 function intersects(position,orientation,model){
  const candidates=bins.get(key(Math.floor(position.x/cellSize),Math.floor(position.z/cellSize)));
  if(!candidates)return false;
  X.copy(side).applyQuaternion(orientation);Z.copy(fwd).applyQuaternion(orientation);
  X.y=0;Z.y=0;X.normalize();Z.normalize();
  const hx=sweptCarHalfWidth(model),hz=sweptCarHalfLength(model);
  for(const {a,b,r}of candidates){
   const deltaX=b.x-a.x,deltaZ=b.z-a.z,ll=deltaX*deltaX+deltaZ*deltaZ;
   const ax=a.x-position.x,az=a.z-position.z;
   const u=clamp(-(ax*deltaX+az*deltaZ)/Math.max(.001,ll));
   const rayY=a.y+(b.y-a.y)*u;
   // A road safely below an elevated railroad (or above one) is counted
   // separately; a near same-grade crossing remains reserved all the time.
   if(position.y+model.height+.32<rayY||position.y>rayY+4.4)continue;
   const px=ax+deltaX*u,pz=az+deltaZ*u;
   if(px*px+pz*pz>(Math.hypot(hx,hz)+r)**2)continue;
   if(hitBox(ax*X.x+az*X.z,ax*Z.x+az*Z.z,deltaX*X.x+deltaZ*X.z,deltaX*Z.x+deltaZ*Z.z,hx+r,hz+r))return true;
  }
  return false;
 }
 return {intersects,segments:debug,reach};
}

export function safeTrafficRuns(length,at,allowed,{step=1.25,minimum=15}={}){
 // Boundaries are moved a full sample inward, rather than interpolating
 // across a banned interval. Rendering also rechecks each exact pose.
 const n=Math.max(1,Math.ceil(length/step)),track=[];
 let start=null;
 for(let i=0;i<=n;i++){
  const d=length*i/n,ok=allowed(at(d));
  if(ok&&start==null)start=d;
  if((!ok||i===n)&&start!=null){
   const end=ok?d:length*Math.max(0,i-2)/n;
   const a=start+(start>.05?length/n:0);
   if(end-a>=minimum)track.push([a,end]);
   start=null;
  }
 }
 return track;
}

const QX=new T.Vector3(),QZ=new T.Vector3(),PX=new T.Vector3(),PZ=new T.Vector3();
function axis(v,axis,q){return v.copy(axis).applyQuaternion(q).setY(0).normalize();}
export function roadVehicleOverlaps(a,modelA,b,modelB,extra=0){
 if(!a?.position||!b?.position)return false;
 const dx=a.position.x-b.position.x,dz=a.position.z-b.position.z;
 if(dx*dx+dz*dz>46||Math.abs(a.position.y-b.position.y)>Math.max(modelA.height,modelB.height)+.25)return false;
 axis(QX,side,a.orientation);axis(QZ,fwd,a.orientation);
 axis(PX,side,b.orientation);axis(PZ,fwd,b.orientation);
 const aw=sweptCarHalfWidth(modelA),al=sweptCarHalfLength(modelA),bw=sweptCarHalfWidth(modelB),bl=sweptCarHalfLength(modelB);
 return ![QX,QZ,PX,PZ].some(v=>Math.abs(dx*v.x+dz*v.z)>extra+
   aw*Math.abs(QX.dot(v))+al*Math.abs(QZ.dot(v))+bw*Math.abs(PX.dot(v))+bl*Math.abs(PZ.dot(v)));
}
