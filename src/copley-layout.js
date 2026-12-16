import {project} from './geometry.js';
import {compileStreetNavigation,streetRect,streetBand} from './street-navigation.js';
import {district} from './landmark-copley.js';

import {COPLEY_DECK} from './copley-datum.js';
export {COPLEY,COPLEY_RAIL,COPLEY_DECK} from './copley-datum.js';
export const COPLEY_EAST='70154',COPLEY_WEST='70155';
export const COPLEY_STREET=1.07;
const anchor=project(-71.078026,42.349799);
export const COPLEY_YAW=23.2*Math.PI/180;
const c=Math.cos(COPLEY_YAW),s=Math.sin(COPLEY_YAW);
export function copleyLocal(x,z){
 x-=anchor.x;z-=anchor.z;
 return [c*x-s*z,s*x+c*z];
}
export function copleyWorld(u,v){
 return {x:anchor.x+c*u+s*v,z:anchor.z-s*u+c*v};
}
// A district point uses geographic east/south vectors from its own datum.
export const districtPoint=([u,v])=>[c*u+s*v,-s*u+c*v];
const fromLatLon=([lat,lon])=>{const p=project(lon,lat);return copleyLocal(p.x,p.z)};
// Shoulder-to-shoulder crosswalks measured against state 2025 ortho.
export const copleyCrossings=Object.freeze([
 [[42.350128,-71.077510],[42.349973,-71.077420],2.21],
 [[42.350220,-71.077192],[42.350062,-71.077092],2.21],
 [[42.350179,-71.077481],[42.350223,-71.077329],1.8]
].map(([a,b,w])=>Object.freeze([fromLatLon(a),fromLatLon(b),w])));
const doors={
 bpl:{ll:[42.34979674,-71.07798636],name:'Boylston Street · Boston Public Library',side:COPLEY_EAST},
 'bpl-lift':{ll:[42.34974521,-71.07813120],name:'Boylston Street · elevator 976',side:COPLEY_EAST,lift:976},
 church:{ll:[42.35019617,-71.07754916],name:'Dartmouth Street · Old South Church',side:COPLEY_WEST},
 'church-lift':{ll:[42.35039737,-71.07765913],name:'Dartmouth Street · elevator 977',side:COPLEY_WEST,lift:977},
 east:{ll:[42.35030817,-71.07737750],name:'Dartmouth Street (East)',side:COPLEY_WEST}
};
export const copleyDoors=Object.freeze(Object.fromEntries(Object.entries(doors).map(([id,d])=>[
 id,Object.freeze({...d,id,point:Object.freeze(fromLatLon(d.ll))})
])));
export const copleyBanks=Object.freeze({
 eastbound:{id:'eastbound',anchor:fromLatLon([42.349835,-71.078072]),stop:COPLEY_EAST,in:'coecl-027',out:'coecl-026'},
 westbound:{id:'westbound',anchor:fromLatLon([42.350189,-71.077400]),stop:COPLEY_WEST,in:'coecl-029',out:'coecl-028'}
});

const ramp=(a,b,width)=>{
 const dn=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/dn,v=(b[1]-a[1])/dn;
 return {a,b,width,dn,u,v,along:(x,z)=>(x-a[0])*u+(z-a[1])*v,
  lateral:(x,z)=>(z-a[1])*u-(x-a[0])*v};
};
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const support=(p,x,z,grow=0)=>p.along(x,z)>=-grow&&p.along(x,z)<=p.dn+grow&&Math.abs(p.lateral(x,z))<=p.width*.5+grow;
export const copleyFloor=(p,x,z)=>mix(p.h0,p.h1,clamp(p.along(x,z)/p.dn));

