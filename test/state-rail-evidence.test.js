import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../data/state-rail-evidence.json' with {type:'json'};
import {statePathways} from '../src/state-pathways.js';
import {project} from '../src/geometry.js';

const {origin}=statePathways();
const local=([x,z])=>{const p=project(x,z);return [p.x-origin.x,p.z-origin.z];};
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('State preserves four independently mapped platform polygons and directional rail stop markers',()=>{
 const {mapping,rails,stopMarkers}=data;
 const pts=Object.fromEntries(Object.entries(mapping).map(([key,r])=>[key,local(stopMarkers[r.stop].coords)]));
 assert(pts['70022'][1]-pts['70023'][1]>305); // markers at different ends, not platform center separation
 assert(pts['70042'][0]-pts['70041'][0]>80);
 // Use direction relations, not geometric-nearness alone: both mapped
 // platforms are only separated by two tracks, and each train is opposite them.
 assert.deepEqual([mapping['70041'].directionRelation,mapping['70041'].rail,mapping['70041'].platform],[4086916,236582588,236582654]);
 assert.deepEqual([mapping['70042'].directionRelation,mapping['70042'].rail,mapping['70042'].platform],[1600269,236589739,236582650]);
 assert.equal(new Set(Object.values(mapping).map(o=>o.platform)).size,4);
 assert.equal(new Set(Object.values(mapping).map(o=>o.rail)).size,4);
 for(const [id,row] of Object.entries(mapping)){
  assert(rails[row.platform].coords.length>=7);
  assert(rails[row.rail].coords.some(p=>d(local(p),pts[id])<.005),id);
 }
});
test('crowds and coaches cannot infer relative rail deck heights from either generic GTFS point or OSM layer numbers',()=>{
 const {mapping,rails}=data,gtfs=statePathways().nodes;
 assert.equal(new Set(Object.keys(mapping).map(id=>gtfs.get(id).position.join(','))).size,1);
 assert.equal(rails[mapping['70022'].rail].layer,-3);
 assert.equal(rails[mapping['70023'].rail].layer,-4);
 assert.equal(rails[mapping['70041'].rail].layer,-2);
 assert.equal(rails[mapping['70042'].rail].layer,-2);
 assert(Object.values(rails).every(r=>!('height' in r)&&r.coords.every(p=>p.length===2)));
});

import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import network from '../data/network.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {makeStateFittedRail,stateRailSide,STATE_RENDERED_RAIL_HEIGHTS} from '../src/state-rail-registration.js';
test('isolated State re-registration preserves adjacent berths, direction and vertical clearance',()=>{
 const model=new Map();
 for(const p of network.paths.filter(p=>p.primary&&['Orange','Blue'].includes(p.route))){
  const original=createMetricFrame(p,terrain,alignment),s=original.path.stops.find(x=>x.parentId==='place-state');
  const next=makeStateFittedRail(original,s.id),q=next.point(next.berth);
  assert.equal(next.audits.length,0,JSON.stringify(next.audits.slice(0,3)));
  assert.equal(next.placed,true);
  assert(Math.abs(q.y-next.registration.railDeck)<.005,s.id);
  assert(Math.hypot(q.x-next.registration.berth[0],q.z-next.registration.berth[1])<2,s.id);
  assert(next.entranceRange[1]-next.entranceRange[0]>(p.route==='Orange'?120:90));
  for(const other of original.path.stops.filter(x=>x.id!==s.id)){
   assert(next.point(other.d).distanceTo(original.point(other.d))<.002,other.name);
  }
  const delta=next.point(next.berth+1).sub(q),sign=Math.sign(next.registration.axis===0?delta.x:delta.z);
  assert.notEqual(stateRailSide(s.id,sign),0);
  model.set(s.id,next);
 }
 const blue=STATE_RENDERED_RAIL_HEIGHTS.blue,under=STATE_RENDERED_RAIL_HEIGHTS.forest,low=STATE_RENDERED_RAIL_HEIGHTS.oak;
 assert(blue-under>2.8&&low<under);
 assert.equal(model.size,4);
 assert(Math.abs(model.get('70041').registration.railDeck-model.get('70042').registration.railDeck)<1e-7);
 // Main garage-style models in the existing game remain inherited until a
 // rail-grade, collision, lighting and in-game boarding pass uses this adapter.
 assert(model.get('70022').entranceRange[0]>9350);
});

import {makeStateMetricStudy,stateMetricGeometryAudit} from '../src/state-rail-metric.js';
test('State metric chainage keeps a half metre of movement and live feed address round trips without claiming a safe boarding seam',()=>{
 const R=1.481;
 for(const n of network.paths.filter(t=>t.primary&&['Orange','Blue'].includes(t.route))){
  const base=createMetricFrame(n,terrain,alignment),stop=base.path.stops.find(s=>s.parentId==='place-state'),sim=makeStateMetricStudy(base,stop.id);
  const s=sim.path.stops.find(s=>s.id===stop.id),q=sim.point(s.d,s.side*R),r=sim.registration;
  assert.equal(sim.deployable,false,stop.id+' independently verify platform curb before gameplay');
  assert(sim.shore.min!==null&&sim.shore.max-sim.shore.min>1.75,stop.id+' mapped platform should be visible');
  const nose=sim.point(s.d);
  assert(Math.abs(q.y-(r.platformY-1.145))<.004);
  assert(Math.abs(1.481-nose.distanceTo(q))<.00001);
  for(let d=0;d<n.length;d+=47.625)assert(Math.abs(sim.toNative(sim.fromNative(d))-d)<.00002,stop.id);
  assert(sim.path.stops.every((s,i)=>i===0||s.d>sim.path.stops[i-1].d));
  assert(sim.path.sections.every((s,i)=>i===0||Math.abs(s.start-sim.path.sections[i-1].end)<.002));
  const audit=stateMetricGeometryAudit(sim,base);
  assert(audit.nearBerthStepError<.00025&&audit.neighborOffset<.00002&&audit.yawRate<.027&&audit.edgeGrade<.042,JSON.stringify(audit));
 }
});
