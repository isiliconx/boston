import {harvardRampRiders} from './harvard-ramp-riders.js';

// Foot traffic on the public (unreachable) side of the threshold. Unlike
// a wrap-around pedestrian strip this path decelerates before each stop,
// turns in place and never crosses a side wall or a ticket machine.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
const mixAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const speed=[1.17,1.31,1.02];

function stops(p,i){
 const {room:w,gate:g,rear:b,paid}=p;
 if(p.gateway){
  const sign=i===1?-1:1,span=(b-g-3.36)*.88;
  const x=sign*(i===2?1.235:Math.min(2.43,w-1.52));
  return [[x,g+2.467,-.576*sign,6.03,'phone'],[x*.935,g+2.467+span,Math.PI-.08,9.24]];
 }
 if(!paid){
  const x=i===0?1.28:1.67;
  // Public paths don't have a bank of machines. Keep walkers under the
  // canopy, inboard of the windbreaks, posts and side seating.
  return i===0?
   [[x,g+2.625,-.46,4.7],[-x,g+2.394,.35,10.1,'phone']]:
   [[-x,g+4.728,2.29,6.91,'phone'],[x,g+4.922,-.12,9.68]];
 }
 if(i===0){
  // First commuter approaches the second ticket machine and pauses facing
  // its screen before returning to the gate-side lane.
  const x=-w+2.034;
  return [
   [w-2.13,g+2.792,-.45,4.88,'phone'],
   [x,g+2.736,Math.PI,.07],
   [x,b-1.792,Math.PI,6.39],
   [x,g+2.736,Math.PI/2,.11],
   [-.161,g+2.42,.22,3.8]
  ];
 }
 if(i===1)return [[-w+3.37,b-1.107,-2.02,7.27,'phone'],[w-1.584,b-1.107,Math.PI,12.19]];
 return [[-w+3.282,g+4.039,-.123,3.9],[w-2.332,g+4.331,-1.31,7.51,'phone']];
}

export function passengerPath(p,i){
 const track=stops(p,i),legs=[],pace=speed[i];
 let cursor=0,yaw=track[0][2];
 for(let j=0;j<track.length;j++){
  const [x,s,face,stay,pose]=track[j],[endX,endS,nextFace]=track[(j+1)%track.length];
  const dx=endX-x,ds=endS-s,distance=Math.hypot(dx,ds);
  const direction=Math.atan2(dx,-ds);
  const add=(duration,sample)=>{legs.push({start:cursor,end:cursor+duration,sample});cursor+=duration};
  const turn=target=>{
   const from=yaw,delta=Math.abs(mixAngle(from,target,1)-from);
   if(delta>.025)add(.25+delta*.21,t=>({x,s,yaw:mixAngle(from,target,smooth(t/(.25+delta*.21))),pose:'idle',speed:0}));
   yaw=target;
  };
  turn(face);
  if(stay>.25)add(stay,()=>({x,s,yaw:face,pose:pose||'idle',speed:0}));
  turn(direction);
  const ramp=Math.min(.38,distance/(pace*2)),duration=distance/pace+ramp;
  add(duration,t=>{
   // Integrate a triangular acceleration ramp with a constant cruise
   // between. The foot pose and the rig's displacement use one speed.
   const rem=duration-t,w=Math.min(t,rem),v=pace*clamp(w/ramp,0,1);
   const d=w<ramp?.5*pace*w*w/ramp:pace*(w-ramp*.5);
   const u=t<duration*.5?d/distance:1-d/distance;
   return {x:x+dx*u,s:s+ds*u,yaw:direction,pose:v>.105?'walk':'idle',speed:v};
  });
  if(j===track.length-1)turnEnd(nextFace);
  function turnEnd(target){
   const delta=Math.abs(mixAngle(direction,target,1)-direction);
   const time=.25+delta*.21;
   add(time,t=>({x:endX,s:endS,yaw:mixAngle(direction,target,smooth(t/time)),pose:'idle',speed:0}));
  }
 }
 return {period:cursor,at(t){
  const d=((t%cursor)+cursor)%cursor;
  const leg=legs.find(l=>d<l.end)||legs.at(-1);
  return leg.sample(Math.max(0,d-leg.start));
 }};
}

export function lobbyCommuters(k,p,quality,reduced,actorFactory){
 if(reduced||typeof document==='undefined')return {people:[],update(){},dispose(){}};
 const count=quality==='low'||p.ramps?1:p.wide?3:2;
 const ramp=harvardRampRiders(k,p,quality,reduced,actorFactory);
 const seed=Array.from(p.id).reduce((n,c)=>(Math.imul(31,n)+c.charCodeAt(0))>>>0,0);
 const people=Array.from({length:count},(_,i)=>{
  const phase=2.2*i+1.21;
  const actor=actorFactory({style:[8,5,12][i],bag:['daypack','tote',null][i],
   lod:'far',phase,shadow:true,initialPose:'walk',wear:null});
  k.scene.add(actor.root);actor.root.visible=false;
  const path=passengerPath(p,i);
  return {actor,phase,path,time:((i*.381+.226+(seed%157)/487)%1)*path.period};
 });
 function update({dt=0,reduced:nowReduced,eye}={}){
  ramp?.update({dt,reduced:nowReduced,eye});
  const delta=nowReduced?0:clamp(dt,0,.28);
  for(const a of people){
   a.time+=delta;
   const {x,s,yaw,speed,pose}=a.path.at(a.time);
   const {actor,phase}=a;
   actor.root.position.set(x,p.top+.001,-s);
   actor.root.rotation.set(0,yaw,0);
   const d=eye?eye.distanceToSquared(actor.root.position):0;
   actor.root.visible=!!actor.ready&&!nowReduced&&d<23**2;
   if(actor.root.visible){
    const reading=pose==='phone';
    actor.animate(delta,{pose,speed,quality:quality==='low'||d>92?'far':'near',
      lighting:p.surface?'outdoor':'platform-tunnel',
      lookYaw:(speed>.1?.052:.142)*Math.sin(a.time*.76+phase),
      lookDown:reading?.197:.043*Math.sin(a.time*.54+phase+.47),
      sway:.005*Math.sin(a.time*3.5+phase)});
    actor.root.visible=actor.ready;
   }
  }
 }
 update();
 return {people:[...people,...(ramp?.people??[])],update,dispose(){ramp?.dispose();for(const p of people)p.actor.dispose()}};
}
