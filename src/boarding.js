import * as T from 'three';
import {clamp, mix} from './trainGeo.js';
import {trainStair} from './train-stairs.js';
import {buildStairHandoff} from './npc-stairs.js';
import {carSideX,sideDoors} from './trainSpec.js';
import {gaugeEnvelope,platformHalfLength} from './station-profiles.js';
import {riderLight} from './people-rig.js';
import {cabinRange,doorways} from './walking.js';
import {bowdoinDoorState,RELEASE_RATE} from './bowdoin-doors.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const road=new Set(['Red','Orange','Blue']);
const PATH_NAMES={
  Red:new Set(['Kendall/MIT']),
  Orange:new Set(['Forest Hills','Oak Grove']),
  Blue:new Set(['Orient Heights','Wonderland','Airport']),
};
const STEP=.385, WALK=1.06, DASH=1.27;
export const boardableStation=(route,station)=>PATH_NAMES[route]?.has(station?.name)??false;
const mixAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*clamp(t);
const smooth=(a,b,k)=>{const x=clamp((k-a)/(b-a));return x*x*(3-2*x);};

function centerDistance(train,run){
 const L=train.total??train.cars.reduce((x,c)=>x+c.length,0);
 return run.d+(L-train.cars[0].length)*.5;
}
export function candidateDoor(train,run,station){
 const car=train.cars[0],p=car.profile,route=run.path.route;
 if(!road.has(route)||!PATH_NAMES[route]?.has(station?.name)||!run.frame?.point||!run.frame?.curve)return null;
 const s=station.side<0?-1:1, edge=gaugeEnvelope(route), a=centerDistance(train,run);
 const primary=sideDoors(p,s).map(z=>[Math.abs(z-(route==='Orange'?0:route==='Blue'?-3.65:-2.25)),z]).sort((a,b)=>a[0]-b[0]);
 for(const [_,z] of primary){
   if(z>0||-z>=car.length*.41)continue;
   const d=a-z, offsets=[-1.95,0,1.95], curve=Math.max(...offsets.map(q=>Math.abs(run.frame.curve(d+q))));
   if(Math.abs(d-station.d)>platformHalfLength(route,station)-4||curve>.0017)continue;
   const point=run.frame.point(d), y0=run.frame.point(d-2).y,y1=run.frame.point(d+2).y;
   if(Math.abs(y1-y0)>.11)continue;
   const k=route==='Red'?10.45:route==='Orange'?9.8:7.35;
   const margin=Math.min(1.34,Math.max(0,s*run.frame.curve(d-k*.47),s*run.frame.curve(d),s*run.frame.curve(d+k*.47))*k*k*.57);
   const frontX=Math.abs(carSideX(p,p.floor));
   if(edge.edge+margin-frontX>.34)continue;
   const deck=run.frame.point(d,s*(edge.edge+margin),edge.height);
   const target=run.frame.point(d-1.01,s*(edge.edge+margin+1.02),edge.height);
   return {car,p,s,z,d,height:edge.height,edge:edge.edge+margin,point,deck,target,frontX};
 }
 return null;
}
function project(door){
 const {car,z,s,p,deck,target,frontX}=door,g=car.group;
 g.updateWorldMatrix(true,false);
 const deckLocal=g.worldToLocal(deck.clone()), targetLocal=g.worldToLocal(target.clone());
 const actualGap=deckLocal.x*s-frontX;
 if(actualGap<.03||actualGap>.36||Math.abs(deckLocal.y-p.floor)>.11||Math.abs(deckLocal.z-z)>.23)return null;
 const yaw=new T.Euler(0,0,0,'YXZ').setFromQuaternion(g.getWorldQuaternion(new T.Quaternion())).y;
 const floor=(x,z)=>mix(p.floor,deckLocal.y,smooth(frontX-.03,deckLocal.x*s+.07,x));
 const at=(x,z)=>g.localToWorld(V(x*s,floor(x,z),z));
 const start=at(p.width*.5-.765,z-.072), exitX=deckLocal.x*s;
 const points=[
  start,at(p.width*.5-.38,z-.060),at(frontX-.10,z-.008),
  at(exitX+.24,z+.028),target.clone()
 ];
 return {
  curve:new T.CatmullRomCurve3(points,false,'centripetal'),
  car:g, yaw, s, z, localDeck:deckLocal,
  shellX:p.width*.5, floor, exitX,
  rest:V(p.width*.5-.765,p.floor,z-.072).setX(s*(p.width*.5-.765)),
  threshold:actualGap, inv:g.matrixWorld.clone().invert(),
 };
}
function makeWalkData(plan){
 let {curve}=plan;
 const L=curve.getLength(), legs=[];
 const fromX=plan.inv;
 const sideX=s=>Math.abs(s.clone().applyMatrix4(fromX).x);
 // Never plant a foot on the rail-side gap itself.
 for(let i=0;i<2;i++){
  const phase=i*.5, sign=i?1:-1, steps=[];
  for(let j=-1;j<L/(STEP*2)+3;j++){
   let f=clamp((j+phase)*STEP*2+.24,0,L);
   let pos=curve.getPointAt(f/L), x=sideX(pos);
   if(x>plan.exitX+.01 && x<plan.exitX+.13){
    while(f<L&&sideX(pos)<plan.exitX+.145){f=Math.min(L,f+.018);pos=curve.getPointAt(f/L);}
   } else if(x>plan.shellX-.14&&x<plan.exitX+.01){
    const back=Math.max(0,f-.160);
    pos=curve.getPointAt(back/L);
    if(sideX(pos)>plan.shellX-.12){
      while(f<L&&sideX(pos)<plan.exitX+.14){f=Math.min(L,f+.018);pos=curve.getPointAt(f/L);}
    }else f=back;
   }
   const t=curve.getTangentAt(f/L);
   const right=V(t.z,0,-t.x).normalize();
   pos.addScaledVector(right,sign*.101);
   steps.push(pos);
  }
  legs.push(steps);
 }
 return {curve,L,legs};
}
function evaluate(walk,x,store){
 const {curve,L,legs}=walk;
 const u=clamp(x/L), phase=x/(STEP*2);
 curve.getPointAt(u,store.body);
 curve.getTangentAt(u,store.direction).normalize();
 const yaw=Math.atan2(store.direction.x,store.direction.z);
 const still=1-smooth(.03,.20,x)+smooth(L-.16,L-.018,x);
 for(let i=0;i<2;i++){
   const v=phase+i*.5;
   const step=Math.floor(v)+1, f=v-Math.floor(v), steps=legs[i];
   const planted=steps[Math.min(step,steps.length-1)];
   const next=steps[Math.min(step+1,steps.length-1)];
   const k=smooth(.49,1,f);
   const foot=store.feet[i];
   foot.copy(planted).lerp(next,k);
   foot.y+=.122*Math.sin(k*Math.PI);
   const rest=store.feetRest[i].copy(store.body);
   const side=V(store.direction.z,0,-store.direction.x).normalize();
   rest.addScaledVector(side,i?.103:-.103);
   foot.lerp(rest,clamp(still));
 }
 return {yaw,gait:Math.sin(phase*Math.PI*2),lift:.021*Math.sin(phase*Math.PI*4),still:clamp(still)};
}

