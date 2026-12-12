import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {FLEET} from '../src/trainSpec.js';
import {Traveler,doorways,BODY} from '../src/walking.js';
import {prepareIsland,routeAcross,farSide,returnDoors,returnCrossing} from '../src/island-journey.js';
import {PlatformService,boardRun} from '../src/platform-service.js';

const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const network=data('network'),terrain=data('city-terrain'),alignment=data('transit-rail'),service=new PlatformService({network,alignment});
const train=()=>{
 const p=FLEET.orange,cars=Array.from({length:p.cars},(_,i)=>({profile:p,length:p.length,serial:String(1400+i)}));
 return {cars,total:p.cars*p.length,passenger:{x:0,z:3.55}};
};
const now0=Math.floor(Date.now()/1000);
function fixture(name,dir){
 const orig=network.paths.find(p=>p.id==='Orange-3-'+dir),frame=createMetricFrame(orig,terrain,alignment);
 const path=frame.path,stop=path.stops.find(s=>s.name===name);
 const nav=platformNavigation({route:path.route,stop,type:'surface',frame});
 const run={frame,path,stop,live:true,vehicle:{id:'source',tripId:'out'},light:false};
 const island=prepareIsland({network,service,run,stop,sourceNav:nav,mode:'live',now:now0,scheduleNow:now0,terrain,alignment});
 const A=train(),B=train();
 const own={train:A,stop,d:stop.d,nav,side:-1,speed:0,door:1,valid:true};
 const ready={train:B,d:island.stop.d,stop:island.stop,nav,side:-1,speed:0,door:1,valid:true,source:'incoming',island:true,
   preparedDoors:returnDoors(island,B),crossPath:(...args)=>returnCrossing(island,...args)};
 return {A,B,nav,stop,own,island,ready};
}
function walk(player,until,{check=true,steps=2300}={}){
 let pan=0;
 for(let i=0;i<steps;i++){
  const q=player.go(.041,{pan});pan=q.pan;
  if(check&&player.outside&&!player.cross)assert.ok(player.nav.canStand(player.d,player.x,{radius:BODY,side:-1}));
  if(q.outcome){
   assert.equal(q.outcome.kind,until,'requested '+until);
   return q.outcome;
  }
 }
 throw Error('Timed out at '+[player.x,player.d]);
}

for(const name of ['Assembly','Malden Center'])for(const dir of [0,1]){
 test(name+' / '+dir+': walk the actual island, board through a mapped door and change direction',()=>{
  const {A,B,nav,own,island,ready}=fixture(name,dir);
  assert.ok(ready.preparedDoors.length>=2);
  for(const i of [0,2,3,5]){
   const a=new Traveler();a.stand(A,i);a.sync(own);
   assert.equal(a.interact(),'crossing');
   a.accept(walk(a,'alight'));
   assert.ok(!farSide(island,a));
   const path=routeAcross(island,a,true);
   assert.ok(path?.length,'route from car '+i);
   a.target={islandWalk:true,path,alight:false,door:{side:-1,across:true}};
   a.sync(null);walk(a,'positioned');
   assert.ok(farSide(island,a));a.sync(ready);assert.ok(a.canCross);
   assert.equal(a.interact(),'crossing');
   const boarded=walk(a,'board');
   assert.ok(boarded.door.across&&boarded.state.train===B);
   assert.ok(island.transfer.entry(boarded.door.landing,boarded.door.native));
   assert.ok(Math.abs(boarded.door.native.d-island.stop.d)<21);
   a.accept(boarded);assert.equal(a.location,'car');assert.equal(a.ownCar,B.cars[boarded.door.car]);
  }
  // A documented island does not relax the same source and stopped-report rules.
  const q=network.paths.find(p=>p.id===island.path.id),s=q.stops.find(o=>o.name===name);
  const v={pathId:q.id,route:q.route,tripId:'in',id:'target',stopId:s.id,stationId:s.parentId,label:'1425',
    direction:q.direction,speed:0,d:s.d,reportedD:s.d,updated:now0-1,status:'STOPPED_AT'};
  let t=now0,output;
  for(let n=0;n<21;n++){
   output=island.wait.update({now:t,dt:.1,fleet:[{...v,status:'IN_TRANSIT_TO',updated:t}]});t+=.1;
   assert.ok(!output.canBoard);
  }
  for(let n=0;n<70;n++){
   output=island.wait.update({now:t,dt:.1,fleet:[{...v,updated:t}]});t+=.1;
  }
  assert.ok(output.canBoard);
  const offer=island.wait.board({now:t,scheduleNow:t});assert.ok(offer);
  const service=boardRun(offer,island.frame);
  assert.ok(service.live&&service.commandOpen);assert.equal(service.path.direction,1-dir);
  assert.equal(service.vehicle.id,'target');assert.equal(service.stop.name,name);
 });
 test(name+' / '+dir+': far leaf interrupt returns player to original visible deck',()=>{
  const {island,ready,nav}=fixture(name,dir),a=new Traveler();
  const door=ready.preparedDoors[0];
  Object.assign(a,{...door.landing,active:true,location:'platform',nav,station:island.sourceStop,side:-1});a.sync(ready);
  assert.ok(a.crossing(door,true));a.go(.3,{});
  a.sync(null);walk(a,'missed');
  assert.ok(a.outside&&nav.canStand(a.d,a.x,{side:-1,radius:BODY}));
  assert.ok(Math.abs(a.x-door.landing.x)<1e-6);
  assert.ok(!a.canCross);
 });
}
