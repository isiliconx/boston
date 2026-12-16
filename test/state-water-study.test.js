import test from 'node:test';
import assert from 'node:assert/strict';
import {WATER_ENTRY as W,waterStudyCollision,waterStudySchedule} from '../src/state-water-study.js';

test('Water/Devonshire is the separate 21-riser Forest Hills headhouse, not the Old State House south door',()=>{
 assert.equal(W.id,'door-state-water');
 assert.equal(W.risers,21);
 assert.equal(W.branch,'Forest Hills');
 assert.equal(W.fare.enter,'state-046');
 assert.equal(W.fare.exit,'state-047');
 assert.equal(W.fare.stairsToUnpaid,10.3632);
 assert.deepEqual(W.entranceEdges,['state-077','state-078']);
 assert(W.position[1]>145&&W.position[1]<149);
});
test('an observed barred state is a physical closure, never an inferred recurring operating time',()=>{
 const day=waterStudyCollision(),night=waterStudyCollision('dated-night-reference-closed');
 assert.equal(day.closed,false);assert.equal(night.closed,true);
 assert.equal(waterStudySchedule().current,'unknown');
 assert.equal(W.openingSchedule,null);
 assert(day.passable(0,0));assert(!night.passable(0,0));
 assert.equal(night.passageConfirmedToTrain,false);
 assert(!day.passable(1.42,2));
 assert(Math.abs(day.height(0,6.8)+21*.172)<1e-10);
 assert.throws(()=>waterStudyCollision('today'));
});