export function createBoarding({train,run,actor,enabled=false}={}){
 const inactive={update(){},dispose(){},get state(){return 'idle';},actor:null};
 if(!enabled||!actor?.root||!road.has(run?.path?.route))return inactive;
 const {root}=actor;
 let state='queued',plan=null,walk=null,startTime=0,x=0,currentDoor=null,lastOpen=0,interruption=null,stationId=null;
 const store={body:V(),direction:V(),feet:[V(),V()],feetRest:[V(),V()]};
 let waitingDoorZ=null, waitingS=1, waitingEnd=0, rootYaw=0, attached=false;
 const release=()=>{root.visible=false;state='done';};
 function placeWaiting(station){
  const car=train.cars[0],p=car.profile;
  const s=station?.side<0?-1:1, doors=sideDoors(p,s);
  const target=run.path.route==='Red'?-2.25:run.path.route==='Blue'?-3.65:0;
  waitingDoorZ=doors.find(z=>Math.abs(z-target)<.4)??doors[0];
  waitingS=s;
  car.group.add(root);
  root.position.set(s*(p.width*.5-.765),p.floor,waitingDoorZ-.072);
  rootYaw=s*Math.PI/2;
  root.rotation.set(0,rootYaw,0);root.visible=true;attached=true;
  actor.poseIdle();
 }
 const isApproach=stop=>PATH_NAMES[run.path.route].has(stop?.name);
 function update({view='passenger',time=0,door=0,station=run.stop,reduced=false}={}){
  if(state==='done')return;
  const now=Number.isFinite(time)?time:0;
  if(reduced){
   if(!currentDoor&&attached){root.visible=false;return;}
   if(!currentDoor)return;
  }
  if(state==='queued'){
   if(!isApproach(station))return;
   // The actor is already on the train when the scenario begins. Mid-run gates
   // do not insert a new rider into a view that the user may be looking at.
   if(now>1.5){release();return;}
   placeWaiting(station);
   state='waiting';
  }
  if(state==='waiting'){
   root.visible=view!=='cab';
   const canLeave=run.automatic&&!run.live&&run.docked&&run.commandOpen&&door>=.996&&run.dwell>=4.1;
   if(!canLeave||reduced)return;
   currentDoor=candidateDoor(train,run,station);
   if(!currentDoor||Math.abs(currentDoor.z-waitingDoorZ)>.026||currentDoor.s!==waitingS){currentDoor=null;return;}
   const ready=project(currentDoor), scene=currentDoor.car.group.parent;
   if(!ready||!scene){currentDoor=null;return;}
   plan=ready;walk=makeWalkData(plan);startTime=now;lastOpen=now;stationId=station.id??station.name;
   root.visible=true;scene.attach(root);
   rootYaw=new T.Euler(0,0,0,'YXZ').setFromQuaternion(root.quaternion).y;
   state='walking';
  }
  if(state==='walking'){
   if(run.commandOpen&&door>=.996)lastOpen=now;
   if(!run.commandOpen||door<.965||run.speed>.03){
    if(!interruption){
     const closing=door>0?now-(1-door)/.56:lastOpen;
     const at=clamp((Math.max(closing,startTime)-startTime)*WALK,0,walk.L);
     const px=Math.abs(walk.curve.getPointAt(at/walk.L).applyMatrix4(plan.inv).x);
     interruption={t:clamp(closing,startTime,now),x:at,go:px>=plan.shellX-.023?1:-1};
    }
   }
   x=interruption?clamp(interruption.x+(now-interruption.t)*DASH*interruption.go,0,walk.L):clamp((now-startTime)*WALK,0,walk.L);
   const f=evaluate(walk,x,store);
   const fromYaw=rootYaw;
   const yaw=mixAngle(fromYaw,f.yaw,smooth(.017,.24,x));
   root.position.copy(store.body);root.rotation.set(0,yaw,0);
   root.visible=view!=='cab';
   actor.poseWalk({worldFeet:store.feet,gait:f.gait,lift:f.lift,still:f.still});
   if(x>=walk.L-.002){
    state='alighted';waitingEnd=now;
    actor.poseIdle();
   }else if(interruption?.go<0&&x<.002){
    plan.car.attach(root);root.position.copy(plan.rest);root.rotation.set(0,waitingS*Math.PI/2,0);
    actor.poseIdle();
    currentDoor=null;plan=null;walk=null;interruption=null;state='settled';
   }
  }
  if(state==='alighted'&&Math.abs(run.d-stationIdD())>110&&now-waitingEnd>4)release();
 }
 const stationIdD=()=>run.path.stops.find(s=>(s.id??s.name)===stationId)?.d??run.d;
 const dispose=()=>{actor.dispose();state='done';};
 return {update,dispose,actor,get state(){return state;},get transit(){return {x,plan,walk};}};
}

