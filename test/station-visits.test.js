import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {stationVisits,STATION_VISIT_SOURCE} from '../src/station-visits.js';
import graph from '../data/station-visits.json' with {type:'json'};
const network=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url),'utf8'));
const byId=id=>network.paths.find(p=>p.id===id);
const opts=(pathId,child)=>{
 const path=byId(pathId),stop=path.stops.find(s=>s.id===child);
 assert.ok(stop,pathId+'/'+child);return stationVisits(path,stop);
};

test('the station-visit graph uses the same official GTFS archive as the service network',()=>{
 assert.equal(STATION_VISIT_SOURCE.sha256,network.source.sha256);
 assert.equal(STATION_VISIT_SOURCE.feed,network.source.version);
});

test('Park Street uses exact directional stairs to the Boston Common gate, not public stairs after it',()=>{
 const exit=(p,s,deck)=>opts(p,s).find(v=>v.threshold.gateId==='pktrm-433'&&v.sourceDeck===deck);
 const south=exit('Red-1-0','70075','outer'),north=exit('Red-1-1','70076','outer');
 const cs=exit('Red-1-0','70075','center'),cn=exit('Red-1-1','70076','center');
 assert.deepEqual([cs.steps[0].id,cn.steps[0].id],['pktrm-008','pktrm-031']);
 assert.equal(cs.steps[1].id,'pktrm-082');
 assert.deepEqual([cs.ascend,cn.ascend],[26,26]);
 assert.equal(south.entrance.id,'door-pktrm-tremontw');
 assert.match(south.title,/Exit 1.*Boston Common/);
 assert.deepEqual([south.ascend,north.ascend],[21,27]);
 assert.deepEqual([south.fromLevelIndex,south.levelIndex],[-2,-1]);
 assert.equal(south.threshold.paidSide,true);
 assert.deepEqual(south.steps.map(s=>s.id),['pktrm-003','pktrm-074','pktrm-458']);
 assert.ok(south.referenceBeyondThreshold.portalPathIds.length);
 assert.notEqual(south.entrance.id,south.threshold.id);
});

test('Kendall stays at platform level before separate directional gates; Harvard retains both vertical profiles',()=>{
 const south=opts('Red-1-0','70071'),north=opts('Red-1-1','70072');
 assert.deepEqual(south.map(v=>v.threshold.gateId),['knncl-038','knncl-036']);
 assert.deepEqual(north.map(v=>v.threshold.gateId),['knncl-042','knncl-040']);
 for(const v of [...south,...north]){
  assert.deepEqual([v.fromLevelIndex,v.levelIndex,v.ascend,v.descend],[-1,-1,0,0]);
  assert.ok(v.entrance.lat>42&&v.entrance.lon<-70);
 }
 const harvard=(id,child)=>opts(id,child).find(v=>v.threshold.gateId==='harsq-146');
 const hs=harvard('Red-1-0','70067'),hn=harvard('Red-1-1','70068');
 assert.deepEqual([hs.ascend,hn.ascend],[50,22]);
 assert.match(hs.entrance.name,/Harvard Yard/);
});

test('core transfer stations preserve verified paid lobby sequencing',()=>{
 const state=opts('Orange-3-1','70023').find(v=>v.entrance.id==='door-state-devonshire');
 assert.ok(state);assert.equal(state.ascend,41);assert.equal(state.fromLevelIndex,-2);
 const north=opts('Orange-3-0','70026').find(v=>v.threshold.gateId==='north-125');
 assert.ok(north);assert.equal(north.ascend,58);
 const government=opts('Blue-6-1','70040').find(v=>v.threshold.gateId==='gover-122');
 assert.ok(government);assert.equal(government.ascend,59);
 assert.ok(government.steps.some(s=>s.to.level==='Green Line platforms'));
 const downtown=opts('Red-1-0','70077');
 assert.ok(downtown.some(v=>v.entrance.id==='door-dwnxg-chauncy'));
 assert.ok(downtown.every(v=>v.stationId==='place-dwnxg'&&!v.steps.some(s=>/^dwnxg-38[56]$/.test(s.id))));
});

