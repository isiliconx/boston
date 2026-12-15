import {sectionAt} from './geometry.js';
import {platformNavigation} from './station-navigation.js';
import {LEVEL_DECKS,MEDFORD_DECKS,medfordDeck,jfkDeck} from './level-decks.js';

// A shared station name, a left-hand door, and even a common parent stop are
// insufficient. These pairs describe one documented physical island.
export const SHARED_ISLANDS=Object.freeze({
  ...LEVEL_DECKS,
  ...Object.fromEntries(Object.entries(MEDFORD_DECKS).map(([id,m])=>[id,{
   ...m,medford:true,type:'surface',windows:[[-38,38],[-38,38]]
  }])),
  'place-astao':Object.freeze({route:'Orange',type:'surface',stops:Object.freeze(['70278','70279'])}),
  'place-mlmnl':Object.freeze({route:'Orange',type:'surface',stops:Object.freeze(['70034','70035'])}),
  'place-pktrm':Object.freeze({route:'Red',type:'tunnel',dual:true,stops:Object.freeze(['70075','70076'])}),
});
const SIDE=-1, RADIUS=.25, CENTRAL=21;
const X_LIMIT=.075,Y_LIMIT=.10,ANGLE_LIMIT=3*Math.PI/180;
const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
const realDirection=d=>d===0||d===1;

function islandRule(path,stop,side){
  if(!stop||!realDirection(path?.direction))return null;
  const rule=SHARED_ISLANDS[stop.parentId]??jfkDeck(path,stop);
  if(rule?.medford)return (side===undefined||side===SIDE)&&medfordDeck(path,stop,'surface')?rule:null;
  if(rule?.route!==path.route||rule.stops[path.direction]!==stop.id)return null;
  if(rule.dual)return side===SIDE&&stop.side===0&&stop.layout==='dual'&&
    ['Red-1','Red-3'].some(branch=>path.id===branch+'-'+path.direction)?rule:null;
  return (side===undefined||side===SIDE)&&stop.side===SIDE&&stop.layout==='island'?rule:null;
}

// Only exact directional children. This is a topology query, not a boarding
// permit or confirmation that a train is actually approaching.
export function islandMatches(network,path,stop,{sourceSide,preferredPathId}={}){
  const rule=islandRule(path,stop,sourceSide);
  if(!rule||!Array.isArray(network?.paths)||!path.stops?.some(s=>s.id===stop.id&&s.parentId===stop.parentId&&islandRule(path,s,sourceSide)===rule))return [];
  const matches=network.paths.flatMap(to=>{
    if(to.id===path.id||to.route!==path.route||to.direction!==1-path.direction)return [];
    if(preferredPathId&&to.id!==preferredPathId)return [];
    const index=to.stops.findIndex(s=>s.parentId===stop.parentId&&s.id===rule.stops[to.direction]);
    const target=to.stops[index];
    return index>=0&&index<to.stops.length-1&&islandRule(to,target,SIDE)===rule?[{path:to,stop:target,index,direction:to.direction}]:[];
  });
  // The physical Red berth is shared by both branch services. Prefer its
  // same-branch reverse frame for display unless a specific path is chosen.
  if(rule.dual&&!preferredPathId){
    const sameBranch=path.id.slice(0,-1)+(1-path.direction);
    matches.sort((a,b)=>Number(b.path.id===sameBranch)-Number(a.path.id===sameBranch));
  }
  if(rule.medford)matches.sort((a,b)=>Number(b.path.primary)-Number(a.path.primary));
  return matches;
}

function berth(frame,requested,side){
  if(typeof frame!=='function'||!frame.fromNative||typeof frame.point!=='function'||typeof frame.yaw!=='function')return null;
  const path=frame.path,index=path?.stops.findIndex(s=>s.id===requested?.id&&s.parentId===requested?.parentId)??-1;
  const stop=path?.stops[index];
  const rule=islandRule(path,stop,side);
  if(!rule)return null;
  const section=sectionAt(path,stop.d);
  // Only the audited model and level for each island; never infer a deck
  // between platform IDs on different structures.
  if(section.type!==rule.type)return null;
  const nav=platformNavigation({route:path.route,stop,type:section.type,frame});
  if(!nav?.sample(stop.d,SIDE)?.inside)return null;
  const [lo,hi]=rule.windows?.[path.direction]??[-CENTRAL,CENTRAL];
  return {frame,path,stop,nav,index,lo,hi};
}

