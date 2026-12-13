import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {stationVisits} from '../src/station-visits.js';
import {availableVisits,visitApproach} from '../src/visit-approach.js';
import {BODY,doorways,Traveler} from '../src/walking.js';
import {chooseFleet,FLEET} from '../src/trainSpec.js';

const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const network=data('network'),terrain=data('city-terrain'),alignment=data('transit-rail');
const pathWith=id=>network.paths.find(p=>p.id===id);
const setup=(path,stop)=>{
 const frame=createFrame(path,terrain,alignment);
 const nav=platformNavigation({route:path.route,frame,stop,type:sectionAt(path,stop.d).type});
 const p=FLEET[chooseFleet(path.route)];
 const train={total:p.cars*p.length,cars:Array.from({length:p.cars},()=>({profile:p,length:p.length}))};
 return {nav,doors:doorways({d:stop.d,train,nav,side:stop.side})};
};
const rider=(door,stop,nav)=>Object.assign(new Traveler(),door.landing,{location:'platform',station:stop,nav});

test('all 348 distinct visits have a clear approach from a modeled door on the correct side',()=>{
 const visited=new Set(),checkedGeometry=new Set();
 // Keep the regular test quick; the manual metric-frame audit separately covers
 // every door of the representative consist on every modeled route shape.
 for(const path of network.paths)for(const stop of path.stops){
  const options=stationVisits(path,stop);
  if(!options.length||options.every(v=>visited.has(v.id)))continue;
  const {nav,doors}=setup(path,stop);
  for(const side of nav.sides){
   const door=doors.filter(d=>d.side===side).sort((a,b)=>Math.abs(a.d-stop.d)-Math.abs(b.d-stop.d))[0];
   assert.ok(door,path.id+' '+stop.name+' '+side+' no actual door');
   const a=rider(door,stop,nav),available=availableVisits(path,stop,a);
   assert.ok(available.length);
   assert.equal(new Set(available.map(v=>v.entrance.id)).size,available.length);
   for(const option of available){
    const r=visitApproach(option,a);
    assert.ok(r,option.id);
    assert.equal(r.landing.side,side);
    assert.ok(nav.canStand(r.landing.d,r.landing.x,{side,radius:BODY}));
    visited.add(option.id);
   }
   for(const other of options.filter(o=>o.sourceDeck&&o.sourceDeck!==(side<0?'center':'outer')))
    assert.equal(visitApproach(other,a),null,other.id);
   checkedGeometry.add(stop.id+'/'+side);
  }
 }
 assert.equal(visited.size,348);
 assert.equal(checkedGeometry.size,177);
});

test('Park Red and eastbound Green use separate deck entrances; stale side selections fail',()=>{
 const cases=[
  ['Red-1-0','70075','pktrm-008','pktrm-003'],
  ['Red-1-1','70076','pktrm-031','pktrm-026'],
  ['Green-D-855-1','70200','pktrm-106','pktrm-105']
 ];
 for(const [id,child,center,outer] of cases){
  const path=pathWith(id),stop=path.stops.find(s=>s.id===child),{nav,doors}=setup(path,stop);
  for(const [side,edge,deck] of [[-1,center,'center'],[1,outer,'outer']]){
   const a=rider(doors.find(d=>d.side===side),stop,nav);
   const option=availableVisits(path,stop,a).find(v=>v.entrance.id==='door-pktrm-tremontw');
   assert.equal(option.sourceDeck,deck);
   assert.equal(option.steps[0].id,edge);
   assert.ok(visitApproach(option,a));
   const start=rider(doors.find(d=>d.side===-side),stop,nav);
   assert.equal(visitApproach(option,start),null);
  }
 }
});

test('existing walking physics reaches the landing without leaving deck and allows unassisted return',()=>{
 for(const [id,child,side] of [
  ['Red-1-0','70075',-1],['Red-1-1','70076',1],['Red-1-1','70061',-1],
  ['Green-D-855-1','70200',1],['Green-D-855-1','70164',1],
  ['Green-E-886-1','70501',-1]
 ]){
  const path=pathWith(id),stop=path.stops.find(s=>s.id===child);
  if(!stop)throw Error('missing fixture: '+id+' '+child);
  const {nav,doors}=setup(path,stop);
  assert.ok(nav.sides.includes(side),'actual side: '+stop.name+' '+nav.sides);
  const a=rider(doors.find(d=>d.side===side),stop,nav),original={d:a.d,x:a.x,y:a.y,side};
  const option=availableVisits(path,stop,a)[0],r=visitApproach(option,a);
  assert.ok(r,option?.id);
  const walk=(route,target)=>{
   a.target={islandWalk:true,door:{side:-side},path:route.map(p=>({...p}))};
   for(let i=0;i<1800&&a.target;i++){
    const result=a.go(.085);
    assert.notEqual(result.outcome?.kind,'blocked',stop.name);
    assert.ok(nav.canStand(a.d,a.x,{side,radius:BODY}));
   }
   assert.ok(Math.hypot(a.d-target.d,a.x-target.x)<.07,stop.name);
  };
  walk(r.path,r.landing);
  walk([original,...r.path.slice(0,-1)].reverse(),original);
 }
});


test('the occupied position is rechecked, and a direction override cannot bridge platforms',()=>{
 const source=pathWith('Red-1-0'),opposed=pathWith('Red-1-1');
 const park=source.stops.find(s=>s.id==='70075'),other=opposed.stops.find(s=>s.id==='70076');
 const {nav,doors}=setup(source,park),center=rider(doors.find(d=>d.side===-1),park,nav),
  outer=rider(doors.find(d=>d.side===1),park,nav);
 const opposite=availableVisits(opposed,other,center)[0];
 assert.equal(opposite.sourceDeck,'center');
 assert.equal(visitApproach(opposite,center),null);
 assert.ok(visitApproach(opposite,center,{stop:other}));
 assert.deepEqual(availableVisits(opposed,other,outer),[]);
 assert.equal(visitApproach(opposite,outer,{stop:other}),null);
 const own=availableVisits(source,park,outer)[0];
 assert.ok(visitApproach(own,outer));
 // The previously valid menu selection cannot start from a track-side
 // position or while already crossing a train door.
 assert.equal(visitApproach(own,{...outer,x:0,outside:true}),null);
 assert.equal(visitApproach(own,{...outer,cross:{},outside:true}),null);
 const kendall=source.stops.find(s=>s.id==='70071'),otherKendall=opposed.stops.find(s=>s.id==='70072');
 const k=setup(source,kendall);
 assert.deepEqual(availableVisits(opposed,otherKendall,rider(k.doors[0],kendall,k.nav)),[]);
});
