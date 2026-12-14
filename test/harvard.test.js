import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import visits from '../data/station-visits.json' with {type:'json'};
import {createMetricFrame,HARVARD_DECK_SEPARATION,HARVARD_STOP_ID,project} from '../src/geometry.js';
import {getTerrain} from '../src/city-terrain.js';
import {gaugeEnvelope,platformHalfLength,profile} from '../src/station-profiles.js';
import {harvardRamps,harvardRampBounds} from '../src/harvard-ramps.js';
import {planArchitecture} from '../src/station-annexes.js';
import {platformSpecs,platformNavigation} from '../src/station-navigation.js';
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {harvardWalk} from '../src/harvard-walk.js';
import {Vector3} from 'three';
import {HARVARD_RAMP_RIDERS,harvardRampRiders,rampItinerary} from '../src/harvard-ramp-riders.js';

const Harvard='place-harsq';
const frames=network.paths.filter(r=>/^Red-[13]-[01]$/.test(r.id)).map(p=>createMetricFrame(p,terrain,alignment));
const fitted=Object.fromEntries(frames.map(frame=>[frame.path.id,{frame,stop:frame.path.stops.find(s=>s.parentId===Harvard)}]));

test('Harvard GTFS main ramp grades, stairs and official stop IDs distinguish both boarding decks',()=>{
 const E=visits.edges;
 assert.equal(E['harsq-113'][0],'node-harsq-sqfarepaid');assert.equal(E['harsq-113'][3],49.38);
 assert.equal(E['harsq-113'][1],'node-harsq-nbramp-platform');assert.equal(E['harsq-113'][8],.083);
 assert.equal(E['harsq-112'][0],'node-harsq-sqfarepaid');assert.equal(E['harsq-112'][3],44.50);
 assert.equal(E['harsq-112'][1],'node-harsq-sbramp-platform');assert.equal(E['harsq-112'][8],-.083);
 assert.equal(E['harsq-126'][1],HARVARD_STOP_ID.upper);
 assert.equal(E['harsq-123'][1],HARVARD_STOP_ID.lower);
 assert.equal(E['harsq-135'][4],28); assert.equal(E['harsq-138'][4],22);
});

function nearest(frame,near,x,z,r=18,precision=.05){
 let found=null,d0=Infinity;
 for(let q=near-r;q<near+r;q+=precision){
  const a=frame.point(q),d=Math.hypot(x-a.x,z-a.z);
  if(d<d0){found={q,a,d};d0=d;}
 }
 return found;
}
test('Harvard aligns both Red branches at independent stacked rail levels, with cover and a gradual tie-in',()=>{
 const {height}=gaugeEnvelope('Red');
 assert.equal(HARVARD_DECK_SEPARATION,4.788);
 for(const branch of ['1','3']){
  const {frame:n,stop:b}=fitted['Red-'+branch+'-1'],{frame:s,stop:a}=fitted['Red-'+branch+'-0'];
  const aProfile=profile('Red',a,'tunnel',0,s.path.headsign),bProfile=profile('Red',b,'tunnel',1,n.path.headsign);
  assert.equal(aProfile.harvard,'lower');assert.equal(bProfile.harvard,'upper');
  assert.equal(a.side,1);assert.equal(b.side,-1);
  const h=platformHalfLength('Red',a);let least=Infinity;
  for(let d=-h;d<=h;d++){
   const pos=s.point(a.d+d),antiparallel=nearest(n,b.d-d,pos.x,pos.z);
   assert.ok(antiparallel.d>5.7&&antiparallel.d<6.3,'track axes preserve survey-independent mapped stagger');
   const up=antiparallel.a;
   assert.ok(Math.abs((up.y+height)-(pos.y+height)-HARVARD_DECK_SEPARATION)<1e-9,'level transfer endpoints');
   for(const [f,st]of [[s,a],[n,b]])assert.ok(Math.abs(f.pitch(st.d+d))<1e-7);
   for(const [point,model]of [[pos,aProfile],[up,bProfile]])least=Math.min(least,getTerrain(terrain,point.x,point.z)-point.y-model.roof);
  }
  assert.ok(least>3.15,'modeled hall cover '+least);
  for(const [frame,stop]of [[s,a],[n,b]]){
   const from=stop.d-515,to=stop.d+515;
   for(let d=from;d<=to;d+=.9)assert.ok(Math.abs(Math.tan(frame.pitch(d)))<.0415,'grade tie-in');
  }
 }
});

