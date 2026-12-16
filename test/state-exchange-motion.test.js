import test from 'node:test';
import assert from 'node:assert/strict';
import {statePathways} from '../src/state-pathways.js';
import {STATE_EXCHANGE as X, exchangeWay as W, exchangeGround, makeExchangeMotion} from '../src/state-exchange-motion.js';

const dt=1/30, speed=1.2, radius=.22;
const pos=(x,z,zone)=>({x,z,zone});
function walkFixture({running=true,start=pos(...W.start,'street')}={}){
 const model=makeExchangeMotion({running});
 let p=start,state=model.initial(),y=exchangeGround(p,state.lift);
 const frames=[];
 function tick(x=0,z=0){
  const q=model.step(p,{x,z},dt,state);
  const delta=Math.hypot(q.p.x-p.x,q.p.z-p.z,q.y-y);
  assert(delta<.059,'30 Hz frame advanced '+delta+' m from '+JSON.stringify(p));
  frames.push({...q,delta});
  ({p,y}=q);state={lift:q.lift,fare:q.fare};
  return q;
 }
 function hold(n,x=0,z=0){for(let i=0;i<n;i++)tick(x,z);}
 function walk(to){
  for(let i=0;i<600;i++){
   const dx=to[0]-p.x,dz=to[1]-p.z,d=Math.hypot(dx,dz);
   if(d<1e-7)return p;
   const rate=Math.min(speed/d,1/dt);
   tick(dx*rate,dz*rate);
  }
  assert.fail('Could not walk to '+to+'; stopped at '+JSON.stringify(p));
 }
 function wait(check,secs=9){
  for(let i=0;i<secs/dt;i++){if(check(state))return;tick();}
  assert(check(state),JSON.stringify(state.lift));
 }
 return {model,tick,hold,walk,wait,tap:()=>{state=model.tap(p,state);},
  now:()=>({p,y,...state}),label:()=>model.liftLabel(p,state.lift),frames};
}

test('53 State evidence distinguishes the 19 stairs, Exchange elevator 975 and the Wonderland fare path',()=>{
 const g=statePathways();
 const byId=id=>[...g.adjacency.values()].flat().find(e=>e.id===id);
 const f={u:'node-state-exchange-fareunpaid',p:'node-state-exchange-farepaid'};
 const s='node-state-exchangestairs-ebplatform', l='node-975-ebplatform';
 const row=id=>{const e=byId(id);return [e.from,e.to,e.mode,e.risers,e.facility,e.metres]};
 assert.deepEqual(X.anchor,[-71.056499,42.358413]);
 assert.equal(X.steps.count,19);
 assert.deepEqual(row(X.steps.down),[X.door,s,2,-19,null,null]);
 assert.deepEqual(row(X.steps.up),[s,X.door,2,19,null,null]);
 assert.equal(X.lifts.id,'975');
 assert.deepEqual(row(X.lifts.down),[X.door,l,5,null,'975',null]);
 assert.deepEqual(row(X.lifts.up),[l,X.door,5,null,'975',null]);
 assert.deepEqual(row('state-217'),[s,f.u,1,null,null,X.fare.stairWalk]);
 assert.deepEqual(row('state-219'),[l,f.u,1,null,null,X.fare.liftWalk]);
 assert.deepEqual(row(X.fare.entry),[f.u,f.p,6,null,null,null]);
 assert.deepEqual(row(X.fare.exit),[f.p,f.u,7,null,null,null]);
 assert.deepEqual(row('state-229'),[f.p,'70042',1,null,null,34.7472]);
 assert.equal(X.serves,'70042');
 assert(!X.fare.tracksJoined&&!X.surveyedInterior&&!X.knownLiftDoorOrientation&&!X.actualUptime);
});

test('the stairs can be walked down to the fare hall and up to the original street without re-positioning',()=>{
 const r=walkFixture();
 for(const to of [W.stair,W.stairToe,W.stairTurn,W.reader])r.walk(to);
 assert.equal(r.now().p.zone,'hall');
 assert.equal(r.now().y,X.lower);
 for(const to of [W.stairTurn,W.stairToe,W.stair,W.start])r.walk(to);
 assert.equal(r.now().p.zone,'street');
 const zones=r.frames.map(x=>x.p.zone).filter((z,i,a)=>i===0||z!==a[i-1]);
 assert.deepEqual(zones,['street','stairs','hall','stairs','street']);
 assert(r.frames.filter(f=>f.p.zone==='stairs').length>220);
 assert.equal(r.frames.filter(f=>f.carried).length,0);
});

test('the cab carries the same rider down and up, keeping horizontal position and doors shut while in flight',()=>{
 const r=walkFixture();
 r.walk(W.liftStreet);
 function board(hall){
  assert.equal(r.label(),'E · Call elevator 975');r.tap();
  r.wait(s=>s.lift.open===1);
  r.walk(W.cab);
  assert.equal(r.now().p.zone,'cab');
  assert.equal(r.now().y,hall?X.lower:0);
 }
 function ride(hall){
  assert.equal(r.label(),hall?'E · Concourse':'E · Street');r.tap();
  const start=r.frames.length;
  r.wait(s=>s.lift.open===1&&s.lift.at===(hall?'hall':'street'));
  const all=r.frames.slice(start),steps=all.filter(f=>f.carried);
  assert(steps.length>140,'expected physical movement over many frames');
  assert(all.every(f=>f.p.zone==='cab'&&f.p.x===W.cab[0]&&f.p.z===W.cab[1]));
  assert(steps.every(f=>f.lift.open===0&&f.delta<.034));
  assert(steps.every((s,i)=>i===0||(hall?s.y<=steps[i-1].y:s.y>=steps[i-1].y)));
  assert.equal(r.now().y,hall?X.lower:0);
 }
 board(false);ride(true);
 for(const to of [W.liftToe,W.liftTurn,W.reader])r.walk(to);
 assert.equal(r.now().p.zone,'hall');
 for(const to of [W.liftTurn,W.liftToe])r.walk(to);
 board(true);ride(false);r.walk(W.liftStreet);
 assert.equal(r.now().p.zone,'street');
});

