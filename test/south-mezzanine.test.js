import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SOUTH_MEZZANINE as M,SOUTH_OUTMAIN as O,southMezzWay as F,registerSouthDrawing,
 southDisk,southUnpaid,southPaid,southPointIn} from '../src/south-mezzanine-layout.js';
import {newSouthFare,openSouthFare,southFareAction,southExtensionY,stepSouthExtension} from '../src/south-mezzanine-motion.js';
import {SOUTH_TERMINAL as S,makeSouthTerminalMotion,southGround,southWalk as W,southFlightToMap} from '../src/south-terminal-motion.js';
import {southNode,southPath} from '../src/south-pathways.js';

const distance=(a,b)=>Math.hypot(a?.[0]-b?.[0],a?.[1]-b?.[1]);
const opt=Object.freeze({x:0,z:0}),radius=.22;
function run({p={x:W.open[0],z:W.open[1],zone:'ground'},fare=newSouthFare()}={}) {
 const m=makeSouthTerminalMotion(),trace=[],y=q=>southExtensionY(q)??southGround(q);
 function frame(v=opt,dt=1/30){
  const q=stepSouthExtension(p,v,dt,fare,radius,(x,z,r)=>p.zone==='ground'||p.zone==='east-apron'?m.above(x,z,r):m.below(x,z,r));
  fare=q.fare;
  const a=q.result??m.move(p,v,dt,radius),d=Math.hypot(a.x-p.x,a.z-p.z,y(a)-y(p));
  p=a;trace.push({...a,y:y(a),d,fare});return p;
 }
 function walk(t,max=1750){
  for(let i=0;i<max;i++){
   const [a,b]=[t[0]-p.x,t[1]-p.z],d=Math.hypot(a,b);
   if(d<.037)return p;
   const speed=Math.min(1.23/d,30);frame({x:a*speed,z:b*speed});
  }
  return null;
 }
 return {frame,walk,trace,wait:n=>{while(n--)frame();},
  call:()=>{fare=openSouthFare(p,fare);return fare;},fare:()=>fare,pos:()=>p};
}
const position=(x,z,zone)=>{const [a,b]=M.gate.world(x,z);return {x:a,z:b,zone};};
test('independent labeled historical fits agree on orientation, and refuse to imply surveyed platforms',()=>{
 const [a,b]=[registerSouthDrawing(2),registerSouthDrawing(3)];
 assert(Math.abs(a.clockwiseDeg-b.clockwiseDeg)<.06);
 assert(a.rmsM>1.35&&a.rmsM<1.42);
 assert(b.rmsM>2.65&&b.rmsM<2.72);
 assert(a.residuals.length===3&&b.residuals.length===8);
 assert.throws(()=>registerSouthDrawing(11),RangeError);
 assert.equal(M.redRailAccessJoined,false);
});
test('Entrance 2 positions use the agency street/stair endpoints and both visible stair flights',()=>{
 for(const [p,id]of [[O.street,'door-sstat-outmain'],[O.toe,'node-sstat-outmainstair-lobby']]){
  const a=southFlightToMap(...p);
  assert(distance([a.east,a.south],southNode(id).at)<1e-9);
 }
 assert(O.ids.map(southPath).every(p=>p.mode===2&&Math.abs(p.risers)===30));
 assert.equal(O.N,30);
 assert.equal(O.stepAt.length,30);
 assert(Math.abs(O.treadGrade((O.middle[0]+O.middle[1])*.5)+O.H*.5)<1e-9);
 assert(Math.abs(O.smoothGrade(O.foot)+O.H)<1e-12);
 assert(Math.abs(O.y+O.smoothGrade(O.foot)-S.heights.concourse)<1e-12);
 assert(O.nominalRiser>.14&&O.nominalRiser<.16);
 assert.equal(O.groundProxy.rawInteriorElevations,false);
});
test('both directions stay inside the public connected walking envelope, no jump or reset',()=>{
 const q=run();
 const visit=(way,keys)=>{for(const k of keys)assert(q.walk(way[k]),'could not walk to '+k+' from '+JSON.stringify(q.pos()));};
 visit(W,['door','inside','sideA','sideB','turn','top','toe','threshold','corridor']);
 visit(F,['threshold','corner','toOut','toe','stairDown','upper','outDoor','outDoorLane','square']);
 assert.equal(q.pos().zone,'east-apron');
 visit(F,['outDoorLane','outDoor','upper','stairDown','toe','toOut','corner','threshold']);
 visit(W,['corridor','threshold','toe','top','turn','sideB','sideA','inside','door','open']);
 assert.equal(q.pos().zone,'ground');assert(q.trace.filter(k=>k.zone==='outmain-steps').length>374);
 assert(Math.max(...q.trace.map(p=>p.d))<.052);
 const steps=q.trace.filter(k=>k.zone==='outmain-steps');
 assert(steps.filter(p=>p.y<O.y-.75).length>300&&steps.every(p=>southExtensionY(p)===p.y));
});
test('physical fare cabinet has usable approach and egress space on both sides of every modeled lane',()=>{
 for(const lane of M.lanes)for(const offset of [-.11,0,.11])for(const z of [-.99,-1.31,-2.07,1.07,1.46,2.07]){
  const p=M.gate.world(lane.x+offset,z);assert(southDisk(z<0?southUnpaid:southPaid,...p,.22),JSON.stringify({lane,z,offset}));
 }
 assert.deepEqual(M.bankEdges.map(southPath).map(e=>e.mode),[6,7]);
});
test('all five lanes enforce the side shown by their visible indicators',()=>{
 for(const lane of M.lanes)for(const reverse of [false,true]) {
  const zone=reverse?'paid-mezz':'main-passage',from=reverse?1:-1;
  const q=run({p:position(lane.x,from*.83,zone)});
  const wrong=lane.direction!=='both'&&lane.direction!==(reverse?'exit':'entry');
  const endpoint=M.gate.world(lane.x,from*-1.25);
  assert(q.walk(endpoint,32)===null);
  const hint=southFareAction(q.pos(),q.fare());
  assert(hint);
  q.call();q.wait(24);
  const reached=q.walk(endpoint,102);
  assert.equal(Boolean(reached),!wrong,JSON.stringify({lane,reverse,wrong,hint,end:q.pos()}));
  if(wrong){assert.equal(q.fare().phase,'closed');assert.equal(q.pos().zone,zone);}
  else{
   assert.equal(q.fare().held,lane.id);
   assert.equal(q.pos().zone,reverse?'main-passage':'paid-mezz');
  }
 }
});
test('the open bank holds for a passenger at the threshold but closes without someone in it',()=>{
 const at=position(-.70,-.89,'main-passage'),q=run({p:at});
 q.call();q.wait(28);
 assert(q.walk(M.gate.world(-.70,.015),120));
 q.wait(260);
 assert.equal(q.fare().held,'entry-a');
 assert.equal(q.fare().open,1);
 assert(q.walk(M.gate.world(-.70,1.54),120));q.wait(140);
 assert.equal(q.fare().phase,'closed');
});
test('diagonal high-speed attempted walking cannot cross a closed gate or the center stair rail',()=>{
 const at=position(-.70,-2.2,'main-passage'),q=run({p:at});
 for(let i=0;i<10;i++)q.frame({x:M.gate.s*13,z:M.gate.c*13},.09);
 assert.equal(q.pos().zone,'main-passage');assert(M.gate.local(q.pos().x,q.pos().z)[1]<-.24);
 const [x,z]=O.frame.world(.49,O.head+2.79);
 const s=run({p:{x,z,zone:'outmain-steps'}});
 for(let i=0;i<24;i++)s.frame({x:-O.frame.c*3,z:O.frame.s*3});
 assert(O.frame.local(s.pos().x,s.pos().z)[0]>=.283);
});
