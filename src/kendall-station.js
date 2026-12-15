import * as T from 'three';
import {WALK_PITCH} from './continuous-view.js';
import {KENDALL,XY,makeKendallPlan,projectTrack,siteLocal,siteWorld} from './kendall-layout.js';
import {callKendallLift,checkSiteEnter,liftNear,movementForSite,stepKendallLifts,moveKendall} from './kendall-motion.js';
import {makeKendallGeometry} from './kendall-geometry.js';
import {ArrivalView} from './arrival-view.js';
import {planArrival} from './transfer-walk.js';
import {RailScene} from './railworks.js';
import {$,icon,show,setHTML,setText,toast} from './common.js';

const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const isKendall=s=>s?.parentId===KENDALL;
const compass=raw=>wrap(raw-XY.angle);
function direction(target){
 return target==='70071'?'Ashmont / Braintree':'Alewife';
}
export class KendallStation{
 constructor(j){
  this.j=j;
  this.stationID=j.a.station.id;
  const {w,a,g}=j,{run}=g,side=this.stationID==='70071'?'70072':'70071';
  const paths=g.network.paths.filter(p=>p.route==='Red'&&p.stops.slice(0,-1).some(s=>s.id===side));
  const path=paths.find(p=>p.primary&&p.id.startsWith('Red-3-'))??paths.find(p=>p.primary)??paths[0];
  if(!path)throw new Error('Missing Kendall/MIT partner track');
  const option={path,index:path.stops.findIndex(s=>s.id===side),station:'Kendall/MIT',route:path.route,destination:path.headsign,platformKey:side};
  const input=g.platformInputs(),mode=j.live?'live':'schedule',now=input.now,scheduleNow=j.scheduleNow;
  const target=planArrival(option,{...w.data,service:j.service,mode,now,scheduleNow});
  if(!target)throw new Error('Missing Kendall/MIT platform fit');
  this.target=target;
  this.plan=makeKendallPlan({frame:run.frame,stop:a.station,nav:a.nav,target,...w.data});
  this.geometry=makeKendallGeometry(this.plan,w.quality,w.atmo);

  w.scene.add(this.geometry.root);
  // Both arrivals remain active before, during, and after leaving the fare
  // bank. The same visible train objects are adopted on the other platform.
  const far=this.stage={target,stagedRail:new RailScene(new T.Scene(),target.run.path,target.frame,w.quality)};
  for(const c of far.stagedRail.chunks)if(c.kind==='station'&&c.a<target.stop.d&&c.b>target.stop.d)far.stagedRail.build(c);
  this.preview=far.stagedRail.preview=new ArrivalView(w,far);
 }
 inputs(dt,input){
  const {j,plan}=this;const {w,g,a}=j;
  if(!this.target)return;
  this.target.wait.update({...input,dt,scheduleNow:j.scheduleNow,occupied:false});
  stepKendallLifts(plan,dt,this.state);
 }
 tryEnter(input){
  const {j,plan}=this,{a,w}=j;
  if(a.cross||a.target||this.state)return false;
  const {frame}=w.run;
  const foot=frame.point(a.d,a.x,a.y),p=siteLocal(foot.x,foot.z);
  const pan=compass(w.pan+frame.yaw(a.d));
  const f=movementForSite(plan,{x:p.x,z:p.z,y:foot.y},pan,input.forward,input.right,1.47,1/30);
  const s=checkSiteEnter(plan,a.station.id,p.x,p.z,f.dx,f.dz);
  if(!s)return false;
  this.state=s;s.distance=a.distance;s.since=a.since;s.speed=a.speed;
  w.siteState=s;
  w.pan=pan;a.cancel();a.sync(null);j.turnAt=null;j.g.guideDismissed=true;j.g.dirty=true;
  this.hud();return true;
 }
 motion(dt,input,fast){
  const {w,a,g}=this.j,s=this.state;
  if(!s)return false;
  const v=movementForSite(this.plan,s,w.pan,input.forward,input.right,fast?2.20:1.48,dt);
  const r=moveKendall(this.plan,s,v.dx,v.dz,dt);
  a.speed=s.speed;a.distance=s.distance;a.since=s.since;
  if(r.finished)this.leave(r.finished);
  else this.hud();
  return true;
 }
 outside(){return this.state?.mode==='street'}
 interact(){
  const l=callKendallLift(this.plan,this.state);
  if(!l)return false;
  toast(this.state.room===l.cell.id?'Elevator '+l.id+' • '+(l.goal===l.hi?'Main Street':'Platform'):'Elevator '+l.id+' called',1500);
  return true;
 }
 pose(pose){
  const w=this.j.w,s=this.state,p=siteWorld(s.x,s.z),{camera,run}=w;
  const phase=s.distance*Math.PI/.73,gait=w.reduced?0:Math.min(1,s.speed/1.48),pan=w.pan+XY.angle;
  camera.position.set(p.x+Math.cos(pan)*Math.cos(phase)*gait*.010,s.y+1.61-.019*gait*Math.cos(phase*2)+(w.reduced?0:.0025*Math.sin(s.since*2.31)),p.z-Math.sin(pan)*Math.cos(phase)*gait*.010);
  camera.rotation.set(w.tilt+WALK_PITCH,pan,.0029*gait*Math.sin(phase),'YXZ');
  const q=projectTrack(run.frame,w.walker.station,p.x,p.z);
  pose.eyeD=q.d;pose.platform=1;
  if(camera.fov!==71*w.zoom){camera.fov=71*w.zoom;camera.updateProjectionMatrix()}
  return pose;
 }
 render({time,night,weather,wet,eye,calendar,solar}){
  const {j,plan}=this,{w}=j;
  const other=this.preview;
  if(other){
    // Use actual world coordinates for far-edge motion and lighting.
    other.update(w,w.camera,{time,night,weather,limitStage:true});
    for(const c of this.stage.stagedRail.active){
     if(c.kind!=='station'&&c.kind!=='tunnel'&&c.kind!=='rail')continue;
     // The visible platform and both rails are already in the active
     // RailScene. The far track supplies only its moving objects here.
     c.entity.group.visible=false;
    }
    if(other.linked!==w.scene){
     w.scene.add(other.platformPeople.root);
     if(other.platformSigns.root)w.scene.add(other.platformSigns.root);
     other.linked=w.scene;
    }
    if(other.incoming){
      for(const car of other.incoming.train.cars)if(car.group.parent!==w.scene)w.scene.add(car.group);
    }
  }
  this.geometry.update(time,night,this.state,eye,wet,w.reduced,{calendar,solar,weather});
 }
 leave(deck){
  const {j}=this,{w,g,a}=j,s=this.state;
  const heading=w.pan+XY.angle;
  if(deck.id!==this.stationID){
   const {run,frame,nav,wait}=this.target,old=this.stage.stagedRail;
   // Do not attach a staged rail here. Keep the existing shared platform
   // shell and city. Only the primary train, stop, and route frame change.
   const preview=old.preview;
   const carry=preview?.incoming; if(preview){preview.incoming=null;preview.platformPeople.root.removeFromParent();}
   w.waitAt(run);
   if(carry){
    w.incoming=carry;
    for(const car of carry.train.cars)w.scene.add(car.group);
   }
   g.run=run;g.frame=frame;g.vehicle=run.vehicle;g.isLiveFollow=wait.mode==='live';
   g.bindCab();g.startDistance=run.d;g.via='';g.summaryShown=false;g.pending.length=0;g.caption=null;
   a.station=run.stop;a.nav=nav;a.side=run.stop.side;a.car=w.carIndex=0;a.rest=null;
   j.wait=wait;j.info=wait.output;j.gone=true;j.mutedOld=true;j.exitedAt=j.elapsed;j.terminalClear=null;
   j.island=null;w.stopNav.set(a.station,nav);
   this.stationID=deck.id;this.preview=null;this.stage=null;this.target=null;
   preview?.dispose();old.preview=null;old.dispose();
   // For the remaining exploration, seed the old track as the secondary.
   // Retain all fixed rooms, fixtures, doors, roads and sidewalk meshes.
   this.prepareOther();
  }
  const {x,d,y}=deck;
  w.pan=wrap(heading-w.run.frame.yaw(d));
  a.x=x;a.d=d;a.y=y;a.hold=.28;a.cancel();a.last=null;
  w.siteState=null;this.state=null;j.refresh();
  g.dirty=true;g.renderStatic();g.updateHUD();
 }
 prepareOther(){
   const j=this.j,{w,g}=j,previous=this.stationID==='70071'?'70072':'70071',input=g.platformInputs();
   const p=g.network.paths.find(p=>p.route==='Red'&&p.primary&&p.stops.slice(0,-1).some(s=>s.id===previous));
   if(!p)return;
   const option={path:p,index:p.stops.findIndex(s=>s.id===previous),route:p.route,destination:p.headsign,station:'Kendall/MIT',platformKey:previous};
   const target=this.target=planArrival(option,{...w.data,service:j.service,mode:j.live?'live':'schedule',now:input.now,scheduleNow:j.scheduleNow});
   if(!target)return;
   const far=this.stage={target,stagedRail:new RailScene(new T.Scene(),target.run.path,target.frame,w.quality)};
   this.preview=far.stagedRail.preview=new ArrivalView(w,far);
 }
 hud(){
  const s=this.state;if(!s)return;
  show('transfers',false);show('islandTrack',false);show('skipWait',false);show('lineEnd',false);show('endWalk',false);
  const lift=liftNear(this.plan,s);
  const door=$('useDoor');
  setHTML('useDoor',icon(lift?'door':'locate',17)+'<span>'+(lift?(s.room===lift.cell.id?'Select elevator level':'Call elevator'):'Walk or turn around')+'</span>');
  door.dataset.do='kendallAction';door.disabled=!lift;door.classList.toggle('available',!!lift);
  setText('walkingDetail',lift?'E · Elevator '+lift.id+' · Main Street / Platform':s.mode==='street'?'WASD / joystick · explore Main Street':'WASD / joystick · follow the physical signs');
  setText('nextCaption',s.mode==='street'?'Main Street · Cambridge':s.paid?'Paid area · '+direction(s.paid):'Unpaid passage');
  setText('nextName','Kendall/MIT');setText('distance','');
  setText('roadway',s.mode==='street'?'Cross at either raised zebra crossing':s.paid?'Use any open exit lane':'Use any green fare lane to enter');
  setText('serviceStatus',s.lastGate?.direction==='entry'?'Fare registered in simulation':s.mode==='stairs'?'Stairs lead continuously to street':'South: Ashmont/Braintree · North: Alewife');
 }
 dispose(){
  const {w}=this.j;
  this.geometry.dispose();
  if(this.preview){this.preview.dispose();this.stage.stagedRail.preview=null;this.stage.stagedRail.dispose();}
  if(w.kendall===this)w.kendall=null;
  w.siteState=null;this.state=null;
 }
}
