import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MeshBatch,polygonArea,unpack} from '../src/city-geometry.js';
import {BU_CENTRAL_ROOF_ID,buCentralSegments,addBUCentralArchitecture,addBUCentralFrontage} from '../src/city-bu-central.js';

const data=JSON.parse(readFileSync(new URL('../data/city-world.json',import.meta.url),'utf8'));
const key='-11,1',record=data.tiles[key].b.find(r=>r[3]===BU_CENTRAL_ROOF_ID);
const [x,z]=key.split(',').map(n=>+n*data.tileSize);
const shape=unpack(record[4],data.scale).map(s=>s.map(([a,b])=>[a+x,b+z]));
const batches=()=>Object.fromEntries(['trim','bank','bulbs','retail','glass','roof','paving'].map(kind=>[kind,new MeshBatch()]));
const ground=(x,z)=>.0028*(x+3940)+.0031*(z-686);

test('730–750 Commonwealth retains the surveyed outline with three genuinely different elevations',()=>{
 const segments=buCentralSegments(shape[0]);
 assert.deepEqual(segments.map(s=>s.name),['EPIC','podium','BUild Lab']);
 assert.ok(segments[1].height<segments[0].height-4&&segments[1].height<segments[2].height-4);
 assert.ok(Math.abs(segments.reduce((a,s)=>a+Math.abs(polygonArea(s.outline)),0)-Math.abs(polygonArea(shape[0])))<.001);
 for(const s of segments) for(const [x] of s.outline)assert.ok(x>=s.lo-1e-8&&x<=s.hi+1e-8);
});
test('BU architecture is batched, finite, within one compact budget and clear of the rail corridor',()=>{
 const mesh=batches();
 addBUCentralArchitecture(mesh,{shape,h:record[0]/data.scale},ground);
 assert.ok(mesh.roof.size>24&&mesh.retail.size>120&&mesh.glass.size>250&&mesh.bulbs.size>36);
 const tris=Object.values(mesh).reduce((a,b)=>a+b.size/3,0);
 assert.ok(tris>2300&&tris<14500, `triangle count: ${tris}`);
 for(const b of Object.values(mesh)){
  assert.ok(b.p.every(Number.isFinite)&&b.n.every(Number.isFinite));
  for(let i=0;i<b.p.length;i+=3){
   const [x,y,z]=b.p.slice(i,i+3);
   assert.ok(x>=-3976&&x<=-3838&&z>=666.4&&z<=759&&y<18.5,`escaped building parcel: ${x}, ${y}, ${z}`);
  }
 }
});
test('street furniture remains on the private-frontage sidewalk strip',()=>{
 const mesh=batches();
 addBUCentralFrontage(mesh,ground);
 const guide=[[-3961.62,668.11],[-3931.65,672.73],[-3924.96,673.78],[-3840.27,688.54]];
 assert.ok(mesh.paving.size>120&&mesh.trim.size>120);
 for(const b of [mesh.paving,mesh.trim])for(let i=0;i<b.p.length;i+=3){
  const [x,,z]=b.p.slice(i,i+3);
  const q=guide.slice(1).findIndex(([u])=>x<=u+.74);
  assert.ok(q>=0);
  const [a,c]=guide[q],[d,e]=guide[q+1];
  const offset=c+(x-a)*(e-c)/(d-a)-z;
  assert.ok(offset>0.18&&offset<3.60,`outside frontage strip: ${offset}`);
 }
});
