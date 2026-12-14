import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone,Group,SkinnedMesh,Skeleton,PerspectiveCamera,Matrix4} from 'three';
import {sharePoseMatrices,PeopleFrustum} from '../src/skin-budget.js';

test('one pose texture per compatible bone layout; clones maintain independent poses',()=>{
 const g=new Group(),a=new Bone(),b=new Bone(),c=new Bone();
 const part=(rig,inverses)=>{
  const o=new SkinnedMesh();
  o.skeleton=new Skeleton(rig,inverses);o.skeleton.computeBoneTexture();
  g.add(o);return o;
 };
 const p=part([a,b]),q=part([a,b]),r=part([a,c]),s=part([a,b],[new Matrix4(),new Matrix4().makeTranslation(.1,.2,.3)]);
 let disposed=false;
 q.skeleton.boneTexture.addEventListener('dispose',()=>disposed=true);
 const set=sharePoseMatrices(g);
 assert.equal(set.size,3);assert.ok(disposed);
 assert.equal(p.skeleton,q.skeleton);assert.notEqual(p.skeleton,r.skeleton);assert.notEqual(p.skeleton,s.skeleton);
 const other=new Group(),t=part([new Bone(),new Bone()]);other.add(t);
 assert.equal(sharePoseMatrices(other).size,1);assert.notEqual(t.skeleton,p.skeleton);
 for(const o of [...set,t.skeleton])o.dispose();
});

test('visibility culling is temporary, ignores body pose and does not unhide old actors',()=>{
 const camera=new PerspectiveCamera(60,1,.04,450),guard=new PeopleFrustum();
 camera.position.set(0,1.6,0);
 const a=new Group(),b=new Group(),c=new Group(),e=new Group();
 a.position.z=-5;b.position.z=4;c.position.z=-3;c.visible=false;e.position.z=0;
 guard.begin(camera,[{root:a},{root:b}],[{actor:{root:c}},{actor:{root:e}}]);
 assert.deepEqual([a.visible,b.visible,c.visible,e.visible],[true,false,false,true]);
 guard.end();assert.deepEqual([a.visible,b.visible,c.visible,e.visible],[true,true,false,true]);
 camera.rotation.y=Math.PI;
 guard.begin(camera,[{root:a}],[{actor:{root:b}},{actor:{root:c}}]);
 assert.deepEqual([a.visible,b.visible,c.visible],[false,true,false]);
 guard.end();assert.deepEqual([a.visible,b.visible,c.visible],[true,true,false]);
});

test('preparing both walker detail levels retains shaders, not a second cast or a modified donor',async()=>{
 const {PedestrianPrograms,pedestrianStyles}=await import('../src/people-rig.js');
 const {peopleModels}=await import('../src/people-assets.js');
 const {MeshStandardMaterial}=await import('three');
 const scene=new Group(),mesh=new SkinnedMesh(),source=new MeshStandardMaterial();
 source.name='Passenger face';mesh.material=source;scene.add(mesh);
 const map=peopleModels(),programs=new PedestrianPrograms(),style=pedestrianStyles[0];
 assert.deepEqual(programs.samples(style,'platform-tunnel','near'),[]);
 const near=style.id+'/near',far=style.id+'/far';
 let carried=0,disposed=0;
 source.addEventListener('dispose',()=>carried++);
 try{
  map.set(near,{scene});map.set(far,{scene});
  const a=programs.samples(style,'platform-tunnel','near'),b=programs.samples(style,'platform-tunnel','far');
  assert.equal(a.length,1);assert.equal(b.length,1);
  assert.equal(a,programs.samples(style,'platform-tunnel','near'));
  for(const [prepared] of [a,b]){
   assert(prepared.isSkinnedMesh);
   assert.equal(prepared.geometry,mesh.geometry);
   assert.notEqual(prepared.material,source);
   assert.match(prepared.material.customProgramCacheKey(),/rider-coverage/);
   prepared.material.addEventListener('dispose',()=>disposed++);
  }
  assert.equal(mesh.material,source);assert.equal(scene.children.length,1);
  assert.equal(scene.children[0],mesh);
 }finally{
  programs.dispose();programs.dispose();
  map.delete(near);map.delete(far);
 }
 assert.deepEqual([disposed,carried],[2,0]);source.dispose();mesh.geometry.dispose();
});

test('a short stop and a reversing sidestep never strand an ankle on the previous heading',async()=>{
 const {attachGait}=await import('../src/people-gait.js');
 const add=(parent,name,x,y)=>{
  const bone=new Bone();bone.name=name;bone.position.set(x,y,0);parent.add(bone);return bone;
 };
 for(const fps of [15,24,30,60]){
  const visual=new Group(),rig=new Group();visual.add(rig);
  const hips=add(rig,'pelvis',0,.96),feet=[];
  for(const [name,x]of [['l',.09],['r',-.09]]){
   const thigh=add(hips,'thigh_'+name,x,0);
   const shin=add(thigh,'calf_'+name,0,-.43);
   feet.push(add(shin,'foot_'+name,0,-.44));
  }
  const gait=attachGait(visual,rig,1.8,null),dt=1/fps;
  let min=Infinity,high=0;
  const step=(walk,speed,angle)=>{
   visual.rotation.y=angle;
   visual.position.z+=Math.cos(angle)*speed*dt;
   gait(dt,{walk,idle:!walk,speed,shortStep:angle>0});
   min=Math.min(min,hips.position.y);high=Math.max(high,hips.position.y);
   for(const f of feet){
    const q=f.getWorldPosition(f.position.clone());
    assert.ok(Number.isFinite(q.x+q.y+q.z));
   }
  };
  for(let n=0;n<fps;n++)step(true,1.09,0);
  const pivot=Math.floor(.2*fps);
  for(let n=1;n<=pivot;n++)step(false,0,Math.PI*n/pivot);
  for(let n=0;n<fps;n++)step(true,.91,Math.PI);
  assert.ok(min>.83&&high<1.02,'hip height at '+fps+' Hz: '+min+'–'+high);
 }
});
