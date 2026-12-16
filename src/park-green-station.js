import {createMetricFrame} from './geometry.js';
import {createCommuters} from './commuters.js';
import {createConsist,animateTrain} from './consists.js';
import {parkRailLocal,parkRailWorld,parkGreenDeckDatum,mappedParkRunningX} from './park-green-fit.js';
import {parkGreenPlatformNav} from './park-green-platform-nav.js';
import {makeParkGreenMotion,parkGreenWalkHeight} from './park-green-motion.js';
import {projectTrack} from './kendall-layout.js';
import {PARK_GREEN as P} from './park-green-layout.js';
import {WALK_PITCH} from './continuous-view.js';
import {boardRun} from './platform-service.js';
import {$,show,setText,setHTML,icon,tint,toast} from './common.js';

const ids=['70197','70199','70196','70198','70200'],wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
const slotToken=i=>i?.vehicle?.id+'/'+i?.vehicle?.tripId;
export class ParkGreenStation{
 constructor(j){
  const {w,g,a}=j;this.j=j;this.stationID=a.station.id;this.source=w.run;this.walk=makeParkGreenMotion();
  const data=w.data,input=g.platformInputs();
  this.datum=parkGreenDeckDatum(data.terrain);this.slots=[];
  const cache=new Map();
  for(const id of ids){
   const raw=g.network.paths.find(p=>p.primary&&p.stops.slice(0,-1).some(s=>s.id===id));if(!raw)continue;
   const same=id===a.station.id,frame=same?this.source.frame:createMetricFrame(raw,data.terrain,data.alignment,{fitCopley:true,fitParkGreen:true}),
    stop=same?a.station:frame.path.stops.find(s=>s.id===id);
   const nav=parkGreenPlatformNav({frame,stop,terrain:data.terrain}),run=same?this.source:{frame,path:frame.path,vehicle:this.source.vehicle};
   if(!nav)continue;
   cache.set(frame.path.id,frame);
   this.slots.push({id,frame,stop,nav,same,track:frame.parkGreenTrack,wait:same?j.wait:j.service.wait({run,stop,mode:j.live?'live':'schedule',now:input.now,scheduleNow:j.scheduleNow})});
  }
  this.frames=cache;this.selected=this.slots.find(s=>s.same);
 }
 get excludedIds(){return this.slots.filter(o=>o.entry).map(o=>o.entry.info.vehicle.id)}
 get current(){return this.selected?.info;}
 inputs(dt,input){
  const {w,scheduleNow,info}=this.j;
  const occup=new Set(),ids=new Set();
  if(info?.visible)occup.add(this.source.frame.parkGreenTrack);
  if(!w.departedDisposed&&Math.abs(this.source.d-w.walker.station.d)<w.train.total+55)occup.add(this.source.frame.parkGreenTrack);
  const order=[...this.slots].sort((a,b)=>Number(!!b.entry)-Number(!!a.entry));
  for(const slot of order){
   if(slot.same){slot.info=info;if(info?.visible)occup.add(slot.track);continue;}
   const out=slot.wait.update({...input,dt,scheduleNow,occupied:occup.has(slot.track)});
   slot.info=out;
   const id=out.vehicle?.id;
   const sameKey=slot.entry?.key===slotToken(out);
   const yes=out.visible&&id&&out.path&&!ids.has(id)&&!occup.has(slot.track);
   if(slot.entry&&(!yes||!sameKey)){slot.entry.people.dispose();slot.entry.train.dispose();slot.entry=null;}
   if(!yes)continue;
   occup.add(slot.track);ids.add(id);
   if(!slot.entry){
    const train=createConsist(w.scene,out.path,out.vehicle,false,w.quality);
    const source={vehicle:out.vehicle,path:slot.frame.path,frame:slot.frame,stop:slot.stop,d:out.d,speed:out.speed,live:out.mode==='live',serviceTime:out.crowdTime};
    const people=createCommuters({train,run:source,quality:w.quality,arriving:true});
    slot.entry={train,source,people,key:slotToken(out)};

   }
   slot.entry.info=out;Object.assign(slot.entry.source,{d:out.d,speed:out.speed,vehicle:out.vehicle,serviceTime:out.crowdTime});
  }
 }
 tryEnter(input,dt,fast){
  const {w,a}=this.j;if(this.state||!a.outside||a.cross||a.target||!this.selected)return false;
  const frame=this.selected.frame,foot=frame.point(a.d,a.x,a.y),[x,s]=parkRailLocal(foot.x,foot.z);
  const mode=this.selected.track===4?'east':'west',p={x,s,zone:mode+'-deck',t:0};
  const pan=wrap(w.pan+frame.yaw(a.d)),q=this.move(p,pan,input,dt,fast);
  if(!q.zone.endsWith('-stairs'))return false;
  this.state=w.siteState=q;w.pan=pan;this.j.g.guideDismissed=true;a.cancel();this.j.turnAt=null;this.hud();return true;
 }
 move(p,pan,input,dt,fast){
  const xx=Math.cos(pan),zz=-Math.sin(pan),u=parkRailLocal(xx,zz),origin=parkRailLocal(0,0),
   c=u[0]-origin[0],s=u[1]-origin[1],m=(fast?2.05:1.47)/Math.max(1,Math.hypot(input.right,input.forward));
  return this.walk.update(p,{x:m*(c*input.right+s*input.forward),s:m*(s*input.right-c*input.forward)},dt);
 }
 motion(dt,input,fast){
  if(!this.state)return false;
  const {a,w,g}=this.j,p=this.state,priorY=parkGreenWalkHeight(p);
  // While in a fixed world-space room, pan is absolute, not the old rail tangent.
  const q=this.move(p,w.pan,input,dt,fast),y=parkGreenWalkHeight(q);
  const dist=Math.hypot(q.x-p.x,q.s-p.s,y-priorY);
  a.distance+=dist;a.since+=dt;a.speed+=(dist/Math.max(dt,.001)-a.speed)*(1-Math.exp(-dt*12));
  q.y=y;q.distance=a.distance;q.speed=a.speed;q.mode=q.zone==='lower'?'hall':'stairs';
  this.state=w.siteState=q;g.dirty=true;
  if(q.zone.endsWith('-deck')){
   const kind=q.zone.startsWith('east')?'east':'west', candidates=this.slots.filter(t=>(t.track===4)===(kind==='east'));
   const raw=this.nearest(candidates,q);
   if(raw&&this.select(raw,q,w.pan))return true;
  }
  this.hud();return true;
 }
 nearest(candidates,p){
  const n=t=>Math.abs((mappedParkRunningX(t.track,p.s)??0)-p.x)-(t.info?.canBoard ? .55 : 0);
  return [...candidates].sort((a,b)=>n(a)-n(b)||Number(!!b.entry)-Number(!!a.entry)||Number(b.same)-Number(a.same))[0];
 }
 select(slot,p,pan){
  const {a,w,g}=this.j,world=parkRailWorld(p.x,p.s),q=projectTrack(slot.frame,slot.stop,...world);
  if(!slot.nav.canStand(q.d,q.x,{side:slot.nav.preferredSide,radius:.204}))return false;
  const y=slot.nav.floorAt(q.d,q.x),proof=slot.frame.point(q.d,q.x,y);
  if(Math.hypot(proof.x-world[0],proof.z-world[1],proof.y-this.datum)>.035)return false;
  this.selected=slot;a.d=q.d;a.x=q.x;a.y=y;a.side=slot.nav.preferredSide;
  a.nav=slot.nav;a.platformFrame=slot.frame;a.cancel();a.last=null;
  this.state=w.siteState=null;w.pan=wrap(pan-slot.frame.yaw(q.d));g.dirty=true;return true;
 }
 sync(){
  const {w,a,g}=this.j;if(!a.outside||!this.selected||this.state)return false;
  const frame=this.selected.frame,q=frame.point(a.d,a.x),local=parkRailLocal(q.x,q.z),p={x:local[0],s:local[1]};
  if(!a.cross&&!a.target&&this.selected.track!==4){
   const newSide=this.nearest(this.slots.filter(t=>t.track!==4),p);
   const delta=t=>Math.abs((mappedParkRunningX(t.track,p.s)??0)-p.x);
   if(newSide&&newSide!==this.selected&&(newSide.track===this.selected.track&&newSide.entry&&!this.selected.entry&&!this.selected.same||
      newSide.track!==this.selected.track&&delta(newSide)+.32<delta(this.selected)))this.select(newSide,p,wrap(w.pan+frame.yaw(a.d)));
  }
  const slot=this.selected;
  if(slot.same&&this.j.original)return false;
  const e=slot.same?w.incoming:slot.entry,i=e?.info;
  a.sync(i?.visible&&i.speed<.08&&Math.abs(i.d-slot.stop.d)<1?{...i,train:e.train,stop:slot.stop,nav:slot.nav,
    parkSlot:slot,side:slot.nav.preferredSide,source:'incoming',valid:i.canBoard&&!g.paused,opening:i.phase==='boarding'&&i.door<.89}:null);
  return true;
 }
 board(event){
  const {g,w,a}=this.j,slot=event.state.parkSlot,entry=slot.same?w.incoming:slot.entry;
  if(!entry||entry.train!==event.state.train)return false;
  const opts=g.platformInputs(),t=slot.wait.board({now:opts.now,scheduleNow:this.j.scheduleNow});
  if(!t||slotToken(entry.info)!==slotToken(t))return false;
  const data=w.data,frame=this.frames.get(t.path.id)??createMetricFrame(t.path,data.terrain,data.alignment,{fitCopley:true,fitParkGreen:true});
  const next=boardRun(t,frame,e=>g.event(e)),anchor=slot.frame.point(slot.stop.d),target=frame.point(next.d);
  if(target.distanceTo(anchor)>.11||Math.abs(wrap(frame.yaw(next.d)-slot.frame.yaw(slot.stop.d)))>.065)return false;
  if(!slot.same){w.setIncoming(null);slot.entry=null;w.incoming=entry;}
  const old=this.source;w.pan=wrap(w.pan+slot.frame.yaw(slot.stop.d)-frame.yaw(next.d));
  this.j.clear();w.follow(next);g.run=next;g.frame=frame;g.vehicle=next.vehicle;g.isLiveFollow=next.live;
  a.accept(event);a.platformFrame=null;w.carIndex=a.car;g.bindCab();g.startDistance=next.d;
  g.summaryShown=false;g.pending.length=0;g.caption=null;g.guideDismissed=true;g.lastChange=next.clock;
  g.event({kind:'boarding',station:next.stop.name,headsign:next.path.headsign,route:next.path.route,side:next.side});
  if(old.path.id!==next.path.id)g.via='';
  this.j.wait=null;this.j.info=null;this.j.gone=false;this.j.island=null;this.j.terminalClear=null;this.dispose();this.j.transfers.reset();
  tint(next.path.route);this.j.refresh();g.renderStatic();return true;
 }
 render({time,night,eye,reduced}){
  for(const s of this.slots){
   const e=s.entry;if(!e)continue;
   const i=e.info;animateTrain(e.train,s.frame,1,i.d,{door:i.door,side:i.side,speed:i.speed,time,night,view:'platform'});
   e.people.update({view:'platform',night,time,door:i.door,station:s.stop,eye,reduced});
  }
 }
 pose(pose){
  const {w}=this.j,p=this.state,[x,z]=parkRailWorld(p.x,p.s);
  w.camera.position.set(x,this.datum+parkGreenWalkHeight(p)+1.61,z);
  w.camera.rotation.set(w.tilt+WALK_PITCH,w.pan,0,'YXZ');pose.eyeD=this.source.stop.d;pose.platform=1;
 }
 interact(){return false;}
 hud(){
  if(!this.state)return;
  for(const id of ['transferTrigger','islandTrack','skipWait','lineEnd','endWalk'])show(id,false);
  const button=$('useDoor');setHTML('useDoor',icon('locate',17)+'<span>Follow the station signs</span>');button.disabled=true;
  setText('walkingDetail','Walk up either stair to return to the trains');
  setText('nextCaption','Park Street · paid Green Line passage');
  setText('nextName','Park Street');setText('serviceStatus','Track 4 ↔ Tracks 1 and 2');
 }
 dispose(){
  for(const s of this.slots)if(s.entry){s.entry.people.dispose();s.entry.train.dispose();}
  this.j.a.platformFrame=null;
  this.slots.length=0;this.j.w.parkGreen=null;this.state=this.j.w.siteState=null;
 }
}
