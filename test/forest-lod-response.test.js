import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createTrees} from '../src/city-trees.js';
import {createWoodlands} from '../src/city-woodland.js';

// Color and normal response can be audited without allocating a WebGL
// context; the unbundled path uses the original procedural canvas atlases.
function withCanvas(fn){
  const oldD=globalThis.document,oldC=globalThis.CanvasRenderingContext2D,noOp=()=>{};
  globalThis.document={createElement(){return {getContext(){
    return new Proxy({}, {get:(o,k)=>o[k]??noOp});
  }}}};
  globalThis.CanvasRenderingContext2D=class{};
  try {return fn()}
  finally{
    if(oldD===undefined)delete globalThis.document;else globalThis.document=oldD;
    if(oldC===undefined)delete globalThis.CanvasRenderingContext2D;else globalThis.CanvasRenderingContext2D=oldC;
  }
}
function shaderOf(m,kind){
  const x=T.ShaderLib[kind];
  const s={vertexShader:x.vertexShader,fragmentShader:x.fragmentShader,uniforms:{}};
  m.onBeforeCompile(s);
  return s;
}

test('survey tree LOD keeps existing planes, coverage and seasonal uniforms',()=>withCanvas(()=>{
  const near=new T.Group(),mid=new T.Group(),far=new T.Group();
  const kit=createTrees(),spec=[[-2,3,14,322,0,3.9]];
  try {
    kit.add(near,spec,'near',true);kit.add(mid,spec,'mid',true);kit.add(far,spec,'far');
    assert.deepEqual([near.children.length,mid.children.length,far.children.length],[2,2,1]);
    const [fine,medium,coarse]=[near,mid,far].map(x=>x.children.at(-1));
    assert.deepEqual([fine.count,medium.count,coarse.count],[12,4,2]);
    assert.equal(medium.material,coarse.material);
    assert.notEqual(medium.material,fine.material);
    for(const o of [fine,medium,coarse]){
      assert.equal(o.geometry.index.count,6);
      assert.equal(o.material.alphaTest,.37);
      assert.equal(o.material.depthWrite,true);
      assert.equal(o.material.transparent,false);
    }
    const [s,m]=[fine,medium].map(x=>shaderOf(x.material,'standard'));
    assert.equal(s.uniforms.leafAmount,m.uniforms.leafAmount);
    assert.equal(s.uniforms.leafAutumn,m.uniforms.leafAutumn);
    kit.update(181);assert.equal(s.uniforms.leafAmount.value,1);
    kit.update(344);assert.equal(s.uniforms.leafAmount.value,0);
    kit.update(291);assert(s.uniforms.leafAutumn.value>.7);
  }finally{kit.dispose()}
}));

test('regional woodland maintains crossed geometry and follows scene light',()=>withCanvas(()=>{
  const kit=createWoodlands(),group=new T.Group();
  try{
    const mesh=kit.add(group,[{x:1,z:2,y:3,height:13,width:5,seed:873}]);
    assert.equal(group.children.length,1);
    assert.equal(mesh.geometry.attributes.position.count,8);
    assert.equal(mesh.geometry.index.count,12);
    const {crownFacing:axis,position}=mesh.geometry.attributes;
    assert.equal(axis.array.BYTES_PER_ELEMENT,2);
    for(let j=0;j<axis.count;j++)assert.ok(Math.abs(Math.hypot(axis.getX(j),axis.getY(j))-1)<.0001);
    assert.ok(Math.abs(axis.getX(0)*axis.getX(4)+axis.getY(0)*axis.getY(4))<.0001);
    assert.equal(position.getY(0),Math.fround(3-.67));
    assert.equal(position.getY(2),16);
    assert.equal(mesh.material.alphaTest,.127);
    const {uniforms:u}=shaderOf(mesh.material,'basic');
    const scene=new T.Scene(),w=new T.Vector3(-3,3,2).normalize();
    scene.userData.citySky={solar:{value:w},weather:{value:.65}};
    mesh.material.onBeforeRender(null,scene);
    assert.deepEqual(u.crownSun.value.toArray(),w.toArray());
    assert.equal(u.crownOvercast.value,.65);
    kit.update(181,0,0);
    assert.equal(u.leafCalendar.value,1);
    assert(u.leafSun.value<1&&u.leafSun.value>.75);
    kit.update(340,1,1);
    assert.equal(u.leafCalendar.value,0);
    assert(u.leafSun.value<.1);
  }finally{kit.dispose()}
}));
