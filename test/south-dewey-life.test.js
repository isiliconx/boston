import {test} from 'node:test';
import assert from 'node:assert/strict';
import {southAudioField,SOUTH_AUDIO_CUES} from '../src/south-station-spatial-audio.js';
import {SOUTH_OUTMAIN as O} from '../src/south-mezzanine-layout.js';
import {SOUTH_DEWEY_PEDESTRIANS as actors,southDeweyPedestrianAt as riderAt,verifySouthDeweyPedestrians as verify} from '../src/south-dewey-walker-paths.js';

test('Dewey actors remain on the separated physical public routes without jumps or overlap',()=>{
 const p=verify();
 assert.deepEqual(p.errors,[]);
 assert.equal(actors.length,5);
 assert(p.minPair>2.8&&p.closestFixtures>2.45);
 assert(p.spatialSamples>26000&&p.pairSamples>550000);
 assert(p.maxDisplacement<.022&&p.maxTurn<.175);
 assert(actors.every(a=>a.sampledFromLive===false));
 assert.equal(riderAt(9,0),null);
 assert(p.regions[0].includes('reserve')&&p.regions[0].includes('financial')&&p.regions[0].includes('crosswalk'));
 assert.deepEqual(p.regions[2],['dewey']);
 assert.deepEqual(p.regions[4],['terminal']);
});
test('street sound rolls smoothly down the separate glass stair rather than bleeding through a solid station wall',()=>{
 const base=southAudioField({x:0,z:1,zone:'paid-mezz',yaw:0}),surface=southAudioField({x:8,z:41,zone:'dewey-surface',yaw:0});
 assert(surface.cut>base.cut*7&&surface.tileWet===0&&base.tileWet>.21);
 let last=Infinity;
 for(let d=O.head;d<O.foot;d+=.08){
  const [x,z]=O.frame.world(.49,d),q=southAudioField({x,z,zone:'outmain-steps',yaw:0});
  assert(q.open<=last+.00001&&q.open>=0&&q.ambience==='stairs');last=q.open;
 }
 assert(last<.03);
 const exterior=southAudioField({x:0,z:45,zone:'dewey-surface',yaw:0},{traffic:1});
 const below=southAudioField({x:0,z:38,zone:'main-passage',yaw:0},{traffic:1});
 assert(below.trafficPressure<exterior.trafficPressure*.27);
});
test('fare cue remains a single synthetic accepted legacy tap, not a backup alarm or authentic recording',()=>{
 assert.equal(SOUTH_AUDIO_CUES.charlieCardBeepCount,1);
 assert.equal(SOUTH_AUDIO_CUES.fareAccepted.length,1);
 assert.equal(SOUTH_AUDIO_CUES.authenticWaveform,false);
 assert.equal(SOUTH_AUDIO_CUES.contactlessGreenSignal,true);
 assert(SOUTH_AUDIO_CUES.fareAccepted[0].length<.14);
 assert(SOUTH_AUDIO_CUES.fareAccepted[0].gain<.09);
});
