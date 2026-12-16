import * as T from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FLEET} from '../src/trainSpec.js';
import {railSheetProfile,installRailSheetFinish} from '../src/train-body-response.js';
const probe=()=>({uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>'});
function materials(){
 const shell=new T.MeshPhysicalMaterial();shell.onBeforeCompile=s=>s.uniforms.old={value:1};
 return {shell,glass:{userData:{wet:{value:0}}}};
}
test('meter-scale exterior finish covers the exact installed fleet, separate PCC and brushed steel profiles',()=>{
 for(const p of Object.values(FLEET))assert(railSheetProfile(p).every((x,i)=>Number.isFinite(x)&&x>0&&x<(i?2:.002)));
 assert(railSheetProfile(FLEET.pcc)[0]>railSheetProfile(FLEET.type9)[0]);
 assert(railSheetProfile(FLEET.red17)[1]>railSheetProfile(FLEET.red)[1]);
});
test('existing reflection shaders chain, wet uniform follows real vehicle update, Low avoids extra normal work',()=>{
 for(const detail of ['low','medium','high']){
  const m=materials();installRailSheetFinish(m,FLEET.red,detail,true);
  const s=probe();m.shell.onBeforeCompile(s);
  assert.equal(s.uniforms.old.value,1);
  assert.equal(s.uniforms.stockWeather,m.glass.userData.wet);
  assert(s.fragmentShader.includes('stockWetting'));
  assert.equal(s.fragmentShader.includes('sheetDet'),detail!=='low');
  if(detail==='low')assert(!s.fragmentShader.includes('float wash='));
 }
 const m=materials();installRailSheetFinish(m,FLEET.pcc,'medium',false);
 const s=probe();m.shell.onBeforeCompile(s);assert(!s.uniforms.stockFinish);
});

test('the finish has no shared exterior-enamel local names',()=>{
 const m=materials();m.exteriorColor=new T.MeshPhysicalMaterial();
 m.exteriorColor.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat drip=0.0;');};
 installRailSheetFinish(m,FLEET.type9,'high',true);
 const s=probe();m.exteriorColor.onBeforeCompile(s);
 assert.equal(s.fragmentShader.match(/float drip=/g)?.length,1);
 assert(s.fragmentShader.includes('float sheetDrip='));
});
