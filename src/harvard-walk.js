// The two ramps leave a common paid lobby. In local coordinates +s is
// toward the fare gates; seen from those gates, Alewife is on the right.
// Dimensions along the paths and the signed grade limits are from MBTA
// pathways. The profile *between* those observations is a reconstruction.
import {harvardRampBounds} from './harvard-ramps.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};

export function harvardWalk(p,o){
 if(p.id!=='harsq'||o.threshold?.gateId!=='harsq-071')return p;
 const hall=49.38,short=44.50,split=28*p.rise,grade=split/(hall+short);
 const ramps={top:0,hall,half:1.86,divider:.13,left:-3.98,right:3.98,room:p.room,depth:p.depth};
 // 1.4 m of easing at each end. Integrate the linearly varying grade
 // instead of easing the whole ramp (a long ease exceeds the signed cap).
 ramps.lanes=[true,false].map(upper=>{
  const len=upper?hall:short,a=hall-len,y=grade*len*(upper?1:-1),x=upper?-1.99:1.99;
  const e=1.4;
  const floor=s=>{
   const t=clamp(s-a,0,len),u=Math.min(t,len-t);
   const run=(u<e?u*u/(2*e):u-e*.5)/(len-e);
   return y*(t<len*.5?1-run:run);
  };
  return {upper,x,y,a,b:hall,floor,stopId:upper?'70068':'70067'};
 });
 const source=ramps.lanes.find(l=>l.stopId===o.stop.id),opposite=ramps.lanes.find(l=>l!==source);
 if(!source)return p;
 Object.assign(ramps,{source,opposite});
 const end=hall+p.depth,length=end-source.a,gate=end+1.05,rear=gate+(p.rear-p.gate);
 const pieces=[{s0:source.a,s1:hall,d0:0,d1:hall-source.a,y0:source.y,y1:0,risers:0},
  {s0:hall,s1:end,d0:hall-source.a,d1:length,y0:0,y1:0,risers:0}];
 return {...p,ramps,hall,length,end,gate,rear,top:0,half:ramps.right,at:d=>d+source.a,
  lateral:()=>p.room-.94,eye:s=>source.floor(s)+1.61,floor:source.floor,pieces,
  pieceAt:s=>s<hall?pieces[0]:pieces[1]};
}

// A perpendicular collision at the divider must not snap the passenger
// into the other lane. The floor is common where changing sides is legal.
function laneLimits(state,lane,s){
 const p=state.hall.profile,r=p.ramps;
 if(s>=r.hall+.44)return [-p.room+.94,p.room-.94];
 const [l,h]=harvardRampBounds(r,lane,s),margin=.403;
 const end=lane===r.source?state.sourceLimit:state.targetLimit;
 const w=end??.63;
 const t=smooth((s-lane.a-.18)/1.48);
 return [lane.x-w+(l+margin-lane.x+w)*t,lane.x+w+(h-margin-lane.x-w)*t];
}

export function rampPosition(state){
 const r=state.hall.profile.ramps,s=state.step+r.source.a;
 const lane=state.rampLane??r.source;
 return {x:state.x,s,y:lane.floor(s),slope:(lane.floor(s+.48)-lane.floor(s-.48))/.96};
}
export function rampMotion(state,{dt,forward=0,right=0,pan=0,brisk=false}){
 const profile=state.hall.profile,r=profile.ramps;
 const manual=Math.hypot(forward,right);
 if(manual>.06)state.turning=state.auto=false;
 const before=state.step+r.source.a,old=state.x;
 let lane=state.rampLane??r.source;
 const speed=brisk?2.43:state.auto?1.7:1.59;
 const gain=speed/Math.max(1,manual);
 let ds=state.auto?(state.back?-1:1)*speed:(Math.cos(pan)*forward+Math.sin(pan)*right)*gain;
 const dx=state.auto?clamp((lane.x-old)*3,-speed,speed):(Math.cos(pan)*right-Math.sin(pan)*forward)*gain;
 if(state.auto&&Math.abs(old-lane.x)>.57)ds*=.12;
 let s=clamp(before+ds*dt,lane.a,profile.end),x=old+dx*dt;
 const junction=r.hall+.44;
 if(before>=junction){
  if(!state.auto)lane=x<0?r.lanes[0]:r.lanes[1];
  if(lane!==r.source&&!state.target)lane=r.source;
  const [lo,hi]=laneLimits(state,lane,junction-.001);
  if(s<junction&&(x<lo||x>hi))s=junction;
 }
 let [lo,hi]=laneLimits(state,lane,s);
 // Keep the lateral trajectory continuous at a taper.
 if(before<junction&&s<before&&(x<lo||x>hi)&&(old<lo-.0001||old>hi+.0001)){
  s=before;[lo,hi]=laneLimits(state,lane,s);
 }
 x=clamp(x,lo,hi);
 const atGate=s>=profile.end-.0001,first=atGate&&!state.visited;
 if(atGate){state.auto=false;state.visited=true;state.back=false}
 state.atGate=atGate;
 state.rampLane=lane;state.step=s-r.source.a;state.x=x;
 const displacement=Math.hypot(s-before,x-old,lane.floor(s)-lane.floor(before));
 const outcome=s<=lane.a+.0001&&ds<-.05?(lane===r.source?'return':'arrive'):null;
 return {displacement,outcome,first};
}

