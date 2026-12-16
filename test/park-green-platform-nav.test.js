import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {parkGreenPlatformNav} from '../src/park-green-platform-nav.js';
import {PARK_GREEN as P,PARK_GREEN_RAIL as R,parkGreenDeck} from '../src/park-green-layout.js';
import {makeParkGreenMotion,parkGreenWalkHeight} from '../src/park-green-motion.js';
import {parkGreenDeckDatum,parkRailLocal,parkRailWorld} from '../src/park-green-fit.js';
import {projectTrack} from '../src/kendall-layout.js';
import {BODY,Traveler,doorways,pathToDoor} from '../src/walking.js';
import {FLEET} from '../src/trainSpec.js';

const setups=[
 ['Green-C-832-0',1,-1],['Green-E-C1-0',1,-1],
 ['Green-B-812-0',2,1],['Green-D-855-0',2,1],
 ['Green-B-812-1',4,1],['Green-C-832-1',4,1],
 ['Green-D-855-1',4,1],['Green-E-C1-1',4,1]
].map(([id,track,side])=>{
 const path=network.paths.find(p=>p.id===id),frame=createMetricFrame(path,terrain,alignment,{fitParkGreen:true});
 const stop=frame.path.stops.find(s=>s.parentId===P.station),nav=parkGreenPlatformNav({frame,stop,terrain});
 return {id,track,side,frame,stop,nav,at:point=>projectTrack(frame,stop,...parkRailWorld(...point))};
});
const on=(nav,p)=>nav.canStand(p.d,p.x,{radius:BODY});
const deckY=parkGreenDeckDatum(terrain);

test('fitted nav uses a single datum and only the real platform face for each revenue berth',()=>{
 for(const {id,track,side,frame,stop,nav,at} of setups){
  assert.equal(nav?.track,track,id);assert.deepEqual(nav.sides,[side],id);
  const q=nav.sample(stop.d);
  assert.equal(nav.sample(stop.d,-side),null);
  assert.equal(nav.sample(stop.d,'opposite'),null);
  assert.equal(nav.floorAt(stop.d,0,-side),null);
  assert.equal(q.side,side);assert.equal(q.street,false);
  assert.deepEqual(nav.portals,[]);
  assert(Math.abs(frame.point(stop.d,0,q.floor).y-deckY)<1e-8);
  assert(q.width>2&&q.inBounds,id);
  assert(q.edge*side>1.35&&q.edge*side<1.65,id);
  assert((q.back-q.edge)*side>0,id);
  for(const s of [R.first-1,0,R.last+1]){
   const [left,right]=parkGreenDeck(nav.kind,s);
   const center=at([(left+right)*.5,s]);
   if(s!==0)assert(!on(nav,center),id);
   else {
    const rail=at([R.x(track,s),s]);
    assert(!on(nav,rail),id);
    const {x,z}=frame.point(center.d,center.x),pair=parkRailLocal(x,z);
    assert(Math.abs(pair[1]-s)<.002);
   }
  }
 }
 assert.equal(parkGreenPlatformNav({frame:{parkGreenTrack:3},stop:setups[0].stop,terrain}),null);
 assert.equal(parkGreenPlatformNav({frame:setups[0].frame,stop:setups[0].frame.path.stops[0],terrain}),null);
});

test('all three berth frames overlap the actual mouth at deck level but cannot walk over the hole',()=>{
 for(const {id,nav,side,at,frame,stop} of setups){
  const leg=P[nav.kind],approach=leg.at(0,-.29),q=at(approach);
  assert(on(nav,q),id+' flat throat');
  assert(!on(nav,at(leg.at(0,.34))),id+' opening');
  assert(on(nav,at(leg.at(-leg.width*.5-.57,2))),id+' track-side pass');
  const m=makeParkGreenMotion(),p={x:approach[0],s:approach[1],zone:nav.kind+'-deck',t:0};
  const next=m.update(p,{x:leg.unit[0],s:leg.unit[1]},1/30,BODY);
  assert.equal(next.zone,nav.kind+'-stairs',id);
  const feet=frame.point(q.d,q.x,nav.floorAt(q.d,q.x,side));
  const [nx,nz]=parkRailWorld(next.x,next.s);
  assert(Math.hypot(feet.x-nx,feet.z-nz,feet.y-deckY-parkGreenWalkHeight(next))<.034,id);
  const blocked=at(leg.at(0,2));
  assert(!nav.walkSpans(blocked.d,{radius:BODY}).some(([lo,hi])=>blocked.x>=lo&&blocked.x<=hi),id);
  assert.equal(nav.obstructions.length,1);
  assert(nav.queueOpenings[0].mouth.minD<q.d&&nav.queueOpenings[0].mouth.maxD>q.d,id);
  const traveler=new Traveler();traveler.active=true;traveler.location='platform';traveler.station=stop;
  Object.assign(traveler,{d:q.d,x:q.x,y:nav.floorAt(q.d),side,nav});
  const inHole=at(leg.at(0,1.3));traveler.move(inHole.x-q.x,inHole.d-q.d,false);
  const actual=frame.point(traveler.d,traveler.x),[u,v]=leg.transform(parkRailLocal(actual.x,actual.z));
  assert(v<.13&&Math.abs(u)<.20,id+' ordinary walker stops before lip');
 }
});

test('both directions on west deck can go around the cut and use the same physical paving',()=>{
 const [a,,b]=setups;
 for(const row of [a,b]){
  const {nav,side,at,id}=row,leg=P.west;
  for(const offset of [-1.67,1.67])assert(on(nav,at(leg.at(offset,2))),id);
  const start=at(leg.at(0,-1.14)),end=at(leg.at(0,leg.length+1.29));
  const path=pathToDoor(nav,start,end,side);
  assert(path?.length>1,id+' routes around opening rather than through it');
 }
 for(const p of [P.west.at(0,-.29),P.west.at(-1.67,2),P.west.at(1.67,2)]){
  const x=a.at(p),y=b.at(p);
  const A=a.frame.point(x.d,x.x,a.nav.floorAt(x.d)),B=b.frame.point(y.d,y.x,b.nav.floorAt(y.d));
  assert(A.distanceTo(B)<.007);
 }
});

test('Traveler reaches both cars on eligible side doors, never the unmodeled Track 4 island side',()=>{
 for(const stock of [['type7','type8'],['type8','type7'],['type9','type9']]){
  const cars=stock.map(id=>({profile:FLEET[id],length:FLEET[id].length}));
  const train={cars,total:cars.reduce((sum,c)=>sum+c.length,0)};
  for(const {nav,stop,id,side} of setups){
   const ports=doorways({train,d:stop.d,nav,side:stop.side});
   assert.deepEqual([...new Set(ports.map(p=>p.car))],[0,1],id+' '+stock.join('/'));
   for(const e of ports){assert.equal(e.side,side,id);assert(on(nav,e.landing),id);}
  }
 }
});
