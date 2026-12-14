import test from 'node:test';
import assert from 'node:assert/strict';
import {congressPose,congressOffsets} from '../src/landmark-state-traffic.js';
import {stateSurvey} from '../src/landmark-state-survey.js';
import {streetGraph} from '../src/landmark-paths.js';
import {district} from '../src/landmark-state.js';

test('State traffic rounds the corner clear of pedestrian routes and downtown building walls',()=>{
 const route=streetGraph(district);
 const edges=stateSurvey.flatMap(([id,,,points])=>{
  if(points.every(([x])=>x<20)||points.every(([,z])=>z>1)||points.every(([,z])=>z< -165))return [];
  return points.map(([x,z],i)=>{
   const [u,v]=points[(i+1)%points.length],dx=u-x,dz=v-z;
   return {x,z,dx,dz,id,n:dx*dx+dz*dz};
  }).filter(e=>e.n>.0001);
 });
 // 5.0×2.1 m swept rectangle, slightly larger than the sedan variants.
 let last=congressPose(0),wraps=0;
 for(let i=1;i<=3200;i++){
  const p=congressPose(i*.1);
  if(Math.abs(p.x-last.x)>10){
   assert(last.z< -140&&p.x>179);wraps++;
  }else{
   const angle=p.yaw-last.yaw;
   assert(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.03);
   assert(Math.hypot(p.x-last.x,p.z-last.z)<.128);
  }
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  for(const j of [-2.5,0,2.5]){
   const a=p.x+c*j,b=p.z-s*j;
   assert(route.nearest([a,b]).score>1.15,'car enters the player corridor');
   for(const {x,z,dx,dz,n,id} of edges){
    const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/n)),ex=a-x-t*dx,ez=b-z-t*dz;
    if(ex*ex+ez*ez<1.16**2)assert.fail('building '+id+' intersects lane at '+[a,b]);
   }
  }
  last=p;
 }
 assert.equal(wraps,1);
});

test('Congress traffic cannot overtake on the turn',()=>{
 for(let j=0;j<3000;j++){
  const cars=congressOffsets.map(u=>congressPose(j*.1+u));
  for(let i=0;i<cars.length;i++)for(let k=0;k<i;k++){
   assert(Math.hypot(cars[i].x-cars[k].x,cars[i].z-cars[k].z)>6.5);
  }
 }
});
