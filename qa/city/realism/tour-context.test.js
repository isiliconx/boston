import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBatch} from '../../../src/city-geometry.js';
import {addTourArchitecture,addTourContext,TOUR_BUILDING_IDS} from '../../../src/city-tour-blocks.js';
import {createMetricFrame} from '../../../src/geometry.js';
import {readGroundPack} from '../../../src/city-ground.js';
const j=n=>JSON.parse(readFileSync(new URL('../../../data/'+n+'.json',import.meta.url),'utf8'));
const [network,terrain,rail]=['network','city-terrain','transit-rail'].map(j);
const make=()=>new Proxy({},{get(o,k){return o[k]??=new MeshBatch()}});
const finite=mesh=>mesh.p.every(Number.isFinite)&&mesh.n.every(Number.isFinite)&&mesh.u.every(Number.isFinite);
test('the two scenic blocks replace exactly seven source buildings with finite bounded geometry',()=>{
 const b=make();
 assert.equal(addTourArchitecture(b,j('city-world'),()=>.02),TOUR_BUILDING_IDS.size);
 assert.ok(Object.values(b).every(finite));
 assert.ok(Object.values(b).reduce((n,v)=>n+v.size,0)/3<18_000);
});
test('Milton and Boston University visual furniture remain off the tracks in both directions',()=>{
 for(const p of network.paths.filter(x=>x.route==='Mattapan'||x.route==='Green-B')){
  const f=createMetricFrame(p,terrain,rail),b=make(),t=addTourContext(b,f.path,f,()=>0);
  if(!t.point){assert.equal(t.slot.length,0);continue}
  assert.ok(t.slot.length>=10&&t.trees.length>=10,p.id);
  assert.ok(Object.values(b).every(finite));
  const d=f.path.stops.find(s=>s.name===t.name).d;
  const mid=Array.from({length:155},(_,i)=>f.point(d-154+2*i,-f.spacing(d-154+2*i)*.5));
  for(const [x,z] of t.slot){
   assert.ok(mid.every(p=>Math.hypot(p.x-x,p.z-z)>6.5),p.id+': '+x+','+z);
  }
 }
});
test('formerly diffuse scenic viewpoints retain full imagery neighborhood',()=>{
 const g=readGroundPack(new Uint8Array(readFileSync(new URL('../../../assets/city/ground.pack',import.meta.url))).buffer);
 assert.equal(g.tiles.size,984);assert.equal(g.canopy.size,495);
 for(const [x,z] of [[-2,24],[-11,1]])for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
  const tile=g.tiles.get((x+dx)+','+(z+dz));
  assert.ok(tile, 'missing surveyed tile');
  // All upgraded 672² WebPs are encoded as VP8 lossily here. Three bytes after
  // the frame marker hold the 14-bit horizontal and vertical dimensions.
  assert.deepEqual([...tile.subarray(12,16)],[86,80,56,32]);
  const view=new DataView(tile.buffer,tile.byteOffset,tile.byteLength);
  assert.equal(view.getUint16(26,true)&16383,672);assert.equal(view.getUint16(28,true)&16383,672);
 }
});
