import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parkLightUV} from '../src/park-photon.js';
import data from '../src/park-photon-bake.js';
import {PARK_GREEN as P} from '../src/park-green-layout.js';
test('colored irradiance atlas is original local linear transport with independent strips',()=>{
 const encoded=Buffer.from(data,'base64');
 assert.equal(encoded.subarray(12,16).toString(),'IHDR');
 assert.equal(encoded.readUInt32BE(16),1536);
 assert.equal(encoded.readUInt32BE(20),512);
 assert(encoded.length<1500000);
 const {width,length}=P.hall,height=2.36;
 for(let face=0;face<4;face++){
  const x=face===0||face===3?0:width/2;
  for(const z of [0,length/2,length]){
   const [u,v]=parkLightUV([x,height/2,z],face,width,length,height);
   assert(u>0&&u<1);
   assert.equal(Math.floor(v*4),face);
   assert.equal(v,(128*face+64)/512);
  }
 }
});
