import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrain,FLEET} from '../src/train.js';
import {doorways,Traveler} from '../src/walking.js';
import {bowdoinDoorState,isBowdoinRelease,releaseOpeningFits,stepBowdoinDoors} from '../src/bowdoin-doors.js';

const a={id:'70038',d:100,side:-1};
const others=[{id:'70037',d:100,side:-1},{id:'70040',d:150,side:-1},{id:'anything',d:100,side:1}];
const floor=1.105,edge=-1.53;
const nav={
 start:43,end:152,releaseStart:85.1,releaseEnd:144.7,preferredSide:-1,obstructions:[],
 sample(d,s){return s===-1?{edge,y:floor,inBounds:d>=this.start&&d<=this.end}:null;},
 canStand(d,x,{side,radius=.205}){return side===-1&&d>=this.start+radius&&d<=this.end-radius&&x<=edge-radius&&x>-4.7+radius;},
 clamp(d,x,{side,radius=.205}){
  const q=Math.max(this.start+radius,Math.min(d,this.end-radius)),v=Math.max(-4.7+radius,Math.min(x,edge-radius));
  return this.canStand(q,v,{side,radius})?{d:q,x:v,y:floor,side}:null;
 },
 floorAt:()=>floor
};
const trainStandin=()=>{
 const p=FLEET.blue;
 return {cars:Array.from({length:6},()=>({profile:p,length:p.length})),total:6*p.length,passenger:{z:0}};
};
const ctx=(extra={})=>({stop:a,d:a.d,side:-1,nav,door:1,confirmed:true,remainingDwell:20,...extra});
const sync=(train,extra={},dt=0)=>stepBowdoinDoors(train,ctx(extra),dt,doorways);
const openings=train=>doorways({train,d:a.d,nav,side:-1});
const amount=(bank,d)=>bank.amount(d.car,d.side,d.z0);
const pick=(train,i,z=-3.65)=>openings(train).find(q=>q.car===i&&q.z===z);

test('only 70038 enables local buttons; geometric cutoff is a full aperture',()=>{
 const train=trainStandin();
 const bank=sync(train);
 const legal=openings(train).filter(q=>bank.accepts(q));
 assert(isBowdoinRelease(a));
 assert(others.every(s=>!isBowdoinRelease(s)));
 assert.equal(legal.length,8);
 assert.deepEqual([...new Set(legal.map(d=>d.car))],[0,1,2,3]);
 assert.equal(legal.every(d=>amount(bank,d)===0),true,'enable is not an opening command');
 assert.equal(bank.request(pick(train,4)),false);
 assert.equal(bank.request({...legal[0],side:1}),false);
 assert.equal(releaseOpeningFits({d:nav.releaseStart+.09,half:.67,side:-1},nav),false);
 assert.equal(releaseOpeningFits(legal[0],{...nav,releaseStart:undefined}),false);
 for(const s of others)assert.equal(stepBowdoinDoors(trainStandin(),ctx({stop:s}),1,doorways),null);
});

test('only the requested pair opens, remains inside the physical envelope, and closes on time',()=>{
 const train=trainStandin(),a0=pick(train,0),a1=pick(train,0,3.65);
 const bank=sync(train,{door:.1});
 assert(bank.request(a0));
 sync(train,{door:.16},.3);
 assert.equal(amount(bank,a0),.16);
 assert.equal(amount(bank,a1),0);
 assert(bank.request(a1));
 sync(train,{door:.90},.9);
 assert(amount(bank,a0)>.7);
 assert(amount(bank,a1)>0&&amount(bank,a1)<amount(bank,a0));
 const other=pick(train,2);
 sync(train,{remainingDwell:1.2},.1);
 assert(!bank.request(other,2.1),'do not reserve the train for a late rider');
 const next=others[1];
 sync(train,{stop:next,confirmed:false,door:.62},.2);
 assert(amount(bank,a0)<=.62);
 assert(!bank.enabled&&!bank.request(a0));
 sync(train,{stop:next,confirmed:false,door:0},1.79);
 assert.equal(bowdoinDoorState(train,next),null,'ordinary next platform keeps its normal automatic doors');
});

