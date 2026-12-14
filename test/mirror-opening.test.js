import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WindowReflection} from '../src/rail-glass.js';

function model(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1.79,.1,300);
 const group=new T.Group(),ceiling=new T.PointLight(),station=new T.Group(),inactive=new T.Group();
 const shape=new T.BoxGeometry(),glass=new T.MeshStandardMaterial(),other=new T.MeshStandardMaterial();
 glass.userData.reflection={};
 const pane=new T.Mesh(shape,glass),seat=new T.Mesh(shape,other);
 const material=new T.MeshStandardMaterial();material.name='glass';
 const doors=new T.InstancedMesh(shape,material,2);
 group.add(pane,doors,seat);inactive.visible=false;station.add(new T.PointLight());
 scene.add(group,station,ceiling,inactive);
 camera.position.set(0,1,0);camera.lookAt(-1,1,0);
 const reflect=new WindowReflection({
  getContext:()=>({getExtension:()=>null}),
  getDrawingBufferSize:x=>x.set(1258,702)
 });
 const car={group,glass,profile:{width:3},sections:[group]};
 const visible=()=>[group,seat,ceiling,pane,doors,station,inactive].map(x=>x.visible);
 const dispose=()=>{
  reflect.dispose();shape.dispose();glass.dispose();other.dispose();material.dispose();doors.dispose();
 };
 return {scene,camera,car,reflect,visible,dispose};
}

test('side-facing opening compiles into the medium interior target, excluding the station and recursive panes',()=>{
 const {scene,camera,car,reflect,visible,dispose}=model();
 const before=visible();
 const queue=target=>{
  assert.equal(target.width,548);
  assert.equal(target.height,306);
  assert.equal(target.texture.type,T.UnsignedByteType);
  assert.deepEqual(visible(),[true,true,true,false,false,false,false]);
  return ['reflected car'];
 };
 assert.deepEqual(reflect.queueOpening(scene,camera,car,'medium',queue),['reflected car']);
 assert.deepEqual(visible(),before);
 assert.throws(()=>reflect.queueOpening(scene,camera,car,'medium',target=>{
  queue(target);throw Error('compilation aborted');
 }),/compilation aborted/);
 assert.deepEqual(visible(),before);
 assert.equal(reflect.active,null);
 dispose();assert.equal(reflect.rt,null);
});

test('straight ahead, outside, hidden cars and shallow Low angles do not allocate unused reflection buffers',()=>{
 const {scene,camera,car,reflect,dispose}=model();
 const skipped=(quality='medium')=>{
  assert.deepEqual(reflect.queueOpening(scene,camera,car,quality,()=>assert.fail('unexpected queue')),[]);
  assert.equal(reflect.rt,null);
 };
 camera.lookAt(0,1,-1);skipped();
 camera.lookAt(-.48,1,-1);skipped('low');
 camera.position.x=2;camera.lookAt(-1,1,0);skipped();
 camera.position.x=0;car.group.visible=false;skipped();
 car.group.visible=true;car.glass.userData.reflection=null;skipped();
 dispose();
});

test('a stopped passenger turning to step off has the otherwise hidden reflection program ready',()=>{
 const {scene,camera,car,reflect,visible,dispose}=model();
 const before=visible();
 camera.lookAt(0,1,-1);
 const queued=reflect.queueOpening(scene,camera,car,'medium',target=>[target.width],true);
 assert.deepEqual(queued,[548]);
 assert.deepEqual(before,visible());assert.equal(reflect.active,null);
 dispose();
});
