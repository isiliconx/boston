import assert from 'node:assert/strict';
import test from 'node:test';
import {AnimationClip,AnimationMixer,Bone,Group,Quaternion,QuaternionKeyframeTrack,Vector3,VectorKeyframeTrack} from 'three';
import {poseLayers} from '../src/people-rig.js';

test('paused AnimationMixer poses cannot accumulate procedural gaze, grip or ankle movement',()=>{
 const rig=new Group(),head=new Bone(),foot=new Bone(), finger=new Bone();
 head.name='head';foot.name='foot_l';finger.name='index_02_r';rig.add(head,foot,finger);
 const axis=new Vector3(0,0,1),look=.29,placement=new Vector3(.2,.1,-.3);
 const neutral=new Quaternion().setFromAxisAngle(axis,.16),r=[...neutral.toArray(),...neutral.toArray()];
 const clip=new AnimationClip('static authored seated pose',1,[
  new QuaternionKeyframeTrack('head.quaternion',[0,1],r),
  new VectorKeyframeTrack('foot_l.position',[0,1],[...placement.toArray(),...placement.toArray()]),
 ]);
 const mixer=new AnimationMixer(rig);mixer.clipAction(clip).play().paused=true;
 const layer=poseLayers(rig);
 let expected;
 for(let i=0;i<217;i++){
  layer.remove();mixer.update(0);layer.record();
  assert.ok(head.quaternion.angleTo(neutral)<1e-6);
  assert.ok(foot.position.distanceTo(placement)<1e-6);
  head.rotateY(look);foot.position.y+=.11;finger.rotateZ(.32);
  if(i===0)expected={h:head.quaternion.clone(),a:foot.position.clone(),f:finger.quaternion.clone()};
  assert.ok(head.quaternion.angleTo(expected.h)<1e-6);
  assert.ok(foot.position.distanceTo(expected.a)<1e-11);
  assert.ok(finger.quaternion.angleTo(expected.f)<1e-6);
 }
});