test('a mapped public staircase is allowed, but flat light-rail curb stops are not',()=>{
 const waban=opts('Green-D-855-1','70164').find(v=>v.entrance.name.includes('Beacon'));
 assert.ok(waban);assert.equal(waban.access,'public');assert.equal(waban.ascend,17);
 assert.equal(waban.entrance.id,waban.threshold.id);assert.equal(waban.threshold.paidSide,false);
 assert.deepEqual(opts('Green-B-812-0','70145'),[]); // BU Central median platform
 assert.deepEqual(opts('Green-C-832-0','70237'),[]); // Cleveland Circle surface stop
});

test('every itinerary is connected, physically reversible, and never crosses a gate or another station',()=>{
 const found=new Map();
 const allowed=new Set([1,2]);
 for(const path of network.paths)for(const stop of path.stops){
  for(const v of stationVisits(path,stop)){
   assert.equal(v.from,stop);
   assert.equal(v.steps[0].from.id,stop.id);
   assert.equal(v.steps.at(-1).to.id,v.threshold.id);
   assert.equal(v.returnSteps.at(-1).to.id,stop.id);
   assert.equal(v.steps.length,v.returnSteps.length);
   assert.ok(v.walkSeconds>0&&v.returnSeconds>0);
   assert.ok(Number.isFinite(v.entrance.lat)&&Number.isFinite(v.entrance.lon));
   assert.equal(v.entrance.locationType,'2');
   assert.equal(v.stationId,stop.parentId);
   for(const [i,out] of v.steps.entries()){
    const back=v.returnSteps.at(-i-1);
    if(i)assert.equal(v.steps[i-1].to.id,out.from.id);
    assert.ok(allowed.has(out.mode));
    assert.equal(back.mode,out.mode);
    assert.equal(out.reverseId,back.id);
    assert.equal(back.reverseId,out.id);
    assert.equal(out.from.id,back.to.id);
    assert.equal(out.to.id,back.from.id);
    assert.equal(out.from.stationId,v.stationId);
    assert.equal(out.to.stationId,v.stationId);
    assert.doesNotMatch(back.sign??'',/^\s*(not an entrance|no entry|do not enter|exit[ -]only)\s*$/i);
    assert.doesNotMatch(out.from.name,/Unpaid side/i);
    if(v.access==='fare')assert.notEqual(out.to.id,v.entrance.id);
   }
   if(v.access==='fare'){
    const {gateId,portalPathIds}=v.referenceBeyondThreshold,gate=graph.edges[gateId];
    assert.equal(gate[2],7);
    assert.equal(gate[0],v.threshold.id);
    assert.equal(v.threshold.paidSide,true);
    assert.equal(gate[1],graph.edges[portalPathIds[0]][0]);
    assert.equal(graph.edges[portalPathIds.at(-1)][1],v.entrance.id);
    assert.ok(!v.steps.some(q=>q.id===gateId||portalPathIds.includes(q.id)));
    assert.equal(v.threshold.mode==='exit-only',/\bexit[ -]only\b/i.test(gate[5]+' '+(gate[6]??'')+' '+v.threshold.name));
    for(const [i,id] of portalPathIds.entries()){
     const [from,to,mode]=graph.edges[id];
     assert.ok(allowed.has(mode));
     assert.equal(graph.nodes[from][5],v.stationId);assert.equal(graph.nodes[to][5],v.stationId);
     assert.equal(from,i?graph.edges[portalPathIds[i-1]][1]:gate[1]);
    }
   }else{
    assert.equal(v.threshold.mode,'public-threshold');assert.equal(v.threshold.id,v.entrance.id);
    assert.equal(v.threshold.paidSide,false);assert.equal(v.referenceBeyondThreshold,null);
   }
   found.set(v.id,v);
  }
 }
 assert.equal(found.size,348);
 assert.equal(new Set([...found.values()].map(v=>v.source.id+'/'+v.entrance.id)).size,333);
 assert.equal(new Set([...found.values()].map(v=>v.stationId)).size,80);
});

test('fabricated stop parent, route platform or unsupported doorway yields no station walk',()=>{
 const p=byId('Red-1-1'),prev=p.stops.find(s=>s.id==='70076');
 assert.deepEqual(stationVisits(p,{...prev,parentId:'place-dwnxg'}),[]);
 assert.deepEqual(stationVisits(p,{...prev,id:'70196'}),[]);
 assert.deepEqual(stationVisits(p,{...prev,id:'door-pktrm-tremontw'}),[]);
 assert.deepEqual(stationVisits(),[]);
});

