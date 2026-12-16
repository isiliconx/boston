import test from 'node:test';
import assert from 'node:assert/strict';
import {STATE_PLATFORM_IDS,statePathways} from '../src/state-pathways.js';

test('State preserves the two Old State House doors and all six agency fare banks',()=>{
 const {nodes,adjacency,shortest}=statePathways();
 assert.equal(nodes.size,72);
 const street=[...nodes.values()].filter(n=>n.isStreet);
 assert.equal(street.length,7);
 for(const a of STATE_PLATFORM_IDS){
  for(const door of street){
   const route=shortest(a,door.id);
   assert.equal(route.filter(x=>x.mode===7).length,1);
   assert.equal(route.filter(x=>x.mode===6).length,0);
  }
 }
 const north=nodes.get('door-state-state'),south=nodes.get('door-state-devonshire');
 assert.notDeepEqual(north.position,south.position);
 assert(south.position[1]-north.position[1]>10.5);
 const g=[...adjacency.values()].flat();
 assert.equal(g.filter(e=>e.mode===6).length,6);
 assert.equal(g.filter(e=>e.mode===7).length,6);
});

test('State route contracts distinguish the 967 lift from the Oak Grove–Bowdoin walking ramp',()=>{
 const {nodes,adjacency,shortest}=statePathways(),edges=[...adjacency.values()].flat();
 const accessible=new Set(['door-state-congress','door-state-exchange','door-state-meeting']);
 for(const a of STATE_PLATFORM_IDS){
  for(const b of STATE_PLATFORM_IDS)if(a!==b)assert(shortest(a,b,{paidOnly:true,stepFree:true})?.every(x=>![2,4,6,7].includes(x.mode)),a+'>'+b);
  for(const b of nodes.values())if(b.isStreet)assert.equal(!!shortest(a,b.id,{stepFree:true}),accessible.has(b.id));
 }
 const one=edges.find(x=>x.id==='state-243'),two=edges.find(x=>x.id==='state-244');
 assert(Math.abs(one.metres-52.4256)<.001&&Math.abs(one.maxSlope)===.083);
 assert.equal(one.maxSlope,-two.maxSlope);assert.equal(one.facility,null);
 assert(edges.some(x=>x.mode===5&&x.facility==='967'));
});
