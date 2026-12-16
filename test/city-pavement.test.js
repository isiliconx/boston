import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {pavementNoise,bindStreetFinish,STREET_FINISH} from '../src/city-pavement.js';
test('pavement variation is deterministic, balanced and inexpensive',()=>{
 const a=pavementNoise(),b=pavementNoise();assert.deepEqual(a,b);assert.equal(a.byteLength,65536);
 for(let k=0;k<4;k++){
  let sum=0,t=0;
  for(let i=k;i<a.length;i+=4){sum+=a[i];t+=(a[i]-127.5)**2;}
  assert(Math.abs(sum/(a.length/4)-127.5)<1.8);
  assert(t/(a.length/4)>4900);
 }
 assert.throws(()=>pavementNoise(1000),RangeError);
});
test('pavement shader composes with the aerial map after its palette, with an optional detail read',()=>{
 for(const [kind,p] of Object.entries(STREET_FINISH)){
  const m=new T.MeshStandardMaterial({vertexColors:true});
  m.customProgramCacheKey=()=> 'imagery';
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','aerial composite\n#include <map_fragment>');};
  const texture={value:null},weather={value:new T.Vector2(0,1)};
  bindStreetFinish(m,kind,{texture,weather});
  const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>'};
  m.onBeforeCompile(s,null);
  assert(s.fragmentShader.indexOf('aerial composite')<s.fragmentShader.indexOf('vec2 sf='));
  assert(s.fragmentShader.includes('streetFinishWeather.y>.5'));
  assert(s.vertexShader.includes('instanceMatrix*streetFinishWorld'));
  assert.equal(s.uniforms.streetFinishWeather,weather);
  assert(m.customProgramCacheKey().endsWith(kind));
  assert(p.rough[0]<p.rough[1]&&p.rough[1]<p.rough[2]);
 }
});
