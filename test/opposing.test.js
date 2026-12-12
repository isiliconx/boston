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
