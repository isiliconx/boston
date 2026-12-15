import test from 'node:test';
import assert from 'node:assert/strict';
import {addKendallFrontages} from '../src/kendall-frontages.js';
import fs from 'node:fs';
const ctx={createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},getImageData(x,y,w,h){return this.createImageData(w,h)},createLinearGradient(){return {addColorStop(){}}},measureText(){return {width:0}}};
const context=new Proxy(ctx,{get:(t,k)=>t[k]??(()=>{})});
globalThis.document={createElement(){return {getContext:()=>context}}};
function trace(quality){
 const facades=[{x0:-36,x1:-10.4,z0:-43,z1:-13.97},{x0:36.03,x1:84.0,z0:-19.2,z1:-13.23,kind:1},{x0:-10.4,x1:2.48,z0:-43,z1:-35.82}];
 const plan={facades,worldY:(x,z)=>.55+x*.002+z*.003},before=JSON.stringify(facades);
 const boxes=[],plates=[],quads=[],materials=[];
 const kit={
   mat(name,color,roughness,opts){const m={name,color,roughness,...opts};materials.push(m);return m},
   box(...a){boxes.push(a)},plate(...a){plates.push(a)},quad(...a){quads.push(a)},label(text){return {text}}
 };
 addKendallFrontages({plan,kit,quality});
 assert.equal(JSON.stringify(plan.facades),before);
 assert.equal(Object.keys(plan).length,2);
 return {boxes,plates,quads,materials};
}
test('the podium and distinct eastern block leave the official plaza open',()=>{
 const {boxes,plates} = trace('medium');
 const bounds=boxes.filter(r=>r[0].includes('retained podium back'));
 assert.deepEqual(bounds.map(r=>r[4].toFixed(2)),['25.60','47.97','12.88']);
 assert(!bounds.some(([_n,x,_y,z,w])=>x-w*.5<31.5&&x+w*.5>6&&z>-43));
 assert.ok(boxes.some(r=>r[0].includes('concierge desk')));
 assert.ok(boxes.some(r=>r[0].includes('shelf volumes')));
 const clear=plates.filter(r=>r[0]==='Clear storefront insulated plate');
 assert.ok(clear.length>24);assert.ok(clear.every(r=>r[6].transparent&&!r[6].depthWrite));
 for(const [name,x,y,z,w,h,d] of boxes)assert.ok([x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0,name);
});
test('photo-backed nearby sites have their own masonry and frit patterns',()=>{
 const {boxes,quads,plates}=trace('medium');
 assert.ok(plates.some(r=>r[0]==='Characteristic punched window'));
 assert.ok(quads.filter(r=>r[0]==='Retained brick pier face').length>=40);
 assert.ok(boxes.filter(r=>r[0]==='314 Main folded warm vertical fin').length>=40);
 const verified=plates.filter(r=>r[0]==='Address acknowledged on south storefront').map(r=>r[6].text);
 assert.deepEqual(verified,['MIT MUSEUM','MIT WELCOME CENTER']);
});
test('glazing reduces sun hotspot, keeps environment response and bounds optional details',()=>{
 let medium=trace('medium'),low=trace('low');
 assert.ok(low.boxes.length<medium.boxes.length);
 const m=medium.materials.find(r=>r.name.includes('insulated clear vision'));
 const s={fragmentShader:'#include <lights_fragment_end>\n#include <opaque_fragment>'};
 m.onBeforeCompile(s);
 assert.match(s.fragmentShader,/directSpecular \*= \.15/);
 assert.match(s.fragmentShader,/indirectSpecular/);
 assert.match(s.fragmentShader,/diffuseColor.a \+= 0.35/);
 assert.ok(!fs.readFileSync('src/kendall-frontages.js','utf8').match(/\.(?:jpg|png|webp|avif)(?:['"\x60])/));
});
