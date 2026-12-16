import test from 'node:test';
import assert from 'node:assert/strict';
import {STATE_CITY_HALL_FACILITIES as city,cityHallObservation} from '../src/state-cityhall-vestibule.js';
test('Washington Mall has 22 upper risers, a distinct 40-riser Oak Grove route and the up escalator',()=>{
 assert.equal(city.street,'door-state-cityhall');
 assert.equal(city.direction,'Oak Grove');
 assert.equal(city.upperRisers,22);
 assert.equal(city.paidRisers,40);
 assert.equal(city.escalator,'374');
 assert.equal(city.parallelStairEscalatorHeadObserved,'2015-08');
 assert.equal(city.separateStreetAndPlatformFlights,true);
 assert.equal(city.exactLandingsSurveyed,false);
 assert.equal(city.confirmedBuiltElevator,null);
 assert.equal(city.openingHours,null);
 assert.deepEqual(city.fare,{enter:'state-131',exit:'state-132'});
});
test('the dated Washington Mall barrier has clearance on both sides but not through the closed gate',()=>{
 const n=cityHallObservation();
 assert(n.replaysDocumentedClosedAppearance);
 assert(n.passable(.12,-.79)&&n.passable(.12,1.79));
 assert(!n.passable(.12,0));
 assert(!n.passable(1.02,2.45));
 assert.equal(n.confirmedTrainRoute,false);
 assert.equal(n.guessesHours,false);
 assert(cityHallObservation({open:true}).passable(0,.012));
});
