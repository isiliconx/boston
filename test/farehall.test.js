import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import {stationVisits} from '../src/station-visits.js';
import {visitProfile,exploreMotion} from '../src/visit-profile.js';
import {createStationVisit} from '../src/station-farehall.js';

const unique=new Map();
for(const path of network.paths)for(const stop of path.stops)for(const v of stationVisits(path,stop))unique.set(v.id,v);
const rooms=[...unique.values()];
const run=(hall,updates={})=>({hall,step:0,x:0,auto:true,back:false,...updates});

test('all station outings have finite reversible profiles, recorded stair counts, signed ramp direction and a fixed threshold',()=>{
 assert.equal(rooms.length,348);
 const instances=new Set(),styles=new Set();
 let gradeCount=0;
 for(const o of rooms){
  const p=visitProfile(o);
  instances.add(p.id);styles.add(p.style);
  assert.equal(p.paid,o.access==='fare');assert.equal(p.exitOnly,o.threshold.mode==='exit-only');
  assert.equal(p.stairs,o.ascend+o.descend);assert.ok(p.end<p.gate&&p.gate<p.rear);
  assert.ok(p.length>=p.end-.001&&p.length<115);
  let risers=0,d=0,at=0,y=0;
  for(const q of p.pieces){
   const count=q.risers;
   assert.ok(Math.abs(count)<=16);
   assert.equal(q.s0,at);assert.equal(q.y0,y);assert.equal(q.d0,d);
   assert.ok(q.s1>q.s0&&q.d1>q.d0);
   assert.ok(Math.abs(p.floor(q.s0)-y)<1e-6);
   if(q.edge?.ramp){
    assert.equal(Math.sign(q.y1-q.y0),Math.sign(q.edge.ramp.maxSlope));
    assert.ok(Math.abs(q.y1-q.y0)<(q.s1-q.s0)*Math.abs(q.edge.ramp.maxSlope));
    gradeCount++;
   }
   d=q.d1;at=q.s1;y=q.y1;risers+=count;
  }
  assert.equal(risers,o.ascend-o.descend);
  for(let i=0;i<=30;i++){
   const d=p.length*i/30,s=p.at(d);
   assert.ok(Number.isFinite(p.eye(s))&&p.lateral(d)<p.room-.85);
   assert.ok(s<=p.end+.0001&&s>=0);
  }
 }
 assert.equal(instances.size,80);assert.ok(styles.size>=12);assert.ok(gradeCount>0);
});

test('a visit never crosses a paid gate, returns through the same jamb from either side and stops if the passenger steers',()=>{
 let longest=0;
 for(const o of rooms){
  const p=visitProfile(o),hall={profile:p,length:p.length};
  for(const sign of [1,-1]){
   const s=run(hall);
   let frames=0,arrivals=0,finished=false;
   while(frames++<1500&&!s.atGate){
    const r=exploreMotion(s,{dt:.1});
    assert.ok(r.displacement<=.20);arrivals+=Number(r.first);
   }
   assert.ok(s.atGate&&!s.auto);assert.equal(arrivals,1);assert.equal(s.step,p.length);
   for(let n=0;n<69;n++){
    const r=exploreMotion(s,{dt:.1,forward:1,right:sign,brisk:true});
    assert.equal(s.step,p.length);assert.equal(r.first,false);assert.ok(!r.outcome);
   }
   assert.ok(Math.abs(s.x-p.lateral(s.step)*sign)<.001);
   const x=s.x;
   s.atGate=false;s.back=true;s.auto=true;
   for(let n=0;n<1500;n++){
    const r=exploreMotion(s,{dt:.105});
    assert.ok(Math.abs(s.x)<=p.lateral(s.step)+.0001);
    if(!n)assert.ok(Math.abs(s.x-x)<.21);
    if(r.outcome){assert.equal(r.outcome,'return');finished=true;break}
   }
   assert.ok(finished,o.id);assert.equal(s.step,0);longest=Math.max(longest,frames);
  }
  const s=run(hall);
  exploreMotion(s,{dt:.1,right:1});
  assert.ok(!s.auto&&s.x>0);assert.equal(s.step,0);
 }
 assert.ok(longest>350);
});

test('manual strafe remains continuous against the jamb and the narrow wall, not through the corner',()=>{
 for(const o of rooms.filter(v=>v.station==='Park Street')){
  const p=visitProfile(o),s=run({profile:p,length:p.length},{step:p.length,auto:false});
  for(let i=0;i<40;i++)exploreMotion(s,{dt:.1,right:1});
  const prior=s.x;
  for(let i=0;i<100;i++){
   const r=exploreMotion(s,{dt:.05,forward:-1,brisk:true});
   assert.ok(r.displacement<.129);assert.ok(!r.outcome);
  }
  assert.ok(Math.abs(prior-s.x)<.001);assert.ok(s.step>=p.length-p.depth);
 }
});

test('the visual stairwell, gate approach and room floor exist beneath the player; created resources tear down',()=>{
 const cases=['cntsq','brdwy','andrw','jfk','nqncy','qnctr','qamnl','shmnl','fldcr','smmnl',
  'ogmnl','mlmnl','ccmnl','chncl','masta','spmnl','mvbcl','bomnl','pktrm','harsq','gover','lech','waban','river','welln','sull','brntn'];
 for(const id of cases){
  const o=rooms.find(r=>r.stationId==='place-'+id);
  assert.ok(o,id);const hall=createStationVisit({option:o,quality:'low',reduced:true});
  const {scene,profile:p}=hall;
  scene.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(let i=0;i<=32;i++){
   const t=i/32,d=t*p.length,s=p.at(d);
   for(const x of [-p.lateral(d),0,p.lateral(d)]){
    const pose=hall.pose(t,x);
    assert.ok(Math.abs(pose.position.x-x)<.000001);
    assert.ok(Math.abs(pose.position.z+s)<.000001);
    ray.set(pose.position,new T.Vector3(0,-1,0));
    const hits=ray.intersectObjects(scene.children,false);
    assert.ok(hits.length,o.id+' / no floor at '+s);
    assert.ok(hits[0].distance>1.36&&hits[0].distance<1.84,o.id+' / obstructed footing '+s+' '+x+' '+hits[0].distance);
   }
  }
  // Count the room's static batches, not fabricated scenery when no city
  // pack is supplied to this headless geometry test.
  const before=scene.children.length;assert.ok(before>(p.paid?30:17)&&before<112);
  assert.ok(scene.children.some(item=>item.isInstancedMesh&&item.count>15));
  assert.equal(scene.name.includes(o.station),true);hall.dispose();hall.dispose();
  assert.equal(scene.children.length,0);assert.equal(scene.environment,null);
 }
});
