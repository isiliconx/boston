import {SOUTH_TERMINAL as T,makeSouthTerminalMotion,southGround} from './south-terminal-motion.js';
import {southNode,southPath,southRoute} from './south-pathways.js';

const [X,Z]=T.elevatorAnchor,lower=T.heights.concourse;
const freeze=Object.freeze,clamp=(n,l,h)=>Math.min(h,Math.max(l,n)),s=n=>n*n*(3-2*n);
const ID='6476',doors={ground:0,lobby:lower};
const top='node-6476-ground',toe='node-6476-lobby',stairToe='node-sstat-bldgstair-lobby';
const short=southRoute(stairToe,toe,{paidOnly:true});
const direct=southPath('sstat-648'),going=southPath('sstat-020'),returning=southPath('sstat-017');
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const fail=freeze(short.map(e=>freeze({id:e.id,metres:e.metres,chord:gap(southNode(e.from).at,southNode(e.to).at)})));
export const SOUTH_TERMINAL_LIFT=freeze({id:ID,from:top,to:toe,world:freeze([X,Z]),y:freeze(doors),doorClear:.595,
 cabWidth:.849,cabBack:-1.92,lowerLanding:freeze([-1.20,1.20,0,9.38]),guardEnd:freeze([-3.45,1.20,7.53,9.38]),
 doNotJoinLiftAndStair:true,directPublicPath:direct.id,directMetres:direct.metres,
 down:going.id,up:returning.id,registrationRejected:fail,doorOrientationSurveyed:false,motorProfileMeasured:false});
export const southLiftWay=freeze({galleryCorner:freeze([5.85,-5.25]),towardElevator:freeze([X-2.45,Z+2.13]),
 liftApproach:freeze([X,Z+2.55]),liftCall:freeze([X,Z+.68]),inside:freeze([X,Z-.92]),
 transitBasementJamb:freeze([X,Z+.73]),transitBasement:freeze([X,Z+4.63]),lowerHall:freeze([X,Z+8.52]),
 proofEnd:freeze([X-2.78,Z+8.50])});

