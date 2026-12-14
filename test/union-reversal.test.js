import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {PlatformService,boardRun} from '../src/platform-service.js';
import {Run,scenario} from '../src/service.js';
import {scheduledStopWindow} from '../src/transit.js';

const base=Date.parse('2026-12-10T17:00:00Z')/1000;
const midnight=Date.parse('2026-12-10T05:00:00Z')/1000;
const station='70504', departure=150, arrival=departure-19;
const dPath='Green-D-855-0',ePath='Green-E-885-0';
const paths=new Map(network.paths.map(p=>[p.id,p]));
function setup(id=dPath,{mode='schedule',inbound=false,realOriginal=false,earlierDeparture,secondDeparture,callPath=id}={}){
  const p=paths.get(id),f=createMetricFrame(p,terrain,alignment),r=new Run(p,f,scenario(p),'ride');
  r.platformOnly=!realOriginal;
  const groups=[{pathId:callPath,serviceId:'weekday',times:paths.get(callPath).stops.flatMap((_,i)=>[i*90,i*90]),
    departures:[earlierDeparture,departure,secondDeparture]
      .filter(Number.isFinite).map(at=>base-midnight+at)}];
  if(inbound){
    const q=paths.get('Green-D-855-1'),index=q.stops.length-2;
    const times=q.stops.flatMap((_,i)=>[i*90,i*90]);
    const segment=inbound==='long'?420:36;
    const enters=inbound==='tail'?departure+4:78;
    times[times.length-2]=times[times.length-1]=times[index*2+1]+segment;
    groups.push({pathId:q.id,serviceId:'weekday',times,
      departures:[base-midnight+enters-times[index*2+1]]});
  }
  const timetable={services:{weekday:{start:20261210,end:20261210,days:8,exceptions:{}}},groups};
  const service=new PlatformService({network,timetable});
  const wait=service.wait({run:r,stop:r.stop,mode,now:base,scheduleNow:base});
  const step=(sec,extra={})=>wait.update({dt:.05,now:base+sec,scheduleNow:base+sec,...extra});
  const trace=(lo,hi,input=()=>({}))=>Array.from({length:Math.round((hi-lo)*20)+1},
    (_,i)=>{const sec=lo+i/20;return {sec,...step(sec,input(sec))}});
  return {p,f,r,wait,step,trace};
}
const printedHome=q=>q.visible&&q.stop?.id===station;

test('Union Square D and E run in on the drawn departure rail, change cabs at rest, then leave on the same rail',()=>{
  for(const id of [dPath,ePath]){
    const {f,r,p,wait,trace}=setup(id);
    const berth=r.stop.d,rows=trace(0,departure+4),visible=rows.filter(printedHome);
    const reversing=visible.filter(q=>q.shuntStage==='reverse-in');
    const changing=visible.filter(q=>q.shuntStage==='cab-change');
    const ready=visible.find(q=>q.canBoard);
    assert.equal(rows[0].phase,'waiting');
    assert(!rows[0].visible&&!rows[0].emptyStock);
    assert(rows[0].shuntLead>75&&rows[0].shuntLead<85);
    assert(reversing.length>1000&&changing.length>=235&&ready,id);
    assert(reversing[0].d>berth+184.9&&reversing[0].d<berth+185.1);
    assert(reversing[0].speed<.005);
    assert(reversing.every(q=>q.travelDirection===-1&&q.emptyStock&&q.d>=berth-.00001&&q.speed<=5.001));
    assert(changing.every(q=>q.travelDirection===-1&&q.emptyStock&&q.speed===0&&q.d===berth));
    assert(ready.sec>=arrival+1.25&&ready.sec<arrival+1.40);
    assert.equal(ready.next.headsign,p.headsign);
    assert.equal(ready.travelDirection,1);
    assert(!ready.emptyStock);
    const flip=visible.findIndex(q=>q.travelDirection===1);
    assert.equal(visible[flip-1].d,visible[flip].d);
    assert.equal(visible[flip].speed,0);
    assert(visible.filter(q=>q.sec>=departure).every(q=>q.door===0&&!q.canBoard&&q.travelDirection===1));
    assert(visible.at(-1).d>berth+8&&visible.at(-1).speed>3);
    for(let i=1;i<visible.length;i++){
      const [prior,q]=visible.slice(i-1,i+1);
      assert.equal(prior.vehicle.id,q.vehicle.id,'one display identity throughout the turn');
      assert.equal(q.direction,p.direction,'motion never changes encoded GTFS direction');
      assert(f.point(q.d).distanceTo(f.point(prior.d))<.29,'neighboring physical poses are continuous');
      if(q.shuntStage)assert(q.door===0&&!q.canBoard&&q.d<=prior.d+1e-7);
      if(q.door)assert(q.speed===0&&q.d===berth);
    }
    assert(wait.reversalBlockEnd>berth+240);
  }
});

test('a first view mid-run or mid-handover sees the same pose as a continuous wait',()=>{
  for(const at of [84,124]){
    const ordinary=setup(), late=setup();
    const existing=ordinary.trace(0,at).at(-1);
    const first=late.step(at,{dt:0});
    assert(first.visible&&first.emptyStock&&first.travelDirection===-1);
    assert.equal(first.shuntStage,existing.shuntStage);
    assert(Math.abs(first.d-existing.d)<.01);
    assert(Math.abs(first.speed-existing.speed)<.002);
    assert(!late.wait.board());
  }
  const later=setup();
  const first=later.step(arrival+4,{dt:0});
  assert(first.visible&&first.canBoard&&!first.emptyStock);
  assert.equal(first.travelDirection,1);
  const transfer=later.wait.board();
  assert.equal(transfer.stop.id,station);
  const r=boardRun(transfer,later.f);
  assert.equal(r.stop.id,station);
  assert.equal(r.path.id,dPath);
  assert.equal(scheduledStopWindow(transfer.vehicle.schedule,later.p,0).departure,base+departure);
});

