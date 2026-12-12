import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import * as T from 'three';
import {createGround} from '../../../src/city-ground.js';

function pack(n){
 const buffer=new ArrayBuffer(12+n*32),v=new DataView(buffer);
 v.setUint32(0,0x48574f31);v.setUint16(4,384,true);v.setUint16(6,8,true);v.setUint32(8,n,true);
 for(let i=0;i<n;i++){
  const p=12+i*32;
  v.setInt16(p,i,true);v.setInt16(p+2,0,true);v.setUint32(p+4,24,true);
 }
 return buffer;
}
function makeTile(){
 const g=new T.Group();
 const m=new T.Mesh(new T.PlaneGeometry(384,384),new T.MeshBasicMaterial());
 m.userData.cityMaterial='ground';
 g.add(m);
 return g;
}
test('ready geo textures cross a same-buffer route handoff once, bounded and without asynchronous decode',async()=>{
 const oldDecoder=globalThis.createImageBitmap;
 const images=[];
 globalThis.createImageBitmap=async()=>{
  const image={closed:0,close(){this.closed++;}};images.push(image);return image;
 };
 try{
  const buffer=pack(20),original=createGround(buffer);
  for(let i=0;i<20;i++)original.bind(makeTile(),i,0);
  for(let i=0;i<5;i++){await tick();original.update(i*100);}
  assert.equal(images.length,20);assert.equal(original.stats().surveyLoaded,20);
  const handoff=original.takeGround({x:180,z:140});
  original.dispose();
  assert.equal(images.filter(p=>p.closed).length,4);
  const next=createGround(buffer,handoff);
  const old=next.stats();
  assert.equal(old.surveyCarry,16);
  assert.equal(next.hasReady('0,0'),true);assert.equal(next.hasReady('17,0'),false);
  const newTile=makeTile();next.bind(newTile,0,0);
  assert.equal(newTile.children[0].material.userData.survey,true);
  assert.equal(next.stats().surveyReused,1);assert.equal(next.stats().surveyCarry,15);
  assert.equal(images.length,20);
  handoff.dispose();
  assert.equal(images[0].closed,0);
  next.update(0);next.update(2820);
  assert.equal(next.stats().surveyCarry,0);assert.equal(images.filter(p=>p.closed).length,19);
  next.dispose();
  assert.ok(images.every(p=>p.closed===1),'close each decoded ImageBitmap exactly once');
 }finally{globalThis.createImageBitmap=oldDecoder}
});
test('an abandoned or wrong-pack handoff releases transported images',async()=>{
 const oldDecoder=globalThis.createImageBitmap;
 const img={closed:0,close(){this.closed++}};
 globalThis.createImageBitmap=async()=>img;
 try{
  const original=createGround(pack(1));original.bind(makeTile(),0,0);
  await tick();
  assert.equal(original.stats().surveyLoaded,1);
  const token=original.takeGround({x:1,z:1});original.dispose();
  assert.equal(img.closed,0);
  const different=createGround(pack(2),token);assert.equal(different.stats().surveyCarry,0);
  different.dispose();token.dispose();assert.equal(img.closed,1);
 }finally{globalThis.createImageBitmap=oldDecoder}
});
