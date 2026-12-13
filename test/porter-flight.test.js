import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import {stationVisits} from '../src/station-visits.js';
import {visitProfile,exploreMotion} from '../src/visit-profile.js';
import {flightPose,treadCentre,beltHeight,hasPorterFlight} from '../src/porter-flight.js';
import {createStationVisit} from '../src/station-farehall.js';

const visits=new Map();
for(const path of network.paths)for(const stop of path.stops)
 for(const v of stationVisits(path,stop))visits.set(v.id,v);
const porter=[...visits.values()].filter(hasPorterFlight);
function init(option,{escalator=true}={}){
 const profile=visitProfile(option);
 return {hall:{profile,length:profile.length},step:0,x:0,back:false,auto:true,shaftClock:0,escalator};
}
function expectNear(a,b,eps=1e-6,label=''){
 assert.ok(Math.abs(a-b)<=eps,label+' '+a+' vs '+b);
}
function pos(state){
 const p=state.hall.profile,s=p.at(state.step);
 const y=state.flight?flightPose(state,s).y:p.eye(s);
 return new T.Vector3(state.x,y,-s);
}
test('only the Porter paired 041/040 walk gains the long 509, 510 and 511 runs',()=>{
 assert.equal(porter.length,2);
 assert.deepEqual(porter.map(v=>v.ascend).sort(),[117,139]);
 for(const option of visits.values()){
  const p=visitProfile(option);
  assert.equal(Boolean(p.shaft),option.stationId==='place-portr');
  if(!p.shaft)continue;
  const sh=p.shaft;
  assert.deepEqual(sh.lanes.map(r=>[r.id,r.dir,r.path]),[['510',1,'portr-130'],['511',1,'portr-131'],['509',-1,'portr-132']]);
  assert.equal(sh.duration,90);assert.equal(sh.count,109);
  assert.ok(sh.bottom>0&&sh.top<p.length);
  assert.ok(sh.wall>-p.room&&sh.wall<=sh.lanes[2].x-.65);
  expectNear(sh.y1-sh.y0,117*p.rise);
  for(const q of [[sh.low,sh.y0],[sh.s0,sh.y0],[sh.s1,sh.y1],[sh.high,sh.y1]])expectNear(beltHeight(sh,q[0]),q[1]);
  assert.equal(hasPorterFlight({...option,returnSteps:[]}),false);
  const s=init(option,{escalator:false});
  for(let i=0;i<1600&&!s.atGate;i++){exploreMotion(s,{dt:.1});assert.ok(!s.flight)}
  assert.ok(s.atGate);
 }
});
test('both directions stay on a single tread for exactly 90 s without advancing walk cadence',()=>{
 for(const option of porter)for(const dt of [.1,1/24,1/60]){
  const s=init(option),p=s.hall.profile,sh=p.shaft;
  for(const dir of [1,-1]){
   let samples=0,started=null,ended=null,previous=pos(s),done=false;
   for(let i=0;i<Math.ceil(200/dt);i++){
    const before=s.flight,old=before?.stage;
    const r=exploreMotion(s,{dt,forward:old==='ride'?-1:0,right:old==='ride'?1:0});
    const f=s.flight,now=pos(s),jump=now.distanceTo(previous);
    // Includes getting on, stepping off, turning and both lateral moves.
    assert.ok(jump<=dt*1.77+.0001,'position jump '+jump+' / '+old);
    previous=now;
    if(f?.stage==='ride'){
     if(started===null)started=f.start;
     assert.equal(f.start,started);
     assert.equal(f.dir,dir);assert.equal(f.lane,dir>0?0:2);
     assert.equal(s.auto,true);assert.equal(r.displacement,0);
     expectNear(f.start,f.tread*sh.period);
     expectNear(-now.z,treadCentre(sh,sh.lanes[f.lane],(s.shaftClock-f.start)/90));
     expectNear(now.x,sh.lanes[f.lane].x);
     expectNear(now.y,beltHeight(sh,-now.z)+1.60);
     samples++;
    }else if(old==='ride'){
     ended=s.shaftClock;
     expectNear(f.elapsed,90);assert.equal(r.displacement,0);
    }
    if(dir>0?s.atGate:r.outcome==='return'){done=true;break}
   }
   assert.ok(done);
   assert.ok(samples>=90/dt-1);
   assert.ok(ended-started>=90-1e-8&&ended-started<90+dt+1e-8);
   s.back=true;s.auto=true;
  }
 }
});
test('a requested pause or reversal waits for a clear landing; a turn can immediately use the other belt',()=>{
 for(const option of porter)for(const mode of ['turnAtExit','stopAtExit']){
  const s=init(option),p=s.hall.profile;
  const run=(until)=>{for(let i=0;i<2000;i++){const r=exploreMotion(s,{dt:.1});if(until(r))return}assert.fail('did not arrive')};
  run(()=>s.flight?.elapsed>13);
  s.flight[mode]=true;
  run(()=>!s.flight);
  expectNear(s.x,0);expectNear(s.step,p.shaft.top);
  if(mode==='stopAtExit'){
   for(let i=0;i<30;i++)exploreMotion(s,{dt:.1});
   expectNear(s.step,p.shaft.top);assert.equal(s.auto,false);
  }else{
   assert.ok(s.back&&s.auto);run(()=>s.flight?.stage==='ride');
   assert.equal(s.flight?.lane,2);run(r=>r.outcome==='return');
  }
 }
});
test('rendered boots meet the moving tread and both landings with no intervening slab or guard',()=>{
 for(const option of porter){
  const hall=createStationVisit({option,quality:'low',reduced:true}),s={...init(option),hall};
  const {profile:p,scene}=hall;
  const mesh=scene.children.find(c=>c.name==='Porter / three escalators');
  assert.ok(mesh?.isInstancedMesh);assert.equal(mesh.count,p.shaft.count*3);
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  const check=()=>{
   const {position:eye}=hall.pose(s.step/hall.length,s.x,s);
   hall.update({dt:.1,passage:s,eye,reduced:true});
   scene.updateMatrixWorld(true);
   expectNear(pos(s).distanceTo(eye),0);
   ray.set(eye,down);
   const hits=ray.intersectObjects(scene.children,false);
   assert.ok(hits.length);
   const h=hits[0];
   assert.ok(h.distance>=1.53&&h.distance<=1.626,'unexpected height: '+h.distance+' '+s.flight.stage+' '+eye.toArray());
   if(s.flight.stage==='ride'&&s.flight.elapsed>1&&s.flight.elapsed<89){
    assert.equal(h.object===mesh,true,'not standing on a tread at '+s.flight.elapsed);
    assert.equal(Math.floor(h.instanceId/p.shaft.count),s.flight.lane);
    const m=new T.Matrix4();mesh.getMatrixAt(h.instanceId,m);
    expectNear(m.elements[14],eye.z,1e-4);expectNear(m.elements[13],eye.y-1.60,1e-4);
   }
  };
  for(const dir of [1,-1]){
   s.back=dir<0;s.auto=true;
   let n=0;
   for(let i=0;i<2200;i++){
    const r=exploreMotion(s,{dt:.1});
    if(s.flight&&++n%(s.flight.stage==='ride'?29:3)===0)check();
    if(dir>0?s.atGate:r.outcome==='return')break;
   }
   assert.ok(n>900);
  }
  hall.dispose();hall.dispose();assert.equal(scene.children.length,0);
 }
});

