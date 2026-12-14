import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {PlatformService,boardRun} from '../src/platform-service.js';
import {Run,scenario} from '../src/service.js';
import {scheduledStopWindow} from '../src/transit.js';
import {stationHalfLength} from '../src/station-profiles.js';

const base=Date.parse('2026-12-10T17:00:00Z')/1000;
const midnight=Date.parse('2026-12-10T05:00:00Z')/1000;
const arrival=base+70, departure=arrival+19;
const paths=new Map(network.paths.map(p=>[p.id,p]));
function fixture(id,{mode='schedule',storage,match=id,station,prior=[]}={}){
  const native=paths.get(id),frame=createMetricFrame(native,terrain,alignment);
  const stopIndex=station?native.stops.findIndex(s=>s.parentId===station):0;
  const run=new Run(native,frame,scenario(native,stopIndex),'ride');
  const stop=run.path.stops[stopIndex];
  if(Number.isFinite(storage))frame.terminalTrackStart=stop.d-storage;
  const timetable={services:{weekday:{start:20261210,end:20261210,days:8,exceptions:{}}},
    groups:[[match,departure],...prior].map(([id,leave])=>{
      const path=paths.get(id),index=path.stops.findIndex(s=>s.id===stop.id);
      assert(index>=0,id);
      return {pathId:id,serviceId:'weekday',times:path.stops.flatMap((_,i)=>[i*90,i*90]),
        departures:[leave-midnight-index*90]};
    })};
  const service=new PlatformService({network,timetable});
  const wait=service.wait({run,stop,mode,now:base,scheduleNow:base});
  const nativeStop=native.stops[stopIndex];
  const report=(sec,extra={})=>({id:'0200',tripId:'ordinary-mbta-trip',route:native.route,pathId:native.id,
    direction:native.direction,d:nativeStop.d,reportedD:nativeStop.d,speed:0,snapError:3,
    stopId:nativeStop.id,stationId:nativeStop.parentId,headsign:native.headsign,updated:base+sec,
    status:'STOPPED_AT',...extra});
  const step=(sec,extra={})=>wait.update({dt:.05,now:base+sec,scheduleNow:base+sec,...extra});
  const trace=(start,end,input=()=>({}))=>Array.from({length:Math.round((end-start)*20)+1},
    (_,i)=>{const sec=start+i/20;return {sec,...step(sec,input(sec))}});
  return {native,frame,stop,wait,report,step,trace};
}

test('a live origin without upstream GPS stays a forecast even if a schedule can stage storage',()=>{
  for(const id of ['Orange-3-0','Red-3-1','Blue-6-0','Green-E-C1-0','Mattapan-_-1']){
    const f=fixture(id,{mode:'live',storage:270});
    f.step(0,{dt:0});
    for(const phase of ['IN_TRANSIT_TO','INCOMING_AT']){
      const o=f.step(1,{fleet:[f.report(1,{status:phase,speed:3,reportedD:f.native.stops[0].d-3})]});
      assert.equal(o.phase,'waiting',id);
      assert.equal(o.next?.id,'0200',id);
      assert(!o.visible&&!o.canBoard,id);
      assert.equal(f.wait.board(),null,id);
    }
    const bad=f.step(2,{fleet:[f.report(2,{stopId:'the-neighboring-platform'})]});
    assert(!bad.visible&&!bad.canBoard,id);
  }
});

test('first live STOPPED_AT may seed a parked berth; a late first report never invents an approach',()=>{
  const opened=fixture('Orange-3-0',{mode:'live'});
  const first=opened.step(0,{dt:0,fleet:[opened.report(-4)]});
  assert(first.visible&&first.canBoard&&first.speed===0);
  assert.equal(first.d,opened.stop.d);
  assert.equal(opened.wait.board()?.vehicle.tripId,'ordinary-mbta-trip');

  const later=fixture('Orange-3-0',{mode:'live',storage:255});
  later.step(0,{dt:0});
  const o=later.step(2,{fleet:[later.report(-2)]});
  assert(o.visible&&o.phase==='boarding'&&!o.canBoard&&o.door<.08);
  assert.equal(o.d,later.stop.d);
  assert.equal(o.speed,0);
  assert(later.trace(2.05,4,()=>({fleet:[later.report(-2)]})).at(-1).canBoard);
  assert.equal(later.wait.board({now:base+43}),null,'a stale threshold cannot be used for transfer between frames');
  assert(!later.step(43,{fleet:[later.report(-2)]}).canBoard);
  assert.equal(later.wait.board(),null);
});

