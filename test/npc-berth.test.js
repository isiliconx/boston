import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import {FLEET,sideDoors,insideFloor} from '../src/trainSpec.js';
import {createMetricFrame} from '../src/geometry.js';
import {Run,scenario} from '../src/service.js';
import {animateTrain} from '../src/consists.js';
import {platformNavigation} from '../src/station.js';
import {pedestrianStyles} from '../src/people-rig.js';
import {createPlatformPeople,passengerLocation,passengerPathFree} from '../src/platform-people.js';
import {seatAnchors} from '../src/commuters.js';
import {berthDoors,handoffPath,createRiderExchange,planRiderBerth,startRiderCirculation,walkRiderBerth} from '../src/boarding.js';
import {doorways} from '../src/walking.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
function fixture(){
 const native=read('network').paths.find(p=>p.id==='Red-3-0');
 const frame=createMetricFrame(native,read('city-terrain'),read('transit-rail'));
 const i=native.stops.findIndex(p=>p.name==='Kendall/MIT');
 const run=new Run(native,frame,scenario(native,i),'ride');
 const p=FLEET.red,scene=new T.Scene(),cars=Array.from({length:6},()=>({group:new T.Group(),profile:p,length:p.length,sections:[]}));
 const train={cars,total:cars.length*p.length,passenger:vec(0,p.floor+1.54,3.55),update(){}};
 for(const c of cars)scene.add(c.group);
 animateTrain(train,frame,1,run.d,{view:'passenger',door:1,side:1,speed:0,time:2});
 scene.updateMatrixWorld(true);
 const station=run.stop,nav=platformNavigation({route:native.route,stop:station,type:'tunnel',frame});
 return {train,scene,station,nav,run,frame};
}

test('Kendall crowd uses a different measured door, then moves into its own berth',()=>{
 const {train,scene,station,nav,run,frame}=fixture(),d=run.d,side=nav.preferredSide;
 const replica=doorways({train,d,nav,side},0).sort((a,b)=>Math.abs(a.z-train.passenger.z)-Math.abs(b.z-train.passenger.z))[0];
 const primary={consist:train,car:replica.car,z:replica.z0??replica.z,side,d:replica.d,active:true};
 const gates=berthDoors({train,trainD:d,run,station,nav,platformPosition:passengerLocation,anchor:primary.d});
 const chosen=gates.find(g=>g.index===0&&g.z!==primary.z&&g.z>0);
 assert.ok(chosen);
 const group=new T.Group();scene.add(group);
 function passenger(when){
  const q=nav.sample(when.d,side);
  const p=nav.clamp(when.d,q.edge+side*1.18,{side,radius:.33});
  const actor={root:new T.Group(),ready:true,style:{id:'sam'},animate(){},dispose(){this.root.removeFromParent();}};
  actor.root.position.copy(passengerLocation(frame,p.d,p.x,p.y+.003));
  group.add(actor.root);
  return {actor,d:p.d,x:p.x,side,phaseType:'waiting',locked:false};
 }
 const primaryRider=passenger(gates.find(g=>g.index===primary.car&&g.z===primary.z));
 const alternate=passenger(chosen),state={key:station.id,station,nav,people:[primaryRider,alternate]};
 const riders=[],feet=[];
 const local={people:riders,berthSeats:(c,j)=>seatAnchors(c,j===0).seated,pickExit(){return null;},
  adopt(p,{car,z,x,circulation,angle}){
   assert.ok(circulation);
   car.group.attach(p.actor.root);p.actor.root.position.set(x,insideFloor(car.profile,z)+.003,z);p.actor.root.rotation.y=angle;
   p.actor.animate=(_,ctx)=>{if(ctx.absoluteFeet)feet.push(ctx.absoluteFeet.map(x=>car.group.worldToLocal(x.clone())));};
   riders.push({...p,car,circulation:startRiderCirculation(circulation)});
   return true;
  }};
 const available=(nav,d,side,xDepth)=>nav.clamp(d,nav.sample(d,side).edge+side*xDepth,{side,radius:.33});
 const exchange=createRiderExchange({scene,group,run,train,commuters:local,platformPosition:passengerLocation,available,
  safePath:passengerPathFree,onAlighted(){},onBoarded(s,p){s.people.splice(s.people.indexOf(p),1);}});
 const started=[];
 let prev;
 for(let i=0;i<200;i++){
  const time=i/24,door=time<4?1:0;
  state.now=time;
  exchange.update({state,consist:train,trainD:d,stateOfTrain:{speed:time<4?0:1,commandOpen:!!door},
   door,time,dt:1/24,view:'passenger',anchor:primary.d,playerDoor:primary});
  for(const t of exchange.statistics().transfer)started.push(t.door);
  if(riders.length){
   const r=riders[0];
   if(time>=4){r.car.group.position.z+=.047;r.car.group.updateMatrixWorld(true);}
   walkRiderBerth(r,1/24,{});
   if(prev)assert.ok(r.actor.root.position.distanceTo(prev)<.05,'no snap during a normal frame');
   prev=r.actor.root.position.clone();
  }
 }
 assert.equal(exchange.statistics().boarded,1);
 assert.ok(!primaryRider.locked&&state.people.includes(primaryRider));
 assert.ok(started.includes(chosen.key)&&!started.includes(primary.car+'/'+primary.z));
 assert.equal(riders[0].circulation,null);
 const end=riders[0].actor.root.position;
 assert.ok(Math.abs(end.x)>.63&&Math.abs(end.z-chosen.z)>chosen.width*.5+.18);
 assert.ok(feet.length>12);
 let supported=0;
 for(let i=1;i<feet.length;i++)if(feet[i].some((p,j)=>p.distanceTo(feet[i-1][j])<.0004))supported++;
 assert.ok(supported>=feet.length*.62,'the car carries the support foot even after departure');
 exchange.dispose();
});

