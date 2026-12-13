import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createTrain} from '../src/train.js';
import {animateTrain} from '../src/consists.js';
import {createMetricFrame} from '../src/geometry.js';
import {couplingY,couplingZ} from '../src/train-coupling.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const A=V(0,1,0),M=new T.Matrix4(),Q=new T.Quaternion(),S=V();
const data=n=>JSON.parse(readFileSync(new URL('../data/'+n+'.json',import.meta.url),'utf8'));
const network=data('network'), terrain=data('city-terrain'), align=data('transit-rail');
const pathFor=id=>network.paths.find(p=>p.id===id);
const trainFor=(route,variant)=>{
 const t=createTrain({route,variant});
 t.total=t.cars.reduce((l,o)=>l+o.length,0);return t;
};
const section={start:0,end:500,type:'surface'};
const straight=d=>({position:straight.point(d),yaw:0,pitch:0});
straight.point=(d,s=0)=>V(s,0,-d);
straight.path={route:'Red',length:500,sections:[section]};
straight.yaw=()=>0;straight.pitch=()=>0;straight.spacing=()=>5.8;

test('wheel spin has the no-slip sign and follows travelled distance, not frame count',()=>{
 const t=trainFor('Red',{cars:1});
 const run=(d,time)=>animateTrain(t,straight,1,d,{time,speed:0,view:'exterior'});
 try{
  const wheel=t.cars[0].running.wheels,r=t.cars[0].profile.wheel;
  const spin=()=>{
   wheel.getMatrixAt(0,M);M.decompose(S,Q,V());
   return V(0,-r,0).applyQuaternion(Q);
  };
  run(200,0);const old=spin();
  run(200+r*.10,.017);const next=spin();
  assert.ok(old.clone().cross(next).x<0,'bottom of the wheel rotates forward against train translation');
  assert.ok(Math.abs(old.angleTo(next)-.10)<1e-4);
  const matrices=Array.from(wheel.instanceMatrix.array),version=wheel.instanceMatrix.version;
  run(200+r*.10,7.1);
  assert.deepEqual(Array.from(wheel.instanceMatrix.array),matrices);
  assert.equal(wheel.instanceMatrix.version,version,'a stopped consist does not rewrite instance buffers');
  run(200,7.2);assert.ok(spin().distanceTo(old)<1e-6);
 }finally{t.dispose()}
});

test('truck samples follow both running rails through real bends and grade changes',()=>{
 let evaluations=0,curves=0,grades=0;
 for(const [id,fleet] of [['Red-3-0','red'],['Orange-3-0','orange'],['Blue-6-0','blue'],
  ['Green-E-886-0','type8'],['Green-D-855-0','type9'],['Mattapan-_-0','pcc']]){
  const path=pathFor(id),frame=createMetricFrame(path,terrain,align);
  const t=trainFor(path.route,{fleet,cars:2});
  try{
   for(const dir of [1,-1])for(let d=61;d<frame.path.length-61;d+=29.13){
    animateTrain(t,frame,dir,d,{time:d*.1,speed:12,view:'exterior'});
    if(Math.abs(frame.curve(d))>.002)curves++;
    if(Math.abs(frame.pitch(d))>.018)grades++;
    for(const {trucks} of t.cars)for(const truck of trucks)
     for(const side of [-1,1])for(const end of [-1,1]){
      const z=end*truck.span*.5,k=end<0?truck.frontAt:truck.rearAt;
      const actual=truck.carrier.localToWorld(V(side*.75,0,z));
      const expected=frame.point(k,(dir<0?-frame.spacing(k):0)+side*.75*dir);
      const dx=actual.x-expected.x,dz=actual.z-expected.z,a=frame.yaw(k);
      const horizontal=Math.abs(dx*Math.cos(a)-dz*Math.sin(a)),vertical=Math.abs(actual.y-expected.y);
      assert.ok(horizontal<(dir>0?.008:.064),id+' lateral rail miss '+horizontal);
      assert.ok(vertical<.004,id+' vertical rail miss '+vertical);
      evaluations++;
     }
   }
  }finally{t.dispose()}
 }
 assert.ok(evaluations>60000);
 assert.ok(curves>90&&grades>50);
});

test('otherwise independent end sockets share one continuous inter-car drawbar',()=>{
 for(const [id,fleet,d0] of [['Red-3-0','red',4210],['Green-E-886-0','type8',6790],['Blue-6-0','blue',8270]]){
  const path=pathFor(id),frame=createMetricFrame(path,terrain,align),t=trainFor(path.route,{fleet,cars:2});
  try{
   for(const dir of [1,-1])for(let d=d0-32;d<d0+34;d+=1.7){
    animateTrain(t,frame,dir,d,{time:d,speed:9,view:'exterior'});
    const [{lead,next,bar}]=t.drawbars;
    const a=(lead.sections[1]??lead.group).localToWorld(V(0,couplingY(lead.profile),couplingZ(lead.profile)));
    const b=(next.sections[0]??next.group).localToWorld(V(0,couplingY(next.profile),-couplingZ(next.profile)));
    const ends=[bar.localToWorld(A.clone().multiplyScalar(-.5)),bar.localToWorld(A.clone().multiplyScalar(.5))];
    if(a.distanceTo(b)>.016){
      assert.ok(a.distanceTo(ends[0])<1e-5);
      assert.ok(b.distanceTo(ends[1])<1e-5);
    }
   }
  }finally{t.dispose()}
 }
});
