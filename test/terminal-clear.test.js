import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {Run} from '../src/service.js';
import {terminalClearPlan,advanceTerminalClear,terminalOffscreen,terminalModelConflict} from '../src/terminal-clear.js';

// The production bundle injects this asset table. Journey fixtures need no previews.
globalThis.PREVIEW_ASSETS={};
const {Journey}=await import('../src/journey.js');
delete globalThis.PREVIEW_ASSETS;

const base=Date.parse('2026-12-10T17:00:00Z')/1000;
const paths=new Map(network.paths.map(p=>[p.id,p]));
const HEATH='Green-E-886-0',ASHMONT='Mattapan-_-1';
function fixture(id=HEATH,{live=false,manual=false}={}){
  const p=paths.get(id),f=createMetricFrame(p,terrain,alignment),stop=p.stops.at(-1);
  const times=p.stops.flatMap((_,i)=>[i*90,i*90]);
  const r=new Run(p,f,{id:'terminal-old',pathId:id,route:p.route,d:stop.d,stopId:stop.id,stationId:stop.parentId,
    status:'STOPPED_AT',speed:0,manual,isScheduled:!live&&!manual,updated:base,
    schedule:{origin:base-times.at(-1),times},sampledAt:base},'ride');
  if(live){r.live=true;r.schedule=null;}
  const size=id.startsWith('Mattapan')?14.021:45.11;
  return {p,f,r,size,stop:r.stop};
}
function cameraAt(f,center,looking=true){
  const aim=f.point(center,0,1.8),camera=new PerspectiveCamera(57,1.65,.1,1200);
  camera.position.copy(aim).add(new Vector3(22,8,31));
  camera.lookAt(looking?aim:camera.position.clone().multiplyScalar(2).sub(aim));
  return camera;
}
function observe(camera,f,center){
  const aim=f.point(center,0,1.8);
  camera.position.copy(aim).add(new Vector3(22,8,31));
  camera.lookAt(aim);
}
function journeyFixture(id,eta=275){
  const setup=fixture(id),{r,f,stop,size}=setup,waitLog=[];
  const camera=cameraAt(f,stop.d),far=stop.d+140;
  const w={train:{total:size,cars:[]},camera,setIncoming(){},setReturning(){},departedDisposed:false,
    discarded:0,discardDeparted(){this.departedDisposed=true;this.discarded++},
    opposing:{active:new Map(),remove(id){this.active.delete(id)}}};
  const g={run:r,network,timetable:{groups:[],services:{}},paused:false,
    platformInputs:()=>({now:base,fleet:[]}),renderStatic(){},dirty:false};
  const j=Object.create(Journey.prototype);
  Object.assign(j,{w,g,a:{station:stop,outside:true,active:false},elapsed:0,scheduleNow:base,exitedAt:0,gone:false,
    wait:{mode:'schedule',update(input){waitLog.push(input);return {phase:'waiting',eta,visible:false}}},
    transfers:{active:false},platformPA:{next:()=>null},clear(){},service:{paths}});
  j.serviceStep(0,g.platformInputs());
  return {...setup,w,g,j,waitLog,far};
}

test('only complete archived arrival runs on the two charted turnback continuations can clear out',()=>{
  for(const id of [HEATH,'Green-E-885-0','Green-E-C1-0',ASHMONT]){
    const {r,stop,size,f}=fixture(id),s=terminalClearPlan(r,stop,size);
    assert.equal(f.path.turnback.departure,false,id);
    assert(s?.to>s.clearAt+27,id);
    assert(s.to+size/2+5.9<=f.trackDrawEnd,id);
  }
  const live=fixture(HEATH,{live:true}),manual=fixture(ASHMONT,{manual:true});
  assert.equal(terminalClearPlan(live.r,live.stop,live.size),null);
  assert.equal(terminalClearPlan(manual.r,manual.stop,manual.size),null);
  const {r,stop,size}=fixture(HEATH);
  r.frame={...r.frame,trackDrawEnd:stop.d+40};
  assert.equal(terminalClearPlan(r,stop,size),null);
  const elsewhere=fixture('Red-1-0');
  assert.equal(terminalClearPlan(elsewhere.r,elsewhere.stop,elsewhere.size),null);
});

