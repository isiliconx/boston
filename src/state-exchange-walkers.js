import {Vector3} from 'three';
import {createPedestrian,pedestrianStyles} from './people-rig.js';
import {exchangeStreetHeight} from './state-exchange-motion.js';

// Illustrative street ambience only. The three casts use the existing
// consent-free CC0 meshes; their routes and timing are not passenger data.
const cast=[
 {style:1,lod:'near',bag:'daypack',phase:.71,stage:3.14,x:2.73,lo:-7.30,hi:10.65,r:.46,pace:1.17,turn:.68,opposite:false},
 {style:8,lod:'far',bag:'tote',phase:2.32,stage:2.79,x:14.60,lo:-13.54,hi:-1.57,r:.49,pace:1.22,turn:.70,opposite:true},
 {style:9,lod:'far',bag:false,phase:3.82,stage:12.14,x:14.48,lo:1.08,hi:13.43,r:.47,pace:1.31,turn:.72,opposite:true},
];
export const exchangeWalkerModels=Object.freeze(cast.map(({style,lod})=>Object.freeze({id:pedestrianStyles[style].id,lod})));

const PI=Math.PI, TAU=PI*2;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const wrap=(x,w)=>((x%w)+w)%w;

// Match tangent at both ends of each arc: neither path direction nor
// body heading flips as the walker reaches a turn. Slow the stride
// before the U-turn and return to one's own pace after it.
function track(c){
 const len=c.hi-c.lo, arc=PI*c.r;
 const easing=.72,easeLen=easing*.5*(1+c.turn),straightTime=(len-2*easeLen)/c.pace+2*easing/c.pace;
 const curveTime=arc/(c.turn*c.pace),loop=2*(straightTime+curveTime);
 const easeTime=easing/c.pace;
 const ease=(t)=>{
  const u=t/easeTime;
  const speed=c.turn+(1-c.turn)*u*u*(3-2*u);
  const distance=easing*(c.turn*u+(1-c.turn)*(u*u*u-.5*u*u*u*u));
  return [distance,speed*c.pace];
 };
 const straight=t=>{
  if(t<easeTime)return ease(t);
  if(t>=straightTime-easeTime){
   const [d,v]=ease(straightTime-t);return [len-d,v];
  }
  return [easeLen+(t-easeTime)*c.pace,c.pace];
 };
 return time=>{
  const t=wrap((c.opposite?straightTime+curveTime:0)+c.stage+time,loop);
  if(t<straightTime){
   const [d,speed]=straight(t);
   return {x:c.x+c.r,z:c.lo+d,yaw:0,speed};
  }
  if(t<straightTime+curveTime){
   const a=PI*(t-straightTime)/curveTime;
   return {x:c.x+c.r*Math.cos(a),z:c.hi+c.r*Math.sin(a),yaw:-a,speed:c.turn*c.pace};
  }
  if(t<2*straightTime+curveTime){
   const [d,speed]=straight(t-straightTime-curveTime);
   return {x:c.x-c.r,z:c.hi-d,yaw:PI,speed};
  }
  const a=PI+PI*(t-2*straightTime-curveTime)/curveTime;
  return {x:c.x+c.r*Math.cos(a),z:c.lo+c.r*Math.sin(a),yaw:-a,speed:c.turn*c.pace};
 };
}

export function makeExchangeWalkers(parent){
 const local=new Vector3(),planted=new Vector3(),eye=new Vector3();
 let frozen=false,restart=0;
 // Rider IK and contact shadows consume world-space coordinates even
 // though the Exchange scene and its grade are authored in a local frame.
 const floor=(point,extra=0)=>{
  parent.worldToLocal(local.copy(point));
  return parent.localToWorld(planted.set(local.x,exchangeStreetHeight(local.x,local.z)+extra,local.z));
 };
 const contact=point=>floor(point,.008);
 const ground=point=>floor(point,.003);
 const people=cast.map(c=>{
  const a=createPedestrian({style:c.style,lod:c.lod,bag:c.bag,wear:'auto',initialPose:'walk',phase:c.phase});
  a.root.name='Exchange Place · '+a.style.name;
  a.root.visible=false;parent.add(a.root);
  return {c,a,at:track(c),last:null};
 });
 function update({time=0,camera=null,reduced=false}={}){
  const clock=Number.isFinite(time)?time:0;
  if(frozen&&!reduced)restart=clock;
  frozen=Boolean(reduced);
  const movingClock=frozen?0:clock-restart;
  const view=camera?.isVector3?camera:camera?.getWorldPosition?.(eye);
  for(const walker of people){
   const {a,c,at}=walker,q=at(movingClock);
   a.root.position.set(q.x,exchangeStreetHeight(q.x,q.z)+.003,q.z);a.root.rotation.y=q.yaw;
   a.root.visible=a.ready;
   if(!a.ready){walker.last=null;continue;}
   const elapsed=frozen||walker.last===null?0:clamp(movingClock-walker.last,0,.10);
   walker.last=frozen?null:movingClock;
   a.animate(elapsed,{pose:frozen?'idle':'walk',speed:frozen?0:q.speed,reduced:frozen,quality:c.lod,
    lookYaw:Math.sin(movingClock*.45+c.phase)*.093+Math.sin(movingClock*.21+2*c.phase)*.068,
    lookDown:.030+Math.sin(movingClock*.53+c.phase)*.036,lighting:'outdoor',ground,contactGround:contact,
    contactSun:c.opposite?.86:.57});
   if(view)a.fadeNear(view);
  }
 }
 const dispose=()=>{for(const {a}of people)a.dispose();};
 return {update,dispose};
}
