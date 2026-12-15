import {Opposing} from './opposing.js';
import * as T from 'three';
import {canPrepare,queuePrograms} from './program-prep.js';
import {createPlatformSigns} from './platform-signs.js';
import {createPlatformPeople} from './platform-people.js';
import {consistAim} from './reverse-cab.js';
import {animateTrain} from './consists.js';
import {sectionAt} from './geometry.js';

// Destination side of a transfer. Geometry, people and an approaching
// consist are handed to World.follow without making a second copy. The
// service clock belongs to the track, even if the passenger turns away.
export class ArrivalView{
 constructor(world,s){
  this.walk=s;this.rail=s.stagedRail;
  this.scene=this.rail.scene;
  const {scene}=this,{run,stop}=s.target,quality=this.quality=world.quality;
  this.tunnel=sectionAt(run.path,stop.d).type==='tunnel';
  scene.background=new T.Color(this.tunnel?0x111517:0xa6b4c6);
  scene.fog=this.tunnel?new T.Fog(0x11161b,26,190):new T.Fog(0xc4d3df,64,1650);
  scene.environment=world.scene.environment;
  // Match the real platform's light *layout*, not just its luminance. A
  // different number of lights (even zero-intensity ones) or shadows forces
  // the GPU to compile every rail, skin and carriage material all over again
  // on the first view through the opening, then again at the last footstep.
  const {ambient,sun,cabin,lamp,platform}=world.atmo;
  this.ambient=ambient.clone();
  this.sun=sun.clone();
  this.sun.shadow.intensity=0; // The portal does not draw a second shadow map.
  this.sun.shadow.map=null;
  this.cabin=cabin.clone();this.cabin.intensity=0;
  this.headlight=lamp.clone();this.headlight.intensity=0;
  this.platform=platform.clone();this.platform.intensity=0;
  scene.add(this.ambient,this.sun,this.sun.target,this.cabin,this.platform,this.headlight,this.headlight.target);
  if(!this.tunnel&&world.atmo.sky){this.sky=world.atmo.sky.clone(false);scene.add(this.sky)}
  this.platformSigns=createPlatformSigns({scene,run,quality});
  this.platformPeople=createPlatformPeople({scene,run,quality,train:null,commuters:null});
  this.walker={station:stop};
 }
 // The walk clock can introduce a new vehicle while the player still
 // faces away. Prepare its actual consist in the destination lighting,
 // without advancing it or borrowing a live door state from another call.
 prime(world,target){
  if(!canPrepare(world.renderer))return;
  const {walk,scene}=this;
  world.prepareRiders(scene,this.platformPeople.passengers,this.tunnel?'platform-tunnel':'outdoor',target);
  const before=this.incoming?.key;
  world.setIncoming.call(this,walk.target.wait.output);
  world.prepareRiders(scene,this.incoming?.people?.people,'cabin',target);
  const first=!this.primed;
  if(!first&&before===this.incoming?.key)return;
  this.primed=true;
  const models=[];
  if(first)for(const c of this.rail.active)c.entity.group.traverseVisible(o=>{if(o.material)models.push(o)});
  if(this.incoming){
   const cars=this.incoming.train.cars;
   for(const c of new Set([cars[0],cars[Math.floor(cars.length/2)],cars.at(-1)]))
    c.group.traverseVisible(o=>{if(o.material)models.push(o)});
  }
  if(!models.length)return;
  queuePrograms(world.renderer,scene,world.camera,target,models);
  if(!world.optics)queuePrograms(world.renderer,scene,world.camera,null,models);
 }
 update(world,camera,{time,night,weather,limitStage=false}){
  const {scene,walk,rail,tunnel}=this,{stop,frame,wait,nav}=walk.target;
  const info=wait.output,wet=weather==='rain'&&!tunnel?1:0;
  const eye=camera.position,mode='platform',reduced=world.reduced;
  if(this.sky)this.sky.position.copy(eye);
  this.sun.position.copy(eye).add(world.atmo.sun.position).sub(world.atmo.sun.target.position);
  this.sun.target.position.copy(eye);
  this.sun.intensity=tunnel?.018:world.atmo.sun.intensity;
  this.ambient.intensity=tunnel?.8:world.atmo.ambient.intensity;
  scene.environmentIntensity=tunnel?.267:.81-.69*night;
  scene.environmentRotation.y=world.scene.environmentRotation.y;
  // Only the active stop and its approaches are needed through this opening.
  // For a skipped QA frame, finish any missed staging now.
  if(!limitStage)while(rail.stageNext(stop.d)){}
  if(!this.ready){
   for(const c of rail.active)c.entity.update?.({night,wet,time,d:stop.d,eyeD:stop.d});
   this.ready=true;
  }
  world.setIncoming.call(this,info);
  const incoming=this.incoming;
  const lit=incoming&&!info.behindTrain;
  const aim=lit?consistAim(info,incoming.train):null;
  const lead=aim?.lead??stop.d;
  const point=frame.point(lead);
  this.platform.position.copy(point);this.platform.position.y+=4.12;
  this.platform.intensity=2+11*Number(tunnel)+9*night;
  this.headlight.position.copy(point);this.headlight.position.y+=1.65;
  this.headlight.target.position.copy(frame.point(aim?.front??lead+27));this.headlight.target.position.y+=.36;
  this.headlight.intensity=lit?(105+610*night+815*Number(tunnel))*.58:0;
  if(incoming){
   const train=incoming.train;
   animateTrain(train,frame,1,info.d,{door:info.door,side:info.side,speed:info.speed,time,night,view:mode,wet});
   train.operator?.update({view:mode,eye,time,night,reduced,speed:info.speed,door:info.door,lever:0});
   for(const car of train.cars){
    const u=car.materials.deck.userData;
    car.glass.userData.cabTint.value=tunnel?0:1-night;
    u.railEnv.value.set(+tunnel,night,1,info.door||0);
    u.railMotion.value.x=info.d;u.railMotion.value.y=info.side;
   }
   incoming.people.update({view:mode,night,time,door:info.door,station:stop,eye,reduced});
   train.signs?.update({...info,stop,remaining:stop.d-info.d},time);
  }
  this.platformSigns.update({station:stop,navigation:nav,eye,info,time,mode:info?.mode,now:Date.now()/1000});
  this.platformPeople.update({time,view:mode,eye,night,weather,reduced,door:info?.door??0,station:stop,
   navigation:nav,consist:incoming?.train??null,trainD:info?.d??stop.d,trainCrowd:incoming?.people,
   crowdTime:info?.crowdTime,crowdLive:info?.mode==='live',trainState:incoming?
    {automatic:true,commandOpen:info.phase==='boarding',speed:info.speed,dwell:info.remainingDwell,
     path:info.path,vehicle:info.vehicle,live:info.mode==='live',serviceTime:info.crowdTime}:walk.target.run});
 }
 // A surface landing can have a clear view *past* the boarding track.
 // Draw the real background traffic in the destination's own rail basis
 // while approaching, rather than discovering a train on the last step.
 passing(world,camera,{time,night},{fleet,source,scheduleNow}){
  const {run,stop}=this.walk.target;
  const observer=this.opposing??=new Opposing(this.scene,run,world.network,world.data.alignment,{terrain:world.data.terrain});
  observer.update(fleet,camera.position,night,'platform',camera,{
   eyeD:this.walk.connection.end.d??stop.d,time,speed:0,source,scheduleNow,
   excludedIds:[this.incoming?.info?.vehicle?.id].filter(Boolean)
  });
 }
 takePassing(scene){
  const observer=this.opposing;
  this.opposing=null;
  return observer?.attach(scene);
 }
 adopt(world){
  world.platformPeople=this.platformPeople;
  world.scene.add(this.platformPeople.root);
  if(this.incoming){
   world.incoming=this.incoming;
   for(const car of this.incoming.train.cars)world.scene.add(car.group);
  }
  this.incoming=null;this.platformPeople=null;
  this.dispose();
 }
 dispose(){
  this.opposing?.dispose();this.opposing=null;
  this.city?.dispose();this.city=null;
  this.platformSigns.dispose();this.platformPeople?.dispose();
  this.incoming?.people.dispose();this.incoming?.train.dispose();
  this.sun.shadow.dispose();this.headlight.shadow.dispose();
  this.scene.remove(this.sun,this.sun.target,this.ambient,this.headlight,this.headlight.target,this.cabin,this.platform);
  this.sky?.removeFromParent();this.scene.environment=null;
  this.walk=null;
 }
}