test('portal exit numbers and really marked exit-only gates are distinct',()=>{
 const park=opts('Red-1-0','70075');
 const oneWay=park.find(v=>v.threshold.gateId==='pktrm-169');
 const ordinary=park.find(v=>v.threshold.gateId==='pktrm-183');
 assert.match(oneWay.title,/Exit 2/);
 assert.match(oneWay.threshold.label,/Exit 4 exit-only/);
 assert.equal(oneWay.threshold.mode,'exit-only');
 assert.equal(ordinary.threshold.mode,'fare-gate');
 assert.equal(ordinary.referenceBeyondThreshold.entryMapped,false);
 const north=opts('Orange-3-0','70026').find(v=>v.threshold.gateId==='north-125');
 assert.equal(north.threshold.mode,'fare-gate');
 assert.equal(north.referenceBeyondThreshold.entryMapped,false);
});


test('published ramp max grades retain their sign on the actual route and return',()=>{
 for(const [id,child,key,edge,sign] of [
  ['Red-1-0','70067','Harvard Square','harsq-121',1],
  ['Red-1-1','70068','Harvard Square','harsq-122',-1],
  ['Orange-3-1','70023','Congress St','state-244',1],
 ]){
  const visit=opts(id,child).find(v=>v.title.includes(key));
  const ramp=visit.steps.find(q=>q.id===edge);
  assert.equal(ramp.mode,1);
  assert.equal(ramp.stairCount,null);
  assert.deepEqual(ramp.ramp,{direction:sign>0?'up':'down',maxSlope:sign*.083});
  const back=visit.returnSteps.find(q=>q.id===ramp.reverseId);
  assert.deepEqual(back.ramp,{direction:sign>0?'down':'up',maxSlope:-sign*.083});
 }
 const kendall=opts('Red-1-0','70071');
 assert.ok(kendall.every(v=>v.steps.every(e=>e.ramp===null)));
});


test('Ashmont retains public trolley and paid Red departures, not the signed exit-only Red platform',()=>{
 assert.deepEqual(opts('Red-1-0','70093'),[]);
 const departure=opts('Red-1-1','70094');
 assert.ok(departure.length>0&&departure.every(v=>v.access==='fare'));
 const path=network.paths.find(p=>p.route==='Mattapan'&&p.stops.some(s=>s.id==='70261'));
 const trolley=opts(path.id,'70261');
 assert.ok(trolley.length>0&&trolley.every(v=>v.access==='public'));
});


test('mixed-use portal names allow only the four verified gates with a genuine public destination',()=>{
 const gated=[
  ['Red-3-0','70105','brntn-078','door-brntn-faregates',0,40,['brntn-044']],
  ['Orange-3-0','70032','welln-025','door-welln-busway',34,0,['welln-003','welln-018']],
  ['Orange-3-1','70033','welln-025','door-welln-busway',34,0,['welln-003','welln-018']],
  ['Orange-3-0','70030','sull-033','door-sull-main',30,0,['sull-030']],
  ['Orange-3-1','70031','sull-033','door-sull-main',30,0,['sull-030']],
  ['Green-D-855-0','70161','river-005','door-river-estairs',0,0,['river-006','river-012']],
  ['Green-D-855-1','70160','river-005','door-river-estairs',0,0,['river-006','river-012']]
 ];
 for(const [route,stop,gate,portal,ascend,descend,outside] of gated){
  const visits=opts(route,stop);
  assert.equal(visits.length,1,route+'/'+stop);
  const [v]=visits;
  assert.deepEqual([v.access,v.threshold.mode,v.threshold.paidSide],['fare','fare-gate',true]);
  assert.equal(v.threshold.gateId,gate);
  assert.equal(v.entrance.id,portal);
  assert.deepEqual(v.referenceBeyondThreshold.portalPathIds,outside);
  assert.deepEqual([v.ascend,v.descend],[ascend,descend]);
 }
 for(const [route,name] of [['Green-D-855-0','Woodland'],['Green-D-855-1','Woodland'],
  ['Green-E-886-0','East Somerville'],['Green-E-886-1','East Somerville']]){
  const path=byId(route);
  const stop=path.stops.find(s=>s.name===name);
  assert.ok(stop);
  assert.deepEqual(stationVisits(path,stop),[],name+' cannot gain a new path from a paid portal exception');
 }
});
