import test from 'node:test';
import assert from 'node:assert/strict';
import {makeKenmoreFloors} from '../src/kenmore-floors.js';
import {startKenmoreWalk,walkKenmore} from '../src/kenmore-move.js';
import {kenmoreSurfaceRegion} from '../src/kenmore-street-grade.js';
test('real west markings reach the brick refuge; no street shortcut crosses the bus lanes',()=>{
 const p=makeKenmoreFloors(),src=[-115.68,-17.92],goal=[-107,6.4],s=startKenmoreWalk(p,'street',src);assert(s);
 assert.equal(kenmoreSurfaceRegion(...src),'beacon');
 assert.equal(kenmoreSurfaceRegion(...goal),'west-refuge');
 assert(p.street.passable([-117.44,1],.18));assert(!p.street.passable([-68,5.8],.18));
 const path=p.street.route(src,goal);assert(path.length>=2);
 let max=0;
 for(const target of path){
  for(let i=0;i<2000;i++){
   const x=target[0]-s.x,z=target[1]-s.z,dist=Math.hypot(x,z);if(dist<.060)break;
   const old=[s.x,s.y,s.z],pace=Math.min(.0493,dist)/dist;
   walkKenmore(p,s,x*pace,z*pace,1/30);
   max=Math.max(max,Math.hypot(s.x-old[0],s.y-old[1],s.z-old[2]));
  }
  assert(Math.hypot(target[0]-s.x,target[1]-s.z)<.08);
 }
 assert(max<.064,max);assert.equal(s.cell,'street');assert.equal(s.gates,0);
});

test('southern curb ramp has no sudden height step along its edges and returns to the north sidewalk',()=>{
 const p=makeKenmoreFloors();
 for(const x of [-118.78,-118.25,-117.75,-117.25,-116.75,-116.28,-116.10]){
  for(const range of [[7.4,10.4],[14.5,16.6]]){
   let prev=null;
   for(let z=range[0];z<=range[1];z+=.039){
    if(!p.street.passable([x,z],.13)){prev=null;continue;}
    const y=p.outdoorY(x,z);if(prev!==null)assert(Math.abs(y-prev)<.036,JSON.stringify({x,z,y,prev}));prev=y;
   }
  }
 }
 const a=[-117.57,5.82],pts=[[-117.61,9.03],[-117.79,16],[-116.8,20]];let q=a;
 for(const target of [...pts,...pts.slice(0,-1).reverse(),a,[-117.53,4.1],[-117.44,-12.7],[-116.9,-17.61]]){
  assert(p.street.clear(q,target,.26),JSON.stringify({q,target}));q=target;
 }
});
