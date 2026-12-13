import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame} from '../../../src/geometry.js';
import {MeshBatch,pointIn,roadDist2,unpack} from '../../../src/city-geometry.js';
import {addCoolidgeStreetscape,COOLIDGE_TREE_PITS,renderStreetfrontTile,streetfrontRecords,STREETFRONT_IDS} from '../../../src/city-streetfront.js';

const read=n=>JSON.parse(readFileSync(new URL('../../../data/'+n+'.json',import.meta.url),'utf8'));
const [network,world,terrain,rail]=['network','city-world','city-terrain','transit-rail'].map(read);
const tiles=['-14,3','-14,4','-13,3','-13,4'];
const origin=k=>k.split(',').map(n=>Number(n)*world.tileSize);
const layout=tiles.map(k=>[world.tiles[k],...origin(k)]);
const batches=()=>Object.fromEntries(['roof','trim','bank','towerlight'].map(k=>[k,new MeshBatch()]));
function finish(gen,b){
 const count=()=>Object.values(b).reduce((n,m)=>n+m.size/3,0);
 let chunk=0,last=count();
 for(let i=0;i<150;i++){
  const step=gen.next(),size=count();
  chunk=Math.max(chunk,size-last);last=size;
  if(step.done)return {ok:step.value,chunk};
 }
 throw Error('Streetfront did not converge in a bounded number of worker steps');
}
const finite=b=>Object.values(b).every(m=>m.p.every(Number.isFinite)&&m.n.every(Number.isFinite)&&m.u.every(Number.isFinite)&&m.c.every(Number.isFinite));
const r2=(x,z,p)=>p.reduce((m,a,i)=>Math.min(m,roadDist2(x,z,a,p.at(i-1))),Infinity);
const minimum=(xx,zz,samples)=>samples.reduce((m,p)=>Math.min(m,(xx-p.x)**2+(zz-p.z)**2),Infinity);
const rails=network.paths.filter(p=>p.route==='Green-C').flatMap(p=>{
 const frame=createMetricFrame(p,terrain,rail),stop=frame.path.stops.find(s=>s.name==='Coolidge Corner');if(!stop)return [];
 return Array.from({length:110},(_,i)=>stop.d-163+i*3).flatMap(d=>[frame.point(d,0),frame.point(d,-frame.spacing(d))]);
});

test('the custom model emits only known MassGIS records on their own tiles',()=>{
 const source=streetfrontRecords(world);
 assert.deepEqual(source.map(r=>r.id),STREETFRONT_IDS);
 let triangleCount=0;
 for(const {id,rings} of source){
  const [t,x,z]=layout.find(([tile])=>tile.b.some(r=>r[3]===id));
  const shape=rings.map(r=>r.map(([a,d])=>[a-x,d-z]));
  const b=batches();
  assert.equal(finish(renderStreetfrontTile(b,id,shape,x+world.tileSize,z,0,()=>0),b).ok,false);
  assert.equal(finish(renderStreetfrontTile(b,12345,shape,x,z,0,()=>0),b).ok,false);
  assert.ok(t.b.some(r=>r[3]===id));
  const {ok,chunk}=finish(renderStreetfrontTile(b,id,shape,x,z,0,()=>0),b);
  assert.equal(ok,true);
  assert.ok(chunk<4_500,`One step generated ${chunk} triangles`);
  assert.ok(finite(b));
  let maxY=0;
  for(const geo of Object.values(b)){
   triangleCount+=geo.size/3;
   for(let i=0;i<geo.p.length;i+=3){
    const a=geo.p[i]+x,y=geo.p[i+1],c=geo.p[i+2]+z;maxY=Math.max(maxY,y);
    assert.ok(pointIn(a,c,rings[0])||r2(a,c,rings[0])<1.72**2,'Unbounded facade, roof or marquee overhang');
    assert.ok(minimum(a,c,rails)>8.4**2,'Scenery enters rail or station clearance');
   }
  }
  assert.ok(maxY>(id===4607999?23:6)&&maxY<(id===4607999?25:12));
 }
 assert.ok(triangleCount<39_000,`${triangleCount} triangles for all project sites`);
});
test('trees and pit grates are outside road lanes, footprints and rail envelope',()=>{
 const road=[],prints=[];
 for(const [t,x,z] of layout){
  for(const [,w,structure,flat] of t.r??[]){
   if(structure)continue;
   const p=unpack([flat],world.scale)[0].map(([a,b])=>[a+x,b+z]);
   for(let i=1;i<p.length;i++)road.push([w/world.scale*.5,p[i-1],p[i]]);
  }
  for(const [,,,,r] of t.b??[])prints.push(unpack(r,world.scale)[0].map(([a,b])=>[a+x,b+z]));
 }
 const b=batches(),trees=[];
 addCoolidgeStreetscape(b,trees,()=>0);
 assert.equal(trees.length,COOLIDGE_TREE_PITS.length);
 assert.ok(finite(b)&&b.trim.size>0);
 for(const [x,z,h,,y,r] of trees){
  assert.ok(h>4.7&&h<10&&r<2.8&&y>=0);
  assert.ok(road.every(([w,a,d])=>roadDist2(x,z,a,d)>(w+.70)**2),'A pit intrudes on the lane');
  assert.ok(prints.every(p=>!pointIn(x,z,p)&&r2(x,z,p)>.9**2));
  assert.ok(minimum(x,z,rails)>8.4**2,'Tree enters rail or station clearance');
 }
});
