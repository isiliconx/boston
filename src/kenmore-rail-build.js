import {KENMORE_CORE_X,mappedKenmoreCenter} from './kenmore-fit.js';
import {KENMORE_TRACKS_NORTH_TO_SOUTH} from './kenmore-track.js';
import {Vector3,Quaternion,Euler} from 'three';

export function atKenmore(frame,pathStop,x){
 let d=pathStop.d;
 for(let k=0;k<12;k++){
  const p=frame.point(d),a=frame.point(d+.8),denom=(a.x-p.x)/.8;
  if(Math.abs(denom)<.16)break;
  const ds=(x-p.x)/denom;
  d+=Math.max(-152,Math.min(152,ds));if(Math.abs(ds)<.0001)break;
 }
 return d;
}
export function kenmoreRailZone(frame,stop){
 if(!frame?.kenmoreFitted||stop?.parentId!=='place-kencl')return null;
 const d0=atKenmore(frame,stop,KENMORE_CORE_X[0]),d1=atKenmore(frame,stop,KENMORE_CORE_X[1]);
 return [Math.min(d0,d1),Math.max(d0,d1)];
}
export function kenmoreStationZone(frame,stop){
 const q=kenmoreRailZone(frame,stop);if(!q)return null;
 return [q[0]+.60,q[1]-3.30];
}
// A centerline adapter with the same parameter as the active frame but an
// independent position and yaw. Accepts only the exact Kenmore station box.
const qrot=new Euler(0,0,0,'YXZ');
export function kenmoreSkinFrame(frame,id){
 const at=d=>{
  const {x,y}=frame.point(d),p=mappedKenmoreCenter(id,x);
  return new Vector3(x,y,p?.z??frame.point(d).z);
 };
 const yaw=d=>{const a=at(d-.39),b=at(d+.39);return Math.atan2(a.x-b.x,b.z-a.z)};
 const pitch=d=>frame.pitch(d);
 const point=(d,offset=0,y=0)=>{const p=at(d),a=yaw(d);return p.add(new Vector3(Math.cos(a)*offset,y,-Math.sin(a)*offset))};
 const f=d=>{
  const a=yaw(d),b=pitch(d);
  return {position:at(d),yaw:a,pitch:b,spacing:0,quaternion:new Quaternion().setFromEuler(qrot.set(b,a,0,'YXZ'))};
 };
 return Object.assign(f,{pitch,point,yaw,spacing:()=>0,curve:d=>(yaw(d+2)-yaw(d-2))/4,
  path:frame.path,kenmoreFitted:true});
}
export function stationTracks(frame,stop){
 if(!kenmoreRailZone(frame,stop))return [];
 return KENMORE_TRACKS_NORTH_TO_SOUTH.map(id=>({id,frame:id===stop.id?frame:kenmoreSkinFrame(frame,id)}));
}
