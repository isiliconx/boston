import test from 'node:test';
import assert from 'node:assert/strict';
import {STATE_TRANSFER_SECTIONS,stateTransferCrossSection,makeStateTransferStudy} from '../src/state-transfer-study.js';

test('State painted connector section and step-free ramp remain separately measured walks',()=>{
 const {rainbow,ramp}=STATE_TRANSFER_SECTIONS;
 assert.equal(rainbow.length,230*.3048);
 assert.equal(ramp.length,172*.3048);
 for(const [kind,s] of Object.entries(STATE_TRANSFER_SECTIONS)){
  let length=0,maxGrade=0,prev;
  for(let i=0;i<=1200;i++){
   const p=stateTransferCrossSection(kind,i/1200*s.length);
   if(prev){
    const run=Math.hypot(p.x-prev.x,p.z-prev.z),rise=Math.abs(p.y-prev.y);
    length+=Math.hypot(run,rise);maxGrade=Math.max(maxGrade,rise/run);
   }
   prev=p;
  }
  assert.ok(Math.abs(length-s.length)<.001,kind+' actual centerline length '+length);
  if(kind==='ramp'){assert.ok(maxGrade>.06&&maxGrade<.083);assert.ok(prev.y>2.3&&prev.y<2.4);}
  else{assert.equal(maxGrade,0);assert.ok(prev.x>17);}
 }
 assert.equal(stateTransferCrossSection('ramp',-.01),null);
 assert.equal(stateTransferCrossSection('rainbow',2,2),null);
});
test('paint divisions cross through a single curved shell rather than divide the walk into rooms',()=>{
 const a=stateTransferCrossSection('rainbow',3.55999),b=stateTransferCrossSection('rainbow',3.56001);
 assert.notEqual(a.paint,b.paint);assert.ok(Math.hypot(b.x-a.x,b.z-a.z)<.00003);
 const r=stateTransferCrossSection('rainbow',9,1),l=stateTransferCrossSection('rainbow',9,-1);
 assert.ok(Math.abs(2-Math.hypot(r.x-l.x,r.z-l.z))<.000001);
});
test('procedural transfer studies give each floor runner real metric UV on both axes',()=>{
 for(const kind of Object.keys(STATE_TRANSFER_SECTIONS)){
  const scene=makeStateTransferStudy(kind),ground=scene.root.children[0].geometry.attributes.uv;
  let limits=[100,-100,100,-100];
  for(let i=0;i<ground.count;i++)limits=[Math.min(limits[0],ground.getX(i)),Math.max(limits[1],ground.getX(i)),Math.min(limits[2],ground.getY(i)),Math.max(limits[3],ground.getY(i))];
  assert.ok(Math.abs(limits[1]-limits[0]-scene.section.width)<.00001);
  assert.equal(limits[2],0);
  assert.ok(Math.abs(limits[3]-scene.length)<.00001);
  scene.dispose();
 }
});
