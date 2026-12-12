import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync as R} from 'node:fs';
import {createMetricFrame} from '../src/geometry.js';
import {Run,scenario} from '../src/service.js';
import {createTrain} from '../src/train.js';
import {createCommuters} from '../src/commuters.js';
import {candidateDoor,boardableStation} from '../src/boarding.js';
const d=n=>JSON.parse(R('data/'+n+'.json'));
const network=d('network'),terrain=d('city-terrain'),rail=d('transit-rail');
const results=[];
function park(g,car,train,run){
 const {frame}=run;
 const a=run.d+(train.total-car.length)*.5;
 const f=frame.point(a+car.profile.wheelbase),b=frame.point(a-car.profile.wheelbase);
 g.position.copy(f).lerp(b,.5);
 g.rotation.set(Math.atan2(f.y-b.y,Math.hypot(f.x-b.x,f.z-b.z)),Math.atan2(b.x-f.x,b.z-f.z),0,'YXZ');
 g.updateWorldMatrix(true,false);
}
for(const p of network.paths.filter(p=>p.stops.some(s=>boardableStation(p.route,s)))){
 const frame=createMetricFrame(p,terrain,rail),train=createTrain({route:p.route});
 train.total=train.cars.reduce((n,c)=>n+c.length,0);
 const car=train.cars[0],g=car.group,scene=new T.Scene();scene.add(g);
 for(const [index, stop] of p.stops.entries()){
  if(!boardableStation(p.route,stop))continue;
  const v=scenario(p,index), run=new Run(p,frame,v);
  park(g,car,train,run);
  const q=candidateDoor(train,run,run.stop),normal=createCommuters({train,run,quality:'medium'});
  assert.equal(normal.boarding,null); normal.dispose();
  const pack=createCommuters({train,run,quality:'medium',boarding:true});
  assert.ok(pack.boarding);
  const phases=[];
  for(let i=0;i<105;i++){
   run.advance(.045);pack.update({time:run.clock,door:run.door,station:run.stop});
   const {state,actor,transit}=pack.boarding;
   assert.ok(Number.isFinite(actor.root.position.lengthSq()));
   if(phases.at(-1)!==state)phases.push(state);
   if(state==='walking'){
    assert.equal(actor.root.parent,scene);assert.ok(run.door>=.995);
   }
  }
  const R={id:p.id,name:stop.name,side:stop.side,door:q?.z,phases};
  const tp=pack.boarding.transit.plan;
  if(tp){
   R.gap=tp.threshold.toFixed(3);R.deckHeight=tp.localDeck.y.toFixed(3);
   const x=pack.boarding.actor.root.position.clone().applyMatrix4(tp.inv);
   assert.ok(Math.abs(x.x)>tp.exitX+.80);
   const y=pack.boarding.actor.root.position.y;
   assert.ok(Math.abs(y-q.target.y)<.013);
   assert.equal(pack.boarding.state,'alighted'); results.push(R);
  }
  console.log(JSON.stringify(R));
  const refs=pack.boarding.actor;pack.dispose();assert.equal(refs.root.parent,null);
 }
 train.dispose();
}
assert.ok(results.length>=1,'at least one measured stop admits an alighting path');
console.log('Eligible:',results.map(r=>[r.id,r.name,r.side,r.gap]));