test('A waiting rider turns and steps away from the landing before the camera emerges',()=>{
 const {train,scene,station,nav,run}=fixture();
 const side=nav.preferredSide,d=run.d;
 const door=doorways({train,d,nav,side},0).sort((a,b)=>Math.abs(a.z-train.passenger.z)-Math.abs(b.z-train.passenger.z))[0];
 const playerDoor={consist:train,side,car:door.car,z:door.z,d:door.d,landing:door.landing,active:true};
 const cast=createPlatformPeople({scene,run,train,quality:'high',makePassenger:({style})=>({
  root:new T.Group(),ready:true,style:pedestrianStyles[style],animate(){},dispose(){}
 })});
 const eye=train.cars[0].group.localToWorld(train.passenger.clone());
 const advance=(time,active)=>cast.update({time,view:'passenger',eye,night:0,
  door:.95,station,navigation:nav,consist:train,trainD:d,trainState:run,playerDoor:active?playerDoor:null});
 advance(0,false);
 const distance=p=>Math.hypot(p.d-door.landing.d,p.x-door.landing.x);
 const waiting=cast.passengers.filter(p=>p.side===side&&p.phaseType==='waiting').sort((a,b)=>distance(a)-distance(b))[0];
 assert.ok(waiting&&distance(waiting)<.75,'start with a real queue member in the exit path');
 const start=waiting.actor.root.position.clone(),prev=start.clone();
 let walked=0;
 for(let i=1;i<=45;i++){
  advance(i/24,true);
  const pos=waiting.actor.root.position;
  assert.ok(pos.distanceTo(prev)<.057,'step aside continuously without teleporting');
  if(pos.distanceTo(prev)>.015)walked++;
  prev.copy(pos);
 }
 assert.ok(walked>15&&distance(waiting)>1.13&&Math.abs(waiting.d-door.landing.d)>.71,
   'clear the passenger’s path through the doorway');
 assert.ok(waiting.actor.root.visible);
 cast.dispose();
});

test('a tight crowded saloon refuses a rider rather than leaving them on the threshold',()=>{
 const {train,scene,station,nav,run}=fixture();
 const gates=berthDoors({train,trainD:run.d,station,run,nav,platformPosition:passengerLocation,anchor:run.d+48});
 const gate=gates.find(g=>g.index===0);
 const inside=vec(gate.ix*gate.side,gate.floor+.003,gate.z+.112);
 const crowd=Array.from({length:23},(_,i)=>({car:gate.car,root:{position:vec(0,inside.y,i*.75-8)}}));
 for(const s of [-1,1])for(let i=0;i<23;i++)crowd.push({car:gate.car,root:{position:vec(s*.73,inside.y,i*.75-8)}});
 assert.equal(planRiderBerth({gate,inside,people:crowd}),null);
 assert.ok(scene.children.length);
});

