import {test} from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import visits from '../data/station-visits.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {LEVEL_DECKS,islandDatum,jfkDeck} from '../src/level-decks.js';
import {islandMatches,createIslandTransfer} from '../src/island.js';
import {transferOptions} from '../src/interchanges.js';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformHalfLength} from '../src/station-profiles.js';
import {platformNavigation} from '../src/station-navigation.js';
import {openingKey} from '../src/station-openings.js';
import {stationVisits} from '../src/station-visits.js';

const frames=new Map();
const get=(p,stop)=>{
 if(!frames.has(p.id))frames.set(p.id,createMetricFrame(p,terrain,alignment));
 const frame=frames.get(p.id),s=frame.path.stops.find(a=>a.id===stop.id);
 const nav=platformNavigation({frame,stop:s,route:p.route,type:sectionAt(frame.path,s.d).type});
 return {frame,stop:s,nav};
};

test('Ten audited islands preserve all services without twenty duplicate mouths',()=>{
 let decks=0, rerouted=0, exits=0;
 for(const [parent,rule] of Object.entries(LEVEL_DECKS).filter(([key])=>!['place-qamnl','place-qnctr','place-masta','place-bbsta','place-grnst','place-rcmnl'].includes(key)))for(const dir of [0,1]){
  const id=rule.stops[dir];
  const p=network.paths.find(p=>p.primary&&p.direction===dir&&p.stops.some(s=>s.id===id));
  const stop=p.stops.find(s=>s.id===id);
  assert.equal(stop.parentId,parent);
  assert.equal(visits.nodes[id][4],rule.level);
  const base=transferOptions(network,p,stop,{islandReady:false,sourceSide:-1});
  const shared=transferOptions(network,p,stop,{islandReady:true,sourceSide:-1});
  const keys=o=>o.map(x=>x.id).sort();
  assert.deepEqual(keys(base),keys(shared));
  const changed=shared.filter(o=>o.access==='island');
  assert.equal(changed.length,dir===1&&['Davis','Broadway'].includes(stop.name)?2:1);
  const a=get(p,stop);
  for(const o of changed){
   assert.equal(o.platformKey,rule.stops[1-dir]);
   assert.equal(o.route,p.route);
   assert.notEqual(o.direction,dir);
   const sameDeck=base.find(m=>m.id===o.id);
   assert.equal(sameDeck?.access,'passage');
   assert.ok(sameDeck.pathways.length);
   assert.ok(sameDeck.pathways.every(e=>e.mode===1&&!e.stairCount&&e.levelIndex===rule.level));
   const b=get(o.path,o.stop);
   const crossing=createIslandTransfer({fromFrame:a.frame,fromStop:a.stop,toFrame:b.frame,toStop:b.stop,sourceSide:-1});
   assert.ok(crossing,parent+'/'+dir+' '+o.path.id);
   assert.ok(crossing.forward.some(([lo,hi])=>hi-lo>=2));
   const obsolete=openingKey(sameDeck);
   assert.ok(!a.nav.portals.some(q=>q.key===obsolete||q.keys?.includes(obsolete)));
  }
  for(const v of stationVisits(p,stop)){
   exits++;
   const k=openingKey(v);
   assert.ok(a.nav.portals.some(q=>q.key===k||q.keys?.includes(k)),parent+' retained exit '+k);
  }
  rerouted+=changed.length;
  decks++;
 }
 assert.deepEqual([decks,rerouted,exits],[20,22,24]);
});

test('Unfitted hub paths and landside platforms retain their normal circulation',()=>{
 for(const [a,b] of [['70026','70206'],['70026','70027'],['70039','70040'],['70201','70202'],
   ['71151','70151'],['71150','70150'],['70083','70084'],['70095','70086']]){
  const p=network.paths.find(p=>p.primary&&p.stops.some(s=>s.id===a));
  const stop=p.stops.find(s=>s.id===a);
  assert.ok(!islandMatches(network,p,stop,{sourceSide:stop.side}).some(m=>m.stop.id===b),a+' and '+b);
  assert.ok(!transferOptions(network,p,stop,{sourceSide:stop.side}).some(o=>o.platformKey===b&&o.access==='island'));
 }
});

