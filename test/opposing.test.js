import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import net from '../data/network.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createFrame,createMetricFrame} from '../src/geometry.js';
import {Opposing,opposingProjection} from '../src/opposing.js';

const path=id=>net.paths.find(p=>p.id===id);
const primary=path('Red-1-0'),opposite=path('Red-1-1');
const station=(p,name)=>p.stops.find(s=>s.name===name);
const primaryFrame=createFrame(primary);
const sceneBerth=station(primary,'Kendall/MIT').d;
const transverseBerth=station(opposite,'Kendall/MIT').d;
const wall=1_797_098_000;
const camera=new PerspectiveCamera();
const fixture=({id='R-opposite',d=transverseBerth,speed=null,isScheduled=false,updated=wall,status='STOPPED_AT'}={})=>({
  id,pathId:opposite.id,route:opposite.route,direction:opposite.direction,stopId:station(opposite,'Kendall/MIT').id,
  d,speed,status,updated,isScheduled,tripId:'trip-'+id
});
function harness(runDistance=sceneBerth+1800,sourceFrame=primaryFrame,runningPath=primary,overlay){
  const scene=new Scene();
  const built=[],disposed=[],calls=[];
  const run={path:runningPath,frame:sourceFrame,d:runDistance,clock:0,live:true,speed:9,vehicle:{id:'R-player'}};
  const build=(_scene,_path,v)=>{
    const id=v.id;
    built.push(id);
    return {id,fleet:'fixture',dispose:()=>disposed.push(id)};
  };
  const animate=(train,frame,direction,d,state)=>calls.push({id:train.id,d,direction,state,frame});
  const traffic=new Opposing(scene,run,net,overlay,{build,animate});
  const eye=sourceFrame.point(sceneBerth,3,1.65);
  return {run,traffic,built,disposed,calls,eye,update:(fleet,opts={})=>traffic.update(fleet,eye,0,'platform',camera,
    {time:run.clock,eyeD:sceneBerth,speed:0,wallNow:wall,...opts})};
}

test('opposite train is located around the player on platform, not the departed player train',()=>{
  const h=harness();
  const near=h.update([fixture()]);
  assert.equal(near.length,1);
  assert(near[0].distance<30);
  assert.equal(h.calls[0].direction,-1);
  assert(Math.abs(h.calls[0].d-sceneBerth)<20);
  assert.equal(h.calls[0].state.door,1);
  const d=h.calls[0].d;
  h.run.clock+=.33;
  h.update([fixture()]);
  assert.equal(h.calls.at(-1).d,d,'no fictitious 9m/s glide with no reported speed');
});
test('live visual rejects simulated and stale trains and reserves the candidate immediately',()=>{
  const h=harness(sceneBerth+1500);
  const keep=fixture(),fake=fixture({id:'schedule-fake',isScheduled:true}),stale=fixture({id:'R-stale',updated:wall-121});
  h.update([keep,fake,stale]);
  assert.deepEqual(h.built,[keep.id]);
  h.run.clock+=.02;
  assert.deepEqual(h.update([keep,fake],{excludedIds:[keep.id]}),[]);
  assert.deepEqual(h.disposed,[keep.id]);
});
test('one physical opposite lane cannot draw overlapping observed consist envelopes',()=>{
  const h=harness();
  const one=fixture({id:'R-first',d:transverseBerth+4}),two=fixture({id:'R-overlap',d:transverseBerth+14}),
    three=fixture({id:'R-separated',d:transverseBerth+190});
  h.update([one,two,three]);
  assert(h.built.includes(three.id));
  assert.equal(h.built.filter(id=>id===one.id||id===two.id).length,1);
  assert.equal(h.built.length,2);
});
test('a near-coincident terminal track is not treated as an invented parallel rail',()=>{
  const p=path('Blue-6-0'),q=path('Blue-6-1');
  const frame=createMetricFrame(p,null,alignment), stop=p.stops.at(-1),d=frame.fromNative(stop.d);
  const run={path:p,frame};
  assert.equal(opposingProjection(run,q,alignment,{d:q.stops[0].d},d,frame.point(d,3,2)),null);
});

// This is a rendered pose test with the real schedule and frame projection,
// not merely a test of the route interpolation helper.
test('a close scheduled train crosses Park, berths, slides both leaves, then accelerates on the same clock',async()=>{
 const {default:table}=await import('../data/transit-schedule.json',{with:{type:'json'}});
 const {scheduledFleet}=await import('../src/transit.js');
 const {scenicServiceTime}=await import('../src/traffic.js');
 const base=scenicServiceTime(16)+26*60;
 const a=path('Red-3-0'),frame=createMetricFrame(a,null,alignment),d=frame.fromNative(station(a,'Park Street').d);
 const h=harness(d,frame,a,alignment),eye=frame.point(d,1.34,1.63);
 const sample=t=>scheduledFleet(net,table,t).vehicles.filter(v=>v.pathId==='Red-3-1'&&
  Math.abs(v.d-station(path(v.pathId),'Park Street').d)<170);
 let fleet,doorMoves=0,latest,openAtD;
 for(let i=0;i<=24*37;i++){
  const time=base+31+i/24;
  if(i%24===0)fleet=sample(time);
  assert.equal(fleet.length,1);
  h.traffic.update(fleet,eye,0,'platform',camera,{eyeD:d,time:i/24,scheduleNow:time,source:'schedule',speed:0});
  assert.equal(h.calls.length,i+1);
  const current=h.calls.at(-1);
  const {door,speed,side}=current.state;
  assert.equal(side==null,false);
  assert.ok(door>=0&&door<=1);
  if(door>0){
   assert.equal(speed,0);assert.equal(side,0);
   openAtD??=current.d;
   assert.ok(Math.abs(current.d-openAtD)<1e-6,'no drift while the doors are open');
   if(door<1)doorMoves++;
  }
  if(latest){
   assert.ok(current.d<=latest.d+.0001,'never reverses');
   assert.ok(Math.abs((latest.d-current.d)*24-speed)<.23,'does not jump on the 1.15 second spatial update: '+i+' '+(latest.d-current.d)*24+' vs '+speed);
   assert.ok(Math.abs(door-latest.state.door)<.031);
  }
  latest=current;
 }
 assert.ok(doorMoves>60);
 assert.ok(latest.state.speed>1);
 assert.equal(h.built.length,1);assert.equal(h.disposed.length,0);
});

test('late reports never drag a half-open consist down the platform or switch the closing side',()=>{
 const h=harness();
 const incoming=fixture({status:'IN_TRANSIT_TO',speed:1.6,d:transverseBerth-.25});
 h.update([incoming]);
 assert.equal(h.calls.at(-1).state.door,0);
 for(let i=1;i<18;i++)h.update([fixture()],{time:i/10,wallNow:wall+i/10});
 const opened=h.calls.at(-1);
 assert.equal(opened.state.door,1);
 const departure=fixture({status:'IN_TRANSIT_TO',speed:4.5,d:transverseBerth+1});
 departure.stopId=opposite.stops.find(s=>s.side!==opened.state.side).id;
 for(let i=18;i<44;i++){
  h.update([departure],{time:i/10,wallNow:wall+i/10});
  const last=h.calls.at(-1);
  if(last.state.door>0){
   assert.equal(last.state.side,opened.state.side);
   assert.equal(last.d,opened.d);assert.equal(last.state.speed,0);
  }
 }
 assert.equal(h.calls.at(-1).state.door,0);
 assert.ok(h.calls.at(-1).state.speed>0&&h.calls.at(-1).state.speed<=1.2);
 assert.ok(h.calls.at(-1).d<opened.d);
});