import {itineraries,passengerOnBelt} from '../src/porter-riders.js';
test('three other passengers ride real moving steps and clear the stair / belt combinations',t=>{
 let minimum=Infinity,n=0;
 for(const o of porter){
  const p=visitProfile(o),sh=p.shaft;
  for(let i=0;i<=210*24;i++){
   const seconds=i/24;
   const positions=itineraries.map(plan=>passengerOnBelt(sh,plan,seconds));
   positions.forEach((q,j)=>{
    const {tick,lane}=itineraries[j];
    if(q.elapsed>=0&&q.elapsed<=90){
     const passed=(q.s-sh.low)/sh.pitch;
     const index=sh.lanes[lane].dir>0?passed:sh.count-passed;
     expectNear(index,seconds/sh.period-tick);
     expectNear(q.y,beltHeight(sh,q.s)+.008);assert.equal(q.speed,0);
    }
    assert.ok(q.s>sh.begin+.18&&q.s<sh.finish-.21);
    for(const b of positions.slice(j+1))assert.ok(Math.hypot(b.x-q.x,b.s-q.s)>=1.1);
   });
  }
  for(const up of [true,false])for(const down of [true,false])for(const wait of [0,47,122]){
   const s=init(o,{escalator:up});let hold=0,returned=false;
   for(let i=0;i<7000;i++){
    const r=exploreMotion(s,{dt:.06});
    for(const ride of itineraries){
     const q=passengerOnBelt(sh,ride,s.shaftClock);
     const gap=Math.hypot(s.x-q.x,p.at(s.step)-q.s);
     minimum=Math.min(minimum,gap);n++;
     assert.ok(gap>.54,'user/actor overlap '+gap);
    }
    if(s.atGate&&(hold+=.06)>=wait){
     s.back=s.auto=true;s.escalator=down;s.atGate=false;
    }
    if(r.outcome==='return'){returned=true;break}
   }
   assert.ok(returned);
  }
 }
 t.diagnostic(n+' visitor/actor distances, closest horizontal centre separation '+minimum.toFixed(3)+' m');
});