test('Harvard route nodes hit different ends of the level platform, not the running bore',()=>{
 const specs=[['Red-3-0','node-harsq-sbramp-platform',55.38],['Red-3-1','node-harsq-nbramp-platform',-60.58],
  ['Red-3-0','node-harsq-sbstair-sbs',-3.12],['Red-3-1','node-harsq-sbstair-nb',6.14],
  ['Red-3-1','node-harsq-harstair-platform',-1.10]];
 for(const [id,node,offset]of specs){
  const {frame,stop}=fitted[id],v=visits.nodes[node],{x,z}=project(v[2],v[1]);
  assert.ok(Math.abs(nearest(frame,stop.d+offset,x,z).q-stop.d-offset)<.07);
 }
});

function stub(){
 const m=new Proxy({},{get:(q,k)=>k});
 const result={quads:[],boxes:[],beams:[],tubes:[],plates:[]};
 const kit={m,quality:'high',decal:id=>id,quad:(...a)=>result.quads.push(a),box:(...a)=>result.boxes.push(a),
  beam:(...a)=>result.beams.push(a),tube:(...a)=>result.tubes.push(a),plate:(...a)=>result.plates.push(a)};
 return {kit,result};
}
test('Harvard twin ramps have continuous, unobstructed decks and open end thresholds',()=>{
 const hall=49.38;
 const lanes=[{upper:true,x:-1.99,a:0,b:hall,y:2.519},{upper:false,x:1.99,a:4.88,b:hall,y:-2.269}];
 for(const lane of lanes)lane.floor=s=>lane.y*(1-(s-lane.a)/(lane.b-lane.a));
 const r={hall,left:-3.98,right:3.98,half:1.86,divider:.13,lanes};
 const {kit,result}=stub();
 assert.deepEqual(harvardRamps(kit,r),{upper:49.38,lower:44.5,width:3.72});
 assert.ok(result.quads.length>950);
 for(const lane of lanes){
  let median=-Infinity,slopeLimit=0;
  for(let i=0;i<=2000;i++){
   const s=lane.a+(lane.b-lane.a)*i/2000;
   const [l,h]=harvardRampBounds(r,lane,s);
   assert.ok(lane.x-1.30>l+.15&&lane.x+1.30<h-.15);
   median=Math.max(median,h-l);slopeLimit=Math.max(slopeLimit,Math.abs(lane.floor(s+.15)-lane.floor(s))/.15);
   if(i%30!==0)continue;
   const closest=result.quads.filter(([mat,pts])=>mat==='pewter'&&pts.some(p=>p[0]<=lane.x)&&pts.some(p=>p[0]>=lane.x)&&pts[0][2]<=s&&pts[2][2]>=s);
   assert.ok(closest.length>=1,'continuous path at '+s);
   // A 2.6 m wide by 2.1 m high central envelope stays clear of the
   // ceiling fixtures, overhead signs, rail brackets and divider hardware.
   const y=lane.floor(s);
   const solid=result.boxes.find(([x,z,t,w,h,depth])=>Math.abs(s-t)<depth*.5&&Math.abs(x-lane.x)<1.3+w*.5&&z-h*.5<y+2.1&&z+h*.5>y+.012);
   assert.equal(solid,undefined,'head clearance at '+s);
  }
  assert.ok(median<=4.215001&&slopeLimit<.083);
  const lowVertices=result.quads.flatMap(([,p])=>p.filter(([x,y,s])=>Math.abs(x-lane.x)<1.3&&Math.abs(s-lane.a)<.008&&y>lane.y+.13&&y<lane.y+2.43));
  assert.deepEqual(lowVertices,[],'no blocking panel at threshold');
  assert.ok(result.plates.some(a=>a[0]===lane.x&&a[2]>49.35-2&&a[6]===Math.PI));
 }
});

