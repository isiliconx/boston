import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation,platformSpecs} from '../src/station-navigation.js';
import {copleyMouth,copleyCuts,copleyShellLimits,copleyOppositeBerth,projectCopleyWalkFloor} from '../src/copley-platform.js';
import {COPLEY,COPLEY_EAST,COPLEY_WEST,COPLEY_DECK,COPLEY_RAIL,makeCopleyPlan,copleyLocal} from '../src/copley-layout.js';
import {gaugeEnvelope,profile} from '../src/station-profiles.js';
const data=n=>JSON.parse(readFileSync(new URL('../data/'+n+'.json',import.meta.url)));
const {paths}=data('network'),terrain=data('city-terrain'),alignment=data('transit-rail');
const candidates=paths.filter(p=>p.route.startsWith('Green-')&&p.stops.some(s=>s.parentId===COPLEY));
const full=candidates.map(p=>{
 const f=createMetricFrame(p,terrain,alignment,{fitCopley:true}), b=createMetricFrame(p,terrain,alignment);
 return {f,b,s:f.path.stops.find(s=>s.parentId===COPLEY),p};
});
const plan=makeCopleyPlan();
const local=(f,d)=>{const p=f.point(d);return copleyLocal(p.x,p.z)};
function coordinate(f,s,u){
 let d=s.d;
 for(let it=0;it<12;it++){
  const c=local(f,d)[0],grad=local(f,d+.50)[0]-local(f,d-.50)[0];
  d+=(u-c)/grad;
 }
 return d;
}
test('all 17 Green patterns share a level physical Copley deck without changing any protected surface rail',()=>{
 assert.equal(candidates.length,17);
 assert.deepEqual([...new Set(candidates.map(p=>p.route))].sort(),['Green-B','Green-C','Green-D','Green-E']);
 for(const {f,b,s,p} of full){
  assert.equal(f.copleyPhysical,true);
  assert.ok(!b.copleyPhysical);
  assert.ok(Math.abs(b.point(s.d).y-COPLEY_RAIL)>3);
  assert.equal(f.lengthMeters,b.lengthMeters);
  for(let d=-27;d<=27;d++)assert.ok(Math.abs(f.point(s.d+d).y-COPLEY_RAIL)<1e-8,p.id);
  for(let d=0;d<f.lengthMeters;d++){
   if(Math.abs(d-s.d)<320)assert.ok(Math.abs(f.point(d+1).y-f.point(d).y)<.0469,p.id+' '+d);
   if(sectionAt(f.path,d).type!=='tunnel')assert.ok(f.point(d).distanceTo(b.point(d))<1e-8,p.id+' protected '+d);
  }
 }
});
test('staggered geographic train centers and standard gauge remain clear at Copley',()=>{
 const eb=full.filter(q=>q.s.id===COPLEY_EAST),wb=full.filter(q=>q.s.id===COPLEY_WEST);
 const datum=eb[0];
 for(const z of full)for(let u=-24;u<=92;u+=2.5){
  const d=coordinate(z.f,z.s,u),dd=coordinate(datum.f,datum.s,u);
  const [x,v]=local(z.f,d),[,base]=local(datum.f,dd),n=z.s.id===COPLEY_WEST?-3.72:0;
  assert.ok(Math.abs(x-u)<1e-6);
  assert.ok(Math.abs(v-base-n)<.028,z.p.id+' lateral fit '+u+' '+v+' vs '+base);
  const [a,b]=[-.7175,.7175].map(l=>z.f.point(d,l));
  assert.ok(Math.abs(a.distanceTo(b)-1.435)<1e-9);
  const type9Body=2.616,allowEach=.158;
  assert.ok(z.f.spacing(d)-type9Body-2*allowEach>.77);
  assert.ok(Math.abs(z.f.point(d).y-COPLEY_RAIL)<1e-8);
 }
 assert.ok(Math.abs(local(eb[0].f,eb[0].s.d)[0]-local(wb[0].f,wb[0].s.d)[0])>57);
});
test('both exact throat feet are safe on track-aligned and architectural floors; clipped wall boxes stop at the physical flare',()=>{
 for(const {f,b,s,p} of full){
  const type=sectionAt(f.path,s.d).type,nav=platformNavigation({frame:f,stop:s,route:p.route,type});
  const m=copleyMouth(f,s,nav),deck=plan.cells.get(plan.deck[s.id]);
  assert.equal(m.stopId,s.id);
  assert.ok(Math.abs(m.point.y-COPLEY_DECK)<1e-8);
  assert.ok(plan.support(deck,...m.local,-.16),p.id+' physical toe clearance');
  assert.ok(nav.canStand(m.d,m.x,{side:s.side,radius:.16}),p.id+' running-clear platform toe');
  assert.ok(m.x>nav.sample(m.d,s.side).edge+.63);
  assert.equal(nav.portals.length,0);
  const profiles=profile(p.route,s,type,f.path.direction,p.headsign);
  const {platforms}=platformSpecs(f,s.d,gaugeEnvelope(p.route).edge,s.side,profiles,p.route,s);
  const cuts=copleyCuts(f,s,platforms,m.y);
  for(const cut of cuts){
   const [lo,hi]=[cut.low,cut.high];
   assert.ok(hi[2]-lo[2]>3.50&&hi[2]-lo[2]<4.46,p.id+' cut wall width '+[lo[2],hi[2]]);
   assert.ok(hi[1]-lo[1]>2.7&&hi[1]-lo[1]<2.80);
   assert.ok(lo[0]>2.0||hi[0]<-4.9,p.id+' cut must not touch running envelope');
  }
  const handoff=projectCopleyWalkFloor(f,s,nav,m.point.x,m.point.z);
  assert.ok(handoff,'world-to-platform handoff');
  assert.ok(handoff.point.distanceTo(m.point)<.0002);
  const [a,z]=copleyShellLimits(f,s,34),other=copleyOppositeBerth(f,s);
  assert.ok(a<Math.min(other,s.d)-33&&z>Math.max(other,s.d)+33);
  assert.ok(Math.abs(other-s.d)>57);
  assert.ok(cuts.every(q=>q.low[2]>a&&q.high[2]<z));
  assert.equal(copleyMouth(b,s,nav),null);
 }
});
