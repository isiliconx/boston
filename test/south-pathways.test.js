import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SOUTH_FEED,southTerminalEvidence,southNode,southPath,southRoute} from '../src/south-pathways.js';

test('South Station keeps all current official directed pathways and published level semantics',()=>{
 const q=southTerminalEvidence();
 assert.equal(SOUTH_FEED.checksum,'13f81879d5af1de36e1ed01c0cd7563df1764c1929b8147fdfc4f9959a1c4f8c');
 assert.equal(SOUTH_FEED.counts.nodes,167);assert.equal(SOUTH_FEED.counts.edges,1186);
 assert.equal(q.door.level,'level_in_street');
 assert.equal(q.stairs.from.level,'level_ground');
 assert.equal(q.stairs.to.level,'level_-1_rlsl_lobby');
 assert.equal(southNode('70079').level,'level_-3_red_platform');
 assert.equal(southNode('74611').level,'level_-2_silver_platform');
 assert(Object.values(q.levels).every(p=>p[2]===null),'official elevations are blank');
});
test('South terminal branch uses its single 26-riser middle stair, directional escalators, and separate elevator 6476',()=>{
 const q=southTerminalEvidence();
 assert.deepEqual([q.stairs.risers,q.reverse.risers],[-26,26]);
 assert.equal(q.up.from.level,'level_-1_rlsl_lobby');assert.equal(q.up.to.level,'level_ground');
 assert.equal(q.down.from.level,'level_ground');assert.equal(q.down.to.level,'level_-1_rlsl_lobby');
 assert(q.up.to.at[0]<q.stairs.from.at[0]&&q.down.from.at[0]>q.stairs.from.at[0]);
 assert(q.up.from.at[0]<q.stairs.to.at[0]&&q.down.to.at[0]>q.stairs.to.at[0]);
 assert(q.lift.from.at[0]-q.stairs.from.at[0]>24);
 assert.equal(q.lift.facility,'6476');assert.equal(q.liftDown.facility,'6476');
 assert.equal(q.streetWalk.metres,33.528);
});
test('one actual common entrance reader is crossed on the traced itinerary, with no implied built platform join',()=>{
 const q=southTerminalEvidence(),r=q.terminalRoute;
 assert.deepEqual(r.map(x=>x.id),['sstat-645','sstat-018','sstat-066','sstat-023','sstat-289','sstat-427','sstat-397']);
 assert.equal(r[0].from,'door-sstat-main');assert.equal(r.at(-1).to,'70079');
 assert.equal(r.filter(p=>p.mode===6).length,1);assert(!r.some(p=>p.mode===7));
 assert.equal(southPath('sstat-024').mode,7);assert.equal(r[5].facility,'918');
 assert.equal(q.scope.railEnvelopeKnownToElevator,false);
});
test('both Red directions can reach Silver departures without a fare gate, including step-free access',()=>{
 for(const from of ['70079','70080']){
  const q=southRoute(from,'74611',{paidOnly:true,stepFree:true});
  assert(q&&q.length);assert(q.some(e=>e.mode===5));
  assert(q.every(e=>![2,4,6,7].includes(e.mode)));
  assert.equal(q.find(e=>e.mode===5).facility,from==='70079'?'918':'919');
 }
});
test('two rotary gate routes leave Red and are not public entry nor a paid path to Silver',()=>{
 const q=southTerminalEvidence();
 for(const [side,id,steps,esc]of [['alewife','385','025','027'],['ashbrain','386','028','030']]){
  const p=southPath('sstat-'+id);
  assert.deepEqual([p.from,p.to,p.mode,p.both],['node-sstat-'+side+'-farepaid','node-sstat-'+side+'-fareunpaid',7,false]);
  assert.equal(southPath('sstat-'+steps).risers,56);assert.equal(southPath('sstat-'+esc).mode,4);
  assert.equal(southRoute(p.to,'74611',{paidOnly:true}),null);
 }
});
test('an impossible chord is evidence against treating GTFS walk distance as an interior survey',()=>{
 const q=southTerminalEvidence(),a=q.unpaidRegistration;
 assert.equal(a.metres,43.5864);assert(a.chord>49.4&&a.chord<49.6);
 assert(a.residual>5.8);assert.equal(a.straightSurveyFit,false);
 assert.equal(q.playableBoundary,'photographed unpaid corridor only');
});
