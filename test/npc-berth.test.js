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
import {berthDoors,createRiderExchange,planRiderBerth,startRiderCirculation,walkRiderBerth} from '../src/boarding.js';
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
