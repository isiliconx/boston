
import * as T from 'three';
import {sceneWalks,heading,wrapAngle} from './landmark-people-paths.js';
import {segmentAt,clamp} from './landmark-paths.js';

const paceLimit=(a,b,t)=>a+clamp(b-a,-t,t);
const palette={state:[8,4,0,11,6,10,7,1,5,3,2,9],common:[0,7,1,5,2,10,4,6,11,3,8,9],
 copley:[2,9,3,6,1,7,4,8,0,5,11,10],kenmore:[3,6,5,11,2,8,10,0,9,7,1,4],wharf:[6,0,10,4,7,1,3,11,8,2,5,9]};
const nothing=()=>({obstacles:[],pedestrians:[],nearby:0,update(){},dispose(){}});

export function streetPeople({district,group,quality='medium',reduced=false,actorFactory}={}){
 if(!district||!group||typeof actorFactory!=='function')return nothing();
 const {graph,cast}=sceneWalks(district,quality),pieces=palette[district.id];
 if(!cast.length)return nothing();
 const actors=new T.Group();
 actors.name='Pedestrians · '+district.id;
 group.add(actors);
 const maxNear=quality==='low'?0:quality==='high'?3:2;
 const nearIds=district.id==='state'?[0,8,9]:district.id==='common'?[0,4,8]:
  district.id==='copley'?[1,8,10]:[0,8,9];
 const lift=new T.Vector3(0,1,0);
 const softness=[.79,1.13,.94,.86,1.37,1.07,1.41,1.18,1.46,.71,.89,1.31];
 const persons=cast.map((a,i)=>{
  const lod=nearIds.slice(0,maxNear).includes(a.id)?'near':'far';
  const phase=1.21+i*.73+a.id*.49,style=pieces[a.id%pieces.length],sit=a.visit==='sit';
  const initialPose=a.walk?'walk':sit?'sit':a.visit==='phone'&&style<9?'phone':'idle';
  const bags=['daypack',false,'sling',false,'tote',false,false,'daypack',false,'tote','sling',false];
  const bag=bags[(a.id+(district.id.length%3))%12];
  const actor=actorFactory({style,lod,phase,shadow:true,bag:sit||initialPose==='phone'&&bag==='tote'?false:bag,initialPose,
     activity:!sit&&a.visit!=='phone'&&i%7===4?'coffee':null,wear:quality==='low'?null:'auto'});
  const sample=a.walk?a.walk.sample(a.walk.phase):{...a.view,yaw:heading(a.view.at,a.view.look),speed:0,moving:false};
  const pos=new T.Vector3(sample.at[0],sample.y,sample.at[1]),blocking=new T.Vector3();
  actor.root.name='Street · '+district.id+' · '+a.id;
  actor.root.position.copy(pos);actor.root.rotation.y=sample.yaw;actor.root.visible=false;
  actors.add(actor.root);
  return {...a,actor,lod,phase,clock:a.walk?.phase??phase,shift:0,rate:1,empty:true,yaw:sample.yaw,
    pos,blocking,visible:false,lastDraw:-Infinity,speed:0, id:district.id+'/'+a.id, pose:initialPose,soft:softness[a.id%softness.length]};
 });
 const obstacles=[],pedestrians=[],pointLocal=new T.Vector3(),eyeWorld=new T.Vector3();
 const sight=new T.Frustum(),viewProjection=new T.Matrix4(),body=new T.Sphere(new T.Vector3(),1.36);
 const snapshots=persons.map(p=>p.pos.clone());
 let previousTime=null, elapsed=0, disposed=false, nearby=0;
 function asFoot(target){
  if(!target?.isVector3)return target;
  pointLocal.copy(target);
  group.worldToLocal(pointLocal);
  pointLocal.y=(district.floor?.(pointLocal.x,pointLocal.z)??0)+.003;
  return group.localToWorld(pointLocal);
 }
 function personalize(p,j,localCamera,tick){
  const track=p.walk,state=track.sample(p.clock),now=p.pos,dir=p.yaw;
  const dx=Math.sin(dir),dz=Math.cos(dir);
  let target=0,rate=1;
  function yieldTo(h,player=false){
   const vx=h.x-now.x,vz=h.z-now.z;
   const h0=vx*dx+vz*dz,side=vx*dz-vz*dx,r2=vx*vx+vz*vz;
   if(h0<-.45||h0>(player?2.1:1.57)||Math.abs(side)>(player?.68:.68)||r2>5.3)return;
   const sep=Math.sqrt(r2),wanted=Math.abs(side)<.12?1: side>0?-1:1;
   const force=clamp((1.78-sep)/1.08)*clamp((.78-Math.abs(side))/.52);
   target+=wanted*(player?.68:.53)*force;
   rate=Math.min(rate,1-force*(player?.84:.78));
  }
  if(state.moving){
   if(localCamera&&Math.abs(localCamera.y-now.y)<2.38)yieldTo(localCamera,true);
   for(let z=0;z<snapshots.length;z++)if(z!==j)yieldTo(snapshots[z]);
  }
  p.rate=paceLimit(p.rate,rate,tick*(rate<p.rate?3.55:1.37));
  p.shift=paceLimit(p.shift,clamp(target,-.61,.61),tick*(target?.73:.40));
  p.clock+=tick*Math.max(.13,p.rate);
  const x=track.sample(p.clock),right=[Math.cos(x.yaw),-Math.sin(x.yaw)];
  let at=[x.at[0]+p.shift*right[0],x.at[1]+p.shift*right[1]];
  if(Math.abs(p.shift)>.001){
   if(track.nav)at=track.nav.move(x.at,at,.24);
   else{
    const n=graph.nearest(at);
    if(n&&n.d>n.e.r-.24)at=segmentAt(n.p,at,Math.max(0,n.e.r-.24)/n.d);
   }
  }
  const dy=wrapAngle(x.yaw-p.yaw);
  p.yaw=wrapAngle(p.yaw+clamp(dy,-tick*2.93,tick*2.93));
  // Transition into a turn with feet planted instead of translating around
  // a stationary pivot. The baked step itself already brakes to zero.
  const speed=tick>0?Math.hypot(at[0]-now.x,at[1]-now.z)/tick:0;
  p.speed=paceLimit(p.speed,Math.min(1.54,speed),tick*4.64);
  p.pos.set(at[0],(district.floor?.(...at)??0)+.003,at[1]);
  return x;
 }
 function update({camera,time,dt,reduced:nowReduced=reduced,night=0,weather='clear',directLight}={}){
  if(disposed)return;
  const measured=Number.isFinite(time)&&Number.isFinite(previousTime)?time-previousTime:0;
  if(Number.isFinite(time))previousTime=time;
  const tick=nowReduced?0:clamp(Number.isFinite(dt)?dt:measured,0,.102);
  elapsed+=tick;
  const cam=camera?.position??(camera?.isVector3?camera:null);
  if(cam){eyeWorld.copy(cam);group.localToWorld(eyeWorld);}
  if(camera?.isCamera){
   camera.updateMatrixWorld();
   sight.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }
  obstacles.length=pedestrians.length=0;nearby=0;
  for(let j=0;j<persons.length;j++)snapshots[j].copy(persons[j].pos);
  for(const [j,p] of persons.entries()){
   const {actor}=p;
   const moving=p.walk&&(tick>0||p.empty);
   const s=moving?personalize(p,j,cam,tick):null;
   p.empty=false;
   if(p.view)p.pos.y=p.view.y+.003;
   const distance=cam?Math.hypot(p.pos.x-cam.x,p.pos.z-cam.z):0;
   if(distance<14){
    nearby++;
    pedestrians.push({id:p.id,point:[p.pos.x,p.pos.z]});
   }
   if(distance<92){
    p.blocking.copy(p.pos);
    obstacles.push(p.blocking);
   }
   if(camera?.isCamera)body.center.copy(p.pos).add(lift);
   const inView=!camera?.isCamera||sight.intersectsSphere(body);
   const ready=actor.ready!==false;
   // Contact ovals alone make people look detached on sunlit paving.
   // Only the district actors can cast into this local shadow pass, never
   // the dozens of off-camera riders below or the alpha-blended sole cards.
   if(ready&&!p.castReady&&p.lod==='near'&&quality!=='low'){
    actor.root.traverse(o=>{if(o.isSkinnedMesh)o.castShadow=true});
    p.castReady=true;
   }
   const present=ready&&distance<(quality==='low'?66:104)&&inView;
   actor.root.position.copy(p.pos);actor.root.rotation.y=p.yaw;
   actor.root.visible=present;
   if(!present){p.visible=false;continue}
   const upright=p.view?.activity??'idle';
   // Slow walking continues while slowing in front of someone; only the
   // foot plant uses a true idle at zero route progress.
   const speed=p.walk?p.speed:0;
   if(s||!p.visible||!p.walk||nowReduced)p.pose=p.walk?!nowReduced&&speed>.145&&s?.moving?'walk':'idle':
     upright==='phone'&&actor.style?.id==='jordan'?'idle':upright;
   const phase=elapsed*p.soft+p.phase, gaze=Math.sin(phase*.39);
   const regard=cam&&distance>.82&&distance<4.10?
    clamp(wrapAngle(heading([p.pos.x,p.pos.z],[cam.x,cam.z])-p.yaw),-.46,.46)*.48:0;
   // Keep the landscape terrain in the same frame as the rig's planted
   // feet. Do not install foot IK on flat seats and museum plinths.
   const ground=p.pose==='sit'?undefined:asFoot;
   const lighting=night>.74?'platform-night':'outdoor';
   const chatTime=((elapsed*1.04+p.phase*3.41)%11.7)-1.5;
   const chat=p.view?.chat&&chatTime>0&&chatTime<2.6?Math.sin(chatTime*Math.PI/2.6)**3:0;
   const contactSun=lighting==='outdoor'&&quality==='low'&&directLight?directLight(p.pos.x,p.pos.y+.68,p.pos.z):1;
   // Replant far/off-screen walkers at their new world position before the
   // first displayed stride. Their last pose may have been metres behind.
   if(p.walk&&elapsed-p.lastDraw>.24)actor.animate?.(.23,{pose:'idle',quality:p.lod,reduced:true,ground,lighting});
   actor.animate?.(tick,{pose:p.pose,speed,quality:p.lod,reduced:nowReduced,ground,contactGround:asFoot,contactSun,lighting,chat,
     lookYaw:(p.walk&&speed>.145 ? .17 : .10)*gaze+regard,
     lookDown:p.pose==='phone'?.22:.025*Math.sin(phase*.67),
     sway:speed*.008*Math.sin(phase*2.84),shortStep:false});
   if(cam)actor.fadeNear?.(eyeWorld);
   p.lastDraw=elapsed;p.visible=actor.root.visible;
  }
 }
 update({reduced});
 return {obstacles,pedestrians,get nearby(){return nearby;},update,dispose(){
  if(disposed)return;disposed=true;
  obstacles.length=pedestrians.length=0;nearby=0;
  for(const p of persons)p.actor.dispose?.();
  actors.removeFromParent();actors.clear();
 }};
}
