import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {bankPlan,boothWindow} from '../src/fare-banks.js';
import {passengerPath} from '../src/farehall-people.js';

const visits=new Map();
for(const path of network.paths)for(const stop of path.stops)
 for(const o of stationVisits(path,stop))visits.set(o.id,o);
const all=[...visits.values()].map(o=>{const p=visitProfile(o);return {o,p,b:bankPlan(p,o)}});
const paid=all.filter(r=>r.p.paid);
const unique=new Map(paid.map(r=>[r.b.key,r]));
test('69 historically matched gate banks, no 2014 counts implied on 52 composed approaches',()=>{
 assert.equal(paid.length,271);assert.equal(unique.size,121);
 assert.equal(paid.filter(r=>r.b.year===2014).length,130);
 assert.equal([...unique.values()].filter(r=>r.b.year).length,69);
 assert.equal([...unique.values()].filter(r=>r.b.booth).length,81);
 for(const {b,p,o}of all){
  if(!p.paid){assert.equal(b,null);continue}
  assert.equal(b.key,o.threshold.gateId);
  assert.equal(b.count,b.target);assert.ok(b.count>=2&&b.count<=12);
  assert.equal(b.locations.length,b.count+1);
  assert.ok(b.locations.every(x=>Math.abs(x)<p.room-.41));
  for(let i=0;i<b.count;i++){
   const interval=b.locations[i+1]-b.locations[i];
   assert.ok(Math.abs(interval-(i===b.wide?1.207:.952))<1e-6);
  }
  if(p.exitOnly){assert.equal(b.booth,0);assert.ok(b.count<=3)}
 }
 const gaps=k=>unique.get(k).b.count;
 assert.equal(gaps('alfcl-058'),12);assert.equal(gaps('alfcl-003'),3);
 assert.equal(gaps('knncl-036'),6);assert.equal(gaps('knncl-038'),3);
 assert.equal(gaps('aport-033'),10);assert.equal(gaps('aport-019'),3);
});
test('the information booth and its furniture clear both the player limit and the machine queue',()=>{
 const m={};let n=0;
 for(const {p,b}of unique.values()){
  if(!b.booth)continue;
  const solids=[];
  const box=(x,y,s,w,h,d)=>solids.push({x,y,s,w,h,d});
  boothWindow({box,m,plate(){},tube(){},tilt(){},decal(){}},p,b);
  assert.ok(solids.length>=15);
  for(const r of solids){
   assert.ok(r.w>0&&r.h>0&&r.d>0);
   assert.ok(r.s-r.d/2>=p.gate-.02);
   assert.ok(r.s+r.d/2<=p.gate+1.72);
   assert.ok(Math.abs(r.x)+r.w*.5<=p.room-.08);
  }
  for(let i=0;i<(p.wide?3:2);i++){
   const path=passengerPath(p,i);
   for(let j=0;j<200;j++){
    const spot=path.at(j*path.period/200);
    assert.ok(spot.s>p.gate+2.21);n++;
   }
  }
 }
 assert.ok(n>32500);
});
