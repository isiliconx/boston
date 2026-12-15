import {landingChoices} from '../src/transfer-walk.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {approachOpening,arrivalOpening,canLand,enteringOpening,openingChoice,portalFor} from '../src/access-walk.js';
import {openingKey,openingAxis,openingPoint,doorwayLimit} from '../src/station-openings.js';
import {stationVisits} from '../src/station-visits.js';
import {transferOptions} from '../src/interchanges.js';
import {availableVisits} from '../src/visit-approach.js';
import {visitProfile,exploreMotion} from '../src/visit-profile.js';
import {harvardWalk,rampTour,rampPosition,rampGuide} from '../src/harvard-walk.js';
import {makeHallProfile} from '../src/interchange-hall-profile.js';
import {platformBasis,cropSightline,doorCamera,framePair,inSight,passageLook,WALK_PITCH} from '../src/continuous-view.js';

const tiny=(a,b,t=1e-6)=>assert(Math.abs(a-b)<t,`${a} not within ${t} of ${b}`);
const cache=new Map();
function station(id,name){
 const key=id+'/'+name;
 if(cache.has(key))return cache.get(key);
 const native=network.paths.find(p=>p.id===id),frame=createMetricFrame(native,terrain,alignment);
 const path=frame.path,stop=path.stops.find(s=>s.name===name),route=path.route;
 const nav=platformNavigation({route,stop,type:sectionAt(path,stop.d).type,frame});
 const src={route,stop,nav,path,frame};cache.set(key,src);return src;
}
function rampFixture(dir,guide){
 const origin=station('Red-1-'+dir,'Harvard');
 const {path,stop}=origin;
 const option=stationVisits(path,stop).find(o=>o.threshold.gateId==='harsq-071');
 const profile=harvardWalk(visitProfile(option),option);
 return {option,origin,hall:{profile,length:profile.length},step:0,auto:guide,rampTour:guide,
  x:profile.ramps.source.x,rampLane:profile.ramps.source,target:{},targetLimit:1.35,sourceLimit:1.35};
}
test('Harvard: either platform → common landing → other platform by continuous footsteps alone',()=>{
 for(const dir of [0,1]){
  const st=rampFixture(dir,false),{ramps:r}=st.hall.profile;
  tiny(r.lanes[0].y-r.lanes[1].y,28*.171);
  let prior=rampPosition(st),peak=0;
  const step=(pan)=>{
   const result=exploreMotion(st,{dt:1/60,pan,forward:1});
   const now=rampPosition(st);
   const dist=Math.hypot(now.s-prior.s,now.x-prior.x,now.y-prior.y);
   tiny(dist,result.displacement);
   if(Math.abs(now.s-prior.s)>1e-6)peak=Math.max(peak,Math.abs((now.y-prior.y)/(now.s-prior.s)));
   assert(dist<=1.61/60);
   prior=now;
   return result.outcome;
  };
  for(let n=0;n<120&&prior.s<r.source.a+1;n++)step(0);
  const sign=r.source.upper?-1:1;
  for(let n=0;n<220;n++)step(sign*Math.PI/2);
  assert.equal(st.rampLane,r.source,'the divider cannot be walked through');
  while(Math.abs(st.x-r.source.x)>.03)step(-sign*Math.PI/2);
  for(let n=0;n<2400&&prior.s<r.hall+2.51;n++)step(0);
  assert(prior.s>r.hall+2);
  for(let n=0;n<165&&Math.abs(st.x-r.opposite.x)>.03;n++)step(sign*Math.PI/2);
  assert.equal(st.rampLane,r.opposite);
  let at=null;
  for(let n=0;n<2400&&!at;n++)at=step(Math.PI);
  assert.equal(at,'arrive');tiny(prior.s,r.opposite.a);tiny(prior.y,r.opposite.y);
  assert(peak>.05&&peak<.083);
 }
});
test('Guided Harvard half turn rounds the end of the divider and releases to the player without moving their feet',()=>{
 for(const dir of [0,1]){
  const state=rampFixture(dir,true),r=state.hall.profile.ramps;
  state.approach={length:0};state.stage='passage';
  let at=null,last=rampPosition(state),pan=0,turnSteps=0,remaining=Infinity;
  for(let i=0;i<3600&&!at;i++){
   const dt=1/36,method=state.rampTour?rampTour:exploreMotion;
   const t=method(state,{dt,pan,forward:0,right:0});
   at=t.outcome;
   const pose=rampPosition(state);
   const guide=rampGuide(state,0);
   assert(guide.guided);assert.equal(guide.toward,r.opposite.upper?'Alewife':'Ashmont / Braintree');
   assert(guide.length-guide.distance<=remaining+.00001);
   remaining=guide.length-guide.distance;
   assert(Math.hypot(pose.x-last.x,pose.s-last.s,pose.y-last.y)<.049);
   if(t.pan!=null){
    assert(Math.abs(t.pan-pan)<.022);turnSteps++;pan=t.pan;
    assert(pose.s>=r.hall+1.66);
    if(turnSteps===39){
     const takeover={...state};
     const m=rampTour(takeover,{dt,forward:1,right:0,pan});
     assert(!takeover.auto&&!takeover.rampTour&&m.displacement<.045);
    }
   }
   last=pose;
  }
  tiny(remaining,0);assert.equal(at,'arrive');assert.equal(state.rampLane,r.opposite);assert(turnSteps>120);tiny(last.y,r.opposite.y);
 }
});

