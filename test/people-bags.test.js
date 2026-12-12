import assert from 'node:assert/strict';
import test from 'node:test';
import {Bone,Group} from 'three';
import {carryChoice,makeWornBag,bagHarness} from '../src/people-bags.js';

test('nearby riders do not form a row of identical bags',()=>{
 assert.equal(carryChoice(.12),'daypack');
 assert.equal(carryChoice(.21),'campus');
 assert.equal(carryChoice(.37),'sling');
 assert.equal(carryChoice(.51),false);
 assert.equal(carryChoice(.10,[{kind:'campus',distance:1.2}]),false);
 assert.equal(carryChoice(.10,[{kind:'daypack',distance:3.2}]),'sling');
 assert.equal(carryChoice(.10,[{kind:'sling',distance:3.2},{kind:'daypack',distance:4.4}]),false);
 assert.equal(carryChoice(.37,[],{tight:true}),false);
});
test('worn bags use one mesh, carry straps forward, and swap to a strapless stowed shape',()=>{
 const visual=new Group(),rig=new Group(),spine=new Bone();visual.add(rig);rig.add(spine);
 spine.position.set(0,1.12,0);
 for(const [sign,s]of [[1,'l'],[-1,'r']]){
  const b=new Bone();b.name='upperarm_'+s;b.position.set(sign*.175,.21,0);spine.add(b);
 }
 const style={height:1.72,bag:0x41554f};
 for(const kind of ['daypack','campus','sling']){
  const bag=makeWornBag(visual,spine,rig,style,kind),wear=bag.mesh.geometry;
  assert.ok(bag.mesh.isMesh&&!Array.isArray(bag.mesh.material));
  assert.ok(wear.getAttribute('position').count<12500);
  wear.computeBoundingBox();
  assert.ok(wear.boundingBox.max.z>.09,'strap projects onto front of torso');
  bag.update({seated:true,floor:false});assert.equal(bag.mesh.visible,false);
  bag.update({seated:true,floor:true});const floor=bag.mesh.geometry;
  assert.equal(bag.mesh.visible,true);
  assert.notEqual(floor,wear);
  floor.computeBoundingBox();
  assert.ok(floor.boundingBox.max.z<.015,'stowed bag cannot retain upright body straps');
  bag.update();
  assert.equal(bag.mesh.geometry,wear);
  assert.equal(makeWornBag(visual,spine,rig,style,kind).mesh.geometry,wear);
 }
});


test('the shoulder band clears the measured crests and returns around the lower ribs',()=>{
 // Surface readings in normalized chest space, sampled from the actual
 // Copper sweatshirt and Camel jacket assets (near and far).
 for(const [id,crest] of [['sam',.322],['harper',.301]]){
  for(const [kind,count] of [['daypack',2],['campus',2],['sling',1]]){
   const paths=bagHarness(kind,id);assert.equal(paths.length,count);
   for(const points of paths){
    const cap=points.find(p=>Math.abs(p[2]-.006)<1e-5&&p[1]>.25);assert.ok(cap);
    assert.ok(cap[1]>=crest+.010&&cap[1]<=crest+.027);
    const tail=points.slice(-4);
    assert.ok(tail.some(([x,y,z])=>Math.abs(x)>.16&&y<-.085&&z>0));
    assert.ok(tail.at(-1)[2]<-.048);
    for(let i=1;i<tail.length;i++){
     const [a,b]=[tail[i-1],tail[i]];
     assert.ok(Math.hypot(...b.map((v,k)=>v-a[k]))<.114,'the return must be continuous around the waist');
    }
   }
  }
 }
});
