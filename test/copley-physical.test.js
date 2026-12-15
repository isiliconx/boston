import test from 'node:test';
import assert from 'node:assert/strict';
import {COPLEY_EAST,COPLEY_WEST,COPLEY_DECK,copleyCrossings,copleyDoors,copleyFloor,copleyLocal,copleyWorld,makeCopleyPlan} from '../src/copley-layout.js';
import {startCopleyWalk,moveCopley,requestCopleyLift,tickCopleyLifts} from '../src/copley-motion.js';

const plan=makeCopleyPlan(),D=plan.deck,c=plan.cells;
const at=(id)=>c.get(id);
const center=([a,b])=>(a+b)*.5;
const mid=(id)=>at(id).a.map((v,i)=>center([v,at(id).b[i]]));
const briefly=s=>[s.cell,s.x.toFixed(2),s.z.toFixed(2),s.y.toFixed(2),s.lastGate].join(' / ');
const route=(from,to,seen=new Set())=>{
 if(from===to)return [to];
 seen.add(from);
 for(const e of plan.joins.get(from))if(!seen.has(e.id)){
  const more=route(e.id,to,seen);if(more)return [from,...more];
 }
 return null;
};
function walk(state,p,{tolerance=.087,places}={}){
 let stall=0,max=0;
 for(let i=0;i<3600;i++){
  const x=p[0]-state.x,z=p[1]-state.z,d=Math.hypot(x,z);
  if(d<.035)break;
  const b=[state.x,state.y,state.z],k=Math.min(d,.031)/d;
  moveCopley(plan,state,x*k,z*k,1/48);
  const change=Math.hypot(state.x-b[0],state.y-b[1],state.z-b[2]);
  places?.add(state.cell);
  if(change<1e-7){if(++stall>3)break}else stall=0;
  max=Math.max(max,change);
 }
 assert.ok(Math.hypot(p[0]-state.x,p[1]-state.z)<=tolerance,'blocked at '+briefly(state)+' heading to '+p);
 assert.ok(max<.065,'single physical frame moved '+max+'m at '+briefly(state));
 return state;
}
function outbound(side,last,places=new Set()){
 const origin=D[side],state=startCopleyWalk(plan,origin,mid(origin));
 for(const [i,id] of route(origin,last).entries()){
  const p=at(id);
  if(!i)walk(state,p.b,{places});
  else if(p.kind!=='landing'||p.door)walk(state,p.kind==='lift'?mid(id):p.b,{places,tolerance:p.kind==='lift'?.91:.091});
 }
 assert.equal(state.paid,null);
 assert.equal(state.lastGate,side===COPLEY_EAST?'coecl-026':'coecl-028');
 return state;
}
function inbound(state,first,side,places=new Set()){
 const ids=route(first,D[side]);
 for(const id of ids){
  const p=at(id);
  if(p.kind==='landing'&&!p.door||p.kind==='lift')continue;
  walk(state,p.a,{places,tolerance:p.kind==='deck'?.18:.092});
 }
 assert.equal(state.cell,D[side],briefly(state));
 assert.equal(state.paid,side);
 assert.equal(state.lastGate,side===COPLEY_EAST?'coecl-027':'coecl-029');
}
function standDoor(id,edge){
 const p=at(edge),door=copleyDoors[id].point;
 const axis=[p.u,p.v];
 for(const q of [1,.75,.53].map(d=>[door[0]+axis[0]*d,door[1]+axis[1]*d]))
  if(plan.canStreet(...q,.19))return startCopleyWalk(plan,'street',q);
 throw Error('No street apron at '+id);
}

