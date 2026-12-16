import {installPhysicalRoom,wantsPhysicalRoom} from './physical-station-rooms.js';
import {mappedBroadway,broadwayPath,newtonExitPath} from './public-footpath.js';
import {createPublicFootpathHall} from './public-footpath-hall.js';
import {sectionAt} from './geometry.js';
import {getTerrain} from './city-terrain.js';
import {laneFor} from './landing-plan.js';
import {landingOf} from './landmark-paths.js';
import {startStreet,toggleStreet,reverseStreet,streetGuide,streetMotion} from './landmark-motion.js';
import {rampTour,rampGuide} from './harvard-walk.js';
import {alternateRamp,approachOpening,arrivalOpening,enteringOpening,openingChoice,portalFor} from './access-walk.js';
import {openingAxis,openingPoint,openingCoordinates,doorwayLimit} from './station-openings.js';
import {canPrepare,passageBatches} from './program-prep.js';
import {connectingLabel} from './connection-board.js';
import {transferOptions} from './interchanges.js';
import {TransferUI} from './transfer-ui.js';
import {lengthOfWalk,passageMotion,planArrival,waitingMark,alongPlatform} from './transfer-walk.js';
import {createInterchangeHall} from './interchange-hall.js';
import {availableVisits} from './visit-approach.js';
import {createStationVisit} from './station-farehall.js';
import {exploreMotion} from './visit-profile.js';
import {hasPorterFlight} from './porter-flight.js';
import {carCenter,pathToDoor} from './walking.js';
import {routeAcross,farSide} from './island-journey.js';
import {scheduledPlatformCalls} from './transit.js';
import {routeName} from './service.js';
import {$,localClock,toast,show,tint,setText} from './common.js';

const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.d-b.d);
const pauseKeys=['e','i','g','r','t','v','q','y','x',' '];
const eta=s=>!Number.isFinite(s)?'':s<=0?'due':s<60?Math.ceil(s)+' sec':Math.ceil(s/60)+' min';

