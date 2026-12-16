import test from 'node:test';
import assert from 'node:assert/strict';
import {FLEET} from '../src/trainSpec.js';
import {makeStateBluePlatformStudy,STATE_BLUE_SECTION,stateBluePlatformCrossSection} from '../src/state-blue-platform-study.js';

test('two separate State Blue clearance sections fit the existing Siemens coach without overlapping',()=>{
 const [bowdoin,wonderland]=stateBluePlatformCrossSection(),c=FLEET.blue;
 assert.equal(bowdoin.stop,'70041');assert.equal(wonderland.stop,'70042');
 assert(bowdoin.wallX<bowdoin.edgeX&&bowdoin.edgeX<bowdoin.trackX);
 assert(wonderland.trackX<wonderland.edgeX&&wonderland.edgeX<wonderland.wallX);
 assert(wonderland.trackX-bowdoin.trackX-c.width>.56);
 for(const p of [bowdoin,wonderland]){
  const gap=Math.abs(p.trackX-p.edgeX)-c.width*.5;
  assert(gap>=.07&&gap<=.13);
  assert(Math.abs(STATE_BLUE_SECTION.platformY-c.threshold)<.026);
  assert(STATE_BLUE_SECTION.platformY+STATE_BLUE_SECTION.headroom-c.H>.25);
 }
});
test('the local rendering study remains art-only and both platforms share one physical scene',()=>{
 const p=makeStateBluePlatformStudy({quality:'low'});
 try{
  assert.equal(p.artOnly,true);assert.equal(p.root.isGroup,true);
  assert(p.root.children.filter(o=>o.isInstancedMesh).length>12);
  assert(p.root.children.some(o=>o.isInstancedMesh&&o.count>3000),'tactile details need batched draw calls');
  const rib=p.root.children.find(o=>o.name==='Transverse Blue platform ribs');
  assert(rib?.geometry.attributes.normal.getY(1)<0,'floor-facing normal avoids a culled ceiling');
  assert(p.root.children.filter(o=>o.name==='Cast decorative plaque').length===20);
  assert(p.root.children.some(o=>o.name==='Cast-in-place State roof haunch'));
 }finally{p.dispose();}
});