test('finished Run shuts leaves before movement and sweeps the full charted curve without a jump or overrun',()=>{
  for(const id of [HEATH,ASHMONT]){
    const {r,f,stop,size}=fixture(id),s=terminalClearPlan(r,stop,size),camera=cameraAt(f,stop.d),mark=r.d;
    advanceTerminalClear(s,4,camera);
    assert.equal(r.d,mark,id+' no movement before end authority');
    r.advance(8);
    assert(r.ended&&r.commandOpen&&r.door===1,id+' base terminal dwell ends with open leaves');
    const reportClock=r.serviceTime;
    for(let i=0;i<30;i++){
      advanceTerminalClear(s,.05,camera);
      assert.equal(r.d,mark);
      assert.equal(r.speed,0);
      assert(!r.commandOpen);
    }
    let prev=mark,previousPoint=f.point(mark),peak=0,maxG=0;
    for(let i=0;i<3000&&s.phase!=='hold';i++){
      observe(camera,f,r.d);
      advanceTerminalClear(s,.05,camera);
      const current=f.point(r.d);
      assert(r.d>=prev-1e-6&&r.d-prev<=.43,id+' bounded progress');
      assert(current.distanceTo(previousPoint)<=.45,id+' continuous actual train pose');
      assert(r.d+size/2+5.9<=f.trackDrawEnd,id+' whole consist on mapped rail');
      if(r.speed>0)assert.equal(r.door,0);
      peak=Math.max(peak,r.speed);
      maxG=Math.max(maxG,r.speed**2*Math.abs(f.curve(r.d)));
      prev=r.d;previousPoint=current;
    }
    assert(s.phase==='hold'&&peak>3.10&&!s.retired,id);
    assert(maxG<.85,id+' speed is limited through the tight loop');
    assert.equal(r.d,s.to);
    assert.equal(r.speed,0);
    assert.equal(r.serviceTime,reportClock,'visual movement cannot alter the rail schedule clock');
    assert.equal(r.stop,stop);
    assert(r.ended);
    observe(camera,f,r.d);
    advanceTerminalClear(s,40,camera);
    assert(!s.retired,id+' do not delete a train someone is looking at');
  }
});

test('an ended visual run still waits for the terminal published arrival before closing or moving',()=>{
  const {r,f,stop,size}=fixture(ASHMONT),s=terminalClearPlan(r,stop,size);
  const camera=cameraAt(f,stop.d);
  r.advance(8);
  assert(r.ended&&r.door===1);
  advanceTerminalClear(s,10,camera,{seek:20,scheduleNow:base-.01});
  assert(r.commandOpen&&r.door===1&&r.d===stop.d);
  advanceTerminalClear(s,10,camera,{seek:20,scheduleNow:base+.25});
  assert.equal(s.phase,'closing');
  assert(r.door>.85&&r.door<.87);
  assert.equal(r.d,stop.d);
});

test('the whole consist must leave the frustum past the bend before it retires',()=>{
  const {r,f,stop,size}=fixture(),s=terminalClearPlan(r,stop,size);
  const away=cameraAt(f,stop.d,false),at=cameraAt(f,s.to);
  r.advance(8);
  advanceTerminalClear(s,.1,away,{seek:8,scheduleNow:base+8});
  assert(r.d<s.retireAt&&!s.retired,'being off-screen early is not a substitute for clearing the curve');
  advanceTerminalClear(s,.05,at,{seek:s.motion.duration+3,scheduleNow:base+s.motion.duration+12});
  assert.equal(s.phase,'hold');
  assert(!terminalOffscreen(s,at));
  const tail=f.point(r.d-size/2,0,1.8);
  const narrow=new PerspectiveCamera(8,1,.1,1000);
  narrow.position.copy(tail).add(new Vector3(0,2,13));
  narrow.lookAt(tail);
  assert(!terminalOffscreen(s,narrow),'a visible tail obstructs retirement even if center is offscreen');
  const gone=cameraAt(f,r.d,false);
  assert(terminalOffscreen(s,gone));
  advanceTerminalClear(s,.2,gone);
  assert(!s.retired);
  advanceTerminalClear(s,.2,at);
  assert.equal(s.unseen,0);
  advanceTerminalClear(s,.2,gone);
  advanceTerminalClear(s,.2,gone);
  assert(s.retired&&s.phase==='retired');
});