// Physically guarded exchange for the rigged crowd. No commands are sent to the
// train; door authority stays with Run/PlatformService.
const HANDOFF_PACE=1.13, RETREAT_PACE=1.73;
const tranV=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const travelInside=(p,z)=>p.id==='type8'&&Math.abs(z)>6.25?p.floor+.44:p.id==='type9'&&Math.abs(z)>6.62?p.floor+.28:p.floor;
const initialPr = (g,x,y,z)=>g.localToWorld(tranV(x,y,z));
const degree=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
function thresholdFrame(q){
 const aim=q.group.getWorldQuaternion(new T.Quaternion());
 return new T.Euler(0,0,0,'YXZ').setFromQuaternion(aim).y+q.side*Math.PI*.5;
}
function gateFit({g,frame,nav,side,p,z,d,point}){
 const floor=travelInside(p,z), stair=trainStair(p,z,side), shell=stair?.outer??(carSideX(p,floor)+.047), mid=p.width*.5;
 if(nav.street||!stair&&(p.heritage||p.id==='type7'||floor>p.floor+.12||p.doorW<1.27))return null;
 if(d<nav.start+.9||d>nav.end-.9)return null;
 const maxG=stair?.326:.39,minG=stair?-.014:-.026;
 let best=null,r=Infinity;
 for(let i=-9;i<=9;i++){
  const D=d+i*.061,v=nav.sample(D,side);
  if(!v?.inBounds||v.width<1.13||v.street)continue;
  const Y=nav.floorAt(D,v.edge,side),W=point(frame,D,v.edge,Y),Q=g.worldToLocal(W.clone());
  const xx=Q.x*side,zErr=Math.abs(z-Q.z),delta=Q.y-floor;
  if(xx-shell<minG||xx-shell>maxG||zErr>.127)continue;
  if(stair){
   const riser=stair.sillY-Q.y;
   // A raised boarding/lift platform may cover the bottom of a stairwell.
   // No imaginary intermediate landing or bridge is provided for it.
   if(riser<-.048||riser>.248||(xx-shell)+.185>Math.sqrt(Math.max(.01,.52**2-riser**2)))continue;
  }else if(Math.abs(delta)>.104)continue;
  if(zErr<r){r=zErr;best={d:D,wx:v.edge,delta,deck:W,local:Q,shell,side,group:g,z,floor,width:p.doorW,
   projection:g.matrixWorld.clone().invert(),gap:xx-shell,ix:stair?stair.inner-.223:mid-.70,profile:p,stair};}
 }
 return best;
}
export function berthDoors({train,trainD,run,station,nav,platformPosition,anchor=station?.d,maxDistance=44,preferredDoor}={}){
 if(!train?.cars?.length||!Number.isFinite(trainD)||!nav||!run?.frame||!platformPosition)return [];
 const s=nav.preferredSide;
 let rem=(train.total??train.cars.reduce((s,c)=>s+c.length,0))*.5;
 const options=[];
 for(const [index,car]of train.cars.entries()){
  const at=trainD+rem-car.length*.5,p=car.profile;
  rem-=car.length;
  if(Math.abs(at-anchor)>maxDistance+car.length*.5)continue;
  for(const z of sideDoors(p,s)){
   const d=at-z;
   if(Math.abs(d-anchor)>maxDistance)continue;
   if(Number.isFinite(preferredDoor)&&Math.abs(d-preferredDoor)>.80)continue;
   const g=car.sections?.[Number(p.articulated&&z>0)]??car.group;
   g.updateWorldMatrix(true,false);
   const variant=gateFit({g,frame:run.frame,nav,side:s,p,z,d,point:platformPosition});
   if(variant)options.push({...variant,car,index,key:index+'/'+z,route:run.path?.route});
  }
 }
 return options.sort((a,b)=>Math.abs(a.d-anchor)-Math.abs(b.d-anchor));
}
export function handoffPath({gate:q,platform,inside,point,frame,nav,safePath}){
 if(q.stair)return buildStairHandoff({gate:q,platform,inside,point,frame,nav,safePath});
 const s=q.side,g=q.group, z=q.z, edge=q.local.x*s;
 const D=platform.d,depth=(platform.x-q.wx)*s;
 if(depth<.53||Math.abs(D-q.d)>1.25||Math.abs(inside.z-z)>.68||inside.x*s<.34||inside.x*s>q.ix+.10)return null;
 const f=(x,z=q.z)=>initialPr(g,x*s,q.floor+.003,z);
 const neck=initialPr(g,q.local.x+s*.33,q.local.y+.003,z);
 const u={d:q.d,x:q.wx+s*.38}, v={d:D,x:platform.x};
 if(!safePath(nav,s,u,v,[],.345,.29))return null;
 const foot=point(frame,D,platform.x,nav.floorAt(D,platform.x,s)+.003);
 const p=[g.localToWorld(inside.clone()),f(q.shell-.27),
   f(q.shell-.04),q.deck.clone().add(tranV(0,.003,0)),neck,foot];
 // Keep the door channel perpendicular. A long diagonal through an open
 // doorway can still intersect the stile/skinned doorway poles.
 const L=[],sum=[0];let length=0;
 for(let i=0;i<p.length-1;i++){const l=p[i].distanceTo(p[i+1]);L.push(l);length+=l;sum.push(length);}
 if(length<.76||length>3.25)return null;
 function at(d,q=tranV()){
  for(let i=0;i<L.length;i++){
   if(d<=sum[i+1]||i===L.length-1){
    return q.copy(p[i]).lerp(p[i+1],L[i]>.0001?clamp((d-sum[i])/L[i]):0);
   }
  }
  return q.copy(p[p.length-1]);
 }
 return {at,sum,p,length,doorPlane:(sum[2]+sum[3])*.5,platform,inside,gate:q};
}
export const clearChoice=(path,at)=>at>=path.doorPlane?1:-1;

function boardingLanding(gate){
 const ix=gate.stair?gate.ix:Math.max(.46,gate.ix-.02);
 // The Type 8's outer stepwell is partly beside the cab partition.
 // The treads keep their real centerline; turn inward on the raised
 // landing toward the passenger-side end of the opening, not the cab.
 const z=gate.stair&&gate.profile.id==='type8'?
  gate.z-Math.sign(gate.z)*.35:gate.z+.112;
 return tranV(gate.side*ix,gate.floor+.003,z);
}

const nearXZ=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const BODY_MARGIN=.26;

