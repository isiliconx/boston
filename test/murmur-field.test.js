import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera} from 'three';
import {murmurField} from '../src/murmur-field.js';

const rig=(x,car)=>{const root=new Group();root.position.x=x;return {root,car}};
test('only present riders in this car contribute to the murmur',()=>{
 const car=new Group(),cam=new PerspectiveCamera();cam.position.y=1.49;
 assert.equal(murmurField([],cam,car),undefined);
 const hidden=rig(2,car);hidden.root.visible=false;
 const claimed={...rig(2,car),claimed:true};
 const silent=[hidden,claimed,rig(3,new Group()),rig(15,car)];
 assert.equal(murmurField(silent,cam,car),undefined);
 const warm=murmurField([...silent,rig(2,car)],cam,car);
 assert.ok(warm.level>murmurField([rig(7,car)],cam,car).level);
 assert.equal(warm.pan,1);
 cam.rotation.y=Math.PI;
 assert.equal(murmurField([rig(2,car)],cam,car).pan,-1);
});

test('hall voices follow animated world positions rather than the actor parent',()=>{
 const cam=new PerspectiveCamera();cam.position.y=1.49;
 const root=new Group(),passerby={actor:rig(2)};root.add(passerby.actor.root);
 root.position.x=-4;
 assert.equal(murmurField([passerby],cam).pan,-1);
 root.position.x=0;
 assert.equal(murmurField([passerby],cam).pan,1);
 assert.equal(murmurField([passerby,{actor:rig(-2)}],cam).pan,0);
});