test('a measured Alewife approach uses only the archived zone and report, not the layup animation',()=>{
  const f=fixture('Red-3-0',{mode:'live',storage:250});
  const raw=f.native.stops[0].d-36;
  const moving=sec=>f.report(sec,{d:raw,reportedD:raw,speed:3,status:'INCOMING_AT'});
  const opposingBearing=180-180/Math.PI*f.frame.yaw(f.frame.fromNative(raw));
  for(const extra of [{snapError:40},{speed:null},{stopId:f.native.stops[1].id},{bearing:opposingBearing}]){
    const q=f.step(0,{dt:0,fleet:[{...moving(0),...extra}]});
    assert(!q.visible&&q.next?.id==='0200','uncertain origin is a position estimate only');
  }
  const first=f.step(.05,{fleet:[moving(.05)]});
  assert(first.visible&&first.phase==='approach'&&!first.canBoard);
  assert(Math.abs(first.d-f.frame.fromNative(raw))<.1);
  assert(first.d-f.wait.half>0,'no existing train is drawn beyond the proven live rail');
  const motion=f.trace(.1,3,()=>({fleet:[moving(.05)]}));
  assert(motion.at(-1).d>first.d);
  assert(motion.every(q=>q.d<f.stop.d&&!q.canBoard));
  const misfix=f.step(3.05,{fleet:[{...moving(3.05),reportedD:raw+90,snapError:80}]});
  assert(misfix.phase==='untracked'&&misfix.d===motion.at(-1).d&&!misfix.canBoard,'no run-through from a bad follow-up snap');
  const stop=f.trace(3.1,20,()=>({fleet:[f.report(3.1)]}));
  assert(stop.some(q=>q.canBoard));
  assert(stop.every(q=>!q.door||q.d===f.stop.d&&q.speed===0));
});

test('charted schedule storage shunts position the whole train before the platform and do not delay departure',()=>{
  for(const id of ['Red-3-0','Red-3-1','Red-1-1','Orange-3-0','Orange-3-1','Blue-6-0','Blue-0-0']){
    const f=fixture(id);
    const berth=f.stop.d,half=f.wait.half;
    assert(Number.isFinite(f.frame.terminalTrackStart),id+' actual charted rail');
    const outputs=f.trace(0,departure-base+4),shot=outputs.filter(q=>q.visible);
    assert(outputs[0].shuntLead>42&&outputs[0].shuntLead<47,id+' forecast exposes the actual shunt lead');
    assert(shot.length>500,id);
    assert(shot[0].d-half>=f.frame.terminalTrackStart,id+' entire consist on drawn rails');
    assert(shot[0].d+half<berth-stationHalfLength(f.native.route,f.stop)-6,id+' nose outside platform initially');
    assert(shot[0].speed<.08,id+' slow pullout begins from the staging end');
    assert(shot.some(q=>q.speed>4),id+' train actually rolls');
    assert(shot.every(q=>q.path.id===id&&q.next.headsign===f.native.headsign),id+' right line/destination despite turnback staging');
    const firstBoard=shot.find(q=>q.canBoard);
    assert(firstBoard?.sec>=arrival-base&&firstBoard?.sec<arrival-base+2,id);
    for(let i=1;i<shot.length;i++){
      const [prev,q]=shot.slice(i-1,i+1);
      assert(q.d>=prev.d-1e-6&&q.d-prev.d<.78,id+' physically continuous forward motion');
      assert(f.frame.point(q.d).distanceTo(f.frame.point(prev.d))<.8,id+' mapped pose is physically continuous');
      if(q.door>0)assert.equal(q.speed,0,id+' door-speed interlock');
      if(q.sec<arrival-base)assert(q.speed<=7.81&&Math.abs(q.speed-prev.speed)<.037,id+' bounded shunting traction');
      if(q.sec<arrival-base)assert(!q.canBoard&&!q.door,id+' no early opening');
      if(q.sec>=departure-base)assert.equal(q.door,0,id+' no added dwell');
    }
    assert(shot.find(q=>q.sec===departure-base)?.phase==='departing',id);
    assert(shot.at(-1).d>berth+5,id);
  }
});

