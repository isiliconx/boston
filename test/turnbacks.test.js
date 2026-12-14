import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame,mapGeometry,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {RailScene} from '../src/railworks.js';
import {getTerrain} from '../src/city-terrain.js';
import {distanceMeters} from '../src/transit.js';

const loops=network.paths.filter(p=>p.turnback);
const frameFor=p=>createMetricFrame(p,terrain,alignment);
const length=points=>points.slice(1).reduce((d,p,k)=>d+distanceMeters(points[k],p),0);
const separation=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
test('two shared child stops, not a bogus duplicate: original markers and trip extents can be recovered',()=>{
 assert.equal(loops.length,7);
 for(const p of loops){
  const q=p.turnback,idx=q.departure?0:-1,stop=p.stops.at(idx),pcc=p.route==='Mattapan';
  assert.equal(stop.id,pcc?'70261':'70260');
  assert.equal(q.stopId,stop.id);
  assert.equal(q.departure,!!(p.direction!==Number(pcc)));
  assert.equal(stop.d,q.departure?0:p.length);
  assert.equal(stop.side,1);assert.equal(stop.parentId,pcc?'place-asmnl':'place-hsmnl');
  assert.deepEqual([stop.lon,stop.lat],pcc?[-71.063191,42.283768]:[-71.110252,42.328316]);
  const order=q.departure?p.points:p.points.slice().reverse();
  const old=q.priorTerminalPoints.concat(order.slice(q.replacedPointCount));
  assert(Math.abs(length(old)-q.priorLength)<.001,p.id);
  assert(Math.abs(length(p.points)-p.length)<.001,p.id);
  assert(Math.abs(mapGeometry(p).length-p.length)<.001);
  const profile=alignment.profiles[p.id],count=Math.ceil(p.length/profile.step)+1;
  for(const k of ['spacing','offsets','power','mask'])assert.equal(profile[k].length,count,p.id);
  assert(q.ways.includes(pcc?506118247:375343465));
  assert(!q.ways.includes(831542201),'the siding is not the passenger loop');
  if(pcc&&q.departure){
   const delta=p.length-(q.priorLength-q.priorD);
   assert(delta>91&&delta<94,'should restore the missing return arc');
  }
 }
});
test('the two directions share a real boarding tangent, height, side and furniture',t=>{
 const marks=new Map();
 let worst=0,angle=0;
 for(const p of loops){
  const f=frameFor(p),s=f.path.stops.at(p.turnback.departure?0:-1),d=s.d;
  const type=sectionAt(f.path,d).type,pcc=p.route==='Mattapan';
  assert.equal(type,pcc?'viaduct':'surface');
  const nav=platformNavigation({route:p.route,stop:s,type,frame:f});
  assert.deepEqual(nav.sides,[1]);assert(!nav.sample(d,'opposite'));
  if(pcc){
   const v=f.point(d);
   assert(v.y-getTerrain(terrain,v.x,v.z)>4);
   const cols=nav.obstructions.filter(q=>q.kind==='canopy column');
   assert.equal(cols.length,5);
   for(const c of cols){
    const x=(c.maxX+c.minX)*.5,stationD=(c.maxD+c.minD)*.5;
    assert(x>nav.sample(stationD,1).edge+1.9);
   }
  }
  const refs=marks.get(s.id)??[];
  for(const other of refs)for(let i=-nav.length*.5;i<=nav.length*.5;i+=.25){
    worst=Math.max(worst,f.point(d+i).distanceTo(other.f.point(other.d+i)));
    angle=Math.max(angle,separation(f.yaw(d+i),other.f.yaw(other.d+i)));
  }
  refs.push({d,f});marks.set(s.id,refs);
 }
 assert.equal(marks.get('70261').length,2);assert.equal(marks.get('70260').length,5);
 // Two-metre convolution samples can differ in phase on the arrival and
 // departure. Bound the resulting edge error to 30 mm across the full deck.
 assert(worst<.030,'deck spread '+worst);assert(angle<.008,'angle spread '+angle);
 t.diagnostic('Worst 3D deck disagreement, every 25 cm: '+(worst*1000).toFixed(2)+' mm');
});
test('the non-revenue arm joins the opposing stem in three dimensions, with no crossing chord or phantom pair',t=>{
 let error=0,checks=0,minGap=Infinity;
 for(const p of loops){
  const f=frameFor(p),{spur,stem}=f.returnSeam,first=p.turnback.departure;
  const a=first?f.terminalTrackStart:f.terminalExitStart,z=first?f.terminalJoin:f.trackDrawEnd;
  assert(Number.isFinite(a)&&z-a>240);
  assert(first?spur<0&&stem>100:spur>f.path.length&&stem<f.path.length-83);
  error=Math.max(error,f.point(spur).distanceTo(f.point(stem,-f.spacing(stem))));
  const scene=new RailScene(null,f.path,f,'low');
  const rails=scene.chunks.filter(c=>c.kind==='rail');
  const boundary=first?Math.min(...rails.map(c=>c.a)):Math.max(...rails.map(c=>c.b));
  assert(Math.abs(boundary-spur)<.001);
  assert(rails.some(c=>Math.abs(c.a-stem)<.001)&&rails.some(c=>Math.abs(c.b-stem)<.001));
  const samples=[];
  for(let d=a;d<z;d+=.5){
    const v=f.point(d);
    assert(Math.abs(v.distanceTo(f.point(d+.5))-.5)<.003);
    assert(Math.abs(f.pitch(d))<.045);
    assert(Math.abs(f.curve(d))<.065);
    for(const [s,x] of samples)if(d-s>49)minGap=Math.min(minGap,v.distanceTo(x));
    samples.push([d,v]);checks++;
  }
 }
 assert(error<.002,'unmatched rail heads '+error);
 assert(minGap>3.79,'moving limbs too close '+minGap);
 t.diagnostic(checks+' rail samples, max join '+(error*1000).toFixed(2)+' mm; arm separation ≥ '+minGap.toFixed(2)+' m');
});
