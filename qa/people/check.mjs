import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync as read} from 'node:fs';
import {createMetricFrame,sectionAt} from '../../src/geometry.js';
import {createPlatformPeople,passengerLocation,planPlatformWalk,passengerSpans,passengerPathFree} from '../../src/platform-people.js';
import {platformNavigation} from '../../src/station-navigation.js';
import {berthDoors} from '../../src/boarding.js';
import {FLEET,sideDoors} from '../../src/trainSpec.js';
const data=n=>JSON.parse(read('data/'+n+'.json'));
const network=data('network'),terrain=data('city-terrain'),rail=data('transit-rail');
const fleetFor=(r,index=0)=> r==='Red'?(index%2?'red18':'red'):r==='Orange'?'orange':r==='Blue'?'blue':r==='Mattapan'?'pcc':(index%2?'type8':'type9');
function fakeTrain(key,scene){
 const p=FLEET[key];
 const cars=Array.from({length:p.cars},(_,index)=>{
  const g=new T.Group();scene.add(g);const S=p.articulated?[new T.Group(),new T.Group()]:[];
  if(S.length)g.add(...S);return {profile:p,group:g,sections:S,length:p.length+.36,index};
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
function fakeActor(){const root=new T.Group();return {root,ready:true,animate(){},dispose(){root.removeFromParent();}};}
const reports={}, QA=[], q={walks:0,sweeps:0};
for(const native of network.paths){
 const frame=createMetricFrame(native,terrain,rail),p=frame.path,routes=reports[p.route]??={stops:0,doors:0,aligned:0,withWalk:0};
 for(const [i,s] of p.stops.entries()){
  const nav=platformNavigation({route:p.route,stop:s,type:sectionAt(p,s.d).type,frame});
  assert.ok(nav);
  const side=nav.preferredSide;
  let ok=false;
  for(const at of [s.d-4,s.d+4,s.d+7]){
   const spans=passengerSpans(nav,at,side);
   if(!spans.length)continue;
   const [a,b]=spans.at(-1),from={d:at,x:(a+b)*.5,side};
   for(const dir of [-1,1]){
    const path=planPlatformWalk(nav,from,dir,8.4);
    for(const [j,foot]of path.entries())assert.ok(passengerPathFree(nav,side,j?path[j-1]:from,foot),'walker path crosses a station object');
    q.sweeps+=path.length;q.walks++;
    if(path.length>4)ok=true;
   }
  }
  if(ok)routes.withWalk++;
  const scene=new T.Scene(), train=fakeTrain(fleetFor(p.route,i),scene), run={frame,path:p,d:s.d,stop:s,side,speed:0,dwell:8};
  park(train,frame,s.d);
  const gates=berthDoors({train,trainD:s.d,run,station:s,nav,platformPosition:passengerLocation});
  routes.stops++;routes.doors+=gates.length;if(gates.length)routes.aligned++;
  if(['Forest Hills','Kendall/MIT','Orient Heights','Wonderland','North Station','Riverside','Charles/MGH','Government Center','Medford/Tufts'].includes(s.name)&&gates.length)
   QA.push({name:s.name,p:p.id,fleet:train.cars[0].profile.id,stop:s,frame});
 }
}
console.log('GEOMETRY',reports,q);
assert.ok(Object.values(reports).every(r=>r.withWalk>=r.stops*.9),'at least 90% of each route supports uninterrupted platform lanes');
function play(f,cut=Infinity,jump=false){
 const {frame,stop:s}=f,p=frame.path,scene=new T.Scene(), train=fakeTrain(f.fleet,scene);
 const nav=platformNavigation({route:p.route,stop:s,type:sectionAt(p,s.d).type,frame});
 const run={frame,path:p,d:s.d,stop:s,side:s.side,speed:0,automatic:false,dwell:8};
 park(train,frame,s.d);
 const stats={alightedAfterDeparture:0,moving:0,boarded:0,alighted:0,transits:0,minClearance:Infinity};
 const lead=s.d+(train.total-train.cars[0].length)*.5;
 const st=nav.sample(lead,s.side), scope=st?.inBounds?lead-6:s.d;
 const eye=passengerLocation(frame,scope,st.edge+nav.preferredSide*1.66,st.floor+1.64);
 const exchange=createPlatformPeople({scene,run,train:null,quality:'high',makePassenger:fakeActor});
 let prev=null;
 for(let time=0;time<=12;time+=.031){
  if(jump&&time>cut+.018&&time<cut+1.65)time=cut+1.65;
  const t=(time<cut?time/.98:1-(time-cut)*.56);
  const door=Math.max(0,Math.min(1,t));
  run.commandOpen=time<cut&&time<8.1;
  if(time>8.1&&cut===Infinity)run.commandOpen=true;
  if(!run.commandOpen&&door<.05){run.d+=.031*1.35;run.speed=1.35;park(train,frame,run.d);}
  exchange.update({time,station:s,navigation:nav,consist:train,trainD:run.d,trainState:run,door,view:'platform',eye});
  const js=exchange.statistics(), ready=exchange.passengers;
  const unlocked=ready.filter(a=>!a.locked);
  for(const a of unlocked)assert.ok(nav.canStand(a.d,a.x,{side:a.side,radius:.28}));
  for(const a of unlocked){
   const r=nav.sample(a.d,a.side,a.x);
   const expected=passengerLocation(frame,a.d,a.x,r.floor+.003);
   assert.ok(expected.distanceTo(a.actor.root.position)<.010);
  }
  // Physical car opening plus body envelope. Check moving actors at the
  // actual 3D sill, not just open/closed state labels.
  for(const person of scene.getObjectByName('Platform movement').children){
   if(unlocked.some(a=>a.actor.root===person))continue;
   const wp=person.getWorldPosition(new T.Vector3());
   for(const car of train.cars)for(const z of sideDoors(car.profile,nav.preferredSide)){
    const g=car.sections[Number(z>0)]??car.group;
    const rel=g.worldToLocal(wp.clone()), x=rel.x*nav.preferredSide;
    const width=car.profile.width*.5;
    if(Math.abs(rel.z-z)<.67&&x>width-.24&&x<width+.24){
     assert.ok(run.speed<.15,'walker remains at a departed door');
     const clear=door*(car.profile.doorW*.5-.024)-Math.abs(rel.z-z);
     stats.minClearance=Math.min(stats.minClearance,clear);
     assert.ok(clear>.23,`walker intersects closing leaf at ${f.name} cut ${cut} ${time} clearance ${clear}`);
    }
   }
  }
  if(run.d>s.d+1.56&&unlocked.some(a=>a.phaseType==='alighted'))stats.alightedAfterDeparture++;
  if(js.crossing)stats.transits++;
  stats.alighted=js.alighted;stats.boarded=js.boarded;stats.moving=Math.max(stats.moving,js.moving);
  if(prev&&prev.t+1e-8<time){
   for(const a of unlocked){
    const old=prev.m.get(a.actor.root);
    if(old)assert.ok(old.distanceTo(a.actor.root.position)<=Math.min(.16,time-prev.t)*1.55+.10);
   }
  }
  prev={t:time,m:new Map(unlocked.map(a=>[a.actor.root,a.actor.root.position.clone()]))};
 }
 exchange.dispose();return stats;
}
const chosen=QA.filter((v,i,a)=>i===a.findIndex(x=>x.name===v.name&&x.fleet===v.fleet));
let valid=[];
for(const f of chosen){
 const S=play(f);
 console.log('EXCHANGE',f.p,f.name,f.fleet,S);
 if(S.boarded&&S.alighted){valid.push(f);}
}
assert.ok(valid.length>=3,'both embarking and alighting visible during natural dwell at multiple stations');
const leftBehind=play(valid[0],5.7);
assert.ok(leftBehind.alightedAfterDeparture>25,'the alighted actor remains on the station after the train moves away');
let tests=0;
for(const f of valid.slice(0,4))for(let t=1.88;t<=4.18;t+=.11)for(const jump of [false,true]){
 play(f,t,jump);tests++;
}
console.log('PASS',tests,'early closures, both continuous + missed animation frames; swept walkway/fixture tests:',q.sweeps);
