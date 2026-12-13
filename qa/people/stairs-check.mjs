import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync as read} from 'node:fs';
import {createMetricFrame,sectionAt} from '../../src/geometry.js';
import {createPlatformPeople,passengerLocation,passengerPathFree} from '../../src/platform-people.js';
import {platformNavigation} from '../../src/station-navigation.js';
import {berthDoors,handoffPath} from '../../src/boarding.js';
import {FLEET,sideDoors} from '../../src/trainSpec.js';
import {trainStair,stairSurfaceY} from '../../src/train-stairs.js';
import {stairOpenHalfWidth} from '../../src/npc-stairs.js';
import {scheduledPlatformCalls} from '../../src/transit.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const data=n=>JSON.parse(read('data/'+n+'.json'));
const network=data('network'),terrain=data('city-terrain'),rail=data('transit-rail');
const throughArrival=Date.parse('2027-01-25T10:46:48Z')/1000; // Published Monday 5:46 a.m. call
const throughService='Green-B-816-1';
function makeConsist(key,scene){
 const base=FLEET[key];
 const cars=Array.from({length:base.cars},(_,index)=>{
  const p=index%2&&key==='type7'?FLEET.type8:index%2&&key==='type8'?FLEET.type7:base;
  const g=new T.Group();scene.add(g);const S=p.articulated?[new T.Group(),new T.Group()]:[];
  if(S.length)g.add(...S);return {profile:p,group:g,sections:S,length:p.length,index};
 });
 return {cars,total:cars.reduce((s,c)=>s+c.length,0)};
}
function park(train,frame,d){
 let z=train.total*.5;
 for(const car of train.cars){
  const a=d+z-car.length*.5;z-=car.length;
  const g=car.group,w=car.profile.wheelbase;
  const f=frame.point(a+w),b=frame.point(a-w);
  g.rotation.set(Math.atan2(f.y-b.y,Math.hypot(f.x-b.x,f.z-b.z)),Math.atan2(b.x-f.x,b.z-f.z),0,'YXZ');
  if(car.sections.length){
   g.position.copy(frame.point(a));
   const angle=frame.yaw(a+car.length*.25)-frame.yaw(a-car.length*.25);
   car.sections[0].rotation.y=angle*.5;car.sections[1].rotation.y=-angle*.5;
  }else g.position.copy(f).lerp(b,.5);
  g.updateWorldMatrix(true,true);
 }
}
const geometry=[];
const specs=[
 ['type7','Green-C-','Coolidge Corner'],['type7','Green-B-','Kenmore'],
 ['type7','Green-D-','Riverside'],['type8','Green-E-','Medford/Tufts'],['type8','Green-B-','Government Center'],
 // The short-turn Green B starts/ends at Government Center; it cannot both
 // board and alight. The Medford branch variant genuinely calls through it.
 ['type8','Green-B-','Government Center',throughService],
 ['pcc','Mattapan-','Ashmont'],['pcc','Mattapan-','Milton'],['pcc','Mattapan-','Valley Road'],
 ['pcc','Mattapan-','Capen Street'],['pcc','Mattapan-','Mattapan'],
];
let frames=0,adjust=0,profiles={};
for(const [key,prefix,name,pathId] of specs){
 const candidates=network.paths.filter(p=>p.id.startsWith(prefix)&&(!pathId||p.id===pathId)&&p.stops.some(s=>s.name===name));
 for(const native of candidates.filter((p,i,a)=>i===a.findIndex(q=>p.direction===q.direction))){
  const scene=new T.Scene(),frame=createMetricFrame(native,terrain,rail),path=frame.path;
  const s=path.stops.find(q=>q.name===name),type=sectionAt(path,s.d).type;
  if(native.id===throughService){
   const at=native.stops.findIndex(stop=>stop.id===s.id);
   assert.ok(at>0&&at<native.stops.length-1,'the demand fixture is a through-stop');
   const calls=scheduledPlatformCalls(data('transit-schedule'),[{path:native,stop:native.stops[at],index:at}],
     throughArrival,{lookAhead:0,limit:2});
   assert.ok(calls.some(call=>call.arrival===throughArrival),'matching MBTA schedule call exists');
  }
  const nav=platformNavigation({route:path.route,stop:s,type,frame});
  const train=makeConsist(key,scene),run={side:s.side,d:s.d,path,frame,stop:s,speed:0,automatic:false,
   ...(native.id===throughService?{serviceTime:throughArrival}:{})};
  park(train,frame,s.d);
  function options(){return berthDoors({train,trainD:run.d,run,station:s,nav,platformPosition:passengerLocation});}
  const gates=options().filter(g=>g.stair&&g.profile.id===key);if(!gates.length)continue;
  profiles[key]=(profiles[key]??0)+gates.length;
  for(const g of gates)for(const offset of [-.7,0,.7]){
   const d=g.d+offset,v=nav.sample(d,g.side);
   const platform={d,x:v.edge+g.side*1.08};
   const path=handoffPath({gate:g,platform,inside:V(g.side*g.ix,g.floor+.003,g.z+.08),nav,frame,point:passengerLocation,safePath:passengerPathFree});
   if(!path)continue;
   geometry.push({key,name,native:native.id,p:path,run,nav,train,scene});
   assert.equal(path.stair.treads.length,key==='type7'?3:2);
   for(const direction of [-1,1]){
    const C=path.choreography(direction);
    let prior=null;
    // Deterministic support at both ends, turning in place and at each stair nose.
    for(let j=0;j<=155;j++){
     const d=j*path.length/155,pose=path.gait(d,direction);
     const fixed=pose.feet[pose.support],f=path.floorWorldAt(fixed);
     assert.notEqual(f,null,`support has no real substrate ${key}/${name}/${pose.level}`);
     assert.ok(Math.abs(f-fixed.y)<.021,`sole below/above tread or deck ${key}/${name}/${pose.level}: ${f}/${fixed.y}`);
     const toe=V(g.side,0,0).transformDirection(g.group.matrixWorld).multiplyScalar(direction);
     for(const sole of pose.feet){
      const y=path.floorWorldAt(sole,.003);
      assert.ok(y===null||y-sole.y<.022,`swing intersects physical surface ${key}/${name}/${pose.level}: ${y-sole.y}`);
      for(const offset of [-.049,.111]){
       const tip=sole.clone().addScaledVector(toe,offset);
       const t=path.floorWorldAt(tip,.002);
       assert.ok(t===null||t-tip.y<.037,`shoe intersects physical riser ${key}/${name}/${pose.level}/${direction}: ${(t-tip.y).toFixed(3)}`);
      }
     }
     if(prior&&prior.j===pose.j&&prior.support===pose.support){
      assert.ok(prior.feet[prior.support].distanceTo(fixed)<1e-7,`sliding planted ankle at ${key}/${name}`);adjust++;
     }
     prior=pose;frames++;
    }
   }
  }
 }
}
assert.ok(Object.values(profiles).length===3&&geometry.length>25);
console.log('Physical stair support',profiles,'paths',geometry.length,'gait samples',frames,'stationary planted checks',adjust);

