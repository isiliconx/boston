import test from 'node:test';
import assert from 'node:assert/strict';
import {stationIrradiance,wallFoot,deckEdgeShade} from '../src/station-irradiance.js';
import {surface,glow} from '../src/station-materials.js';
import {maker} from '../src/station-geometry.js';
import {Color,Quaternion,Vector3} from 'three';

test('one instanced light batch keeps independent HDR tints and levels',()=>{
 const b=maker(d=>({position:new Vector3(0,0,d),quaternion:new Quaternion()}),new Vector3());
 const lamps=[glow('#edf4f1',1.33),glow('#d6a355',.92),glow('#fff5d9',1.82)];
 for(const [i,mat]of lamps.entries())b.box(mat,i,2,8,.22,.031,.11);
 const {group,dispose}=b.finalize();
 try{
  assert.equal(group.children.length,1);
  const [m]=group.children,c=new Color();
  assert.equal(m.count,3);
  for(const [i,mat]of lamps.entries()){
   m.getColorAt(i,c);c.multiply(m.material.color);
   assert.ok(c.toArray().every((x,k)=>Math.abs(x-mat.color.toArray()[k])<1e-6));
  }
  assert.ok(c.r>1.8);
 }finally{dispose()}
});

test('platform lamp pools follow the axis of the physical fixture and die out without a stream seam',()=>{
 const hall=stationIrradiance('kendall'),cross=stationIrradiance('park');
 const off=hall.active(0,1.22,0);
 hall.practical(0,4.08,0,.21,4.70,{warm:true});
 cross.practical(0,4.08,0,.21,4.70,{axis:'cross'});
 const center=hall.active(0,1.22,0);
 assert.ok(center[0]>off[0]+.26&&center[2]<center[0]);
 assert.ok(hall.active(0,1.22,1.79)[1]>hall.active(1.79,1.22,0)[1]+.1);
 assert.ok(cross.active(1.79,1.22,0)[1]>cross.active(0,1.22,1.79)[1]+.08);
 // The sample tail vanishes on both sides of its radius and is stable
 // across bucket changes. Age wear at the boundary also varies smoothly.
 for(const at of [-13.4,-12.8,-6.4,6.4,12.8,13.4]){
  const a=hall.active(0,1.22,at-.001),b=hall.active(0,1.22,at+.001);
  assert.ok(a.every((x,i)=>Math.abs(x-b[i])<.003));
 }
 const top=deckEdgeShade(hall.active,1.22),nose=deckEdgeShade(hall.active,1.22,1);
 assert.ok(top(0,1.22,0)[1]>top(0,1.22,6)[1]+.23);
 const cuts=[1.22,1.15,1.02,.5].map(y=>nose(0,y,0)[1]);
 assert.ok(cuts.every((v,i)=>i===0||v<cuts[i-1]));
 assert.ok(cuts[0]<top(0,1.22,0)[1]);
 assert.ok(wallFoot(1.222,3.05,1.22)<.55&&wallFoot(1.89,3.05,1.22)>.84);
});

function stubDoc(t){
 const original=globalThis.document;
 globalThis.document={createElement:()=>{
  const node={width:0,height:0,pixels:null};
  const state={putImageData:image=>{node.pixels=image.data},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})};
  node.getContext=()=>new Proxy(state,{get:(p,k)=>p[k]??(()=>{})});
  return node;
 }};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
}
const pixel=(im,x,y)=>im.pixels[(y*im.width+x)*4];
test('authored tactile panel has 54 mm pitch, rounded crowns and locally worn shoulders',t=>{
 stubDoc(t);
 const m=surface('tactile','#e7bd32',.16,{vertexColors:true}),relief=m.bumpMap.image,paint=m.map.image;
 assert.ok(m.bumpScale<=.007&&relief.width===512&&paint.height===512);
 const row=Array.from({length:relief.width},(_,x)=>pixel(relief,x,0));
 let rows=0,tip=0;
 for(let x=0;x<row.length;x++){
  if(row[x]>158&&row[(row.length+x-1)%row.length]<=158)rows++;
  if(row[x]>158)tip++;
 }
 assert.equal(rows,9);
 assert.ok(tip/row.length>.37&&tip/row.length<.55);
 assert.ok(Math.max(...row)-Math.min(...row)>80);
 const shifts=Array.from({length:40},(_,i)=>pixel(paint,5+i*11,98));
 assert.ok(Math.max(...shifts)-Math.min(...shifts)>=32);
});

test('mineral and ceramic are procedural, leave the shared shape alone and have distinct roughness response',t=>{
 stubDoc(t);
 const granite=surface('graniteEdge','#a49986',.11,{vertexColors:true}),ceramic=surface('glaze','#e8dbad',.22,{vertexColors:true});
 assert.ok(granite.map.image.pixels&&ceramic.bumpMap.image.pixels);
 assert.ok(granite.roughness>ceramic.roughness);
 const p=(m)=>{const s={vertexShader:'#include <common>\n#include <begin_vertex>',
 fragmentShader:'#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>'};
 m.onBeforeCompile(s);return s;};
 const a=p(granite),b=p(ceramic);
 for(const rendered of [a,b]){
  assert.match(rendered.vertexShader,/instanceMatrix \* stationLocal/);
  assert.match(rendered.vertexShader,/modelMatrix \* stationLocal/);
  assert.doesNotMatch(rendered.vertexShader,/(^|\n)\s*transformed\.(x|y|z)\s*[+\-=]/);
  assert.match(rendered.fragmentShader,/totalEmissiveRadiance \*= vColor.rgb/);
  assert.match(rendered.fragmentShader,/roughnessFactor = clamp/);
 }
 assert.notEqual(granite.customProgramCacheKey(),ceramic.customProgramCacheKey());
 const m=surface('glaze','#696254',.13,{vertexColors:false});
 assert.ok(!p(m).fragmentShader.includes('stationPatina'));
});