// A guided trip through the square is ordinary movement on the same floor,
// not two separate rides. The two straight lanes meet on the level landing
// and a half-circle of radius 1.99 m turns onto the other ramp. Manual
// input hands the exact intermediate position back to the walking controls.
export function rampTour(state,input){
 const {profile:p}=state.hall,r=p.ramps,start=r.source,end=r.opposite;
 if(Math.hypot(input.forward,input.right)>.06){
  state.rampTour=false;
  return rampMotion(state,input);
 }
 const s=state.step+start.a,join=r.hall+1.69;
 if(!state.auto||s<join-.0001&&state.rampLane===start&&state.turnProgress==null){
  if(!state.auto)return rampMotion(state,input);
  const tick=Math.min(input.dt,(join-s)/1.7);
  return rampMotion(state,{...input,dt:tick});
 }
 const radius=Math.abs(end.x-start.x)/2,direction=Math.sign(end.x-start.x);
 const t=state.turnProgress??0;
 const next=Math.min(Math.PI,t+input.dt*1.43/radius);
 state.step=join+Math.sin(next)*radius-start.a;
 state.x=start.x+(1-Math.cos(next))*direction*radius;
 state.rampLane=next<Math.PI*.5?start:end;
 state.turnProgress=next;
 if(next>=Math.PI){
  state.rampTour=false;
  state.back=true;
 }
 return {displacement:radius*(next-t),pan:-next*direction};
}

// The guided change is not a trip to the fare gates and back to the
// player's original car. Count the actual curve to the other train, and
// keep the signed direction of the destination platform visible throughout.
export function rampGuide(state,walked){
 const r=state.hall?.profile?.ramps;
 if(!r)return null;
 const s=state.step+r.source.a;
 const guided=state.rampTour||state.auto&&state.turnProgress!=null&&state.back&&state.rampLane===r.opposite;
 const platform=guided?r.opposite:state.rampLane;
 const toward=platform.upper?'Alewife':'Ashmont / Braintree';
 const direction=platform.upper?'Up to the Alewife platform':'Down to the inbound platform';
 if(!guided){
  if(!state.back)return {toward};
  const extra=platform===r.source&&state.auto?state.approach.length:0;
  return {toward,instruction:direction,length:state.hall.profile.end-platform.a+extra,distance:state.hall.profile.end-s};
 }
 const radius=Math.abs(r.opposite.x-r.source.x)/2,join=r.hall+1.69;
 const first=join-r.source.a,last=join-r.opposite.a,loop=Math.PI*radius;
 const arc=(state.turnProgress??0)*radius;
 const returning=state.turnProgress===Math.PI;
 const length=state.approach.length+first+loop+last;
 const distance=state.stage==='approach'?walked:state.approach.length+(returning?first+loop+join-s:state.step+arc-(arc?Math.sin(state.turnProgress)*radius:0));
 const instruction=returning?direction:state.turnProgress||s>=r.hall-3?'Change sides in the lobby':
  state.stage==='approach'?'Follow signs to Harvard Square':r.source.upper?'Down to the fare lobby':'Up to the fare lobby';
 return {toward,instruction,length,distance,guided:true};
}
