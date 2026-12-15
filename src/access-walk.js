import stationData from '../data/station-visits.json' with {type:'json'};
import {laneFor} from './landing-plan.js';
import {landingOf} from './landmark-paths.js';
// Platform/hall interface. There is one authoritative point and facing for
// an opening. Geometry, picking, collision, and camera transforms all use it.
import {openingKey,openingPoint,openingAxis,openingCoordinates,doorwayLimit} from './station-openings.js';
import {deckGroups} from './interchanges.js';
import {pathToDoor,BODY} from './walking.js';
import {lengthOfWalk} from './transfer-walk.js';

export const berthKey=st=>'berth/'+(deckGroups[st.id]??st.id);
export const portalFor=(nav,side,option)=>nav?.portals?.find(q=>q.side===side&&q.key===openingKey(option));
export const canLand=(nav,q)=>nav.canStand(q.d,q.x,{side:q.side,radius:BODY});
export const byKey=(portals,option)=>portals.find(q=>q.key===openingKey(option));

export function approachOpening(person,q){
 const {side,nav}=person;
 if(!q||q.side!==side||!canLand(nav,q))return null;
 const landing=openingPoint(q);
 const at=openingCoordinates(q,person.d,person.x);
 const distance=Math.abs(at.x)<doorwayLimit(q)&&at.s<=0?Math.min(-at.s,.95):.95;
 for(const offset of [distance,.61,.35,0]){
  const entry=openingPoint(q,-offset);
  if(!nav.canStand(entry.d,entry.x,{side,radius:BODY}))continue;
  const path=pathToDoor(nav,person,entry,side);
  if(!path?.length)continue;
  if(offset>.002){
   const last=pathToDoor(nav,entry,landing,side);
   if(!last||last.length!==1)continue;
   if(lengthOfWalk(person,path)<.001)path.splice(0,path.length);
   path.push(landing);
  }
  return {q,landing,path,length:lengthOfWalk(person,path)};
 }
 return null;
}

// Check the actual line segment travelled this simulation tick, not the
// centre of a circular hotspot. Walking sideways past a stair cannot enter.
export function enteringOpening(a,before,input,pan){
 if(!a.outside||a.cross||!a.nav?.portals?.length||Math.hypot(input.forward,input.right)<.06)return null;
 for(const q of a.nav.portals){
  if(q.side!==a.side||Math.abs(a.d-q.d)>1.12||Math.abs(a.x-q.x)>1.12)continue;
  const here=openingCoordinates(q,a.d,a.x);
  if(Math.abs(here.x)>doorwayLimit(q)||here.s<-.001||here.s>.215||laneFor(q,here.x)!==q.key)continue;
  const last=openingCoordinates(q,before.d,before.x);
  const rel=pan-openingAxis(q).yaw;
  const toward=input.forward*Math.cos(rel)+input.right*Math.sin(rel);
  if(toward<.041||here.s<last.s-.0001||last.s>.16)continue;
  return {q,s:Math.max(0,here.s),x:here.x};
 }
 return null;
}
export function arrivalOpening(target,from,start,option){
 if(!target)return null;
 const nav=target.nav;
 const key=start.special==='ramp'?start.key:berthKey(from.stop);
 // A passage to a third line can finish at a different flight from
 // the fastest route back. Match the actual stair endpoints first.
 const last=option?.pathways?.findLast(s=>s.stairCount);
 const edge=stationData.edges[last?.id];
 const matching=q=>{
  const opposite=stationData.edges[q.first];
  return edge&&opposite&&opposite[0]===edge[1]&&opposite[1]===edge[0];
 };
 const priorities=nav.portals.filter(q=>canLand(nav,q)).sort((a,b)=>{
  const rank=q=>Number(!matching(q))*1000+Number(q.key!==key)*100+Number(q.side!==target.landing.side)*10+
    Number(q.label.line!==(from.route.startsWith('Green')?'Green':from.route))*2+
    Number(q.kind!==start.kind);
  return rank(a)-rank(b);
 });
 const end=priorities[0];
 if(!end&&target.stop.id==='70276')return {...target.landing,kind:'passage',face:1,width:2.39,height:2.6,open:true,stopId:target.stop.id,key:'berth/70275'};
 if(!end)return null;
 // Do not change the rail state until feet reach this point.
 target.landing=openingPoint(end);
 return end;
}

export function openingChoice(q,options){
 const same=options.filter(o=>q.key===openingKey(o));
 return same.find(landingOf)??same.find(o=>q.options[0]===o.id)??same.find(o=>!o.variant)??same[0];
}
export function alternateRamp(q,list){
 return q.special==='ramp'?list.find(o=>o.kind==='reverse'&&o.stationId==='place-harsq'&&!o.variant):null;
}
