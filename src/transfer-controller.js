import {canPrepare,passageBatches} from './program-prep.js';
import {connectingLabel} from './connection-board.js';
import {transferOptions} from './interchanges.js';
import {TransferUI} from './transfer-ui.js';
import {approachTransfer,lengthOfWalk,passageMotion,planArrival,waitingMark,alongPlatform} from './transfer-walk.js';
import {createInterchangeHall} from './interchange-hall.js';
import {availableVisits,visitApproach} from './visit-approach.js';
import {createStationVisit} from './station-farehall.js';
import {exploreMotion} from './visit-profile.js';
import {hasPorterFlight} from './porter-flight.js';
import {pathToDoor} from './walking.js';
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
  if(!a.outside)return [];
  const {path,stop}=this.from(),key=[path.id,stop.id,a.side,!!island].join('/');
  if(this.cache?.key!==key){
   const list=transferOptions(g.network,path,stop,{islandReady:!!island,sourceSide:a.side});
   for(const option of availableVisits(path,stop,a)){
    const to=new Set(g.network.paths.filter(p=>p.direction===path.direction&&p.stops.slice(0,-1).some(s=>s.id===stop.id)).map(p=>p.headsign));
    const returnSign=!to.size?'RETURN TO PLATFORM':path.route==='Red'&&to.has('Braintree')&&to.has('Ashmont')?
     'ASHMONT & BRAINTREE':to.size>3?'RETURN TO PLATFORM':Array.from(to).join(' / ').toUpperCase();
    list.push({...option,destination:option.title,fromStation:stop.name,pathways:option.steps,returnSign});
   }
   this.cache={key,list};
  }
  return this.cache.list;
 }
 button(){
  const {a}=this.j;
  this.ui.button({station:a.station,options:this.options(),enabled:a.outside&&!a.cross&&!this.active});
 }
 choose(){
  const {g,a,live}=this.j;
  if(!a.outside||a.cross||this.active)return;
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
 startEscalator(){
  const options=this.options(),idx=options.findIndex(o=>o.kind==='visit'&&hasPorterFlight(o));
  if(idx<0||this.active||this.j.a.cross)return;
  this.list=options;this.start(idx,true);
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
  const input=g.platformInputs();
  const setup={...w.data,service:j.service,mode:j.live?'live':'schedule',now:input.now,scheduleNow:j.scheduleNow};
  const visit=option.kind==='visit';
  const destination=visit?null:planArrival(option,setup);
  if(!visit&&!destination){toast('A usable boarding platform is not available for this route.');return}
  const deck=option.access==='along-platform';
  const target=deck?alongPlatform(option,g.run,a,destination,setup):destination;
  const from=this.from();
  const approach=visit?visitApproach(option,a,{stop:from.stop}):deck?target?.approach:approachTransfer(a.nav,a);
  if(!approach){toast('Move a little farther along the platform for a clear path.');return}
  const buildHall=visit?createStationVisit:createInterchangeHall;
  const hall=deck?null:buildHall({from,option,quality:w.quality,reduced:w.reduced,data:w.data,skySource:w.atmo?.sky,
   readPlatform:()=>j.current});
  this.walk={option,from,approach,target,hall,deck,visit,step:0,x:0,stage:'approach',
   escalator:Boolean(escalator&&visit&&hall?.profile.shaft),shaftClock:0,
   auto:true,back:false,turning:false,origin:visit?{d:a.d,x:a.x,y:a.y,side:a.side}:null};
  j.clear();a.cancel();
  this.headTo(approach.path,deck);
  // The initial platform walk buys time to link the different passage light
  // model. Don't wait here: doors, announcements and movement remain live.
  if(hall&&canPrepare(w.renderer))this.walk.warm=passageBatches(hall.scene);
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
  if(s.auto){s.auto=false;return}
  if(s.visit&&s.atGate){
   if(s.hall.profile.shaft)s.escalator=!s.escalator;
   this.reverse();return;
  }
  if(s.stage==='approach'){
   const current=s.visit&&!s.rejoining?visitApproach(s.option,a,{stop:this.from().stop}):null;
   if(s.visit&&!s.rejoining&&!current){toast('Step away from the obstruction first.');return}
   if(current)s.approach=current;
   const path=current?.path??pathToDoor(a.nav,a,s.approach.landing,a.side);
   if(!path){toast('Step away from the obstruction first.');return}
   this.headTo(path,s.deck);
  }else{
   if(!s.visit)s.back=false;
   s.turning=Math.abs(wrap((s.back?Math.PI:0)-w.pan))>.018;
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
  s.atGate=false;s.back=!s.back;s.turning=s.auto=true;g.dirty=true;
 }
 action(name,button){
  if(name==='transfers')this.choose();
  else if(name==='transferSelect')this.start(Number(button?.dataset.transfer),button?.dataset.via==='escalator');
  else if(name==='transferCancel')this.reverse();
  else if(name==='transferAuto')this.toggle();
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
  if(k==='escape'||k==='t')this.reverse();
  else if(k==='e'||k===' ')this.toggle();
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
   if(manual){s.auto=false;a.cancel()}
   if(s.auto&&!a.target){
    const path=pathToDoor(a.nav,a,s.approach.landing,a.side);
    if(path?.length)this.headTo(path,s.deck);else s.auto=false;
   }
   const step=a.go(dt,{...input,pan:w.pan,brisk});w.pan=step.pan;
   if(step.outcome?.kind==='blocked'){s.auto=false;toast('Walk around the obstruction, or tap Auto-walk.')}
   const d=dist(a,s.approach.landing);
   if(d>.41&&step.outcome?.kind!=='positioned')return;
   a.cancel();j.clear();
   if(s.rejoining){this.finish(false);return}
   if(s.deck){this.finish(true);return}
   s.stage='passage';w.pan=w.tilt=0;w.zoom=1;
   w.passage=s;
   g.caption=null;g.pending.length=0;
   return;
  }
  if(s.turning&&!manual){
   const delta=wrap((s.back?Math.PI:0)-w.pan);
   if(Math.abs(delta)<.027)s.turning=false;
   else {
    if(s.hall?.profile?.shaft)s.shaftClock+=dt;
    w.pan=wrap(w.pan+Math.sign(delta)*Math.min(Math.abs(delta),dt*3.6));a.speed=0;return;
   }
  }
  const r=(s.visit?exploreMotion:passageMotion)(s,{dt,...input,pan:w.pan,brisk});
  if(r.first)toast(s.hall.profile.paid?'Fare gates · Turn back to stay inside.':'Station exit · Turn back for the platform.',3100);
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
  if(s.visit&&s.stage==='passage'&&!arrived){
   const mismatch=j.island&&farSide(j.island,a)!==j.island.selected;
   const path=pathToDoor(a.nav,a,s.origin,a.side)??(mismatch?routeAcross(j.island,a,j.island.selected):null);
   if(path?.length&&(mismatch||s.auto&&lengthOfWalk(a,path)>.58)){
    s.returningLength=s.hall.length;
    s.hall.dispose();w.passage=null;s.hall=null;s.warm=null;
    s.approach={path,length:lengthOfWalk(a,path),landing:{...path.at(-1),side:a.side}};
    s.stage='approach';s.rejoining=true;s.step=0;s.back=false;s.auto=true;s.atGate=false;
    w.pan=(j.island?.selected?-1:1)*a.side*Math.PI/2;w.tilt=-.023;w.zoom=1;w.windowDrop=0;
    a.cancel();j.clear();this.headTo(path,true);
    g.dirty=true;this.hud();return;
   }
  }
  this.walk=null;w.passage=null;s.hall?.dispose();
  if(!arrived)s.stagedRail?.dispose();
  a.cancel();j.clear();a.speed=0;a.hold=.55;
  if(arrived&&s.deck){
   // Do not re-instantiate the station or remove a departing trolley to
   // change the marker. The next movement uses this track until boarded.
   const {stop,wait,path}=s.target;
   this.deckPath=path;this.watch(s.option);
   a.station=stop;a.last=null;w.stopNav.set(stop,a.nav);
   j.wait=wait;j.info=wait.output;j.notice=null;j.serviceStep(0,g.platformInputs());
   tint(path.route);toast(stop.name+' · '+s.option.destination,2400);
  }else if(arrived){
   this.deckPath=null;
   const {target,option}=s,{run,frame,nav,landing,wait}=target;
   w.waitAt(run,s.stagedRail);
   g.run=run;g.frame=frame;g.vehicle=run.vehicle;g.isLiveFollow=wait.mode==='live';
   g.startDistance=run.d;g.via='';g.summaryShown=false;g.oldLever=undefined;g.pending.length=0;g.caption=null;
   g.bindCab();tint(run.path.route);
   a.sync(null);a.last=null;a.car=w.carIndex=0;
   a.station=run.stop;a.nav=nav;a.rest=null;
   a.x=landing.x;a.d=landing.d;a.y=landing.y;a.side=landing.side;
   w.stopNav.set(run.stop,nav);
   j.wait=wait;j.gone=true;j.mutedOld=true;j.notice=null;j.info=wait.output;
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
  if(s.stage==='passage'||s.rejoining){
   w.pan=(j.island?.selected?-1:1)*a.side*Math.PI/2;w.tilt=-.023;w.zoom=1;w.windowDrop=0;
  }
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
  const length=s.back?s.hall.length+(s.visit?s.approach.length:0):
   Math.max(.001,s.approach.length+(s.hall?.length??s.returningLength??0));
  const distance=s.back?s.hall.length-s.step:s.stage==='passage'?s.approach.length+s.step:
   (s.returningLength??0)+Math.max(0,s.approach.length-(path?lengthOfWalk(a,path):dist(a,to)));
  const aim=path?.[0]??to;
  const bearing=wrap(Math.atan2(aim.x-a.x,aim.d-a.d)+w.pan);
  this.ui.passage({option:s.option,stage:s.stage,returning:s.back||s.rejoining,rejoining:s.rejoining,auto:s.auto,bearing,length,distance,progress:distance/length,
   flight:s.flight,escalator:s.escalator,shaft:s.hall?.profile?.shaft,atGate:s.atGate,atLobby:s.visit&&s.stage==='passage'&&s.step>=s.hall.length-s.hall.profile.depth});
  const info=s.back||s.visit?this.j.current:s.target.wait.output;
  const live=this.j.live;
  setText('nextCaption',s.visit?'On your platform':s.back?'Returning to':info?.canBoard?'Boarding now':'Next on platform');
  setText('nextName',info?.next?.headsign||(s.back||s.visit?s.from.path.headsign:s.option.destination));
  setText('distance',info?.canBoard?eta(info.remainingDwell)||'At stop':eta(info?.eta)||'—');
  setText('roadway',routeName(info?.path?.route||(s.back?s.from.route:s.option.route)));
  setText('serviceStatus',live?'Live reports · estimated arrival':'Published timetable · simulated');
  setText('simTime',localClock(live?Date.now()/1000:this.j.scheduleNow));
  $('stopLine').firstElementChild.style.width=(100*distance/length).toFixed(2)+'%';
  for(const id of ['onFoot','nextTrain','skipWait','lineEnd','guide'])show(id,false);
 }
 reset(){
  this.deckPath=null;this.watch(null);this.list=null;this.ui.passage(null);this.ui.close();this.ui.button();
 }
 dispose(){
  if(this.walk){this.walk.hall?.dispose();this.walk.stagedRail?.dispose();this.walk=null;this.j.w.passage=null}
  this.ui.dispose();
 }
}
