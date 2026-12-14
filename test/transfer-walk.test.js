import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {transferOptions} from '../src/interchanges.js';
import {alongPlatform,approachTransfer,planArrival,passageMotion,waitingMark} from '../src/transfer-walk.js';
import {PlatformService,boardRun} from '../src/platform-service.js';
import {Traveler,BODY} from '../src/walking.js';
import {Group,Scene} from 'three';
import {approachGap,createPlatformPeople} from '../src/platform-people.js';
import {pedestrianStyles} from '../src/people-rig.js';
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

test('landing gap follows both legs of an approach and does not reserve the opposite side',()=>{
 const walk={d:10,x:4,side:1,path:[{d:10,x:2},{d:10,x:2},{d:15,x:2}]};
 assert.ok(Math.abs(approachGap(10.4,3,1,walk)-.4)<1e-6);
 assert.equal(approachGap(12.5,2,1,walk),0);
 assert.equal(approachGap(12.5,2,-1,walk),Infinity);
 assert.equal(approachGap(12.5,2,1,null),Infinity);
 assert.equal(approachGap(18,6,1,walk),5);
});
test('the four Green waiting areas leave the passenger a path off the Park Street stairs',()=>{
 for(const destination of ['Boston College','Cleveland Circle','Riverside','Heath Street']){
  const option=options.find(o=>o.destination===destination);
  const t=planArrival(option,setup),{run,landing,nav,stop,frame}=t;
  const mark=waitingMark(t);assert.ok(mark?.path.length,destination);
  for(const quality of ['low','medium','high']){
   const cast=createPlatformPeople({run,quality,scene:new Scene(),train:null,
    makePassenger:({style})=>({root:new Group(),ready:true,style:pedestrianStyles[style],animate(){},dispose(){}})});
   const a=new Traveler();
   Object.assign(a,landing,{location:'platform',station:stop,nav,target:{platformWalk:true,islandWalk:true,
    path:mark.path.map(p=>({...p})),door:{side:landing.side}}});
   let closest=Infinity;
   // Follow the last few metres, then wait nearly a minute. A pedestrian
   // on an already planned route must not walk right through the player.
   for(let i=0;i<1200;i++){
    const eye=frame.point(a.d,a.x,a.y+1.61);
    const approach=a.target?{x:a.x,d:a.d,side:a.side,path:a.target.path}:null;
    cast.update({time:38+i/20,view:'platform',eye,station:stop,navigation:nav,consist:null,approach});
    for(const p of cast.passengers)if(p.side===a.side){
     closest=Math.min(closest,Math.hypot(a.x-p.x,a.d-p.d));
    }
    a.go(.05);
   }
   assert.ok(cast.passengers.length>=4,destination+' still has a crowd');
   assert.ok(closest>.72,destination+' '+quality+' closest: '+closest);
   assert.ok(Math.hypot(a.x-mark.target.x,a.d-mark.target.d)<.06,destination+' reaches the mark');
   cast.dispose();
  }
 }
});