test('Local grade fits keep plan, distant terrain heights and other stations unchanged',()=>{
 let moved=0;
 for(const id of ['Red-3-0','Red-3-1','Red-1-0','Red-1-1','Orange-3-0','Orange-3-1']){
  const p=network.paths.find(p=>p.id===id);
  const fitted=createMetricFrame(p,terrain,alignment);
  const prior=createMetricFrame(p,terrain,alignment,{fitIslandDecks:false});
  const matched=fitted.path.stops.flatMap(stop=>{
   const datum=['place-jfk','place-qamnl','place-qnctr','place-bbsta','place-grnst','place-rcmnl'].includes(stop.parentId)?null:islandDatum(fitted.path,stop,sectionAt(fitted.path,stop.d).type);
   return datum?[{stop,datum,half:platformHalfLength(p.route,stop)}]:[];
  });
  assert.equal(matched.length,2);
  for(const {stop,datum,half} of matched){
   // The Jackson Oak Grove side is already inside the common height
   // envelope, but its distant tie hits the derivative budget. Leave it
   // alone and prove its opposite side rather than forcing a fit.
   const exact=id!=='Orange-3-1'||stop.id!=='70007';
   const tolerance=exact?.001:.085;
   assert.ok(Math.abs(fitted.point(stop.d).y-datum.y)<tolerance,id+' '+stop.name);
   if(exact)assert.ok(Math.abs(Math.tan(fitted.pitch(stop.d))-datum.slope)<.0001);
   for(let offset=-half;offset<=half;offset++){
    const d=stop.d+offset;
    assert.ok(Math.abs(fitted.point(d).y-(datum.y+datum.slope*offset))<tolerance,id+' '+stop.name);
    if(!exact)assert.equal(fitted.point(d).y,prior.point(d).y);
   }
  }
  for(let d=0;d<=fitted.lengthMeters;d+=1.3){
   const a=fitted.point(d),b=prior.point(d);
   assert.equal(a.x,b.x);
   assert.equal(a.z,b.z);
   const isLocal=matched.some(({stop,half})=>Math.abs(d-stop.d)<=half+50);
   const protectedHeight=['street','bridge','viaduct'].includes(sectionAt(fitted.path,d).type);
   const newer=fitted.path.stops.some(stop=>['place-jfk','place-qamnl','place-qnctr','place-bbsta','place-grnst','place-rcmnl'].includes(stop.parentId)&&Math.abs(d-stop.d)<151);
   if(newer)continue;
   if(!isLocal||protectedHeight)assert.equal(a.y,b.y,id+' '+d);
   else{
    assert.ok(Math.abs(a.y-b.y)<=.39);
    moved+=Number(Math.abs(a.y-b.y)>.01);
   }
  }
 }
 assert.ok(moved>800);
});


test('Community College adjusts only the local platform and companion track width',()=>{
 for(const dir of [0,1]){
  const p=network.paths.find(x=>x.id==='Orange-3-'+dir);
  const {frame,stop}=get(p,p.stops.find(x=>x.parentId==='place-ccmnl'));
  const prior=createMetricFrame(p,terrain,alignment,{fitIslandDecks:false});
  const opposite=createMetricFrame(network.paths.find(x=>x.id==='Orange-3-'+(1-dir)),terrain,alignment);
  const other=opposite.path.stops.find(s=>s.parentId===stop.parentId);
  const half=platformHalfLength(p.route,stop);
  assert.ok(Math.abs(frame.spacing(stop.d)-7.12)<1e-10);
  assert.ok(frame.point(stop.d).distanceTo(opposite.point(other.d))<frame.spacing(stop.d)+.03);
  for(let i=-Math.ceil(half)-10;i<=Math.ceil(half)+10;i++){
   const d=stop.d+i;
   assert.ok(frame.point(d).equals(prior.point(d)));
   assert.equal(frame.yaw(d),prior.yaw(d));
   assert.equal(frame.pitch(d),prior.pitch(d));
   if(Math.abs(i)>=half+1)assert.equal(frame.spacing(d),prior.spacing(d));
   else assert.ok(Math.abs(frame.spacing(d)-prior.spacing(d))<=.59);
  }
  for(const s of frame.path.stops)if(s.id!==stop.id&&!['place-masta','place-grnst','place-bbsta','place-rcmnl'].includes(s.parentId))assert.equal(frame.spacing(s.d),prior.spacing(s.d));
 }
});


