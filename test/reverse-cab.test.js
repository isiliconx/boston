import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Vector3} from 'three';
import {createTrain} from '../src/train.js';
import {animateTrain} from '../src/consists.js';
import {setWorkingEnd,startsEmpty,consistAim,reversingBlocked} from '../src/reverse-cab.js';

const path={route:'Green-D',length:1200,sections:[{start:0,end:1200,type:'surface'}],stops:[]};
const outbound={travelDirection:1,emptyStock:false,path};
const backward={travelDirection:-1,emptyStock:true,path};
const args={route:'Green-D',label:'3650-3829',headsign:'Riverside',variant:{fleet:'type7',cars:2}};
const meshes=root=>{
 const found=[];
 root.traverse(object=>{if(object.isMesh)found.push(object)});
 return found;
};
const ends=t=>[t.cars[0].sections[0],t.cars.at(-1).sections[1]];
const openDoorLeaves=t=>t.cars.flatMap(c=>c.sections.flatMap(s=>s.children.filter(g=>g.name.startsWith('door:')&&Math.abs(g.position.z)>.001)));

test('Green reversal switches actual end lamps and restores them without mutating a linked consist',()=>{
 const train=createTrain(args),peer=createTrain(args);
 const originalOperator={update(){},dispose(){}};
 train.operator=originalOperator;
 try{
  const [lead,tail]=ends(train),[otherLead,otherTail]=ends(peer);
  const front=train.cars[0].materials,back=train.cars.at(-1).materials;
  const a=meshes(lead).find(o=>o.material===front.headlight);
  const b=meshes(lead).find(o=>o.material===front.exteriorRedLens);
  const c=meshes(tail).find(o=>o.material===back.exteriorLens);
  const d=meshes(tail).find(o=>o.material===back.taillight);
  assert(a&&b&&c&&d,'the normal inward-facing and outward-facing optical meshes exist');
  const mirrored=[
   meshes(otherLead).find(o=>o.material===front.headlight),
   meshes(otherLead).find(o=>o.material===front.exteriorRedLens),
   meshes(otherTail).find(o=>o.material===back.exteriorLens),
   meshes(otherTail).find(o=>o.material===back.taillight)
  ];
  const own=[a,b,c,d],normal=own.map(o=>o.material),geometry=own.map(o=>o.geometry);
  for(let i=0;i<own.length;i++){
   assert.notEqual(own[i],mirrored[i]);
   assert.equal(own[i].geometry,mirrored[i].geometry,'shared real geometry');
   assert.equal(own[i].material,mirrored[i].material,'shared material before the swap');
  }
  const all=train.cars.flatMap(c=>meshes(c.group)),rest=all.filter(o=>!own.includes(o));
  const unaffected=rest.map(o=>o.material),intensities=normal.map(m=>m.emissiveIntensity);
  setWorkingEnd(train,backward,'low');
  assert.deepEqual(own.map(o=>o.material),[front.exteriorLens,front.taillight,back.headlight,back.exteriorRedLens]);
  assert.deepEqual(own.map(o=>o.geometry),geometry);
  assert.deepEqual(rest.map(o=>o.material),unaffected,'no interior or coupled-end bleed');
  assert.deepEqual(mirrored.map(o=>o.material),normal,'the peer stays forward');
  assert.deepEqual(normal.map(m=>m.emissiveIntensity),intensities,'no globally shared lamp intensity is touched');
  const temporaryOperator=train.operator,restore=train.restoreReverseCab;
  assert.notEqual(temporaryOperator,originalOperator);
  setWorkingEnd(train,backward,'low');
  assert.equal(train.restoreReverseCab,restore,'repeated frames do not reswap or allocate again');
  assert.equal(train.operator,temporaryOperator);
  setWorkingEnd(train,outbound,'low');
  assert.deepEqual(own.map(o=>o.material),normal);
  assert.equal(train.operator,originalOperator);
  assert.equal(train.restoreReverseCab,undefined);
 }finally{train.dispose();peer.dispose()}
});

test('the temporary empty-stock headsign atlas is restored and disposed on cab handover',()=>{
 const train=createTrain(args),peer=createTrain(args);
 const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 const writes=[];
 const fakeCanvas=()=>{
  const text=[];
  const ctx=new Proxy({
   fillText(value){text.push(value);writes.push(value)},
   measureText(value){return {width:String(value).length*12}},
   createLinearGradient(){return {addColorStop(){}}}
  },{get:(target,k)=>target[k]??(()=>{})});
  return {width:0,height:0,text,getContext:()=>ctx};
 };
 try{
  const original= train.cars.flatMap(c=>meshes(c.group)).filter(m=>m.material.name==='vehicle lettering');
  const originals=original.map(o=>o.material);
  const brother=peer.cars.flatMap(c=>meshes(c.group)).filter(m=>m.material.name==='vehicle lettering');
  const brotherMaterials=brother.map(o=>o.material);
  assert(original.length>=4);
  Object.defineProperty(globalThis,'document',{configurable:true,value:{
   createElement(name){assert.equal(name,'canvas');return fakeCanvas()}
  }});
  setWorkingEnd(train,backward,'low');
  const changed=[...new Set(original.map(o=>o.material))];
  assert.equal(changed.length,train.cars.length);
  assert(writes.includes('NOT IN SERVICE'));
  assert(changed.every(m=>m.map.isCanvasTexture&&m.map.image.text.includes('NOT IN SERVICE')));
  assert(changed.every(m=>!m.map.image.text.includes('RIVERSIDE')));
  assert.deepEqual(brother.map(o=>o.material),brotherMaterials);
  const released=[];
  for(const m of changed){
   m.addEventListener('dispose',()=>released.push(m));
   m.map.addEventListener('dispose',()=>released.push(m.map));
  }
  setWorkingEnd(train,outbound,'low');
  assert.deepEqual(original.map(o=>o.material),originals);
  assert.equal(released.length,changed.length*2);
  assert.equal(new Set(released).size,released.length);
 }finally{
  if(oldDocument)Object.defineProperty(globalThis,'document',oldDocument);
  else delete globalThis.document;
  train.dispose();peer.dispose();
 }
});

