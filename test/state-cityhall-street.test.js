import test from 'node:test';
import assert from 'node:assert/strict';
import {CITY_HALL_STREET as F,cityHallStreetWaypoints as W,cityHallStreetHeight,
 moveCityHallStreet,cityHallUpperStairY,makeCityHallStreetMotion} from '../src/state-cityhall-street.js';
import {makeCityHallFlightMotion} from '../src/state-cityhall-flight.js';
import {makeCityHallFareMotion} from '../src/state-cityhall-fare.js';

test('22 separate upper risers meet the terrain apron; street traversal cannot fall sideways into their hole',()=>{
 assert.equal(F.street,'door-state-cityhall');assert.equal(F.edge,'state-130');assert.equal(F.risers,22);
 assert.equal(F.terrainDatumNAVD88,8.212);assert(Math.abs(cityHallStreetHeight(...W.top)-F.height)<.0001);
 assert.equal(cityHallUpperStairY(F.stair.to),0);assert(!F.sillSurveyed&&!F.landingSurveyed);
 const m=makeCityHallStreetMotion();assert(m.aboveClear(...W.outside,.22));assert(!m.aboveClear(F.stair.x,F.stair.z+1.5,.22));
 assert(!m.aboveClear(5.4,F.stair.z+.5,.22));assert(m.aboveClear(-4,-17,.22));
});
test('an uninterrupted upper stair and side landing lead from brick plaza to three-reader fare hall and back',()=>{
 const nav=makeCityHallFlightMotion(),fare=makeCityHallFareMotion(),t=fare.initial({z:-15}),dt=1/30;
 let p={x:W.outside[0],z:W.outside[1],storey:'street',y:cityHallStreetHeight(...W.outside)};
 const stages=new Set();let max=0;
 function toward([x,z]){
  for(let step=0;step<1000;step++){
   const dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz);
   if(l<.029)return;
   const a=moveCityHallStreet(p,{x:dx/l*1.20,z:dz/l*1.20},dt,nav,fare,t);
   max=Math.max(max,Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z));p=a;stages.add(p.storey);
  }
  assert.fail('walk blocked at '+JSON.stringify(p)+' toward '+JSON.stringify([x,z]));
 }
 for(const dest of [W.toe,W.turning,W.sideHall,W.towardReader,W.sideHall,W.turning,W.toe,W.outside])toward(dest);
 assert.deepEqual([...stages],['street','upper-stair','hall']);
 assert.equal(p.storey,'street');assert(max<.052);
});
