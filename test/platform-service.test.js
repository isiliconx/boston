import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import {createFrame,createMetricFrame} from '../src/geometry.js';
import {PlatformService,platformMatches,boardRun,LIVE_BOARDING_MAX_AGE} from '../src/platform-service.js';
import {Run,scenario} from '../src/service.js';
import {scheduledFleet,scheduledStopWindow} from '../src/transit.js';

const base=Date.parse('2026-12-10T17:00:00Z')/1000;
const midnight=Date.parse('2026-12-10T05:00:00Z')/1000;
const find=id=>network.paths.find(p=>p.id===id);
const station=(path,id)=>path.stops.find(s=>s.parentId===id);
const a=find('Red-1-0'), b=find('Red-3-0');
const oldStop=station(a,'place-knncl'), newStop=station(b,'place-knncl');
const oldIndex=a.stops.indexOf(oldStop);
const origin=(path,stop,depart)=>depart-path.stops.indexOf(stop)*90;
const mkGroup=(path,stop,stationDeparture)=>({pathId:path.id,serviceId:'weekday',
  times:path.stops.flatMap((_,i)=>[i*90,i*90]),departures:[origin(path,stop,stationDeparture-midnight)]});
const timetable={services:{weekday:{start:20261210,end:20261210,days:8,exceptions:{}}},
  groups:[mkGroup(a,oldStop,base+4),mkGroup(b,newStop,base+55),mkGroup(a,oldStop,base+110)]};
const archivedFleet=scheduledFleet(network,timetable,base);
const original=archivedFleet.vehicles.find(v=>v.pathId===a.id&&v.status==='STOPPED_AT'&&v.stopId===oldStop.id);
assert(original,'fixture origin train is at the right station');
const frame=createFrame(a);
function makeWait({mode='schedule',at=base,old=original}={}){
  const run=new Run(a,frame,old,'ride');
  return new PlatformService({network,timetable}).wait({run,stop:oldStop,mode,now:at,scheduleNow:at});
}
function report({id='R-incoming',path=b,stop=newStop,d=stop.d-74,status='IN_TRANSIT_TO',speed=6,updated=base,tripId='T1'}={}){
  return {id,pathId:path.id,d,reportedD:d,speed,status,updated,route:path.route,direction:path.direction,
    stopId:stop.id,stationId:stop.parentId,headsign:path.headsign,tripId,label:'1912'};
}
function advance(wait,start,end,inputs=()=>({})){
  let outputs=[];
  const dt=.1;
  for(let ms=Math.ceil(start*10);ms<=Math.floor(end*10);ms++){
    const sec=ms/10;
    outputs.push(wait.update({dt,now:base+sec,scheduleNow:base+sec,...inputs(sec)}));
  }
  return outputs;
}

