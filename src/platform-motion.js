// Rail presentation interpolates actual observations and published calls.
// Never use this motion as evidence for vehicle identity or boarding.
import {clamp} from './geometry.js';
const extent={Red:64,Orange:60,Blue:45,Mattapan:7.1};
export function platformMotionEnvelope(route,platformHalf=0){
 const half=extent[route]??23;
 const light=route==='Mattapan'||route.startsWith('Green');
 const approach=Math.max(light?110:185,platformHalf+half+34);
 const clear=Math.max(approach+15,platformHalf+half+132);
 return {half,approach,clear,lead:Math.max(light?24:29,Math.ceil(approach/(light?6.8:8.8))+9),
  limit:route==='Mattapan'?8.3:light?10.5:14.5,entrySpeed:light?5.6:9.4};
}
// For an unimpeded timetable approach we know when the train has to be at
// rest. Do not chase an eased position with another controller: both curves
// contribute lag and the car can still be rolling after the advertised stop.
// Cruise for a quarter of the run. Over the rest use a cubic speed curve
// whose acceleration goes to zero at both ends, integrated analytically.
// Its mean speed is 5/8 of cruise speed and peak deceleration is 3.2 d/t².
// If the first observation is very late, stretch travel, never the dwell.
export function approachPlan(distance,seconds,limit){
 if(!(distance>0))return null;
 const duration=Math.max(seconds,1.6*distance/limit,Math.sqrt(3.2*distance/1.02));
 return {remaining:duration,braking:.75*duration,cruise:1.6*distance/duration};
}
export function shuntPlan(distance,light,seconds=Infinity,speedLimit=Infinity){
 const limit=Math.min(light?5.8:7.8,speedLimit),accel=.70;
 // Invert both limits when an earlier train occupies the running track:
 // shorten the pullout instead of using more power or changing departure.
 distance=Math.min(distance,limit*seconds/1.875,accel*seconds**2/5.774);
 if(!(distance>0))return null;
 const duration=Math.max(1.875*distance/limit,Math.sqrt(5.774*distance/accel));
 return {shuntDistance:distance,duration,remaining:duration};
}
export function advanceApproach(state,berth,dt,direction=1){
 const p=state.plan;
 p.remaining=Math.max(0,p.remaining-dt);
 if(p.shuntDistance){
  // The terminal pullout starts and ends at rest, with no impulse when
  // the timetable releases a parked train onto the platform track.
  const u=p.remaining/p.duration;
  state.d=berth-direction*p.shuntDistance*u*u*u*(10+u*(-15+6*u));
  state.speed=30*p.shuntDistance/p.duration*(u*(1-u))**2;
  return;
 }
 const u=Math.min(1,p.remaining/p.braking);
 state.speed=p.cruise*u*u*(3-2*u);
 const room=p.cruise*(Math.max(0,p.remaining-p.braking)+p.braking*u*u*u*(1-.5*u));
 state.d=berth-room;
}

export function rollForward(state,aim,dt,limit,{stopAt=Infinity,observedStop=false,exit=false}={}){
 if(!(dt>0))return;
 const stopRoom=Math.max(0,stopAt-state.d),aimRoom=Math.max(0,aim-state.d);
 const remaining=Math.min(stopRoom,aimRoom);
 // A reported arrival permits rolling in immediately. Steady transit fixes
 // instead remain the front edge of the drawable segment until data arrives.
 const acceleration=observedStop?1.10:1.04,brake=1.08;
 const desired=Math.min(limit,Math.sqrt(2*.84*stopRoom),exit?Infinity:Math.sqrt(2*.91*aimRoom));
 const speed=clamp(desired,Math.max(0,state.speed-brake*dt),state.speed+acceleration*dt);
 const step=Math.min(remaining,(state.speed+speed)*dt*.5);
 state.d+=step;
 state.speed=!exit&&step>=remaining-.00001?0:speed;
}