const native=network.paths.find(p=>p.id==='Orange-3-0'), frame=createMetricFrame(native,terrain,rail);
const stopIndex=native.stops.findIndex(s=>s.name==='Forest Hills');
const {createBoarding}=await import('../src/boarding.js');
const tr=createTrain({route:'Orange'});tr.total=tr.cars.reduce((n,c)=>n+c.length,0);
const scene=new T.Scene(), car=tr.cars[0];scene.add(car.group);
for(let cut=0;cut<2.18;cut+=.049){
  let postCloseMotion=0;
  for(const skipped of [false,true]){
    const run=new Run(native,frame,scenario(native,stopIndex));
    const closedAt=1.431+cut;
    const proxy=new T.Group();const act={root:proxy,poseWalk(){},poseIdle(){},dispose(){proxy.removeFromParent()}};
    const motion=createBoarding({train:tr,run,actor:act,enabled:true});
    function tick(time){
      run.advance(time-run.clock);park(car.group,car,tr,run);
      motion.update({time:run.clock,door:run.door,station:run.stop});
      const p=motion.transit.plan;
      if(!p)return;
      const x=Math.abs(proxy.getWorldPosition(new T.Vector3()).applyMatrix4(p.inv).x);
      const z=proxy.getWorldPosition(new T.Vector3()).applyMatrix4(p.inv).z;
      const aperture=run.door*(car.profile.doorW*.5-.024);
      if(x>p.shellX-.275&&x<p.shellX+.255){
        assert.ok(aperture>=Math.abs(z-p.z)+.241,`clearance at cut ${cut}, t ${run.clock.toFixed(3)}, x ${x.toFixed(3)}, door ${run.door}`);
        assert.ok(run.speed<=.03,'car never moves while a person straddles doorway');
      }
    }
    tick(0);
    for(let t=.015;t<closedAt;t+=.017)tick(t);
    tick(closedAt);run.takeControl();assert.ok(run.close());
    if(skipped){tick(closedAt+1.24);tick(closedAt+1.93);}
    else for(let t=closedAt+.01;t<closedAt+1.95;t+=.021)tick(t);
    assert.ok(['settled','alighted','waiting'].includes(motion.state),`cut at ${cut} should clear opening, got ${motion.state}`);
    motion.dispose();postCloseMotion++;
  }
  assert.equal(postCloseMotion,2);
}
tr.dispose();
console.log('PASS: 90 interrupted transfers at varied door positions, including frames skipped during closure');

const blue=network.paths.find(p=>p.id==='Blue-6-0');
const blueFrame=createMetricFrame(blue,terrain,rail);
const blueRun=new Run(blue,blueFrame,scenario(blue,blue.stops.findIndex(s=>s.name==='Orient Heights')));
const blueTrain=createTrain({route:'Blue'});
blueTrain.total=blueTrain.cars.reduce((n,c)=>n+c.length,0);
const blueCar=blueTrain.cars[0],gaitScene=new T.Scene(), walker=new T.Group();
gaitScene.add(blueCar.group);
let previous=null, samples=0,support=0,lastPos=null,maxJump=0;
const observer={
 root:walker,
 poseIdle(){},
 poseWalk({worldFeet,still}){
  const now=worldFeet.map(v=>v.clone());
  if(previous&&still<.015){
    samples++;
    if(now.some((v,i)=>v.distanceTo(previous[i])<.002))support++;
  }
  previous=now;
 },
 dispose(){walker.removeFromParent();}
};
const gait=createBoarding({train:blueTrain,run:blueRun,actor:observer,enabled:true});
for(let t=0;t<4.45;t+=.015){
 blueRun.advance(t-blueRun.clock);park(blueCar.group,blueCar,blueTrain,blueRun);
 gait.update({time:blueRun.clock,door:blueRun.door,station:blueRun.stop});
 const x=walker.getWorldPosition(new T.Vector3());
 if(lastPos)maxJump=Math.max(maxJump,lastPos.distanceTo(x));
 lastPos=x;
}
assert.equal(gait.state,'alighted');
assert.ok(samples>70&&support/samples>.97,'at least one planted foot in the main walking cycle');
assert.ok(maxJump<.018,'scene root does not jump or slide into the next state');
const end=walker.getWorldPosition(new T.Vector3());
const initialStop=blueRun.d;
blueRun.advance(9.75);
park(blueCar.group,blueCar,blueTrain,blueRun);
gait.update({time:blueRun.clock,door:blueRun.door,station:blueRun.stop});
assert.ok(blueRun.d>initialStop+2,'the test train physically departed');
assert.ok(end.distanceTo(walker.getWorldPosition(new T.Vector3()))<.0001,'rider remains on platform after departure');
console.log('PASS: planted support in',support+'/'+samples,'walking samples, max per-15 ms translation',maxJump.toFixed(4),'m, rider remains after departure');
gait.dispose();blueTrain.dispose();