test('Park local reverse uses the real island only for the central exit',()=>{
 const island=options.find(o=>o.destination==='Alewife');
 assert.equal(island.access,'island');
 const outer=transferOptions(network,from,park,{sourceSide:1});
 assert.ok(!outer.some(o=>o.destination==='Alewife'));
 assert.ok(outer.some(o=>o.route==='Green-B'));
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
test('the walk upstairs connects the actual Red and Green floor levels, not just their labels',()=>{
 const levels={};
 for(const native of network.paths.filter(p=>p.stops.some(s=>s.name==='Park Street'))){
  const frame=createMetricFrame(native,terrain,alignment),p=frame.path,stop=p.stops.find(s=>s.name==='Park Street');
  const nav=platformNavigation({route:p.route,frame,stop,type:sectionAt(p,stop.d).type});
  const q=nav.sample(stop.d,nav.sides[0]);
  const y=frame.point(stop.d,q.edge,q.floor).y;
  const line=p.route==='Red'?'Red':'Green';
  levels[line]??=y;
  assert.ok(Math.abs(levels[line]-y)<.002,native.id+' must meet the same platform height');
 }
 assert.ok(Math.abs(levels.Green-levels.Red-21*.174)<.002);
});

test('changing the Park B/D or C/E mark walks on the very same floor and changes the boarding stop',()=>{
 let checked=0;
 for(const [id,line,head] of [['Green-B-812-0','Green-D','Riverside'],['Green-C-832-0','Green-E','Heath Street'],
    ['Green-D-855-0','Green-B','Boston College'],['Green-E-886-0','Green-C','Cleveland Circle']]){
  const native=network.paths.find(p=>p.id===id);
  const frame=createMetricFrame(native,terrain,alignment),p=frame.path,stop=p.stops.find(s=>s.name==='Park Street');
  const orig={stop,path:p,frame,vehicle:{id:'platform/'+stop.id}};
  const option=transferOptions(network,native,stop).find(o=>o.route===line&&o.destination===head);
  assert.equal(option.access,'along-platform');assert.notEqual(option.platformKey,stop.id);
  const t=planArrival(option,setup),nav=platformNavigation({route:p.route,frame,stop,type:sectionAt(p,stop.d).type});
  const walker=new Traveler(),side=stop.side;
  for(const u of [-22,0,18]){
   const d=stop.d+u,q=nav.sample(d,side);
   Object.assign(walker,nav.clamp(d,q.edge+side*1.2,{side,radius:BODY}),{location:'platform',station:stop,nav,side});
   const deck=alongPlatform(option,orig,walker,t,setup);
   assert.ok(deck,'same deck '+stop.id+' to '+t.stop.id+' at '+u);
   const v1=frame.point(deck.stop.d),v2=t.frame.point(t.stop.d);
   assert.ok(v1.distanceTo(v2)<.205);
   assert.equal(deck.wait.run.frame,frame);
   assert.ok(deck.wait.matches.every(c=>c.stop.id===t.stop.id));
   walker.target={path:deck.approach.path,islandWalk:true,door:{side}};
   for(let j=0;j<360&&walker.target;j++){
    const {outcome}=walker.go(.062);
    assert.notEqual(outcome?.kind,'blocked');
    assert.ok(nav.canStand(walker.d,walker.x,{side,radius:BODY}));
   }
   assert.ok(Math.hypot(walker.d-deck.approach.landing.d,walker.x-deck.approach.landing.x)<.06);
   checked++;
  }
 }
 assert.equal(checked,12);
});

test('a stationary rider at Harvard does not send a passer-by into a give-way loop',()=>{
 const path=network.paths.find(p=>p.id==='Red-1-1');
 const frame=createMetricFrame(path,terrain,alignment);
 const stop=frame.path.stops.find(s=>s.name==='Harvard');
 const nav=platformNavigation({route:path.route,stop,type:'tunnel',frame});
 const traveler={d:stop.d+50.44,x:-4.65,side:-1};
 const eye=frame.point(traveler.d,traveler.x,nav.floorAt(traveler.d,traveler.x,-1)+1.61);
 const run={path:frame.path,frame,d:stop.d,stop,serviceTime:now,speed:0};
 const cast=createPlatformPeople({run,scene:new Scene(),train:null,quality:'low',
   makePassenger:({style})=>({root:new Group(),ready:true,style:pedestrianStyles[style],animate(){},dispose(){}})});
 const update=time=>cast.update({time,view:'platform',eye,station:stop,navigation:nav,consist:null});
 update(1);
 const p=cast.passengers.find(a=>a.moving);
 assert(p&&nav.canStand(traveler.d,traveler.x,{side:-1,radius:.21}));
 cast.passengers.splice(0,cast.passengers.length,p);
 // The old straight-line path is clear of the passenger's body but crosses
 // the distance at which the walker would decide to turn around.
 Object.assign(p,{d:traveler.d+.96,x:-3.4,side:-1,direction:-1,pace:1.09,
  yaw:frame.yaw(traveler.d),pauseUntil:0,path:[{d:traveler.d-.9,x:-3.4}]});
 let yieldCount=0,before=p.yaw,closest=Infinity;
 for(let i=1;i<=24*24;i++){
  const yielding=p.stepAside;
  update(1+i/24);
  closest=Math.min(closest,Math.hypot(p.d-traveler.d,p.x-traveler.x));
  if(p.stepAside&&!yielding)yieldCount++;
  assert(Math.abs(p.yaw-before)<.191,'instant turn at '+i);before=p.yaw;
 }
 assert.equal(yieldCount,0);assert(closest>1.34);
 assert(Math.abs(p.d-traveler.d)>2,'passer-by can move on');
 cast.dispose();
});
