import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MeshBatch} from '../../../src/city-geometry.js';
import {assemblyRoofs,addAssemblyCorridor} from '../../../src/city-assembly.js';
import {project} from '../../../src/geometry.js';
const batch=()=>Object.fromEntries(['ground','road','paint','paving','trim','roof','retail','towerlight','trackBallast',...Array.from({length:18},(_,i)=>'f'+i)].map(k=>[k,new MeshBatch()]));
test('Assembly tower envelopes start at grade and real base footprints remain present',()=>{
 const world=JSON.parse(fs.readFileSync(new URL('../../../data/city-world.json',import.meta.url),'utf8'));
 const b=batch();
 assert.equal(assemblyRoofs(b,world,()=>0),4);
 assert.ok(b.f13.size>0&&b.f17.size>0);
 const towerY=b.f17.p.filter((_x,i)=>i%3===1);
 assert.ok(Math.min(...towerY)<0,'both authored upper-building lanes continue down to a real grade');
 assert.ok(Math.max(...towerY)>69&&Math.max(...towerY)<80);
});
test('auxiliary tracks have a low foundation and continuous tapered ridges supporting hardware',()=>{
 const b=batch();
 addAssemblyCorridor(b,project,()=>0);
 const heights=b.trackBallast.p.filter((_x,i)=>i%3===1);
 assert.ok(b.trackBallast.size>3000);
 assert.ok(heights.some(h=>Math.abs(h-.024)<.000001)&&heights.some(h=>Math.abs(h-.041)<.000001)&&heights.some(h=>Math.abs(h-.143)<.000001));
 const metal=b.trim.p.filter((_x,i)=>i%3===1);
 assert.ok(metal.some(h=>Math.abs(h-.198)<.000001)&&metal.some(h=>Math.abs(h-.286)<.000001));
 assert.ok(heights.every(Number.isFinite)&&metal.every(Number.isFinite));
});
