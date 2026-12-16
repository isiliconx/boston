import {statePathways} from './state-pathways.js';

const {nodes,adjacency}=statePathways();
const edges=new Map([...adjacency.values()].flat().map(e=>[e.id,e]));
const source=id=>edges.get('state-'+id);
const freeze=Object.freeze, mix=(a,b,q)=>a+(b-a)*q;
const unit=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
const lifts=freeze({id:source(224).facility,down:source(224).id,up:source(223).id,x:-2.42,upper:.51,lower:2.71,half:.88,clear:.55,travel:5.3,motorSettle:.40,doorTime:1.15});
const steps=freeze({x:0,top:0,foot:5.132,count:Math.abs(source(222).risers),rise:.171,width:1.62,down:source(222).id,up:source(221).id});
const lower=-steps.count*steps.rise;
const fare=freeze({x:-7.10,z:8.70,stairWalk:source(217).metres,liftWalk:source(219).metres,entry:source(225).id,exit:source(226).id,onward:[...adjacency.get('node-state-exchange-farepaid')].find(e=>e.to==='70042').metres,tracksJoined:false});
const surface=freeze({x1:-4.24,x2:19.6,z1:-15.2,z2:14.6,datum:5.160});
const treads=freeze([-.810,.810,0,6.08]);
const streetWall=freeze([
 [-4.30,-3.295,.51,6.11],
 [-3.300,-1.540,.512,2.77],
 [-1.559,-.806,.61,6.11],
 [-.806,.810,5.999,6.126],
 [1.11,1.405,-8.995,-8.665],
 [1.11,1.405,-3.39,-3.08],
 [1.11,1.405,2.490,2.802],
 [1.11,1.405,7.34,7.65],
 [1.11,1.405,12.04,12.35],
 [16.35,19.62,-15.12,14.61],
 [15.79,16.09,-4.02,-3.67],
 [15.33,16.27,7.15,7.91]
].map(freeze));
// The two 35 ft GTFS links describe traversed path lengths, not scaled
// plans. These two unit-reasonable L-shaped reconstructions realize those
// lengths without making any claim about portal-to-rail registration.
// Floor seams are handled by a union: a player's disc can straddle them.
const lowerFloors=freeze([
 [-.811,.811,steps.foot-.28,6.58],
 [-7.92,.811,5.16,6.60],
 [lifts.x-1.00,lifts.x+1.00,lifts.lower-.003,4.32],
 [-7.92,lifts.x+1.01,3.00,4.88],
 [-8.60,-5.60,3.11,7.72],
 [-9.31,-4.23,6.99,12.58]
].map(freeze));
const panels=freeze({cab:freeze([lifts.x+.69,lifts.upper+.78]),street:freeze([lifts.x-.80,lifts.upper-.064]),hall:freeze([lifts.x+.79,lifts.lower+.081])});
const readers=freeze([-8.55,-7.46,-6.27,-5.15]);
export const STATE_EXCHANGE=freeze({
 door:'door-state-exchange',anchor:freeze(nodes.get('door-state-exchange').raw.slice(0,2)),steps,lifts,lower,fare,surface,treads,streetWall,lowerFloors,panels,readers,
 surveyedInterior:false,knownLiftDoorOrientation:false,serves:'70042',actualUptime:false,routeTargets:freeze(['street','stairs','lift','unpaid','paid-lobby'])
});
const overlap=(x,z,r,[a,b,c,d])=>x+r>a&&x-r<b&&z+r>c&&z-r<d;
const round=[[-1,0],[0,-1],[1,0],[0,1],[-.707,-.707],[-.707,.707],[.707,.707],[.707,-.707],[0,0]];
const union=(x,z,r,rect)=>round.every(([a,b])=>rect.some(([x1,x2,z1,z2])=>x+a*r>=x1&&x+a*r<=x2&&z+b*r>=z1&&z+b*r<=z2));
const hold=.28;
export const streetBounds=[surface.x1,surface.x2,surface.z1,surface.z2];
export const exchangeWay=freeze({start:freeze([.38,-5.45]),stair:freeze([0,-.61]),liftStreet:freeze([lifts.x,lifts.upper-.68]),
 stairToe:freeze([0,5.88]),stairTurn:freeze([-6.79,5.88]),liftToe:freeze([lifts.x,3.54]),liftTurn:freeze([-6.79,3.87]),
 reader:freeze([-6.79,8.08]),paid:freeze([-6.79,10.03]),cab:freeze([lifts.x,1.40]),opposite:freeze([14.95,-4.20])});

