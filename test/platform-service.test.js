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
  assert(early.every(o=>!o.canBoard));
  for(const o of early.filter(o=>o.visible))assert(o.phase==='approach'&&o.behindTrain&&o.d+wait.half<oldStop.d-wait.half-17);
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
  const rest=advance(wait,68.1,98);
  const trailing=rest.filter(o=>o.vehicle?.pathId===b.id&&o.visible);
  assert.ok(trailing.at(-1).d-oldStop.d>=wait.clear-1.60,'rear is fully clear of the view corridor');
  const next=rest.find(o=>o.path?.id===a.id);
  assert(next,'real next branch appears after the preceding tail clears');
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
test('A standing train is seeded only when already documented at the time the player opens the platform view',()=>{
 const wait=makeWait({mode:'live'});
 const v=report({updated:base-3,d:newStop.d,status:'STOPPED_AT',speed:0});
 const o=wait.update({dt:0,now:base,scheduleNow:base,fleet:[v]});
 assert.equal(o.phase,'boarding');assert.equal(o.d,oldStop.d);assert.equal(o.door,1);
 assert.ok(o.canBoard);
 const slow=makeWait({mode:'live'});
 const aged=slow.update({dt:.1,now:base,scheduleNow:base,fleet:[{...v,updated:base-LIVE_BOARDING_MAX_AGE}]});
 assert.ok(!aged.canBoard&&!aged.visible);
});

test('a standing train survives a reporting gap visually but closes immediately for boarding',()=>{
  const wait=makeWait({mode:'live'});
  const stop=report({d:newStop.d,status:'STOPPED_AT',speed:0});
  const sample=sec=>wait.update({dt:.1,now:base+sec,fleet:[stop]});
  assert(advance(wait,0,44.9,()=>({fleet:[stop]})).at(-1).canBoard);
  const lost=sample(45);
  assert.equal(lost.phase,'untracked');assert(lost.visible);assert(!lost.canBoard);
  assert.equal(lost.next,null);assert.equal(lost.lastReport.id,stop.id);
  assert.equal(wait.board(),null);
  const held=advance(wait,45.1,82,()=>({fleet:[stop]}));
  assert(held.every(q=>q.visible&&q.phase==='untracked'&&!q.canBoard&&q.speed===0&&q.d===oldStop.d));
  assert.equal(held.at(-1).door,0);
  const moving=report({stop:b.stops[b.stops.indexOf(newStop)+1],d:newStop.d+37,speed:9,updated:base+82.1});
  const outgoing=advance(wait,82.1,92,()=>({fleet:[moving]}));
  assert(outgoing.every(q=>q.visible&&!q.canBoard&&q.phase==='departing'));
  assert(outgoing.at(-1).d>oldStop.d+34);
});
test('appearance at an old stop is capped at map expiry; an unconfirmed approach does not get a long hold',()=>{
  const wait=makeWait({mode:'live'});
  const stop=report({d:newStop.d,status:'STOPPED_AT',speed:0});
  assert(advance(wait,0,119.9,()=>({fleet:[stop]})).at(-1).visible);
  const expired=wait.update({dt:.1,now:base+120,fleet:[stop]});
  assert(!expired.visible&&!expired.canBoard&&!expired.next);
  const other=makeWait({mode:'live'}),moving=report();
  assert(advance(other,0,4,()=>({fleet:[moving]})).at(-1).visible);
  const lost=advance(other,4.1,12,()=>({fleet:[]})).at(-1);
  assert(!lost.visible&&!lost.canBoard);
});
test('a confirmed replacement clears an expired berth and rolls from outside the platform before boarding',()=>{
  const wait=makeWait({mode:'live'});
  const old=report({d:newStop.d,status:'STOPPED_AT',speed:0});
  const next=report({id:'R-new',tripId:'T2',path:a,stop:oldStop,d:oldStop.d,status:'STOPPED_AT',speed:0,updated:base+54});
  const stopped=advance(wait,0,57,()=>({fleet:[old]})).at(-1);
  assert(stopped.visible&&!stopped.canBoard);
  const q=wait.update({dt:.1,now:base+57.1,fleet:[old,next]});
  assert(q.visible&&!q.canBoard&&q.d<oldStop.d-160);assert.equal(q.vehicle.id,'R-new');
  assert.equal(wait.board(),null);
  const through=advance(wait,57.2,91,sec=>({fleet:[old,{...next,updated:base+sec}]}));
  assert(through.every(o=>o.vehicle?.id==='R-new'));
  assert.equal(wait.board()?.vehicle.id,'R-new');assert.equal(wait.board(),null);
});
test('fresh confirmation can restore a closed platform without changing trains',()=>{
  const wait=makeWait({mode:'live'}),stop=report({d:newStop.d,status:'STOPPED_AT',speed:0});
  const held=advance(wait,0,57,()=>({fleet:[stop]})).at(-1);
  assert(held.visible&&!held.canBoard);assert.equal(held.door,0);
  const resumed=advance(wait,57.1,59,()=>({fleet:[{...stop,updated:base+56}]}));
  assert(!resumed[0].canBoard);assert(resumed.at(-1).canBoard);
  assert.equal(wait.board()?.vehicle.id,stop.id);
});
test('the train a rider just left keeps its last verified pose only until expiry or a real replacement',t=>{
  t.mock.timers.enable({apis:['Date'],now:base*1000});
  const platform=()=>{const r=report({id:'original-ride',path:a,stop:oldStop,d:oldStop.d,status:'STOPPED_AT',speed:0});
    const line=new Run(a,frame,r,'ride');
    const wait=new PlatformService({network}).wait({run:line,mode:'live',now:base});
    return {r,line,wait}};
  const {r,line,wait}=platform();
  line.advance(2);
  assert(!wait.holdOriginal([r],base+2));
  t.mock.timers.setTime((base+61)*1000);line.advance(2.2);
  assert(!line.commandOpen&&!line.door&&!line.confirmedLiveBerth);
  assert(wait.holdOriginal([r],base+61));
  assert(wait.holdOriginal([report({updated:base+61})],base+61));
  const confirmed=report({d:newStop.d,status:'STOPPED_AT',speed:0,updated:base+61});
  assert(!wait.holdOriginal([r,confirmed],base+61));
  assert(!wait.holdOriginal([r],base+120));
  const up=a.stops[a.stops.indexOf(oldStop)+1];
  const moving=report({path:a,id:r.id,tripId:r.tripId,stop:up,d:oldStop.d+36,speed:8,updated:base+61});
  line.observe(moving);line.advance(7);
  assert(!line.commandOpen&&line.speed>1&&line.d>oldStop.d+8);
});

