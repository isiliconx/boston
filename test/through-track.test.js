import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import leads from '../data/terminal-leads.json' with {type:'json'};
import {createMetricFrame,railTrace,sectionAt} from '../src/geometry.js';
import {throughPattern} from '../src/through-track.js';
import {RailScene} from '../src/railworks.js';
import {PlatformService,boardRun} from '../src/platform-service.js';
import {platformMotionEnvelope} from '../src/platform-motion.js';
import {stationHalfLength} from '../src/station-profiles.js';
import {decodeFleet} from '../src/transit.js';

const frames=new Map(),find=id=>network.paths.find(p=>p.id===id);
const frameFor=p=>{
 if(!frames.has(p.id))frames.set(p.id,createMetricFrame(p,terrain,alignment));
 return frames.get(p.id);
};
const service=new PlatformService({network});
const now=1797112000;
const report=(p,s)=>({id:'incoming',pathId:p.id,route:p.route,direction:p.direction,
 tripId:'run',stopId:s.id,d:s.d,speed:0,status:'STOPPED_AT',updated:now,headsign:p.headsign});

test('short trips retain a continuous track through the cut mark without growing the passenger timetable',t=>{
 let tested=0,starts=0,ends=0;
 for(const p of network.paths){
  const link=throughPattern(p,alignment);if(!link)continue;
  tested++;
  const short=frameFor(p),full=frameFor(link.full);
  assert.equal(short.throughId,link.full.id);
  const scene=new RailScene(null,short.path,short,'low');
  const rail=scene.chunks.filter(c=>c.kind==='rail');
  assert.deepEqual(short.path.stops.map(s=>s.id),p.stops.map(s=>s.id));
  assert.equal(short.path.sections[0].start,0);
  assert.equal(short.path.sections.at(-1).end,short.lengthMeters);
  const overlay=railTrace(p,alignment);
  for(const [i,s] of short.path.stops.entries()){
   const j=full.path.stops.findIndex(c=>c.id===s.id),at=full.path.stops[j];
   const pt=short.point(s.d),map=overlay.at(p.stops[i].d);
   assert(pt.distanceTo(full.point(at.d))<.0001,p.id+' mismatch at '+s.name);
   assert(Math.hypot(pt.x-map.x,pt.z-map.z)<.20,p.id+' map marker at '+s.name);
   const cutStart=i===0&&j>0,cutEnd=i===short.path.stops.length-1&&j<full.path.stops.length-1;
   if(!cutStart&&!cutEnd)continue;
   starts+=Number(cutStart);ends+=Number(cutEnd);
   const {approach,clear,half}=platformMotionEnvelope(p.route,stationHalfLength(p.route,s));
   const extent=cutStart?-(approach+14+half):clear+half;
   assert(rail.some(c=>s.d+extent>=c.a&&s.d+extent<=c.b),p.id+' body beyond rail');
   for(let x=0;Math.abs(x)<Math.abs(extent);x+=4*Math.sign(extent)){
    assert(short.point(s.d+x).distanceTo(full.point(at.d+x))<.001);
    const expected=sectionAt(full.path,at.d+x).type;
    assert.equal(sectionAt({sections:short.trackSections},s.d+x).type,expected);
    if(expected==='tunnel'&&Math.abs(x)>stationHalfLength(p.route,s)+1){
     assert(scene.chunks.some(c=>c.kind==='tunnel'&&c.a<=s.d+x&&s.d+x<=c.b),p.id+' missing bore');
    }
   }
  }
 }
 assert.deepEqual([tested,starts,ends],[21,11,10]);t.diagnostic(tested+' patterns, '+starts+' cut origins, '+ends+' cut destinations');
});

