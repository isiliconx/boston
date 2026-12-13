import test from 'node:test';
import assert from 'node:assert/strict';
import {gravelPockets,pitch} from '../src/gravel.js';

const collect=(a,b,other)=>{
 const list=[];
 gravelPockets(a,b,other,(...args)=>list.push(args));
 return list.sort((a,b)=>a[0]-b[0]);
};
test('granite stays between adjacent sleepers and beneath the running plane',()=>{
 for(const side of [false,true]){
  const set=collect(8374.23,8542.01,side);
  assert.ok(set.length>3000);
  for(const [d,x,y,rx,ry,rz,turn,tint] of set){
   const gap=Math.abs(d-pitch*Math.round(d/pitch));
   assert.ok(gap-Math.max(rx,rz)>.150);
   assert.ok(Math.abs(x)+Math.max(rx,rz)<1.26);
   assert.ok(y+ry<-.196&&y-ry>-.3);
   assert.ok(Number.isFinite(turn)&&tint>=0&&tint<1);
  }
 }
});
test('a new stream boundary creates neither duplicate nor missing aggregate',()=>{
 const a=collect(317.92,442.11,false);
 assert.deepEqual(a,[...collect(317.92,371.349,false),...collect(371.349,442.11,false)]);
 assert.notDeepEqual(a,collect(317.92,442.11,true));
});
