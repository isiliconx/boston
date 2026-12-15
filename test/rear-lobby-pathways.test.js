import {test} from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import {transferOptions} from '../src/interchanges.js';
import {stationVisits} from '../src/station-visits.js';

const eligible=network.paths.filter(p=>p.primary&&p.route.startsWith('Green')&&p.stops.some(s=>s.parentId==='place-coecl'));
test('Copley has no paid transfer between directions, but both sites still have an exit and branch changes',()=>{
 const gates=new Map();
 assert.equal(eligible.length,8);
 for(const p of eligible){
  const stop=p.stops.find(s=>s.parentId==='place-coecl');
  const visit=stationVisits(p,stop);
  assert.equal(visit.length,1,p.id);
  assert.equal(visit[0].threshold.mode,'fare-gate');
  gates.set(stop.id,visit[0].threshold.gateId);
  for(const sourceSide of [-1,1]){
   const found=transferOptions(network,p,stop,{sourceSide,islandReady:true,includeVariants:false});
   assert.equal(new Set(found.map(o=>o.route)).size,3);
   assert.ok(found.every(o=>o.stop.id===stop.id&&o.direction===p.direction&&o.access==='same-platform'),p.id+'/'+sourceSide);
  }
 }
 assert.deepEqual([...gates].sort(),[['70154','coecl-026'],['70155','coecl-028']]);
});
test('Kendall and Central lead to different paid-side gate sets per platform; the archived approach is level',()=>{
 for(const [place,n] of [['place-knncl',2],['place-cntsq',3]]){
  const byDeck=new Map();
  for(const p of network.paths.filter(p=>p.primary&&p.route==='Red')){
   const stop=p.stops.find(s=>s.parentId===place);
   if(!stop||byDeck.has(stop.id))continue;
   const options=stationVisits(p,stop);
   assert.equal(options.length,n);
   assert(options.every(o=>o.threshold.mode==='fare-gate'&&o.fromLevelIndex===o.levelIndex&&
     o.steps.every(step=>step.mode===1&&!step.ramp&&!step.stairCount)));
   byDeck.set(stop.id,options.map(o=>o.threshold.gateId));
  }
  assert.equal(byDeck.size,2);
  assert.equal(new Set([...byDeck.values()].flat()).size,n*2);
 }
});