test('platform keys include Red/Green trunk equivalents, not opposite track or adjacent platform',()=>{
  const shared=platformMatches(network,a,oldStop);
  assert(shared.some(m=>m.path.id===b.id));
  assert(shared.every(m=>m.direction===a.direction&&m.stop.id===oldStop.id));
  assert(!platformMatches(network,a,station(a,'place-jfk')).some(m=>m.path.id===b.id),'different JFK islands');
  const green=find('Green-B-812-0');
  const park=station(green,'place-pktrm'),arlington=station(green,'place-armnl');
  assert(!platformMatches(network,green,park).some(m=>m.path.id==='Green-C-832-0'),'numbered Park Street tracks distinct');
  assert(platformMatches(network,green,arlington).some(m=>m.path.id==='Green-C-832-0'),'Green trunk shared platform');
  assert.equal(platformMatches(network,a,a.stops.at(-1)).length,0,'do not board trip at final stop');
});
test('scheduled train remains independent, constrains approach, closes before published departure',()=>{
  const wait=makeWait();
  const early=advance(wait,0,14,()=>({occupied:true}));
  assert(early.every(o=>o.phase==='waiting'&&!o.visible&&!o.canBoard));
  assert.equal(early.at(-1).vehicle.pathId,b.id);
  const outputs=advance(wait,14.1,68), visible=outputs.filter(o=>o.visible);
  assert(visible.some(o=>o.phase==='approach'&&o.d<oldStop.d-130));
  assert(visible.some(o=>o.phase==='boarding'&&o.canBoard));
  assert(visible.some(o=>o.phase==='departing'&&o.d>oldStop.d+8));
  for(let i=1;i<visible.length;i++){
    assert(visible[i].d>=visible[i-1].d-.09,'never jumps backwards');
    assert(visible[i].d-visible[i-1].d<1.55,'no visual teleport');
  }
  assert.equal(wait.board(),null,'missed the train');
  assert(!outputs.some(o=>o.vehicle?.id===original.id));
  const next=advance(wait,68.1,86).at(-1);
  assert.equal(next.path.id,a.id);
  assert.notEqual(next.vehicle.id,original.id);
});
test('scheduled boardRun transfers the opened berth and honors the same departure',()=>{
  const wait=makeWait();
  advance(wait,0,47);
  const ready=wait.update({dt:.1,now:base+47.1,scheduleNow:base+47.1});
  assert(ready.canBoard);
  const transfer=wait.board();
  assert.equal(transfer.path.id,b.id);
  assert.equal(transfer.d,oldStop.d);
  assert.equal(transfer.nativeD,newStop.d);
  assert.equal(transfer.stopIndex,b.stops.indexOf(newStop));
  assert.equal(wait.board(),null,'transition is one shot');
  const target=createMetricFrame(b);
  const run=boardRun(transfer,target);
  assert.equal(run.d,target.fromNative(newStop.d));
  assert.equal(run.door,transfer.door);
  assert.equal(run.next,transfer.index);
  const event=scheduledStopWindow(transfer.vehicle.schedule,b,transfer.index);
  assert.equal(event.departure,base+55);
  run.advance(event.closeAt-run.serviceTime-.15);
  assert.equal(run.commandOpen,true);
  assert.equal(run.doorLabel,'Doors open');
  run.advance(.30);
  assert.equal(run.commandOpen,false);
  assert.equal(run.doorLabel,'Doors closing');
  assert.equal(run.speed,0);
  run.advance(4);
  assert.equal(run.doorLabel,'');
  assert(run.speed>0);
});
test('live wait cannot use the demo, skips stale or wrong-direction observations, waits for actual berth',()=>{
  const wait=makeWait({mode:'live'});
  const wrong=find('Red-3-1'), wrongStop=station(wrong,'place-knncl');
  const bland=advance(wait,0,4,()=>({fleet:[...archivedFleet.vehicles,report({updated:base-LIVE_BOARDING_MAX_AGE-6}),
    report({id:'R-opposite',path:wrong,stop:wrongStop,d:wrongStop.d})]}));
  assert(bland.every(o=>o.phase==='waiting'&&!o.canBoard));
  const unrelated=station(b,'place-cntsq');
  const approaching=advance(wait,4.1,8,sec=>({fleet:[report({updated:base+sec,d:newStop.d-50+(sec-4.1)*4})]}));
  assert(approaching.every(o=>o.phase==='approach'&&!o.canBoard));
  const falseStop=advance(wait,8.1,14,sec=>({fleet:[report({updated:base+sec,d:newStop.d-2,status:'STOPPED_AT',stop:unrelated,speed:0})]}));
  assert(falseStop.every(o=>!o.canBoard));
  const confirming=advance(wait,14.1,37,sec=>({fleet:[report({updated:base+sec,d:newStop.d,status:'STOPPED_AT',speed:0})]}));
  assert(confirming.some(o=>o.phase==='boarding'&&o.canBoard));
  const claim=wait.board({now:base+37});
  assert(claim?.live);
  assert.equal(claim.nativeD,newStop.d);
});
test('stale live boarding stops immediately and departure on movement does not wait for a player',()=>{
  const frameWait=()=>makeWait({mode:'live'});
  const stopped=sec=>report({updated:base+sec,d:newStop.d,status:'STOPPED_AT',speed:0});
  const wait=frameWait();
  assert(advance(wait,0,25,sec=>({fleet:[stopped(sec)]})).at(-1).canBoard);
  const lost=wait.update({dt:.1,now:base+26,scheduleNow:base+26,fleet:[]});
  assert.equal(lost.phase,'untracked');assert.equal(lost.canBoard,false);assert.equal(wait.board(),null);
  const stale=wait.update({dt:.1,now:base+26+LIVE_BOARDING_MAX_AGE,fleet:[stopped(25)]});
  assert(!stale.canBoard);
  const fresh=frameWait();
  advance(fresh,0,25,sec=>({fleet:[stopped(sec)]}));
  const up=b.stops[b.stops.indexOf(newStop)+1];
  const outgoing=advance(fresh,25.1,40,sec=>({fleet:[report({updated:base+sec,stop:up,d:newStop.d+(sec-25)*4,speed:4})]}));
  assert(!outgoing.some(o=>o.canBoard));
  assert(outgoing.some(o=>o.phase==='departing'&&o.d>oldStop.d+20));
  assert.equal(fresh.board(),null);
});
test('ordinary live ride closes on report, without waiting for generic dwell and without false dwell',t=>{
  t.mock.timers.enable({apis:['Date'],now:base*1000});
  const mark=report({path:a,stop:oldStop,d:oldStop.d,status:'STOPPED_AT',speed:0});
  const run=new Run(a,frame,mark,'ride');
  run.advance(2);
  assert(run.commandOpen);
  const next=a.stops[oldIndex+1];
  t.mock.timers.setTime((base+3)*1000);
  run.observe({...mark,stopId:next.id,stationId:next.parentId,updated:base+3,status:'IN_TRANSIT_TO',reportedD:oldStop.d+4,d:oldStop.d+4,speed:4});
  run.advance(.2);
  assert.equal(run.commandOpen,false);
  assert.equal(run.next,oldIndex+1);
  assert(run.door<1&&run.speed===0);
  const noEvidence=new Run(a,frame,report({path:a,stop:oldStop,d:oldStop.d-1,speed:3,updated:base+3}),'ride');
  noEvidence.advance(20);
  assert.equal(noEvidence.commandOpen,false,'future ETA alone does not open the doors');
  assert.equal(noEvidence.served,0);
});

