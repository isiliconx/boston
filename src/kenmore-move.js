import {KENMORE_DECK} from './kenmore-fit.js';
import {kenmoreFloor,kenmorePoint} from './kenmore-floors.js';

const BODY=.182,MOVE_LIMIT=.041,JOIN=.105,SEAM_H=.034;
const around=[[BODY,0],[-BODY,0],[0,BODY],[0,-BODY]];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const room=p=>p?.kind==='stairs'||p?.kind==='escalator'||p?.kind==='ramp';
const waitNear=(p,c,x,z,t=.35)=>p.support(x,z,t)&&Math.min(Math.abs(p.along(x,z)),Math.abs(p.length-p.along(x,z)))<c;
const floorMatch=(h,y,eps=.146)=>Math.abs(h-y)<eps;
const eps=.00001;
const signAngle=(l,level)=>{
 const angle=l.angle+(level.doorSign===-1?Math.PI:0);
 return [Math.sin(angle),Math.cos(angle)];
};
const cabBound=(l,[x,z],r=0)=>Math.abs(x-l.at[0])<l.width*.5-r&&Math.abs(z-l.at[1])<l.width*.5-r;
const carId=l=>'lift:'+l;
const isCab=s=>s.cell.startsWith('lift:');
const isIsland=s=>s.cell.startsWith('island:');
const islandOf=id=>id.slice('island:'.length);

