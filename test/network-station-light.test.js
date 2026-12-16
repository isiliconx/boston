import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stationIrradiance} from '../src/station-irradiance.js';
test('local specular slots select oriented stationary fixtures, never a fake viewer-attached source',()=>{
 const s=stationIrradiance('central');
 s.practical(0,4,0,.26,2.6);
 s.practical(1,4,8,.27,2.8,{axis:'cross',warm:true,power:1.3});
 s.practical(4,3,5,.24,1.6,{wallSide:1});
 assert.deepEqual(s.nearby(4,3).map(p=>[p.d,p.axis,p.warm]),[[8,'cross',true],[0,'long',false]]);
 assert.equal(s.nearby(4,1)[0],s.nearby(5,1)[0]);
 assert.deepEqual(s.nearby(38,2),[]);
});
test('enclosure reflectance changes nearby bounce only, with bounded energy on all faces',()=>{
 const wood=stationIrradiance('old',{reflectance:.24}),plaster=stationIrradiance('old',{reflectance:.67});
 for(const s of [wood,plaster])for(const d of [-3,3,9])s.practical(0,3.5,d,.25,2.8,{warm:d===3});
 for(const role of ['roof','floor','wall']){
  const x=role==='wall'?2.5:0,y=role==='roof'?4.2:role==='wall'?2.0:1.22;
  const vals=[wood,plaster].map(s=>s.active(x,y,3,{role,side:1}));
  assert(vals[1].every((v,i)=>v>vals[0][i]+.001&&v<=1.64));
  assert.deepEqual(wood.active(x,y,40,{role,side:1}),plaster.active(x,y,40,{role,side:1}));
 }
});