test('reversing the cue never changes rails, body orientation or which platform side opens',()=>{
 const train=createTrain(args);
 const frame={path,point:(d,off=0,h=0)=>new Vector3(off,h,-d),yaw:()=>0,spacing:()=>7};
 const d=180;
 const pose=(info,door)=>animateTrain(train,frame,1,d,{...info,door,side:-1,night:0,time:0,speed:0,view:'platform'});
 const transforms=()=>train.cars.map(c=>[...c.group.position.toArray(),...c.group.quaternion.toArray()]);
 try{
  pose(outbound,.40);
  const original=transforms(),leaves=openDoorLeaves(train);
  assert(leaves.length>0&&leaves.every(o=>o.position.x>0));
  const aperture=leaves.map(o=>o.position.toArray());
  pose(outbound,0);
  setWorkingEnd(train,backward,'low');
  pose(backward,0);
  assert.equal(openDoorLeaves(train).length,0);
  assert.deepEqual(transforms(),original);
  const tailAim=consistAim({...backward,d},train);
  assert.equal(tailAim.lead,d-train.total/2);
  assert.equal(tailAim.front,tailAim.lead-27);
  setWorkingEnd(train,outbound,'low');
  pose(outbound,.40);
  assert.deepEqual(openDoorLeaves(train),leaves);
  assert.deepEqual(openDoorLeaves(train).map(o=>o.position.toArray()),aperture);
  assert.deepEqual(transforms(),original);
  const forwardAim=consistAim({...outbound,d},train);
  assert.equal(forwardAim.lead,d+train.total/2);
  assert.equal(forwardAim.front,forwardAim.lead+27);
 }finally{train.dispose()}
});

test('empty-start cues and full-consist crossing reservations are separate from boardability',()=>{
 assert(startsEmpty(backward));
 for(const phase of ['waiting','approach'])assert(startsEmpty({mode:'schedule',stopIndex:0,shuntLead:81,phase}));
 for(const info of [outbound,{mode:'live',phase:'approach',stopIndex:0,shuntLead:81},
   {mode:'schedule',phase:'approach',stopIndex:2,shuntLead:81},{mode:'schedule',phase:'boarding',stopIndex:0,shuntLead:81}])
  assert(!startsEmpty(info));
 const berth=31,end=berth+249;
 const wait={berth,reversalBlockEnd:end};
 const actual=d=>({d,train:{total:46}});
 const blocked=(value,w=wait)=>reversingBlocked(w,{opposing:{active:new Map([['visible',value]])}});
 assert(!blocked(actual(berth+71.99)));
 assert(blocked(actual(berth+72)));
 assert(blocked(actual(end)));
 assert(!blocked(actual(end+.01)));
 assert(blocked(actual(NaN)));
 assert(!blocked({...actual(berth+120),projectionOnly:true}));
 assert(!blocked({d:berth+120}));
 assert(!blocked(actual(berth+120),{berth}));
});

test('CAF Type 9 reverse lights only its purpose-built headlamps',()=>{
 const train=createTrain({route:'Green-D',label:'3914-3915',variant:{fleet:'type9',cars:2}});
 try{
  const [a,b]=ends(train),front=train.cars[0].materials,back=train.cars.at(-1).materials;
  const count=(root,m)=>meshes(root).filter(o=>o.material===m).reduce((n,o)=>n+o.geometry.getAttribute('position').count,0);
  const forward=count(a,front.headlight);
  const aux=meshes(b).find(o=>o.material===back.exteriorAuxLens);
  assert(forward>0&&aux);
  const auxGeometry=aux.geometry,intensity=aux.material.emissiveIntensity;
  assert.equal(aux.material.emissive.getHex(),0,'neutral optics are not emitting');
  setWorkingEnd(train,backward,'low');
  assert.equal(count(b,back.headlight),forward,'the always-neutral auxiliary lenses must not illuminate as headlamps');
  assert.equal(aux.material,back.exteriorAuxLens);
  assert.equal(aux.geometry,auxGeometry);
  assert.equal(aux.material.emissiveIntensity,intensity);
  setWorkingEnd(train,outbound,'low');
  assert.equal(count(a,front.headlight),forward);
  assert.equal(count(b,back.headlight),0);
  assert.equal(aux.material,back.exteriorAuxLens);
 }finally{train.dispose()}
});