test('closed or wrong-level lift doors never permit a shaft crossing',()=>{
 const L=X.lifts;
 const r=walkFixture({start:pos(...W.liftStreet,'street')});
 r.hold(55,0,speed);
 assert.equal(r.now().p.zone,'street');assert(r.now().p.z<=L.upper-radius);
 r.tap();r.wait(s=>s.lift.open===1);r.walk(W.cab);r.tap();
 r.wait(s=>s.lift.phase==='moving');
 r.hold(16,0,-speed);
 assert.equal(r.now().p.zone,'cab');assert(r.now().p.z>=L.upper+radius);
 r.hold(16,0,speed);
 assert.equal(r.now().p.zone,'cab');assert(r.now().p.z<=L.lower-radius);
 r.wait(s=>s.lift.open===1&&s.lift.at==='hall');
 r.hold(45,0,-speed);
 assert.equal(r.now().p.zone,'cab');assert(r.now().p.z>=L.upper+radius);
 r.walk(W.liftToe);assert.equal(r.now().p.zone,'hall');
});

test('doorway overlap holds the elevator open and reverses a closing door before contact',()=>{
 const L=X.lifts;
 const r=walkFixture({start:pos(...W.liftStreet,'street')});
 r.tap();r.wait(s=>s.lift.open===1);
 r.walk([L.x,L.upper-.10]);r.hold(185);
 assert.equal(r.now().lift.open,1);assert.equal(r.now().lift.phase,'wait');
 r.walk(W.liftStreet);r.wait(s=>s.lift.phase==='closing');
 r.walk([L.x,L.upper-.19]);
 assert.equal(r.now().lift.phase,'opening');
 assert.equal(r.now().p.zone,'street');
 r.wait(s=>s.lift.open===1);
 assert.equal(r.now().lift.at,'street');
});

test('an out-of-service elevator stays closed while the independent stair remains available',()=>{
 const r=walkFixture({running:false});
 r.walk(W.liftStreet);assert.equal(r.label(),'Elevator 975 · out of service');
 r.tap();r.hold(85,0,speed);
 assert.equal(r.now().p.zone,'street');assert.equal(r.now().lift.open,0);
 for(const to of [W.liftStreet,[W.liftStreet[0],W.stair[1]],W.stair,W.stairToe,W.stairTurn,W.reader])r.walk(to);
 assert.equal(r.now().p.zone,'hall');
 for(const to of [W.stairTurn,W.stairToe,W.stair])r.walk(to);
 assert.equal(r.now().p.zone,'street');
});

test('all three Exchange lanes require a tap to enter and allow paid-side sensor egress',()=>{
 const {fare,readers}=X;
 for(const [i,a] of readers.slice(0,-1).entries()){
  const x=(a+readers[i+1])/2;
  const r=walkFixture({start:pos(x,fare.z-1.35,'hall')});
  r.tap();assert.equal(r.now().fare.held,null,'out-of-range tap');
  r.hold(32,0,speed);
  assert.equal(r.now().fare.paid,false);
  assert(r.now().p.z<=fare.z-radius);
  r.tap();assert.equal(r.now().fare.held,i);
  r.walk([x,fare.z+1.1]);
  assert.equal(r.now().fare.paid,true);
  assert.equal(r.now().fare.receipt,fare.entry);
  r.walk([x,fare.z-1.1]);
  assert.equal(r.now().fare.paid,false);
  assert.equal(r.now().fare.receipt,fare.exit);
 }
 for(const x of [X.readers[0]-.35,...X.readers,X.readers.at(-1)+.35]){
  const r=walkFixture({start:pos(x,fare.z-.7,'hall')});
  r.tap();r.hold(50,0,speed);
  assert.equal(r.now().fare.held,null);
  assert.equal(r.now().fare.paid,false);assert(r.now().p.z<fare.z);
 }
});

test('a rider arriving by stairs can call the empty street-level cab from below and board after it levels',()=>{
 const r=walkFixture();
 for(const to of [W.stair,W.stairToe,W.stairTurn,W.liftTurn,W.liftToe])r.walk(to);
 assert.equal(r.now().p.zone,'hall');assert.equal(r.now().lift.at,'street');
 r.tap();assert.equal(r.now().lift.phase,'moving');
 const first=r.frames.length;
 r.hold(55,0,-speed);
 assert.equal(r.now().p.zone,'hall');
 assert(r.now().p.z>=X.lifts.lower+radius);
 r.wait(s=>s.lift.open===1&&s.lift.at==='hall');
 assert(r.frames.slice(first).every(f=>!f.carried&&f.y===X.lower));
 r.walk(W.cab);
 assert.equal(r.now().p.zone,'cab');assert.equal(r.now().y,X.lower);
});