// Find the intersection with a target frame's normal rather than projecting
// to its nearest coarse sample. That makes the conversion reversible for
// points anywhere across the island, including a player's feet near an edge.
function projectXZ(target,world,expected){
  const {frame,nav}=target;
  let a=Math.max(nav.start,expected-8),b=Math.min(nav.end,expected+8);
  if(!(b>a))return null;
  const residual=d=>{
    const p=frame.point(d),yaw=frame.yaw(d);
    return (world.x-p.x)*Math.sin(yaw)+(world.z-p.z)*Math.cos(yaw);
  };
  let pa=residual(a);
  const pb=residual(b);
  if(!Number.isFinite(pa)||!Number.isFinite(pb)||pa*pb>0)return null;
  // Reject a fold or multiple possible correspondences, not simply the
  // branch that happened to converge first.
  let prev=pa;
  const sign=Math.sign(pb-pa);
  if(!sign)return null;
  for(let j=1;j<=8;j++){
    const q=residual(a+(b-a)*j/8);
    if((q-prev)*sign<0)return null;
    prev=q;
  }
  for(let i=0;i<27;i++){
    const d=(a+b)/2,p=residual(d);
    if(p*pa<=0)b=d;
    else {a=d;pa=p}
  }
  const d=(a+b)/2,base=frame.point(d),yaw=frame.yaw(d);
  const x=(world.x-base.x)*Math.cos(yaw)-(world.z-base.z)*Math.sin(yaw),y=world.y-base.y;
  const point=frame.point(d,x,y);
  return point.distanceTo(world)<=5e-6?{d,x,y,yaw}:null;
}

const inWindow=(b,d)=>d>=b.stop.d+b.lo-1e-5&&d<=b.stop.d+b.hi+1e-5;
const guess=(from,to,d)=>to.stop.d-(d-from.stop.d);
const canStand=(berth,d,x)=>berth.nav.walkSpans(d,{side:SIDE,radius:RADIUS+.002})
  .some(([lo,hi])=>x>lo+2e-6&&x<hi-2e-6);

function edgeGate(from,to,d){
  const a=from.nav.sample(d,SIDE);
  if(!a?.inBounds||a.width<2*RADIUS+.5)return null;
  const world=from.frame.point(d,a.back,a.floor);
  const p=projectXZ(to,world,guess(from,to,d));
  if(!p||Math.abs(wrap(from.frame.yaw(d)-p.yaw-Math.PI))>ANGLE_LIMIT)return null;
  const b=to.nav.sample(p.d,SIDE);
  if(!b?.inBounds||Math.abs(p.x-b.edge)>X_LIMIT||Math.abs(p.y-b.floor)>Y_LIMIT)return null;
  return {a,b,p,gaps:{edge:p.x-b.edge,floor:p.y-b.floor}};
}

function mapPose(from,to,pose){
  if(!pose||!Number.isFinite(pose.d)||!Number.isFinite(pose.x)||!inWindow(from,pose.d))return null;
  if(pose.side!==undefined&&pose.side!==SIDE)return null;
  if(pose.yaw!==undefined&&!Number.isFinite(pose.yaw)||pose.y!==undefined&&!Number.isFinite(pose.y))return null;
  const a=from.nav.sample(pose.d,SIDE,pose.x);
  if(!a?.inBounds||!canStand(from,pose.d,pose.x))return null;
  const sourceY=pose.y??a.floor;
  if(Math.abs(sourceY-a.floor)>Y_LIMIT)return null;
  const world=from.frame.point(pose.d,pose.x,sourceY);
  const p=projectXZ(to,world,guess(from,to,pose.d));
  if(!p||!inWindow(to,p.d)||!canStand(to,p.d,p.x))return null;
  const b=to.nav.sample(p.d,SIDE,p.x);
  if(!b?.inBounds||Math.abs(p.y-b.floor)>Y_LIMIT||!edgeGate(from,to,pose.d)||!edgeGate(to,from,p.d))return null;
  return {d:p.d,x:p.x,y:p.y,yaw:wrap(from.frame.yaw(pose.d)+(pose.yaw??0)-p.yaw),
    side:SIDE,world,sourceFloor:a.floor,targetFloor:b.floor,verticalOffset:p.y-b.floor};
}

