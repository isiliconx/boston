import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CROWD_HISTORY,FARE_TIMING_HISTORY,fareTiming,farePulseMultiplier,crowdingForRun,estimateCrowding,exchangeTargets,freshCrowding,historicalCrowding,readOccupancy,visibleRiderTarget,
} from '../src/crowding.js';
import {decodeFleet,distanceMeters} from '../src/transit.js';

const network=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url),'utf8'));
const path=id=>network.paths.find(p=>p.id===id);
const stop=(p,parentId)=>p.stops.find(s=>s.parentId===parentId);
const sec=s=>Date.parse(s)/1000;
const park=path('Red-3-0'),station=stop(park,'place-pktrm');
const rush=sec('2026-12-10T22:00:00Z'),late=sec('2026-12-11T04:00:00Z');
const measured=(data,updated=rush)=>({id:'test-rail',crowding:readOccupancy(data,updated)});

test('distinguishes known zero, coarse status, partial coverage and absent occupancy',()=>{
 const obs=readOccupancy({carriages:[
  {label:'1904',occupancy_percentage:0,occupancy_status:'MANY_SEATS_AVAILABLE'},
  {label:'1905',occupancy_status:'STANDING_ROOM_ONLY'},
  {label:'1906',occupancy_status:'NO_DATA_AVAILABLE',occupancy_percentage:0},
  {label:'1907',occupancy_percentage:null},
 ]},rush);
 assert.equal(obs.cars[0].measurement.fraction,0);
 assert.equal(obs.cars[0].measurement.precision,'percentage');
 assert.equal(obs.cars[1].measurement.precision,'category');
 assert.equal(obs.cars[2].measurement,null);
 assert.equal(obs.cars[3].measurement,null);
 const m=estimateCrowding({path:park,stop:station,vehicle:{crowding:obs},now:rush,live:true});
 assert.equal(m.source,'mixed');
 assert.equal(m.flowSource,'history');
 assert.equal(m.cars[0].source,'live');
 assert.equal(m.cars[2].source,'history');
 assert.notEqual(m.cars[2].fraction,0);
});

test('GTFS-RT carriage order and 100%-plus values remain bounded',()=>{
 const rows=readOccupancy({multi_carriage_details:[
  {carriage_sequence:3,label:'1436',occupancy_percentage:102},
  {carriage_sequence:1,label:'1434',occupancy_status:'FEW_SEATS_AVAILABLE'},
  {carriage_sequence:3,label:'bad duplicate',occupancy_percentage:0},
  {carriage_sequence:666,occupancy_percentage:100},
 ]},rush);
 assert.equal(rows.cars.length,3);
 assert.equal(rows.cars[1],null);
 assert.equal(rows.cars[2].label,'1436');
 assert.equal(rows.cars[2].measurement.fraction,1);
 assert.equal(readOccupancy({occupancy_status:'NOT_ACCEPTING_PASSENGERS',occupancy_percentage:0},rush),null);
 assert.equal(readOccupancy({occupancy_percentage:'35'},rush),null);
 assert.equal(readOccupancy({occupancy_percentage:-1},rush),null);
});

test('freshness is based on observation age, and table/clock cannot refresh reports',()=>{
 const v=measured({occupancy_percentage:40});
 assert.ok(freshCrowding(v,rush+44.9));
 assert.equal(freshCrowding(v,rush+45),null);
 assert.equal(freshCrowding(v,rush-3),null);
 assert.equal(freshCrowding({...v,isScheduled:true},rush),null);
 assert.equal(freshCrowding({...v,manual:true},rush),null);
 assert.equal(estimateCrowding({path:park,stop:station,vehicle:v,now:rush,serviceTime:rush}).source,'history');
 const r={path:park,stop:station,vehicle:v,live:true,observation:{updated:rush+2,crowding:null}};
 assert.equal(crowdingForRun(r,{now:rush+3}).source,'history');
});

