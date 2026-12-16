import test from 'node:test';
import assert from 'node:assert/strict';
import {
 STATE_CITYHALL_FLIGHT as F,makeCityHallFlightMotion as motion,cityHallBeltHeight as h,
 cityHallBeltArc as arc,cityHallBeltZ as zAt,cityHallBeltMetres as length,cityHallStepCount,cityHallBeltPhase,cityHallEscalatorStep,cityHallStairSurface
} from '../src/state-cityhall-flight.js';

test('40 fixed risers and up-only 374 are a separate photographed lower flight, not a connected route',()=>{
 assert.equal(F.lower.risers,40);assert.equal(F.lower.escalator,'374');
 assert.equal(F.lower.direction,'up');assert.equal(F.upperIsSeparate,true);assert.equal(F.joinsGame,false);
 assert.equal(F.exactLandingsSurveyed,false);
 assert.equal(cityHallStairSurface(F.run),F.toY);
 for(let i=0;i<40;i++)assert(Math.abs(cityHallStairSurface((i+.5)*F.stairTread)+(i+1)*F.stairRise)<1e-10);
});
test('consecutive physical treads cover the belt from comb to comb at any animation phase',()=>{
 let n=0;
 for(let t=0;t<3;t+=.031){
  let end=F.beltHead,prev=1;
  for(let i=0;i<cityHallStepCount;i++){
   const s=cityHallEscalatorStep((i-.5)*F.beltPitch-cityHallBeltPhase(t));
   if(!s)continue;n++;
   assert(Math.abs(s.z0-end)<1e-10);
   assert(s.top<=prev+1e-10&&s.z1>s.z0);end=s.z1;prev=s.top;
  }
  assert(Math.abs(end-F.beltToe)<1e-10);
 }
 assert(n>3000);
});
test('the 374 rider continues onto the top landing at the same pace, never a scene switch',()=>{
 const m=motion(),dt=1/30,v={x:0,z:0};
 let q={x:m.beltCenter,z:F.beltToe-.095,y:F.toY},d=0,max=0;
 for(let i=0;i<Math.ceil(length/.5*30)+10;i++){
  const p=q;q=m.move(q,v,dt);max=Math.max(max,Math.hypot(p.z-q.z,p.y-q.y));d+=Math.hypot(p.z-q.z,p.y-q.y);
 }
 assert(q.z<=F.beltHead&&q.z>F.beltHead-.02);
 assert.equal(Math.abs(q.y),0);
 assert(d>14&&max<.017);
 for(let i=0;i<=180;i++){
  const z=F.beltHead+(F.beltToe-F.beltHead)*i/180;
  assert(Math.abs(zAt(arc(z))-z)<1e-10);assert(h(z)<=0&&h(z)>=F.toY);
 }
});
test('fixed stairs are walkable both ways; an opaque divider and modeled barriers are solid',()=>{
 for(const running of [true,false]){
  const m=motion({running}),x=-1.2;
  for(const sign of [-1,1]){
   let p={x,z:sign===1?-1:F.run+1};
   for(let i=0;i<421;i++)p=m.move(p,{x:0,z:sign*1.2},1/30);
   assert(sign===1?p.z>F.run:p.z<0);
  }
  assert(!m.passable(-.27,5));
  for(const z of m.closureZ)assert.equal(m.passable(m.beltCenter,z),running);
 }
});
