import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone, Group, Vector3, MeshStandardMaterial, Texture} from 'three';
import {fitAccessory,faceAccessory} from '../src/rider-wear.js';
import {tailorMaterial} from '../src/rider-weave.js';
import {pedestrianStyles,riderCoverageMaterial,riderLight} from '../src/people-rig.js';

test('Body-fitted accessories keep their rest scale and follow the animated head in both detail levels',()=>{
 let checked=0;
 for(const look of pedestrianStyles){
  const root=new Group(),neck=new Bone(),head=new Bone();
  root.add(neck);neck.add(head);
  root.position.set(6.13,-2.2,301);
  root.rotation.set(.088,.74,.019);
  neck.rotation.set(.01,-.12,.06);
  neck.scale.set(1.1,1.14,1.14);
  head.position.set(0,1.46,.06);
  for(const kind of ['acetate','wire','buds','headphones']){
   if(look.id==='jordan'&&kind==='headphones')continue;
   const pair=['near','far'].map(lod=>fitAccessory(root,head,look,kind,lod));
   const actorCenter=head.getWorldPosition(new Vector3());
   const n0=pair[0].geometry.getAttribute('position').count;
   assert.ok(n0<4000&&n0>60);
   assert.ok(pair[1].geometry.getAttribute('position').count<n0);
   const before=[];
   for(const mesh of pair){
    mesh.geometry.computeBoundingBox();
    const b=mesh.geometry.boundingBox;
    const pt=mesh.localToWorld(b.getCenter(new Vector3()));
    before.push(pt);
    assert.ok(pt.distanceTo(actorCenter)<.24);
    for(const end of [b.min,b.max]){
     const q=mesh.localToWorld(end.clone());
     assert.ok(q.distanceTo(actorCenter)<.29,'not floating or oversized');
    }
   }
   assert.ok(before[0].distanceTo(before[1])<.008);
   const temple=pair[0].geometry.boundingBox.max.clone();
   const start=pair[0].localToWorld(temple.clone());
   head.rotateY(.84);
   const after=pair[0].localToWorld(temple);
   assert.ok(after.distanceTo(start)>.045,'must follow gaze');
   head.rotation.set(0,0,0);
   assert.equal(fitAccessory(root,head,look,kind,'near').geometry,pair[0].geometry,'shared geometry');
   checked++;
  }
 }
 assert.ok(checked>=42);
});

test('Wardrobe varies reproducibly without altering a crowd random stream',()=>{
 const seen=new Set();
 for(let k=0;k<480;k++){
  const i=k%pedestrianStyles.length,style=pedestrianStyles[i],phase=k/60;
  const pick=faceAccessory(style.id,i,phase);
  assert.equal(faceAccessory(style.id,i,phase),pick);
  if(style.id==='jordan')assert.notEqual(pick,'headphones');
  seen.add(pick);
 }
 assert.deepEqual(seen,new Set(['headphones','wire','acetate','buds',null]));
});

test('Close-camera coverage preserves source material depth, cutouts and relighting',()=>{
 const field={value:.70};
 for(const tran of [true,false]){
  const src=new MeshStandardMaterial({transparent:tran,opacity:tran?.13:1,depthWrite:!tran,alphaTest:tran?0:.3});
  src.onBeforeCompile=q=>{q.uniforms.riderFill={value:1}};
  src.customProgramCacheKey=()=> 'fill-v1';
  const masked=riderCoverageMaterial(src,field);
  for(const key of ['transparent','opacity','depthWrite','depthTest','alphaTest','colorWrite'])assert.equal(masked[key],src[key]);
  const shader={fragmentShader:'#include <common>\nvoid main(){\n#include <clipping_planes_fragment>\n}',uniforms:{}};
  masked.onBeforeCompile(shader);
  assert.equal(shader.uniforms.riderFill.value,1);
  assert.equal(shader.uniforms.riderCoverage,field);
  assert.match(shader.fragmentShader,/floor\(gl_FragCoord\.xy\)/);
  assert.match(shader.fragmentShader,/discard/);
  assert.notEqual(masked.customProgramCacheKey(),src.customProgramCacheKey());
 }
});

test('Six tailored looks share the original atlas and shader while keeping distinct dyes',()=>{
 const atlas=new Texture(),seen=new Set(),programs=new Set();
 const source=new MeshStandardMaterial({map:atlas,color:0x62686f});
 for(const profile of pedestrianStyles.filter(p=>p.cloth)){
  const m=tailorMaterial(source.clone(),profile);
  assert.equal(m.map,atlas);
  assert.equal(m.color.getHex(),0xffffff);
  programs.add(m.customProgramCacheKey());
  const masked=riderCoverageMaterial(m,{value:.7});
  const sample={uniforms:{},fragmentShader:'#include <common>\n#include <clipping_planes_fragment>\n#include <map_fragment>'};
  masked.onBeforeCompile(sample);
  const {headwayPants,headwayCoat,headwayChecks}=sample.uniforms;
  assert.equal(headwayPants.value.getHex(),profile.bottom);
  assert.equal(headwayCoat.value.getHex(),profile.top);
  assert.deepEqual(headwayChecks.value.toArray(),profile.cloth);
  assert.match(sample.fragmentShader,/fwidth\(threadUV\)/);
  assert.match(sample.fragmentShader,/riderCoverage/);
  seen.add(headwayCoat.value.getHex());
 }
 assert.equal(source.color.getHex(),0x62686f);
 assert.equal(seen.size,6);
 assert.equal(programs.size,1);
});

test('Nighttime platform lighting is distinct from both tunnel and full sun',()=>{
 const path={sections:[{end:55,type:'bridge'},{end:80,type:'tunnel'}]};
 assert.equal(riderLight(path,10,{night:.11}),'outdoor');
 assert.equal(riderLight(path,10,{night:.92}),'platform-night');
 assert.equal(riderLight(path,67,{night:.08}),'platform-tunnel');
 assert.equal(riderLight(path,10,{night:.92,cabin:true}),'cabin-tunnel');
});
