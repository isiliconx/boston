import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {buildRiverTowers,reflectRiverTowers,RIVER_TOWER_IDS} from '../../../src/city-river-towers.js';
import {createRiverfront,RIVERFRONT_IDS} from '../../../src/city-riverfront.js';
import {getTerrain} from '../../../src/city-terrain.js';
import {Y,pointIn,unpack} from '../../../src/city-geometry.js';

const read=(file)=>JSON.parse(readFileSync(new URL('../../../data/'+file+'.json',import.meta.url),'utf8'));
const data=read('city-world'),terrain=read('city-terrain');
const ground=(x,z)=>getTerrain(terrain,x,z);
const finiteGeometry=o=>o.geometry&&['position','normal','uv'].every(c=>o.geometry.getAttribute(c).array.every(Number.isFinite));
const size=data.tileSize;
const water=(x,z)=>{
 const i=Math.floor(x/size),j=Math.floor(z/size),a=x-i*size,b=z-j*size;
 return (data.tiles[[i,j].join(',')]?.w??[]).map(p=>unpack(p,data.scale)).some(([p,...holes])=>pointIn(a,b,p)&&holes.every(k=>!pointIn(a,b,k)));
};
test('ten surveyed river towers share their complete, finite source footprints with water reflection',()=>{
 const towers=buildRiverTowers(data,ground),seen=new Set(),proxies=[];
 assert.equal(towers.count,10);
 assert.equal(towers.group.children.length,2);
 assert.ok(towers.group.children.every(finiteGeometry));
 assert.ok(towers.group.children.reduce((n,o)=>n+o.geometry.index.count/3,0)<3000);
 const walls=towers.group.children[0].geometry;
 assert.equal(walls.getAttribute('towerMeta').count,walls.getAttribute('position').count);
 reflectRiverTowers(data,ground,(_k,r,y,top,_col,id)=>{
  assert.ok(r[0].length>=3&&r.flat(2).every(Number.isFinite)&&top>y);
  seen.add(id);proxies.push(id);
 });
 assert.deepEqual(seen,RIVER_TOWER_IDS);assert.equal(proxies.length,22);
 towers.dispose();
});
test('park benches, lamps, shoreline geology and model architecture remain compact; foliage roots never float',()=>{
 const c=new T.MeshStandardMaterial(),mats=Object.fromEntries(['bank','roof','trim','bulbs','paving'].map(k=>[k,c]));
 const trees=[];
 const strip=createRiverfront(data,ground,{add:(_g,rows)=>trees.push(...rows)},mats);
 assert.equal(RIVERFRONT_IDS.size,5);
 assert.ok(trees.length>=12);
 for(const [x,z,h,_seed,y] of trees){
  assert.ok(h>4&&y>Y.water+.13);
  assert.equal(water(x,z),false,`floating crown rooted at ${x}, ${z}`);
 }
 assert.ok(strip.group.children.every(finiteGeometry));
 assert.ok(strip.triangles>=11000&&strip.triangles<27500);
 strip.update({x:-1100,z:-85});assert.equal(strip.group.visible,true);
 strip.update({x:-8000,z:4000});assert.equal(strip.group.visible,false);
 strip.dispose();c.dispose();
});
