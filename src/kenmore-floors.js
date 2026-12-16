import {KENMORE_WEST_EXTENT,KENMORE_WEST_REFUGE,KENMORE_WEST_NORTH_CROSS,KENMORE_WEST_SOUTH_CROSS} from './kenmore-west-plan.js';
import {KENMORE_DECK,KENMORE_PAID_DECK} from './kenmore-fit.js';
import {makeKenmoreCirculation,KENMORE_ENTRANCES} from './kenmore-circulation.js';
import {kenmoreIslandAtX} from './kenmore-track.js';
import {BEACON_MOUTH,BEACON_NORTH_CROSSING,BEACON_REFUGE,BEACON_FRONT,BEACON_RED_PAVERS,BEACON_CONCRETE,beaconPoint,beaconStairSides} from './kenmore-beacon-plan.js';
import {KENMORE_STREET,KENMORE_SOUTH_RED,KENMORE_SOUTH_GREY} from './kenmore-street-plan.js';
import {KENMORE_EXTERIOR_LEVELS,kenmoreStreetGrade} from './kenmore-street-grade.js';
import {compileStreetNavigation,streetBand,streetRect} from './street-navigation.js';

export const KENMORE_STREET_Y=.95;
export const KENMORE_SHELL_Y=-2.63;
const origin=makeKenmoreCirculation().anchor;
export const kenmoreLocal=(x,z)=>[x-origin.x,z-origin.z];
export const kenmoreWorld=(x,z)=>[x+origin.x,z+origin.z];
export const KENMORE_PLATFORM_X=Object.freeze([-2970.65,-2879.2]); // 300 ft historical outer edge, registration reconstructed
const deck=KENMORE_DECK, paid=KENMORE_PAID_DECK, upper=paid+3*.174;
export const islandAt=(dir,x)=>{
 const row=kenmoreIslandAtX(dir,origin.x+x);if(!row)return null;
 const z0=row.north.z-origin.z+1.405,z1=row.south.z-origin.z-1.405;
 return {z0,z1,center:(z0+z1)*.5};
};
const lerp=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t));
export const kenmoreFloor=(p,x,z)=>lerp(p.h0,p.h1,p.along(x,z)/p.length);
export const kenmorePoint=(c,t,off=0)=>[c.a[0]+(c.b[0]-c.a[0])*t-c.v*off,c.a[1]+(c.b[1]-c.a[1])*t+c.u*off];
export const kenmoreCorridor=(id,a,b,width,h0,h1=h0,props={})=>{
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/length,v=(b[1]-a[1])/length;
 if(!(length>.05))throw Error('Kenmore floor has zero length: '+id);
 return {id,a,b,h0,h1,length,width,u,v,kind:'hall',...props,
  along:(x,z)=>(x-a[0])*u+(z-a[1])*v, lateral:(x,z)=>(z-a[1])*u-(x-a[0])*v,
  support(x,z,eps=0){const k=this.along(x,z);return k>=-eps&&k<=length+eps&&Math.abs(this.lateral(x,z))<=width*.5+eps}};
};

