
import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,DirectionalLight,Group,Object3D,Scene,Vector3,MeshPhysicalMaterial,ShaderLib} from 'three';
import {personShadow} from '../src/people-shadow.js';
import {posturePhrase} from '../src/people-idle.js';
import {groundedFinish,skinBalance} from '../src/people-finish.js';
import {makeWornBag} from '../src/people-bags.js';

const fixture=()=>{
 const root=new Group(),rig=new Group();root.add(rig);
 const joints={pelvis:[0,.93,0],spine_03:[0,1.43,.01],head:[0,1.58,.03],
  upperarm_l:[-.20,1.40,0],lowerarm_l:[-.26,1.13,.07],hand_l:[-.26,.99,.11],
  upperarm_r:[.2,1.40,.014],lowerarm_r:[.24,1.14,-.07],hand_r:[.26,.96,-.093],
  thigh_l:[-.092,.88,-.08],calf_l:[-.12,.44,.16],foot_l:[-.13,.068,.24],
  thigh_r:[.091,.88,.08],calf_r:[.109,.43,-.134],foot_r:[.11,.18,-.241]};
 for(const [name,p]of Object.entries(joints)){const o=new Object3D();o.name=name;o.position.set(...p);rig.add(o);}
 const shadow=personShadow(root);shadow.attach(rig);
 const mesh=root.getObjectByName('Animated rider ground contact');
 return {root,rig,shadow,mesh};
};

test('shoe contacts follow feet, high foot fades and sun is projected onto the opposite side',()=>{
 const {root,rig,shadow,mesh}=fixture();
 root.position.set(10,2,1);root.updateMatrixWorld(true);
 const sun=new Vector3(-.64,.69,.34).normalize();
 shadow.update({sun,sunAmount:1});
 const get=key=>mesh.material.uniforms[key].value;
 assert(mesh.visible);
 assert(get('jointA')[2].x>.98);
 assert(get('nearFoot')[0].y>get('nearFoot')[1].y+.42);
 assert(get('nearFoot')[0].z>0);
 assert(get('nearFoot')[0].x<0);
 assert(get('direct')>.4);
 assert(get('nearFoot')[0].y>.24);
 assert(get('nearFoot')[0].y<.31);
 assert(get('nearFoot')[0].x<get('nearFoot')[1].x);
 assert(get('extent').z>=get('jointA')[2].x+.11);
 assert(get('nearFoot')[0].toArray()[2]>get('nearFoot')[1].toArray()[2]);
 const l=rig.getObjectByName('foot_l');l.position.x-=.20;root.updateMatrixWorld(true);
 shadow.update({lighting:'platform-tunnel',sun,sunAmount:1,contactGround(p){p.y=2+(p.x-10)*.14;return p}});
 assert.equal(get('direct'),0);
 assert(get('ambient')>.6);
 assert(get('nearFoot')[0].x<-.30);
 let Y=mesh.geometry.attributes.position.array.filter((_,i)=>i%3===1);
 assert(Math.max(...Y)-Math.min(...Y)>.1);
 shadow.mask(.25);assert.equal(get('mask'),.25);
 shadow.dispose();assert.equal(mesh.parent,null);
});

test('landmark shadows pick up the actual sun direction but fall back to ambient under heavy cloud',()=>{
 const {root,shadow,mesh}=fixture(),scene=new Scene(),street=new Group(),sun=new DirectionalLight(0xffeac5,2.9);
 street.position.set(147,3,-21);street.rotation.y=.44;
 scene.add(street,sun,sun.target);street.add(root);
 sun.position.copy(street.position).add(new Vector3(-5,6,2));sun.target.position.copy(street.position);
 const ground=p=>{p.y=3;return p;};
 scene.updateMatrixWorld(true);shadow.update({contactGround:ground});
 const U=mesh.material.uniforms;
 assert(U.direct.value>.35);assert(U.jointA.value[2].x>.9);
 const contacts=U.nearFoot.value.map(p=>p.toArray());
 sun.intensity=.13;shadow.update({contactGround:ground});
 assert.equal(U.direct.value,0);
 assert.deepEqual(contacts,U.nearFoot.value.map(p=>p.toArray()));
 assert(U.ambient.value>.5);
 shadow.dispose();sun.dispose();
});

test('posture gestures are bounded and continuous; no wander during door, step, reduced-motion or fixed-grip poses',()=>{
 for(const config of [{},{walking:true},{reading:true},{seated:true},{locked:true},{still:true}]){
  let last=posturePhrase(0,3.53,config),scopes=new Set();
  for(let t=.04;t<90;t+=.04){
   const p=posturePhrase(t,3.53,config);scopes.add(p.yaw.toFixed(3));
   assert(Math.abs(p.yaw-last.yaw)<.075);
   assert(Math.abs(p.weight)<.033);assert(Math.abs(p.pitch)<.071);
   if(config.locked||config.still)assert.deepEqual(Object.values(p),[0,0,0,0,0]);
   last=p;
  }
  if(!config.locked&&!config.still)assert(scopes.size>10);
 }
});

