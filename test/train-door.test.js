import assert from 'node:assert/strict';
import * as T from 'three';
import {test} from 'node:test';
import {createTrain} from '../src/train.js';
import {sideDoors,carSideX,insideFloor} from '../src/trainSpec.js';

const moving=car=>car.group.children.flatMap(o=>o.children).filter(o=>o.name.startsWith('door:'));

test('close-range CRRC leaves use the jamb plane, but keep the original carriage aperture',()=>{
 for(const route of ['Red','Orange']){
  const t=createTrain({route,variant:{cars:1}});
  try{
   const c=t.cars[0],p=c.profile,a=moving(c);
   assert.equal(a.length,4);
   const options=[-1,1].flatMap(d=>sideDoors(p,d).flatMap(z=>[z-p.doorW*.5,z+p.doorW*.5]));
   for(const g of a){
    assert.ok(g.children.length>1);
    for(const leaf of g.children){
     assert.equal(leaf.isInstancedMesh,true);
     const gate=leaf.geometry.getAttribute('pocketLimit');
     const pos=leaf.geometry.getAttribute('position');
     assert.equal(gate.count,pos.count);
     for(let i=0;i<gate.count;i++)assert.ok(options.some(x=>Math.abs(x-gate.getX(i))<1e-6));
     assert.equal(leaf.instanceColor.array[0],0);
     assert.ok(leaf.customDepthMaterial);
    }
   }
   for(const door of [.012,.15,.34,.72,.96,1]){
    t.update({door,side:1});
    assert.deepEqual(a.filter(g=>g.position.z===0).map(g=>g.visible),[true,true]);
    for(const g of a.filter(g=>g.position.z!==0)){
     assert.ok(Math.abs(Math.abs(g.position.z)-door*p.doorW*.49)<1e-9);
     for(const leaf of g.children)assert.ok(Math.abs(leaf.instanceColor.array[0]-g.position.z)<1e-7);
     assert.equal(g.visible,door<.987);
    }
   }
   t.update({door:.39,side:-1});
   assert.ok(a.some(g=>g.position.x>0&&g.position.z!==0));
   assert.ok(a.every(g=>g.position.x>=0));
   t.update();
   assert.ok(a.every(g=>g.visible&&g.position.z===0));
  }finally{t.dispose()}
 }
});

test('the moving pocket attribute is car-local and absent on low-detail stock',()=>{
 const args={route:'Red',label:'1904',variant:{cars:1}};
 const a=createTrain(args),b=createTrain(args);
 const low=createTrain({...args,variant:{...args.variant,detail:'low'}});
 try{
  const leaves=t=>moving(t.cars[0]).flatMap(g=>g.children);
  const A=leaves(a),B=leaves(b),C=leaves(low);
  assert.equal(A[0].geometry,B[0].geometry);
  assert.notEqual(A[0].instanceColor,B[0].instanceColor);
  a.update({door:.51,side:1});
  assert.ok(A.some(o=>o.instanceColor.array[0]!==0));
  assert.ok(B.every(o=>o.instanceColor.array[0]===0));
  assert.ok(C.every(o=>!o.isInstancedMesh&&!o.geometry.getAttribute('pocketLimit')));
 }finally{a.dispose();b.dispose();low.dispose()}
});

test('sill lip remains within the existing curb clearance and floor datum',()=>{
 for(const route of ['Red','Orange','Blue']){
  const train=createTrain({route,variant:{cars:1}});
  try{
   const car=train.cars[0],{profile:p}=car;
   const z=sideDoors(p,1)[1],y=insideFloor(p,z),x=carSideX(p,y);
   const fixed=car.group.children[0].children.filter(o=>o.isMesh);
   const sill=fixed.find(o=>o.material?.name==='polished stainless fittings').geometry.attributes.position;
   const seen=[];
   for(let i=0;i<sill.count;i++){
    if(Math.abs(sill.getZ(i)-z)>p.doorW*.52||Math.abs(sill.getY(i)-y)>.02||sill.getX(i)<x+.043)continue;
    seen.push([sill.getX(i),sill.getY(i)]);
   }
   assert.ok(seen.length>0);
   assert.ok(seen.every(([a,h])=>a<=x+.072&&h<=y+.015));
  }finally{train.dispose()}
 }
});

test('low-floor Green truck casings stay below the deck and tires keep a matching shadow clip',()=>{
 for(const id of ['type8','type9']){
  const t=createTrain({route:'Green-D',variant:{fleet:id,cars:1}});
  try{
   const c=t.cars[0],p=c.profile,step=id==='type9'?6.62:6.25;
   const outer=c.running.outer;
   const shape=outer.children.find(o=>o.material?.name==='wheel treads');
   assert.ok(shape?.isInstancedMesh);
   const matrix=new T.Matrix4(),v=new T.Vector3(),pos=shape.geometry.attributes.position;
   let samples=0;
   for(let j=0;j<shape.count;j++){
    shape.getMatrixAt(j,matrix);
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      if(Math.abs(v.x)<.52||Math.abs(v.x)>1.11||Math.abs(v.z)<5.6||Math.abs(v.z)>step)continue;
      assert.ok(v.y<=p.floor-.04,id+' exposed truck casing above its boarding deck');
      samples++;
    }
   }
   assert.ok(samples>30);
   assert.equal(c.running.wheels.material.customProgramCacheKey(),'rolling-floor-'+id);
   assert.equal(c.running.wheels.customDepthMaterial.customProgramCacheKey(),'rolling-floor-'+id);
  }finally{t.dispose()}
 }
});
