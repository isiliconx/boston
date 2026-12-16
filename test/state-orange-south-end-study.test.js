import test from 'node:test';
import assert from 'node:assert/strict';
import {FLEET} from '../src/trainSpec.js';
import {statePathways} from '../src/state-pathways.js';
import {STATE_OAK_SOUTH_STAIR as Q,stateOakSection,makeStateOakSouthEndStudy} from '../src/state-orange-south-end-study.js';
test('the photographed southern Oak Grove stair is the Orange transfer candidate, not the Old State House branch',()=>{
 const f=statePathways(),e=id=>[...f.adjacency.values()].flat().find(x=>x.id===id);
 assert.equal(Q.platform,'70023');
 assert(e(Q.up).to.includes('olpassagestairs-sbplatform'));
 assert(e(Q.down).to.includes('olpassagestairs-nbplatform'));
 assert(e(Q.oldHousePeer).to.includes('ogoldstatehouse'));
 assert.equal(Q.risers,20);assert.equal(Q.oldHouseRisers,24);
 const n=stateOakSection();assert(!n.railRegistered&&!n.oldHouse&&!n.physical);
 assert(Math.abs(n.illustrativeUpper[1]-n.lowerStair[1]-20*.173)<.0001);
});
test('Orange study stairs, brick and platform edge are actual geometry outside the coach clearance',()=>{
 const s=stateOakSection(),p=FLEET.orange,clear=Math.abs(s.edge)-p.width/2;
 assert(clear>.084&&clear<.125);assert(Math.abs(s.height-p.threshold)<.03);assert(s.headroom-p.H>.39);
 const fixture=makeStateOakSouthEndStudy({quality:'low',trainLights:false});
 try{assert(fixture.layoutOnly);assert(fixture.root.isGroup);
  assert(fixture.root.children.filter(o=>o.isInstancedMesh).length>=16);
  assert(fixture.root.children.some(o=>o.count>100));
 }finally{fixture.dispose();}
});
