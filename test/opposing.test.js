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
 for(let i=1;i<26;i++)h.update([fixture()],{time:i/10,wallNow:wall+i/10});
 const opened=h.calls.at(-1);
 assert.equal(opened.state.door,1);
 const departure=fixture({status:'IN_TRANSIT_TO',speed:4.5,d:transverseBerth+1});
 departure.stopId=opposite.stops.find(s=>s.side!==opened.state.side).id;
 for(let i=26;i<52;i++){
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


test('an opposite train first reported near a watched station runs in with closed doors and does not jump to the berth',()=>{
 const h=harness(),v=fixture();
 h.update([]);
 for(let i=1;i<=400;i++)h.update([{...v,updated:wall+i/10}],{time:i/10,wallNow:wall+i/10});
 assert.equal(h.built.length,1);
 assert.ok(h.calls[0].d>sceneBerth+160&&h.calls[0].state.door===0);
 assert.ok(h.calls.at(-1).state.door===1);
 for(let j=1;j<h.calls.length;j++){
  const a=h.calls[j-1],b=h.calls[j];
  assert.ok(a.d-b.d>=-1e-8&&a.d-b.d<=1.49);
  if(b.state.door>0) assert.equal(b.state.speed,0);
 }
 const berth=h.calls.at(-1).d;
 h.update([],{time:40.1,wallNow:wall+40.1});
 assert.equal(h.calls.at(-1).d,berth);assert(h.calls.at(-1).state.door<1);
 assert.equal(h.disposed.length,0);
 h.update([],{time:40.2,wallNow:wall+160.1});
 assert.equal(h.disposed.length,1);
});

for(const [name,depth] of [['Harvard',4.788],['Porter',3.762]]){
 test(name+' opposite train uses its own stacked track frame rather than the player’s deck',async()=>{
  const {default:terrain}=await import('../data/city-terrain.json',{with:{type:'json'}});
  const a=path('Red-3-0'), b=path('Red-3-1'), frame=createMetricFrame(a,terrain,alignment);
  const d=frame.fromNative(station(a,name).d);
  const run={path:frame.path,frame,d,clock:0,live:true,speed:0,vehicle:{id:'here'}};
  const eye=frame.point(d,-2.26,2.8),stop=station(b,name),group=[],state=[];
  const traffic=new Opposing(new Scene(),run,net,alignment,{terrain,
    build:()=>({fleet:'red',dispose(){}}),
    animate:(mesh,f,dir,at,s)=>{group.push({frame:f,dir,d:at});state.push(s);}
  });
  const v={...fixture(),pathId:b.id,route:b.route,direction:b.direction,stopId:stop.id,d:stop.d};
  traffic.update([v],eye,0,'platform',camera,{eyeD:d,time:0,source:'live',wallNow:wall});
  assert.equal(group.length,1);
  const top=group[0];
  assert.equal(top.frame.path.id,b.id);
  assert.equal(top.dir,1);
  assert.equal(top.d,top.frame.fromNative(stop.d));
  assert(Math.abs(Math.abs(top.frame.point(top.d).y-frame.point(d).y)-depth)<.10,'the Red line must remain on two decks');
  assert.equal(state[0].door,1);
 });
}

test('a verified opposite replacement clears a stale footprint without creating an overlapping model',()=>{
 const h=harness(),old=fixture();
 h.update([old]);
 h.update([],{time:2,wallNow:wall+46});
 assert.equal(h.disposed.length,0);
 const newTrain=fixture({id:'R-replacement',updated:wall+48});
 h.update([old,newTrain],{time:4,wallNow:wall+48});
 assert.deepEqual(h.disposed,[old.id]);
 assert.deepEqual(h.built,[old.id,newTrain.id]);
 const last=h.calls.at(-1);
 assert(last.d>sceneBerth+150);assert.equal(last.state.door,0);
});

test('Union Square: the second track is occupied before the landing, and keeps its running clock across it',async()=>{
 const {Group}=await import('three');
 const {default:terrain}=await import('../data/city-terrain.json',{with:{type:'json'}});
 const {default:table}=await import('../data/transit-schedule.json',{with:{type:'json'}});
 const {scheduledFleet}=await import('../src/transit.js');
 const {scenicServiceTime}=await import('../src/traffic.js');
 const {ArrivalView}=await import('../src/arrival-view.js');
 const a=path('Green-D-855-0'),frame=createMetricFrame(a,terrain,alignment),stop=frame.path.stops[0];
 assert.equal(stop.id,'70504');
 const run={path:frame.path,frame,d:stop.d,clock:0,speed:0,vehicle:{id:'platform/'+stop.id}};
 const from=new Scene(),to=new Scene(),eyeD=31.89,cam=new PerspectiveCamera();
 cam.position.copy(frame.point(eyeD,-4.62,1.61));
 const observer=new Opposing(from,run,net,alignment,{terrain,build:scene=>{
   const cars=[{group:new Group()},{group:new Group()}];
   for(const car of cars)scene.add(car.group);
   return {cars,dispose(){for(const car of cars)car.group.removeFromParent()}};
 },animate(){}});
 const preview=Object.assign(Object.create(ArrivalView.prototype),{
   scene:from,walk:{target:{run,stop},connection:{end:{d:eyeD}}},opposing:observer
 });
 const scheduleNow=scenicServiceTime(16)+28*60+57.83;
 const fleet=scheduledFleet(net,table,scheduleNow).vehicles;
 preview.passing({network:net,data:{terrain,alignment}},cam,{time:1,night:0},{fleet,source:'schedule',scheduleNow});
 assert.equal(observer.active.size,1);
 const [id,item]=[...observer.active][0],before=item.d;
 assert.equal(item.other.id,'Green-D-855-1');
 assert(before>90&&before<110);
 assert.equal(from.children.length,2);
 const regular=preview.takePassing(to);
 assert.equal(preview.opposing,null);assert.equal(preview.takePassing(to),undefined);
 assert.equal(regular,observer);assert.equal(from.children.length,0);
 assert.deepEqual(to.children.map(x=>x.id),item.train.cars.map(c=>c.group.id));
 const [heard]=regular.update(fleet,cam.position,0,'platform',cam,
  {source:'schedule',scheduleNow:scheduleNow+.03,time:1.03,eyeD,speed:0});
 assert.equal(heard.id,id);assert.equal(regular.active.get(id),item);
 assert.ok(before-item.d>.04&&before-item.d<.12,'the car should move about eight centimetres, not restart its approach');
 regular.dispose();assert.equal(to.children.length,0);
});

test('A live approach carried out of a preview does not snap to a fresh stopped report at the berth',async()=>{
 const {Group}=await import('three');
 const h=harness(),v=fixture(),next=new Scene();
 h.update([]);
 for(let i=1;i<=24;i++)h.update([{...v,updated:wall+i*.1}],{time:i*.1,wallNow:wall+i*.1});
 const item=h.traffic.active.get(v.id);
 const group=new Group();item.train.cars=[{group}];h.traffic.scene.add(group);
 const before=h.calls.at(-1).d;
 assert.ok(before>sceneBerth+160);
 assert.equal(h.traffic.attach(next),h.traffic);
 assert.equal(group.parent,next);
 h.update([{...v,updated:wall+2.43}],{time:2.43,wallNow:wall+2.43});
 assert.deepEqual(h.built,[v.id]);
 assert.equal(h.traffic.active.get(v.id),item);
 assert.equal(item.door,0);assert(item.speed>0);
 assert(before-item.d>0&&before-item.d<.44);
 h.update([v],{time:2.46,wallNow:wall+2.46,excludedIds:[v.id]});
 assert.deepEqual(h.disposed,[v.id]);assert.equal(h.traffic.active.size,0);
});

test('ordinary Copley Green service renders an opposing multi-branch train on its own fitted rail',async()=>{
 const {default:terrain}=await import('../data/city-terrain.json',{with:{type:'json'}});
 const [B,C]=['Green-B','Green-C'];
 const path=net.paths.find(p=>p.route===B&&p.stops.some(s=>s.id==='70154'));
 const other=net.paths.find(p=>p.route===C&&p.stops.some(s=>s.id==='70155'));
 assert(path&&other);
 const frame=createMetricFrame(path,terrain,alignment,{fitCopley:true});
 const a=frame.path.stops.find(s=>s.id==='70154'),b=other.stops.find(s=>s.id==='70155');
 const run={path:frame.path,frame};
 const observer=new Opposing(new Scene(),run,net,alignment,{terrain});
 assert(observer.stacked(other,a.d,b.d));
 const mine=observer.stackFrame({other,d:a.d,nativeMark:b.d});
 assert.equal(mine.copleyPhysical,true);
 const stop=mine.path.stops.find(s=>s.id==='70155');
 assert(Math.abs(mine.point(stop.d).y+6.14)<.014);
 assert.equal(observer.stackFrame({other,d:a.d,nativeMark:b.d}),mine);
});