test('New heavy-rail islands preserve pathways and board the two physical faces only',()=>{
 const ids=['70095','70096','70085','70086','70101','70102','70103','70104','70012','70013','70014','70015','70002','70003','70008','70009'];
 let exits=0,pairs=0;
 for(const id of ids){
  const p=network.paths.find(p=>p.primary&&p.stops.some(s=>s.id===id)),stop=p.stops.find(s=>s.id===id),a=get(p,stop);
  const rule=LEVEL_DECKS[stop.parentId]??jfkDeck(p,stop);
  assert.equal(visits.nodes[id][4],rule.level);
  const original=transferOptions(network,p,stop,{sourceSide:-1,islandReady:false});
  const updated=transferOptions(network,p,stop,{sourceSide:-1});
  assert.deepEqual(original.map(x=>x.id).sort(),updated.map(x=>x.id).sort());
  const target=updated.filter(x=>x.access==='island');
  assert.equal(target.length,1,id);
  assert.equal(target[0].stop.id,rule.stops[1-p.direction]);
  const b=get(target[0].path,target[0].stop);
  assert.ok(createIslandTransfer({fromFrame:a.frame,fromStop:a.stop,toFrame:b.frame,toStop:b.stop,sourceSide:-1}),id);
  for(const o of updated.filter(x=>x.stop.parentId===stop.parentId&&x.stop.id!==target[0].stop.id))assert.notEqual(o.access,'island');
  for(const v of stationVisits(p,stop)){
   const k=openingKey(v);
   assert.ok(a.nav.portals.some(o=>o.key===k||o.keys?.includes(k)),id+' missing exit '+k);
   exits++;
  }
  pairs++;
 }
 assert.ok(pairs===16&&exits>=15,[pairs,exits]);
});

test('New heavy-rail local fits obey measured movement, never raising the Back Bay tunnel',()=>{
 for(const prefix of ['Red-3','Red-1','Orange-3'])for(const dir of [0,1]){
  const p=network.paths.find(x=>x.id===prefix+'-'+dir);
  const a=createMetricFrame(p,terrain,alignment),b=createMetricFrame(p,terrain,alignment,{fitIslandDecks:false});
  const relevant=a.path.stops.filter(s=>['place-jfk','place-qamnl','place-qnctr','place-masta','place-bbsta','place-grnst','place-rcmnl'].includes(s.parentId));
  for(const s of relevant){
   const isTunnel=s.parentId==='place-bbsta';
   const limit=s.parentId==='place-masta'?0:s.parentId==='place-jfk'?.105:isTunnel?.43:.66;
   const tie=s.parentId==='place-grnst'?146:isTunnel?125:s.parentId==='place-jfk'?115:129;
   let changed=0;
   for(let j=-tie-3;j<=tie+3;j+=.25){
    const d=s.d+j,x=a.point(d),y=b.point(d),dy=x.y-y.y;
    assert.equal(x.x,y.x);assert.equal(x.z,y.z);
    assert.ok(Math.abs(dy)<=limit+1e-8,[s.name,dir,j,dy]);
    if(isTunnel)assert.ok(dy<=1e-8);
    if(Math.abs(j)>tie+1)assert.equal(x.y,y.y);
    if(Math.abs(dy)>.00001){
     assert.equal(sectionAt(a.path,d).type,isTunnel?'tunnel':'surface');
     assert.ok(Math.abs(a.point(d+.5).y-a.point(d-.5).y)<.025);
     changed++;
    }
   }
   assert.equal(changed>0,limit>0,s.name);
  }
 }
});
