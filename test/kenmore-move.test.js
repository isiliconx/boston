import assert from 'node:assert/strict';
import test from 'node:test';
import {islandAt,makeKenmoreFloors,kenmorePoint} from '../src/kenmore-floors.js';
import {startKenmoreWalk,walkKenmore,tickKenmoreLifts,requestKenmoreLift} from '../src/kenmore-move.js';
import {KENMORE_DECK,KENMORE_PAID_DECK} from '../src/kenmore-fit.js';
const dt=1/30;
function go(p,s,q,prior=null){
 let max=0,total=0;
 for(let j=0;j<2200;j++){
  const dx=q[0]-s.x,dz=q[1]-s.z,dist=Math.hypot(dx,dz),old=[s.x,s.y,s.z];
  if(dist<.051&&(!prior||prior(s)))return {max,total};
  const speed=Math.min(dist*.99,1.48*dt),n=dist||1;
  walkKenmore(p,s,dx/n*speed,dz/n*speed,dt);const moved=Math.hypot(s.x-old[0],s.y-old[1],s.z-old[2]);
  if(moved<1e-6)total++;else total=0;
  max=Math.max(max,moved);
  if(total>44||j===2199)assert.fail('stuck at '+JSON.stringify({cell:s.cell,x:s.x,z:s.z,y:s.y,target:q}));
 }
}
const walk=(p,s,points)=>Math.max(...points.map(q=>go(p,s,q).max));
const exitAt=(-6+0.02);
function toUnpaid(p,s){
 walk(p,s,[[9,exitAt],[-7.3,exitAt],[-9.12,exitAt]]);
 assert.equal(s.cell,'unpaid-lobby');assert.equal(s.gates,1);assert.equal(s.lastGate,'kencl-065');
}
const platformStart=(p,id='inbound-stairs')=>{
 const m=p.mouths.find(q=>q.id===id);return startKenmoreWalk(p,'island:'+m.island,m.approach);
};
test('both islands meet one paid hall and reverse direction on foot without a gate or a world-space jump',()=>{
 const p=makeKenmoreFloors();
 for(const a of ['outbound','inbound']){
  const b=a==='outbound'?'inbound':'outbound',s=platformStart(p,a+'-stairs'),A=p.cells.get(a+'-stairs'),B=p.cells.get(b+'-stairs');
  const m=walk(p,s,[kenmorePoint(A,1.085),[8.72,B.b[1]],kenmorePoint(B,-.10)]);
  assert.equal(s.cell,'island:'+b);assert.equal(s.gates,0);assert.equal(s.y,KENMORE_DECK);assert(m<=.059,m);
 }
});
test('both escalators advance uphill; no reverse entry from their upper lip',()=>{
 const p=makeKenmoreFloors();
 for(const a of ['inbound','outbound']){
  const id=a+'-escalator',s=platformStart(p,id),A=p.cells.get(id),ret=walk(p,s,[kenmorePoint(A,1.16)]);
  assert.equal(s.cell,'paid-lobby');assert.equal(s.y,KENMORE_PAID_DECK);assert(ret<.080,ret);
  for(let i=0;i<150;i++)walkKenmore(p,s,-dt*1.48,0,dt);
  assert.equal(s.cell,'paid-lobby');assert.equal(s.y,KENMORE_PAID_DECK);
 }
});
test('the same connected station reaches Beacon, Commonwealth and the busway steps through an actual fare mouth',()=>{
 const p=makeKenmoreFloors();
 for(const route of [
  {key:'beacon',room:['beacon-corridor','beacon-turn','beacon-low-flight','beacon-stairs']},
  {key:'commonwealth',room:['commonwealth-corridor','commonwealth-lower-flight','commonwealth-landing','commonwealth-upper-flight']},
  {key:'bus-stair',room:['busway-lobby-ramp','busway-landing','busway-stairs']},
 ]){
  const s=platformStart(p),A=p.cells.get('inbound-stairs');
  walk(p,s,[kenmorePoint(A,1.15)]);toUnpaid(p,s);
  const ri=route.room.map(id=>p.cells.get(id));
  const last=ri.at(-1),m=walk(p,s,[[ri[0].a[0],Math.min(ri[0].a[1],8.34)],ri[0].a,...ri.flatMap(q=>q.id==='busway-landing'?[[q.b[0]-.36,0.10],last.a]:[q.b]),kenmorePoint(last,1.142)]);
  assert.equal(s.cell,'street',route.key);assert.equal(s.gates,1);assert(m<.063,m);
 }
});
test('gate bulkhead and track edge are nonwalkable, street strips connect signed entrances',()=>{
 const p=makeKenmoreFloors();
 const s=startKenmoreWalk(p,'paid-lobby',[-7.42,3.9]);for(let i=0;i<90;i++)walkKenmore(p,s,-dt*1.48,0,dt);
 assert.equal(s.cell,'paid-lobby');assert.equal(s.gates,0);
 const q=platformStart(p);for(let i=0;i<260;i++)walkKenmore(p,q,0,dt*1.48,dt);
 assert.equal(q.cell,'island:inbound');assert.equal(q.y,KENMORE_DECK);assert(q.z<=islandAt('inbound',q.x).z1-.166);
 assert(p.street.route(p.exterior.beacon.point,p.exterior.commonwealth.point).length>2);
});

test('physical Kenmore lifts travel continuously; the 972 upper door does not bypass its fare bank',()=>{
 const p=makeKenmoreFloors();
 for(const [facility,area,startKey] of [['971','island:outbound',null],['972','street','bus-lift'],['948','street','south-lift']]){
  const l=p.lifts.find(q=>q.id===facility),isStreet=area==='street',level=l.levels.find(q=>q.area===(isStreet?'street':'platform'));
  const u=Math.sin(l.angle),v=Math.cos(l.angle),r=l.width*.67,
   pt=[l.at[0]+u*r,l.at[1]+v*r],s=startKenmoreWalk(p,area,pt);
  assert(s,facility+' caller point');assert(requestKenmoreLift(p,s,facility),facility+' call');
  for(let i=0;i<470;i++)tickKenmoreLifts(p,s,dt);
  const cab=s.lifts.get(l.id);assert(cab.open);assert(Math.abs(cab.y-level.y)<.006);
  walk(p,s,[l.at]);assert.equal(s.cell,'lift:'+facility,facility+' cabin');
  if(facility==='972')assert(!requestKenmoreLift(p,s,facility,0),'an unpaid busway rider must not select the paid platform');
  const next=facility==='972'?2:facility==='948'?0:1;
  assert(requestKenmoreLift(p,s,facility,next),facility+' travel to eligible level');
  let y=s.y,high=0;
  for(let i=0;i<453;i++){tickKenmoreLifts(p,s,dt);high=Math.max(high,Math.abs(s.y-y));y=s.y;}
  assert(high<.063,facility+' maximum 30 Hz car movement: '+high);
  assert.equal(cab.at,next);assert(cab.open);assert.equal(s.paid,!isStreet);
 }
});
