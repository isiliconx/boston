import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import net from '../data/network.json' with {type:'json'};
import visit from '../data/station-visits.json' with {type:'json'};
import {transferOptions} from '../src/interchanges.js';
import {makeHallProfile} from '../src/interchange-hall-profile.js';
import {createInterchangeHall} from '../src/interchange-hall.js';
import {makeHallCrowdWalk,hallTreadY} from '../src/interchange-hall-crowd.js';

const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<=eps, a+' differs from '+b);
function paths(islandReady=true){
 const inventory=new Map();
 for(const path of net.paths){
  if(!path.primary)continue;
  for(const stop of path.stops)for(const option of transferOptions(net,path,stop,{islandReady})){
   const key=stop.id+'/'+option.stop.id;
   if(!inventory.has(key))inventory.set(key,{from:{path,stop},option});
  }
 }
 return inventory;
}
const all=paths(), profileOf=key=>{
 const args=all.get(key);assert(args,key);
 return makeHallProfile(args.from,args.option);
};
const stairSummary=profile=>{
 const result=[];
 for(const {edge,risers,stairReference} of profile.flights){
  const key=stairReference??edge?.id;
  if(result.at(-1)?.[0]===key)result.at(-1)[1]+=risers;
  else result.push([key,risers]);
 }
 return result;
};

test('Harvard and Porter map opposite signed steps to the independently modeled deck spacings',()=>{
 for(const [route,id,count] of [
  ['70067/70068','harsq-135',28],['70068/70067','harsq-131',-28],
  ['70066/70065','portr-046',22],['70065/70066','portr-043',-22]
 ]){
  const profile=profileOf(route);
  assert.deepEqual(stairSummary(profile),[[id,count]]);
  close(profile.yB-profile.yA,count*.171);
  assert(profile.flights.every(f=>Math.sign(profile.floor(f.end)-profile.floor(f.start))===Math.sign(count)));
  if(id.startsWith('portr')){
   assert.equal(visit.edges[id][4],count);
   assert(profile.flights.every(f=>f.estimated&&f.edge.mode!==2),'walking adaptation is distinct from the selected GTFS lift');
  }
 }
});

test('Winter Street retains four separate signed edges rather than one rounded dip',()=>{
 const key='70021/70196',profile=profileOf(key);
 assert.deepEqual(stairSummary(profile),[
  ['dwnxg-358',-35],['dwnxg-352',34],['pktrm-093',-20],['pktrm-074',21]
 ]);
 assert(profile.flights.length>=4);
 close(profile.yA,profile.yB);
 assert(Math.min(...profile.flights.map(f=>profile.floor(f.end)))<-5);
 assert(profile.length>58);
 for(const f of profile.flights){
  assert(profile.stairAt((f.start+f.end)*.5));
  close(f.end-f.start,f.count*.302);
 }
});

test('all counted pathway edges keep signed integer totals, level landings, continuous motion and straight portal tangents',()=>{
 let sampled=0,counted=0;
 // Keep the complete stair inventory even when the normal route is a
 // direct walk across an island. Neither path can discard a recorded step.
 const inventory=paths(false);
 assert.deepEqual([...inventory.keys()].sort(),[...all.keys()].sort());
 for(const [key,{from,option}] of inventory){
  if(all.get(key).option.access==='island')assert(!option.pathways.some(q=>q.mode===2&&q.stairCount),key);
  if(['island','same-platform','along-platform'].includes(option.access))continue;
  sampled++;
  const prof=makeHallProfile(from,option);
  for(const q of option.pathways){
   if(q.mode!==2||!q.stairCount)continue;
   counted+=Math.abs(q.stairCount);
   assert.equal(prof.flights.filter(f=>f.edge===q).reduce((total,f)=>total+f.risers,0),q.stairCount,key+' '+q.id);
  }
  close(prof.axes(0).dx,0);close(prof.axes(prof.limit).dx,0);
  close(prof.floor(0),prof.yA);close(prof.floor(prof.limit),prof.yB);
  close(prof.at(0),0);close(prof.at(1),prof.limit);
  assert(prof.length>=prof.limit&&prof.length<150,key+' envelope');
  for(let i=1;i<=100;i++){
   const a=prof.at((i-1)/100),b=prof.at(i/100);
   assert(b>a&&Math.hypot(prof.axes(b).x-prof.axes(a).x,b-a,prof.eye(b)-prof.eye(a))<=prof.length*.011,key+' overrun');
   assert(prof.hallWidth(b)>=1.35&&prof.headroom(b)>=2.6,key+' clearance');
  }
  for(const start of prof.breaks){
   close(prof.floor(start-.0001),prof.floor(start+.0001),.00015);
  }
 }
 assert.equal(sampled,275);assert.equal(counted,6891);
 console.log(sampled+' paired approaches; '+counted+' recorded risers retained.');
});

test('State and Hynes get real treads and planted commuter feet on every flight',()=>{
 for(const key of ['70041/70042','70153/70152']){
  const args=all.get(key),path=makeHallProfile(args.from,args.option),hall=createInterchangeHall({...args,quality:'low'});
  try{
   hall.scene.updateMatrixWorld(true);
   const steps=path.flights.reduce((sum,f)=>sum+f.count,0);
   assert(path.flights.length>2);
   for(const dir of [-1,1]){
    const walker=makeHallCrowdWalk(path,dir);
    assert.equal(walker.contacts.filter(c=>c.tread).length,steps);
   }
   for(const {start,end,count} of path.flights){
    for(let i=0;i<count;i++){
     const s=start+(end-start)*(i+.5)/count, y=hallTreadY(path,s);
     const meshHits=new Raycaster(new Vector3(path.axes(s).x,y+.34,-s),new Vector3(0,-1,0),.001,.40)
      .intersectObjects(hall.scene.children,true);
     assert(meshHits.some(hit=>Math.abs(hit.point.y-y)<.025),key+' missing tread at '+s);
    }
   }
  }finally{hall.dispose()}
 }
});

test('an unspecified lift core gets a compact estimate, while an identified ramp does not gain treads',()=>{
 const core=profileOf('70027/70206');
 assert(core.flights.some(f=>f.estimated&&f.edge.mode!==2));
 assert(core.length<51);
 const from={path:{route:'Red'},stop:{name:'A',parentId:'a'},levelIndex:-2};
 const edge={id:'real-slope',mode:1,levelIndex:-1,ramp:{maxSlope:.065}};
 const ramp=makeHallProfile(from,{path:{route:'Red'},stop:from.stop,levelIndex:-1,pathways:[edge]});
 assert.equal(ramp.flights.length,0);
 const incline=ramp.pieces.find(p=>p.edge===edge);
 assert(incline&&incline.yB>incline.yA);
 assert((incline.yB-incline.yA)/(incline.end-incline.start)<=.0650001);
});
