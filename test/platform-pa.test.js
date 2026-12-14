import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {PlatformPA} from '../src/platform-pa.js';
import {platformPolicy} from '../src/platform-pa-stops.js';
import {announcementCues} from '../src/audio.js';

const platform=JSON.parse(readFileSync('assets/audio/platform.json','utf8'));
const {paths}=JSON.parse(readFileSync('data/network.json','utf8'));
const call=(stop='70068',route='Red',goal='Alewife')=>({
 stop:{id:stop,name:'Harvard'},path:{route},next:{headsign:goal},
 vehicle:{id:'v',tripId:'t'},phase:'waiting',eta:45,stopIndex:4,door:0,mode:'schedule',
});
const open=v=>({...v,phase:'boarding',eta:0,visible:true,canBoard:true,door:1});

test('Harvard: one approach, even if the player walks away and comes back',()=>{
 const pa=new PlatformPA(),x=call();
 assert.equal(pa.next({...x,eta:45.001}),null);
 assert.equal(pa.next(x).kind,'platformApproach');
 assert.equal(pa.next({...x,visible:true,phase:'approach',eta:7}),null);
 assert.equal(pa.next(open(x)),null);
 assert.equal(pa.next(open({...x,vehicle:{id:'v',tripId:'another'}})).kind,'platformArrive');
 assert.equal(pa.next(open(x)),null);
 assert.equal(pa.next(open({...x,vehicle:{id:'different-label',tripId:'t'}})),null);
 assert.equal(pa.next({...x,stop:{id:'70066'}}).kind,'platformApproach');
});

test('Green branches have a shorter approach lead, and no automatic PA on every curb',()=>{
 const pa=new PlatformPA(),g=call('70165','Green-D','Riverside');
 assert.equal(pa.next({...g,eta:30.001}),null);
 assert.equal(pa.next({...g,eta:30}).kind,'platformApproach');
 assert.equal(pa.next({...call('70149','Green-B','Boston College'),eta:14}),null);
 assert.equal(pa.next(open(call('70149','Green-B','Boston College'))),null);
});

test('boarding-only calls at origins and Park westbound wait for the actual window',()=>{
 for(const [id,route,destination] of [['70061','Red','Ashmont'],['70196','Green-B','Boston College'],
   ['70197','Green-C','Cleveland Circle'],['70198','Green-D','Riverside'],['70199','Green-E','Heath Street']]){
  const pa=new PlatformPA(),p={...call(id,route,destination),phase:'approach',eta:15,visible:true};
  assert.equal(pa.next(p),null);
  assert.equal(pa.next({...open(p),canBoard:false,door:.6}),null);
  assert.equal(pa.next({...open(p),canBoard:false,door:1}),null);
  assert.equal(pa.next(open(p)).kind,'platformArrive');
  assert.equal(pa.next(open(p)),null);
 }
});

test('no premature late-report call and no boarding claim from lost, stale or projected arrivals',()=>{
 const pa=new PlatformPA(),v={...call(),mode:'live',vehicle:{id:'t1',updated:150,stopId:'70068',status:'STOPPED_AT'},
   crowdTime:150,phase:'approach',visible:true};
 assert.equal(pa.next(v),null);
 for(const phase of ['untracked','departing'])assert.equal(pa.next({...v,phase}),null);
 assert.equal(pa.next({...v,eta:0}),null);
 assert.equal(pa.next({...open(v),crowdTime:195}),null);
 assert.equal(pa.next(open(v)).kind,'platformArrive');
 assert.equal(pa.next({...v,vehicle:{id:'t1',updated:155,status:'IN_TRANSIT_TO'}}),null);
 const a={...v,vehicle:{id:'t2',updated:150,status:'IN_TRANSIT_TO'}};
 assert.equal(pa.next({...a,behindTrain:true}),null);
 assert.equal(pa.next({...a,door:.3}),null);
 assert.equal(pa.next(a).kind,'platformApproach');
});

test('both JFK/UMass northbound tracks get their own spoken platform name',()=>{
 const pa=new PlatformPA();
 for(const [id,track] of [['70086','Ashmont'],['70096','Braintree']]){
  const event=pa.next(call(id));
  assert.equal(event.platformTrack,track);
  const {keys}=announcementCues(event);
  assert.equal(keys[0],'platformApproach:Red:Alewife:'+track);
  assert.ok(platform.cues[keys[0]]);
 }
});

test('all directed departures: PA modes are explicit and every emitted key resolves',()=>{
 const covered=new Map(),uncovered=new Set();
 for(const p of paths)for(const [index,s] of p.stops.slice(0,-1).entries()){
  const entry={...call(s.id,p.route,p.headsign),stopIndex:index,eta:20};
  const pa=new PlatformPA(),approach=pa.next(entry),boarding=pa.next(open(entry));
  const rule=platformPolicy(s.id);
  if(!rule){
   assert.equal(approach,null);assert.equal(boarding,null);
   uncovered.add(s.id);continue;
  }
  covered.set(s.id,rule);
  const message=approach??boarding;
  assert.ok(message);assert.ok(!approach||!boarding);
  assert.equal(!!approach,rule==='approach'&&index>0);
  const {keys}=announcementCues(message);
  assert.ok(platform.cues[keys[0]],p.id+'/'+s.id+': '+keys[0]);
 }
 assert.equal([...covered.values()].filter(m=>m==='approach').length,162);
 assert.equal([...covered.values()].filter(m=>m==='board').length,20);
 assert.equal(uncovered.size,72);
});