// Route a newly boarded rider to a real free spot, before letting them
// start through the door. Coordinates stay in this car's articulated
// section, never in the moving world-space doorway or the player aisle.
export function planRiderBerth({gate,inside,people=[],pending=[],seats=[],eye}){
 const {car,profile:p,group,side,z}=gate,range=cabinRange(p);
 const floor=inside.y,section=p.articulated?Math.sign(z):0;
 const limit=p.heritage?.30:p.articulated?.42:p.id==='blue'?.43:.56;
 const half=p.width*.5;
 const body=[];
 for(const o of people){
  if(o.car!==car||o.claimed)continue;
  const pos=o.root?.position??o.actor?.root?.position;
  if(pos)body.push({pos,r:o.pose==='sit'?.49:.52});
  if(o.circulation)body.push({pos:o.circulation.path.end,r:.55});
 }
 for(const o of pending)if(o.gate?.car===car)body.push({pos:o.end,r:.60});
 if(eye?.isVector3){
  const q=group.worldToLocal(eye.clone());
  if(q.y>floor+.6&&q.y<floor+2.3&&Math.abs(q.x)<half+.10)body.push({pos:q,r:.65});
 }
 const flat=a=>a.z>=range.minZ+.13&&a.z<=range.maxZ-.13&&
  (!p.articulated||Math.sign(a.z)===section&&Math.abs(a.z)>p.artLength*.5+.30)&&Math.abs(travelInside(p,a.z)+.003-floor)<.008;
 function permitted(a){
  if(!flat(a))return false;
  if(Math.abs(a.x)>half-.265)return false;
  const s=Math.sign(a.x)||side;
  const D=sideDoors(p,s);
  for(const d of D){
   const stair=trainStair(p,d,s);
   if(stair&&Math.abs(a.z-d)<stair.width*.5+BODY_MARGIN&&Math.abs(a.x)>stair.inner-.204)return false;
  }
  // The central aisle is built clear. Outside it, do not stand on a seat
  // cushion or squeeze through the short front of a transverse row.
  if(Math.abs(a.x)>limit){
   for(const seat of seats){
    if(Math.sign(seat.x)!==s)continue;
    const transverse=Math.abs(Math.sin(seat.angle))<.2;
    const dz=Math.abs(seat.z-a.z),dx=Math.abs(seat.x-a.x);
    if(transverse?dz<.39&&dx<.43:dz<.44&&dx<.38)return false;
   }
  }
  return !body.some(q=>nearXZ(a,q.pos)<q.r);
 }
 function safePath(points){
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],n=Math.ceil(nearXZ(a,b)/.080);
   for(let j=i===1?1:0;j<=n;j++)if(!permitted(a.clone().lerp(b,j/Math.max(1,n))))return false;
  }
  return true;
 }
 function clearOfActiveDoors(target){
  const targetSide=Math.sign(target.x)||side;
  const margin=targetSide===side?.30:.20;
  return sideDoors(p,targetSide).every(d=>Math.abs(d-target.z)>(p.doorW*.5+margin));
 }
 const options=[];
 for(const s of [-side,side]){
  for(const dz of [.94,-.94,1.28,-1.28,1.65,-1.65,2.08,-2.08,2.48,-2.48,2.94,-2.94,3.55,-3.55]){
   const zz=z+dz;
   for(const absX of [half-.68,half-.78,half-.87]){
    if(absX<limit+.085)continue;
    const end=tranV(s*absX,floor,zz);
    if(!clearOfActiveDoors(end)||!permitted(end))continue;
    const straight=[inside.clone(),end];
    const center=[inside.clone(),tranV(0,floor,inside.z),tranV(0,floor,zz),end];
    const points=safePath(straight)?straight:safePath(center)?center:null;
    if(!points)continue;
    let cost=0;for(let h=1;h<points.length;h++)cost+=points[h-1].distanceTo(points[h]);
    options.push({points,end,cost:cost+(s===side?.78:0)-absX*.35});
    break;
   }
  }
 }
 const winner=options.sort((a,b)=>a.cost-b.cost)[0];
 if(!winner)return null; // No plausible standing room. Don't put someone in a doorway.
 const {points,end}=winner,parts=[];let length=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],d=a.distanceTo(b);
  if(d>.001){parts.push({a,b,from:length,d});length+=d;}
 }
 if(length<.65)return null;
 function at(s,out=tranV()){
  const x=clamp(s,0,length),p=parts.find(k=>x<=k.from+k.d)??parts.at(-1);
  return out.copy(p.a).lerp(p.b,clamp((x-p.from)/p.d));
 }
 function angle(t,a=tranV(),b=tranV()){
  at(t-.12,a);at(t+.13,b);return degree(a,b);
 }
 return {gate,group,parts,end,length,at,angle};
}

export function startRiderCirculation(path){
 return path?{path,distance:0,done:false,feet:[tranV(),tranV()],next:tranV(),a:tranV(),b:tranV()}:null;
}
export function walkRiderBerth(record,dt,{eye,animate=true,lighting,quality='near',reduced=false}={}){
 const state=record.circulation;
 if(!state||state.done)return false;
 const {path,feet,next,a,b}=state;
 const actor=record.actor,root=actor.root;
 const now=state.distance,t=Math.min(.13,Math.max(0,dt)),speed=.94;
 const d=Math.min(path.length,now+t*speed);
 path.at(d,next);
 // Once well inside, yield if a moving player deliberately steps into
 // this pocket. An approaching player cannot freeze the door itself.
 const clear=now>.60&&(Math.abs(root.position.z-path.gate.z)>path.gate.width*.5+.25||root.position.x*path.gate.side<.10);
 if(eye?.isVector3&&clear){
  const other=path.group.worldToLocal(eye.clone());
  if(Math.abs(other.y-next.y-1.55)<.57&&nearXZ(other,next)<.56&&nearXZ(other,next)<nearXZ(other,root.position)){
   if(animate)actor.animate(t,{pose:'idle',quality,cabin:true,lighting,reduced});
   return true;
  }
 }
 state.distance=d;
 root.position.copy(next);
 const yaw=path.angle(d,a,b);
 root.rotation.y=mixAngle(root.rotation.y,yaw,Math.min(1,t*9));
 if(d>=path.length-.0001){state.done=true;root.rotation.y=yaw;record.circulation=null;}
 if(!animate)return !state.done;
 // Foot plants are authored in car space so a departure never pulls a
 // live world-space foot plant backward through the floor or an end wall.
 const period=.66;
 for(const [i,foot]of feet.entries()){
  const offset=i*.5,phase=d/period+offset,n=Math.floor(phase),f=phase-n;
  const planted=(n-offset)*period+.21;
  const take=smooth(.56,1,f);
  path.at(planted+take*period,foot);
  if(f>.56)foot.y+=.049*Math.sin(take*Math.PI);
  const finish=smooth(path.length-.19,path.length,d);
  foot.lerp(path.end,finish);
  const u=path.angle(planted+take*period,a,b),X=i?-.090:.090;
  foot.x+=Math.cos(u)*X;
  foot.z-=Math.sin(u)*X;
  path.group.localToWorld(foot);
 }
 actor.animate(t,{pose:state.done?'idle':'walk',speed:state.done?0:speed,ground:undefined,quality,cabin:true,lighting,
  absoluteFeet:state.done?null:feet,shortStep:true,reduced,lookDown:.066});
 return !state.done;
}

