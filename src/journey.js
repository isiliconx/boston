import {ParkGreenStation} from './park-green-station.js';
import {KenmoreStation,isKenmore} from './kenmore-station.js';
import {PlatformPA} from './platform-pa.js';
import {KendallStation,isKendall} from './kendall-station.js';
import {CopleyStation,isCopley} from './copley-station.js';
import {stationStart} from './station-entry.js';
import {doorways} from './walking.js';
import {isBowdoinRelease,bowdoinDoorState,stepBowdoinDoors} from './bowdoin-doors.js';
import {TransferController} from './transfer-controller.js';
import {availableSeat,sitNear,rise,stepSeat} from './seating.js';
import {prepareIsland,routeAcross,farSide,returnDoors,returnCrossing} from './island-journey.js';
import {reversingBlocked} from './reverse-cab.js';
import {terminalClearPlan,advanceTerminalClear,terminalModelConflict} from './terminal-clear.js';
import {PlatformService,boardRun,LIVE_BOARDING_MAX_AGE} from './platform-service.js';
import {createMetricFrame,clamp} from './geometry.js';
import {scheduledFleet} from './transit.js';
import {vehicleTag} from './service.js';
import {$,tint,toast,icon,show,setText,setHTML,esc,localClock,badge as badgeHTML} from './common.js';