// Run both rider operations, interrupt at distinct positions (including
// missed animation frames), and test with the PCC folding-leaf aperture.
const successful=[];
function crowdRun(f,cut=Infinity,skip=false){
 const {run,nav,train,scene}=f;
 const originals=train.cars.map(c=>c.profile);
 for(const c of train.cars){
  if(c.profile.id!==f.key)c.profile={...c.profile,doors:[]};
  else if(f.key==='type8')c.profile={...c.profile,doors:c.profile.doors.filter(z=>!!trainStair(c.profile,z,1))};
 }
 run.d=run.stop.d;run.speed=0;park(train,run.frame,run.d);
 const g=f.p.gate,eye=passengerLocation(run.frame,g.d-1.8,g.wx+g.side*2.15,nav.floorAt(g.d,g.wx,g.side)+1.60);
 const spawned=[];
 const makePassenger=()=>{const root=new T.Group();spawned.push(root);return {root,ready:true,animate(){},dispose(){root.removeFromParent();}}};
 const crowd=createPlatformPeople({scene,run,train:null,quality:'high',makePassenger});
 let safe=0,last=null;
 for(let time=0;time<=9.4;time+=.018){
  if(skip&&time>cut+.018&&time<cut+1.79)time=cut+1.79;
  const closes=time>=cut;
  const door=closes?Math.max(0,1-.56*(time-cut)):Math.min(1,time*.70);
  run.commandOpen=!closes;
  if(closes&&door<=0){run.speed=.75;run.d+=.0135;park(train,run.frame,run.d);}
  crowd.update({time,station:run.stop,navigation:nav,consist:train,trainD:run.d,trainState:run,
   door,view:'exterior',eye});
  const stillPlatform=crowd.passengers.filter(p=>!p.locked);
  for(const a of spawned.filter(o=>o.parent?.name==='Platform movement')){
   if(stillPlatform.some(p=>p.actor.root===a))continue;
   const w=a.getWorldPosition(V());
   for(const car of train.cars)for(const z of sideDoors(car.profile,run.side)){
    const DOOR=trainStair(car.profile,z,run.side);if(!DOOR)continue;
    const g=car.sections?.[Number(z>0)]??car.group,k=g.worldToLocal(w.clone());
    const x=k.x*run.side;
    // Conservative hull over the physical leaf plane and the folding arc.
    // Ignore the folds adjacent to the jamb, far outside the body envelope.
    if(Math.abs(k.z-z)>.77||x<DOOR.plane-(car.profile.heritage?.27:.18)||x>DOOR.plane+.17)continue;
    const open=stairOpenHalfWidth(car.profile,door),residual=open-Math.abs(k.z-z);
    assert.ok(!run.speed&&residual>.19,`door pinches body: ${f.key}/${f.name} at ${time.toFixed(3)} cut ${cut} residual ${residual.toFixed(3)} x ${x.toFixed(3)}`);
    safe++;
   }
  }
  last=crowd.statistics();
 }
 crowd.dispose();
 train.cars.forEach((c,i)=>{c.profile=originals[i];});
 assert.equal(last.crossing,0);
 return {...last,safe};
}
for(const f of geometry.filter((f,i,a)=>i===a.findIndex(v=>v.name===f.name&&v.key===f.key&&
 (v.native===throughService)===(f.native===throughService)))){
 const q=crowdRun(f);
 console.log('Real dwell',f.native,f.key,f.name,q.boarded,q.alighted,q.safe);
 if(f.native===throughService){
  assert.equal(q.crowding?.source,'history');
  assert.ok(q.flow?.board>0&&q.flow?.alight>0,'scheduled weekday through-stop has historically measured demand in both directions');
 }
 if(q.boarded&&q.alighted&&q.safe>10)successful.push(f);
}
assert.ok(successful.map(v=>v.key).includes('pcc')&&successful.map(v=>v.key).includes('type7')&&successful.map(v=>v.key).includes('type8'),'stairs must work in both directions during normal dwell for all staircase fleets');
assert.ok(successful.some(f=>f.native===throughService),'scheduled Green B through-service must physically complete both exchanges');
let closes=0;
for(const f of successful.filter((f,i,a)=>i===a.findIndex(v=>v.key===f.key))){
 for(let x=1.66;x<5.7;x+=.095)for(const jump of [false,true]){crowdRun(f,x,jump);closes++;}
}
console.log('PASS',closes,'stepped exchanges with early close, continuous and skipped-frame time');