export function makeCopleyPlan(){
 const cells=new Map(),joins=new Map();
 function run(id,a,b,width,h0,h1=h0,extra={}){
  const p={id,...ramp(a,b,width),h0,h1,kind:'hall',...extra};
  cells.set(id,p);joins.set(id,[]);return p;
 }
 function connect(a,b,edge={}){
  if(!joins.has(a)||!joins.has(b))throw Error('Unknown Copley cell: '+a+' or '+b);
  joins.get(a).push({id:b,...edge});
  if(!edge.upOnly)joins.get(b).push({id:a,...edge,reverse:true});
 }
 const landing=(id,at,side,h=COPLEY_DECK)=>run(id,[at[0]-1.38,at[1]],[at[0]+1.38,at[1]],2.76,h,h,{kind:'landing',side});
 const hall=(id,route,width,side,h=COPLEY_DECK)=>{
  const ps=route.slice(1).map((b,i)=>run(id+'-'+i,route[i],b,width,h,h,{side}));
  for(let i=1;i<ps.length;i++)connect(ps[i-1].id,ps[i].id);
  return [ps[0].id,ps.at(-1).id];
 };
 const crossings=copleyCrossings.map(([a,b,w])=>ramp(a,b,w*2));
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 const roadH=(x,z)=>{
  const boy=(Math.abs(z-(-10.684+x*.0589))-9.1);
  const dart=(Math.abs(x-(62-z*.026))-6.7);
  return COPLEY_STREET-.145*smooth(.5-Math.min(boy,dart)/1.5);
 };
 const streetY=(x,z)=>{
  const y=roadH(x,z);
  for(const r of crossings)if(support(r,x,z,.72)){
   const t=r.along(x,z),curb=Math.min(t,r.dn-t);
   const inside=smooth((r.width*.5+.72-Math.abs(r.lateral(x,z)))/1.2);
   return mix(y,COPLEY_STREET-.145*smooth((curb-.16)/1.75),inside*smooth((curb+.72)/.70));
  }
  return y;
 };
 function stair(id,door,base,flights,width,side,previous){
  const top=copleyDoors[door].point,points=[base,...flights.map(f=>f[0]??top)],n=flights.map(f=>f[1]);
  const heights=n.reduce((a,v)=>(a.push(a.at(-1)+v),a),[0]);
  const total=heights.at(-1),h1=streetY(...top);
  let lead=previous;
  for(let i=0;i<n.length;i++){
   const floor=COPLEY_DECK+(h1-COPLEY_DECK)*heights[i]/total;
   const next=COPLEY_DECK+(h1-COPLEY_DECK)*heights[i+1]/total;
   const p=run(id+'-'+i,points[i],points[i+1],width,floor,next,{kind:'stairs',risers:n[i],side,door:i===n.length-1?door:null});
   connect(lead,p.id);
   if(i<n.length-1){
    const l=landing(id+'-turn-'+i,points[i+1],side,next);connect(p.id,l.id);lead=l.id;
   }else lead=p.id;
  }
  return lead;
 }
 const bEast=copleyBanks.eastbound,bWest=copleyBanks.westbound;
 const [eu,ev]=bEast.anchor,[wu,wv]=bWest.anchor;
 const eastMouth=run('east-deck',[eu,-6.24],[eu,ev-.41],3.85,COPLEY_DECK,COPLEY_DECK,{kind:'deck',side:COPLEY_EAST});
 const bplPaid=run('east-paid',[eu,ev-.53],[eu,ev+.01],3.55,COPLEY_DECK,COPLEY_DECK,{side:COPLEY_EAST,paid:true});
 const bplUnpaid=run('east-unpaid',[eu,ev],[eu,ev+2.35],3.55,COPLEY_DECK,COPLEY_DECK,{side:COPLEY_EAST});
 connect(eastMouth.id,bplPaid.id);
 connect(bplPaid.id,bplUnpaid.id,{bank:bEast});
 // The library stairs wrap at two visible landings. The shaft is not the
 // official common curb node: it is the separate glass lift west of ironwork.
 const bplFoot=[-2.27,-.13];
 let [first,last]=hall('east-stair-hall',[[eu,ev+2.34],[-.45,-1.95],[-.79,-.57],bplFoot],2.45,COPLEY_EAST);
 connect(bplUnpaid.id,first);
 const bplTop=stair('bpl','bpl',bplFoot,[[[-2.35,4.17],14],[[2.02,5.63],15],[null,15]],2.16,COPLEY_EAST,last);
 // The westbound platform is geographically offset; its deck opening and
 // fare controls do not share geometry or payable state with eastbound.
 const westDeck=run('west-deck',[wu,-14.05],[wu,-15.18],4.15,COPLEY_DECK,COPLEY_DECK,{kind:'deck',side:COPLEY_WEST});
 const westPaid=run('west-paid',[wu,-15.11],[wu,wv],4.12,COPLEY_DECK,COPLEY_DECK,{side:COPLEY_WEST,paid:true});
 const westUnpaid=run('west-unpaid',[wu,wv],[wu,wv-4.0],4.12,COPLEY_DECK,COPLEY_DECK,{side:COPLEY_WEST});
 connect(westDeck.id,westPaid.id);connect(westPaid.id,westUnpaid.id,{bank:bWest});
 const junction=[60.58,-39.45];
 [first,last]=hall('dartmouth-unpaid',[[wu,wv-3.45],[59.1,-25.92],[58.8,-36.82],junction],3.24,COPLEY_WEST);
 connect(westUnpaid.id,first);
 const churchFoot=[55.36,-42.15],eastFoot=[69.35,-40.99];
 const [churchA,churchB]=hall('church-corridor',[junction,churchFoot],3.14,COPLEY_WEST);
 const [eastA,eastB]=hall('east-corridor',[junction,[65.2,-43.72],eastFoot],2.67,COPLEY_WEST);
 connect(last,churchA);connect(last,eastA);
 const churchBase=landing('church-foot',churchFoot,COPLEY_WEST);
 connect(churchB,churchBase.id);
 const churchTop=stair('church','church',churchFoot,[[[54.34,-33.7],18],[null,18]],2.14,COPLEY_WEST,churchBase.id);
 const eastTop=stair('east','east',eastFoot,[[[67.41,-35.45],19],[null,18]],2.06,COPLEY_WEST,eastB);
 const [escA,escB]=hall('church-escalator-corridor',[churchFoot,[52.71,-42.44]],2.03,COPLEY_WEST);
 connect(churchBase.id,escA);
 const escEnd=[51.76,-25.65],escDoor=[53.05,-24.45];
 const esc=run('church-escalator',[52.71,-42.44],escEnd,1.22,COPLEY_DECK,streetY(...escDoor),{kind:'escalator',side:COPLEY_WEST,speed:.55,facility:439});
 connect(escB,esc.id);
 const escLanding=run('church-escalator-top',escEnd,escDoor,1.68,esc.h1,esc.h1,{kind:'landing',side:COPLEY_WEST,door:'church'});
 connect(esc.id,escLanding.id);
 const lifts=[];
 function lift(door,side,previous,route){
  const d=copleyDoors[door],at=d.point,[a,b]=hall(door+'-approach',[...route,at],2.38,side);
  connect(previous,a);
  const lo=COPLEY_DECK,hi=streetY(...at),last=route.at(-1),n=Math.hypot(last[0]-at[0],last[1]-at[1]);
  const dir=[(at[0]-last[0])/n,(at[1]-last[1])/n],tip=t=>at.map((v,i)=>v+t*dir[i]);
  const p=run(door+'-cab',tip(-.91),tip(.91),2.04,lo,lo,{kind:'lift',side,door,hi,facility:d.lift});
  cells.get(b).b=tip(-.16);const lower=cells.get(b);
  Object.assign(lower,ramp(lower.a,lower.b,2.38));
  connect(b,p.id,{lift:true});lifts.push(p);
  return p.id;
 }
 const bplLift=lift('bpl-lift',COPLEY_EAST,bplUnpaid.id,[[eu,ev+2.34],[-5.12,-2.46],[-7.75,-.14]]);
 const churchLift=lift('church-lift',COPLEY_WEST,churchBase.id,[churchFoot,[55.14,-44.7]]);
 const outside=[[bplTop,'bpl'],[bplLift,'bpl-lift'],[churchTop,'church'],[escLanding.id,'church'],[churchLift,'church-lift'],[eastTop,'east']];
 // Actual street movement follows the already drawn pavement and crossings.
 // A small apron only connects the doors, not arbitrary paths across roads.
 const space=district.navigation();
 const addRect=(x0,z0,x1,z1)=>space.surfaces.push(streetRect(x0,z0,x1,z1).map(districtPoint));
 addRect(-13,-1.27,5,3.85);
 addRect(48.0,-26.65,56.8,-22.55);
 addRect(50.25,-51.25,56.7,-45.7);
 addRect(68.7,-34.4,75,-28.2);
 for(const [a,b,w] of copleyCrossings)space.surfaces.push(streetBand(a,b,w).map(districtPoint));
 const street=compileStreetNavigation(space);
 return {cells,joins,outside,street,streetY,lifts,support,deck:{[COPLEY_EAST]:eastMouth.id,[COPLEY_WEST]:westDeck.id},
   canStreet(x,z,r=0.19){return street.passable(districtPoint([x,z]),r)},
   crossStreet(from,to){return street.route(districtPoint(from),districtPoint(to)).map(pt=>[c*pt[0]-s*pt[1],s*pt[0]+c*pt[1]])}};
}
