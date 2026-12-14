import test from 'node:test';
import assert from 'node:assert/strict';
import {soundBearing,streetField} from '../src/landmark-audio.js';
import {makeStreetTexture,lengths} from '../src/landmark-audio-textures.js';
import {walkingSurface} from '../src/audio-spatial.js';

test('sources stay in world space as eye rotates, rather than following the viewer',()=>{
 const p=[1,2],a=[9,2];
 assert.ok(soundBearing(p,0,a).pan>.95);
 assert.ok(soundBearing(p,Math.PI,a).pan<-.95);
 assert.ok(Math.abs(soundBearing(p,Math.PI*.5,a).pan)<1e-8);
 assert.ok(soundBearing(p,Math.PI*.5,a).behind>.95);
 const bird=soundBearing([0,0],0,[12,-1],9);
 assert.ok(bird.pan<.82&&bird.distance>15);
});
test('outdoor gain is based on aperture, not just presence of the outdoor hint',()=>{
 assert.equal(streetField({id:'wharf',outside:.24}).use,.24);
 assert.equal(streetField({id:'unknown',outside:1}).use,0);
 assert.equal(streetField({id:'common',outside:1.8,gate:1.2,night:-3},'rain').use,1);
 assert.equal(streetField({id:'state',outside:.8,gate:-1},'rain').gate,0);
 assert.deepEqual(streetField({id:'state',point:[3,NaN],pedestrians:[{id:3,point:[0,NaN]}]}).people,[]);
});
test('the foley samples are deterministic, well-bounded, varied and click-free',()=>{
 for(const [kind,len] of Object.entries(lengths)){
  const sr=22050,a=makeStreetTexture(kind,1,sr),b=makeStreetTexture(kind,2,sr);
  assert.equal(a.length,Math.round(len*sr),kind);
  assert.ok(a.every(v=>Number.isFinite(v)&&Math.abs(v)<1),kind);
  assert.equal(Math.abs(a[0]),0,kind);assert.ok(Math.abs(a.at(-1))<.0004,kind);
  assert.notDeepEqual(a.subarray(40,1500),b.subarray(40,1500),kind);
  assert.equal(a.reduce((s,v)=>Math.max(Math.abs(v),s),0)>0.04,true,kind);
  assert.deepEqual(a,makeStreetTexture(kind,1,sr),kind);
 }
});
test('outdoor shoe contact is surface-sensitive while normal station stairs are unchanged',()=>{
 for(const s of ['brick','wood','gravel','stair'])assert.equal(walkingSurface({surface:s}).key,s);
 assert.ok(walkingSurface({surface:'wood'}).brightness<walkingSurface({surface:'brick'}).brightness);
});
