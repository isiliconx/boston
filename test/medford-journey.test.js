import {transferOptions} from '../src/interchanges.js';
import {platformMatches} from '../src/platform-service.js';
import {test} from 'node:test';
import {LEVEL_DECKS} from '../src/level-decks.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {FLEET} from '../src/trainSpec.js';
import {Traveler,doorways,BODY} from '../src/walking.js';
import {prepareIsland,routeAcross,farSide,returnDoors,returnCrossing} from '../src/island-journey.js';
import {PlatformService,boardRun} from '../src/platform-service.js';

const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const network=data('network'),terrain=data('city-terrain'),alignment=data('transit-rail'),service=new PlatformService({network,alignment});
const train=(p=FLEET.orange)=>{
 const cars=Array.from({length:p.cars},(_,i)=>({profile:p,length:p.length,serial:String(p.base+i)}));
 return {cars,total:p.cars*p.length,passenger:{x:0,z:3.55}};
};
const now0=Math.floor(Date.now()/1000);
function fixture(name,dir,prefix,stock){
 const orig=network.paths.find(p=>p.id===prefix+'-'+dir),frame=createMetricFrame(orig,terrain,alignment);
 const path=frame.path,stop=path.stops.find(s=>s.name===name);
 const nav=platformNavigation({route:path.route,stop,type:sectionAt(path,stop.d).type,frame});
 const run={frame,path,stop,live:true,vehicle:{id:'source',tripId:'out'},light:false};
 const context={network,service,run,stop,sourceNav:nav,mode:'live',now:now0,scheduleNow:now0,terrain,alignment};
 const island=prepareIsland({...context,sourceSide:stop.side===0?-1:undefined});
 const p=FLEET[stock],A=train(p),B=train(p);
 const own={train:A,stop,d:stop.d,nav,side:stop.side,speed:0,door:1,valid:true};
 const ready={train:B,d:island.stop.d,stop:island.stop,nav,side:island.stop.side,speed:0,door:1,valid:true,source:'incoming',island:true,
   preparedDoors:returnDoors(island,B),crossPath:(...args)=>returnCrossing(island,...args)};
 return {A,B,nav,stop,own,island,ready,context};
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

for(const name of ['East Somerville','Gilman Square','Magoun Square','Ball Square'])for(const stock of ['type7','type8','type9']){ const prefix='Green-E-886';for(const dir of [0,1]){
 test(stock+' '+name+' / '+prefix+'-'+dir+': walk the actual island, board through a mapped door and change direction',()=>{
  const {A,B,nav,own,island,ready,context}=fixture(name,dir,prefix,stock);
  assert.ok(ready.preparedDoors.length>=2);
  for(const i of A.cars.keys()){
   const a=new Traveler();a.stand(A,i,-.71);a.sync(own);
   assert.equal(a.interact(),'crossing');
   a.accept(walk(a,'alight'));
   assert.equal(a.side,-1);
   assert.ok(!farSide(island,a));
   const path=routeAcross(island,a,true);
   assert.ok(path?.length,'route from car '+i);
   a.target={islandWalk:true,path,alight:false,door:{side:-1,across:true}};
   a.sync(null);walk(a,'positioned');
   assert.ok(farSide(island,a));a.sync(ready);assert.ok(a.canCross);
   assert.equal(a.interact(),'crossing');
   if(stock==='type7'){
    const d=ready.preparedDoors.find(q=>q.stair);
    const car={place:'car',car:d.car,x:d.x,z:d.z,d:ready.d,train:B};
    const pts=returnCrossing(island,ready,d,car,{...d.landing,place:'platform'}).points;
    assert.ok(pts.some(q=>q.surface.startsWith('tread-')));
    assert.equal(pts.filter(q=>q.place==='platform').length,2);
    const lip=pts.at(-2),end=pts.at(-1);
    const wx=island.sourceFrame.point(lip.d,lip.x,lip.y);
    const expected=island.frame.point(d.native.d,d.native.edge-.211,island.nav.floorAt(d.native.d,d.native.edge-.211,-1));
    assert.ok(wx.distanceTo(expected)<1e-5);
    assert.ok(Math.hypot(lip.d-end.d,lip.x-end.x)>.12);
   }
   const boarded=walk(a,'board');
   assert.ok(boarded.door.across&&boarded.state.train===B);
   assert.ok(island.transfer.entry(boarded.door.landing,boarded.door.native));
   const [lo,hi]=LEVEL_DECKS[island.stop.parentId]?.windows?.[island.path.direction]??[-38,38];
   const offset=boarded.door.native.d-island.stop.d;
   assert.ok(offset>=lo&&offset<=hi);
   a.accept(boarded);assert.equal(a.location,'car');assert.equal(a.ownCar,B.cars[boarded.door.car]);
  }
  // A documented island does not relax the same source and stopped-report rules.
  const q=network.paths.find(p=>p.id===island.path.id),s=q.stops.find(o=>o.name===name);
  const v={pathId:q.id,route:q.route,tripId:'in',id:'target',stopId:s.id,stationId:s.parentId,label:'1425',
    direction:q.direction,speed:0,d:s.d,reportedD:s.d,updated:now0-1,status:'STOPPED_AT'};
  const wait=island.wait;
  let t=now0,output=wait.update({now:t,dt:0});
  assert.equal(output.phase,'waiting');
  const motion=[];
  const tick=(report)=>{
   const sample=wait.update({now:t,dt:.1,fleet:[report]});
   t+=.1;
   if(sample.visible)motion.push(sample);
   return sample;
  };
  for(let n=0;n<21;n++){
   const d=s.d-55+n*.22;
   output=tick({...v,d,reportedD:d,speed:2.2,status:'IN_TRANSIT_TO',updated:t});
   assert.ok(!output.canBoard&&output.door===0);
  }
  assert.ok(motion[0].d<island.stop.d-109,'the nose starts outside the watched platform');
  const confirmation={...v,updated:t}; // One realistic fix, not endlessly re-dated.
  for(let n=0;n<400&&!output.canBoard;n++)output=tick(confirmation);
  assert(output.canBoard,'the visual train must reach this berth before the unchanged report expires');
  assert.equal(output.phase,'boarding');
  assert.ok(Math.abs(output.d-island.stop.d)<1e-6&&output.speed<.10);
  assert.ok(t-confirmation.updated<45);
  for(let i=1;i<motion.length;i++){
   const distance=motion[i].d-motion[i-1].d;
   assert(distance>=-1e-7&&distance<wait.limit*.10+.07,'visible run-in cannot jump across the island');
   if(motion[i].door>0)assert(motion[i].speed<.10&&Math.abs(motion[i].d-island.stop.d)<1e-6);
  }
  const offer=wait.board({now:t,scheduleNow:t});assert.ok(offer);
  const service=boardRun(offer,island.frame);
  assert.ok(service.live&&service.commandOpen);assert.equal(service.path.direction,1-dir);
  assert.equal(service.vehicle.id,'target');assert.equal(service.stop.name,name);assert.equal(service.side,own.side);
  if(name==='Park Street'){
   assert.ok(doorways(own).some(d=>d.side===1),'both physical doors remain available on the original Red train');
   assert.ok(ready.preparedDoors.every(d=>d.side===-1&&d.native.side===-1),'only the leaves facing the shared deck are mapped');
   assert.equal(prepareIsland({...context,sourceSide:0}),null);
   assert.equal(prepareIsland({...context,sourceSide:1}),null);
   assert.equal(prepareIsland(context),null);
   const a=new Traveler();a.stand(A,2,.71);a.sync(own);
   assert.equal(a.interact(),'crossing');a.accept(walk(a,'alight',{check:false}));
   assert.equal(a.side,1);assert.equal(routeAcross(island,a,true),null);assert.equal(farSide(island,a),false);
   const deck=nav.sample(own.d,-1);
   const upper={d:own.d,x:deck.back+.66,y:deck.floor+3,side:-1};
   assert.equal(routeAcross(island,upper,true),null,'overlapping upper floor is not the island');
   assert.equal(farSide(island,upper),false);
  }
 });
 test(stock+' '+name+' / '+prefix+'-'+dir+': far leaf interrupt returns player to original visible deck',()=>{
  const {island,ready,nav}=fixture(name,dir,prefix),a=new Traveler();
  const door=ready.preparedDoors[0];
  Object.assign(a,{...door.landing,active:true,location:'platform',nav,station:island.sourceStop,side:-1});a.sync(ready);
  assert.ok(a.crossing(door,true));a.go(.3,{});
  a.sync(null);walk(a,'missed');
  assert.ok(a.outside&&nav.canStand(a.d,a.x,{side:-1,radius:BODY}));
  assert.ok(Math.abs(a.x-door.landing.x)<1e-6);
  assert.ok(!a.canCross);
 });
}

}

test('Medford branch aliases use the same physical platform rather than extra exits',()=>{
 let checks=0;
 for(const p of network.paths.filter(p=>p.primary&&p.route==='Green-E'))for(const stop of p.stops){
  if(!['70505','70506','70507','70508','70509','70510','70513','70514'].includes(stop.id))continue;
  const list=transferOptions(network,p,stop,{sourceSide:-1,islandReady:true});
  const ordinary=list.find(o=>o.route==='Green-E'&&o.access==='island');assert.ok(ordinary);
  const alternatives=platformMatches(network,ordinary.path,ordinary.stop);
  for(const o of list){
   if(o.stop.id===stop.id){assert.equal(o.access,'same-platform');continue}
   assert.equal(o.access,'island',p.id+' '+stop.id+' '+o.path.id);
   assert.ok(alternatives.some(a=>a.path.id===o.path.id&&a.stop.id===o.stop.id));
   checks++;
  }
 }
 assert.equal(checks,24);
});
