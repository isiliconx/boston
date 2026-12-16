import {copleyDoors,copleyFloor} from './copley-layout.js';

const BODY=.19,MAX_STEP=.043;
const distance=(x,z,p)=>Math.hypot(x-p[0],z-p[1]);
const around=[[BODY,0],[-BODY,0],[0,BODY],[0,-BODY]];
const liftHeight=(state,cell)=>state.lifts.get(cell.id)?.y??cell.h0;
const floor=(state,cell,x,z)=>cell.kind==='lift'?liftHeight(state,cell):copleyFloor(cell,x,z);
function legalEdge(state,from,to,edge){
 if(edge.bank)return edge.reverse?state.paid===null:state.paid===edge.bank.stop;
 if(edge.lift){
  const cab=from.kind==='lift'?from:to,car=state.lifts.get(cab.id);
  return car.open&&Math.abs(car.y-cab.h0)<.012;
 }
 return true;
}
function step(plan,state,x,z){
 const p=plan.cells.get(state.cell);
 if(p?.kind==='lift'&&!state.lifts.get(p.id).open)return null;
 const fromOutside=!p,options=[];
 if(p){
  options.push({cell:p});
  for(const edge of plan.joins.get(p.id)){
   const cell=plan.cells.get(edge.id);
   if(!legalEdge(state,p,cell,edge))continue;
   options.push({cell,edge});
   // A multi-leg junction has only one physical flat polygon. A body
   // standing at the shared point may rotate into any other touching arm.
   if(!edge.bank&&!edge.lift&&!edge.upOnly&&plan.support(cell,state.x,state.z,.12))
    for(const branch of plan.joins.get(cell.id)){
     if(branch.bank||branch.lift||branch.upOnly||branch.id===p.id||options.some(q=>q.cell.id===branch.id))continue;
     const arm=plan.cells.get(branch.id);
     if(plan.support(arm,state.x,state.z,.20)&&Math.abs(floor(state,arm,state.x,state.z)-state.y)<.11)
      options.push({cell:arm,edge:branch});
    }
  }
 }else{
  for(const [id,door] of plan.outside){
   const cell=plan.cells.get(id);
   if(cell.kind==='escalator'||id==='church-escalator-top')continue;
   if(cell.kind==='lift'){
    const car=state.lifts.get(cell.id);
    if(!car.open||Math.abs(car.y-cell.hi)>.012)continue;
   }
   const path=copleyDoors[door].point;
   if(distance(x,z,path)<1.15&&distance(state.x,state.z,path)<1.31)options.push({cell});
  }
 }
 function physical(cell,x,z){
  return plan.support(cell,x,z,.09)&&Math.abs(floor(state,cell,x,z)-state.y)<.15;
 }
 const traversing=(cell,x,z)=>!(cell.kind==='escalator'&&(
  cell.along(x,z)<cell.along(state.x,state.z)-.0004||p?.id==='church-escalator-top'));
 // Enter a neighboring room only while the two real volumes touch. An
 // explicitly connected segment can join around the tread lip, not across
 // an unmatched metre or floor, even when it is in the navigation graph.
 const plausible=({cell,edge})=>physical(cell,x,z)&&traversing(cell,x,z)&&
  (!edge||plan.support(cell,state.x,state.z,.21)&&plan.support(p,x,z,.24));
 let choices=options.filter(plausible);
 // Overlapping landings share a floor. Commit to the next room only once
 // moving toward its interior, otherwise turns can stick at the shared edge.
 function priority(q){
  const cell=q.cell,k=cell.along(x,z),back=cell.along(state.x,state.z);
  const speed=Math.hypot(x-state.x,z-state.z);
  const direction=speed>1e-6?(k-back)/speed:0;
  const within=k>-.025&&k<cell.dn+.025;
  const sloped=cell.kind==='stairs'||cell.kind==='escalator';
  if(cell.kind==='lift'&&p!==cell&&within)return -3;
  if(sloped&&within&&p===cell&&k>=.30&&k<cell.dn-.15&&Math.abs(direction)>.45)return -2;
  if(sloped&&within&&Math.abs(direction)>.68&&k>.012&&k<cell.dn-.012)return -1;
  if(within&&Math.abs(direction)>.80&&Math.abs(cell.lateral(x,z))<cell.width*.45)return p===cell?-.22:-.18;
  if(p===cell&&k>=.045&&k<=cell.dn-.045)return -.035;
  return Math.abs(floor(state,cell,x,z)-state.y);
 }
 choices.sort((a,b)=>priority(a)-priority(b));
 const streetExit=p&&plan.outside.find(([id,d])=>id===p.id&&
  distance(x,z,copleyDoors[d].point)<1.15&&distance(state.x,state.z,copleyDoors[d].point)<1.23);
 const canStreet=(fromOutside||streetExit)&&state.paid===null&&
  plan.canStreet(x,z,BODY)&&Math.abs(plan.streetY(x,z)-state.y)<.15;
 if(canStreet){
  const streetY=plan.streetY(x,z),insideAny=choices.some(({cell})=>floor(state,cell,x,z)<streetY-.016);
  if(!insideAny||!fromOutside&&p.kind==='lift'&&!plan.support(p,x,z,-.08))
   return {x,z,y:streetY,cell:'street'};
 }
 for(const {cell,edge} of choices){
  const y=floor(state,cell,x,z);
  const rim=around.every(([du,dv])=>options.some(v=>plan.support(v.cell,x+du,z+dv,.09)
      &&Math.abs(floor(state,v.cell,x+du,z+dv)-y)<.24)
    ||cell.kind==='deck'&&cell.along(x+du,z+dv)>=-BODY-.035&&cell.along(x+du,z+dv)<.13&&Math.abs(cell.lateral(x+du,z+dv))<cell.width*.5
    ||(streetExit||fromOutside)&&plan.canStreet(x+du,z+dv,0)&&Math.abs(plan.streetY(x+du,z+dv)-y)<.24);
  if(!rim)continue;
  const event=edge?.bank?{id:edge.reverse?edge.bank.in:edge.bank.out,paid:edge.reverse?edge.bank.stop:null}:null;
  return {x,z,y,cell:cell.id,...(event?{paid:event.paid,lastGate:event.id,gates:state.gates+1}:{})};
 }
 return null;
}
export function startCopleyWalk(plan,cell,point){
 const p=plan.cells.get(cell),[x,z]=point??p?.a??[];
 if(!p&&(!Number.isFinite(x)||!plan.canStreet(x,z)))return null;
 if(p&&!plan.support(p,x,z)||p&&p.kind!=='deck')return null;
 const state={x,z,cell,paid:p?.side??null,gates:0,lastGate:null,steps:0,lifts:new Map(plan.lifts.map(q=>[q.id,{y:q.h0,goal:q.h0,open:true}]))};
 state.y=p?copleyFloor(p,x,z):plan.streetY(x,z);
 return state;
}
export function moveCopley(plan,state,dx,dz,dt=0){
 const p=plan.cells.get(state.cell);
 if(p?.kind==='escalator'){
  const dist=p.speed*dt,along=dx*p.u+dz*p.v;
  dx+=p.u*(dist-Math.min(0,along));dz+=p.v*(dist-Math.min(0,along));
 }
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/MAX_STEP));
 for(let i=0;i<n;i++){
  const x=state.x+dx/n,z=state.z+dz/n;
  const q=step(plan,state,x,z)||step(plan,state,x,state.z)||step(plan,state,state.x,z);
  if(!q)break;
  if(Math.hypot(q.x-state.x,q.z-state.z)>1e-6)state.steps++;
  Object.assign(state,q);
 }
 return state;
}
export function requestCopleyLift(plan,state,id){
 const lift=plan.lifts.find(l=>l.id===id);
 if(!lift||distance(state.x,state.z,lift.door?copleyDoors[lift.door].point:lift.a)>1.55)return false;
 const car=state.lifts.get(id),up=state.y>(lift.h0+lift.hi)*.5;
 car.goal=(state.cell===id?!up:up)?lift.hi:lift.h0;
 car.wait=.82;car.open=false;
 return true;
}
export function tickCopleyLifts(state,dt){
 for(const [id,car] of state.lifts){
  if(car.open)continue;
  if(car.wait>0){car.wait=Math.max(0,car.wait-dt);continue}
  const gap=car.goal-car.y,amount=Math.min(Math.abs(gap),1.10*dt);
  car.y+=Math.sign(gap)*amount;
  if(state.cell===id)state.y=car.y;
  if(Math.abs(gap)<.001)car.open=true;
 }
}
