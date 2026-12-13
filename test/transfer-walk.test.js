import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {transferOptions} from '../src/interchanges.js';
import {approachTransfer,planArrival,passageMotion} from '../src/transfer-walk.js';
import {PlatformService,boardRun} from '../src/platform-service.js';
import {Traveler,BODY} from '../src/walking.js';
import {scheduledPlatformCalls} from '../src/transit.js';

const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const network=data('network'),terrain=data('city-terrain'),alignment=data('transit-rail'),timetable=data('transit-schedule');
const service=new PlatformService({network,timetable,alignment});
const now=Date.parse('2026-12-10T21:28:00Z')/1000;
const setup={service,terrain,alignment,mode:'schedule',now,scheduleNow:now};
const from=network.paths.find(p=>p.id==='Red-3-0');
const park=from.stops.find(s=>s.name==='Park Street');
const options=transferOptions(network,from,park,{sourceSide:-1});
const green=options.find(o=>o.route==='Green-B'&&o.destination==='Boston College');

test('Park local reverse uses the real island only for the central exit',()=>{
 const island=options.find(o=>o.destination==='Alewife');
 assert.equal(island.access,'island');
 const outer=transferOptions(network,from,park,{sourceSide:1});
 assert.notEqual(outer.find(o=>o.destination==='Alewife')?.access,'island');
});

test('a transfer landing has no train or open door, even on a live ride',()=>{
 for(const mode of ['live','schedule']){
  const now=Date.now()/1000;
  const t=planArrival(green,{...setup,mode,now});
  assert.ok(t);
  assert.ok(t.run.platformOnly&&t.run.ended&&!t.run.commandOpen&&!t.run.door);
  assert.equal(t.wait.mode,mode);
  assert.equal(t.wait.board(),null);
  assert.equal(t.stop.id,'70196');
  if(mode==='live'){
   const raw={id:'observed',pathId:green.path.id,stopId:t.stop.id,d:green.stop.d,reportedD:green.stop.d,status:'STOPPED_AT',updated:now,speed:0};
   for(const vehicle of [{...raw,isScheduled:true},{...raw,updated:now-47},{...raw,stopId:'70197'}]){
    for(let j=0;j<25;j++)t.wait.update({now,dt:.1,fleet:[vehicle]});
    assert.equal(t.wait.board(),null,'No borrowing stale or adjacent platform door authority.');
   }
   for(let j=0;j<175&&!t.wait.output.canBoard;j++)t.wait.update({now:now+j*.1,dt:.1,fleet:[raw]});
   assert.ok(t.wait.output.canBoard);
   const offer=t.wait.board({now:now+18});
   assert.ok(offer.live);assert.equal(offer.vehicle.id,'observed');
   const next=boardRun(offer,t.frame);
   assert.ok(next.confirmedLiveBerth&&next.live);
  }
 }
});

test('the scheduled transfer train leaves during a slow walk rather than waiting for a click',()=>{
 const t=planArrival(green,setup);
 const first=scheduledPlatformCalls(timetable,t.wait.matches,now,{limit:1})[0];
 assert.ok(first);
 let allowed=false;
 for(let t0=first.arrival-45;t0<first.departure+38;t0+=.1){
  const q=t.wait.update({now:t0,scheduleNow:t0,dt:.1});
  if(q.vehicle?.id===first.vehicle.id&&q.canBoard)allowed=true;
 }
 assert.ok(allowed);
 assert.notEqual(t.wait.output.vehicle?.id,first.vehicle.id);
 assert.equal(t.wait.board(),null);
});

test('all distinct directed transfer berths resolve to walkable positions with actual platform service',()=>{
 const seen=new Set(),bad=[];
 for(const p of network.paths)for(const s of p.stops){
  for(const o of transferOptions(network,p,s)){
   if(seen.has(o.path.id+'/'+o.platformKey))continue;
   seen.add(o.path.id+'/'+o.platformKey);
   const t=planArrival(o,setup);
   if(!t||!t.nav.canStand(t.landing.d,t.landing.x,{side:t.landing.side,radius:BODY}))
    bad.push([o.path.id,o.station,o.platformKey]);
  }
 }
 assert.ok(seen.size>100);assert.deepEqual(bad,[]);
});

test('walk-in approach uses actual stair entries or open spans and never crosses a blocked footprint',()=>{
 for(const id of ['Red-1-0','Red-3-1','Green-D-855-0','Green-C-832-0','Green-E-886-1']){
  const orig=network.paths.find(p=>p.id===id);
  const frame=createMetricFrame(orig,terrain,alignment),p=frame.path,stop=p.stops.find(s=>s.name==='Park Street');
  const nav=platformNavigation({route:p.route,frame,stop,type:sectionAt(p,stop.d).type});
  for(const side of nav.sides)for(const portion of [.12,.46,.72,.90]){
   const d=nav.start+nav.length*portion,q=nav.sample(d,side);
   const walker=new Traveler();
   Object.assign(walker,nav.clamp(d,q.edge+side*.76,{side,radius:BODY}),{location:'platform',station:stop,nav});
   const r=approachTransfer(nav,walker);
   assert.ok(r,id+' '+side+' '+portion);
   walker.target={islandWalk:true,door:{side:-side},path:r.path};
   for(let i=0;i<1200&&walker.target;i++){
    walker.go(.085);
    assert.ok(nav.canStand(walker.d,walker.x,{side,radius:BODY}));
   }
   assert.ok(Math.hypot(walker.d-r.landing.d,walker.x-r.landing.x)<.10,id);
  }
 }
});

test('taking over a passage, facing backwards and returning are bounded and reversible',()=>{
 const s={hall:{length:22},auto:true,back:false,step:0,x:0};
 for(let i=0;i<60;i++)passageMotion(s,{dt:.1});
 assert.ok(s.step>10&&s.step<11);
 for(let i=0;i<30;i++)passageMotion(s,{dt:.1,right:1});
 assert.equal(s.auto,false);assert.ok(Math.abs(s.x)<.65);
 let x;
 for(let i=0;i<100&&x!=='return';i++)x=passageMotion(s,{dt:.1,pan:Math.PI,forward:1}).outcome;
 assert.equal(x,'return');assert.equal(s.step,0);
 s.auto=true;
 for(let i=0;i<140;i++)x=passageMotion(s,{dt:.1}).outcome;
 assert.equal(x,'arrive');assert.equal(s.step,22);
});
