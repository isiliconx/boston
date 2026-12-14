// Only the three long belts parallel to the 117-step flight at Porter.
// Source: published Porter pathways 130,131 and 132, matching 041/040.
// This module contains no Three.js or DOM code: the walking solver and the
// tread renderer consume one and the same geometry and mechanical clock.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const lanes=[
 {id:'510',path:'portr-130',x:-2.79,dir:1},
 {id:'511',path:'portr-131',x:-4.05,dir:1},
 {id:'509',path:'portr-132',x:-5.31,dir:-1}
];

export function hasPorterFlight(o){
 return o?.stationId==='place-portr'&&o.steps?.some(e=>e.id==='portr-041'&&e.stairCount===117)
  &&o.returnSteps?.some(e=>e.id==='portr-040'&&e.stairCount===-117);
}
export function porterFlight(option,pieces){
 if(!hasPorterFlight(option))return null;
 const stairs=pieces.filter(p=>p.edge?.id==='portr-041'),a=stairs[0],b=stairs.at(-1);
 const {s0,d0,y0}=a,{s1,d1,y1}=b;
 const landing=2.147,low=s0-.76,high=s1+.76,duration=90;
 const span=high-low,count=Math.round(span/.369),pitch=span/count;
 const start=pieces[pieces.indexOf(a)-1],end=pieces[pieces.indexOf(b)+1];
 if(!start||!end||start.d1-start.d0<landing+.61||end.d1-end.d0<landing+.61)
  throw Error('No clear Porter escalator landing');
 const shaft={s0,s1,d0,d1,y0,y1,low,high,landing,span,duration,count,pitch,lanes,
  bottom:d0-landing,top:d1+landing,wall:-6.084,curb:-2.16,
  begin:start.s0,finish:end.s1,period:duration/count};
 return shaft;
}
export function beltHeight(sh,s){
 // Horizontal entry and exit, quadratic tangent transitions, fixed incline.
 const {y0,y1,s0,s1}=sh,r=.695,L=s1-s0,u=clamp(s-s0,0,L);
 const flight=u<r?u*u/(2*r):u>L-r?L-r-(L-u)**2/(2*r):u-r*.5;
 return y0+(y1-y0)*flight/(L-r);
}
export function treadCentre(sh,lane,fraction){
 const q=lane.dir>0?fraction:1-fraction;
 return sh.low+q*sh.span;
}
export function treadPhase(sh,time){
 const raw=time/sh.period;
 return raw-Math.floor(raw);
}
export function levelDistance(p,s){
 const part=p.pieceAt(s);
 return part.d0+(part.d1-part.d0)*clamp((s-part.s0)/(part.s1-part.s0),0,1);
}

// Do not change the simulated gate, train, original platform or approach.
// The lateral move begins only in the open landing, never on the staircase.
export function boardFlight(state,before,next){
 const sh=state.hall.profile.shaft;
 if(!state.escalator||!sh||state.flight||Math.abs(next-before)<1e-8)return null;
 const dir=next>before?1:-1,here=dir===1?sh.bottom:sh.top;
 if(dir*(before-here)>1e-6||dir*(next-here)<-1e-6)return null;
 const lane=dir>0?0:2;
 state.back=dir<0;
 state.flight={lane,stage:'align',dir,here,startX:state.x,elapsed:0,turnAtExit:false,stopAtExit:!state.auto};
 state.step=here;state.atGate=false;state.auto=true;state.turning=false;
 return {displacement:Math.abs(here-before),first:false,outcome:null};
}

const approach=(a,b,d)=>a+clamp(b-a,-d,d);
export function carryFlight(state,dt){
 const {hall,flight:f}=state,{profile:p}=hall,sh=p.shaft;
 const lane=sh.lanes[f.lane],dir=f.dir,s0=dir>0?sh.low:sh.high;
 const target=dir>0?sh.top:sh.bottom;
 const startX=state.x,startD=state.step;
 let belt=false;
 switch(f.stage){
  case 'align':
   state.x=approach(state.x,lane.x,dt*1.532);
   if(Math.abs(state.x-lane.x)<1e-6)f.stage='enter';
   break;
  case 'enter':{
   const hit=levelDistance(p,s0);
   state.step=approach(state.step,hit,dt*1.33);
   if(Math.abs(state.step-hit)<1e-6)f.stage='wait';
   break;
  }
  case 'wait':{
   // Put the passenger on the next discrete tread, not over a seam.
   const time=state.shaftClock;
   const tick=Math.floor((time+1e-9)/sh.period);
   const mount=tick*sh.period;
   if(mount<=time-dt+1e-9)break;
   f.start=mount;f.tread=tick;f.stage='ride';
  }
  // fall through: sub-frame remainder goes to the tread, not the walker
  case 'ride':
   belt=true;
   f.elapsed=clamp(state.shaftClock-f.start,0,sh.duration);
   if(sh.duration-f.elapsed<1e-8)f.elapsed=sh.duration;
   state.step=levelDistance(p,treadCentre(sh,lane,f.elapsed/sh.duration));
   if(f.elapsed===sh.duration)f.stage='leave';
   break;
  case 'leave':
   state.step=approach(state.step,target,dt*1.38);
   if(Math.abs(state.step-target)<1e-6)f.stage='cross';
   break;
  case 'cross':
   state.x=approach(state.x,0,dt*1.54);
   if(Math.abs(state.x)<1e-7){
    state.x=0;state.step=target;state.flight=null;
    state.back=f.turnAtExit?dir>0:dir<0;
    state.turning=state.auto=f.turnAtExit||!f.stopAtExit;
   }
   break;
  default:throw Error('Unknown escalator stage');
 }
 // Feet stay put on a moving tread. The camera and progress still advance.
 return {displacement:belt?0:Math.hypot(state.x-startX,state.step-startD),first:false,outcome:null};
}

export function flightPose(state,s){
 const f=state.flight,p=state.hall.profile,sh=p.shaft;
 const r=sh.lanes[f.lane];
 const angle=Math.atan((beltHeight(sh,s+.42)-beltHeight(sh,s-.42))/.84);
 const pitch=f.dir>0?angle*.41-.04:angle*.84-.073;
 // Ease the gaze toward each side step. Do not force the passenger's pan.
 const lateral=f.stage==='align'?Math.abs((state.x-f.startX)/(r.x-f.startX)):
  f.stage==='cross'?Math.abs(state.x/r.x):0;
 const yaw=f.dir*(f.stage==='align'?1:-1)*Math.sin(Math.PI*smooth(lateral))*.89;
 return {x:state.x,y:1.60+beltHeight(sh,s),pitch,yaw};
}
