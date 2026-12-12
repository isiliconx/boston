import * as T from 'three';
import {clamp, mix} from './trainGeo.js';
import {carSideX,sideDoors} from './trainSpec.js';
import {gaugeEnvelope,platformHalfLength} from './station-profiles.js';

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
