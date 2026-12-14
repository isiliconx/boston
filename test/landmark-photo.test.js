import {test} from 'node:test';
import assert from 'node:assert/strict';
import {streetFov,streetGlass,streetPhotoName} from '../src/landmark-photo.js';

test('24 mm matches the Copley reference angle; rotating the device preserves short-edge framing',()=>{
 assert(Math.abs(streetFov(24,1.5)-53.130102)<.00001);
 for(const mm of streetGlass.slice(1)){
  for(const aspect of [1,1.5,16/9,844/390]){
   const long=streetFov(mm,1/aspect)*Math.PI/360;
   const short=streetFov(mm,aspect)*Math.PI/360;
   assert(Math.abs(Math.atan(Math.tan(long)/aspect)-short)<.00001);
  }
 }
});
test('PNG names use a reached place or the district, not the privately followed vehicle',()=>{
 const q={street:{arrived:0},hall:{streetProfile:{def:{label:'Boston Common'},graph:{stops:[{name:'Shaw & 54th Memorial'}]}}}};
 assert.equal(streetPhotoName(q,{mm:50}),'Shaw-54th-Memorial-50mm');
 q.street.arrived=-1;
 assert.equal(streetPhotoName(q,{}),'Boston-Common');
 assert.equal(streetPhotoName(null,{}),null);
});