function transferTail(path,at,circulation=null){
 const local=path.at(at).applyMatrix4(path.gate.projection);
 const end=circulation?.end??path.inside;
 const points=[local];
 if(local.distanceTo(path.inside)>.001)points.push(path.inside);
 if(circulation)for(const part of circulation.parts)points.push(part.b);
 const parts=[];let length=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],d=a.distanceTo(b);
  if(d>.001){parts.push({a,b,from:length,d});length+=d;}
 }
 if(!parts.length)return {local,circulation:null};
 const sample=(s,out=tranV())=>{
  const x=clamp(s,0,length),p=parts.find(q=>x<=q.from+q.d)??parts.at(-1);
  return out.copy(p.a).lerp(p.b,clamp((x-p.from)/p.d));
 };
 return {local,circulation:{gate:path.gate,group:path.gate.group,parts,end,length,at:sample,
  angle(t,a=tranV(),b=tranV()){sample(t-.12,a);sample(t+.13,b);return degree(a,b);}}};
}

function guardDoor({consist,train,trainD,state,view,eye,playerDoor,gates}){
 if(playerDoor?.consist===consist&&Number.isInteger(playerDoor.car)&&Number.isFinite(playerDoor.z))return playerDoor;
 if(!eye?.isVector3||!['passenger','platform'].includes(view))return null;
 if(view==='passenger'&&consist===train){
  let winner=null,best=Infinity;
  for(const exit of doorways({train:consist,d:trainD,nav:state.nav,side:state.nav.preferredSide})){
   const c=consist.cars[exit.car],g=c.sections?.[Number(c.profile.articulated&&exit.z>0)]??c.group;
   const q=g.worldToLocal(eye.clone());
   if(Math.abs(q.x)>c.profile.width*.5+.45||q.y<.35||q.y>3.7)continue;
   const score=Math.hypot(exit.z-q.z,exit.x-q.x);
   if(score<best){winner={consist,car:exit.car,z:exit.z0??exit.z,side:exit.side,d:exit.d};best=score;}
  }
  return best<12?winner:null;
 }
 if(view==='platform'&&state.player){
  let winner=null,best=Infinity;
  for(const g of gates){const score=Math.hypot(g.d-state.player.d,state.player.x-g.wx);
   if(score<best){best=score;winner={consist,car:g.index,z:g.z,side:g.side,d:g.d};}}
  return best<3.2?winner:null;
 }
 return null;
}
function playerGate(g,p){
 return Boolean(p&&g.index===p.car&&g.side===p.side&&Math.abs(g.z-p.z)<.57);
}