test('Porter reverses direction order, fits the 22-step deck split and keeps the long stair head underground',()=>{
 const E=visits.edges;
 assert.equal(E['portr-046'][4],22);
 assert.equal(E['portr-041'][4],117);
 const datum=project(-71.119149,42.3884),ground=getTerrain(terrain,datum.x,datum.z);
 const {height}=gaugeEnvelope('Red');
 for(const branch of ['1','3']){
  const {frame:upper}=fitted['Red-'+branch+'-0'],{frame:lower}=fitted['Red-'+branch+'-1'];
  const us=upper.path.stops.find(s=>s.id==='70065'),ls=lower.path.stops.find(s=>s.id==='70066');
  assert.ok(us&&ls);
  const a=upper.point(us.d).y+height,b=lower.point(ls.d).y+height;
  assert.ok(Math.abs(a-b-22*.171)<.001);
  assert.ok(Math.abs(ground-b-105*.3048)<.001);
  assert.ok(ground-(a+117*.171)>8);
  for(const [f,s]of [[upper,us],[lower,ls]]){
   const h=platformHalfLength('Red',s);
   for(let d=-h;d<=h;d++)assert.ok(Math.abs(f.pitch(s.d+d))<1e-7);
   for(let d=-812;d<=812;d++)assert.ok(Math.abs(Math.tan(f.pitch(s.d+d)))<.04101);
  }
 }
});

test('The actual eased Harvard profile preserves walking grades and stays flush with both rail berths',()=>{
 const up=fitted['Red-3-1'],down=fitted['Red-3-0'];
 const pair=[up,down];
 for(const {frame,stop} of pair){
  const option=stationVisits(frame.path,stop).find(o=>o.threshold.gateId==='harsq-071');
  assert.ok(option);
  const p=harvardWalk(visitProfile(option),option),r=p.ramps;
  assert.ok(r?.lanes.length===2);
  const [upper,lower]=r.lanes;
  assert.ok(Math.abs(upper.floor(upper.a)-lower.floor(lower.a)-HARVARD_DECK_SEPARATION)<1e-8);
  for(const lane of r.lanes){
   assert.ok(Math.abs(lane.floor(r.hall))<1e-9);
   const firstSlope=(lane.floor(lane.a+.02)-lane.floor(lane.a))/.02;
   const endSlope=(lane.floor(r.hall)-lane.floor(r.hall-.02))/.02;
   assert.ok(Math.abs(firstSlope)<.001&&Math.abs(endSlope)<.001,'flush entry and exit');
   let max=0;
   for(let s=lane.a+.02;s<r.hall-.02;s+=.02)max=Math.max(max,Math.abs(lane.floor(s+.02)-lane.floor(s))/.02);
   assert.ok(max>=.04&&max<=.083,'max grade '+max);
  }
  const upperY=up.frame.point(up.stop.d).y,lowerY=down.frame.point(down.stop.d).y;
  assert.ok(Math.abs(upperY-upper.y-(lowerY-lower.y))<1e-8,'both boarding levels anchor the same lobby');
 }
});

test('No walkable Porter deck retains a duplicate sealed stair; the vault stays',()=>{
 for(const id of ['Red-3-0','Red-3-1']){
  const {frame}=fitted[id];
  const stop=frame.path.stops.find(s=>s.name==='Porter');
  const [lower,upper]=[id.endsWith('-1'),id.endsWith('-0')];
  const p=profile('Red',stop,'tunnel',frame.path.direction,frame.path.headsign);
  assert.equal(p.porterLevel,lower?'lower':'upper');
  const half=platformHalfLength('Red',stop);
  const specs=platformSpecs(frame,stop.d,gaugeEnvelope('Red').edge,stop.side,p,'Red');
  const nav=platformNavigation({route:'Red',stop,type:'tunnel',frame});
  const args=[p.architecture,stop.d-half,stop.d+half,specs.platforms,specs.walls,frame.spacing,frame.path.direction];
  const before=planArchitecture(...args),after=planArchitecture(...args,nav.portals);
  assert.equal(before.bays.length,1);
  assert.equal(after.bays.length,0);
  assert.equal(after.style.ceiling,'vault');
 }
});

