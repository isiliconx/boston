import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrain,FLEET} from '../src/train.js';
import {PCC_BELT,PCC_BADGE,pccMedallion} from '../src/pcc-trim.js';
import {carSideX} from '../src/trainSpec.js';

function strictVertices(root,material,fn){
 let count=0;
 root.traverse(o=>{
  if(!o.isMesh||o.material!==material)return;
  const p=o.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   assert(Number.isFinite(x+y+z));
   fn(x,y,z);count++;
  }
 });
 assert(count>0);
 return count;
}

test('Mattapan PCC body carries the two thin belt colors and its own side roundel in each LOD',()=>{
 for(const detail of ['high','low']){
  const v=createTrain({route:'Mattapan',label:'3237',variant:{detail}});
  try{
   const {materials:m,group:g,profile:p}=v.cars[0],{low,high}=PCC_BELT;
   assert.equal(p,FLEET.pcc);
   assert.notEqual(m.roof.color.getHex(),p.roof);
   strictVertices(g,m.pccMaroon,(x,y,z)=>assert(y>=low-.005&&y<=high+.005));
   strictVertices(g,m.pccDoorGlass,(x,y,z)=>assert(y>p.sill+.12&&y<low-.05));
   const markings=[];
   g.traverse(o=>{
    if(o.material?.name!=='vehicle lettering')return;
    const pos=o.geometry.getAttribute('position'),r=PCC_BADGE.diameter/2;
    for(let i=0;i<pos.count;i++){
     const y=pos.getY(i),z=pos.getZ(i),x=pos.getX(i);
     if(Math.abs(y-PCC_BADGE.y)>r+.0002||Math.abs(z-PCC_BADGE.z)>r+.0002)continue;
     if(Math.abs(Math.abs(x)-carSideX(p,y)-.010)<.001)markings.push(x);
    }
   });
   assert(markings.filter(x=>x<0).length>=16&&markings.filter(x=>x>0).length>=16,detail);
   assert(g.getObjectByName('collector'));
   const leaf=g.getObjectByName('door:0:0');
   assert(leaf?.getObjectByName('fold-inner'));
   const outer=leaf.getObjectByName('fold-outer');
   assert.equal(Math.abs(outer.rotation.y),0);
   v.update({side:1,door:1});
   assert(Math.abs(outer.rotation.y)>1.4);
  }finally{v.dispose()}
 }
});

test('the front lamp, higher roof lamp and brushed roof retain separate materials',()=>{
 const v=createTrain({route:'Mattapan',label:'3263',variant:{detail:'high'}});
 try{
  const {materials:m,group:g,profile:p}=v.cars[0];
  let noseHead=false,roofLens=false,cap=false;
  strictVertices(g,m.headlight,(x,y,z)=>{if(z< -6.5&&y>1.10&&y<1.30)noseHead=true});
  strictVertices(g,m.exteriorLens,(x,y,z)=>{if(Math.abs(x)<.089&&z< -6.45&&y>p.H+.008)roofLens=true});
  strictVertices(g,m.roof,(x,y,z)=>{if(z> -4.72&&z< -.49&&y>p.H+.14)cap=true});
  assert(noseHead&&roofLens&&cap);
  assert(m.roof.color.getHexString().startsWith('b2bc'));
 }finally{v.dispose()}
});

test('the original emblem is drawn from arcs and route strokes, without image assets',()=>{
 const words=[],calls=[];
 const c=new Proxy({},{
  get:(obj,key)=>obj[key]??((...args)=>{calls.push(key);if(key==='fillText')words.push(args[0])})
 });
 pccMedallion(c,282,282);
 assert.deepEqual(words,['BOSTON','1929','ASHMONT','MATTAPAN']);
 assert(calls.filter(k=>k==='arc').length>12);
 assert(calls.filter(k=>k==='lineTo').length>12);
 assert(!calls.includes('drawImage'));
});

test('PCC trim materials are template-owned and never affect other stock',()=>{
 const a=createTrain({route:'Mattapan',label:'3237'}),b=createTrain({route:'Mattapan',label:'3237'});
 const red=createTrain({route:'Red',label:'1904',variant:{cars:1}});
 const m=a.cars[0].materials.pccOrange;
 try{
  assert.equal(b.cars[0].materials.pccOrange,m);
  assert.equal(red.cars[0].materials.pccOrange,undefined);
  assert.equal(red.cars[0].materials.pccDoorGlass,undefined);
  let disposed=0;m.addEventListener('dispose',()=>disposed++);
  a.dispose();assert.equal(disposed,0);
  b.dispose();assert.equal(disposed,1);
 }finally{a.dispose();b.dispose();red.dispose()}
});

test('each folding doorway has solid returns between its straight pins and the tapered PCC skirt',async()=>{
 const {Raycaster,Vector3}=await import('three');
 const v=createTrain({route:'Mattapan',label:'3234',variant:{detail:'high'}});
 try{
  const {group:g,profile:p}=v.cars[0];
  for(const door of [0,.54,1]){
   v.update({side:1,door});
   g.updateMatrixWorld(true);
   for(const z of p.doors)for(const sign of [-1,1])for(const y of [.47,.572,.776,1.091,1.323]){
    const start=new Vector3(1.43,y,z+sign*(p.doorW*.5+.019));
    const hit=new Raycaster(start,new Vector3(-1,0,0),.01,.26).intersectObject(g,true)[0];
    assert(hit,[door,z,sign,y].join(' ')+' open gap at jamb');
    assert(hit.point.x<1.30&&hit.point.x>1.18,[door,z,sign,y,hit.point.x].join(' '));
   }
  }
 }finally{v.dispose()}
});
