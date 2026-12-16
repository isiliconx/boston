import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SOUTH_TERMINAL_LIFT as L,southLiftWay as E,makeSouthTerminalWithLift as make,southTerminalPlayerHeight as yOf} from '../src/south-terminal-lift-motion.js';
import {southWalk as W} from '../src/south-terminal-motion.js';

const hz=30,dt=1/hz;
function rig(option={}){
 const m=make(option);let p={x:W.open[0],z:W.open[1],zone:'ground'},s=m.initial();const trace=[];
 function go(v={x:0,z:0}){
  const q=m.step(p,v,dt,s),d=Math.hypot(p.x-q.x,p.z-q.z,yOf(p,s)-q.y);
  assert(d<.071,JSON.stringify({p,q,d}));trace.push({...q,d});p=q;s=q.lift;return q;
 }
 function walk(to){
  for(let i=0;i<1600;i++){
   const a=to[0]-p.x,b=to[1]-p.z,d=Math.hypot(a,b);
   if(d<.042)return;
   go({x:a*Math.min(1.2/d,30),z:b*Math.min(1.2/d,30)});
  }
  assert.fail('blocked while reaching '+to+' at '+JSON.stringify(p));
 }
 function toLift(){for(const k of ['door','inside','sideA','sideB'])walk(W[k]);
  for(const k of ['galleryCorner','towardElevator','liftApproach','liftCall'])walk(E[k]);}
 const wait=n=>Array.from({length:n},()=>go()),tap=()=>{s=m.tap(p,s);return s};
 return {m,toLift,walk,go,wait,tap,pos:()=>p,lift:()=>s,trace};
}
test('South Station lift 6476 is its own official Street↔subway lobby path, not the paid transfer shafts',()=>{
 assert.deepEqual([L.id,L.down,L.up,L.directPublicPath,L.directMetres],['6476','sstat-020','sstat-017','sstat-648',33.528]);
 assert(L.world[0]>24&&L.world[1]<-8.9);
 assert(L.registrationRejected.every(e=>e.chord>e.metres+5));
 assert.equal(L.doNotJoinLiftAndStair,true);assert.equal(L.doorOrientationSurveyed,false);
});
test('the actual north terminal door and upper gallery reach the distinct working elevator and return without a re-position',()=>{
 const q=rig();q.toLift();
 assert.equal(q.pos().zone,'ground');assert.equal(q.tap().phase,'opening');q.wait(44);
 q.walk(E.inside);assert.equal(q.pos().zone,'lift6476');assert.equal(q.tap().phase,'closing');
 const fall=q.wait(260);
 assert(fall.filter(a=>a.carried).length>=181&&fall.every(a=>a.zone==='lift6476'));
 assert(fall.filter(a=>a.lift.phase==='moving').every(a=>a.lift.open===0));
 assert(fall.every(a=>a.x===fall[0].x&&a.z===fall[0].z));
 q.walk(E.transitBasementJamb);q.walk(E.transitBasement);q.walk(E.lowerHall);q.walk(E.proofEnd);
 assert.equal(q.pos().zone,'lift6476-lobby');
 q.walk(E.lowerHall);q.walk(E.transitBasement);q.walk(E.transitBasementJamb);
 q.tap();q.wait(41);q.walk(E.inside);q.tap();
 const rise=q.wait(261);
 assert(rise.some(a=>a.carried)&&rise.at(-1).y===0&&rise.every(a=>a.zone==='lift6476'));
 for(const k of ['liftCall','liftApproach','towardElevator','galleryCorner'])q.walk(E[k]);
 for(const k of ['sideB','sideA','inside','door','open'])q.walk(W[k]);
 assert.equal(q.pos().zone,'ground');
});
test('an unopened or out-of-service lift cannot be stepped through; the center stair stays independent',()=>{
 const q=rig({liftRunning:false});q.toLift();
 const a=q.wait(200);assert(a.every(x=>x.lift.open===0));
 for(let i=0;i<50;i++)q.go({x:0,z:-1.2});
 assert.equal(q.pos().zone,'ground');assert(q.pos().z>L.world[1]+.22);
 assert.equal(q.tap().phase,'idle');
 q.walk(E.liftApproach);q.walk(E.towardElevator);q.walk(E.galleryCorner);
 for(const k of ['sideB','turn','top','toe'])q.walk(W[k]);
 assert.equal(q.pos().zone,'unpaid');
});
test('the single leaf admits riders on its open side, not through the metal or at a different stop',()=>{
 const m=make(),[x,z]=L.world;
 const a={y:0,phase:'opening',at:'ground',from:'ground',to:'ground',clock:0,open:.63};
 const left=m.step({x:x-.212,z:z+.244,zone:'ground'},{x:0,z:-1.2},dt,a);
 const right=m.step({x:x+.279,z:z+.006,zone:'ground'},{x:0,z:-1.2},dt,a);
 assert.equal(left.zone,'ground');assert(left.z>z+.22);
 assert.equal(right.zone,'lift6476');
 const wrong=m.step({x:x+.279,z:z+.266,zone:'ground'},{x:0,z:-1.2},dt,{...a,at:'lobby',y:L.y.lobby});
 assert.equal(wrong.zone,'ground');assert(wrong.z>z+.22);
});

test('adding a distant elevator does not alter escalator engagement or carried arcs',()=>{
 const m=make(),at={x:2.03,z:-2.65,zone:'ground'};
 let q=at,lift=m.initial();
 for(let i=0;i<33;i++){q=m.step(q,{x:0,z:1.2},1/30,lift);lift=q.lift;}
 assert.equal(q.zone,'down');let lim=0;
 for(let i=0;i<780;i++){q=m.step(q,{x:0,z:0},1/30,lift);lift=q.lift;if(q.belt==='down')lim++;}
 assert(lim>660);assert(q.y<-3.90);
});