test('actual Park Street Fall 2025 rows distinguish worker commute peaks and source clocks',()=>{
 const busy=historicalCrowding({path:park,stop:station,unix:rush});
 const quiet=historicalCrowding({path:park,stop:station,unix:late});
 assert.equal(CROWD_HISTORY.csvSha256,'fbec1801bed54086da1bf1894f4e6ed699aea772a16a75e3a4c5fc05cc00f972');
 assert.deepEqual([busy.direction,busy.ons,busy.offs,busy.flow],['SB',1418,1022,4151]);
 assert.deepEqual([quiet.hour,quiet.ons,quiet.offs,quiet.flow],[23,366,182,831]);
 assert.ok(busy.board>quiet.board&&busy.alight>quiet.alight&&busy.fraction>quiet.fraction);
 const weekday=historicalCrowding({path:park,stop:station,unix:sec('2026-12-12T06:00:00Z')});
 assert.equal(weekday.day,'w'); // 1 a.m. Saturday on the Friday service day
 const globe=path('Blue-6-1');
 const airport=historicalCrowding({path:globe,stop:stop(globe,'place-aport'),unix:rush});
 assert.equal(airport.direction,'EB');
 assert.deepEqual([airport.ons,airport.offs,airport.flow],[157,520,2152]);
 const trolley=path('Mattapan-_-0'),trolleyStop=stop(trolley,'place-miltt');
 assert.equal(historicalCrowding({path:trolley,stop:trolleyStop,unix:rush}),null);
 const m=estimateCrowding({path:trolley,stop:trolleyStop,live:true,now:rush});
 assert.equal(m.source,'model');assert.match(m.label,/MBTA 2025 baseline/);
 const central=estimateCrowding({path:trolley,stop:stop(trolley,'place-cenav'),serviceTime:rush});
 const valley=estimateCrowding({path:trolley,stop:stop(trolley,'place-valrd'),serviceTime:rush});
 assert.ok(central.board>valley.board*20);assert.equal(valley.flowSource,'model');
});

test('load estimates change cast and bounded exchange without inventing exact live flows',()=>{
 const p=path('Orange-3-0'),s=stop(p,'place-north');
 const when=sec('2026-12-10T13:00:00Z'),car={serial:'01405',profile:{id:'orange'}};
 const value=pct=>estimateCrowding({path:p,stop:s,now:when,live:true,vehicle:
   measured({carriages:[{label:'1404',occupancy_percentage:92},{label:'1405',occupancy_percentage:pct}]},when)});
 const low=value(0),high=value(96);
 assert.equal(low.source,'live');
 assert.equal(low.flowSource,'history');
 assert.equal(visibleRiderTarget(low,car,{quality:'high'}),0);
 assert.ok(visibleRiderTarget(high,car,{quality:'high'})>=10);
 const a=estimateCrowding({path:park,stop:station,serviceTime:rush}),b=estimateCrowding({path:park,stop:station,serviceTime:late});
 assert.ok(exchangeTargets(a).board>exchangeTargets(b).board);
 assert.ok(exchangeTargets(a).alight>exchangeTargets(b).alight);
 const readings=pct=>estimateCrowding({path:p,stop:s,now:when,live:true,vehicle:measured({occupancy_percentage:pct},when)});
 assert.equal(readings(0).alight,0);
 assert.ok(readings(98).alight>readings(1).alight);
 const terminal=estimateCrowding({path:p,stop:p.stops.at(-1),now:when,live:true,vehicle:
   measured({occupancy_percentage:95},when)});
 assert.equal(terminal.board,0);
 assert.equal(exchangeTargets(terminal).board,0);
});

test('V3 normalized vehicle retains per-car occupancy without modifying stop status or age',()=>{
 const position=(p,d)=>{
  let m=0;
  for(let i=1;i<p.points.length;i++){
   const a=p.points[i-1],b=p.points[i],len=distanceMeters(a,b);
   if(len&&m+len>=d)return a.map((v,j)=>v+(b[j]-v)*(d-m)/len);
   m+=len;
  }
 };
 const [longitude,latitude]=position(park,station.d);
 const link=(type,id)=>({data:{type,id}});
 const f={data:[{type:'vehicle',id:'test-red',attributes:{longitude,latitude,direction_id:0,current_status:'STOPPED_AT',
  updated_at:new Date(rush*1000).toISOString(),carriages:[{label:'1904',occupancy_percentage:34}]},
  relationships:{route:link('route','Red'),stop:link('stop',station.id),trip:link('trip','test-trip')}}],
  included:[{id:'test-trip',type:'trip',attributes:{headsign:park.headsign},relationships:{route_pattern:link('route_pattern',park.patternId)}}]};
 const result=decodeFleet(network,f,{now:rush+3});
 assert.equal(result.vehicles.length,1);
 const v=result.vehicles[0];
 assert.equal(v.stopId,station.id);assert.equal(v.updated,rush);assert.equal(v.speed,0);assert.equal(v.status,'STOPPED_AT');
 assert.deepEqual(v.carriages,['1904']);assert.equal(v.crowding.cars[0].measurement.percentage,34);
});

