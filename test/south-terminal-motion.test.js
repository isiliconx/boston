import {test} from 'node:test';
import assert from 'node:assert/strict';
import {southTerminalEvidence} from '../src/south-pathways.js';
import {SOUTH_TERMINAL as S,southBelts,makeSouthTerminalMotion as make,southGround,
 southFlightToMap,southMapToFlight,southWalk as W,southFixedStepY} from '../src/south-terminal-motion.js';

function fixture(option={}){
 const m=make(option),trace=[];let p={x:W.open[0],z:W.open[1],zone:'ground'};
 function frame(v={x:0,z:0}){
  const q=m.move(p,v,1/30),d=Math.hypot(p.x-q.x,p.z-q.z,southGround(p)-q.y);
  assert(d<.069,JSON.stringify([p,q,d]));p=q;trace.push({...q,d});return q;
 }
 function walk(to,limit=1500){
  for(let n=0;n<limit;n++){
   const a=to[0]-p.x,b=to[1]-p.z,d=Math.hypot(a,b);
   if(d<.045)return true;
   frame({x:a*Math.min(1.2/d,30),z:b*Math.min(1.2/d,30)});
  }
  assert.fail('Could not walk to '+to+' from '+JSON.stringify(p));
 }
 const wait=n=>Array.from({length:n},()=>frame());
 return {frame,walk,wait,at:()=>p,trace};
}
test('South Station flight axis keeps independently sourced terminal door, head and toe coordinates',()=>{
 const q=southTerminalEvidence(),d=southFlightToMap(S.entryX,S.streetEntry);
 assert(Math.hypot(d.east,d.south)<1e-7);
 const h=southFlightToMap(0,0),a=southFlightToMap(0,S.stair.foot);
 assert.deepEqual(q.stairs.from.at,[h.east,h.south]);
 assert(Math.hypot(q.stairs.to.at[0]-a.east,q.stairs.to.at[1]-a.south)<1e-7);
 for(const [x,z]of [[0,0],[-10.35,19.89],[17,-28]]){
  const d=southFlightToMap(x,z),q=southMapToFlight(d.east,d.south);assert(Math.hypot(x-q.x,z-q.z)<1e-7);
 }
 assert.equal(southFixedStepY(S.stair.foot),S.heights.concourse);
 assert.equal(S.stair.risers,26);assert.equal(S.trackJoined,false);
});
test('actual terminal street and lower corridor can be walked both ways without repositioning the player',()=>{
 const q=fixture();
 for(const k of ['door','inside','sideA','sideB','turn','top','toe','threshold','corridor','far','threshold','toe','top','turn','sideB','sideA','inside','door','open'])q.walk(W[k]);
 assert.deepEqual(new Set(q.trace.map(p=>p.zone)),new Set(['ground','steps','unpaid']));
 assert(Math.max(...q.trace.map(p=>p.d))<.057);
});
test('both different directional escalators carry the same rider gradually while fixed stair stays available',()=>{
 const q=fixture();for(const n of ['inside','sideA','sideB','turn'])q.walk(W[n]);q.walk([W.downHead[0],-6]);q.walk(W.downHead);
 for(let j=0;j<34;j++)q.frame({x:0,z:1.2});
 assert.equal(q.at().zone,'down');let ride=q.wait(1050);
 assert(ride.filter(x=>x.belt==='down').length>600);assert(q.at().y<S.heights.concourse+.001);
 for(let j=0;j<28;j++)q.frame({x:0,z:1.2});
 assert.equal(q.at().zone,'unpaid');
 q.walk([W.upToe[0],12.63]);q.walk(W.upToe);
 for(let j=0;j<34;j++)q.frame({x:0,z:-1.2});
 assert.equal(q.at().zone,'up');ride=q.wait(1070);
 assert(ride.filter(x=>x.belt==='up').length>600);assert(q.at().y>=-.001);
 for(let j=0;j<31;j++)q.frame({x:0,z:-1.2});
 assert.equal(q.at().zone,'ground');
});
test('a stopped directional belt prevents entry but leaves the center stair usable',()=>{
 const q=fixture({downRunning:false});for(const n of ['inside','sideA','sideB','turn'])q.walk(W[n]);q.walk([W.downHead[0],-6]);q.walk(W.downHead);
 for(let j=0;j<70;j++)q.frame({x:0,z:1.2});
 assert.equal(q.at().zone,'ground');assert(!q.trace.some(a=>a.belt));
 q.walk([W.downHead[0],-5]);q.walk([W.top[0],-4.8]);q.walk(W.top);q.walk(W.toe);
 assert.equal(q.at().zone,'unpaid');
});
test('moving escalator geometry is finite and changes phase without fictitious vertical reset',()=>{
 for(const b of southBelts){
  assert(Math.abs(b.rise(b.foot)-S.heights.concourse)<1e-10);
  assert(b.plates(0).length>34&&b.plates(0).every(p=>p.z2>p.z1&&p.h>.06));
  assert.equal(b.plates(0,true)[7].z1,b.plates(2,false)[7].z1);
  assert.notEqual(b.plates(.4,true)[7].z1,b.plates(0,true)[7].z1);
 }
});
