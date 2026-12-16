import test from 'node:test';
import assert from 'node:assert/strict';
import {Triangle,Vector3,Ray} from 'three';
import {makeCopleyPlan,copleyFloor} from '../src/copley-layout.js';
import {passageEnvelope} from '../src/copley-envelope.js';
const plan=makeCopleyPlan(),cells=[...plan.cells.values()];

test('the three flights and bend have enclosed sidewalls, roof and clear head space, not room boxes',()=>{
 const shell=passageEnvelope(plan,cells);
 const faces=shell.edge.flatMap(({vertices:[a,b,c,d]})=>
  [[a,b,c],[a,c,d]].map(x=>x.map(p=>new Vector3(...p))).filter(([a,b,c])=>new Triangle(a,b,c).getArea()>1e-9));
 const hit=new Vector3(),up=new Vector3(0,1,0);
 const cast=(x,y,z,dir)=>{
  const r=new Ray(new Vector3(x,y,z),new Vector3(...dir).normalize());let nearest=Infinity;
  for(const [a,b,c] of faces)if(r.intersectTriangle(a,b,c,false,hit))nearest=Math.min(nearest,r.origin.distanceTo(hit));
  return nearest;
 };
 for(const id of ['east-stair-hall-1','bpl-0','bpl-1','church-0','east-0','dartmouth-unpaid-1']){
  const p=plan.cells.get(id),[x,z]=p.a.map((v,i)=>(v+p.b[i])*.5),Y=copleyFloor(p,x,z);
  assert(cast(x,Y+1.59,z,up.toArray())<1.7,id+' has no ceiling');
  for(const side of [-1,1]){
   const d=cast(x,Y+1.59,z,[-p.v*side,0,p.u*side]);
   assert(d>.56&&d<7.0,id+' gap or obstruction '+d+' on side '+side);
  }
 }
});
