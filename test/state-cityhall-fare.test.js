import test from 'node:test';
import assert from 'node:assert/strict';
import {CITY_HALL_FARE_STUDY as F,makeCityHallFareMotion} from '../src/state-cityhall-fare.js';
import {makeCityHallFlightMotion} from '../src/state-cityhall-flight.js';

test('Washington Mall fare bank stays independent from the civic gate and outdoor stair',()=>{
 assert.equal(F.z,-8.5344);assert.equal(F.unpaidApproach,7.62);
 assert.equal(F.enter,'state-131');assert.equal(F.exit,'state-132');
 assert.equal(F.fareBank.length,3);assert(!F.joinsStreet&&!F.joinsPlatform&&!F.representsLivePayment);
});
test('all three readers work; egress is directional; the physical service gate and readers are solid',()=>{
 const fare=makeCityHallFareMotion(),nav=makeCityHallFlightMotion(),step=1/30;
 const one=(p,s,velocity)=>{
  s=fare.tick(p,s,step,velocity);
  p=nav.move(p,{x:0,z:velocity},step,.22,(x,z,r)=>fare.fits(x,z,r,s));
  s=fare.tick(p,s,0,velocity);
  return [p,s];
 };
 for(const lane of fare.lanes){
  const x=lane.range.reduce((a,b)=>a+b)*.5;
  let p={x,z:F.z-1.30},s=fare.initial(p);
  assert.deepEqual(fare.tap(p,s),s);
  for(let i=0;i<65;i++)[p,s]=one(p,s,1.20);
  assert(p.z<F.z&&!s.paid);
  s=fare.tap(p,s);assert(!s.paid&&s.held.id===lane.id);
  for(let i=0;i<45;i++)[p,s]=one(p,s,1.20);
  assert(p.z>F.z+1&&s.paid&&s.receipt===F.enter);
  for(let i=0;i<60;i++)[p,s]=one(p,s,-1.20);
  assert(p.z<F.z-.5&&!s.paid&&s.receipt===F.exit);
 }
 for(const x of [-1.86,...F.fareBank]){
  const p={x,z:F.z-.77},s=fare.initial(p);
  assert.deepEqual(fare.tap(p,s),s);
  assert(!fare.fits(x,F.z-(x===-1.86?.24:.38),.22,s));
 }
 const p={x:.59,z:F.z+.73},s=fare.initial(p);
 assert.equal(fare.tick(p,s,.07,.6).held,null);
 assert.equal(fare.tick(p,s,.07,-.6).held.from,'paid');
});
