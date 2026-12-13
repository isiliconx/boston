import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Vector3} from 'three';
import {preparePeople,peopleModels} from '../src/people-assets.js';
import {createPedestrian} from '../src/people-rig.js';
import {naturalLook,restPose} from '../src/people-stance.js';
import {platformHat} from '../src/rider-headwear.js';
import {scalpShape} from '../src/rider-surface.js';

globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024});
await preparePeople(readFileSync('assets/people/people.pack'));
const v=()=>new Vector3();
function byName(root,name){
 let found;
 root.traverse(o=>{if(o.name===name)found=o;});
 return found;
}

test('swept crops and tied variants have distinct but bounded silhouettes',()=>{
 const cap=[35,147,-12],tail=[19,5,-147];
 assert.ok(scalpShape(...cap,'sam',1)[1]-scalpShape(...cap,'sam',4)[1]>10);
 assert.ok(scalpShape(...tail,'maya',3)[2]-scalpShape(...tail,'maya',0)[2]>30);
 for(const [style,id] of [[0,'maya'],[3,'maya'],[6,'maya'],[1,'sam'],[4,'sam'],[7,'sam'],[2,'harper'],[5,'harper'],[8,'harper'],[9,'jordan'],[10,'jordan'],[11,'jordan']]){
  for(const lod of ['near','far']){
   const actor=createPedestrian({style,lod,phase:1.4,bag:false,wear:null});
   const hair=[...actor.rig.children].find(o=>o.isSkinnedMesh&&/\.(short01|afro01|ponytail01)$/.test(o.material.name));
   let mesh=hair;actor.rig.traverse(o=>{if(o.isSkinnedMesh&&/\.(short01|afro01|ponytail01)$/.test(o.material.name))mesh=o});
   const attr=mesh.geometry.getAttribute('riderHeadPoint');
   assert.ok(attr?.count>830,id+' hair source populated');
   assert.ok(attr.array.every(Number.isFinite));
   const asWorld=actor.hull;assert.ok(asWorld.max.y-asWorld.min.y>1.5&&asWorld.max.y-asWorld.min.y<2.03);
   actor.dispose();
  }
 }
 assert.ok(peopleModels().size===8);
});

test('weather wardrobe bounds stay above eyes and vary by weather without a crowd RNG',()=>{
 let caps=0,knits=0;
 for(let i=0;i<146;i++){
  if(platformHat('sam',i*.137,4,'clear'))caps++;
  if(platformHat('sam',i*.137,4,'snow')==='knit')knits++;
 }
 assert.ok(caps>=12&&caps<49&&knits>caps*1.7);
 assert.equal(platformHat('jordan',5,10,'snow'),null);
 for(const style of [0,3,4,7,8])for(const lod of ['near','far'])for(const kind of ['cap','knit']){
  const actor=createPedestrian({style,lod,phase:1.2,headwear:kind,wear:null});
  actor.animate(.13,{quality:lod,lookDown:.15});
  const head=actor.bones.head.getWorldPosition(v()),mesh=byName(actor.root,'Rider · '+kind);
  const box=new Box3().setFromObject(mesh),dy=box.min.y-head.y;
  assert.ok(dy>.019&&box.max.y-head.y<.25,[style,lod,kind,dy].join(' '));
  actor.dispose();
 }
});

test('stationary asymmetry respects occupied space and Reduce Motion holds gaze',()=>{
 const choices=new Set();
 for(let i=0;i<120;i++){
  const rest=restPose(i%12,i*.61);
  choices.add(rest.lead+':'+rest.hand);
  assert.ok(rest.spread<.025&&rest.shift<.030&&rest.lead<.10);
 }
 assert.ok(choices.size>=7);
 assert.deepEqual(naturalLook(0,3.7,{reduced:true}),naturalLook(184,3.7,{reduced:true}));
 assert.ok(Math.abs(naturalLook(4.2,0).yaw)>Math.abs(naturalLook(.1,0).yaw)+.20);
});

test('reading and cup poses physically match the actual held prop, at both LODs',()=>{
 for(const lod of ['near','far'])for(const style of [0,3,4,7,8,11])for(const [activity,pose] of [['book','sit'],['coffee','idle'],['coffee','sit']]){
  const actor=createPedestrian({style,lod,phase:.631,activity,initialPose:pose,bag:false});
  for(let i=0;i<24;i++)actor.animate(1/24,{pose,quality:lod,cabin:true,lighting:'cabin-tunnel'});
  const mesh=byName(actor.root,'Rider · '+activity);
  assert.ok(mesh?.visible);
  const at=mesh.getWorldPosition(v());
  const middle=['l','r'].map(s=>actor.rig.getObjectByName('middle_0'+(activity==='book'?2:1)+'_'+s).getWorldPosition(v()));
  if(activity==='book'){
   for(const f of middle)assert.ok(f.distanceTo(at)<.153);
   assert.ok(at.y>.63&&at.y<.77&&at.z>.12&&at.z<.28);
  }else{
   assert.ok(Math.min(...middle.map(f=>f.distanceTo(at)))<.087);
   assert.ok(at.y>.65&&at.y<1.16&&at.z>.068&&at.z<.30);
  }
  actor.animate(.1,{pose:'walk',speed:1.16,quality:lod});assert.equal(mesh.visible,activity==='coffee');
  if(activity==='coffee'){
   const grip=mesh.getWorldPosition(v());
   const lead=['l','r'].map(s=>actor.rig.getObjectByName('middle_01_'+s).getWorldPosition(v()));
   assert.ok(Math.min(...lead.map(w=>w.distanceTo(grip)))<.087);
   actor.animate(.1,{pose:'walk',speed:1.16,quality:lod,shortStep:true});
   assert.equal(mesh.visible,false,'short crowded crossings keep hands clear');
  }
  actor.dispose();
 }
});

test('CRRC seat assignment leaves the modeled end partition margin on both sides',async()=>{
 const {seatAnchors}=await import('../src/commuters.js');
 const {FLEET,sideDoors}=await import('../src/trainSpec.js');
 for(const id of ['red','orange'])for(const lead of [false,true]){
  const p=FLEET[id];
  const anchors=seatAnchors({profile:p},lead).seated;
  assert.ok(anchors.length>=30,id);
  for(const anchor of anchors){
   const edge=Math.min(...sideDoors(p,anchor.s).map(z=>Math.abs(z-anchor.z)-p.doorW*.5));
   // End margins and a minimum half-chair width precede its hip center.
   assert.ok(edge>=.40,[id,anchor.s,anchor.z,edge].join(' '));
  }
 }
});