test('Waiting beside an opening, grazing the frame and walking back out never trigger a transfer',()=>{
 const {nav}=station('Red-3-0','Park Street');
 for(const q of nav.portals){
  const {yaw}=openingAxis(q),before=openingPoint(q,-.019,q.lane);
  const person={nav,outside:true,...openingPoint(q,.006,q.lane)};
  const check=(forward,right=0,pan=yaw)=>enteringOpening(person,before,{forward,right},pan);
  assert.equal(check(0),null);
  assert.equal(check(-1),null);
  assert.equal(check(0,1),null);
  assert.equal(check(1)?.q,q);
  Object.assign(person,openingPoint(q,0,doorwayLimit(q)+.05));assert.equal(check(1),null);
 }
});

test('A turn on the landing leaves the horizon level at either doorway and does not reverse eye tilt',()=>{
 const q=(pitch,yaw,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
 for(const pan of [-Math.PI,-1.32,0,.44,Math.PI/2,Math.PI])for(const bearing of [0,-2.233,.414]){
  const head=passageLook(q(WALK_PITCH,bearing),pan,-.072,.001,new T.Quaternion());
  tiny(head.angleTo(q(WALK_PITCH-.072,bearing+pan,.001)),0);
  const slope=passageLook(q(WALK_PITCH+.29,bearing),pan,.035,0,new T.Quaternion());
  tiny(slope.angleTo(q(WALK_PITCH+.29*Math.cos(pan)+.035,bearing+pan)),0);
 }
});

test('Off-axis door projection is continuous for either eye, both directions and every fixture orientation',()=>{
 const seen=new Set();
 for(const [id,name]of [['Red-1-0','Harvard'],['Red-3-1','Park Street'],['Orange-3-0','State'],['Blue-6-0','Aquarium']]){
  const src=station(id,name),{nav,path,stop,frame}=src;
  for(const q of nav.portals){
   const options=[...stationVisits(path,stop),...transferOptions(network,path,stop,{sourceSide:q.side,islandReady:true})];
   const option=openingChoice(q,options);
   assert(option);seen.add(q.face);
   const hall=option.kind==='visit'?{profile:harvardWalk(visitProfile(option),option)}:{path:makeHallProfile(src,option)};
   const pair=framePair(frame,hall,q);
   const eye=new T.PerspectiveCamera(71,1.6,.042,9400),next=eye.clone();
   for(const roll of [-.23,.411]){
    const rel=new T.Matrix4().makeRotationFromEuler(new T.Euler(.082,roll,-.024,'YXZ')).setPosition(.29,1.61,1.108);
    const source=pair.rail.clone().multiply(rel);
    eye.position.setFromMatrixPosition(source);eye.quaternion.setFromRotationMatrix(source);eye.updateMatrixWorld(true);
    doorCamera(eye,next,pair.into,pair.inside,true);
    const point=new T.Vector3(.42,1.56,-3.75);
    const a=point.clone().applyMatrix4(pair.rail).project(eye);
    const b=point.clone().applyMatrix4(pair.inside).project(next);
    tiny(a.x,b.x);tiny(a.y,b.y);assert(Math.abs(b.z)<=1);
    const behind=new T.Vector3(.18,1.57,.35).applyMatrix4(pair.inside).project(next);
    assert(behind.z< -1,'clip near-side backfaces');
    const back=next.position.clone().applyMatrix4(pair.out);
    assert(back.distanceTo(eye.position)<1e-8);
   }
  }
 }
 assert.deepEqual([...seen].sort(),[-1,0,1]);
});
test('Every available gate and distinct remote boarding deck has a sign and a clear physical doorway at service scale',t=>{
 const seen=new Set();let controls=0,halls=0,transfers=0,banks=0;
 const get=(path,stop)=>station(path.id,stop.name);
 for(const path of network.paths){
  if(!path.primary&&!path.id.startsWith('Green-E-886'))continue;
  for(const entry of path.stops){
   const src=get(path,entry),{nav,stop}=src;
   if(stop.parentId==='place-knncl'){
     // Four gates are now native world-space banks. Separate physical
     // bidirectional route tests exercise them, not detached room fixtures.
     assert.equal(nav.portals.length,0);
     assert.equal(nav.queueOpenings.length,2);
     continue;
   }
   for(const side of nav.sides){
    const id=stop.id+'/'+side;if(seen.has(id))continue;
    const person={outside:true,station:stop,nav,side,d:stop.d};
    const opts=[...transferOptions(network,path,entry,{islandReady:true,sourceSide:side}),...availableVisits(path,entry,person)].filter(openingKey);
    if(!opts.length)continue;
    seen.add(id);
    const sample=nav.sample(stop.d,side);
    Object.assign(person,nav.clamp(stop.d,sample.edge+side*1.02,{side,radius:.21}));
    const deck=nav.portals.filter(q=>q.side===side);
    const keys=new Set(opts.map(openingKey));
    assert.deepEqual(new Set(deck.map(q=>q.key)),keys,id);
    for(const q of deck){
     const o=openingChoice(q,opts);
     assert.equal(portalFor(nav,side,o),q);
     assert(canLand(nav,q),id+' '+q.key);
     for(const s of [0,-.11,-.24])for(const x of [0,-.166,.166]){
      const v=openingPoint(q,s,x);assert(nav.canStand(v.d,v.x,{side,radius:.205}),id+' doorway clearance '+q.key);
     }
     if(q.main||q.special||!controls||controls%7===0){
      assert(approachOpening(person,q),id+' walk from nearest inboard stand');
     }
     if(q.key===q.leadKey)banks++;
     const here={...openingPoint(q,.006,q.lane),outside:true,nav};
     const through=enteringOpening(here,openingPoint(q,-.044,q.lane),{forward:1,right:0},openingAxis(q).yaw);
     assert(through?.q===q,id+' independent entry via '+q.key);
     if(o.kind==='visit'){
      const p=harvardWalk(visitProfile(o,{start:q}),o);
      const pair=framePair(src.frame,{profile:p},q);
      tiny(pair.cut,q.run.length);tiny(pair.height,q.run.rise);
      halls++;
     }
     else{
      const other=get(o.path,o.stop);
      const sideOrder=other.nav.sides.slice().sort((a,b)=>other.stop.name==='Park Street'&&other.path.route==='Red'?a-b:b-a);
      const target={...other,landing:sideOrder.flatMap(d=>landingChoices(other.nav,d))[0]};
      const end=arrivalOpening(target,src,q,o);
      assert(end,id+' receiver '+q.key);
      const path=makeHallProfile(src,o,{start:q,end});
      for(const [exit,frame,arrival]of [[q,src.frame,false],[end,other.frame,true]]){
       const pair=framePair(frame,{path},exit,arrival);
       tiny(pair.cut,exit.run?.length??0);tiny(pair.height,exit.run?.rise??0);
       for(let i=0;i<=12;i++){
        const run=exit.run,s=(run?.length??0)*i/12,at=arrival?path.limit-s:s;
        const point=new T.Vector3(path.axes(at).x,path.floor(at),-at);
        const z=run&&s>run.lead?(s-run.lead)/(run.length-run.lead)*run.rise:0;
        const fitted=new T.Vector3(0,z,-s).applyMatrix4(platformBasis(frame,exit)).applyMatrix4(pair.into);
        tiny(point.distanceTo(fitted),0,.00001);
       }
      }
      assert(path.limit>path.cutStart+path.cutEnd+1,'two occupied approaches must not overlap');
      transfers++;
     }
     controls++;
    }
   }
  }
 }
 t.diagnostic([controls,halls,transfers,seen.size,banks].join(' / '));
 // 36 heavy-rail and 8 Medford service keys are now island crossings (22
 // physical pairs), audited in test/level-decks.test.js. They do not
 // need signing as invented passageways.
 assert.equal(halls,344);assert.equal(transfers+36+8,257);
 // The two East Somerville decks have only a crossing on the same island.
 assert.equal(seen.size,177);
 assert.equal(controls-banks,151,'these duplicate placements are now shared stairs or paths');
 assert.equal(controls+36+8+4,605,'keep the previous station choices: four Kendall controls are actual native gates');
});

test('A doorway stays in view during the final stride including bob, then leaves the draw list behind the eye',()=>{
 const q={width:1.55,height:2.42};
 const eye=new T.PerspectiveCamera(65.178,16/9,.042,9400);
 const origin=new T.Matrix4(),rect=new T.Vector4();
 for(const into of [true,false])for(const tilt of [0,-.10,.149,-.5,.85]){
  const yaw=into?0:Math.PI;
  eye.rotation.set(tilt,yaw,0,'YXZ');
  for(const gap of [.34,.135,.050,.004,.0001,0,-.0012,-.013]){
   eye.position.set(.03,1.61,(into?1:-1)*gap);eye.updateMatrixWorld(true);
   assert(inSight(eye,origin,q,into,rect));
   assert(rect.x>=0&&rect.y>=0&&rect.z<=1&&rect.w<=1&&rect.z>rect.x&&rect.w>rect.y);
  }
  eye.rotation.set(0,yaw+Math.PI,0,'YXZ');
  eye.position.set(.03,1.61,(into?1:-1)*.165);eye.updateMatrixWorld(true);
  assert(!inSight(eye,origin,q,into));
 }
});

test('a clipped doorway culls offscreen geometry without moving the same pixel or changing depth',()=>{
 const eye=new T.PerspectiveCamera(73,1.8,.04,3600);
 const next=new T.PerspectiveCamera(),m=new T.Matrix4(),inside=new T.Matrix4();
 eye.position.set(1.3,1.63,6.5);eye.rotation.set(-.18,.26,-.07,'YXZ');
 doorCamera(eye,next,m,inside,true);
 const W=1198,H=686;
 for(const rect of [new T.Vector4(0,0,W,H),new T.Vector4(451,270,155,160),new T.Vector4(1170,112,28,37),new T.Vector4(0,0,12,13)]){
  const c=next.clone();cropSightline(c,W,H,rect);
  for(const p of [new T.Vector3(0,1.5,-1),new T.Vector3(-2,2,-17),new T.Vector3(.1,0,-.27)]){
   const a=p.clone().project(next),b=p.clone().project(c);
   tiny((a.x+1)*W/2,(b.x+1)*rect.z/2+rect.x);
   tiny((a.y+1)*H/2,(b.y+1)*rect.w/2+rect.y);
   tiny(a.z,b.z);tiny(b.unproject(c).distanceTo(p),0);
  }
 }
});
