import {CROWDING_MAX_AGE,crowdingForRun,exchangeTargets} from './crowding.js';
import {platformHat} from './rider-headwear.js';
import {naturalLook} from './people-stance.js';
import {carryChoice} from './people-bags.js';
import * as T from 'three';
import {createPedestrian,pedestrianStyles,crowdRandom,hashPeople,riderLight,clothingSimilarity} from './people-rig.js';
import {FLEET,normalizeRoute,sideDoors} from './trainSpec.js';
import {berthDoors,createRiderExchange} from './boarding.js';
import {isBowdoinRelease,releaseOpeningFits} from './bowdoin-doors.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const radius=.32, edgeMargin=.61;
// Plan around a larger radius than the one that triggers a yielding step.
// Otherwise a passer-by can choose a route through the same 14 cm annulus,
// reverse, step back and repeat indefinitely beside a stationary passenger.
const giveWay=1.34,walkAround=1.46;
const mixAngle=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
const activeView=v=>!['map'].includes(v);
const metric=(a,b)=>Math.hypot(a.d-b.d,a.x-b.x);
const midpoint=v=>.5*(v[0]+v[1]);
export const passengerLocation=(frame,d,x,y)=>frame.point?.(d,x,y)??V(x,y,0).applyQuaternion(frame(d).quaternion).add(frame(d).position);
export function passengerSpans(nav,d,side,r=radius,margin=edgeMargin){
 const v=nav.sample(d,side);
 if(!v?.inBounds)return [];
 const lim=v.edge+v.side*margin;
 let spans=nav.walkSpans(d,{side,radius:r}).map(([lo,hi])=>[v.side>0?Math.max(lo,lim):lo,v.side<0?Math.min(hi,lim):hi])
  .filter(([lo,hi])=>hi>=lo);
 // The portal's shell is in walkSpans; the open approach is intentionally
 // left walkable for players. Leave that landing unoccupied by platform
 // queues and through traffic, so a person emerging on foot has space.
 if(!v.opposite)for(const p of nav.queueOpenings??nav.portals??[]){
  const m=p.mouth,clearance=r*.58;
  if(!m||p.side!==v.side||d<m.minD-clearance||d>m.maxD+clearance)continue;
  const a=m.minX-clearance,b=m.maxX+clearance;
  spans=spans.flatMap(([lo,hi])=>hi<a||lo>b?[[lo,hi]]:
   [...(lo<a?[[lo,a-.003]]:[]),...(hi>b?[[b+.003,hi]]:[])]);
 }
 return spans.filter(([lo,hi])=>hi-lo>=.006);
}
function pathFree(nav,side,a,b,others=[],margin=edgeMargin,r=radius){
 const L=metric(a,b),n=Math.ceil(L/.14);
 for(let j=1;j<=n;j++){
  const t=j/n,d=a.d+(b.d-a.d)*t,x=a.x+(b.x-a.x)*t;
  if(!passengerSpans(nav,d,side,r,margin).some(([lo,hi])=>lo<=x&&x<=hi))return false;
  if(others.some(o=>Math.hypot(o.d-d,o.x-x)<(o.margin??.64)))return false;
 }
 return true;
}
export {pathFree as passengerPathFree};
const drs=[.16,.36,.57,.84];
function spanOptions(spans,x){
 return spans.flatMap(([lo,hi])=>{
  const all=[clamp(x,lo+.002,hi-.002),...(hi-lo>.02?drs.map(t=>lo+t*(hi-lo)):[])];
  return all.filter((v,i,a)=>a.findIndex(w=>Math.abs(v-w)<.055)===i);
 });
}
export function planPlatformWalk(nav,p,direction,distance=9,nearby=[]){
 // Small layered path search. Every edge is swept at 14 cm, rather than
 // permitting a shortcut through a column just because both ends are clear.
 let current=[{d:p.d,x:p.x,cost:0,dx:0,prior:null}], longest=current[0];
 const min=nav.start+1.05,max=nav.end-1.05,delta=.71;
 const target=clamp(p.d+distance*direction,min,max);
 for(let d=p.d;Math.abs(d-target)>.05;){
  d+=(target-d<0?-1:1)*Math.min(delta,Math.abs(target-d));
  const spans=passengerSpans(nav,d,p.side), v=nav.sample(d,p.side);
  const next=spanOptions(spans,p.x).map(x=>{
   const r={d,x,cost:Infinity,dx:0,prior:null};
   for(const c of current){
    const dx=x-c.x;
    if(Math.abs(dx)>.71||!pathFree(nav,p.side,c,r,nearby))continue;
    const aisle=v.edge+v.side*Math.min(v.width-.48,p.lane??1.42);
    const cost=c.cost+Math.abs(dx)*.34+Math.abs(dx-c.dx)*.75+Math.abs(x-aisle)*.12;
    if(cost<r.cost)Object.assign(r,{prior:c,cost,dx});
   }
   return r;
  }).filter(r=>r.prior);
  if(!next.length)break;
  next.sort((a,b)=>a.cost-b.cost);current=next;longest=next[0];
 }
 const result=[];
 for(let p=longest;p.prior;p=p.prior)result.unshift({d:p.d,x:p.x});
 return result;
}
// A passenger coming off a staircase still needs somewhere to stand.
// Measure against the entire remaining polyline, not just its final mark:
// during a turn the two ends of the path can both be far from a queue.
export function approachGap(d,x,side,walk){
 if(!walk||walk.side!==side)return Infinity;
 let from=walk,best=Math.hypot(d-from.d,x-from.x);
 for(const to of walk.path){
  const dx=to.x-from.x,dd=to.d-from.d;
  const t=clamp(((d-from.d)*dd+(x-from.x)*dx)/Math.max(.000001,dd*dd+dx*dx),0,1);
  best=Math.min(best,Math.hypot(d-from.d-dd*t,x-from.x-dx*t));from=to;
 }
 return best;
}
function nearestAvailable(nav,d,side,depth,people=[],limit=2.8,walk=null){
 let best=null,score=Infinity;
 for(const shift of [0,.22,-.22,.51,-.51,.89,-.89,1.45,-1.45,2.1,-2.1,2.8,-2.8]){
  if(Math.abs(shift)>limit||Math.abs(shift)>score)continue;
  const a=d+shift,v=nav.sample(a,side);
  if(!v?.inBounds)continue;
  for(const [lo,hi] of passengerSpans(nav,a,side)){
   const r=v.edge+v.side*Math.min(v.width-.32,depth);
   for(const x of [clamp(r,lo+.002,hi-.002),midpoint([lo,hi]),clamp(r+v.side*.52,lo+.002,hi-.002)]){
    if(people.some(p=>p.side===side&&Math.hypot(p.d-a,p.x-x)<.89))continue;
    if(approachGap(a,x,side,walk)<1.09)continue;
    const e=Math.abs(x-r)+Math.abs(shift)*.83;
    if(e<score)best={d:a,x,side},score=e;
   }
  }
 }
 return best;
}
function nearD(frame,nav,eye,fallback){
 if(!eye?.isVector3)return clamp(fallback,nav.start+2,nav.end-2);
 let best=fallback,err=Infinity;
 const look=(d)=>{
  const v=frame.point(d);
  const n=(v.x-eye.x)**2+(v.z-eye.z)**2+(v.y-eye.y)**2*.33;
  if(n<err)best=d,err=n;
 };
 for(let d=nav.start+.6;d<nav.end-.6;d+=5.3)look(d);
 const b=best;
 for(let d=Math.max(nav.start,b-5.3);d<=Math.min(nav.end,b+5.3);d+=.32)look(d);
 return best;
}

