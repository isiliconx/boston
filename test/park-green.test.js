import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PARK_GREEN as P,PARK_GREEN_RAIL as R,PARK_GREEN_WALK as W,parkGreenIntersections,parkGreenLength,parkGreenGeo,parkGreenMetres} from '../src/park-green-layout.js';
import {makeParkGreenMotion,parkGreenWalkHeight,parkGreenCanStand} from '../src/park-green-motion.js';
test('Park Street uses the distinct paid Green passage, not Red and not a fare gate',()=>{
 assert.deepEqual(P.gtfsForward.map(q=>q.id),['105','503','494','506','375','395','413','429'].map(n=>'pktrm-'+n));
 assert.deepEqual([P.east.descend.risers,P.west.ascend.risers,P.hall.walkwayMeters],[-18,19,30.1752]);
 assert.deepEqual(parkGreenIntersections().map(q=>q.id),[2,3,4]);
 assert.deepEqual([P.east.count,P.west.count],[18,19]);
 assert(Math.abs(P.hall.geometricRoute-30.1752)<.11);
 assert.equal(P.trackJoined,false);
 assert.deepEqual(R.branches[1],['C','E']);assert.deepEqual(R.branches[2],['B','D']);assert.deepEqual(R.branches[3],[]);
 for(const s of [-31,-17,-5,0,4,18,25]){
  for(let i=2;i<=4;i++)assert(R.x(i,s)-R.x(i-1,s)>3.1);
  for(const x of [-10,0,11]){const [u,v]=parkGreenMetres(...parkGreenGeo(x,s));assert(Math.hypot(u-x,v-s)<1e-7);}
  assert(!parkGreenCanStand('west',R.x(1,s),s));assert(!parkGreenCanStand('west',R.x(2,s),s));assert(!parkGreenCanStand('east',R.x(4,s),s));
 }
});
for(const reverse of [false,true])test('Both stair landings have continuous flooring '+(reverse?'west to east':'east to west'),()=>{
 const m=makeParkGreenMotion();let p=m.initial(reverse),max=0;
 const out=[p.zone],e=['eastSill','eastUpper','eastStairsMid','eastToe','eastTurn'],w=['westSill','westUpper','westStairsMid','westToe','westTurn'];
 for(const k of [...(reverse?w:e),'lowerMid',...(reverse?e:w).slice().reverse(),reverse?'eastStart':'westAisle']){
  const q=W[k];let d;
  for(let i=0;i<1200&&(d=parkGreenLength([p.x,p.s],q))>.04;i++){
   const n=m.update(p,{x:1.21*(q[0]-p.x)/d,s:1.21*(q[1]-p.s)/d},1/30);
   max=Math.max(max,Math.hypot(n.x-p.x,n.s-p.s,parkGreenWalkHeight(n)-parkGreenWalkHeight(p)));p=n;
   if(out.at(-1)!==p.zone)out.push(p.zone);
  }
  assert(d<.04,k);
 }
 assert.deepEqual(out,reverse?['west-deck','west-stairs','lower','east-stairs','east-deck']:['east-deck','east-stairs','lower','west-stairs','west-deck']);
 assert(max<.064);
});