test('next-stop report after a radio gap releases a previously confirmed berth without a ten metre GPS jump',t=>{
  t.mock.timers.enable({apis:['Date'],now:base*1000});
  const path=find('Green-C-832-0');
  const stop=path.stops.find(q=>q.name==='Arlington'),i=path.stops.indexOf(stop),next=path.stops[i+1];
  const observation=report({id:'G-test',path,stop,d:stop.d,status:'STOPPED_AT',speed:0});
  const calls=[];
  const run=new Run(path,createFrame(path),observation,'ride',e=>calls.push(e));
  run.advance(2);assert(run.commandOpen&&run.docked);
  t.mock.timers.setTime((base+52)*1000);run.advance(2);
  assert(!run.commandOpen&&run.door===0&&run.docked&&run.next===i);
  assert.equal(calls.filter(e=>e.kind==='depart').length,0);
  const onward=report({id:'G-test',path,stop:next,d:stop.d+2,status:'IN_TRANSIT_TO',speed:null,updated:base+51});
  run.observe({...onward,tripId:'other'});run.advance(.1);
  assert(run.docked&&run.next===i&&!run.commandOpen);
  run.observe(onward);run.advance(.1);
  assert.equal(run.next,i+1);assert(!run.commandOpen);
  run.observe(onward);run.advance(5);
  assert(run.d>stop.d+4&&run.speed>1);
  assert.equal(calls.filter(e=>e.kind==='depart').length,1);
});
test('a restored stop for the original train reopens only on fresh stop evidence',t=>{
  t.mock.timers.enable({apis:['Date'],now:base*1000});
  const observed=report({path:a,stop:oldStop,d:oldStop.d,status:'STOPPED_AT',speed:0});
  const calls=[];
  const run=new Run(a,frame,observed,'ride',e=>calls.push(e));
  run.advance(2);
  t.mock.timers.setTime((base+54)*1000);run.advance(2);
  run.observe({...observed,updated:base+54,status:'IN_TRANSIT_TO'});run.advance(1.5);
  assert.equal(run.next,oldIndex);assert(!run.commandOpen);assert.equal(run.speed,0);
  t.mock.timers.setTime((base+55)*1000);
  run.observe({...observed,updated:base+55});run.advance(2);
  assert(run.confirmedLiveBerth&&run.commandOpen&&run.door===1&&run.docked);
  assert.equal(run.lostBerth,null);
  assert.equal(run.served,0);assert.equal(run.stopErrors.length,0);
  assert.deepEqual(calls.map(c=>c.kind),['boarding']);
  assert.equal(calls.filter(e=>e.kind==='depart').length,0);
});