function edgeEntry(from,to,pose,door){
  if(door?.side!==SIDE||!Number.isFinite(door.d)||!Number.isFinite(door.half)||door.half<=.18)return null;
  const p=mapPose(from,to,pose);
  if(!p||Math.abs(p.d-door.d)>=door.half-.18)return null;
  const target=to.nav.sample(p.d,SIDE,p.x);
  const stopEdge=SIDE*(p.x-target.edge);
  if(stopEdge<RADIUS||stopEdge>=.49||
    Number.isFinite(door.edge)&&Math.abs(door.edge-to.nav.sample(door.d,SIDE).edge)>.075)return null;
  return {...p,edgeDistance:stopEdge,doorOffset:p.d-door.d};
}

// Sample a full transverse walking corridor in both navigation meshes. This
// is a planning hint, not permission to skip the usual per-step collisions.
function straightAcross(from,to,d){
  const gate=edgeGate(from,to,d);
  if(!gate)return false;
  const {a}=gate,margin=RADIUS+X_LIMIT+.025;
  const near=a.edge-margin,far=a.back+margin,steps=Math.ceil((near-far)/.16);
  if(steps<2)return false;
  for(let i=0;i<=steps;i++){
    const x=near+(far-near)*i/steps;
    if(!mapPose(from,to,{d,x}))return false;
  }
  return true;
}

function corridors(from,to){
  const result=[];
  let start=null;
  // A 2-metre-wide longitudinal window leaves room for a full person while
  // walking across a platform and around independently modeled fixtures.
  for(let j=from.lo;j<=from.hi+1;j++){
    const safe=j<=from.hi&&straightAcross(from,to,from.stop.d+j);
    if(safe&&start===null)start=j;
    if(!safe&&start!==null){
      if(j-start>=3)result.push([from.stop.d+start,from.stop.d+j-1]);
      start=null;
    }
  }
  return result;
}

// A read-only proof of overlap for one pair of metric frames. This does not
// switch a run, synthesize service, move a player or open a door.
export function createIslandTransfer({fromFrame,fromStop,toFrame,toStop,sourceSide}={}){
  const from=berth(fromFrame,fromStop,sourceSide),to=berth(toFrame,toStop,SIDE);
  if(!from||!to||from.path.id===to.path.id||from.stop.parentId!==to.stop.parentId||
     from.path.route!==to.path.route||from.path.direction===to.path.direction||
     to.index>=to.path.stops.length-1||from.index>=from.path.stops.length-1)return null;
  const forward=corridors(from,to),reverse=corridors(to,from);
  if(!forward.length||!reverse.length)return null;
  return {
    station:from.stop.parentId,source:{pathId:from.path.id,stopId:from.stop.id},target:{pathId:to.path.id,stopId:to.stop.id},forward,reverse,
    project:pose=>mapPose(from,to,pose),unproject:pose=>mapPose(to,from,pose),
    // Geometry of the waiting footprint only: the caller must pass the
    // actual target-side anchor and independently confirm open doors/dwell.
    entry:(pose,door,back=false)=>edgeEntry(back?to:from,back?from:to,pose,door),
    // A verified lateral traversal is useful for identifying boarding areas
    // but never substitutes for fresh arrival/doors and a real open leaf.
    canWalkAcross:(d,back=false)=>straightAcross(back?to:from,back?from:to,d),
    // A rider at a verified stepwell may momentarily cross closer to the
    // edge than a standing body radius. This exception maps just the
    // native lip point, never confers a boarding permit or projects a road.
    stepLip:pose=>{
      if(!inWindow(to,pose.d)||!edgeGate(to,from,pose.d))return null;
      const a=to.nav.sample(pose.d,SIDE,pose.x);
      const setback=a&&SIDE*(pose.x-a.edge);
      if(!a?.inBounds||Math.abs(a.floor-pose.y)>.002||setback<.18||setback>.24)return null;
      const p=projectXZ(from,to.frame.point(pose.d,pose.x,pose.y),guess(to,from,pose.d));
      const b=p&&from.nav.sample(p.d,SIDE,p.x);
      return p&&b?.inBounds&&inWindow(from,p.d)&&Math.abs(p.y-b.floor)<=Y_LIMIT?{d:p.d,x:p.x,y:p.y}:null;
    },
  };
}