export function exchangeStreetHeight(x,z){
 // Street-side apron isolated from the flight head, from bare-earth
 // samples of the Congress sidewalk/crown. Not a top-of-stair survey.
 const outside=ease(unit((x-1.50)/3.9));
 const curb=.104*ease(unit((x-3.65)/.24))*ease(unit((13.44-x)/.24));
 return outside*(.015+z*.020+(x-3.3)*.003)+(1-outside)*ease(unit((Math.abs(z)-.8)/7.0))*(z*.006)-curb;
}
export const exchangeStairHeight=z=>lower*unit(z/steps.foot);
export const exchangeGround=(p,s)=>p.zone==='cab'?s.y:p.zone==='stairs'?exchangeStairHeight(p.z):p.zone==='street'?exchangeStreetHeight(p.x,p.z):lower;

export function makeExchangeMotion({running=true}={}){
 const levelName=q=>q==='street'?'street':'hall';
 const type=p=>p.zone==='cab'?'cab':p.zone==='street'?'street':p.zone==='hall'?'hall':null;
 const door=Math.max(.05,lifts.doorTime);
 const ready=at=>({at,to:at,phase:'idle',elapsed:0,open:0,y:at==='street'?0:lower});
 const fareInit=()=>({paid:false,open:0,held:null,receipt:null});
 const initial=()=>({lift:ready('street'),fare:fareInit()});
 const axis=p=>Math.abs(p.x-lifts.x)<lifts.clear+.20;
 const panelNear=(p,id)=>Math.hypot(p.x-panels[id][0],p.z-panels[id][1])<(id==='cab'?1.2:1.14);
 const landing=s=>s.at==='street'?lifts.upper:lifts.lower;
 const blockedDoor=(p,s)=>axis(p)&&Math.abs(p.z-landing(s))<hold&&(p.zone==='cab'||p.zone===s.at);
 const openAt=(s,id,r=.22)=>running&&s.at===id&&s.y===(id==='street'?0:lower)&&s.open*lifts.clear>=r+.038;
 const label=(p,s)=>{
  const id=type(p);
  if(!id||!panelNear(p,id))return null;
  if(!running)return 'Elevator 975 · out of service';
  if(id==='cab')return ['idle','opening','wait'].includes(s.phase)?'E · '+(s.at==='street'?'Concourse':'Street'):null;
  return 'E · Call elevator 975';
 };
 const gateLane=(x,r=.22)=>readers.slice(0,-1).findIndex((a,i)=>a+.14<x-r&&readers[i+1]-.14>x+r);
 const gateNear=p=>p.zone==='hall'&&p.z>=fare.z-1.18&&p.z<fare.z&&gateLane(p.x)>=0;
 function tap(p,s){
  const action=label(p,s.lift);
  if(action&&running){
   let q=s.lift;
   if(p.zone==='cab'&&['idle','opening','wait'].includes(q.phase)){
    q={...q,to:q.at==='street'?'hall':'street',phase:'closing',elapsed:0};
   }else if(p.zone===q.at&&q.phase==='idle'){
    q={...q,to:q.at,phase:'opening',elapsed:0};
   }else if(p.zone===q.at&&q.phase==='closing'&&q.to===q.at){
    q={...q,to:q.at,phase:'opening',elapsed:0};
   }else if(p.zone===q.at&&q.phase==='wait'){
    q={...q,elapsed:0};
   }else if(p.zone!==q.at&&q.phase==='idle'){
    q={...q,to:levelName(p.zone),phase:'moving',elapsed:0};
   }
   return {...s,lift:q};
  }
  if(gateNear(p)&&!s.fare.paid){
   const i=gateLane(p.x);
   return {...s,fare:{paid:false,open:.01,held:i,receipt:null}};
  }
  return s;
 }
 function stepLift(p,s,dt){
  if(!running)return s;
  const t=s.elapsed+dt;
  switch(s.phase){
   case 'opening':{
    const open=unit(s.open+dt/door);
    return {...s,open,phase:open===1?'wait':'opening',elapsed:open===1?0:t};
   }
   case 'wait':
    return blockedDoor(p,s)?{...s,elapsed:0}:t>4.3?{...s,phase:'closing',elapsed:0}:{...s,elapsed:t};
   case 'closing':{
    if(blockedDoor(p,s))return {...s,to:s.at,phase:'opening',elapsed:0};
    const open=unit(s.open-dt/door);
    if(open>0)return {...s,open,elapsed:t};
    if(s.to===s.at)return ready(s.at);
    return {...s,open:0,phase:'moving',elapsed:0};
   }
   case 'moving':{
    const y=mix(s.at==='street'?0:lower,s.to==='street'?0:lower,ease(unit(t/lifts.travel)));
    if(t<lifts.travel)return {...s,y,elapsed:t};
    return {...s,y,at:s.to,phase:'settle',elapsed:0};
   }
   case 'settle': return t>lifts.motorSettle?{...s,phase:'opening',elapsed:0}:{...s,elapsed:t};
   default: return s;
  }
 }
 function stepFare(p,f,dt,forwardZ){
  if(p.zone!=='hall')return f;
  let {paid,open,held,receipt}=f;
  const z=p.z-fare.z,i=gateLane(p.x);
  if(held===null&&paid&&i>=0&&forwardZ<-.01&&z>.075&&z<.86)held=i;
  if(held!==null){
   if(z>.345&&!paid){paid=true;receipt=fare.entry;}
   if(z<-.345&&paid){paid=false;receipt=fare.exit;}
   open=Math.min(1,open+dt/.40);
   if((z>.61&&paid||z<-.87&&!paid)&&open===1){open=0;held=null;}
  }
  return {paid,open,held,receipt};
 }
 function hasFareFloor(x,z,r,f){
  if(Math.abs(z-fare.z)>=r+.21)return true;
  if(readers.some(xx=>Math.abs(xx-x)<r+.14))return false;
  return f.held!==null&&f.held===gateLane(x,r)&&f.open>.82;
 }
 function worldStep(p,v,dt,motion,r=.22){
  const lift=stepLift(p,motion.lift,dt);
  let f=stepFare(p,motion.fare,dt,v.z),s={x:p.x,z:p.z,zone:p.zone};
  const jamb=(x)=>Math.abs(x-lifts.x)+r+.014<=lifts.clear;
  function permit(x,z){
   if(s.zone==='cab'){
    if(z<lifts.upper&&s.z>=lifts.upper&&openAt(lift,'street',r)&&jamb(x)){s.zone='street';return true;}
    if(z>lifts.lower&&s.z<=lifts.lower&&openAt(lift,'hall',r)&&jamb(x)){s.zone='hall';return true;}
    const front=openAt(lift,'street',r)&&jamb(x)?lifts.upper-.0001:lifts.upper+r+.047;
    const back=openAt(lift,'hall',r)&&jamb(x)?lifts.lower+.0001:lifts.lower-r-.047;
    return Math.abs(x-lifts.x)+r<=lifts.half&&z>=front&&z<=back;
   }
   if(s.zone==='street'){
    if(z>=lifts.upper&&s.z<lifts.upper&&jamb(x)&&openAt(lift,'street',r)){s.zone='cab';return true;}
    if(z>steps.top&&s.z<=steps.top&&Math.abs(x)+r<=steps.width*.5){s.zone='stairs';return true;}
    if(Math.abs(x-lifts.x)<lifts.half+r&&z<lifts.lower+r&&z>=lifts.upper-r-
      (openAt(lift,'street',r)&&jamb(x)?-r:0))return false;
    const crossingUpperJamb=openAt(lift,'street',r)&&jamb(x)&&z<lifts.upper&&z>lifts.upper-r-.025;
    if(!union(x,z,r,[streetBounds])||streetWall.some((w,i)=>!(i===1&&crossingUpperJamb)&&overlap(x,z,r,w)))return false;
    return !overlap(x,z,r,treads)||z<=steps.top&&Math.abs(x)+r<=steps.width*.5;
   }
   if(s.zone==='stairs'){
    if(z<=steps.top&&s.z>steps.top&&Math.abs(x)+r<=steps.width*.5){s.zone='street';return true;}
    if(z>steps.foot&&s.z<=steps.foot&&Math.abs(x)+r<=steps.width*.5){s.zone='hall';return true;}
    return Math.abs(x)+r<=steps.width*.5;
   }
   if(z<=steps.foot&&s.z>steps.foot&&Math.abs(x)+r<=steps.width*.5){s.zone='stairs';return true;}
   if(z<=lifts.lower&&s.z>lifts.lower&&jamb(x)&&openAt(lift,'hall',r)){s.zone='cab';return true;}
   if(Math.abs(x-lifts.x)<lifts.half+r&&z<lifts.lower+
     (openAt(lift,'hall',r)&&jamb(x)?0:r))return false;
   const inside=union(x,z,r,lowerFloors)||s.z>lifts.lower&&jamb(x)&&z>lifts.lower&&z<lifts.lower+r&&openAt(lift,'hall',r);
   return inside&&hasFareFloor(x,z,r,f);
  }
  // Substepping avoids tunneling for low frame rates and diagonal input.
  const n=Math.max(1,Math.ceil(Math.hypot(v.x,v.z)*dt/.046));
  for(let i=0;i<n;i++){
   const dx=v.x*dt/n,dz=v.z*dt/n;
   if(Math.abs(dx)>1e-8&&permit(s.x+dx,s.z))s.x+=dx;
   if(Math.abs(dz)>1e-8&&permit(s.x,s.z+dz))s.z+=dz;
  }
  f=stepFare(s,f,0,v.z);
  return {p:s,lift,fare:f,y:exchangeGround(s,lift),carried:s.zone==='cab'&&Math.abs(lift.y-motion.lift.y)>.000001};
 }
 return {initial,tap,step:worldStep,liftLabel:label,gateNear,gateLane,openAt};
}