test('skin retints remain separated without multiplying away most donor reflectance',()=>{
 const shades=[0x786450,0xc39877,0xb79979].map(tint=>{
  const m=new MeshPhysicalMaterial();skinBalance(m,tint);
  const y=c=>c.r*.2126+c.g*.7152+c.b*.0722,donor=new Color(tint);
  assert(y(m.color)>y(donor)&&y(m.color)<1.55*y(donor));
  assert(m.color.r>m.color.g&&m.color.g>m.color.b);
  const c=m.color.toArray();m.dispose();return c;
 });
 assert(Math.hypot(...shades[0].map((c,i)=>c-shades[1][i]))>.08);
});

test('a canvas tote follows its wrist and does not put backpack straps over the chest',()=>{
 const {root,rig,shadow}=fixture(),spine=rig.getObjectByName('spine_03'),style={id:'harper',height:1.67,bag:0x403f3a};
 const tote=makeWornBag(root,spine,rig,style,'tote');
 assert.equal(tote.kind,'tote');assert(tote.mesh.visible);
 assert.equal(tote.mesh.name,'Shoulder-free canvas tote');
 const center=tote.mesh.position.clone(),hand=rig.getObjectByName(tote.handSide===1?'hand_l':'hand_r');
 hand.position.z+=.21;root.updateMatrixWorld(true);tote.update();
 assert(Math.abs(tote.mesh.position.z-center.z-.21)<1e-8);
 tote.update({seated:true});assert(!tote.mesh.visible);
 tote.update({seated:true,floor:true});assert(tote.mesh.visible);
 shadow.dispose();
});

test('rider fabric keeps its fine and far responses in one program per recipe',()=>{
 const compile=(name,kind,near,priorKey)=>{
  const m=new MeshPhysicalMaterial();
  m.name=name;
  if(priorKey){
   m.customProgramCacheKey=()=>priorKey;
   m.onBeforeCompile=sh=>{sh.uniforms.donor={value:7};};
  }
  groundedFinish(m,kind,{near});
  const {vertexShader,fragmentShader}=ShaderLib.physical;
  const sh={vertexShader,fragmentShader,uniforms:{}};
  m.onBeforeCompile(sh,null);
  return {key:m.customProgramCacheKey(),sh,m};
 };
 const tail=compile('original tailored business fabric','cloth',true);
 const knit=compile('original top','cloth',false);
 const leatherFine=compile('anatomical body.shoes01','shoe',true);
 const leatherFar=compile('anatomical body.shoes01','shoe',false);
 try{
  const pairs=[[tail,knit],[leatherFine,leatherFar]];
  for(const [a,b] of pairs){
   assert.equal(a.key,b.key);
   assert.equal(a.sh.vertexShader,b.sh.vertexShader);
   assert.equal(a.sh.fragmentShader,b.sh.fragmentShader);
   assert.notEqual(a.sh.uniforms.fabricDetail,b.sh.uniforms.fabricDetail);
   assert.equal(a.sh.uniforms.fabricDetail.value,1);
   assert.equal(b.sh.uniforms.fabricDetail.value,0);
   assert.match(a.sh.fragmentShader,/if\(fabricDetail>\.5\)/);
   assert(a.sh.fragmentShader.includes('weaveBand=(w*.57+repeat*.34+weavePatch*.18)*unit;'));
   assert(a.sh.fragmentShader.includes('weaveBand=(weavePatch-.5)*unit*.25;'));
  }
  assert.notEqual(leatherFine.key,tail.key);
  assert.deepEqual(tail.sh.uniforms.fabricScale.value.toArray(),[109,142,.065]);
  assert.deepEqual(knit.sh.uniforms.fabricScale.value.toArray(),[116,106,.086]);
  assert.deepEqual(leatherFine.sh.uniforms.fabricScale.value.toArray(),[99,154,.095]);
  assert.deepEqual([tail.m.roughness,knit.m.roughness,leatherFine.m.roughness],[.78,.88,.72]);
  assert(tail.sh.fragmentShader.includes('softThreads'));
  assert(!leatherFine.sh.fragmentShader.includes('softThreads'));
  const prior=compile('original tailored business fabric','cloth',true,'donor-cloth');
  assert.equal(prior.key,'donor-cloth/rider-finish-fabric-v2');
  assert.equal(prior.sh.uniforms.donor.value,7);
  prior.m.dispose();
 }finally{
  for(const {m} of [tail,knit,leatherFine,leatherFar])m.dispose();
 }
});
