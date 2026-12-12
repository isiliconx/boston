import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {streetWalk,createPedestrians} from '../../../src/city-pedestrians.js';
import {surveyedLights} from '../../../src/city-furniture.js';
import {streetLightIndex} from '../../../assets/city/lights-data.js';
import {missionChurchIds} from '../../../src/city-church.js';
import {addKendallTowers} from '../../../src/city-kendall.js';
import {MeshBatch} from '../../../src/city-geometry.js';
import {facadeCount} from '../../../src/city-materials.js';

test('both PDDL fixture inventories decode with valid local coordinates and types',()=>{
 const counts=[0,0,0];
 assert.equal(Object.keys(streetLightIndex).length,288);
 for(const key of Object.keys(streetLightIndex)){
  assert.match(key,/^-?\d+,-?\d+$/);
  for(const data of surveyedLights(key)){
   const [x,z,kind]=data;
   assert.ok(x>=0&&x<=384&&z>=0&&z<=384&&kind>=0&&kind<=2);
   counts[kind]++;
  }
 }
 assert.equal(counts[0],18210);
 assert.equal(counts[1]+counts[2],1491);
 assert.ok(counts[2]>=4);
 assert.equal(surveyedLights('foo'),null);
});

test('sidewalk movement does not cross an unavailable middle tread',()=>{
 let rows=streetWalk([0,0],[101,0],10,1,()=>.16,(x,z)=>z>5&&!(x>=38&&x<=54),793,2);
 assert.equal(rows.length,2);
 assert.ok(rows.every(({x,x1,y0,z})=>z>6&&y0===.16&&!(x<54&&x1>38)));
 assert.equal(streetWalk([0,0],[9,4],10,-1,()=>0,()=>true,8123,1).length,0);
});

test('walker instance matrices advance, avoid close eye intrusion and respect low detail',()=>{
 const group=new T.Group(),people=createPedestrians(group),tiles=[];
 for(let k=0;k<18;k++){
  const walkers=streetWalk([0,1.8*k],[110,1.8*k],5.1,1,()=>.12,()=>true,1962+k,2);
  tiles.push({g:new T.Group(),walkers});
 }
 const eye=new T.Vector3(48,2,0);
 people.update(eye,20.65,tiles,0,0,'medium',1);
 const mesh=group.children[0],mat=Array.from(mesh.instanceMatrix.array.slice(0,16));
 assert.ok(people.stats()>0&&people.stats()<=10);
 assert.ok(mesh.count>0);
 assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
 people.update(eye,21.31,tiles,0,0,'medium',1);
 assert.notDeepEqual(Array.from(mesh.instanceMatrix.array.slice(0,16)),mat);
 people.update(eye,21.53,tiles,0,0,'low',1);
 assert.equal(people.stats(),0);assert.equal(mesh.visible,false);
 people.dispose();assert.equal(group.children.length,0);
});

test('new landmark footprints and skyline mesh batches are nondegenerate',()=>{
 assert.equal(new Set(missionChurchIds).size,9);
 const batches=Object.fromEntries(['trim','roof','retail','towerlight',...Array.from({length:facadeCount},(_,i)=>'f'+i)].map(k=>[k,new MeshBatch()]));
 assert.equal(addKendallTowers(batches,(lon,lat)=>({x:(lon+71.06)*82200,z:(42.356-lat)*111100}),()=>0),3);
 for(const k of ['roof','trim','f15','f16','f17']){
  const b=batches[k];
  assert.ok(b.size>=12);
  const mesh=b.geometry();
  assert.ok(mesh.boundingSphere.radius>10&&mesh.boundingSphere.radius<200);
  assert.ok(mesh.attributes.position.array.every(Number.isFinite));
  mesh.dispose();
 }
});