test('a rider already clear of a closing train keeps walking instead of jumping to the platform endpoint',()=>{
 const {train,scene,station,nav,run,frame}=fixture(),d=run.d,side=nav.preferredSide;
 const gates=berthDoors({train,trainD:d,run,station,nav,platformPosition:passengerLocation,anchor:station.d});
 const fitted=gates.map(g=>{
  const inside=vec(side*(g.ix-.015),g.floor+.003,g.z+.083);
  const p=nav.clamp(g.d+.89,g.wx+side*1.72,{side,radius:.32});
  if(!p)return null;
  const path=handoffPath({gate:g,platform:p,inside,point:passengerLocation,frame,nav,safePath:passengerPathFree});
  const approach={d:g.d,x:g.wx+side*.42};
  return path&&path.length-path.sum[4]>.42&&passengerPathFree(nav,side,approach,p,[],.34,.28)?{gate:g,inside,p,path}:null;
 }).find(Boolean);
 assert.ok(fitted);
 const {gate,inside,p,path}=fitted;
 const actor={root:new T.Group(),ready:true,style:{id:'sam'},animate(){},dispose(){this.root.removeFromParent();}};
 gate.group.add(actor.root);
 actor.root.position.copy(inside);
 const member={actor,root:actor.root,car:gate.car,index:gate.index,pose:'idle',claimed:false};
 const population=[member],released=[];
 const cabin={people:population,pickExit({car,z}){return car===gate.car&&Math.abs(z-gate.z)<.025&&!member.claimed?member:null;},
  release(p){p.claimed=true;return true;},forget(p){const i=population.indexOf(p);if(i>=0)population.splice(i,1);},returnRider(p){p.claimed=false;}};
 const group=new T.Group();scene.add(group);
 const state={key:station.id,station,nav,people:[]};
 const cast=createRiderExchange({scene,group,run,train:null,
  platformPosition:passengerLocation,safePath:passengerPathFree,
  available(){return p;},
  onAlighted(_,p,target){released.push({p,target});p.source.forget(p.member);},onBoarded(){}});
 const step=(i,consist=train,open=true)=>{
  const t=i/60;state.now=t;
  cast.update({state,consist,trainD:d,time:t,dt:1/60,door:+open,flowPlan:{board:0,alight:1},
   stateOfTrain:{commandOpen:open,speed:open?0:1.1},trainCrowd:cabin,view:'platform',anchor:gate.d});
 };
 let i=0, progress;
 for(;i<610;i++){
  step(i);
  const data=cast.statistics().transfer.find(t=>t.kind==='leave');
  if(data&&data.progress>Math.max(.53,(path.sum[4]+.07)/path.length)&&data.progress<.94){progress=data.progress;break;}
 }
 assert(progress>.5&&progress<.94,'fixture must close after a person clears the leaf, but before they finish walking: '+JSON.stringify(cast.statistics()));
 const last=actor.root.getWorldPosition(vec());
 step(++i,train,false);
 assert(actor.root.getWorldPosition(vec()).distanceTo(last)<.075);
 assert.equal(released.length,0,'still walking rather than moved directly to the platform mark');
 assert.equal(cast.statistics().crossing,1);
 cast.releaseConsist(train); // simulate the old train being unloaded by World
 assert.equal(population.length,0,'car disposal must not dispose the deck-side walker');
 for(const until=i+200;i<until&&!released.length;)step(++i,null,false);
 assert.equal(released[0]?.p.actor,actor);
 assert.equal(actor.root.parent,group);
 assert.equal(cast.statistics().alighted,1);
 cast.dispose();
});

test('station roots and platform identities survive movement between Scenes, crowd readings, and a same-frame new train',async()=>{
 const {train,scene,station,nav,run,frame}=fixture();
 const {readOccupancy}=await import('../src/crowding.js');
 const fake=({style})=>({root:new T.Group(),ready:true,style:pedestrianStyles[style],
  animate(){},dispose(){this.root.removeFromParent();}});
 let spawned=0;
 const crowd=createPlatformPeople({scene,run,train,quality:'medium',makePassenger(o){spawned++;return fake(o);}});
 const group=crowd.root,newScene=new T.Scene();
 assert.equal(group.parent,scene);
 const eye=passengerLocation(frame,station.d,nav.sample(station.d).edge+1.06,2.81);
 const context={door:0,station,navigation:nav,consist:train,trainD:station.d,view:'platform',eye,reduced:true};
 const wall=Math.floor(Date.now()/1000),src={...run,vehicle:{...run.vehicle,id:'first',manual:false},live:true};
 src.observation={updated:wall,crowding:readOccupancy({occupancy_percentage:12},wall)};
 crowd.update({...context,time:0,trainState:src});
 assert.equal(crowd.statistics().crowding.source,'live');
 const baseline=new Map(crowd.passengers.map(p=>[p.actor,p.actor.root.position.clone()]));
 assert(baseline.size>=4);
 newScene.add(group);
 const next={...run,vehicle:{...run.vehicle,id:'second',manual:false},live:true};
 const nextConsist={...train};
 assert(crowd.rebind(next,nextConsist,{people:[]}));
 assert.equal(crowd.root,group);assert.equal(group.parent,newScene);
 next.observation={updated:wall+1,crowding:readOccupancy({occupancy_percentage:89},wall+1)};
 crowd.update({...context,consist:nextConsist,time:1,trainState:next});
 assert.equal(Math.round(crowd.statistics().crowding.fraction*100),89);
 assert.equal(spawned,baseline.size,'load changes do not respawn people');
 next.observation={updated:wall-45,crowding:null};
 crowd.update({...context,consist:nextConsist,time:2,trainState:next});
 assert.notEqual(crowd.statistics().crowding.source,'live');
 for(const p of crowd.passengers){
  assert(baseline.has(p.actor));
  assert(p.actor.root.position.distanceTo(baseline.get(p.actor))<1e-6);
 }
 assert.equal(crowd.rebind({...next,frame:()=>{}},nextConsist,null),false);
 crowd.dispose();
 assert.equal(group.parent,null);
});