// Transfer choices are destinations at a real berth, not promises of instant
// boarding. The current train rolls away normally, the next platform has its
// own simultaneous service clock, and the passenger can turn around midway.
export class TransferController{
 constructor(journey){
  this.j=journey;this.ui=new TransferUI();this.walk=null;
  this.physicalRooms=journey.w.physicalRooms=new Map();
  journey.w.onOpening=q=>this.startAtSign(q);
 }
 get active(){return Boolean(this.walk)}
 from(){
  const {g,a,island}=this.j;
  const far=island?.selected;
  const path=far?island.path:(this.deckPath??g.run.path);
  return {path,route:path.route,stop:far?island.stop:a.station};
 }
 options(){
  const {g,island,a}=this.j;
  if(!a.outside||a.station?.parentId==='place-knncl'||this.j.w.copley)return [];
  const {path,stop}=this.from(),key=[path.id,stop.id,a.side,!!island].join('/');
  if(this.cache?.key!==key)this.cache={key,list:this.optionsAt(a,path,stop,!!island)};
  return this.cache.list;
 }
 optionsAt(a,path,stop,islandReady){
   const {g}=this.j;
   const list=transferOptions(g.network,path,stop,{islandReady,sourceSide:a.side});
   for(const option of availableVisits(path,stop,a)){
    const to=new Set(g.network.paths.filter(p=>p.direction===path.direction&&p.stops.slice(0,-1).some(s=>s.id===stop.id)).map(p=>p.headsign));
    const returnSign=!to.size?'RETURN TO PLATFORM':path.route==='Red'&&to.has('Braintree')&&to.has('Ashmont')?
     'ASHMONT & BRAINTREE':to.size>3?'RETURN TO PLATFORM':Array.from(to).join(' / ').toUpperCase();
    list.push({...option,destination:option.title,fromStation:stop.name,pathways:option.steps,returnSign});
   }
   return list;
 }
 ensurePhysicalRooms(nav,side,from,list){
  const {w}=this.j;
  const scope=from.path.id+'/'+from.stop.id+'/'+side+'/'+w.quality;
  if(this.roomScope===scope)return;
  this.dropPhysicalRooms();
  this.roomScope=scope;
  for(const q of nav.portals){
   if(q.side!==side||!wantsPhysicalRoom(w.run.frame,q))continue;
   const option=openingChoice(q,list);
   if(!option)continue;
   const entry=this.createWalk(option,q,false,{from,list,physicalRoom:true});
   if(!entry?.hall)continue;
   const room=installPhysicalRoom(w.scene,w.run.frame,entry);
   entry.physicalRoom=room;this.physicalRooms.set(q.key,room);
  }
 }
 dropPhysicalRooms(){
  for(const room of this.physicalRooms.values())room.dispose();
  this.physicalRooms.clear();this.roomScope=null;
 }
 // Warm only the likely first entrance. The prepared walk owns geometry,
 // not authority to change platforms or keep a live train waiting. Its
 // service clock is created again at first use.
 prepareEntrance(guided=null){
  const {g,w}=this.j,{run}=g,stop=run.stop,path=run.path;
  if(run.frame.copleyPhysical&&stop?.parentId==='place-coecl'||run.frame.kenmoreFitted&&stop?.parentId==='place-kencl')return;
  if(!stop||!run.docked||w.view!=='passenger'||!w.train||this.walk||this.peek||this.ready)return;
  const nav=w.stationNav(stop);
  if(!nav?.portals.length)return;
  const side=run.side||nav.preferredSide;
  const d=carCenter(w.train,run.d,w.carIndex);
  const person={station:stop,nav,side,d,outside:true};
  const list=this.optionsAt(person,path,stop,true);
  this.ensurePhysicalRooms(nav,side,{path,route:path.route,stop},list);
  const matching=nav.portals.filter(q=>q.side===side)
   .sort((a,b)=>Math.abs(a.d-d)-Math.abs(b.d-d));
  const q=guided?.startsWith('landmark:')?matching.find(q=>landingOf(openingChoice(q,list))?.id===guided.slice(9)):
   guided==='ramps'?matching.find(q=>q.special==='ramp'):
   guided==='escalator'?matching.find(q=>hasPorterFlight(openingChoice(q,list)??{})):
   matching.find(q=>Math.abs(q.d-d)<12.9);
  if(!q)return;
  const option=openingChoice(q,list);
  if(!option)return;
  const state=this.createWalk(option,q,false,{from:{path,route:path.route,stop},list});
  if(!state?.hall)return;
  this.ready=state;
  return state;
 }
 dropReady(){
  if(this.ready){
   const state=this.ready;this.ready=null;
   this.j.w.releaseThreshold?.(state);
   if(!state.physicalRoom)state.hall?.dispose();
   state.stagedRail?.dispose();
  }
 }
 button(){
  const {a,w}=this.j;
  this.ui.button({station:a.station,options:w.kenmore?[]:this.options(),enabled:!w.kenmore&&a.outside&&!a.cross&&!this.active});
 }
 choose(){
  const {g,a,live}=this.j;
  if(this.j.w.kenmore||!a.outside||a.cross||this.active)return;
  const options=this.options();
  if(!options.length){toast('No modeled connection at this stop.');return}
  if(a.target)a.cancel();
  this.j.clear();g.guideDismissed=true;
  const route=this.from().route;
  const outer=route==='Red'&&a.station.parentId==='place-pktrm'&&a.side===1;
  this.list=options;this.ui.pick({station:a.station,route,options,live,outer});
  this.refreshBoard(true);
 }
 refreshBoard(force=false){
  if(!this.list||!this.ui.modal.open)return;
  const {g,live,scheduleNow,service}=this.j;
  const {fleet,now}=g.platformInputs(),t=live?now:scheduleNow;
  if(!force&&t<this.boardRefresh)return;
  this.boardRefresh=t+2;
  const context={paths:service.paths,timetable:service.timetable,live,scheduleNow,now,fleet,departed:g.run.vehicle};
  this.ui.updateTimes(this.list.map(o=>o.kind==='visit'?null:connectingLabel(o,context)));
 }
 watch(option){
  this.goal=option;this.cache=null;this.nextCheck=-Infinity;
 }
 startLandmark(id){
  const options=this.options(),idx=options.findIndex(o=>landingOf(o)?.id===id);
  if(idx<0||this.active||this.j.a.cross)return;
  this.list=options;this.start(idx);
  if(this.walk?.hall?.streetProfile)this.walk.itinerary=true;
 }
 startHarvardRamps(){
  const options=this.options(),idx=options.findIndex(o=>o.kind==='visit'&&o.threshold.gateId==='harsq-071');
  if(idx<0||this.active||this.j.a.cross)return;
  this.list=options;this.start(idx);
  if(this.walk?.target&&this.walk.rampLane)this.walk.rampTour=true;
 }
 startEscalator(){
  const options=this.options(),idx=options.findIndex(o=>o.kind==='visit'&&hasPorterFlight(o));
  if(idx<0||this.active||this.j.a.cross)return;
  this.list=options;this.start(idx,true);
 }
 // Build one visible opening in advance. No service is placed or removed by
 // looking through it, and the route planner is never consulted by movement.
 releasePreview(except=null){
  const p=this.peek;
  if(p&&p!==except&&p!==this.j.w.stationSpan){if(!p.physicalRoom)p.hall?.dispose();p.stagedRail?.dispose();this.j.w.releaseThreshold?.(p)}
  this.peek=null;
  if(this.j.w.threshold===p)this.j.w.threshold=null;
 }
 dropSpan(except=null){
  const {w}=this.j,s=w.stationSpan;
  w.stationSpan=null;
  if(!s||s===except||this.peek===s)return;
  w.releaseThreshold?.(s);s.stagedRail?.dispose();s.hall?.dispose();
 }
 // A shared island stays in view when the passenger looks away from its
 // sign. A nearby signed surface path likewise needs a stable horizon,
 // but not a second city for riders halfway down a long platform.
 sharedIsland(dt){
  const {a,w,g,scheduleNow}=this.j;
  const q=a.nav.portals.find(t=>t.side===a.side&&(t.spanStyle||t.apron&&Math.abs(a.d-t.d)<20));
  if(w.stationSpan?.connection.start!==q){
   this.dropSpan();
   if(q){
    const option=openingChoice(q,this.options());
    if(option){
     const same=this.peek?.connection.start===q&&this.peek.option.id===option.id;
     const walk=same?this.peek:this.createWalk(option,q);
     if(walk?.hall?.path?.span||walk?.hall?.path?.apron)w.stationSpan=walk;
     else if(walk&&!same){walk.hall?.dispose();walk.stagedRail?.dispose()}
    }
   }
  }
  const p=w.stationSpan;
  if(p)p.target.wait.update({...g.platformInputs(),scheduleNow,occupied:false,dt});
 }
 createWalk(option,q=null,escalator=false,preflight=null){
  const j=this.j,{w,a,g}=j,from=preflight?.from??this.from(),visit=option.kind==='visit';
  const room=q&&this.physicalRooms.get(q.key);
  if(room&&room.frame===w.run.frame&&room.state.option.id===option.id){
   const state={...room.template,physicalRoom:room,lookTime:room.state.lookTime};
   room.state=state;return state;
  }
  const deck=option.access==='along-platform';
  const input=g.platformInputs();
  const setup={...w.data,service:j.service,mode:j.live?'live':'schedule',now:input.now,scheduleNow:j.scheduleNow,fitCopley:true};
  const alt=q?alternateRamp(q,preflight?.list??this.options()):null;
  const arrival=visit?alt:option;
  const destination=arrival?planArrival(arrival,setup):null;
  if(arrival&&!destination)return null;
  const target=deck?alongPlatform(option,g.run,a,destination,setup):destination;
  if(deck&&!target)return null;
  const connection=q?{start:q,end:target?arrivalOpening(target,from,q,arrival):null}:null;
  if(connection&&target&&!connection.end)return null;
  const mappedPublic=visit&&option.access==='public'&&q?.loose&&sectionAt(from.path,from.stop.d).type==='surface';
  const ground=mappedPublic?(mappedBroadway(q,from.stop,'surface')?broadwayPath(w.run.frame,q,option):
    newtonExitPath(w.run.frame,q,option,(x,z)=>getTerrain(w.data?.terrain,x,z))):null;
  const buildHall=ground?args=>createPublicFootpathHall({...args,route:ground}):visit?createStationVisit:createInterchangeHall;
  const hall=deck?null:buildHall({from,option,connection,quality:w.quality,reduced:w.reduced,data:w.data,skySource:w.atmo?.sky,skyEnv:w.atmo?.env,renderer:w.renderer,
   readPlatform:()=>j.current,physicalRoom:preflight?.physicalRoom===true,openSection:!ground&&visit&&q?.loose&&option.access==='public'});
  const rampLane=hall?.profile?.ramps?.source;
  const state={option,arrival,from,connection,target,hall,deck,visit,step:0,x:rampLane?.x??0,rampLane,stage:'approach',
    sourceApron:q?.run?Math.hypot(q.run.length,q.run.rise)+.086:.15,
    targetApron:connection?.end?.run?Math.hypot(connection.end.run.length,connection.end.run.rise)+.086:.15,
    sourceLimit:q?doorwayLimit(q):null,targetLimit:connection?.end?doorwayLimit(connection.end):null,
    escalator:Boolean(escalator&&visit&&hall?.profile.shaft),shaftClock:0,
    auto:true,back:false,turning:false};
  if(hall&&!preflight?.physicalRoom&&!hall.sourceGround&&!hall.openSection&&canPrepare(w.renderer))state.warm=passageBatches(hall.scene);
  return state;
 }
 through(q,option=openingChoice(q,this.options())){
  if(!option)return null;
  const old=this.peek;
  if(old&&old.connection.start===q&&old.option.id===option.id&&old.from.stop===this.from().stop)return old;
  this.releasePreview();
  const span=this.j.w.stationSpan;
  if(span?.connection.start===q&&span.option.id===option.id){
   this.peek=span;this.dropReady();return span;
  }
  if(this.ready){
   const ready=this.ready,j=this.j;
   if(ready.connection.start===q&&ready.option.id===option.id&&ready.from.stop.id===this.from().stop.id){
    this.ready=null;this.peek=ready;
    if(ready.target){
     const {run,stop}=ready.target;
     run.serviceTime=j.scheduleNow;
     ready.target.wait=j.service.wait({run,stop,mode:j.live?'live':'schedule',now:j.g.platformInputs().now,scheduleNow:j.scheduleNow});
    }
    return ready;
   }
   this.dropReady();
  }
  const p=this.createWalk(option,q);
  if(p)this.peek=p;
  return p;
 }
 seeOpening(dt){
  const j=this.j,{a,w,g}=j;this.near=null;
  if(!a.outside||a.cross||this.walk||!a.nav?.portals.length||a.target&&!a.target.platformWalk){
   if(this.peek)this.releasePreview();
   this.dropSpan();return;
  }
  this.sharedIsland(dt);
  this.ensurePhysicalRooms(a.nav,a.side,this.from(),this.options());
  let best=null,cost=Infinity;
  for(const q of a.nav.portals){
   if(q.side!==a.side||Math.abs(q.d-a.d)>13)continue;
   const pt=openingCoordinates(q,a.d,a.x),d=Math.hypot(pt.s,pt.x);
   if(pt.s>.12||d>12.5)continue;
   const face=(-(q.x-a.x)*Math.sin(w.pan)+(q.d-a.d)*Math.cos(w.pan))/Math.max(.05,d);
   const aligned=pt.s<-.05&&Math.abs(pt.x)<q.width*.51+.81*Math.abs(pt.s);
   if(d>1.44&&(!aligned||face<.33))continue;
   const prio=d+.66*(1-face)-(q===this.peek?.connection.start?1.2:0);
   if(prio<cost){best=q;cost=prio}
  }
  if(!best){
   if(this.peek&&dist(a,this.peek.connection.start)>15)this.releasePreview();
   w.threshold=null;return;
  }
  // Keep one preview while passing a bank. A person lined up for one
  // printed row sees that walk in the HUD before the first step. Do
  // not rebuild a hall four times as they cross a six-way stair.
  const here=openingCoordinates(best,a.d,a.x);
  const selected=laneFor(best,here.x);
  const next=selected===best.key?best:a.nav.portals.find(q=>q.side===best.side&&q.key===selected);
  const close=here.s>-.79&&Math.abs(here.x)<doorwayLimit(best)+.06;
  this.near=(d=>d>0&&d<3.03&&Math.abs(here.x)<best.width*.5+.46&&
   Math.cos(w.pan-openingAxis(best).yaw)>.43?next:null)(-here.s);
  const p=this.through(close?next:best);
  if(!p)return;
  w.threshold=p;
  if(p!==w.stationSpan)p.target?.wait.update({...g.platformInputs(),scheduleNow:j.scheduleNow,occupied:false,dt});
 }
 startAtSign(q){
  const {a,g}=this.j;
  if(!a.outside||a.cross||this.walk||g.paused||this.ui.modal.open||a.side!==q.side)return;
  const current=this.options(),choice=openingChoice(q,current);
  if(!choice)return;
  this.list=current;this.start(current.indexOf(choice));
 }
 enter(state,at={s:0,x:0}){
  const j=this.j,{a,w,g}=j,q=state.connection.start;
  this.releasePreview(state);this.dropSpan(state);
  this.walk=state;w.threshold=null;w.passage=state;
  state.stage='passage';state.drawTime=undefined;
  state.step=at.s;state.x=at.x+(state.rampLane?.x??0);
  state.entryYaw=openingAxis(q).yaw;
  w.pan=wrap(w.pan-state.entryYaw);
  state.turning=state.auto&&Math.abs(w.pan)>.035;
  a.cancel();a.sync(null);j.turnAt=null;
  g.caption=null;g.pending.length=0;g.guideDismissed=true;g.dirty=true;
  this.hud();
 }
 walkIn(before,input){
  const j=this.j,{a,w,g}=j;
  if(!a.outside||a.cross||this.walk||g.paused||w.copley)return false;
  const at=enteringOpening(a,before,input,w.pan);
  if(!at)return false;
  const s=this.through(at.q);
  if(!s)return false;
  const landing=openingPoint(at.q);
  s.approach={landing,path:[],length:0,q:at.q};s.origin=landing;
  s.auto=false;
  this.enter(s,at);g.renderStatic();return true;
 }
 start(idx,escalator=false){
  const option=this.list?.[idx],j=this.j,{g,w,a}=j;
  this.ui.close();this.list=null;
  if(!option||!a.outside||a.cross||this.active||!this.options().includes(option))return;
  if(g.paused)g.freeze(false);
  if(option.access==='same-platform'){
   this.watch(option);
   toast('Stay here for '+option.destination+'. Check the destination before boarding.',3400);
   return;
  }
  if(option.access==='island'&&j.island){
   this.watch(option);j.crossIsland();return;
  }
  const deck=option.access==='along-platform',q=deck?null:portalFor(a.nav,a.side,option);
  if(!deck&&!q){toast('That passage is not on this side of the platform.');return}
  const s=q?this.through(q,option):this.createWalk(option);
  if(!s){toast('A usable boarding platform is not available for this route.');return}
  const approach=deck?s.target.approach:approachOpening(a,q);
  if(!approach){toast('Move a little farther along the platform for a clear path.');return}
  this.releasePreview(s);this.dropSpan(s);
  s.origin=s.visit?{d:a.d,x:a.x,y:a.y,side:a.side}:null;
  s.approach=approach;
  s.escalator=Boolean(escalator&&s.visit&&s.hall?.profile.shaft);
  this.walk=s;w.threshold=q?s:null;
  j.clear();a.cancel();
  this.headTo(approach.path,deck);
  g.caption=null;g.pending.length=0;g.guideDismissed=true;
  g.dirty=true;g.renderStatic();this.hud();
 }
 headTo(path,along=false){
  const {a}=this.j;
  a.target={transferWalk:true,islandWalk:true,alight:false,path,door:{side:along?a.side:-a.side}};
 }
 toggle(){
  const s=this.walk,{a,w}=this.j;
  if(!s)return;
  this.j.clear();a.cancel();
  if(s.flight){
   s.flight.stopAtExit=!s.flight.stopAtExit;s.flight.turnAtExit=false;
   this.j.g.dirty=true;
   return;
  }
  if(s.street){toggleStreet(s);this.j.g.dirty=true;return}
  if(s.auto){s.auto=false;return}
  if(s.visit&&s.atGate){
   if(s.hall.streetProfile){startStreet(s,true);this.j.g.dirty=true;return}
   if(s.hall.profile.shaft)s.escalator=!s.escalator;
   this.reverse();return;
  }
  if(s.stage==='approach'){
   const current=s.connection&&!s.rejoining?approachOpening(a,s.connection.start):null;
   if(s.visit&&!s.rejoining&&!current){toast('Step away from the obstruction first.');return}
   if(current)s.approach=current;
   const path=current?.path??pathToDoor(a.nav,a,s.approach.landing,a.side);
   if(!path){toast('Step away from the obstruction first.');return}
   this.headTo(path,s.deck);
  }else{
   if(!s.visit)s.back=false;
   s.turning=!(s.rampTour&&s.turnProgress!=null)&&Math.abs(wrap((s.back?Math.PI:0)-w.pan))>.018;
  }
  s.auto=true;
 }
 reverse(){
  const s=this.walk,{a,g}=this.j;
  if(!s)return;
  if(s.stage==='approach'){this.finish(false);return}
  this.j.clear();a.cancel();
  if(s.flight){
   s.flight.turnAtExit=!s.flight.turnAtExit;s.flight.stopAtExit=false;
   g.dirty=true;
   return;
  }
  if(s.street){reverseStreet(s);g.dirty=true;return}
  s.itinerary=false;s.rampTour=false;s.atGate=false;s.back=!s.back;s.turning=s.auto=true;g.dirty=true;
 }
 guideCommand(reverse){
  if(reverse)this.reverse();else this.toggle();
  // A heavy first street frame can take longer than a second on software
  // rendering. Reflect a tap or key immediately, not after that draw; a
  // second press should never be a guess about whether the first worked.
  if(this.walk)this.hud();
  this.j.g.dirty=true;
 }
 action(name,button){
  if(name==='transfers')this.choose();
  else if(name==='transferSelect')this.start(Number(button?.dataset.transfer),button?.dataset.via==='escalator');
  else if(name==='transferCancel'||name==='transferAuto')this.guideCommand(name==='transferCancel');
  else return this.active&&['walk','seat','through','skipWait','crossIsland','lookTrain'].includes(name);
  return true;
 }
 key(e){
  const k=e.key.toLowerCase();
  if(!this.j.outside)return false;
  if(!this.active&&k==='t'){
   e.preventDefault();if(!e.repeat)this.choose();return true;
  }
  if(!this.active||!pauseKeys.includes(k)&&k!=='escape')return false;
  e.preventDefault();if(e.repeat)return true;
  if(k==='escape'||k==='t'||k==='e'||k===' ')this.guideCommand(k==='escape'||k==='t');
  return true;
 }
 motion(dt,input){
  const s=this.walk,j=this.j,{a,w,g}=j;
  if(!s)return;
  // While walking, keep the destination berth current as well. An earlier
  // arrival is allowed to close and leave without waiting for the traveller.
  s.target?.wait.update({...g.platformInputs(),scheduleNow:j.scheduleNow,occupied:s.deck&&!j.gone,dt});
  const brisk=j.buttons.has('shift'),manual=Math.hypot(input.forward,input.right)>.06;
  if(s.stage==='approach'){
   if(s.warm&&performance.now()>=(s.nextWarm??0)){
    const batch=s.warm();s.nextWarm=performance.now()+19;
    if(batch)w.preparePrograms(s.hall.scene,batch);
    else s.warm=null;
   }
   a.sync(null);
   if(manual){
    if(s.connection){s.auto=false;this.finish(false);j.motion(dt);return}
    s.auto=false;a.cancel()
   }
   if(s.auto&&!a.target){
    const path=pathToDoor(a.nav,a,s.approach.landing,a.side);
    if(path?.length)this.headTo(path,s.deck);else s.auto=false;
   }
   const step=a.go(dt,{...input,pan:w.pan,brisk});w.pan=step.pan;
   if(step.outcome?.kind==='blocked'){s.auto=false;toast('Walk around the obstruction, or tap Auto-walk.')}
   const d=dist(a,s.approach.landing);
   if(d>(s.connection&&!s.rejoining?.011:.41)&&step.outcome?.kind!=='positioned')return;
   a.cancel();if(s.auto)j.clear();
   if(s.rejoining){this.finish(false);return}
   if(s.deck){this.finish(true);return}
   if(s.connection){
    const r=openingCoordinates(s.connection.start,a.d,a.x);
    if(Math.abs(r.x)>=s.sourceLimit+.001||Math.abs(r.s)>.065){s.auto=false;return}
    this.enter(s,{x:r.x,s:Math.max(0,r.s)});
   }
   return;
  }
  // Hold the city guide, not the train clock or street animation, while
  // the player composes a photograph. Explicit walking still takes over.
  if(s.street&&w.lens&&s.auto&&!manual){a.speed=0;return}
  if(s.turning&&!manual){
   const delta=wrap((s.back?Math.PI:0)-w.pan);
   if(Math.abs(delta)<.027)s.turning=false;
   else {
    if(s.hall?.profile?.shaft)s.shaftClock+=dt;
    w.pan=wrap(w.pan+Math.sign(delta)*Math.min(Math.abs(delta),dt*3.6));a.speed=0;return;
   }
  }
  const before=s.step;
  if(manual)s.itinerary=false;
  if(s.atGate&&s.hall?.streetProfile&&manual&&Math.abs(s.x)<.201&&input.forward*Math.cos(w.pan)+input.right*Math.sin(w.pan)>.05)startStreet(s);
  const r=(s.street?streetMotion:s.rampTour?rampTour:s.visit?exploreMotion:passageMotion)(s,{dt,...input,pan:w.pan,tilt:w.tilt,brisk});
  if(r.tilt!=null)w.tilt=r.tilt;
  if(r.notice?.note)toast(r.notice.note,5060);
  if(r.pan!=null)w.pan=r.pan;
  if(manual&&s.rampLane&&!s.atGate){
   if(Math.abs(s.step-before)>.0001)s.back=s.step<before;
   s.turnProgress=undefined;
  }
  if(r.first&&s.hall?.streetProfile){
   if(s.itinerary)startStreet(s,true);
   else toast('Walk through the marked gate for '+s.hall.streetProfile.def.label+', or turn back to the trains.',3410);
  }else if(r.first)toast(s.rampLane?'Both ramps are open. Follow the signs for your train.':s.hall.profile.paid?'Fare gates · Turn back to stay inside.':'Station exit · Turn back for the platform.',3100);
  a.distance+=r.displacement;a.since+=dt;
  a.speed+=(r.displacement/dt-a.speed)*(1-Math.exp(-dt*13));
  if(r.outcome)this.finish(r.outcome==='arrive');
 }
 finish(arrived){
  const s=this.walk,j=this.j,{a,w,g}=j;
  if(!s)return;
  // A stair enclosure can be closer to the opposite track on a single
  // island. Walk back to the original marked position from the landing;
  // never magically select the other track as the concourse unloads.
  const passage=s.stage==='passage'&&s.connection;
  const connectedSide=passage&&(arrived?s.connection.end:s.connection.start);
  if(connectedSide){
   const lane=s.rampLane,sameWay=lane||!arrived;
   const offset=s.x-(lane?.x??0),point=openingPoint(connectedSide,0,sameWay?offset:-offset);
   if(arrived)s.target.landing=point;
   else{a.x=point.x;a.d=point.d;a.y=point.y}
   w.pan=wrap(w.pan+openingAxis(connectedSide).yaw+(sameWay?0:Math.PI));
  }
  if(s.visit&&s.stage==='passage'&&!arrived){
   const mismatch=j.island&&farSide(j.island,a)!==j.island.selected;
   const path=pathToDoor(a.nav,a,s.origin,a.side)??(mismatch?routeAcross(j.island,a,j.island.selected):null);
   if(s.auto&&path?.length&&(mismatch||lengthOfWalk(a,path)>.58)){
    s.returningLength=s.hall.length;
    w.releaseThreshold?.(s);if(!s.physicalRoom)s.hall.dispose();w.passage=null;w.threshold=null;s.hall=null;s.warm=null;s.stagedRail?.dispose();s.stagedRail=null;
    s.approach={path,length:lengthOfWalk(a,path),landing:{...path.at(-1),side:a.side}};
    s.stage='approach';s.rejoining=true;s.step=0;s.back=false;s.auto=true;s.atGate=false;
    a.cancel();j.clear();this.headTo(path,true);
    g.dirty=true;this.hud();return;
   }
  }
  this.walk=null;w.passage=null;w.threshold=null;
  w.releaseThreshold?.(s,arrived);if(!s.physicalRoom)s.hall?.dispose();
  if(!arrived)s.stagedRail?.dispose();
  a.cancel();if(s.auto)j.clear();a.hold=.55;
  if(arrived&&s.deck){
   // Do not re-instantiate the station or remove a departing trolley to
   // change the marker. The next movement uses this track until boarded.
   const {stop,wait,path}=s.target;
   this.deckPath=path;this.watch(s.option);
   a.station=stop;a.last=null;w.stopNav.set(stop,a.nav);
   j.wait=wait;j.info=wait.output;j.serviceStep(0,g.platformInputs());
   tint(path.route);toast(stop.name+' · '+s.option.destination,2400);
  }else if(arrived){
   this.deckPath=null;
   const {target}=s,option=s.arrival??s.option,{run,frame,nav,landing,wait}=target;
   w.waitAt(run,s.stagedRail);
   g.run=run;g.frame=frame;g.vehicle=run.vehicle;g.isLiveFollow=wait.mode==='live';
   g.startDistance=run.d;g.via='';g.summaryShown=false;g.oldLever=undefined;g.pending.length=0;g.caption=null;
   g.bindCab();tint(run.path.route);
   a.sync(null);a.last=null;a.car=w.carIndex=0;
   a.station=run.stop;a.nav=nav;a.rest=null;
   a.x=landing.x;a.d=landing.d;a.y=landing.y;a.side=landing.side;
   w.stopNav.set(run.stop,nav);
   j.wait=wait;j.gone=true;j.mutedOld=true;j.info=wait.output;
   j.exitedAt=j.elapsed;j.scheduled=null;j.lastTick=null;
   j.prepareIsland(g.platformInputs());this.watch(option);
   j.serviceStep(0,g.platformInputs());
   if(g.settings.sound)g.audio?.prepare(option.route);
   const boarding=j.current?.canBoard;
   if(s.auto){
    const mark=waitingMark(target);
    if(mark)a.target={platformWalk:true,islandWalk:true,alight:false,path:mark.path,door:{side:a.side}};
   }
   toast(option.station+' · '+option.destination+(boarding?' · Check doors and destination':' · Check the next train'),3150);
  }
  if(connectedSide)w.windowDrop=0;
  j.refresh();this.ui.passage(null);g.dirty=true;g.renderStatic();g.updateHUD();
 }
 preference(){
  const {j,goal}=this,{g,scheduleNow}=j;
  if(!goal||!j.outside||j.original&&!j.island?.selected)return;
  const wait=j.island?.selected?j.island.wait:j.wait;
  const info=j.current;
  if(wait?.stop?.id!==goal.platformKey||!info?.next)return;
  const wanted=p=>goal.pathIds.includes(p.id);
  if(wanted(info.path))return;
  // Do not hide an intervening train on a shared platform. Keep it
  // boardable, while also showing the connecting service you're waiting for.
  if(j.elapsed>=this.nextCheck){
   this.nextCheck=j.elapsed+1;
   let seconds;
   if(j.live){
    const x=wait.liveMatches(g.platformInputs().fleet).find(c=>wanted(c.path));
    seconds=x?.eta;
   }else{
    const list=wait.matches.filter(c=>wanted(c.path));
    const call=scheduledPlatformCalls(g.timetable,list,scheduleNow,{limit:3}).find(c=>!wait.unwanted(c.vehicle)&&c.departure>scheduleNow);
    if(call)seconds=call.arrival-scheduleNow;
   }
   this.preferred=eta(seconds);
  }
  setText('serviceStatus','For '+goal.destination+' · '+(this.preferred?(j.live?'est. ':'')+this.preferred:
   j.live?'No current report':'No departure listed'));
 }
 hud(){
  const s=this.walk,{a,w}=this.j;
  if(!s)return;
  const to=s.approach.landing,path=a.target?.path;
  let length=s.back?s.hall.length+(s.visit?s.approach.length:0):
   Math.max(.001,s.approach.length+(s.hall?.length??s.returningLength??0));
  let distance=s.back?s.hall.length-s.step:s.stage==='passage'?s.approach.length+s.step:
   (s.returningLength??0)+Math.max(0,s.approach.length-(path?lengthOfWalk(a,path):dist(a,to)));
  const aim=path?.[0]??to;
  const bearing=wrap(Math.atan2(aim.x-a.x,aim.d-a.d)+w.pan);
  const ramp=rampGuide(s,distance);
  if(ramp?.length){length=ramp.length;distance=ramp.distance}
  const street=streetGuide(s,w.pan);
  this.ui.passage({option:s.option,street,rampToward:ramp?.toward,rampGuided:ramp?.guided,rampInstruction:ramp?.instruction,stage:s.stage,returning:s.back||s.rejoining,rejoining:s.rejoining,auto:s.auto,bearing,length,distance,progress:distance/length,
   flight:s.flight,escalator:s.escalator,shaft:s.hall?.profile?.shaft,atGate:s.atGate,atLobby:s.visit&&s.stage==='passage'&&s.step>=s.hall.length-s.hall.profile.depth});
  // A paired-ramp tour already has a destination, even on its first ramp.
  // A free walk stays with the source berth until the rider changes sides.
  const other=ramp&&s.target&&(ramp.guided||s.rampLane&&s.rampLane!==s.hall.profile.ramps.source);
  const info=(s.back||s.visit)&&!other?this.j.current:s.target.wait.output;
  const live=this.j.live;
  setText('nextCaption',street?'At '+this.j.atStation.name:other?(s.hall.profile.ramps.opposite.upper?'Upper platform':'Lower platform'):s.visit?'On your platform':s.back?'Returning to':info?.canBoard?'Boarding now':'Next on platform');
  setText('nextName',info?.next?.headsign||(other?ramp.toward:s.back||s.visit?s.from.path.headsign:s.option.destination));
  setText('distance',info?.canBoard?eta(info.remainingDwell)||'At stop':eta(info?.eta)||'—');
  setText('roadway',routeName(info?.path?.route||(s.back?s.from.route:s.option.route)));
  setText('serviceStatus',live?'Live reports · estimated arrival':'Published timetable · simulated');
  setText('simTime',localClock(live?Date.now()/1000:this.j.scheduleNow));
  $('stopLine').firstElementChild.style.width=(100*(street?.progress??distance/length)).toFixed(2)+'%';
  for(const id of ['onFoot','nextTrain','skipWait','lineEnd','guide'])show(id,false);
 }
 reset(){
  this.releasePreview();this.dropSpan();
  const {a}=this.j;
  if(a.outside&&a.nav)this.ensurePhysicalRooms(a.nav,a.side,this.from(),this.options());
  else this.dropPhysicalRooms();
  this.deckPath=null;this.watch(null);this.list=null;this.ui.passage(null);this.ui.close();this.ui.button();
 }
 dispose(){
  this.dropReady();this.releasePreview();this.dropSpan();this.j.w.onOpening=null;
  if(this.walk){this.j.w.releaseThreshold?.(this.walk);if(!this.walk.physicalRoom)this.walk.hall?.dispose();this.walk.stagedRail?.dispose();this.walk=null;this.j.w.passage=null}
  this.dropPhysicalRooms();this.ui.dispose();
 }
}
