import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {FLEET} from '../src/trainSpec.js';
import {Traveler,doorways,cabinRange,pathToDoor,walkingFloor,BODY} from '../src/walking.js';
const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const network=data('network'),terrain=data('city-terrain'),rail=data('transit-rail');
const trainFrom=p=>{
 const cars=Array.from({length:p.cars},()=>({profile:p,length:p.length}));
 return {cars,total:p.cars*p.length,passenger:{x:0,z:p.articulated?-2.27:Math.min(3.55,p.length*.20)}};
};
const fleet=r=>r==='Red'?['red','red15','red16','red17','red18']:r==='Mattapan'?['pcc']:r.startsWith('Green')?['type7','type8','type9']:[r.toLowerCase()];
const navFor=(frame,stop)=>platformNavigation({route:frame.path.route,stop,type:sectionAt(frame.path,stop.d).type,frame});
function fixture(type,name){
 const path=network.paths.find(p=>p.primary&&fleet(p.route).includes(type)&&p.stops.some(s=>s.name===name));
 assert.ok(path,type+' '+name);
 const frame=createMetricFrame(path,terrain,rail),stop=frame.path.stops.find(s=>s.name===name);
 const nav=navFor(frame,stop),train=trainFrom(FLEET[type]);
 const state={train,stop,d:stop.d,nav,side:stop.side,speed:0,door:1,valid:true};
 const a=new Traveler();a.stand(train);a.sync(state);
 return {state,a,nav};
}
function until(a,kind){
 let pan=0;
 for(let k=0;k<320;k++){
  const result=a.go(.05,{pan});pan=result.pan;
  if(result.outcome){
   assert.equal(result.outcome.kind,kind);
   a.accept(result.outcome);return result.outcome;
  }
 }
 throw Error('did not reach '+kind);
}
test('Door centers are reachable on every directional stopping pattern; car-local bounds include the usable side',()=>{
 const misses=[],counts={};
 let stops=0;
 for(const p of network.paths){
  const frame=createMetricFrame(p,terrain,rail);
  for(const stop of frame.path.stops){
   const nav=navFor(frame,stop);
   stops++;
   for(const id of fleet(p.route)){
    const train=trainFrom(FLEET[id]);
    const doors=doorways({train,nav,d:stop.d,side:stop.side});
    const used=new Set(doors.map(d=>d.car));
    if(!used.has(0))misses.push(p.id+'/'+stop.name+'/'+id+' none');
    for(const e of doors){
     const {landing}=e;
     assert.ok(nav.canStand(landing.d,landing.x,{side:e.side,radius:BODY}));
     assert.ok(Math.abs(e.d-stop.d)<nav.length/2);
     assert.ok(Math.abs(e.z-e.z0)<e.half-.15);
    }
    counts[id]=(counts[id]||0)+doors.length;
   }
  }
 }
 assert.ok(stops>660);
 console.log('checked',stops,'platforms',counts,'non-boardable',misses.length);
 assert.deepEqual(misses.slice(0,16),[]);
});
for(const [id,name] of [['red','Kendall/MIT'],['orange','North Station'],['blue','Aquarium'],['type7','Arlington'],['type8','Copley'],['type9','Park Street'],['pcc','Cedar Grove']]){
 test('Walk out and board with body clearance: '+id,()=>{
  const {a,state}=fixture(id,name);
  assert.equal(a.interact(),'crossing');until(a,'alight');assert.ok(a.outside);
  a.sync(state);
  for(let j=0;j<15;j++)a.go(.05,{forward:1});
  assert.equal(a.interact(),'crossing');until(a,'board');assert.ok(!a.outside);
  assert.ok(a.car>=0&&a.car<state.train.cars.length);
 });
}
test('Door timing rejects late boarders and never delays the service',()=>{
 const {a,state}=fixture('red','Kendall/MIT');
 a.interact();until(a,'alight');a.sync(state);
 for(let i=0;i<10;i++)a.go(.1);
 assert.equal(a.interact(),'crossing');a.go(.2);
 a.sync({...state,valid:false,door:.6});
 assert.equal(a.go(.1).outcome.kind,'missed');assert.ok(a.outside&&!a.cross);
 assert.equal(a.interact(),'waiting');assert.equal(a.sit(),false);
});
test('Free motion cannot walk through closed car ends, glazing or into the track',()=>{
 const {a,state,nav}=fixture('red','Kendall/MIT');
 a.sync({...state,valid:false,door:0});
 for(const f of [1,-1]){
  for(let j=0;j<126;j++)a.go(.1,{forward:f,right:1,brisk:true});
  assert.ok(Math.abs(a.z)<=cabinRange(FLEET.red).maxZ);
  assert.ok(Math.abs(a.x)<1.27&&!a.outside);
 }
 a.sync(state);a.interact();until(a,'alight');a.sync(null);
 for(const f of [1,-1]){
  for(let j=0;j<900;j++){
   a.go(.04,{forward:f,right:-a.side,brisk:true});
   assert.ok(nav.canStand(a.d,a.x,{side:a.side,radius:BODY}));
  }
 }
});
test('Walk program can route around an obstruction rather than cut across it',()=>{
 const {nav,state}=fixture('orange','North Station'),side=state.side||1;
 const edge=nav.sample(state.d,side).edge;
 const a=nav.clamp(state.d-6.1,edge+side*.58,{side,radius:BODY});
 const b=nav.clamp(state.d+5.32,edge+side*.58,{side,radius:BODY});
 const path=pathToDoor(nav,a,b,side);
 assert.ok(path?.length);
 for(const o of path)assert.ok(nav.canStand(o.d,o.x,{side,radius:BODY}));
});
test('Articulated train floor changes are continuous, not a camera jump',()=>{
 for(const p of [FLEET.type8,FLEET.type9]){
  let y=walkingFloor(p,0);
  for(let d=.015;d<8;d+=.015){
   const next=walkingFloor(p,d);assert.ok(Math.abs(next-y)<.016);y=next;
  }
  assert.ok(y-p.floor>.27);
 }
});

test('North Station: pass the same open doors at a shallow angle without boarding',()=>{
 const {a,state}=fixture('orange','North Station');
 a.interact();until(a,'alight');a.sync(state);
 for(let i=0;i<20;i++)a.go(.05);
 const edge=a.nav.sample(a.d,a.side).edge;
 const clip=a.nav.clamp(a.d,edge+a.side*.42,{side:a.side,radius:BODY});
 a.d=clip.d;a.x=clip.x;
 for(let j=0;j<9;j++)a.go(.044,{forward:1,right:-a.side*.26});
 assert.ok(a.outside&&!a.cross);
 assert.ok(Math.abs(a.d-clip.d)>.42);
});