test('a long timetable wait shows the next real archive call before a vehicle is in the active map fleet',()=>{
  const after=base+1260;
  const sparse={...timetable,groups:[...timetable.groups.slice(0,1),mkGroup(b,newStop,after)]};
  const run=new Run(a,frame,original,'ride');
  const wait=new PlatformService({network,timetable:sparse}).wait({run,stop:oldStop,now:base,scheduleNow:base});
  const queued=wait.update({now:base,scheduleNow:base});
  assert.equal(queued.phase,'waiting');
  assert(queued.eta>1200);
  assert.equal(queued.next.headsign,b.headsign);
  assert(!scheduledFleet(network,sparse,base).vehicles.some(v=>v.id===queued.vehicle.id));
  assert(advance(wait,after-base-38,after-base-7).some(s=>s.canBoard));
});

test('Blue short turn preserves the occupied berth despite differently indexed native station marks',()=>{
  const old=find('Blue-6-0'),future=find('Blue-8-0');
  const os=station(old,'place-orhte'),ds=station(future,'place-orhte');
  const first=createMetricFrame(old),second=createMetricFrame(future);
  const d0=first.fromNative(os.d),d1=second.fromNative(ds.d);
  const xyz=first.point(d0);
  assert(xyz.distanceTo(second.point(d1))>8);
  const index=future.stops.indexOf(ds);
  const v={...scenario(future,index),isScheduled:true};
  const r=boardRun({path:future,vehicle:v,stop:ds,index,d:d0,nativeD:ds.d,dwell:5,door:1,side:ds.side,
    live:false,anchor:{x:xyz.x,y:xyz.y,z:xyz.z,yaw:first.yaw(d0)}},second);
  assert(xyz.distanceTo(second.point(r.d))<1.2);
  assert.equal(r.commandOpen,true);
  assert.equal(r.next,index);
});

test('an active platform wait keeps advancing when the overview demonstration clock wraps',()=>{
  const wait=makeWait();
  const first=wait.update({now:base,scheduleNow:base});
  assert(first.eta>15);
  const later=wait.update({dt:.5,now:base+.5,scheduleNow:base-43_200});
  assert.equal(later.eta,first.eta-.5);
  assert.equal(later.waitSeconds,.5);
});
test('A first STOPPED_AT fix already at the platform does not spend its dwell on a fictional approach',()=>{
 const wait=makeWait({mode:'live'});
 const v=report({updated:base-3,d:newStop.d,status:'STOPPED_AT',speed:0});
 const o=wait.update({dt:.1,now:base,scheduleNow:base,fleet:[v]});
 assert.equal(o.phase,'boarding');assert.equal(o.d,oldStop.d);assert.equal(o.door,1);
 assert.ok(o.canBoard);
 const slow=makeWait({mode:'live'});
 const aged=slow.update({dt:.1,now:base,scheduleNow:base,fleet:[{...v,updated:base-LIVE_BOARDING_MAX_AGE}]});
 assert.ok(!aged.canBoard&&!aged.visible);
});