test('a Blue and Green schedule cut of a through rail run in from the right track',()=>{
  for(const [id,match,station] of [
    ['Blue-8-0','Blue-8-0','place-orhte'],['Green-B-812-0','Green-B-812-0','place-gover'],
    ['Green-D-855-1','Green-D-85-1.8000046','place-north']]){
    const f=fixture(id,{match,station});
    const first=f.trace(0,departure-base+1).filter(o=>o.visible);
    assert(first[0].d+f.wait.half<f.stop.d-40,id);
    assert(first[0].d-f.wait.half>=(f.frame.trackDrawStart??0),id);
    assert(first.some(o=>o.canBoard&&o.path.id===match),id);
  }
});

test('a berth occupied too late for a shunt never gets an overlapping replacement/late departure',()=>{
  const x=fixture('Red-3-1',{storage:255});
  const sequence=x.trace(0,departure-base+8,sec=>({occupied:sec<76}));
  assert(sequence.slice(0,76*20).every(q=>!q.visible&&!q.canBoard));
  assert(sequence.every(q=>!q.visible&&!q.canBoard),'not enough time, so do not simulate standing or rush in');
  assert.equal(x.wait.board(),null);
});

test('a short berth occupation delays the roll-in, not the real departure',()=>{
  const f=fixture('Red-3-1');
  const rows=f.trace(0,departure-base+3,sec=>({occupied:sec<31}));
  assert(rows.filter(q=>q.sec<31).every(q=>!q.visible));
  const first=rows.find(q=>q.visible);
  assert.equal(first.sec,31);
  assert(first.d+f.wait.half<f.stop.d-90);
  const boarded=rows.find(q=>q.canBoard);
  assert(boarded.sec>arrival-base+3&&boarded.sec<departure-base-2);
  assert(rows.filter(q=>q.sec>=departure-base).every(q=>!q.canBoard&&q.door===0));
  assert(rows.at(-1).d>f.stop.d+4);
});

test('Government Center can stage a shorter C branch pullout after a through departure without overlapping it',()=>{
  const f=fixture('Green-C-832-0',{prior:[['Green-D-855-0',departure-60]]});
  const rows=f.trace(0,departure-base+3);
  const outgoing=rows.filter(q=>q.path?.id==='Green-D-855-0'&&q.visible);
  const following=rows.filter(q=>q.path?.id===f.native.id&&q.visible);
  assert(outgoing.at(-1).d-f.wait.half>f.stop.d+70);
  assert(following[0].sec>outgoing.at(-1).sec);
  const separation=f.stop.d-following[0].d;
  assert(separation>stationHalfLength(f.native.route,f.stop)+f.wait.half+7&&separation<f.wait.approach);
  assert(following.some(q=>q.canBoard&&q.sec<departure-base-4.65));
  assert(following.every(q=>q.sec<departure-base||!q.canBoard&&q.door===0));
  assert(Math.max(...following.filter(q=>q.sec<departure-base).map(q=>q.speed))<=5.81);
});

test('skipping a long timetable wait lands on the existing shunt rather than losing the departure',()=>{
  const uninterrupted=fixture('Red-3-1',{storage:255});
  const target=arrival-base-24;
  const actual=uninterrupted.trace(0,target).at(-1);
  const seeking=fixture('Red-3-1',{storage:255});
  seeking.step(0,{dt:0});
  const sought=seeking.step(target);
  assert(sought.visible&&sought.phase==='approach'&&sought.speed>0);
  assert(Math.abs(sought.d-actual.d)<.07);
  assert(Math.abs(sought.speed-actual.speed)<.01);
  const tail=seeking.trace(target+.05,departure-base+2);
  assert(tail.some(q=>q.canBoard));
  assert(tail.every(q=>q.sec<departure-base||!q.canBoard));
});

test('opening the platform between door close and origin departure shows a stationary, closing train',()=>{
  const f=fixture('Red-3-1');
  const first=f.step(departure-base-1,{dt:0});
  assert(first.visible&&first.phase==='departing'&&!first.canBoard);
  assert.equal(first.d,f.stop.d);
  assert.equal(first.speed,0);
  assert(Math.abs(first.door-.56)<.001);
  const after=f.trace(departure-base-.95,departure-base+2);
  assert(after.every(q=>!q.canBoard));
  assert(after.at(-1).d>first.d+1.9);
});

test('a deliberately shortened storage lead still shows parking instead of a fictitious pullout',()=>{
  for(const [id,storage] of [['Green-E-C1-1',62],['Mattapan-_-0',40],['Red-3-1',165]]){
    const f=fixture(id,{storage});
    const timeline=f.trace(0,departure-base+.5);
    assert(timeline.filter(q=>q.sec<arrival-base).every(q=>!q.visible&&q.phase==='waiting'),id);
    assert.equal(timeline[0].shuntLead,0,id);
    const first=timeline.find(q=>q.visible);
    assert.equal(first?.sec,arrival-base,id);
    assert.equal(first.d,f.stop.d,id);
    assert.equal(first.speed,0,id);
  }
});