test('Harvard pedestrians walk continuously and turn without repositioning on the real eased ramps',()=>{
 const {frame,stop}=fitted['Red-3-0'],option=stationVisits(frame.path,stop).find(o=>o.threshold.gateId==='harsq-071');
 const p=harvardWalk(visitProfile(option),option),r=p.ramps;
 const paths=HARVARD_RAMP_RIDERS.map(plan=>rampItinerary(r,plan));
 let count=0,spacing=Infinity;
 for(const path of paths){
  const read=(t)=>path.at(t);
  let prev=read(0),end=read(path.period);
  assert.deepEqual(end,prev);
  for(let t=.037;t<=path.period+.041;t+=.037){
   const q=read(t),[l,h]=harvardRampBounds(r,path.lane,Math.min(path.lane.b,q.s));
   assert.ok(Math.hypot(q.s-prev.s,q.x-prev.x,q.y-prev.y)<.051);
   assert.ok(Math.abs(Math.atan2(Math.sin(q.yaw-prev.yaw),Math.cos(q.yaw-prev.yaw)))<.211);
   assert.ok(q.x>l+.41&&q.x<h-.41);
   assert.ok(Math.abs(q.x-path.lane.x)>1.294,'center remains clear');
   assert.ok(Math.abs(q.y-path.lane.floor(q.s)-.007)<1e-8,'feet move on the modeled slope');
   assert.ok(q.speed>=0&&q.speed<=1.30);
   if(q.s>path.lane.b+1)assert.ok(q.y<.008,'walk joins shared lobby floor');
   prev=q;count++;
  }
 }
 for(let t=0;t<220;t+=.031){
  const [a,b,c]=paths.map((p,i)=>p.at(t+p.period*HARVARD_RAMP_RIDERS[i].mark));
  for(const [x,y]of [[a,b],[b,c],[a,c]])spacing=Math.min(spacing,Math.hypot(x.x-y.x,x.s-y.s,x.y-y.y));
 }
 assert.ok(count>6500&&spacing>1.11);
});

test('Harvard hallway actors remain visible at both ends of the ramp without timer-driven pop',t=>{
 const {frame,stop}=fitted['Red-3-1'],option=stationVisits(frame.path,stop).find(o=>o.threshold.gateId==='harsq-071');
 const p=harvardWalk(visitProfile(option),option),r=p.ramps;
 const old=globalThis.document;globalThis.document={};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 const roots=[];
 const kit={scene:{add:v=>roots.push(v)}},actors=[];
 const stub=()=>{const actor={root:{position:new Vector3(),rotation:{set(){}},visible:false},ready:true,calls:0,
   animate(){this.calls++},dispose(){this.disposed=true}};actors.push(actor);return actor};
 const all=harvardRampRiders(kit,p,'high',false,stub);
 assert.equal(all.people.length,3);
 let minClose=Infinity;
 for(const [x,y,s]of [[r.source.x,4,0],[r.opposite.x,1.65,49],[-1.16,1.62,23]]){
  const eye=new Vector3(x,y,-s);
  for(let j=0;j<80;j++){
   const was=roots.map(o=>o.position.clone());
   all.update({dt:.035,eye});
   for(const [i,root]of roots.entries()){
    assert.equal(root.visible,true);
    assert.ok(root.position.distanceTo(was[i])<.061);
    minClose=Math.min(minClose,root.position.distanceTo(eye));
   }
  }
 }
 all.update({dt:.22,reduced:true,eye:new Vector3(3,1,-10)});
 assert.equal(roots.filter(o=>o.visible).length,0);
 all.dispose();
 assert.ok(actors.every(a=>a.disposed&&a.calls>210));
});
