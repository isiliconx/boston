import {beltHeight,treadCentre} from './porter-flight.js';

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
const smooth=n=>(n=clamp(n),n*n*(3-2*n));
// The first and third riders take the middle ascending run. The other
// passenger is already coming down before any visitor could reach the top.
// These are scene actors, not passengers counted by a gate or a train.
export const itineraries=[
 {lane:1,tick:-9,style:4,bag:'daypack',waiting:'idle',end:2.49},
 {lane:2,tick:-53,style:11,bag:null,waiting:'phone',end:2.93},
 {lane:1,tick:128,style:2,bag:'tote',waiting:'phone',end:.788}
];

export function passengerOnBelt(sh,plan,time,pause=0){
 const lane=sh.lanes[plan.lane],dir=lane.dir,x=lane.x;
 const elapsed=time-plan.tick*sh.period;
 const travel=clamp(elapsed/sh.duration);
 const foot=treadCentre(sh,lane,travel);
 const facing=dir>0?Math.PI:0;
 let yaw=facing,s=foot,speed=0,pose='idle';
 if(elapsed<0){
  const progress=smooth(1+elapsed/3.16);
  s=foot-dir*2.47*(1-progress);
  speed=2.47/3.16*6*clamp(1+elapsed/3.16)*clamp(-elapsed/3.16);
  if(speed>.08)pose='walk';
  else if(elapsed<-3.8)pose='phone';
  yaw-=smooth((-elapsed-3.19)/.81)*.951;
 }else if(elapsed>sh.duration){
  const t=elapsed-sh.duration,stop=.744;
  const pace=1.18;
  const first=Math.min(t,stop/pace),rest=Math.max(0,t-stop/pace-pause);
  const distance=Math.min(plan.end,first*pace+rest*pace);
  s=foot+dir*distance;
  speed=distance>=plan.end-.001||first<t&&!rest?0:pace;
  const turn=smooth((t-plan.end/pace-pause)/1.02);
  yaw+=turn*(dir>0?-1.17:.92);
  pose=speed?'walk':turn>.9?plan.waiting:'idle';
 }
 return {x,s,y:beltHeight(sh,s)+.008,pose,speed,yaw,elapsed,travel};
}

// A passenger can stop just past the comb if the player is crossing onto
// the descending run. Never pause anyone on a moving tread to do it.
export function porterCrowd(k,p,quality,reduced,actorFactory){
 if(!p.shaft||reduced||typeof document==='undefined')return null;
 const sh=p.shaft;
 const riders=itineraries.slice(0,quality==='low'?2:3).map((plan,i)=>{
  const phase=i*3.75+.733;
  const actor=actorFactory({style:plan.style,bag:plan.bag,phase,shadow:true,
   initialPose:'idle',wear:null,lod:'far'});
  actor.root.visible=false;k.scene.add(actor.root);
  return {actor,phase,plan,pause:0,last:0};
 });
 function update({dt=0,eye,passage,reduced,time=0}){
  const clock=passage?.shaftClock??time;
  const busy=passage?.flight?.stage==='align'&&passage.back&&passage.x<-1.86&&passage.x>-4.91;
  for(const r of riders){
   const {plan,actor,phase}=r;
   let q=passengerOnBelt(sh,plan,clock,r.pause);
   const crossing=clock-plan.tick*sh.period-sh.duration-r.pause;
   if(busy&&plan.lane===1&&crossing>.61&&crossing<.985&&r.last){
    r.pause+=Math.min(clock-r.last,crossing-.61);
    q=passengerOnBelt(sh,plan,clock,r.pause);
   }
   r.last=clock;
   actor.root.position.set(q.x,q.y,-q.s);actor.root.rotation.set(0,q.yaw,0);
   const d=eye?eye.distanceToSquared(actor.root.position):0;
   actor.root.visible=Boolean(!reduced&&actor.ready&&d<53**2);
   if(!actor.root.visible)continue;
   actor.animate(clamp(dt,0,.244),{
    pose:q.pose,speed:q.speed,lighting:'platform-tunnel',
    lookYaw:.082*Math.sin(clock*.82+phase),
    lookDown:q.pose==='phone'?.24:.046+.072*Math.sin(clock*.423+phase),
    sway:.004*Math.sin(clock*2.32+phase),
    quality:quality==='low'||d>102?'far':'near'
   });
  }
 }
 return {riders,update,dispose(){for(const p of riders)p.actor.dispose()}};
}
