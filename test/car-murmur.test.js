import test from 'node:test';
import assert from 'node:assert/strict';
import {createMurmurPlan,MURMUR_GRAINS,murmurField} from '../src/car-murmur.js';

function random(seed=42069){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
}
const envelope={level:.8,pan:.5};
test('seat and passage proximity drives only the occupied listener scene',()=>{
 for(const view of ['cab','platform','exterior','trackside','map']){
  assert.equal(murmurField({view,trainId:'test',murmur:envelope}).level,0);
 }
 assert.equal(murmurField({view:'passenger'}).level,0);
 assert.equal(murmurField({view:'passenger',murmur:{level:0,pan:1}}).level,0);
 const car=murmurField({view:'passenger',murmur:envelope});
 const train=murmurField({view:'passenger',murmur:envelope,speed:14});
 const hall=murmurField({view:'platform',trainId:'passage',murmur:envelope});
 assert.ok(car.level>train.level&&train.level>hall.level&&hall.level>0);
 assert.ok(hall.passing&&!car.passing);
 assert.ok(car.pan>0&&Math.abs(car.pan)<.5);
 assert.ok(murmurField({view:'passenger',murmur:{level:Infinity,pan:NaN}}).level<=1.08);
});

test('murmur fragments are intermittent, subword and deterministic',()=>{
 function render(seed){
  const take=createMurmurPlan(random(seed));
  const car=murmurField({view:'passenger',murmur:envelope});
  const grains=[];
  for(let frame=0;frame<4800;frame++)grains.push(...take.take(frame/24,car,'car',false));
  return grains;
 }
 const grains=render(209);
 assert.deepEqual(grains,render(209));
 assert.notDeepEqual(grains,render(212));
 const windows=new Map(MURMUR_GRAINS);
 let duration=0;
 for(let i=0;i<grains.length;i++){
  const x=grains[i],prev=grains[i-1];
  assert.ok(Math.abs(x.length*x.rate-windows.get(x.offset))<.00001);
  assert.ok(x.length<.33&&x.pan>0&&x.pan<.45);
  if(prev){assert.notEqual(x.offset,prev.offset);assert.ok(x.when>prev.when+prev.length);}
  duration+=x.length;
 }
 assert.ok(grains.length>80&&grains.length<220);
 assert.ok(duration/200>.1&&duration/200<.32);
});

test('muting, PA and moving through a doorway do not cause backlog chatter',()=>{
 const p=createMurmurPlan(()=>.45);
 const field=murmurField({view:'passenger',murmur:envelope});
 p.take(0,field,'car-a',false);
 for(let f=24;f<240;f++)assert.deepEqual(p.take(f/24,field,'car-a',true),[]);
 assert.deepEqual(p.take(10,field,'car-a',false),[]);
 assert.deepEqual(p.take(10.51,field,'car-b',false),[]);
 assert.ok(p.take(11.6,field,'car-b',false).length>0);
});