export function createRiderExchange({scene,group,run,train,commuters,platformPosition,available,safePath,onAlighted,onBoarded}={}){
 let stateKey=null, doorTrain=null, closure=null, previousDoor=0, since=null, choseAt=-99;
 const crossing=[], incoming=new Map(), used=new Set();
 const counts={boarded:0,alighted:0,aborted:0};
 let sentOut=0,takenIn=0,nextIndex=0,quota={board:1,alight:1};
 function clearIncoming(keep){
  for(const [c,X]of incoming){
   if(c===keep||crossing.some(a=>a.consist===c))continue;
   if(!X.borrowed)for(const p of X.people)p.actor.dispose();
   incoming.delete(c);
  }
 }
 function keepArriving(consist,platformSide,trainCrowd,flowPlan){
  if(consist===train)return commuters;
  if(!consist?.cars?.length)return null;
  if(incoming.has(consist))return incoming.get(consist);
  if(trainCrowd?.pickExit){
   const borrowed={...trainCrowd,borrowed:true};
   incoming.set(consist,borrowed);return borrowed;
  }
  const donors=[],X={
   people:donors,berthSeats:commuters?.berthSeats,
   pickExit({car,z,side}){return donors.find(p=>p.car===car&&!p.claimed&&!p.circulation&&p.actor.ready&&Math.abs(p.actor.root.position.z-z)<.63&&p.actor.root.position.x*side>.30);},
   release(p){p.claimed=true;return true;},returnRider(p){p.claimed=false;},
   forget(p){const i=donors.indexOf(p);if(i>=0)donors.splice(i,1);},
   adopt(r,{car,index,z,x,angle,circulation}){const g=car.sections?.[Number(car.profile.articulated&&z>0)]??car.group;
    g.attach(r.actor.root);r.actor.root.position.set(x,travelInside(car.profile,z)+.003,z);
    r.actor.root.rotation.set(0,angle,0);donors.push({actor:r.actor,car,index,root:r.actor.root,adopted:true,
     circulation:startRiderCirculation(circulation)});
    return true;},
  };
  if(group.userData.createPassenger){
   const initial=consist.cars[0].profile;
   const s=platformSide??run.side??run.stop?.side??1;
   const front=consist.cars.slice(0,initial.articulated?2:1);
   for(const [index,car] of front.entries()){
    if(donors.length>=(flowPlan?.alight??1))break;
    const p=car.profile,doors=sideDoors(p,s).filter(z=>z>-p.length*.45&&(!p.articulated||Math.abs(z)<10));
    if(p.id==='type8')doors.sort((a,b)=>Number(!!trainStair(p,b,s))-Number(!!trainStair(p,a,s)));
    for(const z of doors.slice(0,p.heritage||p.articulated?1:3)){
     if(donors.length>=(flowPlan?.alight??1))break;
     const g=car.sections?.[Number(p.articulated&&z>0)]??car.group;
     const actor=group.userData.createPassenger(nextIndex++);g.add(actor.root);
     const stair=trainStair(p,z,s);
     const x=stair?stair.inner-.224:p.width*.5-.72;
     actor.root.position.set(s*x,travelInside(p,z)+.003,z+.12);
     actor.root.rotation.y=s*Math.PI*.48;
     donors.push({actor,car,index,root:actor.root,pose:'idle'});
    }
   }
  }
  incoming.set(consist,X);return X;
 }
 function stepEntry(a,now,dt,door,trainIsOpen,moving,eye){
  const {path,actor,consist}=a;
  const pace=path.stair?.93:HANDOFF_PACE,retreat=path.stair?1.54:RETREAT_PACE;
  if(!trainIsOpen&&!a.interrupt){
   // Handle a long animation-frame jump using the analytic closing amount.
   const guess=moving||door<=0?(a.lastOpen??now):now-Math.max(0,(1-door)/.56);
   const t=Math.max(a.start,Math.min(now,guess));
   const f=clamp((t-a.start)*pace/path.length)*path.length;
   const at=a.kind==='leave'?f:path.length-f;
   a.interrupt={t,at,choice:clearChoice(path,at)};
  }else if(trainIsOpen)a.lastOpen=now;

  const f=clamp((now-a.start)*pace/path.length)*path.length;
  const old=a.at;
  a.at=a.interrupt?clamp((a.interrupt.at+a.interrupt.choice*(now-a.interrupt.t)*retreat)/path.length)*path.length
   :a.kind==='leave'?f:path.length-f;
  const sealed=Boolean(a.interrupt&&(moving||door<=.025));
  const carryInside=sealed&&a.interrupt.choice<0;
  if(sealed){
   // Only the small doorway safety span is compulsory. Once on the deck,
   // finish walking naturally; once inboard, finish in the moving car's
   // coordinates, rather than snapping to the remote end of the path.
   const pad=path.stair?.04:.015;
   let inboard=Math.max(0,(path.riskStart??path.sum[1])-pad);
   if(path.stair&&carryInside){
    // Attach to the real top landing, not halfway up a tread where the
    // cabin's floor solver would make the person's feet jump upward.
    const level=path.at(inboard).applyMatrix4(path.gate.projection).y;
    if(Math.abs(level-path.inside.y)>.012){
     inboard=path.sum.findLast(t=>t<inboard&&
      Math.abs(path.at(t).applyMatrix4(path.gate.projection).y-path.inside.y)<.012)??0;
    }
   }
   const outside=Math.min(path.length,(path.riskEnd??path.sum[4])+pad);
   const safe=carryInside?Math.min(a.at,inboard):Math.max(a.at,outside);
   if(safe!==a.at)a.interrupt={...a.interrupt,at:safe,t:now};
   a.at=safe;
  }
  const full=carryInside||a.at<=.001||a.at>=path.length-.001;
  const passed=a.kind==='leave'?a.at>.001:a.at<path.length-.001;
  const pose=path.at(a.at);
  if(carryInside)pose.applyMatrix4(path.gate.projection).applyMatrix4(path.gate.group.matrixWorld);
  actor.root.position.copy(pose);
  let yaw;
  const direction=a.kind==='leave'?1:-1;
  const kindDir=path.stair?direction:(a.interrupt?.choice??direction);
  const before=path.at(Math.max(0,a.at-.16)),after=path.at(Math.min(path.length,a.at+.16));
  yaw=kindDir>0?degree(before,after):degree(after,before);
  if(a.at>(path.firstTurn??path.sum[1])-.12&&a.at<(path.lastTurn??path.sum[4])+.12){
   const exact=thresholdFrame(path.gate)+(kindDir<0?Math.PI:0);
   const low=path.firstTurn??path.sum[1],high=path.lastTurn??path.sum[4];
   const k=smooth(low-.15,low+.10,a.at)*(1-smooth(high-.03,high+.10,a.at));
   yaw=mixAngle(yaw,exact,k);
  }
  a.yaw=mixAngle(a.yaw,yaw,Math.min(1,dt*9.2));
  actor.root.rotation.set(0,a.yaw,0);
  const speed=dt>0?Math.min(RETREAT_PACE,Math.abs(a.at-old)/dt):0;
  const movingPerson=speed>.12&&!full;
  const close=!eye?.isVector3||actor.root.position.distanceToSquared(eye)<16**2;
  const ground=(target,advance,sideOff)=>{
   if(!movingPerson)return target;
   let H=clamp((a.at+advance*kindDir)/path.length)*path.length;
   const lo=path.sum[2]-.135, hi=Math.min(path.sum[4],path.sum[3]+.213);
   if(H>lo&&H<hi)H=H<(lo+hi)*.5?lo:hi;
   const f=path.at(H);
   const heading=degree(path.at(Math.max(0,H-.09)),path.at(Math.min(path.length,H+.09)))+(kindDir<0?Math.PI:0);
   return f.add(tranV(Math.cos(heading)*sideOff,0,-Math.sin(heading)*sideOff));
  };
  const absoluteFeet=path.stair&&!full?path.gait(a.at,direction).feet:null;
  const cabin=path.stair?a.at<path.riskStart:a.at<path.doorPlane-.30;
  const light=cabin?riderLight(run.path,a.state.station.d,{cabin:true}):a.state.lighting;
  actor.animate(dt,{pose:absoluteFeet?'walk':movingPerson?(speed>1.48?'brisk':'walk'):'idle',speed,
   quality:close?'near':'far',cabin,lighting:light,ground,absoluteFeet,shortStep:true,
   lookDown:path.stair&&!full?.21:movingPerson?.09:.02});
  actor.root.visible=actor.ready;actor.fadeNear?.(eye);
  if(!full||!passed&&!a.interrupt)return false;

  if(a.at>=path.length-.001){
   // Stay in the platform coordinate frame even after this consist departs.
   if(a.kind==='leave'){counts.alighted++;onAlighted(a.state,a.person,path.platform);}
   else{counts.aborted++;a.person.locked=false;a.person.yaw=a.yaw;a.person.pauseUntil=now+.9;}
  }else{
   const g=path.gate.group;
   if(a.kind==='leave'){
    counts.aborted++;
    g.attach(actor.root);
    const tail=carryInside?transferTail(path,a.at):{local:path.inside,circulation:null};
    actor.root.position.copy(tail.local);actor.root.rotation.set(0,a.initialYaw,0);
    if(tail.circulation)a.member.circulation=startRiderCirculation(tail.circulation);
    a.X?.returnRider(a.member);
   }else{
    const q=path.gate;
    const tail=carryInside?transferTail(path,a.at,a.circulation):{local:path.inside,circulation:a.circulation};
    const accept=a.X?.adopt(a.person,{car:q.car,index:q.index,side:q.side,z:tail.local.z,x:tail.local.x,angle:a.yaw-(thresholdFrame(q)-q.side*Math.PI*.5),circulation:tail.circulation});
    if(accept){counts.boarded++;onBoarded(a.state,a.person);}
    else {
     a.person.locked=false;actor.root.position.copy(path.p[path.p.length-1]);counts.aborted++;
    }
   }
  }
  return true;
 }
 function tryStart({kind,state,consist,g,X,now,eye,view,release}){
  if(used.has(kind+'/'+g.key)||crossing.some(t=>t.path.gate.key===g.key)||!X)return false;
  let person, member, inside, platform, circulation;
  const activeOthers=state.people.filter(p=>p.side===g.side);
  if(kind==='leave'){
   member=X.pickExit({car:g.car,index:g.index,side:g.side,z:g.z,standing:true});
   if(!member||member.pose==='sit')return false;
   const actor=member.actor;
   if(!actor?.ready)return false;
   inside=g.group.worldToLocal(actor.root.getWorldPosition(tranV()));
   const opts=[.94,-.94,.55,-.55].map(d=>available(state.nav,g.d+d,g.side,1.32,activeOthers,.43)).filter(Boolean);
   for(const p of opts){
    const style=actor.style;
    if(style&&activeOthers.some(o=>(o.actor.style===style||style.id==='maya'&&o.actor.style?.id==='maya')&&
      Math.hypot(o.d-p.d,o.x-p.x)<(style.id==='maya'?3.20:2.35)))continue;
    const path=handoffPath({gate:g,platform:p,inside,point:platformPosition,frame:run.frame,nav:state.nav,safePath});
    if(path){platform=p;break;}
   }
   if(!platform)return false;
   person={actor,source:X,member};
  }else{
   const profile=g.car.profile;
   const cap=profile.heritage?7:profile.articulated?10:13;
   const inCar=X.people.filter(p=>p.car===g.car&&!p.claimed).length;
   const onWay=crossing.filter(a=>a.consist===consist&&a.kind==='enter'&&a.path.gate.car===g.car).length;
   if(inCar+onWay>=cap)return false;
   const opts=state.people.filter(p=>p.actor.ready&&p.side===g.side&&!p.locked&&!p.stepAside&&p.phaseType==='waiting'&&
    Math.abs(p.d-g.d)<=1.20&&(p.x-g.wx)*g.side<1.9)
    .sort((a,b)=>Math.abs(a.d-g.d)-Math.abs(b.d-g.d));
   person=opts[0];
   if(!person)return false;
   inside=boardingLanding(g);
   if(X.people.some(p=>p.car===g.car&&!p.claimed&&Math.abs(p.root.position.x-inside.x)<.62&&Math.abs(p.root.position.z-inside.z)<.75))return false;
   platform=person;
   circulation=planRiderBerth({gate:g,inside,people:X.people,
    pending:crossing.filter(t=>t.consist===consist&&t.circulation).map(t=>t.circulation),seats:X.berthSeats?.(g.car,g.index)??[],eye});
   if(!circulation)return false;
  }
  const path=handoffPath({gate:g,platform:{d:platform.d,x:platform.x,side:g.side},inside,
    point:platformPosition,frame:run.frame,nav:state.nav,safePath});
  if(!path)return false;
  if(path.stair&&state.trainTiming?.automatic&&!state.trainTiming?.live&&!state.trainTiming?.terminal&&state.trainTiming?.dwell<path.length/.93+.40)return false;
  if(eye?.isVector3&&(view==='platform'||view==='passenger')){
   // A transfer never picks the doorway the player is physically occupying.
   if(path.p.some(p=>Math.abs(p.y+1.48-eye.y)<.85&&Math.hypot(p.x-eye.x,p.z-eye.z)<.98))return false;
  }
  // Check the approach to the sill as well as the stopping point: a
  // standing person near the middle of the path is still an obstruction.
  const still=activeOthers.filter(p=>p!==person&&!p.locked);
  if(!safePath(state.nav,g.side,{d:g.d,x:g.wx+g.side*.42},platform,still,.34,.28))return false;
  if(release){
   const opening=release.amount(g.index,g.side,g.z);
   if(opening<.976){
    // A rider waits for this pair to slide open. Selecting it never
    // reserves the other doors, and never changes the departure clock.
    const need=path.length/HANDOFF_PACE+.66+(.976-opening)/RELEASE_RATE;
    return release.request(g,need)?'requested':false;
   }
  }
  if(kind==='leave'&&!X.release(member))return false;
  person.locked=true;
  const actor=person.actor, initialYaw=actor.root.rotation.y;
  group.attach(actor.root);
  const tyaw=new T.Euler(0,0,0,'YXZ').setFromQuaternion(actor.root.quaternion).y;
  const a={kind,state,consist,person,member,actor,X,path,start:now,lastOpen:now,
    at:kind==='leave'?0:path.length,yaw:tyaw,initialYaw,circulation,interrupt:null};
  used.add(kind+'/'+g.key);crossing.push(a);return true;
 }
 function approachAlternate(gates,state,X,eye){
  if(state.people.some(p=>p.approachDoor&&p.stepAside))return;
  const opts=[];
  for(const gate of gates){
   // The rider is walking to a waiting point, not committing to cross.
   // Check that the inside destination would be available before making
   // them leave a reasonable place on the platform.
   const onSide=state.people.filter(p=>p.side===gate.side);
   const waiting=onSide.filter(p=>p.actor.ready&&!p.locked&&p.phaseType==='waiting'&&!p.stepAside&&Math.abs(p.d-gate.d)<=3.5);
   if(!waiting.length)continue;
   const inside=boardingLanding(gate);
   if(X.people.some(o=>o.car===gate.car&&!o.claimed&&Math.abs(o.root.position.x-inside.x)<.62&&Math.abs(o.root.position.z-inside.z)<.75))continue;
   if(!planRiderBerth({gate,inside,people:X.people,seats:X.berthSeats?.(gate.car,gate.index)??[],eye}))continue;
   for(const person of waiting){
    const others=onSide.filter(p=>p!==person&&!p.locked);
    const to=available(state.nav,gate.d,gate.side,1.0,others,.44);
    if(!to||Math.abs(to.d-gate.d)>.72)continue;
    if(person.actor.style?.id==='maya'&&others.some(o=>o.actor.style?.id==='maya'&&Math.hypot(o.d-to.d,o.x-to.x)<2.38))continue;
    const L=Math.hypot(to.d-person.d,to.x-person.x);
    if(L<.14||L>3.65||!safePath(state.nav,gate.side,person,to,others,.59,.30))continue;
    if(!handoffPath({gate,platform:to,inside,point:platformPosition,frame:run.frame,nav:state.nav,safePath})||
    !safePath(state.nav,gate.side,{d:gate.d,x:gate.wx+gate.side*.42},to,others,.34,.28))continue;
    if(state.trainTiming?.automatic&&!state.trainTiming?.live&&state.trainTiming.dwell<L/.91+2.4)continue;
    opts.push({gate,person,to,L});
   }
  }
  const choose=opts.sort((a,b)=>a.L-b.L)[0];
  if(choose){
   const {person,gate,to}=choose;person.stepAside=to;person.approachDoor=gate.key;
  }
 }
 function update({state,consist,trainD,stateOfTrain,trainCrowd,flowPlan,door=0,time,dt,reduced,eye,anchor,view,playerDoor}){
  const t=stateOfTrain;state.trainTiming=t;
  const near=consist?.cars?.length&&Math.abs(trainD-state.station.d)<3.22;
  const motion=t?.speed??0, docked=near&&motion<.10;
  const X=consist&&Math.abs(trainD-state.station.d)<99?keepArriving(consist,state.nav.preferredSide,trainCrowd,flowPlan):null;
  const opening=t?.commandOpen??(door>=.991&&previousDoor<=door+.0001);
  const release=bowdoinDoorState(consist,state.station);
  const definitelyOpen=docked&&opening&&(release?release.enabled:door>=.976);
  if(doorTrain!==consist||stateKey!==state.key||door===0){
   since=null;used.clear();sentOut=0;takenIn=0;quota=flowPlan??{board:1,alight:1};
   doorTrain=consist;stateKey=state.key;closure=null;
  }
  if(!opening&&door<previousDoor-.00001)closure=time;
  previousDoor=door;
  for(let i=crossing.length-1;i>=0;i--){
   const a=crossing[i],same=a.state===state&&a.consist===consist;
   // An E target can change after an NPC starts moving. Yield back on
   // whichever safe side they were still on; never stall at the sill.
   const gateTaken=same&&playerDoor?.consist===consist&&playerDoor.active&&playerGate(a.path.gate,playerDoor);
   const gate=a.path.gate,leaf=release?.amount(gate.index,gate.side,gate.z)??door;
   if(stepEntry(a,time,dt,same?leaf:0,same&&definitelyOpen&&leaf>=.976&&!gateTaken,!same||motion>.15,eye))crossing.splice(i,1);
  }
  for(const p of X?.people??[]){
   if(X===commuters||X?.borrowed||p.claimed)continue;
   p.actor.root.visible=p.actor.ready;
   const lighting=riderLight(run.path,state.station.d,{cabin:true});
   if(p.circulation)walkRiderBerth(p,dt,{eye,animate:p.actor.ready,lighting,quality:'far',reduced});
   else p.actor.animate(dt,{pose:'idle',quality:'far',cabin:true,lighting,reduced,lookDown:.045});
  }
  clearIncoming(consist);
  if(!definitelyOpen||!X||reduced||closure||(t?.automatic&&!t?.live&&!t?.terminal&&t?.dwell<2.65))return;
  if(since===null){since=time;quota=flowPlan??{board:1,alight:1};}
  if(time-choseAt<.19||time-since<.14||crossing.length>=2)return;
  choseAt=time;
  const gates=berthDoors({train:consist,trainD,run,station:state.station,nav:state.nav,platformPosition,anchor,maxDistance:35})
   .filter(g=>!release||release.accepts(g));
  const protectedDoor=guardDoor({consist,train,trainD,state,view,eye,playerDoor,gates});
  const alternatives=gates.filter(g=>!playerGate(g,protectedDoor));
  // Actual E/keyboard crossing is exclusive. For a merely likely exit,
  // let the requested dwell proceed if there is literally no other door.
  // With alternatives, never fall back to the player's nearest gate just
  // because its berth happened to be the easiest for the crowd.
  const eligible=alternatives.length||protectedDoor?.active?alternatives:gates;
  if(sentOut<quota.alight)for(const g of eligible){
   const result=tryStart({kind:'leave',state,consist,g,X,now:time,eye,view,release});
   if(result){if(result===true)sentOut++;break;}
  }
  if(takenIn<quota.board&&time-since>.74){
   for(const g of eligible){
    const result=tryStart({kind:'enter',state,consist,g,X,now:time,eye,view,release});
    if(result){if(result===true)takenIn++;break;}
   }
   if(!crossing.some(a=>a.kind==='enter'&&a.consist===consist))approachAlternate(eligible,state,X,eye);
  }
 }
 function releaseConsist(consist){
  const X=incoming.get(consist);
  if(!X)return [];
  for(let i=crossing.length-1;i>=0;i--){
   const a=crossing[i];if(a.consist!==consist)continue;
   const now=a.state.now;
   if(stepEntry(a,now,.013,0,false,true,null))crossing.splice(i,1);
   else if(a.kind==='leave'&&a.interrupt?.choice>0)a.X?.forget?.(a.member);
   // An actor already safely outside keeps walking; remove the donor from
   // its old cabin first, so car disposal cannot erase the same person.
  }
  incoming.delete(consist);
  return X.borrowed?[]:X.people.filter(p=>!p.claimed);
 }
 function dispose(){
  for(const a of crossing){
   if(a.kind==='leave'&&a.interrupt?.choice!==1){
    a.path.gate.group.add(a.actor.root);
    a.actor.root.position.copy(a.path.inside);
    a.member.claimed=false;
   }else if(a.kind==='leave')a.actor.dispose();
   else a.person.locked=false; // the platform still owns this actor
  }
  crossing.length=0;clearIncoming(null);
 }
 function reservations(state){
  return crossing.filter(a=>a.state===state).flatMap(a=>{
   const p=a.path,g=p.gate,side=g.side;
   return [{...p.platform,side,margin:.69,person:a.person},
     {d:g.d,x:g.wx+side*.65,side,margin:.59,person:a.person}];
  });
 }
 function rebind(next,nextTrain,nextCommuters){
  if(!next?.frame||next.frame!==run.frame)return false;
  run=next;train=nextTrain;commuters=nextCommuters;
  return true;
 }
 return {update,dispose,reservations,rebind,takeOnboard:releaseConsist,releaseConsist(consist){for(const p of releaseConsist(consist))p.actor.dispose();},
  statistics:()=>({...counts,target:{...quota},started:{board:takenIn,alight:sentOut},crossing:crossing.length,
  transfer:crossing.map(a=>({kind:a.kind,progress:a.at/a.path.length,door:a.path.gate.key,interrupt:a.interrupt?.choice??null}))})};
}