test('the same train degrades from fully measured to partial to historic and expires its real door authority',async t=>{
 const {Run}=await import('../src/service.js');
 const {createFrame}=await import('../src/geometry.js');
 t.mock.timers.enable({apis:['Date'],now:rush*1000});
 const stopReport={id:'red-live-test',pathId:park.id,route:park.route,tripId:'trip-live-test',d:station.d,speed:0,
    stopId:station.id,stationId:station.parentId,status:'STOPPED_AT'};
 const raw=[2,1,6,4,4,5].map((v,i)=>({label:String(1900+i),occupancy_percentage:v}));
 const sample=(at,cars,id=stopReport.id)=>({...stopReport,id,updated:at,crowding:readOccupancy({carriages:cars},at)});
 const frame=createFrame(park);
 const run=new Run(park,frame,sample(rush,raw),'ride');
 assert.equal(crowdingForRun(run).source,'live');
 assert.equal(run.commandOpen,true);
 const masked=raw.map((x,i)=>i===2?{...x,occupancy_status:'NO_DATA_AVAILABLE',occupancy_percentage:null}:x);
 t.mock.timers.setTime((rush+1)*1000);
 run.observe(sample(rush+1,masked));
 assert.equal(crowdingForRun(run).source,'mixed');
 assert.equal(crowdingForRun(run).cars[2].source,'history');
 run.observe(sample(rush+2,raw,'different-train'));
 run.observe(sample(rush+.5,raw));
 assert.equal(crowdingForRun(run).source,'mixed');
 t.mock.timers.setTime((rush+46)*1000);
 assert.equal(crowdingForRun(run).source,'history');
 run.advance(3);
 assert.equal(run.commandOpen,false);assert.equal(run.door,0);
});

test('the official fare dataset shapes State boarding time without treating taps as a head count or dropoffs',()=>{
 const p=path('Orange-3-1'),s=stop(p,'place-state'),a0=sec('2026-12-15T22:00:00Z'),earlier=a0+15*60,later=a0+45*60;
 assert.deepEqual(FARE_TIMING_HISTORY.dates,['2026-09-01','2026-10-31']);
 assert.equal(FARE_TIMING_HISTORY.zipMemberCRC32,'c3ada6fb');
 const a=fareTiming({path:p,stop:s,unix:earlier});
 assert.deepEqual([a.hour,a.minute,a.day,a.secondFraction,a.sampleDays,a.representsLiveFlow],[17,15,'w',.3799,42,false]);
 const x=estimateCrowding({path:p,stop:s,serviceTime:earlier}),y=estimateCrowding({path:p,stop:s,serviceTime:later});
 assert.equal(x.source,'history');assert.equal(y.source,'history');
 assert.equal(x.fraction,y.fraction);assert.equal(x.alight,y.alight);assert(x.board>y.board*2);
 assert.deepEqual([exchangeTargets(x).board,exchangeTargets(y).board],[4,3]);
 const no=fareTiming({path:p,stop:s,unix:sec('2026-12-16T08:07:00Z')});assert.equal(no,null);
 const live=estimateCrowding({path:p,stop:s,now:earlier,live:true,vehicle:measured({occupancy_percentage:72},earlier)});
 assert.equal(live.fraction,.72);assert.equal(live.source,'live');assert.equal(live.flowSource,'history');
 assert.equal(live.boardingTiming.representsLiveFlow,false);
});
test('within-hour pulses conserve the original hour and recover the aggregated half-hour split',()=>{
 for(const f of [.29,.3799,.5,.61,.71]){
  const step=.005, integral=(a,b)=>Array.from({length:Math.round((b-a)/step)},(_,i)=>farePulseMultiplier(f,a+(i+.5)*step)).reduce((u,v)=>u+v)*step;
  assert(Math.abs(integral(0,60)-60)<.000001);
  assert(Math.abs(integral(30,60)/60-f)<.000001);
  assert.equal(farePulseMultiplier(f,0),1);
  assert(Math.abs(farePulseMultiplier(f,60)-1)<1e-12);
 }
});