test('a pass or lost confirmation cannot release doors; confirming again requires another press',()=>{
 assert(!sync(trainStandin(),{d:a.d+4.8}).enabled,'a misplaced fifth car cannot release');
 assert(sync(trainStandin(),{d:a.d+1.95}).enabled);
 const train=trainStandin(),d=pick(train,0),bank=sync(train,{confirmed:false});
 assert(!bank.enabled);
 assert(!bank.request(d));
 sync(train,{},.5);
 assert(bank.request(d));
 sync(train,{},1.5);
 assert.equal(amount(bank,d),1);
 sync(train,{confirmed:false,door:0},1.7);
 assert.equal(amount(bank,d),0);
 sync(train,{},1.5);
 assert.equal(amount(bank,d),0,'no stale request survives a lost berth');
 assert(bank.request(d));
});

function standingAt(d,train,release,overrides={}){
 const v=new Traveler();
 Object.assign(v,{active:true,location:'platform',nav,station:a,side:d.side,...d.landing});
 v.sync({source:'incoming',stop:a,train,nav,d:a.d,side:-1,release,door:1,speed:0,valid:true,remainingDwell:16,...overrides});
 return v;
}

test('keyboard and mobile E guide wait at the selected door, then board without a jump',()=>{
 const train=trainStandin(),door=pick(train,1),bank=sync(train);
 const v=standingAt(door,train,bank);
 assert.equal(v.canCross,false);
 assert(v.canRelease);
 assert.equal(v.interact(),'release');
 assert.equal(v.location,'platform');
 assert.equal(amount(bank,door),0);
 let boarded=null,t=0;
 while(!boarded&&t<7){
  t+=.05;sync(train,{remainingDwell:17-t},.05);
  const {outcome}=v.go(.05);
  if(t<.89/.7-.01)assert.equal(v.cross,null,'no collision path starts through a closed leaf');
  if(outcome?.kind==='board')boarded=outcome;
 }
 assert(boarded);
 assert.equal(boarded.door.car,door.car);
 assert.equal(boarded.door.z0,door.z0);
 assert.equal(amount(bank,pick(train,2)),0);
 v.accept(boarded);
 assert.equal(v.location,'car');
});

test('free walking cannot push through a non-platform leaf or cross during closing',()=>{
 const train=trainStandin(),bank=sync(train),outside=pick(train,5,3.65);
 const w=standingAt(outside,train,bank);
 for(let k=0;k<7;k++){w.move(.14,0);sync(train,{},.04)}
 assert(!w.cross);
 assert.equal(amount(bank,outside),0);
 assert.equal(w.interact(),'closer','the active release is further along the platform');

 const d=pick(train,0),v=standingAt(d,train,bank);
 assert.equal(v.interact(),'release');
 for(let k=0;k<7;k++){sync(train,{},.05);v.go(.05)}
 sync(train,{stop:others[1],confirmed:false,door:.62},.1);
 const result=v.go(.05);
 assert(!v.cross&&result.outcome?.kind==='missed');
});

test('Blue animated groups move exactly the selected pair, including real button halos',()=>{
 const train=createTrain({route:'Blue',variant:{cars:2}});
 train.total=train.cars.reduce((d,c)=>d+c.length,0);
 try{
  const shortNav={...nav,releaseStart:99,releaseEnd:145};
  const bank=sync(train,{nav:shortNav});
  const d=doorways({train,d:a.d,nav:shortNav,side:-1}).find(q=>q.car===0&&q.z===-3.65);
  const lead=train.cars[0].group,car2=train.cars[1].group;
  const groups=Array.from({length:8},(_,i)=>lead.getObjectByName('door:0:'+i));
  assert(groups.every(Boolean));
  assert(bank.request(d));
  sync(train,{nav:shortNav},.72);
  train.update({door:1,side:-1,release:bank});
  assert(groups[0].position.z<-.20&&groups[1].position.z>.20);
  assert(groups.slice(2).every(g=>g.position.z===0));
  assert.equal(Math.abs(car2.getObjectByName('door:0:0').position.z),0);
  assert(lead.getObjectByName('passenger-release:-1:-3.65').visible);
  assert(!lead.getObjectByName('passenger-release:1:-3.65').visible);
  train.update({door:1,side:-1});
  assert(groups.slice(0,4).every(g=>Math.abs(g.position.z)>.40));
  assert(groups.slice(4).every(g=>g.position.z===0));
  assert(!lead.getObjectByName('passenger-release:-1:-3.65').visible);
 }finally{train.dispose()}
});