test('Journey keeps the terminal consist visible after 24 seconds and releases the passenger berth only when the rear clears',()=>{
  const {j,w,r,f,g,waitLog}=journeyFixture(HEATH);
  const s=j.terminalClear;
  assert(s);
  let seenClear=false;
  for(let i=0;i<1600;i++){
    observe(w.camera,f,r.d);
    j.advance(.055);
    const last=waitLog.at(-1);
    if(r.d<s.clearAt){assert(last.occupied);assert(!w.departedDisposed)}
    else if(j.gone){assert(!last.occupied);seenClear=true}
    assert(!w.departedDisposed,'no timed disappearance, even after the terminal service ended');
  }
  assert(seenClear);
  assert.equal(j.terminalClear.phase,'hold');
  assert(!j.environment().departedHidden);
  w.camera=cameraAt(f,r.d,false);
  j.advance(.42);
  assert.equal(j.terminalClear.phase,'retired');
  assert.equal(w.discarded,1);
  assert(j.environment().departedHidden);
  j.serviceStep(.3,g.platformInputs());
  assert(w.departedDisposed);
});

test('during an explicit timetable skip Journey advances the old clear-out instead of deleting it',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const old=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:()=>({})}});
  try{
    const {j,w,r,f}=journeyFixture(ASHMONT);
    const s=j.terminalClear;
    observe(w.camera,f,s.to);
    assert(j.allowSkip);
    j.skip();
    assert(Math.abs(j.scheduleNow-(base+251))<.001);
    assert(r.ended&&r.d===s.to&&s.phase==='hold'&&!s.retired);
    assert.equal(w.discarded,0);
    assert(!j.environment().departedHidden);
  }finally{
    if(old)Object.defineProperty(globalThis,'document',old);
    else delete globalThis.document;
  }
});

test('only conflicting ambient outbound stock is withheld locally while the old car remains visible',()=>{
  const {j,w,r,f,stop}=journeyFixture(ASHMONT),s=j.terminalClear;
  r.advance(8);
  advanceTerminalClear(s,.05,cameraAt(f,s.to),{seek:s.motion.duration+3,scheduleNow:base+s.motion.duration+12});
  const outbound=paths.get('Mattapan-_-0');
  const d=f.toNative(s.to)-stop.nativeD;
  const near={id:'clash',pathId:outbound.id,isScheduled:true,d:d+outbound.stops[0].d};
  const far={...near,id:'safe',d:near.d+90};
  const untrusted={...near,id:'live',isScheduled:false};
  assert(terminalModelConflict(s,near,outbound,j.scheduleNow));
  assert(!terminalModelConflict(s,far,outbound,j.scheduleNow));
  assert(!terminalModelConflict(s,untrusted,outbound,j.scheduleNow));
  j.lastTick=Math.floor(j.scheduleNow);
  j.scheduled=[near,far];
  w.opposing.active.set(near.id,{v:near});
  w.opposing.active.set(far.id,{v:far});
  assert.deepEqual(j.environment().fleet,[far]);
  assert(w.opposing.active.has(far.id)&&!w.opposing.active.has(near.id));
  assert.deepEqual(j.scheduled,[near,far],'do not mutate the archive call list');
});
