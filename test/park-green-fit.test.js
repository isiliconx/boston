import {test} from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import rails from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {parkRailLocal,mappedParkRunningX,parkGreenDeckDatum,PARK_GREEN_GAME_RAIL_HEIGHT} from '../src/park-green-fit.js';

test('Park station metric fit uses the exact platform IDs and all through patterns',()=>{
 const check=[];
 for(const raw of network.paths.filter(q=>q.route.startsWith('Green')&&q.stops.some(s=>s.parentId==='place-pktrm'))){
  const before=raw.stops.find(s=>s.parentId==='place-pktrm');
  const f=createMetricFrame(raw,terrain,rails,{fitParkGreen:true});
  const berth=f.path.stops.find(s=>s.id===before.id), id=raw.direction===1?4:['70196','70198'].includes(berth.id)?2:1;
  assert.equal(f.parkGreenTrack,id,raw.id);
  assert.equal(berth.id,before.id);assert.equal(berth.side,before.side);assert.equal(berth.nativeD,before.d);
  assert.equal(f.path.id,raw.id);assert.equal(f.path.headsign,raw.headsign);
  assert(Math.abs(f.point(berth.d).y-parkGreenDeckDatum(terrain)-PARK_GREEN_GAME_RAIL_HEIGHT)<.015,raw.id);
  for(let d=berth.d-90;d<berth.d+90;d+=.5){
   const v=f.point(d),[x,s]=parkRailLocal(v.x,v.z);
   if(s>-43&&s<34)assert(Math.abs(x-mappedParkRunningX(id,s))<.035,raw.id+' '+s);
   assert(v.distanceTo(f.point(d+.5))>.44,'continuous metre parametrization '+raw.id);
   const n=f.toNative(d);assert(Math.abs(f.fromNative(n)-d)<.00001,raw.id);
  }
  check.push(parkRailLocal(f.point(berth.d).x,f.point(berth.d).z));
  const ref=createMetricFrame(raw,terrain,rails);
  for(const native of [before.d-600,before.d+600]){
   const a=f.point(f.fromNative(native)),b=ref.point(ref.fromNative(native));
   assert(Math.hypot(a.x-b.x,a.z-b.z)<.025,'fit must not move protected horizontal sections '+raw.id);
  }
 }
 assert.equal(check.length,17);
});

test('Park fit opt-in leaves Red rail and 70075/70076 station stop untouched',()=>{
 for(const p of network.paths.filter(x=>x.route==='Red'&&x.primary)){
  const a=createMetricFrame(p,terrain,rails),b=createMetricFrame(p,terrain,rails,{fitParkGreen:true});
  const d=a.path.stops.find(s=>s.parentId==='place-pktrm').d;
  assert.equal(b.parkGreenTrack,undefined);assert(a.point(d).distanceTo(b.point(d))<1e-9);
 }
});
