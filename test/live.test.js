import test from 'node:test';
import assert from 'node:assert/strict';
import net from '../data/network.json' with {type:'json'};
import timetable from '../data/transit-schedule.json' with {type:'json'};
import {createFrame} from '../src/geometry.js';
import {Run} from '../src/service.js';
import {Traffic,projectedDistance,filteredDistance} from '../src/traffic.js';

const EPOCH=Date.parse('2026-12-12T07:32:40Z');
const path=net.paths.find(p=>p.id==='Red-1-1');
const dorchester=path.stops.find(s=>s.name==='Fields Corner');
const davis=path.stops.find(s=>s.name==='Davis');
const token=(type,id)=>({data:{type,id}});
function record({id='R-fixture-1',updated=Date.now()-5000,stop=dorchester,mode='IN_TRANSIT_TO',speed=8}={}) {
  return {type:'vehicle',id,attributes:{direction_id:1,latitude:stop.lat,longitude:stop.lon,bearing:350,
    current_status:mode,updated_at:new Date(updated).toISOString(),label:'1915',speed,revenue:'REVENUE',
    carriages:[{label:'1915'},{label:'1914'}]},
  relationships:{route:token('route','Red'),trip:token('trip','t-fixture'),stop:token('stop',stop.id)}};
}
const payload=(data)=>({data,included:[{type:'trip',id:'t-fixture',attributes:{headsign:'Alewife'},
  relationships:{route_pattern:token('route_pattern','Red-1-1')}}]});
function harness(t, canAuto=()=>true) {
  t.mock.timers.enable({apis:['setTimeout','Date'],now:EPOCH});
  const documentDescriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false}});
  t.after(()=>{
    if(documentDescriptor)Object.defineProperty(globalThis,'document',documentDescriptor);
    else delete globalThis.document;
  });
  const observations=[],changes=[];
  let reply=async()=>new Response(JSON.stringify(payload([record()])));
  const request=t.mock.method(globalThis,'fetch',async(...args)=>reply(...args));
  const traffic=new Traffic({network:net,timetable,canAuto,observe:v=>observations.push(v),changed:e=>changes.push(e)});
  return {traffic,observations,changes,request,reply:(fn)=>{reply=fn;},at:(ms)=>t.mock.timers.setTime(EPOCH+ms)};
}

test('Live fleet decoder and Traffic integration: route, direction, cloned render state',async t=>{
  const h=harness(t),first=h.traffic;
  await first.poll();
  assert.equal(first.mode,'live');
  assert.equal(first.state,'ready');
  assert.equal(first.current.length,1);
  const [raw]=first.raw;
  assert.equal(raw.pathId,path.id);
  assert.equal(raw.direction,1);
  assert.equal(raw.tripId,'t-fixture');
  assert.equal(raw.speed,8);
  assert.deepEqual(raw.carriages,['1915','1914']);
  assert.equal(h.changes.at(-1).reset,true);
  assert.equal(h.observations.at(-1)[0].id,raw.id);

  h.at(2000);first.tick();
  // This fixture is already within centimeters of the reported destination.
  // Do not predict past the platform while that station is still 'next'.
  assert(Math.abs(first.current[0].d-dorchester.d)<.05);
  assert.equal(first.current[0].reportedD,raw.d);
  assert.equal(first.raw[0].d,raw.d);
  assert.equal(h.request.mock.callCount(),1);
});

test('Auto: HTTP outage keeps still-fresh observations, expires them, then returns to live',async t=>{
  const h=harness(t);
  await h.traffic.poll();
  h.reply(async()=>new Response('{}',{status:429,headers:{'Retry-After':'30'}}));
  h.at(15000);await h.traffic.poll();
  assert.equal(h.traffic.state,'error');
  assert.equal(h.traffic.detail,'HTTP 429');
  assert.equal(h.traffic.live,true);
  assert.equal(h.traffic.current[0].id,'R-fixture-1');
  assert.equal(h.traffic.backoff,1);

  h.at(120000);h.traffic.tick();
  assert.equal(h.traffic.live,false);
  assert(h.traffic.current.every(v=>v.isScheduled));
  assert.equal(h.traffic.current.some(v=>v.id==='R-fixture-1'),false);

  h.reply(async()=>new Response(JSON.stringify(payload([record({id:'R-new',stop:davis})]))));
  h.at(130000);await h.traffic.poll();
  assert.equal(h.traffic.mode,'live');
  assert.equal(h.traffic.state,'ready');
  assert.equal(h.traffic.backoff,0);
  assert.equal(h.traffic.current[0].id,'R-new');
  assert.equal(h.traffic.current[0].stopId,davis.id);
});

test('Explicit live does not disguise stale-only responses as scheduled traffic',async t=>{
  const h=harness(t);
  h.reply(async()=>new Response(JSON.stringify(payload([record({updated:EPOCH-180000})]))));
  h.traffic.mode='live';h.traffic.intent='live';
  await h.traffic.poll();
  assert.equal(h.traffic.mode,'live');
  assert.equal(h.traffic.state,'empty');
  assert.equal(h.traffic.counts.stale,1);
  assert.deepEqual(h.traffic.current,[]);
  assert.deepEqual(h.observations.at(-1),[]);
});