test('a waiting D frame can serve the archived E departure without changing the berthing edge',()=>{
  const {f,r,wait,trace}=setup(dPath,{callPath:ePath});
  const arrived=trace(0,arrival+4).at(-1);
  assert(arrived.canBoard);
  assert.equal(arrived.path.id,ePath);
  assert.equal(arrived.next.headsign,paths.get(ePath).headsign);
  const transfer=wait.board(),e=createMetricFrame(paths.get(ePath),terrain,alignment);
  const board=boardRun(transfer,e);
  assert.equal(board.path.id,ePath);
  assert.equal(board.stop.id,station);
  assert(e.point(board.d).distanceTo(f.point(r.stop.d))<1.10);
});

test('an original train whose center has cleared the platform still blocks the entire Union throat',()=>{
  const {r,wait,trace}=setup(dPath,{realOriginal:true});
  const rows=trace(0,departure+2,sec=>{
    r.d=r.stop.d+(sec<58?190:250);
    return {occupied:false};
  });
  assert(rows.filter(q=>q.sec<58).every(q=>!q.visible&&!q.canBoard));
  const first=rows.find(printedHome);
  assert(first?.sec>=58&&first.sec<58.10&&first.travelDirection===-1);
  assert(first.d+wait.half+18<r.d-wait.half);
  assert(rows.some(q=>q.canBoard&&q.sec<departure-2));
  assert(rows.filter(q=>q.sec>=departure).every(q=>!q.canBoard&&q.door===0));
});

test('an external occupation cancels a reversal rather than running into an uncertain block',()=>{
  const {wait,trace}=setup();
  const frames=trace(0,departure+8,sec=>({reversalBlocked:sec>=79&&sec<84}));
  assert(frames.some(q=>q.sec<79&&q.shuntStage==='reverse-in'));
  assert(frames.filter(q=>q.sec>=79).every(q=>!q.visible&&!q.canBoard));
  assert.equal(wait.board(),null);
});

test('a published inbound approach reserves the shared throat in advance even without a rendered train',()=>{
  for(const inbound of [true,'tail']){
    const {trace}=setup(dPath,{inbound});
    const rows=trace(0,departure+10);
    assert(rows.some(q=>q.shuntLead>60));
    assert(rows.every(q=>!q.visible&&!q.canBoard),'both reverse-in and outbound tail must have exclusive throat use');
  }
});

test('a slow timetabled approach does not reserve the throat while its train is still near Lechmere',()=>{
  const {trace}=setup(dPath,{inbound:'long'});
  const rows=trace(0,departure+10);
  assert(rows.some(q=>q.shuntStage==='reverse-in'));
  assert(rows.some(q=>q.canBoard));
});

test('a second scheduled stock move cannot stage over the still-departing first consist',()=>{
  const {trace}=setup(dPath,{secondDeparture:departure+26});
  const rows=trace(0,departure+44);
  const visible=rows.filter(printedHome);
  assert.equal(new Set(visible.map(q=>q.vehicle.id)).size,1);
  assert(visible.at(-1).d-visible[0].d>63,'the original clears the reserve before release');
  assert(visible.at(-1).sec>departure+26&&visible.at(-1).phase==='departing');
});

test('late entry respects a prior outbound even without its mesh in the new view',()=>{
  const {step,trace}=setup(dPath,{earlierDeparture:37});
  const cold=step(60,{dt:0});
  assert(cold.shuntLead>70&&!cold.visible&&!cold.canBoard);
  const later=trace(60.05,departure+2);
  assert(later.every(q=>!q.visible&&!q.canBoard));
});

test('a berth held until it is too late to reverse cannot be backfilled by a parked train or delayed departure',()=>{
  const {wait,trace}=setup();
  const rows=trace(0,departure+20,sec=>({occupied:sec<90}));
  assert(rows.every(q=>!q.visible&&!q.canBoard));
  assert.equal(wait.board(),null);
});

test('explicit archive seek does not replay the prior Union reversal after it has already departed',()=>{
  const {step,wait}=setup(dPath,{secondDeparture:360});
  step(0,{dt:0});
  const first=step(74);
  assert(first.visible&&first.shuntStage==='reverse-in');
  const second=step(297);
  assert(second.visible&&second.shuntStage==='reverse-in');
  assert.notEqual(second.vehicle.id,first.vehicle.id);
  assert(!wait.board());
});

test('Union live never stages a synthetic wrong-way movement or treats it as a boarding report',()=>{
  const {p,r,step,wait}=setup(dPath,{mode:'live'});
  const mark=p.stops[0].d, v={id:'existing-v3',tripId:'existing-trip',route:p.route,pathId:p.id,
    direction:p.direction,status:'INCOMING_AT',reportedD:mark+15,speed:3,
    stopId:station,stationId:p.stops[0].parentId,snapError:0,updated:base+52};
  const o=step(53,{fleet:[v]});
  assert(!o.visible&&!o.canBoard&&!o.emptyStock&&o.shuntLead===0&&o.travelDirection===1);
  assert.equal(wait.board(),null);
  const fresh=step(54,{fleet:[{...v,reportedD:mark,status:'STOPPED_AT',speed:0,updated:base+54}]});
  assert(fresh.visible&&!fresh.emptyStock&&fresh.travelDirection===1&&fresh.d===r.stop.d&&fresh.speed===0);
  assert(!fresh.canBoard);
});
