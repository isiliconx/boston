import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {leafCluster} from '../src/forest-appearance.js';
import {urbanPlanting} from '../src/landmark-trees.js';

test('each curved leaf card is wholly inside its texture quadrant and keeps finite normals',()=>{
 for(let i=0;i<4;i++){
  for(const detail of [false,true]){
   const g=leafCluster(i,detail),uv=g.getAttribute('uv');
   for(let j=0;j<uv.count;j++){
    assert(uv.getX(j)>(i%2)*.5&&uv.getX(j)<(1+i%2)*.5);
    assert(uv.getY(j)>(1-(i>>1))*.5&&uv.getY(j)<(2-(i>>1))*.5);
   }
   assert.equal(g.index.count,detail?12:6);
   assert([...g.getAttribute('normal').array].every(Number.isFinite));
   g.dispose();
  }
 }
});

function make(quality){
 const rows=[],geometries=new Map(),mats=new Set();
 const k=urbanPlanting({quality,
  held(key,fn){if(!geometries.has(key))geometries.set(key,fn());return geometries.get(key)},
  batch(g,m,x,y,z,w,h,d,turn){
   assert(m.isMaterial);assert([x,y,z,w,h,d].every(Number.isFinite));
   assert(w>0&&h>0&&d>0);
   const q=turn?.isQuaternion?turn.toArray():[turn];
   if(q.length===4)assert(Math.abs(Math.hypot(...q)-1)<1e-5);
   assert([...g.getAttribute('position').array].every(Number.isFinite));
   mats.add(m);rows.push([g.getAttribute('position').count,...[x,y,z,w,h,d,...q].map(x=>+x.toFixed(7))])
  }
 });
 k.update();
 k.tree(4,-.5,-3,13,139);
 k.tree(7,.83,14,9,207);
 k.tree(-2,-1,-14,1.31,900);
 k.update(297,30.4);
 for(const m of mats)m.dispose();
 for(const g of geometries.values())g.dispose();
 return rows;
}

test('urban elms keep deterministic transforms and cap street geometry by quality',()=>{
 const runs=['low','medium','high'].map(q=>make(q));
 for(const [i,q] of ['low','medium','high'].entries()){
  assert.deepEqual(runs[i],make(q));
  assert(runs[i].length>0&&runs[i].length<650);
 }
 assert(runs[0].length<runs[1].length&&runs[1].length<runs[2].length);
});

test('no WebGL or DOM is needed to construct fallback vegetation for audit fixtures',()=>{
 assert.equal(typeof document,'undefined');
 const calls=[];
 const kit=urbanPlanting({
  held:(_key,f)=>f(),
  batch:(g,m,x,y,z,...dims)=>calls.push({g,m,y}),
  quality:'low'
 });
 kit.tree(0,.18,-4,8,71);
 assert(calls.length>5);
 assert(calls.some(q=>q.y===.18&&q.g.getAttribute('uv')));
 for(const obj of calls){obj.g.dispose();obj.m.dispose();}
});

test('all vegetation maps are embedded WebP assets within the offline budget',async ()=>{
 const {materialAssets}=await import('../tools/material-assets.mjs');
 const wanted=['bark','bark_normal','broadleaf','sod','sod_normal','floor_litter'];
 let sum=0;
 for(const id of wanted){
  const src=materialAssets['forest_'+id];
  assert(src?.startsWith('data:image/webp;base64,'));
  const data=Buffer.from(src.split(',')[1],'base64');
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  sum+=data.length;
 }
 assert(sum>.5e6&&sum<1.4e6);
});
