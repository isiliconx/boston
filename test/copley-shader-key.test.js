import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {landmarkKit} from '../src/landmark-kit.js';
import {buildDistrict} from '../src/landmark-copley.js';

// Mesh/material construction alone is sufficient to invoke each recipe.
// No browser, GPU, material downloads, or screenshot fixtures.
const noOp=()=>{};
function canvas(){
 const el={width:1,height:1};
 el.getContext=()=>new Proxy({canvas:el,
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createLinearGradient:()=>({addColorStop:noOp}),
  createRadialGradient:()=>({addColorStop:noOp}),
  measureText:()=>({width:10})
 },{get:(target,k)=>k in target?target[k]:noOp});
 return el;
}
const matches=(a,b)=>a.every((x,i)=>Math.fround(x)===Math.fround(b[i]));
function compiled(material){
 const {vertexShader,fragmentShader}=T.ShaderLib.standard,uniforms={};
 const shader={vertexShader,fragmentShader,uniforms};
 material.onBeforeCompile(shader,null);
 return shader;
}
test('Copley stone and town recipes share shader code, preserving per-material GLSL values',()=>{
 const prior=globalThis.document;
 globalThis.document={createElement:canvas};
 try{
  const kit=landmarkKit('copley','medium');buildDistrict(kit);kit.finish();
  const seen=new Set(),finishes=[],town=[];
  kit.group.traverse(node=>{
   if(!node.isMesh)return;
   for(const m of [].concat(node.material)){
    if(!m||seen.has(m))continue;
    seen.add(m);
    const key=m.customProgramCacheKey();
    if(key==='copley-mapped-finish-v2')finishes.push({m,...compiled(m)});
    if(key==='copley-town-v2')town.push({m,...compiled(m)});
   }
  });
  assert(finishes.length>=45);
  assert.equal(town.length,3);
  for(const group of [finishes,town]){
   assert.equal(new Set(group.map(s=>s.vertexShader)).size,1);
   assert.equal(new Set(group.map(s=>s.fragmentShader)).size,1);
   assert.equal(new Set(group.map(s=>s.uniforms)).size,group.length);
  }
  const f=finishes.map(s=>s.uniforms.cpFinish);
  assert.equal(new Set(f).size,f.length);
  for(const v of [
   [4.45,.94,.71,1.1000], // library ashlar
   [1.20,.731,.55,.6160], // pale granite
   [1.42,.38,.47,.5280],  // main paving
   [.95,.38,.50,.3520],   // asphalt
   [.88,.731,.643,.7920], // clay brick
   [3.5,.731,.01,1.98]    // clamped grass relief
  ])assert(f.some(u=>matches(u.value.toArray(),v)),'Missing former GLSL tuple: '+v);
  for(const [i,s] of finishes.entries()){
   assert(s.fragmentShader.includes('uniform vec4 cpFinish;'));
   assert(s.m.map,'Finish keeps its original texture');
   assert(s.uniforms.cpScan.value);
   assert(f[i].value.toArray().every(Number.isFinite));
  }
  const pitches=town.map(s=>s.uniforms.copleyTownPitch.value.toArray());
  assert.deepEqual(pitches.sort((a,b)=>a[0]-b[0]||a[1]-b[1]),[[3.032,3.72],[3.032,3.91],[3.21,3.91]]);
 }finally{
  if(prior===undefined)delete globalThis.document;
  else globalThis.document=prior;
 }
});
