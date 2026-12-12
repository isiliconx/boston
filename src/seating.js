import {walkingFloor} from './walking.js';
import {nearestSeat,seatStandingPoint} from './passenger-seat.js';

const limit=v=>Math.min(1,Math.max(0,v));
const ease=t=>{t=limit(t);return t*t*(3-2*t)};
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const eye=(p,h=1.61)=>({x:p.x,y:p.y+h,z:p.z});

// Eye movement follows the checked aisle and knee waypoints. Feet are kept
// on the reserved aisle point, never promoted to a free-walkable seat area.
function phases(points,brisk=false){
 let time=0;
 const path=[];
 for(let k=0;k<points.length-1;k++){
  const from=points[k],to=points[k+1],distance=dist(from,to);
  const dt=Math.max(distance/(brisk?1.9:1.52),Math.abs(from.y-to.y)/.81);
  if(dt>.001)path.push({from,to,start:time,dt});
  time+=dt;
 }
 return {path,total:Math.max(time,.01)};
}
function along(curve,time){
 const segment=curve.path.find(p=>p.start+p.dt>=time)??curve.path.at(-1);
 if(!segment)return null;
 const {from:a,to:b,start,dt}=segment,u=ease((time-start)/dt);
 return {x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u),z:lerp(a.z,b.z,u)};
}
export function availableSeat(w){
 const a=w.walker;
 if(!a.active||a.cross||a.target||a.outside||a.rest)return null;
 return nearestSeat({train:w.train,index:a.car,x:a.x,z:a.z,pan:w.pan,people:w.commuters?.people});
}
export function sitNear(w,target=availableSeat(w)){
 const a=w.walker;
 if(!target||!a.active||a.outside||a.cross||a.target||a.rest||target.index!==a.car)return false;
 const start=eye({x:a.x,z:a.z,y:walkingFloor(w.train.cars[a.car].profile,a.z)});
 const path=phases([start,eye(target.stand),eye(target.knee,1.485),target]);
 a.rest={seat:target,phase:'sit',pose:start,time:0,curve:path,yaw:w.pan,turn:delta(w.pan,target.yaw)};
 a.speed=0;a.pressure=0;
 return true;
}
export function rise(w,exit=false){
 const a=w.walker,r=a.rest;
 if(!r)return false;
 if(r.phase==='stand'){r.exit||=exit;return true}
 if(r.phase==='sit'){r.standSoon=true;r.exit||=exit;return true}
 const stand=seatStandingPoint({train:w.train,index:a.car,seat:r.seat,people:w.commuters?.people});
 if(!stand)return false;
 r.step=stand;r.phase='stand';r.exit=exit;r.time=0;
 r.curve=phases([r.seat,eye(stand.knee,1.485),eye(stand)],true);
 return true;
}
export function stepSeat(w,dt){
 const a=w.walker,r=a.rest;
 if(!r)return null;
 a.since+=dt;
 if(r.phase==='seated')return null;
 r.time=w.reduced?r.curve.total:r.time+dt;
 const t=limit(r.time/r.curve.total);
 r.pose=along(r.curve,r.time);
 if(r.phase==='sit')w.pan=r.yaw+ease(t)*r.turn;
 if(t<1)return null;
 if(r.phase==='sit'){
  r.pose=r.seat;
  a.x=r.seat.stand.x;a.z=r.seat.stand.z;
  r.phase='seated';
  if(r.standSoon&&!rise(w,r.exit)){r.standSoon=false;r.exit=false;return 'blocked'}
  return r.phase==='seated'?'seated':null;
 }
 a.x=r.step.x;a.z=r.step.z;a.rest=null;
 return r.exit?'exit':'standing';
}