function whichLevel(l,car){return l.levels[car.at];}
function applies(level,s){
 if(level.area==='street')return s.cell==='street';
 if(level.area==='platform')return s.cell==='island:'+level.island;
 return level.area===s.cell;
}
function permitted(level,s){
 const paid=level.area==='platform'||level.zone==='paid';return paid===s.paid;
}
function validLevel(plan,l,level,p,r=0){
 if(level.area==='street')return plan.street.passable(p,r);
 if(level.area==='platform')return plan.islands.find(v=>v.id===level.island).contains(...p,r);
 return plan.cells.get(level.area).support(...p,-r);
}
function liftMouth(l,level,p,r=0){
 const [u,v]=signAngle(l,level),[x,z]=p,dx=x-l.at[0],dz=z-l.at[1],offset=dx*u+dz*v;
 return Math.abs(dx*v-dz*u)<l.width*.47-r&&offset>l.width*.24&&offset<l.width*.72;
}
export function startKenmoreWalk(plan,cell,point){
 const [x,z]=point, p=plan.cells.get(cell);
 const floor=p?.support(x,z)?kenmoreFloor(p,x,z):cell==='street'&&plan.street.passable(point,0)?plan.outdoorY(x,z):
  isIsland({cell})&&plan.islands.find(q=>q.id===islandOf(cell))?.contains(x,z)?KENMORE_DECK:null;
 if(floor===null)return null;
 return {x,z,y:floor,cell,paid:p?.zone==='paid'||isIsland({cell}),gates:0,lastGate:null,
  distance:0,lifts:new Map(plan.lifts.map(l=>[l.id,{y:l.levels[0].y,at:0,target:0,open:true,elapsed:0,start:l.levels[0].y}]))};
}
function liftChoices(plan,s,x,z){
 for(const l of plan.lifts){
  const car=s.lifts.get(l.id),level=whichLevel(l,car),p=[x,z];
  if(isCab(s)&&s.cell===carId(l.id)){
   if(!car.open)return cabBound(l,p,BODY)?{...s,x,z}:null;
   if(liftMouth(l,level,p,BODY*.6)&&!cabBound(l,p,BODY*.55)&&validLevel(plan,l,level,p,0)&&permitted(level,s)){
    const cell=level.area==='platform'?'island:'+level.island:level.area;
    return {x,z,y:level.y,cell};
   }
   return cabBound(l,p,BODY*.64)||liftMouth(l,level,p,BODY*.75)?{x,z,y:car.y,cell:s.cell}:null;
  }
  if(!cabBound(l,p,BODY*.46)||!floorMatch(car.y,s.y,.08))continue;
  if(car.open&&applies(level,s)&&permitted(level,s)&&liftMouth(l,level,[s.x,s.z],0))return {x,z,y:car.y,cell:carId(l.id)};
  return false;
 }
 return undefined;
}
function candidates(plan,s,x,z){
 const from=plan.cells.get(s.cell),res=[];
 if(from){
  res.push({cell:from});
  for(const e of plan.links.get(from.id)){
   const to=plan.cells.get(e.id);
   if(e.gate&&(!plan.gateAt.opens.some(([a,b])=>z>a+BODY*.41&&z<b-BODY*.41)||Math.abs(x-plan.gateAt.x)>.20))continue;
   if(!to.support(s.x,s.z,.215)||!from.support(x,z,.237))continue;
   res.push({cell:to,edge:e});
   // Small turns can touch more than two authored floor edges; never hop
   // over a fare bank or ups-only escalator while taking the overlap.
   if(!e.gate&&!e.oneway&&to.support(s.x,s.z,.14)&&Math.abs(kenmoreFloor(to,s.x,s.z)-s.y)<.08){
    for(const e2 of plan.links.get(to.id)){
     if(e2.gate||e2.oneway||e2.id===s.cell||res.some(q=>q.cell.id===e2.id))continue;
     const next=plan.cells.get(e2.id);
     if(next.support(s.x,s.z,.13)&&next.support(x,z,.135)&&Math.abs(kenmoreFloor(next,s.x,s.z)-s.y)<.078)res.push({cell:next,edge:e2});
    }
   }
  }
 }else if(isIsland(s)){
  for(const t of plan.mouths){
   if(t.island!==islandOf(s.cell))continue;
   const cell=plan.cells.get(t.id);
   if(waitNear(cell,.48,s.x,s.z)&&cell.along(x,z)<.44&&cell.along(x,z)>=-.12)res.push({cell});
  }
 }else if(s.cell==='street'){
  for(const cell of plan.cells.values())if(cell.door&&cell.kind!=='escalator'&&waitNear(cell,.58,s.x,s.z)&&cell.along(x,z)>cell.length-.45)res.push({cell});
 }
 return res.filter(({cell,edge})=>{
  const along=cell.along(x,z),off=cell.lateral(x,z),enter=along-cell.along(s.x,s.z);
  if(cell.kind==='escalator'&&enter<-.0004)return false;
  if(!cell.support(x,z,from===cell&&room(cell)?.153:JOIN)||!floorMatch(s.y,kenmoreFloor(cell,x,z),(!from||cell===from)? .146:SEAM_H))return false;
  if(edge?.gate&&((edge.reverse&&s.paid)||(!edge.reverse&&!s.paid)))return false;
  if(edge?.gate&&(edge.reverse?x<plan.gateAt.x:x>plan.gateAt.x))return false;
  if((room(cell)||cell.id===s.cell)&&Math.abs(off)<cell.width*.5-BODY*.71)return true;
  return Math.abs(off)<cell.width*.5-BODY*.65;
 });
}
function aroundIsland(plan,id,x,z,p){
 const island=plan.islands.find(q=>q.id===id);
 if(!island?.contains(x,z,BODY))return false;
 for(const m of plan.mouths){
  if(m.island!==id||m.id===p?.id)continue;
  const c=plan.cells.get(m.id),a=c.along(x,z),y=kenmoreFloor(c,x,z);
  // Solid skirt / closed stair side occupies deck only while low enough to
  // obstruct someone. A higher open soffit is walkable only with headroom.
  if(a>.27&&a<c.length&&y<KENMORE_DECK+2.66&&Math.abs(c.lateral(x,z))<c.width*.5+BODY*.24)return false;
 }
 return true;
}
function moveOne(plan,s,x,z){
 const l=liftChoices(plan,s,x,z);
 if(l!==undefined)return l||null;
 const from=plan.cells.get(s.cell),choices=candidates(plan,s,x,z);
 const choiceScore=({cell})=>{
  const a=cell.along(x,z),fromA=cell.along(s.x,s.z),v=a-fromA;
  if(from&&cell!==from&&room(from)&&from.along(x,z)>from.length+.013&&Math.abs(kenmoreFloor(cell,x,z)-s.y)<SEAM_H)return -4;
  if(cell.kind==='escalator'&&cell.id===s.cell&&a>cell.length-.034)return 2;
  if(room(cell)&&a>=eps&&a<=cell.length-eps){
   if(cell.id===s.cell&&Math.abs(v)>.0014)return -3;
   if(Math.abs(v)>Math.hypot(x-s.x,z-s.z)*.64&&((a<.34&&v>0)||(a>cell.length-.34&&v<0)))return -2;
  }
  if(cell.id===s.cell&&cell.support(x,z,-.012))return -.38;
  return .09-Math.max(-.1,Math.min(a,cell.length-a))*.08;
 };
 choices.sort((a,b)=>choiceScore(a)-choiceScore(b));
 const exiting=from?.door&&from.along(x,z)>from.length-.255;
 const outside=(s.cell==='street'||exiting)&&plan.street.passable([x,z],BODY)&&floorMatch(s.y,plan.outdoorY(x,z),s.cell==='street'?.12:SEAM_H);
 if(outside&&(!choices.length||exiting&&from.along(x,z)>from.length||!choices.some(q=>kenmoreFloor(q.cell,x,z)<plan.outdoorY(x,z)-.016)))
  return {x,z,y:plan.outdoorY(x,z),cell:'street'};
 const tier=isIsland(s)?islandOf(s.cell):from?.side;
 const deck= tier && (isIsland(s)||from.along(x,z)<.03)&&floorMatch(s.y,KENMORE_DECK,SEAM_H)&&aroundIsland(plan,tier,x,z,from);
 if(deck&&(!choices.length||isIsland(s)&&!choices.some(({cell})=>cell.along(x,z)>=0&&cell.along(x,z)>cell.along(s.x,s.z))||from&&from.along(x,z)<0))
  return {x,z,y:KENMORE_DECK,cell:'island:'+tier};
 for(const {cell,edge} of choices){
  const y=kenmoreFloor(cell,x,z),core=around.every(([u,v])=>cell.support(x+u,z+v,.10)||choices.some(q=>q.cell.support(x+u,z+v,.11)&&floorMatch(y,kenmoreFloor(q.cell,x+u,z+v),.21))||
   from?.support(x+u,z+v,.10)&&floorMatch(y,kenmoreFloor(from,x+u,z+v),.20)||
   tier&&aroundIsland(plan,tier,x+u,z+v,cell)&&floorMatch(y,KENMORE_DECK,.17)||
   exiting&&plan.street.passable([x+u,z+v],0)||outside&&plan.street.passable([x+u,z+v],0));
  if(!core&&!(from===cell&&room(cell)&&Math.abs(cell.lateral(x,z))<cell.width*.5-BODY*.62&&
   (cell.along(x,z)<.15||cell.along(x,z)>cell.length-.164))&&!(from&&edge&&!edge.gate&&cell.support(x,z,.117)&&from.support(x,z,.225)&&
   Math.min(Math.abs(cell.along(x,z)),Math.abs(cell.along(x,z)-cell.length))<.36)&&!(from&&plan.links.get(from.id).some(e=>e.gate)&&Math.abs(x-plan.gateAt.x)<.24&&
   plan.gateAt.opens.some(([a,b])=>z>a+BODY*.41&&z<b-BODY*.41)))continue;
  const event=edge?.gate?{paid:!!edge.reverse,lastGate:edge.reverse?plan.gateAt.idIn:plan.gateAt.idOut,gates:s.gates+1}:{};
  return {x,z,y,cell:cell.id,...event};
 }
 return deck?{x,z,y:KENMORE_DECK,cell:'island:'+tier}:outside?{x,z,y:plan.outdoorY(x,z),cell:'street'}:null;
}
export function walkKenmore(plan,s,dx,dz,dt=0){
 const p=plan.cells.get(s.cell);
 if(p?.kind==='escalator'){
  const advance=p.speed*dt-Math.min(0,dx*p.u+dz*p.v);
  dx+=advance*p.u;dz+=advance*p.v;
 }
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/MOVE_LIMIT));
 for(let i=0;i<n;i++){
  const x=s.x+dx/n,z=s.z+dz/n;
  const q=moveOne(plan,s,x,z)||moveOne(plan,s,x,s.z)||moveOne(plan,s,s.x,z);
  if(!q)break;
  s.distance+=Math.hypot(s.x-q.x,s.y-q.y,s.z-q.z);Object.assign(s,q);
 }
 return s;
}
export function kenmoreLiftNearby(plan,s){
 for(const l of plan.lifts){
  const range=isCab(s)?s.cell===carId(l.id):distance(l.at,[s.x,s.z])<1.85;
  if(!range)continue;
  if(isCab(s)||l.levels.some(level=>applies(level,s)&&permitted(level,s)))return l;
 }
 return null;
}
export function requestKenmoreLift(plan,s,id,desired){
 const l=kenmoreLiftNearby(plan,s);
 if(!l||l.id!==id)return false;
 const c=s.lifts.get(id),inside=s.cell===carId(id);if(!c.open)return false;
 const eligible=l.levels.map((level,i)=>({level,i})).filter(({level,i})=>permitted(level,s)&&
   (inside?i!==c.at:applies(level,s)&&floorMatch(level.y,s.y,.08)));
 // 972 is two valid operations separated by fare control. Callers in an
 // unpaid zone are offered street/lobby only, not a ride past the gate.
 const goal=Number.isInteger(desired)?eligible.find(q=>q.i===desired):eligible[0];
 if(!goal)return false;
 if(goal.i===c.at)return true;
 c.open=false;c.target=goal.i;c.start=c.y;c.elapsed=0;
 return true;
}
export function tickKenmoreLifts(plan,s,dt){
 for(const l of plan.lifts){
  const c=s.lifts.get(l.id);if(c.open)continue;
  c.elapsed+=dt;const d=l.levels[c.target].y-c.start, travel=Math.abs(d)/1.23+.66;
  const q=Math.max(0,Math.min(1,(c.elapsed-.68)/travel)),smooth=q*q*(3-2*q);
  c.y=c.start+smooth*d;if(s.cell===carId(l.id))s.y=c.y;
  if(c.elapsed>travel+1.03){c.at=c.target;c.y=l.levels[c.at].y;c.open=true;}
 }
}