test('first stop fix during an active wait never opens doors until the visible train stops',()=>{
  const wait=makeWait({mode:'live'});
  advance(wait,0,3);
  const fix=report({d:newStop.d,status:'STOPPED_AT',speed:0,updated:base+3.1});
  const arrival=advance(wait,3.1,35,sec=>({fleet:[{...fix,updated:base+sec}]}));
  assert(arrival[0].visible&&arrival[0].d<oldStop.d-170&&!arrival[0].canBoard);
  assert(arrival.some(o=>o.canBoard));
  let last=arrival[0];
  for(const next of arrival.slice(1)){
    assert(next.d>=last.d-1e-8&&next.d-last.d<1.49);
    if(next.door>0)assert(next.speed<.10&&Math.abs(next.d-oldStop.d)<.001);
    last=next;
  }
});
test('brief unseen berth or stale report never grants boarding or extends the real stop',()=>{
  const wait=makeWait({mode:'live'});
  wait.update({dt:0,now:base});
  const fix=report({d:newStop.d,status:'STOPPED_AT',speed:0,updated:base+2.5});
  const up=b.stops[b.stops.indexOf(newStop)+1];
  const brief=advance(wait,2.5,51,sec=>({fleet:[sec<10?fix:report({d:newStop.d+76,stop:up,speed:8,updated:base+sec})]}));
  assert(brief[0].visible&&brief[0].phase==='approach');
  assert(brief.every(o=>!o.canBoard&&o.door===0));
  assert(brief.some(o=>o.phase==='departing'&&o.d>oldStop.d+135));
  assert.equal(wait.board(),null);
});

test('every stock family can approach behind an occupied schedule berth and fully clear without a pose teleport',()=>{
 const ids=['Red-3-0','Orange-3-0','Blue-6-0','Green-B-812-0','Green-C-832-0','Green-D-855-0','Green-E-886-0','Mattapan-_-0'];
 for(const id of ids){
  const p=find(id), stop=p.stops[Math.ceil(p.stops.length*.42)];
  const r=new Run(p,createFrame(p),scenario(p,p.stops.indexOf(stop)),'ride');
  const timetable={services:{weekday:{start:20261210,end:20261210,days:8,exceptions:{}}},groups:[mkGroup(p,stop,base+58)]};
  const w=new PlatformService({network,timetable}).wait({run:r,stop,now:base,scheduleNow:base});
  const timeline=advance(w,0,130,s=>({occupied:s<18}));
  assert(timeline.slice(0,180).filter(v=>v.visible).every(v=>v.behindTrain));
  assert(timeline.slice(180).every(v=>!v.behindTrain));
  const visible=timeline.filter(v=>v.visible);
  assert(visible.length>150,id);
  assert.ok(visible[0].d+w.half<stop.d-36,id+' first nose upstream of platform');
  assert.ok(visible.slice(0,timeline.slice(0,180).filter(v=>v.visible).length).every(v=>v.d+w.half<=stop.d-w.half-17),id+' no overlapping envelopes');
  assert(visible.some(v=>v.canBoard),id+' boarding opportunity');
  assert.ok(visible.at(-1).d-w.half>stop.d+70,id+' rear runs away before removal');
  assert.ok(!timeline.at(-1).visible,id+' cleared');
  for(let i=1;i<visible.length;i++){
   const [last,v]=visible.slice(i-1,i+1);
   assert(Math.abs(v.d-last.d)<w.limit*.1+.07,id+' contiguous poses');
   if(v.door>0)assert(v.speed<.11,id+' never rolls with open doors');
  }
 }
});

test('a clear timetable approach reaches rest at the call, with no rolling through a zero countdown',t=>{
 const ids=['Red-3-0','Orange-3-0','Blue-6-0','Green-B-812-0','Green-C-832-0','Green-D-855-0','Green-E-886-0','Mattapan-_-0'];
 let trials=0,peak=0,late=0;
 for(const id of ids){
  const p=find(id),stop=p.stops[Math.ceil(p.stops.length*.42)];
  const run=new Run(p,createFrame(p),scenario(p,p.stops.indexOf(stop)),'ride');
  const timetable={services:{weekday:{start:20261210,end:20261210,days:8,exceptions:{}}},groups:[mkGroup(p,stop,base+58)]};
  const service=new PlatformService({network,timetable});
  for(const fps of [2,10,24,60]){
   const w=service.wait({run,stop,now:base,scheduleNow:base});
   let last=null,arrive=null,touched=false;
   for(let k=0;k<58*fps;k++){
    const now=base+k/fps,dt=1/fps;
    const o=w.update({dt:k?dt:0,now,scheduleNow:now});
    if(!o.visible)continue;
    arrive??=w.active.call.arrival;
    if(last){
     assert.ok(o.d>=last.d-1e-6&&o.d-last.d<=w.limit*dt+.0001);
     assert.ok(o.speed<=last.speed+.0001,'no acceleration toward these clear stops');
     const decel=(last.speed-o.speed)/dt;
     peak=Math.max(peak,decel);assert.ok(decel<=1.025,id+' brake '+decel);
    }else assert(o.d+w.half<stop.d-36,id+' nose first appears before the platform');
    if(o.phase==='boarding'){
     assert.equal(o.speed,0);assert.equal(o.d,stop.d);
     assert.ok(now>=arrive&&now-arrive<dt+.0001,id+' opened late: '+(now-arrive));
     late=Math.max(late,now-arrive);touched=true;break;
    }
    assert.equal(o.door,0);assert(!o.canBoard);last=o;
   }
   assert(touched,id+' lacks berth');trials++;
  }
 }
 t.diagnostic(trials+' approaches, peak decel '+peak.toFixed(3)+' m/s², worst late '+late.toFixed(3)+' s');
});
