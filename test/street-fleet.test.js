import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {streetFleet} from '../src/landmark-street-fleet.js';
import {copleyCars} from '../src/landmark-copley-traffic.js';

const m=new T.Matrix4(),q=new T.Matrix4(),a=new T.Vector3();
function batch(layer,name){return layer.children.find(b=>b.name===name&&b.count>0)}
test('parked and moving road shells at the curb have separate lamps, wheel transforms and measured envelopes',()=>{
 const group=new T.Group(),camera={position:new T.Vector3(0,1.58,2)};
 const fleet=streetFleet(group,[{paint:0x997033},{paint:0xa9a4a3,parked:true},{paint:0xbbbbbb}],'test');
 const moving=group.children.find(g=>g.name.endsWith('traffic'));
 const parked=group.children.find(g=>g.name.endsWith('curb'));
 fleet.set(0,2,0,0,Math.PI/2);fleet.set(1,-5,0,3,.13);fleet.set(2,11,0,-4,0);
 fleet.update({camera,night:1,rain:1});
 const tyre='rounded rubber tyre sidewalls',alloy='machined alloy spokes';
 assert.equal(batch(moving,tyre).count,8);
 assert.equal(batch(parked,tyre).count,4);
 assert.ok(batch(moving,'road headlights on asphalt'));assert.ok(!batch(parked,'road headlights on asphalt'));
 for(const layer of [moving,parked])for(const body of layer.children)if(body.name.includes('formed body')){
  body.geometry.computeBoundingBox();
  const box=body.geometry.boundingBox;
  assert(Math.max(Math.abs(box.min.x),box.max.x)<1.10,JSON.stringify(box));
  assert(Math.max(Math.abs(box.min.z),box.max.z)<2.32,JSON.stringify(box));
  assert(body.castShadow&&body.receiveShadow);
 }
 batch(moving,'crossover formed body and glazing').getMatrixAt(0,m);
 a.set(0,0,-1).applyMatrix4(m);assert(a.distanceTo(new T.Vector3(2,0,-1))<1e-4);
 const stopped=new T.Matrix4();batch(parked,alloy).getMatrixAt(0,stopped);
 batch(moving,alloy).getMatrixAt(0,m);
 fleet.set(0,2,0,-.5,Math.PI/2,.5);fleet.set(1,-5,0,3,.13,.5);fleet.update({camera});
 batch(moving,alloy).getMatrixAt(0,q);
 assert(!q.equals(m));
 batch(parked,alloy).getMatrixAt(0,q);
 assert(q.equals(stopped));
 camera.position.set(400,2,450);fleet.update({camera});
 assert.ok(moving.children.every(m=>!m.visible));
 fleet.dispose();assert.equal(group.children.length,0);
});
test('rotating wheels and new road models do not move a stopped Boylston queue through someone',()=>{
 const group=new T.Group(),xy=(u,v)=>[u,v],cars=copleyCars({group,xy,yaw:0,quality:'low'},()=>true);
 const [lead]=cars.poses().filter(([lane,u])=>lane===0&&u===41);
 assert(lead);
 for(let i=1;i<400;i++)cars.update({time:i/30,obstacles:[[47,lead[2]]]});
 const p=cars.poses().find(([lane,u])=>lane===0&&u>40);
 assert(p&&p[1]<44&&p[3]===0);
 cars.dispose();
});
