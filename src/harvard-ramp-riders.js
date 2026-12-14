import {harvardRampBounds} from './harvard-ramps.js';

const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const shortest=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

// Static commuter itineraries are ambience, not inferred MBTA rider counts.
// The same actor persists for the whole walk and turns in place at each end.
// Their paths are always to the side of the central approach and don't use
// the player's jamb, fare-gate lane, or a teleport at the end of a loop.
export const HARVARD_RAMP_RIDERS=Object.freeze([
 {lane:0,outer:true,style:6,bag:'daypack',pace:1.24,mark:.31,lo:2.68,hi:2.81,pauseA:3.2,pauseB:4.19},
 {lane:1,outer:true,style:11,bag:'tote',pace:1.29,mark:.715,lo:2.66,hi:1.88,pauseA:3.85,pauseB:2.8},
 {lane:0,outer:false,style:9,bag:null,pace:1.06,mark:.579,lo:6.38,hi:1.51,pauseA:5.17,pauseB:3.9}
]);

export function rampItinerary(r,plan){
 const lane=r.lanes[plan.lane],a=lane.a+plan.lo,b=lane.b+plan.hi;
 const turn=.84,run=b-a,pace=plan.pace,ramp=.86,tTravel=run/pace+ramp;
 const holdA=plan.pauseA,holdB=plan.pauseB;
 const legA=holdA+turn,legB=legA+tTravel,legC=legB+holdB+turn,period=legC+tTravel;
 const side=(lane.upper?-1:1)*(plan.outer?1:-1);
 function walk(t){
  const tail=tTravel-t,weight=Math.min(t,tail),inside=weight<ramp;
  const meters=inside?.5*pace*weight*weight/ramp:pace*(weight-ramp*.5);
  return {u:t<=tTravel*.5?meters/run:1-meters/run,speed:pace*clamp(weight/ramp)};
 }
 function at(t){
  const time=((t%period)+period)%period;
  let s=a,yaw=0,speed=0,pose='idle';
  if(time<holdA)pose=plan.bag==='daypack'?'idle':'phone';
  else if(time<legA)yaw=shortest(0,Math.PI,smooth((time-holdA)/turn));
  else if(time<legB){
   const q=walk(time-legA);s=a+q.u*run;speed=q.speed;yaw=Math.PI;pose=speed>.08?'walk':'idle';
  }else if(time<legC){
   s=b;yaw=shortest(Math.PI,0,smooth((time-legB-holdB)/turn));
   pose=time<legB+holdB?'phone':'idle';
  }else {
   const q=walk(time-legC);s=b-q.u*run;speed=q.speed;pose=speed>.08?'walk':'idle';
  }
  const [l,h]=harvardRampBounds(r,lane,clamp(s,lane.a,lane.b));
  const sway=.028*Math.sin((s-a)*.268+plan.mark*7.24);
  const offset=1.385+(plan.outer?0:.025);
  const x=clamp(lane.x+side*(offset+sway),l+.438,h-.438);
  return {x,y:lane.floor(s)+.007,s,yaw,pose,speed,side};
 }
 return {period,lane,at};
}

export function harvardRampRiders(k,p,quality,reduced,actorFactory){
 if(!p.ramps||reduced||typeof document==='undefined')return null;
 const r=p.ramps;
 const people=HARVARD_RAMP_RIDERS.slice(0,quality==='high'?3:2).map((plan,i)=>{
  const path=rampItinerary(r,plan),phase=2.04+i*3.34;
  const actor=actorFactory({style:plan.style,bag:plan.bag,phase,shadow:true,initialPose:'walk',lod:'far'});
  actor.root.visible=false;k.scene.add(actor.root);
  return {plan,path,phase,actor,time:path.period*plan.mark,shift:0};
 });
 function update({dt=0,reduced:nowReduced,eye}={}){
  const delta=nowReduced?0:clamp(dt,0,.25);
  for(const p of people){
   p.time+=delta;
   const q=p.path.at(p.time);
   const close=eye&&Math.abs(eye.z+q.s)<2.45&&Math.abs(eye.x-q.x)<.72&&Math.abs(eye.y-q.y-1.6)<.8;
   // Step slightly farther into the outside lane when approached. This is
   // a bounded lateral animation, not a collision with the moving player.
   const maxShift=close?.13:0;
   p.shift+=clamp(maxShift-p.shift,-delta*.38,delta*.38);
   const [a,b]=harvardRampBounds(r,p.path.lane,clamp(q.s,p.path.lane.a,p.path.lane.b));
   const x=clamp(q.x+q.side*p.shift,a+.37,b-.37);
   const {actor,phase}=p;
   actor.root.position.set(x,q.y,-q.s);
   actor.root.rotation.set(0,q.yaw,0);
   // Do not range-cull a visible actor down a long, bright ramp.
   actor.root.visible=Boolean(actor.ready&&!nowReduced);
   if(!actor.root.visible)continue;
   const d=eye?eye.distanceToSquared(actor.root.position):300;
   actor.animate(delta,{
    pose:q.pose,speed:q.speed,lighting:'platform-tunnel',
    quality:quality==='low'||d>101?'far':'near',
    lookYaw:.09*Math.sin(p.time*.56+phase),
    lookDown:q.pose==='phone'?.238:.058+.034*Math.sin(p.time*.62+phase),
    sway:.008*Math.sin(p.time*2.14+phase)
   });
  }
 }
 update();
 return {people,update,dispose(){for(const p of people)p.actor.dispose()}};
}
