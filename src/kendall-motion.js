import {clamp} from './geometry.js';

const B=.172;
const height=(p,x,z)=>typeof p.h==='function'?p.h(x,z):p.h;
const axis=(x,y,t)=>x+(y-x)*t;
const neighbors=[[0,0],[-B,0],[B,0],[0,-B],[0,B]];
function candidates(plan,state,x,z){
 const floors=[];
 const {room,berth}=state;
 for(const p of plan.rooms){
   if(!plan.bounds(x,z,p)||p.kind==='toe'&&p.group!==berth)continue;
   if(p.lift && (p.lift.phase==='moving'&&room!==p.id || p.lift.door<.83&&room!==p.id))continue;
   const a=height(p,x,z);
   if(p.lift&&room!==p.id&&Math.abs(a-state.y)>.175)continue;
   floors.push({p,h:a});
 }
 // The deck on the other side is reachable through its own bank, never by
 // proximity underneath the crosswalk or by a straight line over the rails.
 const transition=plan.gates.find(q=>Math.abs(x-q.mouthX)<=q.w*.48&&Math.abs(z-q.threshold)<.38&&
    (q.from===berth||room?.startsWith(q.id)));
 if(transition){
   const deck=plan.platformFor(x,z,plan.decks[transition.from]);
   if(deck)floors.push({p:{id:'deck',group:transition.from},h:deck.point.y,deck,transition});
 }
 const cut=plan.holes.some(h=>plan.bounds(x,z,h));
 // A solid stairwell side or opaque lift glass is physical, not a
 // blocked destination marker. Step into shafts only through their open door.
 for(let i=floors.length-1;i>=0;i--){
   const p=floors[i].p,l=p.lift;
   if(l&&state.room!==p.id&&state.z<l.z+l.depth*.5-.245)floors.splice(i,1);
 }
 if(!cut&&plan.fitStreet(x,z)&&!plan.streetSolid(x,z))
   floors.push({p:{id:'street'},h:plan.worldY(x,z)});
 return floors;
}
const joinTolerance=(a,b)=>a.id===b.id?.30:(a.id==='street'||b.id==='street')?.238:.182;
function tryStep(plan,state,x,z){
 const was=plan.rooms.find(p=>p.id===state.room),order=(a,b)=>{
   const rank=t=>{
     const p=t.p,z0=p.from,z1=p.to;
     if(t.deck&&state.paid===t.deck.id&&(z-state.z)*t.transition.side<-.001&&
        (z-t.transition.threshold)*t.transition.side<.025)return -.55;
     if(p.flight){
       if(was===p)return -.43;
       if(Math.abs(z-z0)<.60&&(z-state.z)*(z1-z0)>0)return -.27;
       if(Math.abs(z-z1)<.65&&(z-state.z)*(z1-z0)<0)return -.28;
     }
     return Math.abs(t.h-state.y)+(p.id===state.room?-.015:0);
   };
   return rank(a)-rank(b);
 };
 const target=candidates(plan,state,x,z).sort(order).find(v=>Math.abs(v.h-state.y)<=joinTolerance({id:state.room},v.p)&&(
  !v.p.lift||v.p.lift.door>.83||state.room===v.p.id
 ));
 if(!target)return null;
 const group=target.p.group;
 for(const [dx,dz]of neighbors.slice(1)){
   const spread=candidates(plan,state,x+dx,z+dz);
   if(!spread.some(t=>Math.abs(t.h-target.h)<.26&&(!t.p.lift||t.p.lift.door>.83||state.room===t.p.id))){
     // Permit walking onto the first/last lip of a step; use wall radius
     // across the flight, not along the direction of the elevation change.
     const p=target.p;
     const lip=plan.rooms.find(v=>v.flight&&x>=v.x0+B&&x<=v.x1-B&&
       (Math.abs(z-v.to)<B+.11||Math.abs(z-v.from)<B+.11));
     if(dx||!lip&&(!p.flight||Math.abs(x-(p.x0+p.x1)*.5)>=(p.x1-p.x0)*.5-B))return null;
   }
 }
 const priorLift=plan.lifts.find(l=>l.cell.id===state.room);
 if(priorLift&&target.p.id!==state.room&&(priorLift.door<.83||z<priorLift.z+priorLift.depth*.5-.04||Math.abs(x-priorLift.x)>priorLift.width*.5-.21))return null;
 const moveZ=z-state.z;
 const at=plan.gates.find(k=>Math.abs(x-k.x)<k.w*.5+.045&&((state.z<k.z&&z>=k.z)||(state.z>k.z&&z<=k.z))&&Math.abs(moveZ)>.001);
 let paid=state.paid,gate=null;
 if(at&&Math.abs(target.h-at.y)<.36&&Math.abs(state.y-at.y)<.36){
   const out=moveZ*at.side>0;
   const lane=laneAt(at,x);
   if(!lane||!out&&lane.outOnly||out&&paid!==at.from||!out&&paid!==null&&paid!==at.from)return null;
   paid=out?null:at.from;gate={...lane,bank:at.id,direction:out?'exit':'entry',id:out?at.out:at.in};
 }
 if(target.deck&&paid!==target.deck.id)return null;
 // Gate casings are physical colliders along their full length, even when
 // the player's centre has not yet reached the optical trigger.
 for(const g of plan.gates){
   if(Math.abs(z-g.z)>.63||Math.abs(x-g.x)>g.w*.5+.17||Math.abs(target.h-g.y)>.32)continue;
   if(!laneAt(g,x))return null;
 }
 return {x,z,y:target.h,room:target.p.id,paid,berth:gate?.direction==='entry'?at.from:group&&target.p.kind==='toe'?group:state.berth,deck:target.deck,gate,mode:target.p.escalator?'escalator':target.p.lift?'lift':target.p.flight?'stairs':target.p.id==='street'?'street':'hall'};
}
export function bankLanes(g){
 const n=g.w>4.4?4:2,step=(g.w-.205)/n;
 return Array.from({length:n},(_,i)=>({index:i,x:g.x+(i-(n-1)*.5)*step,width:Math.min(i===n-1?1.02:.83,step-.27),outOnly:n>2&&i===0}));
}
export function laneAt(g,x){
 return bankLanes(g).find(t=>Math.abs(t.x-x)<=t.width*.5-B*.72);
}
export function startSiteWalk(plan,id,x,z,y){
 const s={x,z,y,paid:id,berth:id,room:'deck',mode:'hall',gates:0,lastGate:null,since:0,distance:0,speed:0};
 const p=tryStep(plan,s,x,z);
 return p?Object.assign(s,p,{deck:null}):null;
}
export function moveKendall(plan,state,dx,dz,dt){
 state.since+=dt;
 const length=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(length/.045));
 const start={x:state.x,z:state.z,y:state.y};
 let finished=null;
 for(let i=0;i<n;i++){
   const x=state.x+dx/n,z=state.z+dz/n;
   let p=tryStep(plan,state,x,z)||tryStep(plan,state,x,state.z)||tryStep(plan,state,state.x,z);
   if(!p)break;
   if(p.gate){state.gates++;state.lastGate=p.gate}
   Object.assign(state,p);
   if(p.deck&&p.room==='deck'){finished=p.deck;break}
 }
 const traveled=Math.hypot(state.x-start.x,state.z-start.z,state.y-start.y);
 state.distance+=traveled;state.speed=axis(state.speed,dt?traveled/dt:0,1-Math.exp(-Math.max(0,dt)*12));
 return {state,finished,traveled};
}
export function checkSiteEnter(plan,id,x,z,dx,dz){
 const p=plan.gates.find(q=>q.from===id&&Math.abs(x-q.mouthX)<=q.w*.5-.20&&
   Math.abs(z-q.threshold)<.175&&(z-q.threshold)*q.side>=-.09&&dz*q.side>.025);
 if(!p)return null;
 const step=plan.platformFor(x,z,plan.decks[id]);if(!step)return null;
 const y=step.point.y,s=startSiteWalk(plan,id,x,z,y);
 if(!s)return null;
 s.mode='hall';s.room=p.id+'-toe';
 // The platform physics already performed this frame's movement. Merely
 // change ownership at exactly its resulting world-space foot point.
 return s;
}
export function liftNear(plan,state){
 if(!state)return null;
 for(const l of plan.lifts){
   const on=Math.abs(state.y-l.lo)<.23||Math.abs(state.y-l.hi)<.23||state.room===l.cell.id;
   if(on&&Math.abs(state.x-l.x)<l.width*.9&&Math.abs(state.z-l.z)<l.depth*.5+.96)return l;
 }
 return null;
}
export function callKendallLift(plan,state){
 const lift=liftNear(plan,state);if(!lift)return null;
 const inCab=state.room===lift.cell.id;
 if(!inCab){
   lift.goal=Math.abs(state.y-lift.lo)<Math.abs(state.y-lift.hi)?lift.lo:lift.hi;
   if(Math.abs(lift.floor-lift.goal)<.025){lift.phase='open';lift.door=1;return lift}
 }else lift.goal=Math.abs(state.y-lift.lo)<Math.abs(state.y-lift.hi)?lift.hi:lift.lo;
 lift.phase='closing';lift.wait=.16;return lift;
}
export function stepKendallLifts(plan,dt,state){
 for(const lift of plan.lifts){
  if(lift.phase==='closing'){
   if(lift.wait>0)lift.wait=Math.max(0,lift.wait-dt);
   else lift.door=Math.max(0,lift.door-dt/.89);
   if(!lift.door)lift.phase='moving';
  } else if(lift.phase==='moving'){
   const delta=lift.goal-lift.floor;
   lift.floor+=clamp(delta,-dt*1.18,dt*1.18);
   if(Math.abs(delta)<.009)lift.phase='opening';
  } else if(lift.phase==='opening'){
   lift.door=Math.min(1,lift.door+dt/.83);
   if(lift.door===1)lift.phase='open';
  }
  if(state?.room===lift.cell.id)state.y=lift.floor;
 }
}
export function movementForSite(plan,state,pan,forward,right,pace,dt){
 const speed=Math.max(1,Math.hypot(forward,right)),scale=dt*pace/speed;
 let dx=(Math.cos(pan)*right-Math.sin(pan)*forward)*scale;
 let dz=(-Math.sin(pan)*right-Math.cos(pan)*forward)*scale;
 const escalator=plan.rooms.find(r=>r.escalator&&plan.bounds(state.x,state.z,r)&&Math.abs(height(r,state.x,state.z)-state.y)<.245);
 if(escalator)dz+=Math.sign(escalator.to-escalator.from)*.53*dt;
 return {dx,dz};
}
