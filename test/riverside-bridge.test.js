import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {groveWorldDrop,groveWorld,groveStreet,groveDrop,groveDeck,yardSpan} from '../src/riverside-bridge.js';
const runs=network.paths.filter(p=>p.stops.some(s=>s.parentId==='place-river'));

test('Riverside: Grove Street passes below both rails on each of the four D variants',t=>{
 assert.equal(runs.length,4);
 let n=0,least=Infinity;
 for(const path of runs){
  const f=createMetricFrame(path,terrain,alignment);
  const span=yardSpan(f.path,f);assert.ok(span);
  const stop=f.path.stops.find(x=>x.parentId==='place-river');
  assert.ok(Math.abs(span.middle-stop.d)>=44&&Math.abs(span.middle-stop.d)<59);
  const boxes=[],ribbons=[];
  const sample={box:(_mat,...dims)=>boxes.push(dims),ribbon:(_mat,a,b,fn)=>ribbons.push([a,b,fn])};
  // Deliberately split the deck at the chunk boundary: no double posts or
  // duplicate geometry crossing it.
  for(const [a,b]of [[span.start-1,span.middle],[span.middle,span.end+1]])groveDeck(sample,{},f,span,a,b);
  assert.equal(boxes.filter(([,y])=>y< -2).length,2);
  assert.equal(ribbons.filter(([a,b])=>a===span.middle).length,7);
  assert.equal(ribbons.filter(([a,b])=>b===span.middle).length,7);
  for(const [a,b,fn]of ribbons)for(let j=0;j<=8;j++){
   const d=a+(b-a)*j/8;
   for(const [x,h]of fn(d,f.spacing(d))){
    if(h>-.65)assert.ok(Math.min(Math.abs(x),Math.abs(x+f.spacing(d)))>2.15);
   }
  }
  for(let j=-2;j<=2;j+=.5){
   const d=span.middle+j;
   for(const x of [0,-f.spacing(d),-f.spacing(d)*.5,-f.spacing(d)-1.1,1.1]){
    const q=f.point(d,x);
    const depth=groveWorldDrop(q.x,q.z);
    // Deck underside is at -1.398, road base at -.7 below rails, with
    // paint and curb modeled separately; relative model clearances only.
    const room=depth+.7-1.398-.185;
    assert.ok(room>4,'street must run beneath both rails: '+path.id+' '+room);
    least=Math.min(least,room);n++;
   }
  }
 }
 t.diagnostic(n+' crossing samples, '+least.toFixed(3)+' m minimum approximate model clearance');
 assert.equal(yardSpan({route:'Red'},null),null);
});
test('the gate view and running scenery use one road axis without dropping the station or the parking stalls',()=>{
 for(let i=-92;i<=77;i+=.59){
  const s=groveStreet(i);
  for(const off of [-25,-13,-6,0,7,11,24]){
   const local=groveDrop(i,s+off);
   assert.ok(Math.abs(local-groveWorldDrop(...groveWorld(i,s+off)))<1e-7);
   if(Math.abs(off)>20)assert.equal(local,0);
   if(Math.abs(off)<=6&&Math.abs(i+25)<8)assert.ok(local>5.1);
  }
 }
 for(const x of [-20,-4,0,6,15])for(let s=-30;s<=30;s++)assert.equal(groveDrop(x,s),0);
});

import {roadCrossing,groveWings,groveLight,shapeGroveLand} from '../src/riverside-approach.js';
import {MeshBatch} from '../src/city-geometry.js';
import {groveLocal} from '../src/riverside-bridge.js';

test('retaining wings, handrails and contact shadow honor the curb and allow both D alignments through',t=>{
 const grade=(x,z)=>19.2-groveWorldDrop(x,z);
 let samples=0;
 for(const p of runs){
  const f=createMetricFrame(p,terrain,alignment);
  const crossing=roadCrossing(f.path,f);
  const bat={trim:new MeshBatch(),paving:new MeshBatch()};
  groveWings(bat,grade,crossing);
  for(const batch of Object.values(bat)){
   assert.ok(batch.size>50&&batch.p.length===batch.n.length);
   for(let i=0;i<batch.p.length;i+=3){
    const x=batch.p[i],y=batch.p[i+1],z=batch.p[i+2];
    const [q,s]=groveLocal(x,z);
    assert.ok(Number.isFinite(y)&&Math.abs(s-groveStreet(q))>7.52);
    if(Math.abs(q-crossing.x)<6.3)assert.ok(y<=19.42,'nothing projects up between the tracks');
    samples++;
   }
  }
  const patch=new MeshBatch();
  for(const x of [crossing.x,crossing.x+30]){
   const [X,Z]=groveWorld(x,groveStreet(x));
   patch.vertex([X,grade(X,Z),Z],[0,1,0],[0,0],{r:1,g:1,b:1});
  }
  groveLight(patch,0,0,crossing);
  assert.ok(patch.c[0]<.4&&patch.c[3]===1);
  shapeGroveLand(patch,0,0,grade);
  for(const i of [0,3])assert.ok(Math.abs(Math.hypot(...patch.n.slice(i,i+3))-1)<1e-7);
 }
 t.diagnostic(samples+' sampled vertices across the cut');
});
