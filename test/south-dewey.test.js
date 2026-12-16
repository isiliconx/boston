import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {SOUTH_DEWEY_CROSSING_LAYOUT as A} from '../src/south-dewey-crossing-layout.js';
import data from '../data/south-dewey-context.json' with {type:'json'};
import {southDeweyWay as D,southDeweyGrade as grade,southDeweySurface as surface,southDeweyWalkable as room,
 stepSouthDewey,nearestSouthCross} from '../src/south-dewey-walk.js';
import {southGround,southWalk as W,makeSouthTerminalMotion} from '../src/south-terminal-motion.js';
import {newSouthFare,stepSouthExtension,southExtensionY} from '../src/south-mezzanine-motion.js';
const compact=a=>a.filter((v,i,l)=>i===0||v!==l[i-1]);
const sourceRoute=[[4.5,37.81],[6.1,38.5],D.terminalApron,D.terminalReady];
const east=[...D.terminalSummer,D.fed,D.reserveOverlook,D.northReady,...D.northAtlantic,D.dewey,D.turnDewey,D.parkView,D.grove,D.groveLink,D.parkWalk,D.groveLook];
const west=[D.southBranch,...D.terminalAtlantic,D.financialTurn,D.financialFill,...D.financialSummer,D.greenwayRamp,D.dewey,D.turnDewey];
const H=q=>q.zone==='dewey-surface'?grade(q.x,q.z):southExtensionY(q)??southGround(q);
const sampleSeg=(a,b)=>Array.from({length:101},(_,i)=>[a[0]+(b[0]-a[0])*i/100,a[1]+(b[1]-a[1])*i/100]);
function fixture(){
 const rail=makeSouthTerminalMotion(),trace=[];let p={x:W.open[0],z:W.open[1],zone:'ground'},fare=newSouthFare();
 const pNow=()=>p;
 function advance(v,dt=1/30){
  const q=stepSouthDewey(p,v,dt);
  const e=q?null:stepSouthExtension(p,v,dt,fare,.22,(x,z,r)=>rail.above(x,z,r));
  if(e)fare=e.fare;
  const n=q??e?.result??rail.move(p,v,dt,.22);
  const d=Math.hypot(n.x-p.x,n.z-p.z,H(n)-H(p));
  p=n;trace.push({...n,d});
 }
 function walk(t,limit=2300){
  for(let k=0;k<limit;k++){
   const x=t[0]-p.x,z=t[1]-p.z,d=Math.hypot(x,z);
   if(d<.036)return true;
   const v=Math.min(30,1.23/d);advance({x:x*v,z:z*v});
  }
  return false;
 }
 return {walk,advance,trace,read:pNow};
}
test('independent public geometry yields four separate marked crossings, not a diagonal through the intersection',()=>{
 assert.deepEqual(Object.keys(A.crossings),['summerEast','atlanticNorth','atlanticSouth','summerWest']);
 assert.equal(A.crossings.summerEast.curbLength,21.13);
 assert.equal(A.crossings.summerEast.rampLength,26.65);
 assert.equal(A.plazaSurveyed,false);
 assert.equal(A.signalHeadsSurveyed,false);
 assert.equal(surface(...D.fed),'reserve');
 assert.equal(surface(...D.turnDewey),'dewey');
 assert.equal(surface(3.7,64.1),null);
 assert.equal(surface(-3.63,65.35),null);
 for(const c of Object.values(A.crossings))assert(c.edges.length===2&&c.center.length>=4);
});
for(const [name,route,middle]of [['east',east,'reserve'],['west',west,'financial']]){
 test(name+' marked streets can be walked in both directions through separate sidewalk corners',()=>{
  const q=fixture();
  for(const p of [...sourceRoute,...route])assert(q.walk(p),'blocked at '+p+' from '+JSON.stringify(q.read()));
  const labels=compact(q.trace.map(p=>p.zone==='dewey-surface'?surface(p.x,p.z):p.zone));
  const a=labels.indexOf(middle),b=labels.indexOf('crosswalk'),c=labels.lastIndexOf('crosswalk');
  assert(b<a&&a<c&&c<labels.indexOf('dewey'),labels.join(','));
  for(const p of [...route.slice(0,-1).reverse(),...sourceRoute.slice().reverse(),W.open,W.door,W.inside])assert(q.walk(p),'return blocked at '+p);
  assert.equal(q.read().zone,'ground');
  assert(q.trace.length>(name==='east'?5500:3600));
  assert(Math.max(...q.trace.map(p=>p.d))<.063,JSON.stringify(q.trace.filter(p=>p.d>.063).slice(0,8)));
 });
}
test('measured curb-cut constraints are continuous and the refuge crown is not a step underfoot',()=>{
 for(const c of Object.values(A.crossings)){
  const q=c.center.map(p=>[p.x,p.z]);
  for(let j=1;j<q.length;j++){
   const v=sampleSeg(q[j-1],q[j]);assert(v.every(a=>room(...a,.23)));
   const grades=v.map(a=>grade(...a));
   assert(Math.max(...grades.slice(1).map((a,j)=>Math.abs(a-grades[j])))<.013);
  }
 }
 const p=[A.anchors.summerRefuge.x,A.anchors.summerRefuge.z];
 assert(A.anchors.summerRefuge.y-grade(...p)>=.1);
 const nearest=nearestSouthCross(...p);assert(nearest.d===0);
});
test('skyline contains only source-derived approximate context and leaves the hand-built landmarks alone',()=>{
 const hash=createHash('sha256').update(fs.readFileSync(new URL('../data/city-world.json',import.meta.url))).digest('hex');
 assert.equal(data.sourceSHA256,hash);
 assert.equal(data.exact,false);
 assert(data.range.length>=98&&new Set(data.range.map(p=>p[0])).size===data.range.length);
 assert(!data.range.some(([id])=>[27035,27307,27308,27333,27401,27545].includes(id)));
 assert(data.range.every(([id,height,style,pts])=>Number.isInteger(id)&&height>=14&&Number.isInteger(style)&&pts.length>=3));
});
