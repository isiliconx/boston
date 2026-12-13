import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {transferOptions} from '../src/interchanges.js';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url),'utf8'));
const network=read('network.json'),schedule=read('transit-schedule.json');
const path=id=>network.paths.find(p=>p.id===id);

test('pathways and transit inputs are reduced from one agency snapshot',()=>{
 const hash='3e8bd50f47177308431f1fee9c646ba83a81a58600976ff359522a97101eb0ef';
 assert.equal(network.source.sha256,hash);
 assert.equal(schedule.source.sha256,hash);
});
const check=(pathId,stopId,flags)=>{
 const p=path(pathId),stop=p.stops.find(s=>s.id===stopId);
 assert.ok(stop,pathId+'/'+stopId);
 return transferOptions(network,p,stop,flags);
};
const find=(options,route,headsign)=>options.find(o=>o.route===route&&o.headsign===headsign);

test('both Red directions reach every Park Street Green branch at its official platform',()=>{
 for(const [source,id] of [['Red-1-0','70075'],['Red-3-1','70076']]){
   const options=check(source,id);
   for(const [branch,destination,stopId] of [
    ['B','Boston College','70196'],['C','Cleveland Circle','70197'],
    ['D','Riverside','70198'],['E','Heath Street','70199'],
   ]){
    const o=find(options,'Green-'+branch,destination);
    assert.equal(o.stop.id,stopId);
    assert.equal(o.kind,'line');
    assert.equal(o.direction,0);
    assert.equal(o.levelIndex,-1);
    assert.equal(o.fromLevelIndex,-2);
    assert.equal(o.platformKey,stopId);
    assert.equal(o.via,null);
    assert.ok(o.pathways.some(p=>p.id==='pktrm-074'&&p.stairCount===21));
    assert.ok(schedule.groups.some(g=>o.pathIds.includes(g.pathId)));
   }
   const east=[['B','Government Center'],['C','Government Center'],['D','Union Square'],['E','Medford/Tufts']];
   for(const [branch,destination] of east){
    const o=find(options,'Green-'+branch,destination);
    assert.equal(o.platformKey,'70200');
    assert.equal(o.direction,1);
    assert.ok(o.pathways.some(p=>p.id==='pktrm-072'));
   }
 }
});

test('shared Park Street northbound platform stays put when selecting another branch',()=>{
 const o=find(check('Green-D-855-1','70200'),'Green-E','Medford/Tufts');
 assert.equal(o.kind,'branch');
 assert.equal(o.access,'same-platform');
 assert.equal(o.walkSeconds,0);
 assert.deepEqual(o.pathways,[]);
 assert.equal(o.stop.id,'70200');
 assert.equal(o.path.id,'Green-E-886-1');
 assert.ok(!o.pathIds.includes('Green-E-C1-1'));
});

test('the Winter Street Concourse reaches actual adjacent-station platforms, not State or Blue',()=>{
 const p=check('Red-1-0','70075');
 for(const destination of ['Forest Hills','Oak Grove']){
  const o=find(p,'Orange',destination);
  assert.equal(o.station,'Downtown Crossing');
  assert.equal(o.via,'Winter Street Concourse');
  assert.ok(o.pathways.some(e=>e.id==='dwnxg-385'&&e.distanceMeters===142.34));
  assert.ok(o.pathways.every(e=>e.mode<6));
 }
 assert.ok(!p.some(o=>o.route==='Blue'));
 const d=check('Orange-3-1','70021');
 assert.equal(find(d,'Green-B','Boston College').station,'Park Street');
 assert.ok(find(d,'Green-B','Boston College').pathways.some(e=>e.id==='dwnxg-386'));
 assert.equal(find(d,'Red','Alewife').station,'Downtown Crossing');
});

test('documented rail interchanges keep station depths, destinations and directional tracks separate',()=>{
 const state=find(check('Blue-6-1','70042'),'Orange','Oak Grove');
 assert.equal(state.station,'State');assert.equal(state.fromLevelIndex,-1);assert.equal(state.levelIndex,-2);
 const gov=find(check('Green-D-855-1','70201'),'Blue','Wonderland');
 assert.equal(gov.station,'Government Center');assert.equal(gov.fromLevelIndex,-1);assert.equal(gov.levelIndex,-2);
 const hay=find(check('Orange-3-0','70024'),'Green-E','Heath Street');
 assert.equal(hay.station,'Haymarket');assert.equal(hay.stop.id,'70204');
 const north=find(check('Orange-3-0','70026'),'Green-D','Riverside');
 assert.equal(north.station,'North Station');assert.equal(north.walkSeconds,12);
 assert.deepEqual(north.pathways.map(p=>p.id),['north-228']);
 const jfk=find(check('Red-3-0','70095'),'Red','Ashmont');
 assert.equal(jfk.kind,'branch');assert.equal(jfk.stop.id,'70085');
 assert.ok(jfk.pathways.length>1);assert.notEqual(jfk.access,'island');
 const alewife=find(check('Red-3-0','70095'),'Red','Alewife');
 assert.equal(alewife.stop.id,'70096'); // shortest of the two equivalent departures
});

