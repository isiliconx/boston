import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {roofSurvey,solarShelter,skyAccess} from '../src/street-horizon.js';
import {streetContact} from '../src/street-contact.js';
import {meterStep} from '../src/photometry.js';
import {snapSolarTarget} from '../src/atmosphere.js';
import {streetLight} from '../src/street-light.js';
import {readFileSync} from 'node:fs';

const vec=(...a)=>new T.Vector3(...a);
function district(){
 const group=new T.Group(),box=(x,y,z,w,h,d,material={})=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial(material));
  o.position.set(x,y,z);group.add(o);
 };
 // A ground-floor opening, opaque tower east and a glass roof west.
 box(20,14,0,8,28,22);
 box(-23,4,0,7,.11,13,{transparent:true,opacity:.3});
 box(0,-.01,0,70,.12,70);
 box(-14,7.85,37,.81,.26,.26);
 const inst=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),1);
 inst.setMatrixAt(0,new T.Matrix4().makeScale(9,72,14).setPosition(0,36,58));group.add(inst);
 return group;
}
const sample=(f,x,z)=>Math.floor((z-f.back)/f.step)*f.n+Math.floor((x-f.left)/f.step);
const top=(f,x,z)=>f.roof[(Math.floor((z-f.back)/f.step)+f.pad)*f.row+Math.floor((x-f.left)/f.step)+f.pad];

test('local roof raster is invariant to the rotation and translation of an MBTA exit shaft',()=>{
 const group=district(),a=roofSurvey(group,'state');
 group.position.set(-176,16.4,257.4);group.rotation.y=-1.891;
 const b=roofSurvey(group,'state');
 for(const f of [a,b]){
  assert.equal(top(f,20,0),28);
  assert.equal(top(f,0,58),72);
  assert.equal(top(f,-23,0),0);
  assert.equal(top(f,0,0),0);
  assert.equal(top(f,-14,37),0);
 }
});
test('roof horizon preserves the open sky and admits more sky on high floors',()=>{
 const f=roofSurvey(district(),'state'),u=skyAccess(f);
 assert.equal(u[4*sample(f,-145,-140)],255);
 const tower=4*sample(f,14,0);
 assert.ok(u[tower]<190);
 assert.ok(u[tower+1]>u[tower]);
 assert.ok(u[tower+2]>u[tower+1]);
 assert.equal(u[4*sample(f,20,0)+3],28);
});
test('sun sweep changes sides with direction and drops quickly with elevation',()=>{
 const f=roofSurvey(district(),'state'),map=new Uint8Array(f.n*f.n);
 for(const [dir,shade,light]of [[1,11,31],[-1,31,11]]){
  solarShelter(f,vec(dir,.5,0).normalize(),map);
  const high=map[sample(f,shade,0)];
  assert.ok(high>22&&high<=27,high);
  assert.equal(map[sample(f,light,0)],0);
  solarShelter(f,vec(dir,8,0).normalize(),map);
  assert.equal(map[sample(f,shade,0)],0);
 }
 solarShelter(f,vec(0,.62,1).normalize(),map);
 assert.ok(map[sample(f,0,8)]>=43);
 solarShelter(f,vec(1,1,1).normalize(),map);
 assert.ok(map[sample(f,13,-6)]>20);
 solarShelter(f,vec(1,-.5,0),map);
 assert(!map.some(x=>x>0));
});
test('contact follows the actual grade, not a screen-space blob behind distant silhouettes',()=>{
 const c=streetContact('state');
 c.face(vec(2,.02,3),vec(2,.02,10),vec(2,11,3));
 c.face(vec(4,4,3),vec(4,4,10),vec(4,11,3));
 c.post(new T.Matrix4().makeScale(.29,2,.29).setPosition(11,1,2));
 const r=c.finish();
 const at=(x,z)=>r.data[2*(Math.round((z-r.back)/r.step)*r.w+Math.round((x-r.left)/r.step))];
 assert.ok(at(2,5)>150&&at(11,2)>130);
 assert.ok(at(2.55,5)>0&&at(2.55,5)<at(2,5));
 assert.equal(at(4,5),0);
 assert.equal(at(-10,8),0);
});
test('a stationary daytime footprint is camera independent and never covers exposed sky with unknown terrain',()=>{
 const field=streetLight(district(),'state','low',null);
 field.update({sun:vec(1,.5,0).normalize(),time:4,night:0,weather:'clear'});
 assert.equal(field.directLight(11,1,0),0);
 assert.equal(field.directLight(11,34,0),1);
 assert.equal(field.directLight(-1400,1,0),1);
 field.update({sun:vec(-1,.5,0).normalize(),time:5,night:0,weather:'clear'});
 assert.equal(field.directLight(11,1,0),1);
 field.dispose();
});
test('the shadow target moves in texels, without steering the light away from the real sun',()=>{
 const sun=new T.DirectionalLight(0xffffff),origin=vec(395.4,-20,-186),solar=vec(-.52,.61,.58).normalize();
 sun.shadow.mapSize.setScalar(2048);
 Object.assign(sun.shadow.camera,{left:-64,right:64,near:.7,far:582});
 snapSolarTarget(sun,origin,solar);
 const x=vec().crossVectors(vec(0,1,0),solar).normalize(),y=vec().crossVectors(solar,x);
 for(const axis of [x,y]){
  const p=sun.target.position.dot(axis)/.0625;
  assert.ok(Math.abs(Math.round(p)-p)<1.e-9);
 }
 assert.ok(origin.distanceTo(sun.target.position)<.045);
 assert.ok(sun.position.clone().sub(sun.target.position).normalize().distanceTo(solar)<1.e-8);
});
test('meter history is tied to simulation time, reset on a cut and frozen at pause',()=>{
 assert.equal(meterStep(NaN,17),-1);
 assert.equal(meterStep(17,17),0);
 assert.equal(meterStep(17.5,17),-1);
 assert.equal(meterStep(17,22),-1);
 assert.equal(meterStep(17,18),.33);
 assert.ok(Math.abs(meterStep(17,17+1/60)-1/60)<1.e-6);
});
test('each new masonry scan ships with its own OpenGL normal and occlusion/roughness channels',()=>{
 for(const name of ['waterfront','meetinghouse','harborwalk','slabs'])for(const suffix of ['','_n','_arm']){
  const file=readFileSync('assets/materials/street_'+name+suffix+'.webp');
  assert.equal(file.subarray(8,12).toString(),'WEBP');
 }
});
