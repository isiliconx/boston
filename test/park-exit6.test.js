import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PARK_EXIT6 as P, PARK_PATHWAY_DATA as data,parkPath,parkNode} from '../src/park-exit6-layout.js';
import {parkBeltProfile as profile,parkBeltDistance as arc,parkBeltPosition as position,parkBeltSpeed as speed} from '../src/park-exit6-profile.js';
import {makeParkExit6Motion,parkExit6Walk as W,parkExit6Y as height} from '../src/park-exit6-motion.js';
const next=(a,b)=>Math.hypot(b.x-a.x,b.s-a.s,height(b)-height(a));
function fixture(options={}){
 const sim=makeParkExit6Motion(options),trace=[],at=()=>p;let p=sim.initial();
 const add=(v)=>{const q=sim.update(p,v,1/30);trace.push({...q,step:next(p,q)});p=q;};
 const move=([x,s],max=1900)=>{
  for(let i=0;i<max;i++){
   const X=x-p.x,S=s-p.s,d=Math.hypot(X,S);if(d<.061)return true;
   add({x:X*1.235/d,s:S*1.235/d});
  }return false;
 };
 return {at,add,trace,move,sim};
}
test('the dated Park exit graph distinguishes entrance, one-way faregate, escalator, and closed Temple Place',()=>{
 assert.equal(data.nodes,78);assert.equal(data.count,512);assert(data.version.endsWith('version D'));
 assert.equal(P.stop.id,'70075');assert.equal(P.door.id,'door-pktrm-exitashbrain');
 assert.deepEqual(P.itinerary.map(e=>e.id),['pktrm-000','pktrm-020','pktrm-021','pktrm-091']);
 assert.deepEqual(P.itinerary.map(e=>e.mode),[1,7,1,4]);
 assert(P.itinerary.every((e,i)=>!i||e.from.id===P.itinerary[i-1].to.id));
 assert.equal(P.stile.both,false);assert.equal(P.flight.both,false);assert.equal(P.flight.facility,'375');assert.equal(P.flight.time,42);
 assert.equal(parkPath('pktrm-090').facility,'373');assert(parkPath('pktrm-187').sign.toLowerCase().includes('not an entrance'));
 assert.notEqual(parkNode('door-pktrm-elevatoreb').id,P.door.id);
 assert(!parkNode('door-pktrm-temple'));assert(!P.trackJoined&&!P.layoutMeasured&&!P.liveStatus);
 const [x,s]=P.frame.modelGeo(P.door.lon,P.door.lat);
 assert(x===0&&s===P.length);assert(Math.abs(P.length-22.1238)<8e-5);
});
test('belt movement uses a shared reversible metric and stops precisely on both grounded landings',()=>{
 const L=P.length,H=P.rise,n=2001;
 assert.equal(profile(L,H,0),-H);assert.equal(profile(L,H,L),0);
 assert.equal(profile(L,H,1.28),-H);assert.equal(profile(L,H,L-1.28),0);
 assert(Math.abs(arc(L,H,L)/speed(L,H)-42)<1e-8);
 let last=-Infinity;
 for(let i=0;i<n;i++){
  const s=L*i/(n-1),d=arc(L,H,s),y=profile(L,H,s);
  assert(Number.isFinite(d+y));assert(y>=last-1e-9);assert(Math.abs(position(L,H,d)-s)<2e-8);last=y;
 }
});
test('normal walking crosses the gate, mounts the moving deck, passes the sill, and reaches grounded sidewalk',()=>{
 const r=fixture();
 for(const q of [W.corner,W.gate,W.beyond,W.toe,W.belt])assert(r.move(q),JSON.stringify(r.at()));
 assert.equal(r.at().zone,'belt');const old=r.at().y;
 for(let i=0;i<1360;i++)r.add({x:0,s:0});
 assert(r.at().y>old+11.9&&r.at().zone==='street');
 for(const q of [W.drip,W.sidewalk,W.lookBack])assert(r.move(q));
 const zones=r.trace.map(w=>w.zone).filter((q,i,a)=>i===0||q!==a[i-1]);
 assert.deepEqual(zones,['paid','unpaid','belt','street']);
 assert(Math.max(...r.trace.map(p=>p.step))<.067);
 assert(r.trace.every(q=>Number.isFinite(q.step+q.y)));
 assert(r.move(W.sidewalk));assert(r.move(W.drip));assert(!r.move([0,P.length-.7],120));
 assert.equal(r.at().zone,'street');
});
test('stopped escalator does not carry or bypass the guarded entrance; reverse gate crossing fails',()=>{
 const r=fixture({running:false});
 for(const q of [W.corner,W.gate,W.beyond,W.toe])assert(r.move(q));
 assert(!r.move(W.belt,90));assert(r.at().s<0&&r.at().carry===0);
 assert(!r.move([P.gateX,P.gateS-1.2],500));assert.equal(r.at().zone,'unpaid');
 for(let i=0;i<95;i++)r.add({x:1.1,s:0});assert(r.at().s>=P.gateS);
});