export function createPlatformPeople({scene,run,train,quality='medium',commuters,makePassenger=createPedestrian}={}){
 if(!scene||!run?.frame)return {update(){},dispose(){},statistics(){return {people:0}}};
 const all=new Map(), frame=run.frame, q=quality==='high'?2:quality==='low'?0:1;
 const group=new T.Group();group.name='Platform movement';scene.add(group);
 // Pose-only tests may use bare consists without authored cabin riders.
 // Browser consists carry their existing passenger ownership into a dwell.
 if(typeof document==='undefined')group.userData.createPassenger=i=>makePassenger({
  style:(i*5+3)%pedestrianStyles.length,lod:'far',phase:i*.71,bag:i%5===2?'sling':false});
 let savedState=null, disposed=false, previousTrain=null, lastEye=null, currAnchor=null;
 const exchange=createRiderExchange({scene,group,run,train,commuters,
   platformPosition:passengerLocation,available:nearestAvailable,safePath:pathFree,
   onAlighted(state,person,p){
    const r=person.actor??person;
    person.source?.forget?.(person.member);
    Object.assign(person,{actor:r,d:p.d,x:p.x,side:state.nav.preferredSide,pauseUntil:state.now+.35,
      moving:true,path:[],direction:r.root.rotation.y>0?1:-1,lane:1.83,
      pace:.96+state.rand()*.30, yaw:r.root.rotation.y,
      phase:state.rand()*10,reading:false,phaseType:'alighted',locked:false,velocity:0});
    if(!state.people.includes(person))state.people.push(person);
   },
   onBoarded(state,person){const i=state.people.indexOf(person);if(i>=0)state.people.splice(i,1);},
 });
 function place(a,state){
  const floor=state.nav.floorAt(a.d,a.x,a.side);
  a.actor.root.position.copy(passengerLocation(frame,a.d,a.x,floor+.003));
  a.actor.root.rotation.set(0,a.yaw,0);
 }
 function spawn(state,location,{moving=false,role='ambient',style}={}){
  if(!location)return null;
  const rand=state.rand,i=state.count++;
  let n=style??(Math.floor(rand()*pedestrianStyles.length)+i*7)%pedestrianStyles.length;
  // The opposite deck is visible through more than one window, so it is
  // the same visual crowd for casting purposes, although not for navigation.
  const friends=state.people.map(p=>[p.actor.style,Math.hypot(p.d-location.d,(p.x-location.x)*.46)])
   .concat((state.cabinCast??[]).map(p=>[p.style,Math.hypot(p.d-location.d,(p.x-location.x)*.49)]))
   .filter(([,distance])=>distance<14.7);
  const clash=j=>{
   const candidate=pedestrianStyles[j];
   const exposed=(state.weather==='snow'||state.weather==='ice')&&candidate.id==='maya';
   return friends.reduce((m,[style,distance])=>{
    const f=Math.max(0,1-distance/14.7);
    const same=style?.id===candidate.id;
    // The ponytail, shoulder silhouette and profile make Maya variants
    // read as the same person when two of them are near the same doorway.
    const maya=same&&candidate.id==='maya'?Math.max(0,9.7-distance)*5.3:0;
    return m+maya+f*(same?12:0)+f*clothingSimilarity(style,candidate)*(style===candidate?37:8);
   },exposed?62:0);
  };
  let low=clash(n),choice=n;
  for(let j=1;j<pedestrianStyles.length;j++){
   const k=(n+j*5)%pedestrianStyles.length,cost=clash(k);
   if(cost<low){choice=k;low=cost;}
  }
  n=choice;
  const phase=rand()*8,bagRoll=rand();
  const bag=carryChoice(bagRoll,state.people.filter(p=>p.side===location.side).map(p=>({kind:p.actor.carry,distance:metric(p,location)})));
  const headwear=platformHat(pedestrianStyles[n].id,phase,n,state.weather);
  const cups=state.people.filter(p=>p.side===location.side&&p.activity==='coffee');
  const drinkRoll=hashPeople(state.key+'|drink|'+i)%100;
  const activity=cups.length<2&&!cups.some(p=>metric(p,location)<5.0)&&drinkRoll<(moving?8:23)?'coffee':null;
  const actor=makePassenger({style:n,lod:'far',phase,bag,headwear,activity});
  group.add(actor.root);actor.root.visible=false;
  const dir=rand()>.5?1:-1,sv=state.nav.sample(location.d,location.side);
  const angle=frame.yaw(location.d)+(moving?(dir>0?Math.PI:0):-sv.side*Math.PI*.5+(rand()-.5)*1.25);
  const a={...location,actor,moving,phaseType:role,phase,pace:.93+rand()*.35,direction:dir,
    lane:Math.min(sv.width-.40,1.30+rand()*1.09),velocity:0,yaw:angle,reading:(rand()<(moving?.28:.37))&&!activity,activity,path:[],
    pauseUntil:moving?state.now+rand()*1.2:Infinity,locked:false};
  place(a,state);state.people.push(a);return a;
 }
 function init(state,anchor,actual,trainD,playerDoor){
  const {nav,people,rand}=state,s=nav.preferredSide, L=nav.length;
  const berth=(d,side,depth,limit)=>nearestAvailable(nav,d,side,depth,people,limit,state.approach);
  const long=L>100, budget=q===2?long?20:14:q===1?long?15:10:long?9:7;
  const crowd=state.crowding,flow=state.flowPlan;
  const waiting=flow?.board??1;
  const cap=Math.min(budget,Math.max(long?5:4,Math.round(budget*(.36+(crowd?.fraction??.24)*.61))+waiting));
  const moves=Math.max(2,Math.floor(cap*.42));
  const route=normalizeRoute(run.path.route),profile=FLEET[route==='green'?'type8':route];
  const stock=actual?.cars??train?.cars??Array.from({length:profile?.cars??0},()=>({profile,length:profile.length}));
  const T0=actual??train;
  let offset=T0?.total*.5;
  const center=new Map();
  for(const car of T0?.cars??[]){
   center.set(car,state.station.d+offset-car.length*.5);offset-=car.length;
  }
  state.cabinCast=(commuters?.people??[]).filter(p=>center.has(p.car)).map(p=>({
   style:p.actor.style,d:center.get(p.car)-p.seat.z,x:p.seat.x,
  }));


  // A few would-be passengers stand back from the marks where real doors will
  // come to rest. Those are real persistent people, not dwell-triggered spawns.
  let fromLead=((actual??train)?.total??stock.reduce((l,c)=>l+c.length,0))*.5;
  const facade=[];
  const docked=actual&&Number.isFinite(trainD)&&Math.abs(trainD-state.station.d)<3.22;
  const centerD=docked?trainD:state.station.d;
  const shortDeck=isBowdoinRelease(state.station),canQueue=(d,half)=>!shortDeck||releaseOpeningFits({d,half,side:s},nav);
  for(const [i,car]of stock.entries()){
   const center=centerD+fromLead-car.length*.5;fromLead-=car.length;
   for(const z of sideDoors(car.profile,s)){
    const d=center-z;
    if(d<nav.start+1.2||d>nav.end-1.2||Math.abs(d-anchor)>36||!canQueue(d,car.profile.doorW*.5))continue;
    facade.push({d,i,z});
   }
  }
  // At a stopped train, people gather at its actual measured door/deck
  // matches. The published station marker alone can be metres from a
  // car's current open threshold.
  const drawn=docked?berthDoors({train:actual,trainD,run,station:state.station,nav,platformPosition:passengerLocation,anchor,maxDistance:34.5})
   .filter(g=>canQueue(g.d,g.width*.5)).map(g=>({d:g.d,i:g.index,z:g.z,edge:g.wx})):null;
  const queue=drawn?.length?drawn:facade;
  const isPrimary=f=>playerDoor?.consist===actual&&f.i===playerDoor?.car&&Math.abs(f.z-playerDoor.z)<.55;
  queue.sort((a,b)=>Number(isPrimary(a))-Number(isPrimary(b))||Math.abs(a.d-anchor)-Math.abs(b.d-anchor));
  const reserved=[];
  for(const f of queue){
   if(reserved.length>=Math.min(q===2?5:q===1?4:3,waiting))break;
   if(reserved.some(d=>Math.abs(d-f.d)<3.7))continue;
   const initial=(rand()-.5)*.42,depth=.97+rand()*.23;
   let pos=null;
   const lane=f.edge===undefined?null:{d:f.d,x:f.edge+s*.42};
   for(const delta of [initial,-initial,-.43,.43,-.76,.76,-1.03,1.03]){
    const cand=berth(f.d+delta,s,depth,.54);
    if(!cand||Math.abs(cand.d-f.d)>1.17)continue;
    if(lane&&!pathFree(nav,s,lane,cand,people,.345,.29))continue;
    pos=cand;break;
   }
   const a=spawn(state,pos,{role:'waiting'});
   if(a)reserved.push(a.d);
  }
  for(let i=0;people.length<cap&&i<cap*5;i++){
   const m=i<moves;
   const delta=(i%2?1:-1)*(2.2+Math.floor(i/2)*3.9+rand()*2.9);
   const d=clamp(anchor+delta,nav.start+1.5,nav.end-1.5);
   spawn(state,berth(d,s,m?1.65+rand()*.83:.86+rand()*1.75),{moving:m});
  }
  if(q===2&&long){
   for(const d of [nav.start+8.6,nav.end-9.2]){
    if(Math.abs(anchor-d)<34)continue;
    spawn(state,berth(d,s,1.87),{moving:true});
   }
  }
  if(q>0&&long&&nav.sample(anchor,'opposite')){
   for(let i=0;i<(q>=2?4:2);i++){
    const d=clamp(anchor+(i%2?1:-1)*(5.5+i*6.7),nav.start+2,nav.end-2);
    spawn(state,berth(d,'opposite',1.1+rand()*.71),{moving:i!==1});
   }
  }
  state.initialized=true;
 }
 function findSpaceForPlayer(a,state,body){
  const {nav,people}=state,q=nav.sample(a.d,a.side);
  const currently=metric(a,body);
  let best=null,score=Infinity;
  if(!q?.inBounds)return null;
  for(const dd of [-.96,.96,-1.35,1.35,-1.72,1.72])for(const dx of [.43,.71,.12]){
   const b={d:a.d+dd,x:a.x+q.side*dx};
   if(metric(b,body)<Math.max(1.53,currently+.40))continue;
   // A step aside is not permission to step into the next leg of a
   // pedestrian's approach. Check the entire move before turning.
   if(state.approach){
    const room=Math.min(.91,approachGap(a.d,a.x,a.side,state.approach));
    let away=true;
    for(let i=1;i<=8&&away;i++)away=approachGap(a.d+dd*i/8,a.x+q.side*dx*i/8,a.side,state.approach)>=room;
    if(!away)continue;
   }
   const others=people.filter(p=>p!==a&&p.side===a.side&&!p.locked)
    .concat((state.crossingReserve??[]).filter(p=>p.side===a.side&&p.person!==a));
   if(!pathFree(nav,a.side,a,b,others,.67,.32))continue;
   const reverse=a.moving&&a.direction*dd<0;
   const m=metric(a,b)+Math.max(0,.64-Math.abs(q.back-b.x))*.5+(reverse?.53:0);
   if(m<score){best=b;score=m;}
  }
  return best;
 }
 function move(a,state,dt,reduced,eye){
  if(a.locked)return;
  const {nav,now,people,rand}=state;
  const root=a.actor.root, range=eye?.isVector3?root.position.distanceTo(eye):0;
  const far=q===2?77:q===1?57:47;
  root.visible=a.actor.ready&&range<far+(root.visible?3:0);
  const was=a.velocity;
  let yaw=a.yaw;
  let step=a.stepAside;
  const player=state.player;
  // A photo/shadow warm pass can redraw without advancing simulation.
  // Keep the current planted pose and gait speed rather than momentarily
  // switching every person from walking to idle at a zero elapsed time.
  if(dt>1e-7){
   if(!reduced&&player?.side===a.side&&metric(a,player)<giveWay&&now>(a.yieldedUntil??0)&&!step){
    a.stepAside=step=findSpaceForPlayer(a,state,player);
    a.yieldedUntil=now+1.45;
    if(step)a.path=[];
   }
   if(step&&!reduced){
    const dist=metric(a,step), rate=clamp(dt*.91/Math.max(.001,dist),0,1);
    yaw=frame.yaw(a.d)+Math.atan2(step.x-a.x,a.d-step.d);
    const turn=Math.abs(Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw)));
    if(turn<.94){
     const target={d:a.d+(step.d-a.d)*rate,x:a.x+(step.x-a.x)*rate};
     const neighbors=people.filter(p=>p!==a&&p.side===a.side&&!p.locked&&metric(p,a)<2.5)
      .concat((state.crossingReserve??[]).filter(p=>p.side===a.side&&p.person!==a));
     if(approachGap(target.d,target.x,a.side,state.approach)>=Math.min(.9,approachGap(a.d,a.x,a.side,state.approach))
       &&pathFree(nav,a.side,a,target,neighbors,.65,.30)){a.d=target.d;a.x=target.x;a.velocity=.91;}
     else{a.stepAside=null;a.velocity=0;}
    }else a.velocity=0;
    if(dist<.064){a.stepAside=null;a.pauseUntil=now+.44;}
   }else if(a.moving&&!reduced&&now>=a.pauseUntil){
    const neighbors=people.filter(u=>u!==a&&!u.locked&&u.side===a.side&&Math.abs(a.d-u.d)<9.5)
         .map(u=>({d:u.d,x:u.x,margin:a.actor.style?.id==='maya'&&u.actor.style?.id==='maya'?1.40:u.velocity>.15?.63:.74}));
    for(const blocked of state.crossingReserve??[])if(blocked.side===a.side&&blocked.person!==a){
     // Leave room for both bodies without trapping a walker who already
     // happened to be in this radius when the opening animation started.
     neighbors.push({...blocked,margin:Math.min(blocked.margin,metric(a,blocked))});
    }
    // Keep the passenger solid even if a previous step brought them
    // inside the normal clearance. A neighbor may retreat, not cut through.
    if(player?.side===a.side)neighbors.push({...player,margin:Math.min(walkAround,metric(a,player))});
    if(!a.path.length){
     const dist=7+rand()*9.5;
     a.path=planPlatformWalk(nav,a,a.direction,dist,neighbors);
     if(a.path.length<2){
      a.direction*=-1;a.pauseUntil=now+1.1+rand()*2.8;a.path=[];
     }
    }
    const dest=a.path[0];
    if(dest){
     const gap=metric(a,dest), w=Math.min(gap,dt*a.pace*(was<.07?.48:1));
     const rate=w/Math.max(gap,1e-4), target={d:a.d+(dest.d-a.d)*rate,x:a.x+(dest.x-a.x)*rate};
     yaw=frame.yaw(a.d)+Math.atan2(dest.x-a.x,a.d-dest.d);
     // Rotate before moving if the walker paused at an end of the platform.
     const turn=Math.abs(Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw)));
     if(turn<.80&&approachGap(target.d,target.x,a.side,state.approach)>.90&&pathFree(nav,a.side,a,target,neighbors)){
      a.d=target.d;a.x=target.x;a.velocity=w/Math.max(dt,.001);
      if(gap-w<.013){
       a.path.shift();
       // A short remainder before the next waypoint is not a stop.
       if(a.path.length&&a.velocity<.12)a.velocity=Math.max(.13,was*.86);
      }
     }else if(turn<.80){a.path=[];a.pauseUntil=now+.40+rand()*.39;a.velocity=0;}
     else a.velocity=0;
    }else a.velocity=0;
   }else a.velocity=0;
  }
  const change=mixAngle(a.yaw,yaw,Math.min(1,dt*5.2))-a.yaw;
  const turnLimit=dt*(a.velocity>.1?3.9:4.55);
  a.yaw+=clamp(change,-turnLimit,turnLimit);
  place(a,state);
  const ground=(target,advance,sideOff)=>{
   if(!a.moving||!a.path.length)return target;
   let prior=a,last=a;
   for(const p of a.path){
    const remaining=metric(prior,p);
    if(remaining>=advance){
     const k=advance/Math.max(.001,remaining);
     last={d:prior.d+(p.d-prior.d)*k,x:prior.x+(p.x-prior.x)*k};break;
    }
    advance-=remaining;prior=p;last=p;
   }
   const location=passengerLocation(frame,last.d,last.x,nav.floorAt(last.d,last.x,a.side)+.003);
   const y=a.actor.root.rotation.y;
   return location.add(V(Math.cos(y)*sideOff,0,-Math.sin(y)*sideOff));
  };
  const looking=a.phaseType==='waiting'||a.velocity<.11;
  const attention=looking?naturalLook(now,a.phase,{reduced}):{yaw:reduced?0:.065*Math.sin(now*.48+a.phase),pitch:.025};
  if(root.visible)a.actor.animate(dt,{ground,pose:a.velocity>.12?(a.reading?'carry':'walk'):a.reading&&a.actor.style?.id!=='jordan'?'phone':'idle',speed:a.velocity,
    reduced,lookYaw:attention.yaw,lookDown:a.reading?.185:attention.pitch,
    lighting:state.lighting,quality:range<(q===2?17:q===1?12:0)?'near':'far',shortStep:!!step});
  if(root.visible)a.actor.fadeNear?.(eye);
 }
 function update({time=0,door=0,station,view,night=0,weather='clear',reduced=false,eye,navigation,consist,trainD,trainState,trainCrowd,crowdTime,crowdLive,playerDoor,approach}={}){
  if(disposed||!Number.isFinite(time))return;
  group.visible=activeView(view);
  const key=station&&navigation?(station.id??station.name)+'@'+Number(station.d).toFixed(2):null;
  let state=key?all.get(key):savedState;
  if(!state&&key){
   state={key,station,nav:navigation,now:time,last:time-.02,people:[],count:0,weather,
     rand:crowdRandom(hashPeople(key+run.path?.id)),initialized:false};
   all.set(key,state);
  }
  if(key&&state){state.station=station;state.nav=navigation;savedState=state;}
  if(state){
   const dt=clamp(time-state.last,0,.15);
   if(!currAnchor||!eye?.isVector3||!lastEye||eye.distanceToSquared(lastEye)>9||currAnchor.key!==state.key){
    currAnchor={key:state.key,d:nearD(frame,state.nav,eye,state.station.d)};lastEye=eye?.clone?.();
   }
   state.now=time;state.last=time;state.lighting=riderLight(run.path,state.station.d,{night});
   state.player=null;state.approach=approach;
   // A waiting passenger sees someone approaching the open gate long
   // before the camera physically reaches the platform. Reserve the landing
   // early enough for a turn and a real step aside, never an instant warp.
   const exit=playerDoor?.landing;
   if(view==='passenger'&&exit&&playerDoor.consist===consist&&playerDoor.active){
    const side=playerDoor.side;
    state.player={d:exit.d,x:exit.x+side*.32,side,leaving:true};
   }
   if(view==='platform'&&eye?.isVector3){
    const loc=state.nav.sample(currAnchor.d,state.nav.preferredSide);
    if(loc?.inBounds){
     const nav=state.nav,f0=frame(currAnchor.d);
     const local=eye.clone().sub(f0.position).applyQuaternion(f0.quaternion.clone().invert());
     const d=clamp(currAnchor.d-local.z,nav.start,nav.end), side=nav.preferredSide;
     const f=frame(d),v=eye.clone().sub(f.position).applyQuaternion(f.quaternion.clone().invert());
     if(nav.sample(d,side,v.x)?.inBounds)state.player={d,x:v.x,side};
    }
   }
   const active=key?consist??(consist===undefined?train:null):null;
   const d=Number.isFinite(trainD)?trainD:active===train?run.d:null;
   const ts=trainState??(active===train?run:null);
   const source=ts??run,path=source.path??run.path,stop=state.station;
   const live=ts?.live??crowdLive??run.live??false;
   const now=Date.now()/1000,serviceTime=source.serviceTime??crowdTime??run.serviceTime;
   const latest=source.observation?.crowding??source.vehicle?.crowding;
   const crowdKey=[path.id,stop.id,source.vehicle?.id,source.observation?.updated??latest?.updated,
    live&&latest&&now-latest.updated<CROWDING_MAX_AGE,Math.floor((live?now:serviceTime??0)/180)].join('/');
   if(state.crowdKey!==crowdKey){
    state.crowdKey=crowdKey;state.crowding=crowdingForRun(source,{path,stop,live,now,serviceTime,vehicle:source.vehicle??run.vehicle});
    state.flowPlan=exchangeTargets(state.crowding,quality);
   }
   if(!state.initialized)init(state,currAnchor.d,active,trainD,playerDoor);
   exchange.update({state,consist:active,trainD:d,time,door,stateOfTrain:ts,trainCrowd,flowPlan:state.flowPlan,
    dt,reduced,eye,view,playerDoor,anchor:currAnchor.d});
   state.crossingReserve=exchange.reservations(state);
   for(const a of state.people)move(a,state,dt,reduced,eye);
  }
  for(const [k,S]of all){
   if(S===state)continue;
   for(const a of S.people)a.actor.root.visible=false;
   // Keep recent platforms and their same actors, bound memory.
   if(all.size<=3&&time-S.last<120)continue;
   for(const a of S.people)if(!a.locked)a.actor.dispose();
   all.delete(k);
  }
 }
 function dispose(){
  if(disposed)return;disposed=true;
  exchange.dispose();
  for(const state of all.values())for(const a of state.people)a.actor.dispose();
  all.clear();group.removeFromParent();
 }
 function rebind(next,nextTrain,nextCommuters){
  if(disposed||!exchange.rebind(next,nextTrain,nextCommuters))return false;
  run=next;train=nextTrain;commuters=nextCommuters;
  return true;
 }
 return {root:group,update,dispose,rebind,takeOnboard:exchange.takeOnboard,releaseConsist:exchange.releaseConsist,statistics:()=>({
  people:savedState?.people.length??0,moving:savedState?.people.filter(p=>p.velocity>.12).length??0,
  stations:all.size,crowding:savedState?.crowding,flow:savedState?.flowPlan,...exchange.statistics(),
 }),get passengers(){return savedState?.people??[];}};
}
