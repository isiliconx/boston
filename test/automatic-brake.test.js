import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createFrame,createMetricFrame} from '../src/geometry.js';
import {Run,scenario} from '../src/service.js';
import {approachRelease} from '../src/physics.js';

const p=network.paths.find(q=>q.id==='Red-3-0');
const park=p.stops.find(r=>r.name==='Park Street');
const approaching={...scenario(p),d:park.d-53,speed:8.82,status:'IN_TRANSIT_TO',stopId:park.id,stationId:park.parentId};

test('final brake release is distance constrained, differentiable and never reverses',()=>{
 const v=2,a=-.77,r=v*v/1.54;
 const curve=approachRelease(v,a,r,1.07,1.32);
 assert.ok(curve);
 const zero=curve.value(0),end=curve.value(curve.duration);
 assert.equal(zero.travel,0);assert.equal(zero.speed,v);assert.ok(Math.abs(zero.a-a)<1e-9);
 assert.deepEqual(end,{speed:0,a:0,travel:r,done:true});
 let last=zero;
 for(let i=1;i<=200;i++){
  const dt=curve.duration/200;
  const q=curve.value(dt*i);
  assert.ok(q.travel>=last.travel&&q.travel<=r&&q.speed<=last.speed&&q.speed>=0);
  assert.ok(Math.abs(q.a-last.a)/dt<1.07);
  assert.ok(Math.abs(q.travel-last.travel-(last.speed+q.speed)*dt/2)<.000001);
  last=q;
 }
 assert.equal(approachRelease(11,0,.08,1.07,1.32),null,'cannot salvage a high-speed overshoot by teleportation');
 assert.equal(approachRelease(.03,-.7,1,1.07,1.32),null);
 assert.equal(approachRelease(.58,.91,.8,1.07,1.32),null);
});

test('Park Street final approach avoids a one-frame lurch at every frame schedule',()=>{
 const frame=createMetricFrame(p,terrain,alignment),times=[];
 for(const fps of [20,24,30,60,90,144]){
  const run=new Run(p,frame,approaching,'ride');
  let n=0,started=false,fastest=0;
  for(;n<fps*20&&!run.commandOpen;n++){
   const d=run.d,v=run.speed,a=run.a,remaining=run.remaining;
   run.advance(1/fps);
   if(!run.release&&!started)continue;
   started=true;
   assert.ok(run.d>=d&&run.d<=run.stop.d);
   assert.ok(Math.abs(run.a-a)*fps<=1.07001);
   fastest=Math.max(fastest,(v-run.speed)*fps);
   assert.ok(Math.abs(run.d-d-(v+run.speed)*.5/fps)<.000013);
   if(run.commandOpen)assert.ok(remaining<.00004);
  }
  assert.ok(run.commandOpen&&started&&fastest<.91);
  assert.equal(run.stop.id,park.id);assert.equal(run.remaining,0);
  assert.equal(run.door,0);assert.equal(run.speed,0);assert.equal(run.a,0);
  times.push(n/fps);
 }
 assert.ok(Math.max(...times)-Math.min(...times)<.12);
});

test('a handoff or stale observation cancels an in-progress automatic stop, never forcing an opening',t=>{
 const start=1770278400;
 t.mock.timers.enable({apis:['Date'],now:start*1000});
 const editable=new Run(p,createFrame(p),approaching,'ride');
 for(let j=0;j<1600&&!editable.release;j++)editable.advance(.025);
 assert.ok(editable.release);
 editable.takeControl();
 assert.equal(editable.release,null);assert.ok(!editable.commandOpen);
 const live=new Run(p,createFrame(p),{...approaching,manual:false,updated:start,reportedD:park.d-53},'ride');
 live.observe({...live.vehicle,status:'STOPPED_AT',speed:0,d:park.d,reportedD:park.d,updated:start+.1});
 for(let j=0;j<1600&&!live.release;j++)live.advance(.025);
 assert.ok(live.release);
 t.mock.timers.tick(47000);live.advance(.25);
 assert.equal(live.release,null);assert.equal(live.commandOpen,false);
 live.advance(6);assert.equal(live.commandOpen,false);
});

test('all automatic route patterns reach every marker continuously, including short-turn and steep approaches',t=>{
 const dt=1/24;
 let stops=0,maxError=0,lastFrame=0,peakJerk=0;
 for(const path of network.paths){
  const frame=createMetricFrame(path,terrain,alignment);
  const r=new Run(path,frame,scenario(path),'ride');
  let curve=false;
  while(!r.ended&&r.clock<8200){
   if(r.interlock||r.remaining>8){r.advance(.5);continue}
   const d=r.d,v=r.speed,a=r.a;
   r.advance(dt);
   if(r.release)curve=true;
   if(curve)peakJerk=Math.max(peakJerk,Math.abs(r.a-a)/dt);
   const dx=r.d-d;
   assert.ok(dx>=-1e-9);
   maxError=Math.max(maxError,Math.abs(dx-(r.speed+v)*.5*dt));
   if(r.interlock){
    assert.ok(curve,path.id+' / '+r.stop.name);
    assert.equal(r.speed,0);
    assert.equal(r.remaining,0);
    lastFrame=Math.max(lastFrame,dx);stops++;curve=false;
   }
  }
  assert.ok(r.ended&&r.missed===0&&r.served===path.stops.length-1,path.id);
 }
 assert.equal(stops,network.paths.reduce((n,p)=>n+p.stops.length-1,0));
 assert.ok(maxError<.00001&&lastFrame<.00001&&peakJerk<1.251);
 t.diagnostic(network.paths.length+' patterns · '+stops+' stops · peak curve jerk '+peakJerk.toFixed(3)+' m/s³ · max arrival-frame travel '+(lastFrame*1000).toFixed(4)+' mm');
});