test('Active journey prevents auto source switch; explicit schedule skips network polling',async t=>{
  let idle=false;
  const h=harness(t,()=>idle);
  await h.traffic.poll();
  assert.equal(h.traffic.mode,'schedule');
  assert.equal(h.traffic.lastLive.length,1);
  assert(h.traffic.current.every(v=>v.isScheduled));

  idle=true;
  await h.traffic.poll();
  assert.equal(h.traffic.mode,'live');

  const calls=h.request.mock.callCount();
  h.traffic.set('schedule');
  await h.traffic.poll();
  assert.equal(h.traffic.mode,'schedule');
  assert.equal(h.request.mock.callCount(),calls);
});

test('Run detaches when driving; handing back to auto cannot control or reattach to live',t=>{
  t.mock.timers.enable({apis:['Date'],now:EPOCH});
  const frame=createFrame(path);
  const v={id:'R-live',route:'Red',pathId:path.id,d:dorchester.d,status:'STOPPED_AT',speed:0,
    updated:EPOCH/1000,stopId:dorchester.id};
  const run=new Run(path,frame,v,'ride');
  assert.equal(run.live,true);
  assert.equal(run.commandOpen,true);

  const stopped=run.observation;
  run.observe({...v,id:'R-other',d:dorchester.d+20,updated:v.updated+5});
  run.observe({...v,pathId:'Red-3-1',d:dorchester.d+20,updated:v.updated+5});
  assert.equal(run.observation,stopped);

  run.advance(2);
  assert.ok(run.toggleDoors());
  assert.equal(run.live,false);
  run.advance(2);
  run.setLever(2);
  run.advance(5);
  assert.ok(run.speed>0);
  run.observe({...v,d:dorchester.d+100,updated:v.updated+10});
  assert.equal(run.observation,stopped);

  run.handBack();
  assert.equal(run.automatic,true);
  run.observe({...v,d:dorchester.d+120,updated:v.updated+15});
  assert.equal(run.observation,stopped);
  assert.equal(run.live,false);
});

test('Repeated and older vehicle updates never rewind a live observation clock',t=>{
 const h=harness(t);
 const seed={id:'R-live',route:'Red',pathId:path.id,d:dorchester.d+55,status:'IN_TRANSIT_TO',speed:7,updated:EPOCH/1000-4,stopId:davis.id};
 const r=new Run(path,createFrame(path),seed,'ride');
 const obs=r.observation;
 assert.equal(obs.clock,-4);r.advance(12);
 r.observe({...seed,d:seed.d-10});r.observe({...seed,d:seed.d-50,updated:seed.updated-20});
 assert.equal(r.observation,obs);
 h.at(12000);r.observe({...seed,d:seed.d+90,updated:EPOCH/1000+10});
 assert.notEqual(r.observation,obs);assert(Math.abs(r.observation.clock-10)<.001);
});

test('Offline alerts retry slowly and never present a cached alert as current',async t=>{
 const h=harness(t);
 h.reply(async()=>new Response('{}',{status:500}));
 await h.traffic.pollAlerts();assert.equal(h.traffic.alertState,'offline');assert.equal(h.request.mock.callCount(),1);
 h.at(120000);h.traffic.tick();assert.equal(h.request.mock.callCount(),1);
 h.at(185000);h.traffic.tick();assert.equal(h.request.mock.callCount(),2);
 h.at(185200);h.traffic.tick();assert.equal(h.request.mock.callCount(),2);
 assert.equal(h.traffic.alerts,null);
});

test('Repeated observations never restart motion; marker projection respects station and age',()=>{
 const raw={updated:100,d:21,speed:10,status:'IN_TRANSIT_TO',stationId:'mid'};
 const path={stops:[{d:0,parentId:'start',id:'start'},{d:80,parentId:'mid',id:'mid'},{d:380,parentId:'terminal',id:'terminal'}]};
 assert.equal(projectedDistance(path,raw,104),61);
 assert(projectedDistance(path,raw,120)<80);
 const later={...raw,stationId:'terminal'};
 assert.equal(projectedDistance(path,later,120),161);
 assert.equal(projectedDistance(path,later,130),161);
 assert.equal(filteredDistance(path,later,120,24,120),185);
 assert.equal(filteredDistance(path,later,123,24,120),161);
 assert.equal(projectedDistance(path,{...raw,status:'STOPPED_AT'},120),21);
 assert.equal(projectedDistance(path,{...raw,speed:null},120),21);
});

test('A stale STOPPED_AT cannot open the doors, even after the tab sleeps or a slow startup',t=>{
  t.mock.timers.enable({apis:['Date'],now:EPOCH});
  const frame=createFrame(path),now=EPOCH/1000;
  const seed={id:'R-age',route:'Red',pathId:path.id,d:dorchester.d,status:'STOPPED_AT',speed:0,stopId:dorchester.id};
  const stale=new Run(path,frame,{...seed,updated:now-64},'ride');
  assert.equal(stale.liveReportAge,64);assert.equal(stale.confirmedLiveBerth,false);assert.equal(stale.commandOpen,false);
  stale.advance(.2);assert.equal(stale.commandOpen,false);
  const recent=new Run(path,frame,{...seed,updated:now-2},'ride');
  assert.equal(recent.doorLabel,'Doors opening');
  recent.advance(1.7);assert.ok(recent.commandOpen&&recent.confirmedLiveBerth);
  assert.equal(recent.doorLabel,'Doors open');
  t.mock.timers.setTime(EPOCH+53000);
  assert.equal(recent.liveReportAge,55);assert.ok(!recent.confirmedLiveBerth);
  recent.advance(.15);assert.ok(!recent.commandOpen);assert.equal(recent.stop.id,dorchester.id);
  recent.observe({...seed,updated:now+52});recent.advance(2.6);
  assert.ok(recent.confirmedLiveBerth&&recent.commandOpen);
});
