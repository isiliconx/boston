import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pointIn,unpack} from '../src/city-geometry.js';
import {siteLocal} from '../src/kendall-layout.js';
import {PLAZA_RETROFIT_IDS,plazaMasses} from '../src/kendall-plaza-massing.js';
import {makeKendallPlazaBuildings} from '../src/kendall-plaza-buildings.js';

const ctx={
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 putImageData(){},clearRect(){},fillText(){},
};
globalThis.document={createElement(){return {getContext:()=>ctx,cloneNode(){return document.createElement('canvas')}}}};

test('the two tiered plaza shells substitute actual mapped building IDs, not duplicate obstructions',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../data/city-world.json',import.meta.url)));
 const rings=new Map();
 for(const [key,v] of Object.entries(data.tiles))for(const [h,s,k,id,poly] of v.b??[])if(PLAZA_RETROFIT_IDS.has(id)){
  const [i,j]=key.split(',').map(Number);
  const rr=unpack(poly,data.scale).map(r=>r.map(([x,z])=>siteLocal(x+i*data.tileSize,z+j*data.tileSize)).map(({x,z})=>[x,z]));
  rings.set(id,{rr,h:h/data.scale});
 }
 assert.deepEqual([...rings.keys()].sort(),[91015501,91017772].sort());
 for(const [id,o] of rings){
  const ms=plazaMasses.filter(m=>m.id===id);
  assert.equal(Math.max(...ms.map(x=>x.top)),o.h,'preserve GIS-highest roof');
  assert(ms[0].top<11&&ms[1].top>50,'no artificial glass tower to the ground');
  for(const p of [[9,-24],[16,-41],[20,-22],[30,-36],[13,-47]])assert(!ms.some(m=>pointIn(...p,m.ring)),p+' remains open');
  assert(pointIn(48,-21,rings.get(91017772).rr[0]),'navigation uses the east GIS shell');
  assert(pointIn(13,-60,rings.get(91015501).rr[0]),'navigation uses the north GIS shell');
 }
 assert(!pointIn(39,-25,plazaMasses[4].ring),'east high-rise set back from the plaza wing');
 assert(!pointIn(19,-51,plazaMasses[1].ring),'north guest tower set back from the arrival');
});
test('opaque/transparent facade tiers render separate relief and batch safely',()=>{
 const a=makeKendallPlazaBuildings(()=>2.7),m=a.group.children;
 assert(m.length<65&&m.length>=25);
 const masonry=m.find(x=>x.name.includes('weathered rose/red'));
 assert(masonry.material.map?.isTexture&&masonry.material.bumpMap?.isTexture);
 assert.notEqual(masonry.material.map,masonry.material.bumpMap);
 assert(masonry.material.roughness>.8&&masonry.material.metalness<.05);
 const clear=m.filter(x=>x.name==='Atrium clear laminated glazing');
 assert(clear.length>=2&&clear.every(o=>o.material.opacity<.25&&!o.material.depthWrite));
 const shine={fragmentShader:'#include <lights_fragment_end>\n#include <opaque_fragment>'};clear[0].material.onBeforeCompile(shine);
 assert(shine.fragmentShader.includes('directSpecular *= .11'));
 assert(shine.fragmentShader.includes('diffuseColor.a += 0.31 * fPlaza'));
 for(const o of m){
  o.geometry.computeBoundingBox();
  assert(Object.values(o.geometry.boundingBox.min).every(Number.isFinite));
  assert(Object.values(o.geometry.boundingBox.max).every(Number.isFinite));
 }
 a.dispose();assert.equal(a.group.children.length,0);
});
