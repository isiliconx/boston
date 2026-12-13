import test from 'node:test';
import assert from 'node:assert/strict';
import {paContinuation} from '../src/audio.js';

const before={kind:'boarding',route:'Green-B',station:'Park Street',headsign:'Boston College',until:4.94};
const next={kind:'depart',route:'Green-B',station:'Boylston',headsign:'Boston College',side:1};
test('a short dwell allows the last destination syllable to finish',()=>{
 assert.equal(paContinuation(before,next,109/24),before.until);
 assert.equal(paContinuation({...before,kind:'arrive'},next,4.93),before.until);
 assert.equal(paContinuation(before,next,5),0);
});
test('do not delay a different line, branch, platform call, or late announcement',()=>{
 assert.equal(paContinuation(before,{...next,route:'Green-C'},4.4),0);
 assert.equal(paContinuation(before,{...next,headsign:'Government Center'},4.4),0);
 assert.equal(paContinuation(before,{...next,kind:'platformArrive'},4.4),0);
 assert.equal(paContinuation({...before,kind:'platformApproach'},next,4.4),0);
 assert.equal(paContinuation(before,next,1.23),0);
 assert.equal(paContinuation(null,next,4.93),0);
});