test('an open station portal mouth stays clear of stationary queues and through walks',async()=>{
 const {nav}=fixture();
 const {passengerSpans}=await import('../src/platform-people.js');
 let probed=0;
 for(const p of nav.queueOpenings.filter(p=>p.mouth&&p.side===nav.preferredSide)){
  const m=p.mouth,d=(m.minD+m.maxD)*.5;
  for(const [lo,hi] of passengerSpans(nav,d,p.side))assert(hi<m.minX||lo>m.maxX);
  probed++;
 }
 assert(probed>0);
});

test('when doors shut after boarding but before reaching the cabin mark, the rider carries the remaining local walk into the moving car',()=>{
 const {train,scene,station,nav,run,frame}=fixture(),d=run.d,side=nav.preferredSide;
 const doors=berthDoors({train,trainD:d,run,station,nav,platformPosition:passengerLocation,anchor:station.d});
 const fitted=doors.map(g=>{
  const inside=vec(side*Math.max(.46,g.ix-.02),g.floor+.003,g.z+.112);
  const p=nav.clamp(g.d+.09,g.wx+side*1.22,{side,radius:.32});
  if(!p)return null;
  const path=handoffPath({gate:g,platform:p,inside,point:passengerLocation,frame,nav,safePath:passengerPathFree});
  return path&&path.sum[1]>.25?{gate:g,p,path}:null;
 }).find(Boolean);
 assert(fitted);
 const {gate,p,path}=fitted,group=new T.Group();scene.add(group);
 const actor={root:new T.Group(),ready:true,style:{id:'sam'},animate(){},dispose(){this.root.removeFromParent();}};
 actor.root.position.copy(passengerLocation(frame,p.d,p.x,p.y+.003));group.add(actor.root);
 const person={d:p.d,x:p.x,side,actor,phaseType:'waiting',locked:false};
 const state={key:station.id,station,nav,people:[person]},aboard=[];
 const cabin={people:aboard,pickExit(){return null;},
  berthSeats:(c,j)=>seatAnchors(c,j===0).seated,
  adopt(p,{car,z,x,angle,circulation}){
   const root=p.actor.root;
   car.group.attach(root);root.position.set(x,insideFloor(car.profile,z)+.003,z);root.rotation.y=angle;
   aboard.push({actor:p.actor,root,car,at:root.position.clone(),circulation:startRiderCirculation(circulation)});
   return true;
  }};
 const cast=createRiderExchange({scene,group,run,train,commuters:cabin,
  platformPosition:passengerLocation,safePath:passengerPathFree,available(){return null;},
  onAlighted(){},onBoarded(state,p){state.people.splice(state.people.indexOf(p),1);}});
 const step=(i,open)=>{
  const time=i/60;state.now=time;
  cast.update({state,consist:train,trainD:d,time,dt:1/60,door:+open,flowPlan:{board:1,alight:0},
   stateOfTrain:{speed:open?0:1.4,commandOpen:open},view:'platform',anchor:gate.d});
 };
 let i=0, progress;
 for(;i<370;i++){
  step(i,true);
  const u=cast.statistics().transfer.find(t=>t.door===gate.key&&t.kind==='enter');
  if(u&&u.progress*path.length<path.sum[1]-.08&&u.progress*path.length>.11){progress=u.progress;break;}
 }
 assert(progress>0);
 const before=actor.root.getWorldPosition(vec()), old=before.clone().applyMatrix4(gate.projection);
 const car=gate.car;
 // The moved railcar itself carries the 15 mm time-step translation. The
 // person still has not traversed the whole cabin part of the path.
 car.group.position.z+=.015;car.group.updateMatrixWorld(true);
 step(++i,false);
 assert.equal(aboard.length,1);
 assert(aboard[0].at.distanceTo(old)<.10,'adoption did not teleport the actor to the inner berth');
 assert(aboard[0].circulation.path.parts.length>1);
 assert.equal(aboard[0].actor,actor);
 assert.equal(actor.root.parent,car.group);
 const at=actor.root.position.clone();
 walkRiderBerth(aboard[0],1/60,{});
 assert(actor.root.position.distanceTo(at)<.021);
 cast.dispose();
});