test('both routed Wonderland services align with the actual eight outbound openings',async()=>{
 const {default:network}=await import('../data/network.json',{with:{type:'json'}});
 const {default:alignment}=await import('../data/transit-rail.json',{with:{type:'json'}});
 const {default:terrain}=await import('../data/city-terrain.json',{with:{type:'json'}});
 const {createMetricFrame,sectionAt}=await import('../src/geometry.js');
 const {platformNavigation}=await import('../src/station-navigation.js');
 const {Run,scenario}=await import('../src/service.js');
 const {playerCrossingPath}=await import('../src/walking.js');
 const patterns=network.paths.filter(p=>p.stops[0].id==='70038');
 assert(patterns.length>=2);
 for(const native of patterns){
  const frame=createMetricFrame(native,terrain,alignment),r=new Run(native,frame,scenario(native,0),'ride');
  const train=trainStandin(),control=new Run(native,frame,scenario(native,0),'ride');
  const nav=platformNavigation({route:native.route,stop:r.stop,frame,type:sectionAt(r.path,r.d).type});
  const state=()=>({train,d:r.d,nav,side:r.side,door:r.door,stop:r.stop,
   confirmed:r.docked&&r.commandOpen,remainingDwell:r.dwell});
  const all=doorways(state()),bank=stepBowdoinDoors(train,state(),0,doorways);
  assert.equal(all.filter(d=>bank.accepts(d)).length,8,native.id);
  assert.deepEqual([...new Set(all.filter(d=>bank.accepts(d)).map(g=>g.car))],[0,1,2,3]);
  for(const d of all.filter(g=>bank.accepts(g))){
   const cross=playerCrossingPath(state(),d,{place:'car',x:d.x,z:d.z,car:d.car,d:r.d,train},
     {...d.landing,place:'platform'});
   assert(cross?.duration>0,native.id);
  }
  assert(bank.request(all[0]));
  for(let step=0;step<155;step++){
   r.advance(.075);control.advance(.075);
   stepBowdoinDoors(train,state(),.075,doorways);
   assert.equal(r.d,control.d);
   assert.equal(r.dwell,control.dwell);
   assert.equal(r.commandOpen,control.commandOpen);
   assert.equal(r.speed,control.speed);
  }
  assert(!r.commandOpen&&r.next===1,'request never changes the departure');
 }
});

test('Bowdoin rear screen follows the obstruction footprint, with four island-facing cue panels',async()=>{
 const {default:network}=await import('../data/network.json',{with:{type:'json'}});
 const {default:alignment}=await import('../data/transit-rail.json',{with:{type:'json'}});
 const {default:terrain}=await import('../data/city-terrain.json',{with:{type:'json'}});
 const {createMetricFrame,sectionAt}=await import('../src/geometry.js');
 const {platformNavigation}=await import('../src/station-navigation.js');
 const {bowdoinRearEdge}=await import('../src/station-bowdoin.js');
 for(const path of network.paths.filter(p=>p.stops.some(s=>s.name==='Bowdoin'))){
  const native=path.stops.find(s=>s.name==='Bowdoin');
  const frame=createMetricFrame(path,terrain,alignment);
  const stop=frame.path.stops.find(s=>s.id===native.id);
  const nav=platformNavigation({route:path.route,stop,frame,type:sectionAt(frame.path,stop.d).type});
  const {side}=stop,edge=(d,dx)=>nav.sample(d,side).edge+side*dx;
  const rail=bowdoinRearEdge(nav.obstructions,side,stop.d,edge);
  if(stop.id!=='70038'){assert.equal(rail,null,'do not place screen at the full westbound platform');continue;}
  assert(rail.end<nav.releaseStart);
  assert.equal(rail.boards.length,4);
  for(const {a,z,x} of rail.bays){
   for(const d of [a,(a+z)/2,z]){
    assert(Math.abs(x(d)-edge(d,0))>=.395,'guard must remain off the train side');
    assert(!nav.canStand(d,x(d),{side,radius:.205}),'guard is inside its real obstruction');
    if(d<nav.start+.211||d>nav.end-.211)continue;
    const onIsland=nav.clamp(d,edge(d,1.15),{side,radius:.205});
    assert(onIsland&&Math.abs(onIsland.d-d)<.025&&nav.canStand(onIsland.d,onIsland.x,{side,radius:.205}),path.id+' '+(d-stop.d));
   }
  }
  for(const {d,halfWidth,x} of rail.boards){
   assert(d+halfWidth<nav.releaseStart&&d-halfWidth>=rail.start);
   assert(Math.abs(x-edge(d,0))>.39);
  }
 }
});
