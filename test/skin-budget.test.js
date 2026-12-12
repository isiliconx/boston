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