const openSec=1.18,trip=6.25,innerSlide=.593,freezeTime=.26,holdTime=5.15;
const ring=[[-1,0],[0,-1],[1,0],[0,1],[-.707,-.707],[-.707,.707],[.707,-.707],[.707,.707],[0,0]];
function union(rect,p,r){
 return ring.every(([a,b])=>rect.some(([l,h,n,f])=>p.x-X+a*r>=l&&p.x-X+a*r<=h&&p.z-Z+b*r>=n&&p.z-Z+b*r<=f));
}
export function southTerminalPlayerHeight(p,lift){
 return p.zone==='lift6476'?lift.y:p.zone==='lift6476-lobby'?lower:southGround(p);
}
export function makeSouthTerminalWithLift({liftRunning=true,...existing}={}){
 const station=makeSouthTerminalMotion(existing),area=p=>p.zone==='lift6476'?'car':p.zone==='lift6476-lobby'?'lobby':p.zone==='ground'?'ground':null;
 const idle=at=>({y:doors[at],at,from:at,to:at,phase:'idle',clock:0,open:0});
 const initial=()=>idle('ground');
 const local=p=>[p.x-X,p.z-Z];
 const jam=(p,id)=>{
  const [x,z]=local(p),a=area(p);
  return Math.abs(x)<.76&&Math.abs(z)<.304&&(a==='car'||a===id);
 };
 const radiusFits=(x,r)=>Math.abs(x-X)+r+.014<SOUTH_TERMINAL_LIFT.doorClear;
 // The single panel slides toward local -x; unlike symmetric Exchange
 // doors, the clear gap first appears on the observer's positive side.
 function pass(x,r,lift,id){
  if(!liftRunning||lift.at!==id||Math.abs(lift.y-doors[id])>1e-9||!radiusFits(x,r))return false;
  const left=SOUTH_TERMINAL_LIFT.doorClear-2*innerSlide*lift.open;
  return x-X-r-.018>left;
 }
 function action(p,lift){
  const a=area(p),[x,z]=local(p);
  if(a==='car'&&Math.abs(x)<.78&&z<-.39)return lift.at==='ground'?'E · Basement':'E · Railroad concourse';
  if((a==='ground'||a==='lobby')&&Math.hypot(x-.73,z-.085)<1.17)return 'E · Call elevator 6476';
  return null;
 }
 function tap(p,lift){
  if(!liftRunning||!action(p,lift))return lift;
  const a=area(p);
  if(a==='car'&&['idle','opening','hold'].includes(lift.phase)){
   const to=lift.at==='lobby'?'ground':'lobby';
   return {...lift,from:lift.at,to,phase:'closing',clock:0};
  }
  if(a==='ground'||a==='lobby'){
   if(lift.at===a&&lift.phase==='idle')return {...lift,from:a,to:a,phase:'opening',clock:0};
   if(lift.at===a&&lift.phase==='closing'&&lift.to===lift.at)return {...lift,phase:'opening',clock:0};
   if(lift.at===a&&lift.phase==='hold')return {...lift,clock:0};
   if(lift.at!==a&&lift.phase==='idle')return {...lift,from:lift.at,to:a,phase:'moving',clock:0};
  }
  return lift;
 }
 function update(p,dt,lift){
  if(!liftRunning)return lift;
  const t=lift.clock+dt;
  if(lift.phase==='opening'){
   const open=clamp(lift.open+dt/openSec,0,1);
   return {...lift,open,phase:open>=1?'hold':'opening',clock:open>=1?0:t};
  }
  if(lift.phase==='hold')return jam(p,lift.at)?{...lift,clock:0}:t>holdTime?{...lift,phase:'closing',clock:0}:{...lift,clock:t};
  if(lift.phase==='closing'){
   if(jam(p,lift.at))return {...lift,phase:'opening',to:lift.at,clock:0};
   const open=clamp(lift.open-dt/openSec,0,1);
   if(open>0)return {...lift,clock:t,open};
   return lift.at===lift.to?idle(lift.at):{...lift,open:0,clock:0,phase:'moving'};
  }
  if(lift.phase==='moving'){
   if(t>=trip)return {...lift,y:doors[lift.to],at:lift.to,phase:'settle',clock:0};
   return {...lift,y:doors[lift.from]+(doors[lift.to]-doors[lift.from])*s(t/trip),clock:t};
  }
  if(lift.phase==='settle')return {...lift,phase:t>=freezeTime?'opening':'settle',clock:t>=freezeTime?0:t};
  return lift;
 }
 function step(p,v,dt,state,r=.22){
  const lift=update(p,dt,state);
  const nearShaft=Math.abs(p.x-X)<3.62&&p.z>Z-2.25&&p.z<Z+4.16;
  if(p.zone==='ground'&&!nearShaft||!['lift6476','lift6476-lobby','ground'].includes(p.zone)){
   const q=station.move(p,v,dt,r);return {...q,lift,carried:false};
  }
  let out={x:p.x,z:p.z,zone:p.zone,belt:null};
  const U=SOUTH_TERMINAL_LIFT;
  function check(x,z){
   if(out.zone==='lift6476'){
    if(z>=Z&&out.z<Z&&pass(x,r,lift,lift.at)){out.zone=lift.at==='ground'?'ground':'lift6476-lobby';return true;}
    if(z>Z||z-r<Z+U.cabBack||Math.abs(x-X)+r>U.cabWidth)return false;
    return z<=Z-r-.023||pass(x,r,lift,lift.at);
   }
   if(out.zone==='lift6476-lobby'){
    if(z<Z&&out.z>=Z&&pass(x,r,lift,'lobby')){out.zone='lift6476';return true;}
    if(z<Z+r+.020&&(!pass(x,r,lift,'lobby')||z<Z))return false;
    return union([U.lowerLanding,U.guardEnd],{x,z},r)||z>=Z&&z<Z+r+.023&&pass(x,r,lift,'lobby');
   }
   if(out.z>=Z&&z<Z&&pass(x,r,lift,'ground')){out.zone='lift6476';return true;}
   if(Math.abs(x-X)+r<1.34&&z<Z+r+.018&&z>Z-2.12&&(!pass(x,r,lift,'ground')||z<Z))return false;
   if(x+r>X+1.21&&z<Z+3.95||x-r<X-1.24&&x>X-1.41&&z<Z+2.2)return false;
   const q=station.move(out,{x:x-out.x,z:z-out.z},1,r);
   if(Math.hypot(q.x-x,q.z-z)>1e-7)return false;
   out.zone=q.zone;out.belt=q.belt;return true;
  }
  const parts=Math.max(1,Math.ceil(Math.hypot(v.x,v.z)*dt/.038));
  for(let i=0;i<parts;i++){
   if(!['lift6476','lift6476-lobby','ground'].includes(out.zone)){
    out=station.move(out,v,dt/parts,r);continue;
   }
   const dx=v.x*dt/parts,dz=v.z*dt/parts;
   if(dx&&check(out.x+dx,out.z))out.x+=dx;
   if(dz&&check(out.x,out.z+dz))out.z+=dz;
  }
  return {...out,y:southTerminalPlayerHeight(out,lift),lift,carried:out.zone==='lift6476'&&Math.abs(lift.y-state.y)>.000001};
 }
 return {station,liftRunning,initial,tap,step,action:(p,state)=>liftRunning?action(p,state):action(p,state)?'Elevator 6476 · simulated outage':null};
}