test('measured street mouths round-trip with no repositioning, and the visible street network connects all entrances',()=>{
 for(const d of Object.values(copleyDoors)){
  const w=copleyWorld(...d.point),loc=copleyLocal(w.x,w.z);
  assert.ok(Math.hypot(loc[0]-d.point[0],loc[1]-d.point[1])<1e-9);
  assert.ok(plan.canStreet(...d.point));
  assert.ok(plan.crossStreet(copleyDoors.bpl.point,d.point).length>0,d.id);
 }
 assert.equal(copleyCrossings.length,3);
 for(const [a,b] of copleyCrossings){
  const m=a.map((v,i)=>(v+b[i])*.5);
  assert.ok(plan.canStreet(...m,.19));
  assert.ok(plan.streetY(...m)<plan.streetY(...a)-.12);
 }
 assert.ok(!plan.canStreet(17,-9,.19),'unmarked Boylston road crossing opened');
});
test('independent underground groups: no paid or unpaid crossover and no alignment shortcut',()=>{
 assert.equal(route(D[COPLEY_EAST],D[COPLEY_WEST]),null);
 assert.equal(route(D[COPLEY_WEST],D[COPLEY_EAST]),null);
 for(const s of Object.values(D)){
  const state=startCopleyWalk(plan,s,mid(s)),side=state.paid;
  for(let i=0;i<50;i++)moveCopley(plan,state,side===COPLEY_EAST?.11:-.11,-.05);
  assert.notEqual(state.cell,D[side===COPLEY_EAST?COPLEY_WEST:COPLEY_EAST]);
 }
});
for(const [id,last,side,risers] of [
 ['bpl','bpl-2',COPLEY_EAST,44],['church','church-1',COPLEY_WEST,36],['east','east-1',COPLEY_WEST,37]
]){
 test(id+' exact stair total, continuous outward and return, correct fare bank',()=>{
  const sections=[...c.values()].filter(v=>v.kind==='stairs'&&v.id.startsWith(id+'-'));
  assert.equal(sections.reduce((s,p)=>s+p.risers,0),risers);
  for(const p of sections){
   const rise=(p.h1-p.h0)/p.risers,tread=p.dn/p.risers;
   assert.ok(rise>=.15&&rise<.194);
   assert.ok(tread>.274&&tread<.49);
   assert.ok(Math.abs(copleyFloor(p,...p.b)-p.h1)<1e-12);
  }
  const walked=new Set(),state=outbound(side,last,walked);
  assert.equal(state.cell,'street',briefly(state));
  assert.ok(sections.every(p=>walked.has(p.id)));
  assert.ok(Math.hypot(state.x-copleyDoors[id].point[0],state.z-copleyDoors[id].point[1])<.10);
  const back=standDoor(id,last);
  inbound(back,last,side);
  assert.equal(back.gates,1);
 });
}
test('opposite train requires exiting, walking a marked Boylston crossing at street level, then repaying',()=>{
 for(const [from,to,start,finish,id] of [[COPLEY_EAST,COPLEY_WEST,'bpl-2','church-1','church'],[COPLEY_WEST,COPLEY_EAST,'church-1','bpl-2','bpl']]){
  const state=outbound(from,start);
  const p=at(finish),door=copleyDoors[id].point;
  const tip=[door[0]+p.u*.53,door[1]+p.v*.53];
  for(const q of plan.crossStreet([state.x,state.z],tip)){
   walk(state,q,{tolerance:.20});assert.equal(state.cell,'street',briefly(state));assert.equal(state.paid,null);
  }
  inbound(state,finish,to);
  assert.equal(state.gates,2);
 }
});
test('staying on escalator moves toward street; there is no downward street entry',()=>{
 const id='church-escalator',tip=at(id).a;
 const state=startCopleyWalk(plan,D[COPLEY_WEST],mid(D[COPLEY_WEST]));
 const ids=route(D[COPLEY_WEST],id).slice(0,-1);
 for(const a of ids)walk(state,at(a).b);
 walk(state,[tip[0]+at(id).u*.23,tip[1]+at(id).v*.23]);
 assert.equal(state.cell,id,briefly(state));
 const y=state.y;
 for(let i=0;i<120;i++)moveCopley(plan,state,0,0,1/60);
 assert.ok(state.y>y+.4);
 walk(state,at(id).b);
 walk(state,at('church-escalator-top').b);
 assert.equal(state.cell,'street',briefly(state));
 const back={...state};
 for(let i=0;i<60;i++)moveCopley(plan,back,-at(id).u*.045,-at(id).v*.045,1/60);
 assert.notEqual(back.cell,id);
});
for(const [id,side] of [['bpl-lift-cab',COPLEY_EAST],['church-lift-cab',COPLEY_WEST]])test(id+' car locks, carries the rider and exits at street height',()=>{
 const state=outbound(side,id),car=state.lifts.get(id),cab=at(id);
 assert.equal(state.cell,id,briefly(state));
 assert.ok(requestCopleyLift(plan,state,id));
 const xyz=[state.x,state.z];
 moveCopley(plan,state,.8,0,.08);assert.deepEqual([state.x,state.z],xyz);
 let last=state.y;
 for(let i=0;i<510;i++){
  tickCopleyLifts(state,1/60);
  assert.ok(Math.abs(state.y-last)<.019);
  last=state.y;
 }
 assert.ok(car.open);
 assert.equal(state.y,cab.hi);
 walk(state,[cab.b[0]+cab.u*.16,cab.b[1]+cab.v*.16],{tolerance:.3});
 assert.equal(state.cell,'street',briefly(state));
});