test('a late fresh through train on a short-trip platform runs in before it can be boarded',t=>{
 let pairs=0,worst=0;
 for(const p of network.paths){
  const link=throughPattern(p,alignment);
  if(!link||link.full.stops[0].id===p.stops[0].id)continue;
  const frame=frameFor(p),stop=frame.path.stops[0],run={path:frame.path,frame,stop,vehicle:{id:'departed'}};
  const options=service.wait({run,mode:'live',now}).matches;
  for(const candidate of options.filter(m=>m.index>0)){
   const wait=service.wait({run,mode:'live',now}),fleet=[report(candidate.path,candidate.stop)];
   wait.update({now,dt:0});
   let pt=wait.update({now:now+.1,dt:.1,fleet});
   assert(pt.visible&&pt.phase==='approach'&&pt.d<stop.d-100&&pt.speed>0&&pt.door===0);
   for(let i=2;i<=430&&!pt.canBoard;i++){
    const prior=pt;
    pt=wait.update({now:now+i*.1,dt:.1,fleet});
    assert(pt.d>=prior.d&&pt.d-prior.d<1.46);
    assert(!pt.door||pt.speed===0&&pt.d===stop.d);
   }
   const transfer=wait.board();assert(transfer?.live);
   const ride=boardRun(transfer,frameFor(candidate.path));
   const error=ride.frame.point(ride.d).distanceTo(frame.point(stop.d));
   assert(error<.16,p.id+' to '+candidate.path.id+' at '+stop.name+' gap '+error);
   worst=Math.max(worst,error);pairs++;
  }
 }
 assert(pairs>=20);t.diagnostic(pairs+' live stop fixtures, max rail centre handoff '+worst.toFixed(3)+' m');
});

test('the two Haymarket Green boarding edges follow their own mapped rails on all thirteen patterns',()=>{
 const sides=[[],[]];
 for(const path of network.paths){
  const stop=path.stops.find(s=>['70203','70204'].includes(s.id));
  if(!stop)continue;
  const f=frameFor(path),d=f.fromNative(stop.d),pt=f.point(d);
  const [x,z]=path.direction?[166.7,-674.7]:[156.0,-674.2];
  assert(Math.hypot(pt.x-x,pt.z-z)<.2);
  for(const prev of sides[path.direction]){
   for(let i=-25;i<=25;i++)assert(f.point(d+i).distanceTo(prev.f.point(prev.d+i))<.09);
  }
  sides[path.direction].push({f,d});
  // A V3 child-stop coordinate is not a licence to snap a moving train.
  const feed=status=>({data:[{type:'vehicle',id:'test',attributes:{
   current_status:status,updated_at:new Date(now*1000).toISOString(),latitude:stop.lat,
   longitude:stop.lon,direction_id:path.direction,revenue:'REVENUE'},
   relationships:{route:{data:{id:path.route}},stop:{data:{id:stop.id}}}}]});
  const decode=status=>decodeFleet({paths:[path]},feed(status),{now}).vehicles[0];
  assert.equal(decode('STOPPED_AT').d,stop.d);
  assert(Math.abs(decode('IN_TRANSIT_TO').d-stop.d)>90);
 }
 assert.deepEqual(sides.map(a=>a.length),[7,6]);
});

test('charted terminal approaches stay on a continuous measured ribbon right to the deck',()=>{
 const seen=new Set();
 for(const p of network.paths){
  const s=p.stops[0],track=leads.tracks[s.id];if(!track)continue;
  const f=frameFor(p),a=f.terminalTrackStart,b=f.path.stops[0].d;
  const light=p.route.startsWith('Green')||p.route==='Mattapan',pcc=p.route==='Mattapan',bow=s.id==='70038';
  assert(Number.isFinite(a)&&b-a>=(light?(pcc?126:150):bow?168:254)&&b-a<300,p.id);
  if(light)assert.equal(!!f.terminalSingle,s.id!=='70512');
  const scene=new RailScene(null,f.path,f,'low');
  assert.equal(Math.min(...scene.chunks.filter(c=>c.kind==='rail').map(c=>c.a)),a);
  for(let d=a;d<b;d+=.5){
   const x=f.point(d),y=f(d),delta=x.distanceTo(f.point(d+.5));
   assert(x.distanceTo(y.position)<.001&&Math.abs(delta-.5)<.004);
   assert(Math.abs(f.pitch(d))<.045&&Math.abs(f.curve(d))<(light?.071:bow?.047:.017),p.id);
   if(b-d<(light?110:155))continue;
   let best=Infinity;
   for(let i=1;i<track.points.length;i++){
    const [ax,az]=track.points[i-1],[bx,bz]=track.points[i],dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x.x-ax)*dx+(x.z-az)*dz)/(dx*dx+dz*dz)));
    best=Math.min(best,Math.hypot(ax+t*dx-x.x,az+t*dz-x.z));
   }
   assert(best<.7,p.id+' lead exceeds the rail fit by '+best);
  }
  seen.add(s.id);
 }
 assert.equal(seen.size,12);
});
