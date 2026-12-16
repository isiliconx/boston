import * as T from 'three';
import {KENMORE,KENMORE_PLATFORMS} from './kenmore-circulation.js';
import {WALK_PITCH} from './continuous-view.js';
import {makeKenmoreFloors,kenmoreLocal,kenmoreWorld} from './kenmore-floors.js';
import {makeKenmoreHalls} from './kenmore-hall-art.js';
import {makeKenmoreNeighborhood} from './kenmore-neighborhood.js';
import {startKenmoreWalk,walkKenmore,requestKenmoreLift,kenmoreLiftNearby,tickKenmoreLifts} from './kenmore-move.js';
import {kenmoreDir} from './kenmore-nav.js';
import {projectTrack} from './kendall-layout.js';
import {planArrival} from './transfer-walk.js';
import {ArrivalView} from './arrival-view.js';
import {RailScene} from './railworks.js';
import {$,icon,show,setText,setHTML,toast} from './common.js';

export const isKenmore=(s,frame)=>s?.parentId===KENMORE&&frame?.kenmoreFitted===true;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
function step(pan,input,pace,dt){
 const k=pace*dt/Math.max(1,Math.hypot(input.forward,input.right));
 return [(Math.cos(pan)*input.right-Math.sin(pan)*input.forward)*k,
  (-Math.sin(pan)*input.right-Math.cos(pan)*input.forward)*k];
}
export class KenmoreStation{
 constructor(j){
  this.j=j;const {w,a}=j;
  this.stationID=a.station.id;this.stationParent=KENMORE;
  this.plan=makeKenmoreFloors();this.halls=makeKenmoreHalls(this.plan,{quality:w.quality});
  this.street=makeKenmoreNeighborhood(this.plan,{quality:w.quality});
  w.scene.add(this.halls.root,this.street.root);
  this.chooseOther();
 }
 chooseOther(){
  const {j}=this,{w,g}=j,active=this.stationID;
  // Select the real route and paired direction. The two other Green branch
  // tracks are modeled independently; opposite train models never take this
  // route's local lateral offset.
  const stops=active.endsWith('51')?KENMORE_PLATFORMS.east:KENMORE_PLATFORMS.west;
  const id=stops.find(s=>s.startsWith(active.slice(0,2)))??stops[0];
  const path=g.network.paths.find(p=>p.route===w.run.path.route&&p.primary&&p.stops.slice(0,-1).some(q=>q.id===id))??
   g.network.paths.find(p=>p.primary&&p.route.startsWith('Green-')&&p.stops.slice(0,-1).some(q=>q.id===id));
  if(!path)return;
  const index=path.stops.findIndex(s=>s.id===id),option={path,index,station:'Kenmore',route:path.route,platformKey:id,destination:path.headsign};
  const input=g.platformInputs(),ready=planArrival(option,{...w.data,fitCopley:true,fitKenmore:true,service:j.service,
   mode:j.live?'live':'schedule',now:input.now,scheduleNow:j.scheduleNow});
  if(!ready)return;
  this.target=ready;
  const r=new RailScene(new T.Scene(),ready.run.path,ready.frame,w.quality);
  this.stage={target:ready,stagedRail:r};
  this.preview=r.preview=new ArrivalView(w,this.stage);
 }
 inputs(dt,input){
  const {j,target,state}=this;
  if(target)target.wait.update({...input,dt,scheduleNow:j.scheduleNow,occupied:false});
  if(state){tickKenmoreLifts(this.plan,state,dt);state.mode=this.mode(state);}
 }
 mode(s=this.state){
  if(!s)return 'platform';
  if(s.cell==='street')return 'street';if(s.cell.startsWith('lift:'))return 'lift';
  if(s.cell.startsWith('island:'))return 'platform';
  const c=this.plan.cells.get(s.cell),k=c?.kind;
  return k==='escalator'||k==='stairs'||k==='ramp'?k:'hall';
 }
 tryEnter(input,dt,fast){
  const {j,plan}=this,{w,a,g}=j;
  if(this.state||a.cross||a.target||!a.nav||a.station.id!==this.stationID)return false;
  const f=w.run.frame,foot=f.point(a.d,a.x,a.y),q=kenmoreLocal(foot.x,foot.z),dir=kenmoreDir(a.station);
  const pan=wrap(w.pan+f.yaw(a.d)),[dx,dz]=step(pan,input,fast?2.20:1.48,dt);
  if(Math.hypot(dx,dz)<.001)return false;
  const nearby=plan.mouths.some(m=>m.island===dir&&Math.hypot(q[0]-m.at[0],q[1]-m.at[1])<.81);
  const lift=plan.lifts.some(l=>l.levels.some(p=>p.island===dir)&&Math.hypot(l.at[0]-q[0],l.at[1]-q[1])<1.68&&
   dx*(l.at[0]-q[0])+dz*(l.at[1]-q[1])>Math.hypot(dx,dz)*.72);
  if(lift&&!nearby&&Math.hypot(dx,dz)<.62*dt)return false;
  if(!nearby&&!lift)return false;
  const state=startKenmoreWalk(plan,'island:'+dir,q);if(!state)return false;
  if(!lift){
   walkKenmore(plan,state,dx,dz,dt);
   if(state.cell.startsWith('island:'))return false;
  }
  this.state=w.siteState=state;state.speed=a.speed;state.since=a.since;state.distance+=a.distance;
  state.mode=this.mode(state);w.pan=pan;a.cancel();a.sync(null);j.turnAt=null;g.guideDismissed=true;g.dirty=true;
  this.hud();return true;
 }
 motion(dt,input,fast){
  const {j,state:s}=this;if(!s)return false;
  const {w,a}=j,[dx,dz]=step(w.pan,input,fast?2.20:1.48,dt),prior=[s.x,s.y,s.z];
  walkKenmore(this.plan,s,dx,dz,dt);
  const distance=Math.hypot(s.x-prior[0],s.y-prior[1],s.z-prior[2]);
  s.since+=dt;s.mode=this.mode(s);s.speed+=(distance/Math.max(dt,.001)-s.speed)*(1-Math.exp(-dt*12));
  a.since=s.since;a.speed=s.speed;a.distance=s.distance;
  if(s.mode==='platform'&&s.cell.startsWith('island:')){
   const dir=s.cell.slice(7),other=dir!==kenmoreDir(a.station);
   const target=other?this.target:{frame:w.run.frame,stop:a.station,nav:a.nav};
   const byLift=kenmoreLiftNearby(this.plan,s);
   if(byLift&&dx*(s.x-byLift.at[0])+dz*(s.z-byLift.at[1])<-.001)this.bypassedLift=true;
   else if(!byLift)this.bypassedLift=false;
   const leaving=dx*dx+dz*dz>.000001;
   if(target&&(!byLift||this.bypassedLift)&&leaving){
    const world=kenmoreWorld(s.x,s.z),q=projectTrack(target.frame,target.stop,...world),floor=target.nav.sample(q.d,target.stop.side,q.x);
    if(floor?.inBounds&&target.nav.canStand(q.d,q.x,{side:target.stop.side,radius:.18})){
     const pos=target.frame.point(q.d,q.x,floor.y);
     if(Math.hypot(pos.x-world[0],pos.z-world[1],pos.y-s.y)<.063){this.leave(other,{d:q.d,x:q.x,y:floor.y});return true;}
    }
   }
  }
  this.hud();return true;
 }
 leave(other,point){
  const {j}=this,{w,g,a}=j;
  if(other){
   const {run,frame,nav,wait}=this.target,preview=this.preview,stage=this.stage;
   const train=preview.incoming;preview.incoming=null;
   preview.platformPeople.root.removeFromParent();
   w.waitAt(run);
   if(train){w.incoming=train;for(const c of train.train.cars)w.scene.add(c.group);}
   g.run=run;g.frame=frame;g.vehicle=run.vehicle;g.isLiveFollow=wait.mode==='live';
   g.bindCab();g.startDistance=run.d;g.via='';g.summaryShown=false;g.pending.length=0;g.caption=null;
   a.station=run.stop;a.nav=nav;a.side=run.stop.side;a.car=w.carIndex=0;a.rest=null;
   j.wait=wait;j.info=wait.output;j.gone=true;j.mutedOld=true;j.exitedAt=j.elapsed;j.terminalClear=null;
   j.island=null;w.stopNav.set(a.station,nav);
   this.stationID=a.station.id;this.target=this.preview=this.stage=null;
   preview.dispose();stage.stagedRail.preview=null;stage.stagedRail.dispose();this.chooseOther();
  }
  w.pan=wrap(w.pan-w.run.frame.yaw(point.d));
  a.x=point.x;a.y=point.y;a.d=point.d;a.cancel();a.last=null;a.hold=.27;
  w.siteState=this.state=null;j.refresh();g.dirty=true;g.renderStatic();g.updateHUD();
 }
 pose(pose){
  const {w}=this.j,s=this.state,[x,z]=kenmoreWorld(s.x,s.z),camera=w.camera;
  const phase=s.distance*Math.PI/.733,gait=w.reduced?0:Math.min(1,s.speed/1.48),pan=w.pan;
  camera.position.set(x+Math.cos(pan)*Math.cos(phase)*gait*.010,s.y+1.61-.017*gait*Math.cos(phase*2),z-Math.sin(pan)*Math.cos(phase)*gait*.010);
  camera.rotation.set(w.tilt+WALK_PITCH,pan,.0027*gait*Math.sin(phase),'YXZ');
  pose.eyeD=projectTrack(w.run.frame,w.walker.station,x,z).d;pose.platform=1;
  if(camera.fov!==71*w.zoom){camera.fov=71*w.zoom;camera.updateProjectionMatrix()}
  return pose;
 }
 render(env){
  const {w}=this.j,s=this.state,preview=this.preview;
  this.halls.update(env.time,s);
  if(s?.y>-3.52)this.street.update({time:env.time,night:env.night,rain:env.wet,ordinal:env.calendar?.ordinal,weather:env.weather,camera:w.camera,reduced:env.reduced,outside:s?.mode==='street'});
  if(!preview)return;
  preview.update(w,w.camera,{...env,limitStage:true});
  if(preview.linked!==w.scene){
   w.scene.add(preview.platformPeople.root);
   if(preview.platformSigns.root)w.scene.add(preview.platformSigns.root);
   preview.linked=w.scene;
  }
  if(preview.incoming)for(const c of preview.incoming.train.cars)if(c.group.parent!==w.scene)w.scene.add(c.group);
 }
 interact(){
  const s=this.state,l=s&&kenmoreLiftNearby(this.plan,s);
  if(!l||!requestKenmoreLift(this.plan,s,l.id))return false;
  toast('Elevator '+l.id+' · '+(s.cell.startsWith('lift:')?'selecting next level':'called'),1500);return true;
 }
 outside(){return this.state?.cell==='street';}
 sound(camera,night){
  const s=this.state;if(!s)return null;
  const aperture=this.outside()?1:(s.mode==='stairs'||s.mode==='escalator'||s.mode==='ramp')?T.MathUtils.smoothstep(s.y,-1.04,.89):0;
  return {id:'kenmore',point:kenmoreLocal(camera.position.x,camera.position.z),pan:this.j.w.pan,night,outside:aperture,
   stairs:s.mode==='stairs',surface:'stone',listeners:this.street.actors?.nearby??0,pedestrians:this.street.actors?.pedestrians??[],traffic:aperture>.05?this.street.cars.traffic():[],moving:Math.min(1,s.speed/1.6)};
 }
 hud(){
  const s=this.state;if(!s)return;
  show('transferTrigger',false);show('islandTrack',false);show('skipWait',false);show('lineEnd',false);show('endWalk',false);
  const l=kenmoreLiftNearby(this.plan,s),button=$('useDoor');
  setHTML('useDoor',icon(l?'door':'locate',17)+'<span>'+(l?'Elevator '+l.id:'Follow the station signs')+'</span>');
  button.dataset.do='siteAction';button.disabled=!l;button.classList.toggle('available',!!l);
  setText('walkingDetail',l?'E · '+(s.cell.startsWith('lift:')?'Select next level':'Call elevator'):'WASD / joystick · Walk to the other platform, exits or busway');
  setText('nextCaption',s.mode==='street'?'Kenmore Square · Commonwealth Avenue':s.paid?'Paid area · both Green Line directions':'Unpaid concourse');
  setText('nextName','Kenmore');setText('distance','');
  setText('roadway',s.mode==='street'?'Use the marked Kenmore Square crossings':'B, C and D use two directional islands');
  setText('serviceStatus',s.paid?'Shared fare lobby · follow the train signs':'Beacon Street · Commonwealth Avenue · Busway');
 }
 dispose(){
  const w=this.j.w;this.halls.dispose();this.street.dispose();
  if(this.preview){this.preview.dispose();this.stage.stagedRail.preview=null;this.stage.stagedRail.dispose();}
  if(w.kenmore===this)w.kenmore=null;
  this.state=null;w.siteState=null;
 }
}
