import test from 'node:test';
import assert from 'node:assert/strict';
import {auditStateCityHallNorthRegistration} from '../src/state-cityhall-registration.js';
test('North Oak Grove curb and GTFS stair/374 roles do not authorize a naive street-anchored docking join',()=>{
 const a=auditStateCityHallNorthRegistration();
 assert.equal(a.nativePlatform,'70023');
 assert.deepEqual(a.candidates.map(c=>c.sourceEdge),['state-096','state-098']);
 assert.deepEqual(a.candidates.map(c=>c.routeLength),[8.8392,10.668]);
 for(const c of a.candidates){
  assert(c.straightToUnverifiedMarker>c.routeLength*2.5);
  assert(c.widthFit[1]<-1);
  assert(c.mappedEdge<.12);
  assert(!c.measuredLanding);
 }
 assert.equal(a.projectCanAttach,false);
 assert(Math.abs(a.impliedLandingNAVD88+2.11)<1e-9);
});