// One world coordinate system for the two islands, shared lobby and street.
// GTFS nodes that share coordinates express connections, not a surveyed wall.
export function makeKenmoreFloors(){
 const physical=makeKenmoreCirculation(),cells=new Map(),links=new Map(),lifts=[],mouths=[];
 const gateAt={x:-8.2,opens:Object.freeze([[-6.42,-5.39],[-4.88,-4.16],[-3.65,-2.91],[-2.40,-1.66],[-1.13,.06]]),idIn:'kencl-064',idOut:'kencl-065'};
 function add(id,a,b,width,y0,y1=y0,opts={}){
  const c=kenmoreCorridor(id,a,b,width,y0,y1,opts);cells.set(id,c);links.set(id,[]);return c;
 }
 function link(a,b,opts={}){
  if(!links.has(a)||!links.has(b))throw Error('Kenmore connection not in physical model: '+a+' -> '+b);
  links.get(a).push({id:b,...opts});if(!opts.oneway)links.get(b).push({id:a,...opts,reverse:true});
 }
 const pos=id=>physical.nodes.get(id).position;
 const exterior={
  beacon:{point:BEACON_MOUTH,gtfs:pos(KENMORE_ENTRANCES.beacon),y:KENMORE_EXTERIOR_LEVELS.beacon,facility:KENMORE_ENTRANCES.beacon},
  commonwealth:{point:[.3288,29.30],gtfs:pos(KENMORE_ENTRANCES.commonwealth),y:KENMORE_EXTERIOR_LEVELS['commonwealth'],facility:KENMORE_ENTRANCES.commonwealth},
  'south-lift':{point:[-3.40,28.02],gtfs:pos(KENMORE_ENTRANCES.southElevator),y:KENMORE_EXTERIOR_LEVELS['south-lift'],facility:'948'},
  'bus-lift':{point:pos(KENMORE_ENTRANCES.busElevator),y:KENMORE_EXTERIOR_LEVELS['bus-lift'],facility:'972'},
  'bus-stair':{point:pos(KENMORE_ENTRANCES.busStair),y:KENMORE_EXTERIOR_LEVELS['bus-stair'],facility:KENMORE_ENTRANCES.busStair},
  'bus-escalator':{point:pos(KENMORE_ENTRANCES.busEscalator),y:KENMORE_EXTERIOR_LEVELS['bus-escalator'],facility:'430'},
 };
 function plane(id,x0,x1,z0,z1,y,opts){return add(id,[x0,(z0+z1)/2],[x1,(z0+z1)/2],z1-z0,y,y,opts)};
 const lp=plane('paid-lobby',gateAt.x,22.6,-14.25,5.55,paid,{zone:'paid',roof:true});
 const lu=plane('unpaid-lobby',-16.05,gateAt.x,-10.82,10.15,paid,{zone:'unpaid',roof:true});
 link(lp.id,lu.id,{gate:true});
 const interval=[KENMORE_PLATFORM_X[0]-origin.x,KENMORE_PLATFORM_X[1]-origin.x];
 const island=(id)=>({id,contains(x,z,margin=0){const i=islandAt(id,x);return !!i&&x>=interval[0]+margin&&x<=interval[1]-margin&&z>=i.z0+margin&&z<=i.z1-margin;}});
 const islands=['outbound','inbound'].map(island);
 // Parallel stairs and up-only escalators follow the street axis. Their
 // exits blend into a shared hall above the two separate paid islands.
 for(const [dir,esc,lift] of [['outbound',431,971],['inbound',432,972]]){
  const x0=-5.42,x1=7.05,mid=islandAt(dir,1.2).center;
  const stair=add(dir+'-stairs',[x0,mid-.91],[x1,mid-.91],dir==='outbound'?1.80:1.96,deck,paid,
    {kind:'stairs',risers:30,zone:'paid',side:dir,openEnds:true});
  const moving=add(dir+'-escalator',[x0+.16,mid+.91],[x1-.09,mid+.91],1.26,deck,paid,
    {kind:'escalator',speed:.53,facility:esc,zone:'paid',side:dir,openEnds:true});
  link(stair.id,lp.id);link(moving.id,lp.id,{oneway:true});
  for(const p of [stair,moving])mouths.push({id:p.id,island:dir,at:p.a,approach:[p.a[0]-1.25,p.a[1]],type:p.kind});
  const at=dir==='outbound'?[12.91,mid]:exterior['bus-lift'].point;
  const levels=lift===972?[{y:deck,area:'platform',island:dir},{y:paid,area:'paid-lobby',zone:'paid'},
    {y:paid,area:'bus-unpaid-lift',zone:'unpaid',otherDoor:true,doorSign:-1},{y:exterior['bus-lift'].y,area:'street',door:'bus-lift'}]:
    [{y:deck,area:'platform',island:dir},{y:paid,area:'paid-lobby',zone:'paid'}];
  lifts.push({id:String(lift),at,angle:lift===972?0:Math.PI*.5,width:2.08,levels,scope:lift===972?'through':'paid'});
 }
 // GTFS has separate paid and unpaid 972 lobbies on one physical level.
 // Keep a tiny backside lobby, with an actual walled corridor from unpaid
 // instead of permitting riders to traverse the cab from one side to the other.
 const bu=add('bus-unpaid-spur',[-14.25,-9.25],[-14.25,-16.62],1.95,paid,paid,{zone:'unpaid',roof:true});
 const bc=add('bus-unpaid-corridor',[-14.25,-16.62],[14.30,-16.62],2.13,paid,paid,{zone:'unpaid',roof:true});
 const bl=add('bus-unpaid-lift',[14.30,-16.62],[14.30,-2.17],2.05,paid,paid,{zone:'unpaid',roof:true,shaft:'972'});
 link(lu.id,bu.id);link(bu.id,bc.id);link(bc.id,bl.id);
 const N=exterior.beacon.point,S=exterior.commonwealth.point,B=exterior['bus-stair'].point,E=exterior['bus-escalator'].point;
 const n0=[-13.7,-10.45],n1=[-13.7,-38.72],n2=beaconPoint(-8.07),n3=beaconPoint(-5.66);
 const north=[
  add('beacon-corridor',n0,n1,2.24,paid,paid,{zone:'unpaid',roof:true}),
  add('beacon-turn',n1,n2,2.25,paid,paid,{zone:'unpaid',roof:true}),
  add('beacon-low-flight',n2,n3,2.25,paid,paid+.65,{zone:'unpaid',roof:true,kind:'ramp'}),
  add('beacon-stairs',n3,N,2.36,paid+.65,exterior.beacon.y,{zone:'unpaid',kind:'stairs',risers:17,door:'beacon',openTop:true})];
 const s0=[-11.65,8.90],s1=[-11.65,17.80],s2=[-11.65,32.91],s3=[S[0],S[1]+4.23];
 const south=[
  add('commonwealth-corridor',s0,s1,2.60,paid,paid,{zone:'unpaid',roof:true}),
  add('commonwealth-lower-flight',s1,s2,2.43,paid,paid+12*(exterior.commonwealth.y-paid)/25,{zone:'unpaid',roof:true,kind:'stairs',risers:12}),
  add('commonwealth-landing',s2,s3,2.38,paid+12*(exterior.commonwealth.y-paid)/25,paid+12*(exterior.commonwealth.y-paid)/25,{zone:'unpaid',roof:true}),
  add('commonwealth-upper-flight',s3,S,2.40,paid+12*(exterior.commonwealth.y-paid)/25,exterior.commonwealth.y,{zone:'unpaid',kind:'stairs',risers:13,door:'commonwealth',openTop:true})];
 const c0=[-14.2,-1.35],ct=[-10.14,-1.35];
 const short=add('busway-lobby-stair',c0,ct,2.45,paid,upper,{zone:'unpaid',kind:'stairs',risers:3,roof:true});
 const ramp=add('busway-lobby-ramp',[-15.3,-3.35],[-8.85,-3.35],1.70,paid,upper,{zone:'unpaid',kind:'ramp',roof:true});
 const shared=add('busway-landing',[-10.20,-1.30],[-6.83,-1.30],4.59,upper,upper,{zone:'unpaid',roof:true});
 const bus=add('busway-stairs',[-7.62,.87],B,2.24,upper,exterior['bus-stair'].y,{zone:'unpaid',kind:'stairs',risers:17,door:'bus-stair',openTop:true});
 const es1=[-8.1,4.30],es2=[-10.15,4.30];
 const be=add('busway-escalator-landing',[-9.84,-.0],es1,2.16,upper,upper,{zone:'unpaid',roof:true});
 const turn=add('busway-escalator-turn',es1,es2,1.65,upper,upper,{zone:'unpaid',roof:true});
 const esc=add('busway-escalator',es2,E,1.32,upper,exterior['bus-escalator'].y,{zone:'unpaid',kind:'escalator',speed:.53,facility:430,door:'bus-escalator',openTop:true});
 for(const parts of [north,south]){
  link(lu.id,parts[0].id);for(let i=1;i<parts.length;i++)link(parts[i-1].id,parts[i].id);
 }
 link(north[0].id,bu.id);link(north[0].id,bc.id);
 for(const p of [short,ramp]){link(lu.id,p.id);link(p.id,shared.id)}
 link(shared.id,bus.id);link(shared.id,be.id);link(be.id,turn.id);link(turn.id,esc.id,{oneway:true});
 const sLift=exterior['south-lift'];
 const liftApproach=[add('south-lift-corridor',[-14.18,8.42],[-14.18,24.74],2.11,paid,paid,{zone:'unpaid',roof:true}),
  add('south-lift-landing',[-14.18,24.74],sLift.point,2.15,paid,paid,{zone:'unpaid',roof:true,shaft:'948'})];
 link(lu.id,liftApproach[0].id);link(liftApproach[0].id,liftApproach[1].id);
 lifts.push({id:'948',at:sLift.point,angle:Math.PI,width:1.98,scope:'unpaid',levels:[
  {y:paid,area:'south-lift-landing',zone:'unpaid'},{y:sLift.y,area:'street',door:'south-lift'}]});
 // Road crossing uses exactly the two separately mapped carriageways.
 const surfaces=[BEACON_RED_PAVERS,BEACON_CONCRETE,BEACON_REFUGE,KENMORE_WEST_REFUGE,streetBand(...KENMORE_WEST_NORTH_CROSS,1.69),streetBand(...KENMORE_WEST_SOUTH_CROSS,1.63),streetBand(...BEACON_NORTH_CROSSING,1.99),streetBand([33.08,-37.46],[34.03,-33.12],1.31),KENMORE_SOUTH_RED,KENMORE_SOUTH_GREY,streetBand([32.52,13.8],[32.77,19.95],1.94),
  [...KENMORE_STREET.islandSouth,...KENMORE_STREET.islandNorth.toReversed()],
  KENMORE_STREET.separator,...KENMORE_STREET.crossings.map(([a,b])=>streetBand(a,b,3.28)),
  streetBand([29.8,-34],[49,-34],3.2),streetBand([30,15],[49,15],3.4),
  streetBand([36,-23],[36,7.4],2.5)];
 const solids=[
  [...BEACON_FRONT,[78.2,-88],[KENMORE_WEST_EXTENT.minX,-88]],
  // Service well and its two visible parapets leave only the upper lip open.
  [beaconPoint(-5.76,-1.19),beaconPoint(-.32,-1.19),beaconPoint(-.32,1.19),beaconPoint(-5.76,1.19)],
  // Only model where the user can physically see a building face, curb
  // island planting or parapet. No arbitrary roadway travel blockers.
  streetRect(-77,30.62,-.95,37.75),streetRect(1.68,30.62,78,37.75),streetRect(-.95,30.95,1.68,37.75),

 ];
 const barriers=KENMORE_STREET.islandSouth.filter(([x])=>x<11.3);
 const street=compileStreetNavigation({surfaces,solids,barriers:barriers.length>1?[barriers,...beaconStairSides(2.36)]:beaconStairSides(2.36)});
 const outdoorY=kenmoreStreetGrade(exterior);
 return {origin,cells,links,gateAt,islands,interval,lifts,mouths,exterior,street,outdoorY};
}