test('boarding a staged origin preserves its indexed stop, correct destination and the published departure',()=>{
  const f=fixture('Red-3-1',{storage:255});
  f.trace(0,arrival-base+3);
  const transfer=f.wait.board();
  assert.equal(transfer.stopIndex,0);
  assert.equal(transfer.vehicle.headsign,'Alewife');
  const run=boardRun(transfer,f.frame);
  assert.equal(run.next,0);
  assert(Math.abs(run.d-f.stop.d)<.03);
  assert.equal(scheduledStopWindow(transfer.vehicle.schedule,f.native,0).departure,departure);
});
test('timetable: the trolley is on its mapped yard lead before starting the move, not spawned at the stop',()=>{
  for(const id of ['Green-B-816-1','Green-C-832-1','Green-D-855-1','Green-E-886-0','Mattapan-_-1']){
    const f=fixture(id),seq=f.trace(0,departure-base+1),first=seq[0];
    assert(first.visible&&first.phase==='waiting'&&first.behindTrain&&!first.canBoard,id);
    assert(first.shuntLead>=34&&first.shuntLead<57,id);
    assert.equal(first.speed,0,id);
    assert(first.d-f.wait.half>=f.frame.terminalTrackStart,id);
    assert(first.d+f.wait.half<f.stop.d-stationHalfLength(f.native.route,f.stop)-10,id);
    assert(seq.some(q=>q.speed>3.5&&q.phase==='approach'),id);
    assert(seq.some(q=>q.canBoard&&q.door>.9&&q.speed===0&&q.d===f.stop.d),id);
    for(let i=1;i<seq.length;i++){
      const a=seq[i-1],b=seq[i];
      assert.equal(a.vehicle.id,b.vehicle.id,id);
      assert(b.visible&&b.d>=a.d-.0001&&b.d-a.d<.31,id);
      assert(f.frame.point(a.d).distanceTo(f.frame.point(b.d))<.31,id);
      if(b.sec<arrival-base)assert(b.speed<=5.81&&Math.abs(b.speed-a.speed)<.037&&!b.door,id);
      if(b.sec>=departure-base)assert(!b.canBoard&&b.door===0,id);
    }
  }
});

test('a clear timetable origin has real approach track on all 42 retained patterns',t=>{
  // The same deliberately long, clear test window on every route isolates
  // geometry and motion; these are not observed inbound movements or a
  // promise that every service runs on a specific date.
  let reverse=0,leads=0,through=0,poses=0,nearest=Infinity;
  for(const native of network.paths){
    const {wait,frame,stop,step}=fixture(native.id);
    if(wait.reversal)reverse++;else if(wait.storage)leads++;else through++;
    const signed=wait.reversal?-1:1;
    let first=null,last=null,moved=false,board=false,fullStop=false;
    for(let i=0;i<=(departure-base)*20;i++){
      const v=step(i/20);
      if(!v.visible){assert(!first||board,native.id+' vanished in approach');continue}
      if(!first){
        first=v;
        const clearance=signed*(stop.d-v.d)-wait.half-stationHalfLength(native.route,stop);
        assert(clearance>20,native.id+' first appeared on the passenger deck');
        nearest=Math.min(nearest,clearance);
      }
      assert.equal(v.vehicle.id,first.vehicle.id,native.id);
      if(last){
        assert(Math.abs(v.d-last.d)<.413,native.id+' distance jump');
        assert(frame.point(v.d).distanceTo(frame.point(last.d))<.415,native.id+' discontinuity in 3D');
      }
      if(i/20<arrival-base&&v.speed>.7)moved=true;
      if(v.speed===0&&Math.abs(v.d-stop.d)<.001)fullStop=true;
      if(v.door>.01)assert(fullStop&&moved&&v.speed===0&&Math.abs(v.d-stop.d)<.001,native.id);
      if(v.canBoard){assert(moved&&fullStop,native.id);board=true}
      last=v;poses++;
    }
    assert(first&&moved&&fullStop&&board,native.id+' did not land an actual boarding');
  }
  assert.equal(reverse+through+leads,42);
  t.diagnostic(poses+' visible poses; '+reverse+' reversals, '+leads+' terminal leads, '+through+' through track. First nose outside station by at least '+nearest.toFixed(2)+' m');
});