test('Ashmont has an official free-transfer pathway, not a fictional cross-platform island',()=>{
 const toTrolley=find(check('Red-1-0','70093'),'Mattapan','Mattapan');
 assert.equal(toTrolley.levelIndex,0);assert.equal(toTrolley.stop.id,'70261');
 assert.equal(toTrolley.via,'Mattapan Line lobby');assert.ok(toTrolley.pathways.every(e=>e.mode<6));
 const back=find(check('Mattapan-_-1','70261'),'Red','Alewife');
 assert.equal(back.access,'fare-gate');assert.equal(back.stop.id,'70094');
 assert.ok(back.pathways.some(e=>e.id==='asmnl-022'&&e.mode===6));
 assert.ok(!find(check('Red-1-0','70093'),'Red','Alewife'));
 assert.ok(!find(check('Mattapan-_-1','70261',{allowFareGate:false}),'Red','Alewife'));
});

test('side-platform returns require an official path while audited islands preserve I',()=>{
 assert.ok(find(check('Red-1-0','70073'),'Red','Alewife'));
 assert.ok(find(check('Red-1-0','70091'),'Red','Alewife'));
 for(const [p,s] of [['Red-1-0','70071'],['Red-1-0','70069'],['Orange-3-0','70018'],['Green-B-812-0','70155'],['Green-B-812-0','70159'],['Green-B-812-0','70135']]){
  assert.ok(check(p,s).every(o=>o.kind!=='reverse'),p+'/'+s);
 }
 for(const id of ['70278','70034']){
  const o=find(check('Orange-3-0',id),'Orange','Oak Grove');
  assert.equal(o.access,'island');assert.equal(o.kind,'reverse');
  assert.equal(find(check('Orange-3-0',id,{islandReady:false}),'Orange','Oak Grove').access,'passage');
 }
 assert.notEqual(find(check('Red-1-0','70063'),'Red','Alewife').access,'island');
 assert.ok(!check('Green-D-855-0','70175').some(o=>o.route==='Green-C')); // Reservoir ≠ Cleveland Circle
});

test('all options use native network references and reject invalid source stops and alighting-only endpoints',()=>{
 for(const p of network.paths){
  for(const s of p.stops){
   const options=transferOptions(network,p,s);
   assert.equal(new Set(options.map(o=>o.id)).size,options.length);
   for(const o of options){
    assert.strictEqual(o.from,s);
    assert.strictEqual(o.path,path(o.path.id));
    assert.strictEqual(o.stop,o.path.stops[o.index]);
    assert.ok(o.index>=0&&o.index<o.path.stops.length-1);
    assert.equal(o.route,o.path.route);
    assert.equal(o.stop.id,o.platformKey);
    assert.ok(!o.pathways.some(e=>e.mode===7||e.mode===6&&e.id!=='asmnl-022'));
   }
  }
 }
 assert.deepEqual(transferOptions(network,path('Red-1-0'),{id:'70076',parentId:'place-pktrm'}),[]);
 const same=check('Green-B-812-1','70201').find(o=>o.path.id==='Green-B-812-1');
 assert.equal(same,undefined);
});

test('variant destinations stay distinct while aliases collapse deterministically',()=>{
 const p=check('Red-1-0','70075');
 const b=p.filter(o=>o.route==='Green-B'&&o.headsign==='Boston College');
 assert.equal(b.length,1);
 assert.deepEqual(b[0].pathIds,['Green-B-812-0','Green-B-816-0']);
 assert.ok(find(p,'Green-B','Medford/Tufts'));
 const n={...network,paths:[...network.paths].reverse()};
 const source=path('Red-1-0'),stop=source.stops.find(s=>s.id==='70075');
 assert.deepEqual(transferOptions(n,source,stop).map(o=>o.id),p.map(o=>o.id));
 assert.ok(!check('Red-1-0','70075',{includeVariants:false}).some(o=>o.route==='Green-B'&&o.headsign==='Medford/Tufts'));
 const constrained=check('Red-1-0','70075',{pathAvailable:p=>p.id==='Green-E-886-0'});
 assert.deepEqual(constrained.map(o=>o.route),['Green-E']);
});
