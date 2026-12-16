import test from 'node:test';
import assert from 'node:assert/strict';
import {makeKenmoreCirculation,KENMORE_PLATFORMS,KENMORE_ENTRANCES,KENMORE_PAID,KENMORE_UNPAID} from '../src/kenmore-circulation.js';

const net=makeKenmoreCirculation();
test('mapped Kenmore entrance elevations and fare levels are not a generic four-door lobby',()=>{
 assert(net.nodes.size>=38);
 assert.match(net.source.feed_version,/2026-12-14/);
 const door=id=>net.nodes.get(KENMORE_ENTRANCES[id]);
 assert(door('beacon').position[1]<-39);
 assert(door('commonwealth').position[1]>25);
 assert(Math.abs(door('busElevator').position[1])<2);
 const gate=net.edges.get(KENMORE_PAID).find(e=>e.b===KENMORE_UNPAID);
 assert.equal(gate.gate,'exit');
 assert.equal(net.edges.get(KENMORE_UNPAID).find(e=>e.b===KENMORE_PAID).gate,'enter');
});
test('paired direction islands can reverse indoors without gates or track crossings',()=>{
 for(const [from,to] of [[KENMORE_PLATFORMS.east,KENMORE_PLATFORMS.west],[KENMORE_PLATFORMS.west,KENMORE_PLATFORMS.east]])
  for(const a of from)for(const b of to){
   const direct=net.pathways(a,{unrestricted:false}).get(b+'/true');
   assert.ok(direct,'Missing paid return '+a+' → '+b);
   assert(direct.steps.some(e=>e.mode===2||e.mode===4||e.mode===5));
   const access=net.pathways(a,{accessible:true,unrestricted:false}).get(b+'/true');
   assert.ok(access,'Missing step-free return '+a+' → '+b);
   assert(access.steps.some(e=>e.mode===5));
  }
});
test('every mapped entrance reaches a platform after an entry gate; busway lift alone is not a loophole',()=>{
 const platforms=Object.values(KENMORE_PLATFORMS).flat();
 for(const [name,id] of Object.entries(KENMORE_ENTRANCES)){
  const routes=net.pathways(id,{paid:false}),restricted=net.pathways(id,{paid:false,unrestricted:false});
  for(const p of platforms)assert(!restricted.has(p+'/true'));
  // The foot of the public escalator is reachable only from inside. From
  // its street stop, return via a separate public staircase or an elevator.
  assert(platforms.some(p=>routes.get(p+'/true')?.steps.some(e=>e.gate==='enter')),name);
  if(name==='busEscalator'){
   assert(net.edges.get(id).every(e=>e.mode!==4));
   assert(net.edges.get('node-430-landing').some(e=>e.b===id&&e.mode===4));
   assert(platforms.some(p=>routes.get(p+'/true')?.steps.some(e=>e.a===KENMORE_ENTRANCES.busStair||e.a===KENMORE_ENTRANCES.busElevator)));
  }
 }
});