const hint={
 waiting:'Wait for the train to stop and open its doors.',
 closer:'Walk closer to an open door.',
 'no-door':'No usable door here. Try the next doorway.',
 blocked:'The aisle is blocked. Move around the obstruction.',
 missed:'The doors are closing. Wait for another train.'
};
const mins=t=>t==null?'—':t<=0?'Due':t<60?Math.ceil(t)+' sec':Math.ceil(t/60)+' min';
const clearEdges=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift']);
export class Journey{
 constructor(game,scenicTime=null){
  this.g=game;this.w=game.world;this.a=this.w.walker;
  this.service=new PlatformService({network:game.network,timetable:game.timetable,alignment:this.w.data.alignment});
  this.elapsed=0;this.scheduleNow=game.run.serviceTime??scenicTime??game.platformInputs().scheduleNow;
  this.buttons=new Set();this.joy={forward:0,right:0};
  this.platformPA=new PlatformPA();
  this.transfers=new TransferController(this);
  this.resetHUD();this.bind();this.releaseStep(0);this.refresh();
 }
 get live(){return this.wait?this.wait.mode==='live':this.g.run.live}
 get atStation(){return this.a.station}
 get outside(){return this.a.outside}
 get boardable(){return this.a.canCross}
 get current(){return this.w.parkGreen?.current??(this.island?.selected?this.island.info:this.info)}
 get allowSkip(){return this.outside&&!this.w.siteState&&!this.transfers.active&&!this.live&&this.current?.eta>Math.max(41,(this.current?.shuntLead||0)+4)&&!this.a.cross&&!this.a.target&&!this.g.paused}
 get running(){return this.a.active}
 get original(){
  const r=this.g.run;
  return !this.gone&&!r.terminal&&r.stop===this.atStation&&r.commandOpen&&r.docked&&
    (!this.live||r.live&&r.confirmedLiveBerth);
 }
 resetHUD(){
  $('ride').classList.remove('onPlatform','onFoot');
  for(const name of ['control','views','pause','rate'])show(name);
  for(const name of ['movePad','onFoot','nextTrain'])show(name,false);
 }
 dispose(){this.w.site?.dispose();this.transfers.dispose();this.abort.abort();this.clear();this.resetHUD();this.wait=null}
 clear(){
  this.buttons.clear();this.joy={right:0,forward:0};this.pointer=null;
  $('moveKnob').style.transform='';
 }
 bind(){
  const {signal}=this.abort=new AbortController();
  const pad=$('movePad');
  const drag=e=>{
   if(this.pointer!==e.pointerId)return;
   e.preventDefault();
   const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5;
   const r=b.width*.325,q=Math.max(r,Math.hypot(x,y));
   this.joy={right:x/q,forward:-y/q};
   $('moveKnob').style.transform='translate('+(x/q*r)+'px,'+(y/q*r)+'px)';
  };
  pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);this.pointer=e.pointerId;drag(e)},{signal});
  pad.addEventListener('pointermove',drag,{signal});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{
    if(this.pointer===e.pointerId)this.clear();
  },{signal});
  window.addEventListener('keyup',e=>this.buttons.delete(e.key.toLowerCase()),{signal});
  window.addEventListener('blur',()=>this.clear(),{signal});
  document.addEventListener('visibilitychange',()=>this.clear(),{signal});
  $('modal').addEventListener('focusin',()=>this.clear(),{signal});
 }
 stand(){
  const {g,w,a}=this;
  if(a.active||!g.run.automatic)return;
  if(w.view!=='passenger')w.setView('passenger');
  a.stand(w.train,w.carIndex,w.side,w.train.passenger.z+w.walk);
  g.guideDismissed=false;g.lastChange=g.run.clock;this.refresh();
  g.renderStatic();g.updateHUD();
 }
 sit(){
  const {g,w,a}=this;
  if(!a.sit())return false;
  this.clear();w.carIndex=a.car;
  w.walk=w.walkGoal=clamp(a.z,-w.train.cars[a.car].length*.5+2.60,w.train.cars[a.car].length*.5-2.60)-w.train.passenger.z;
  w.pan=w.side=w.tilt=w.windowDrop=g.windowSide=0;w.zoom=1;
  g.dirty=true;g.renderStatic();g.updateHUD();return true;
 }
 releaseStep(dt){
  const {w,g,a}=this,r=g.run,own=w.train;
  if(bowdoinDoorState(own,r.stop))stepBowdoinDoors(own,{
   stop:r.stop,side:r.side,d:r.d,door:r.door,
   nav:isBowdoinRelease(r.stop)?w.stationNav(r.stop):null,
   confirmed:r.docked&&r.commandOpen&&!r.ended&&(!r.live||r.confirmedLiveBerth),
   remainingDwell:r.automatic&&!r.live?r.dwell:null
  },dt,doorways);
  const arriving=w.incoming,i=arriving?.info;
  if(i&&bowdoinDoorState(arriving.train,i.stop))stepBowdoinDoors(arriving.train,{
   stop:i.stop,side:i.side,d:i.d,door:i.door,nav:a.nav,
   confirmed:i.visible&&i.phase==='boarding'&&i.speed<.08&&Math.abs(i.d-this.atStation.d)<1,
   remainingDwell:i.remainingDwell
  },dt,doorways);
 }
 refresh(){
  const {a,w,g}=this,r=g.run;
  if(!a.active)return;
  a.ownCar=w.train.cars[a.car];
  if(this.transfers.active||w.siteState){a.sync(null);return}
  if(w.parkGreen?.sync())return;
  if(this.outside&&this.island){
   const island=this.island;
   if(!a.cross&&!a.target?.alight){
    const far=farSide(island,a);
    if(far!==island.selected){
     island.selected=far;g.caption=null;
     // Selection changes the side we can board, never the opposite train's existence.
    }
   }
   if(island.selected){
    const arrival=w.returning,i=arrival?.info;
    a.sync(i?.visible&&i.speed<.08&&Math.abs(i.d-island.stop.d)<1?
     {...i,train:arrival.train,d:island.stop.d,stop:island.stop,nav:a.nav,source:'incoming',island:true,
       preparedDoors:returnDoors(island,arrival.train),crossPath:(...args)=>returnCrossing(island,...args),
       valid:i.canBoard&&!g.paused,opening:i.phase==='boarding'&&i.door<.89}:null);
    return;
   }
  }
  if(this.outside&&!this.original){
   const i=w.incoming?.info;
   a.sync(i?.visible&&i.speed<.08&&Math.abs(i.d-this.atStation.d)<1?
    {...i,train:w.incoming.train,stop:this.atStation,nav:a.nav,source:'incoming',
      release:bowdoinDoorState(w.incoming.train,i.stop),
      valid:i.canBoard&&!g.paused,opening:i.phase==='boarding'&&i.door<.89}:null);
   return;
  }
  const opening=r.commandOpen&&r.docked&&(!r.live||r.confirmedLiveBerth);
  a.sync({train:w.train,d:r.docked?r.d:r.stop.d,stop:r.stop,side:r.docked&&r.commandOpen?r.side:r.stop.side,
   nav:w.stationNav(r.stop),source:'own',speed:r.speed,door:r.door,valid:opening&&!g.paused,opening:opening&&r.door<.89,
   release:bowdoinDoorState(w.train,r.stop),remainingDwell:r.automatic&&!r.live?r.dwell:null});
 }
 interact(){
  if(this.g.paused){toast('Resume to move.');return}
  if(this.w.siteState){this.w.site?.interact();return}
  if(!this.a.active)this.stand();
  if(this.a.target?.platformWalk&&this.a.canCross)this.a.cancel();
  if(this.a.rest){this.chooseSeat(true);return}
  this.releaseStep(0);this.refresh();const result=this.a.interact();
  if(hint[result])toast(hint[result],2350);
  if(result==='position')toast('Walking to the next exit. Step off once the doors open.',2700);
  if(result==='release')toast('Use the green door button. The train keeps its usual departure time.',2350);
  this.g.dirty=true;this.g.guideDismissed=true;
 }
 chooseSeat(exit=false){
  const {w,a,g}=this;
  if(!a.active||a.cross||a.target||a.outside)return;
  if(g.paused){toast('Resume to move.');return}
  if(a.rest){
   if(!rise(w,exit)){toast('Someone is in the way. Wait for the aisle to clear.');return}
  }else if(!sitNear(w)){
   toast('Move closer to an empty seat.');return;
  }
  this.clear();g.guideDismissed=true;g.renderStatic();g.updateHUD();g.dirty=true;
 }
 crossIsland(){
  const {island,a,g}=this;
  if(!island||!a.outside||a.cross||g.paused)return;
  if(a.target){const approach=a.target.platformWalk;a.cancel();if(!approach)return}
  const other=!island.selected,path=routeAcross(island,a,other);
  if(!path){toast('Walk toward the middle of the island for a clear path.');return}
  a.target={islandWalk:true,path,alight:false,door:{side:-1,across:other}};
  g.guideDismissed=true;g.dirty=true;
 }
 action(name,button){
  if(name==='kendallAction'||name==='siteAction'){this.w.site?.interact();this.g.dirty=true;return true}
  if(this.w.kenmore&&['transfers','transferSelect','transferCancel','transferAuto'].includes(name))return true;
  if(this.transfers.action(name,button)){this.g.dirty=true;return true}
  const {g,a}=this;
  if(name==='walk'){
   if(a.active)this.sit();else this.stand();
  }else if(name==='seat')this.chooseSeat();
  else if(name==='through')this.interact();
  else if(name==='skipWait')this.skip();
  else if(name==='crossIsland')this.crossIsland();
  else if(name==='lookTrain'){
   if(a.outside){this.w.pan=(this.island?.selected?-1:1)*a.side*Math.PI/2;this.w.tilt=0;this.w.zoom=1}
  }else return false;
  g.dirty=true;return true;
 }
 key(e){
  const k=e.key.toLowerCase(),{g,w,a}=this;
  if(w.siteState&&k==='e'){e.preventDefault();if(!e.repeat)this.interact();return true}
  if(w.siteState&&['t','r','v','g','i'].includes(k)){e.preventDefault();return true}
  if((w.kenmore||w.parkGreen)&&['t','v'].includes(k)){e.preventDefault();return true;}
  if(!w.kenmore&&!w.parkGreen&&this.transfers.key(e))return true;
  if(!a.active){
   if(!g.run.automatic||w.view!=='passenger'||!['w','arrowup','g','e'].includes(k))return false;
   if(k==='e'&&!(g.run.docked&&g.run.commandOpen))return false;
   this.stand();
   if(k==='g'){e.preventDefault();return true}
  }
  if(k==='y'&&!a.outside){e.preventDefault();if(!e.repeat)this.chooseSeat();return true}
  if(clearEdges.has(k)){
   e.preventDefault();this.buttons.add(k);g.guideDismissed=true;return true;
  }
  if(k==='i'&&this.island&&a.outside){e.preventDefault();if(!e.repeat)this.crossIsland();return true}
  if(['e','g','v','r'].includes(k)){
   e.preventDefault();if(e.repeat)return true;
   if(k==='e')this.interact();
   else if(k==='r'&&a.outside)this.action('lookTrain');
   else if(!a.outside&&k==='g')this.sit();
   else if(!a.outside&&k==='v'&&this.sit())g.window();
   return true;
  }
  if(['x',' ','q'].includes(k)){e.preventDefault();return true}
  return false;
 }
 prepareIsland(input){
  const {w,a,g}=this;
  this.island=prepareIsland({network:g.network,service:this.service,run:g.run,stop:this.atStation,sourceNav:a.nav,
    sourceSide:a.side,mode:this.live?'live':'schedule',now:input.now,scheduleNow:this.scheduleNow,terrain:w.data.terrain,alignment:w.data.alignment});
 }
 enter(event){
  const {w,a,g}=this,r=g.run;
  this.clear();a.accept(event);
  const live=r.live,input=g.platformInputs();
  this.wait=this.service.wait({run:r,stop:this.atStation,mode:live?'live':'schedule',
    departedId:r.vehicle.id,now:input.now,scheduleNow:this.scheduleNow});
  this.transfers.reset();
  if(w.run.frame.parkGreenTrack&&a.station.parentId==='place-pktrm'){
   w.parkGreen=new ParkGreenStation(this);this.island=null;
  }else this.prepareIsland(input);
  if(isKendall(a.station)){
    if(!w.kendall){
      w.kendall=new KendallStation(this);w.city.useKendall?.(w.kendall.plan);
    }
  }else if(isCopley(a.station,w.run.frame)&&!w.copley){
    w.copley=new CopleyStation(this);w.city.useCopley?.(true);
  }else if(isKenmore(a.station,w.run.frame)&&!w.kenmore){
    w.kenmore=new KenmoreStation(this);w.city.useKenmore?.(true);
  }
  this.terminalClear=null;
  this.gone=false;this.mutedOld=false;this.exitedAt=this.elapsed;
  g.caption=null;g.pending.length=0;
  g.guideDismissed=false;g.lastChange=r.clock;this.serviceStep(0,input);this.refresh();
  // End facing the path ahead on the platform, not down at the track.
  this.turnAt=null;g.renderStatic();
  // Entering from the map, finish with the train and platform in the same
  // frame, not facing a blank wall. Dragging always takes immediate priority.
  // A scenic exit is the same guided walk as the platform menu. Never
  // force an alighting or retrigger the walk after returning to the train.
  const startingHere=this.startedAt===this.atStation.id;
  const guided=this.guidedExit;this.guidedExit=null;
  if(startingHere&&guided?.startsWith('landmark:')&&!$('modal').open){
   this.transfers.startLandmark(guided.slice(9));
  }else if(startingHere&&guided==='ramps'&&!$('modal').open){
   this.transfers.startHarvardRamps();
  }else if(startingHere&&guided==='escalator'&&!$('modal').open){
   this.transfers.startEscalator();
  }else if(startingHere&&!g.settings.reduced){
   this.turnAt={origin:w.pan,last:w.pan,tilt:w.tilt,elapsed:0,angle:a.side*.82};
  }
  this.startedAt=null;
 }
 board(event){
  const {w,a,g}=this;
  if(event.state.parkSlot&&w.parkGreen){
   if(!w.parkGreen.board(event)){this.clear();toast(hint.missed);this.refresh();}
   return;
  }
  const incoming=event.state.source==='incoming';
  if(incoming){
   const now=g.platformInputs().now;
   const reverse=event.state.island&&this.island;
   const t=(reverse?reverse.wait:this.wait).board({now,scheduleNow:this.scheduleNow});
   if(!t){this.clear();toast(hint.missed);this.refresh();return}
   const data=w.data,frame=reverse&&reverse.path.id===t.path.id?reverse.frame:
    g.run.path.id===t.path.id?g.run.frame:createMetricFrame(t.path,data.terrain,data.alignment,{fitCopley:w.run.frame.copleyPhysical===true,fitKenmore:w.run.frame.kenmoreFitted===true,fitParkGreen:!!w.run.frame.parkGreenTrack});
   if(reverse){
    const from=g.run.frame.yaw(event.door.d),to=frame.yaw(frame.path.stops[t.index].d+event.door.native.d-reverse.stop.d);
    const angle=w.pan+from-to;w.pan=Math.atan2(Math.sin(angle),Math.cos(angle));
    w.boardReturning();
   }
   const run=boardRun(t,frame,e=>g.event(e));
   const prior=g.run;
   g.run=run;g.frame=frame;g.vehicle={...t.vehicle};g.isLiveFollow=run.live;
   g.summaryShown=false;g.startDistance=run.d;
   // Keep elapsed scene time continuous across vehicles. Each service run
   // retains its own reporting age and simulation clock.
   w.follow(run);g.bindCab();tint(run.path.route);g.oldLever=undefined;
   g.caption=null;g.pending.length=0;
   g.event({kind:'boarding',station:run.stop.name,headsign:run.path.headsign,route:run.path.route,side:run.side});
   if(prior.path.id!==run.path.id)g.via='';
  }else if(!this.original){
   // The rider has already passed the leaf inboard as it started to move.
   // Never grant this grace to a replacement train, stale berth or moving car.
   const r=g.run;
   if(!event.clearedDoor||this.gone||event.state.train!==w.train||r.speed>.055||
      Math.abs(r.d-this.atStation.d)>r.tolerance||r.terminal||w.departedDisposed||
      this.live&&r.liveReportAge>=LIVE_BOARDING_MAX_AGE){toast(hint.missed);return}
  }
  this.clear();a.accept(event);w.carIndex=a.car;w.site?.dispose();w.city.useKendall?.(null);w.city.useCopley?.(false);w.city.useKenmore?.(false);this.transfers.reset();
  w.setReturning(null);this.island=null;this.wait=null;this.info=null;this.terminalClear=null;this.gone=false;this.mutedOld=false;
  g.guideDismissed=true;g.lastChange=g.run.clock;g.windowSide=w.windowDrop=0;w.zoom=1;
  this.refresh();g.renderStatic();
 }
 serviceStep(dt,input,seek=0){
  const {w,g,wait}=this,r=g.run;
  if(!wait)return;
  w.site?.inputs(dt,input);
  let terminal=this.terminalClear;
  if(terminal?.run!==r)terminal=null;
  if(!terminal&&!this.gone&&!this.live&&this.outside&&!this.a.cross&&!w.departedDisposed){
   terminal=terminalClearPlan(r,this.atStation,w.train.total);
   if(terminal)r.terminalClearVisual=true;
  }
  this.terminalClear=terminal;
  if(terminal&&!this.a.cross)advanceTerminalClear(terminal,dt,this.transfers.active?null:w.camera,{seek,scheduleNow:this.scheduleNow});
  const left=Math.abs(r.d-this.atStation.d),clear=terminal?r.d>=terminal.clearAt:left>w.train.total+10;
  const stale=this.live&&r.liveReportAge>=LIVE_BOARDING_MAX_AGE;
  const lastKnown=stale&&!this.gone&&!clear&&wait.holdOriginal(input.fleet,input.now);
  if(clear||!terminal&&r.ended&&this.elapsed-this.exitedAt>24||stale&&!lastKnown)this.gone=true;
  const occupied=!this.gone&&(!clear||r.door>0);
  const old=this.current;
  const observed=wait.update({...input,occupied,dt,scheduleNow:this.scheduleNow,reversalBlocked:reversingBlocked(wait,w)});
  const home=this.info=lastKnown?{...observed,phase:'untracked',vehicle:null,next:null,eta:null,
    etaSource:null,visible:false,canBoard:false,lastReport:{...r.vehicle,updated:r.observation.updated}}:observed;
  if(!w.departedDisposed&&(terminal?terminal.retired:this.gone&&
    (left>w.train.total*.5+255||r.ended||this.live&&r.liveReportAge>=LIVE_BOARDING_MAX_AGE)))
   w.discardDeparted();
  w.setIncoming(home);
  if(this.island){
   const back=this.island;
   back.info=back.wait.update({...input,occupied:false,dt,scheduleNow:this.scheduleNow});
   w.setReturning(back.info,back.frame);
  }
  const output=this.current;
  if(!this.transfers.active&&!w.siteState){
   const announcement=this.platformPA.next(output);
   if(announcement)g.event(announcement);
  }
  if(old?.phase!==output.phase||old?.vehicle?.id!==output.vehicle?.id)g.renderStatic();
 }
 motion(dt){
  const {g,w,a}=this;
  if(this.startOnFoot&&dt){
   const action=stationStart(g.run,w.view,a.active);
   if(action!=='wait')this.startOnFoot=false;
   if(action==='alight'){
    this.interact();
    this.startedAt=g.run.stop.id;
   }
  }
  if(!a.active||!dt)return;
  this.refresh();
  const pressed=(k,n)=>Number(this.buttons.has(k)||this.buttons.has(n));
  const input=$('modal').open?{right:0,forward:0}:{forward:this.joy.forward+pressed('w','arrowup')-pressed('s','arrowdown'),
   right:this.joy.right+pressed('d','arrowright')-pressed('a','arrowleft')};
  if(this.turnAt){
   const look=this.turnAt;
   if(!a.outside||a.cross||a.target||this.transfers.active||g.settings.reduced||$('modal').open||
      input.right||input.forward||Math.abs(look.last-w.pan)>.001||Math.abs(w.tilt-look.tilt)>.001)this.turnAt=null;
   else{
    look.elapsed+=dt;
    const f=clamp((look.elapsed-.29)/1.89,0,1),ease=f*f*f*(10-15*f+6*f*f);
    const delta=look.angle-look.origin;
    w.pan=look.last=look.origin+Math.atan2(Math.sin(delta),Math.cos(delta))*ease;
    if(f===1)this.turnAt=null;
   }
  }
  if(w.site?.motion(dt,input,this.buttons.has('shift')))return;
  if(this.transfers.active){this.transfers.motion(dt,input);return}
  if(a.rest){
   if(a.rest.phase==='seated'&&Math.hypot(input.forward,input.right)>.2&&!rise(w)){this.clear();toast('Wait for the aisle to clear.')}
   const result=stepSeat(w,dt);
   if(result){
    if(result==='exit')this.interact();
    if(result==='blocked')toast('Wait for the aisle to clear.');
    g.renderStatic();g.dirty=true;
   }
   return;
  }
  const before=a.outside?{x:a.x,d:a.d}:null;
  if(before&&(w.copley?.tryEnter(input,dt,this.buttons.has('shift'))||w.kenmore?.tryEnter(input,dt,this.buttons.has('shift'))||w.parkGreen?.tryEnter(input,dt,this.buttons.has('shift'))))return;
  const {pan,outcome}=a.go(dt,{...input,pan:w.pan,brisk:this.buttons.has('shift')});w.pan=pan;
  if(!outcome&&before&&w.kendall?.tryEnter(input))return;
  if(!w.kenmore&&!w.parkGreen&&!outcome&&before&&this.transfers.walkIn(before,input))return;
  if(before&&!w.kenmore&&!w.parkGreen)this.transfers.seeOpening(dt);
  if(!outcome)return;
  if(outcome.kind==='alight')this.enter(outcome);
  if(outcome.kind==='board')this.board(outcome);
  if(outcome.kind==='missed')toast(outcome.outside?hint.missed:'The train has closed its doors. You’re still aboard.',2450);
  if(outcome.kind==='blocked')toast(hint.blocked,2350);
 }
 advance(dt){
  if(!(dt>0))return;
  const input=this.g.platformInputs();
  const n=Math.ceil(dt/.105),q=dt/n;
  const ready=this.transfers.ready;
  if(ready&&(!this.outside&&!this.g.run.docked||this.g.run.path.id!==ready.from.path.id))this.transfers.dropReady();
  for(let j=0;j<n;j++){
   const r=this.g.run;
   this.elapsed+=q;this.scheduleNow+=q;
   if(!this.outside||!this.gone||Math.abs(r.d-this.atStation.d)<340&&!r.ended)r.advance(q);
   if(this.wait)this.serviceStep(q,input);
   this.releaseStep(q);this.motion(q);
  }
 }
 returnToService(elapsed){
  if(!this.live)return;
  this.a.cancel();this.clear();
  const dt=Math.max(0,elapsed),r=this.g.run;
  this.elapsed+=dt;this.scheduleNow+=dt;
  // Resume from recent train reports, not the passenger's paused wall time.
  // Never sweep a rider through a gate after an unseen departure.
  if(!r.ended&&!this.gone)r.advance(Math.min(dt,LIVE_BOARDING_MAX_AGE));
  if(this.outside){
   this.serviceStep(Math.min(dt,.35),this.g.platformInputs());
  }
  this.releaseStep(0);this.refresh();this.g.dirty=true;
 }
 skip(){
  if(!this.allowSkip)return;
  // Keep a whole storage-track move in view instead of revealing a train
  // already partway down the lead after the timetable jump.
  const target=Math.max(24,(this.current?.shuntLead||0)+1);
  const jump=Math.max(0,Math.floor(this.current.eta-target));
  if(!jump)return;
  const g=this.g;
  // Only the timetable can be fast-forwarded. Never fabricate an approaching
  // train or freeze its dwell to wait for the player.
  this.advance(Math.min(jump,50));
  if(jump>50){
   const rest=jump-50,terminal=this.terminalClear?.run===g.run;
   this.elapsed+=rest;this.scheduleNow+=rest;
   if(!terminal){this.gone=true;this.w.discardDeparted()}
   this.serviceStep(.1,g.platformInputs(),terminal?rest:0);
  }
  this.clear();g.rate=1;g.renderStatic();g.dirty=true;
  toast('Timetable advanced to '+localClock(this.scheduleNow)+'.',2200);
 }
 environment(){
  const {g}=this;
  const source=this.live?'live':'schedule';
  let fleet;
  if(this.live)fleet=this.outside?g.platformInputs().fleet:g.getFleet();
  else{
   // The dispatch map keeps a wall clock. Scenic rides, driving and platform
   // walks share their own clock, including while paused and fast-forwarded.
   const tick=Math.floor(this.scheduleNow);
   if(this.lastTick!==tick){
    this.lastTick=tick;this.scheduled=scheduledFleet(g.network,g.timetable,this.scheduleNow).vehicles;
   }
   fleet=this.scheduled;
  }
  const terminal=this.terminalClear?.run===g.run?this.terminalClear:null;
  if(terminal&&!terminal.retired){
   const conflict=v=>terminalModelConflict(terminal,v,this.service.paths.get(v?.pathId),this.scheduleNow);
   fleet=fleet.filter(v=>!conflict(v));
   const opposing=this.w.opposing;
   for(const [id,item] of opposing?.active??[])if(conflict(item.v))opposing.remove(id);
  }
  return {time:this.elapsed,platformInfo:this.info,returningSelected:!!this.island?.selected,oppositeId:this.island?.info?.vehicle?.id,source,fleet,scheduleNow:this.live?null:this.scheduleNow,
    departedHidden:this.outside&&(terminal?terminal.retired:this.gone&&(g.run.ended||
      this.live&&g.run.liveReportAge>=LIVE_BOARDING_MAX_AGE||Math.abs(g.run.d-this.atStation.d)>325))};
 }
 staticHUD(){
  const {g,a}=this;
  const outside=a.outside,walk=a.active,on=g.world.view==='passenger'&&g.run.automatic;
  $('ride').classList.toggle('onFoot',walk);$('ride').classList.toggle('onPlatform',outside);
  show('views',!outside);show('control',!outside&&!walk);
  show('nextTrain',outside);show('pause',!(outside&&this.live));show('rate',!(outside&&this.live));
  show('onFoot',walk);show('movePad',walk&&!a.rest);show('walk',on&&!walk);show('sightsee',on&&!walk);
  show('quickOff',on&&!walk&&g.run.commandOpen);
  setHTML('quickOff',icon('door',17)+'<span>'+(isBowdoinRelease(g.run.stop)?'Use door button':'Step off')+'</span>');
  show('endWalk',walk&&!outside);this.transfers.button();
  if(this.transfers.active)this.transfers.hud();
  if(outside){
   const r=g.run;
   if(g.world.kenmore||g.world.parkGreen)show('transferTrigger',false);
   $('routeBox').title='View platform route';
   setHTML('routeBox',badgeHTML(this.transfers.from().route)+'<span><b>'+esc(this.atStation.name)+'</b><small>'+
     (this.live?'Live platform':'Timetable platform')+'</small></span>'+icon('down',15));
  }
 }
 updateHUD(){
  const {a,g}=this,r=g.run;
  show('quickOff',!a.active&&g.world.view==='passenger'&&r.automatic&&r.commandOpen);
  if(!a.active)return;
  const outside=a.outside,closest=a.closest,info=this.current;
  if(this.w.siteState){this.w.site?.hud();return}
  if(this.transfers.active){this.transfers.hud();return}
  if(outside){if(this.w.kenmore||this.w.parkGreen)show('transferTrigger',false);else{this.transfers.button();this.transfers.refreshBoard()}}
  show('seatRide',!!a.rest||!!availableSeat(this.w));
  setText('seatRide',a.rest?'Stand':'Sit');
  $('seatRide').title=a.rest?'Stand up (Y)':'Take an empty seat (Y)';
  $('seatRide').disabled=!!a.rest&&a.rest.phase!=='seated';
  const go=a.cross||a.target,local=a.frameState?.release;
  const open=a.canCross||!local&&a.frameState?.opening;
  const button=local?.enabled&&a.canRelease,access=open||button;
  const label=a.cross?(outside?'Boarding…':'Stepping off…'):a.target?'Stop walking':
    button&&!open?(closest?.distance>1.15?'Walk to door button':'Open door'):
    outside?(open?'Board train':'Face track'):open?'Step off':'Walk to exit';
  setHTML('useDoor',icon(outside&&!access?'locate':'door',17)+'<span>'+label+'</span>');
  const btn=$('useDoor');btn.dataset.do=outside&&!access&&!go?'lookTrain':'through';
  btn.title=button&&!open?'Use the illuminated passenger button (E)':'Use the nearest open door (E)';
  btn.disabled=!!a.cross;btn.classList.toggle('available',!!access&&!go);
  const car=(outside?a.frameState?.train:this.w.train)?.cars[closest?.door.car??a.car];
  const toward=closest?Math.round(closest.distance*3.28084)+' ft':'';
  const detail=local?.enabled?(closest?(car?.serial?'Car '+car.serial+' · ':'')+(open?'Door open':'Green door button')+(toward?' · '+toward:''):
    outside?'Walk toward the short boarding platform':'This car is beyond the boarding platform'):
    outside?(open?'Car '+(car?.serial||'')+' · '+toward:'WASD or joystick'):
    'Car '+(this.w.train.cars[a.car]?.serial||'')+(closest?' · Exit '+(closest.door.side<0?'left':'right')+' '+toward:'');
  const stair=outside&&!this.w.kenmore&&!a.target&&!a.cross&&!this.transfers.active&&this.transfers.near;
  const way=stair&&(stair.label.line==='exit'?stair.label.sub:stair.label.title+' · '+stair.label.sub);
  setText('walkingDetail',way|| (a.rest?'Car '+this.w.train.cars[a.car].serial+' · '+(a.rest.phase==='sit'?'Sitting down':a.rest.phase==='seated'?'Seated':'Standing up'):detail));
  if(!outside)return;
  const far=this.island?.selected;
  const same=!far&&this.original,newTrain=info?.vehicle;
  show('islandTrack',!!this.island);
  if(this.island){
   const b=$('islandTrack'),dest=far?r.path.headsign:this.island.path.headsign;
   setText('islandTrack',a.target?.islandWalk&&!a.target?.platformWalk?'Stop crossing':'Cross for '+dest);
   b.disabled=!!a.cross||!!a.target&&!a.target.islandWalk;
  }
  const last=!same&&info?.phase==='untracked'&&info.lastReport;
  const route=same?r.path.headsign:last?.headsign||info?.next?.headsign||(far?this.island.path.headsign:this.island?r.path.headsign:null);
  const who=same?vehicleTag(r.vehicle):last?vehicleTag(last):info?.next?.label;
  const next=last?'Signal lost':info?.canWait===false?'End of the line':same?'Still at platform':info?.phase==='boarding'?'Now boarding':
   info?.phase==='departing'?'Departing':info?.phase==='approach'?'Approaching':'Next train';
  const eta=last?Math.max(0,Math.floor(Date.now()/1000-last.updated))+' s ago':same?(this.live?'At stop':mins(r.dwell)):info?.phase==='boarding'?
    (info.remainingDwell==null?'At stop':mins(info.remainingDwell)):mins(info?.eta);
  setText('nextCaption',next);setText('nextName',route||this.atStation.name);
  setText('distance',eta);setText('roadway',who||(this.live?'No fresh report':'No departure listed'));
  setText('simTime',localClock(this.live?Date.now()/1000:this.scheduleNow));
  $('stopLine').firstElementChild.style.width=(!same&&!newTrain?0:same||info?.phase==='boarding'?100:
    info?.eta==null?0:Math.max(6,100-100*info.eta/240))+'%';
  setText('serviceStatus',last?'Last known position · boarding closed':info?.canWait===false?'Choose a return trip on the map':
    this.live&&(same||info?.etaSource==='reported at station')?'MBTA stop · modeled doors':
    same?'Doors close on the train’s clock':this.live?
      (info?.phase==='untracked'?'Lost signal · waiting for a report':info?.phase==='departing'?'MBTA departure · modeled doors':
       newTrain?'MBTA position · estimated time':'Waiting for a reported train'):
      'Published timetable · simulated');
  this.transfers.preference();
  show('skipWait',this.allowSkip&&!same);show('lineEnd',info?.canWait===false);
 }
}
