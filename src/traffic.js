import {fetchFleet,fetchServiceAlerts,scheduledFleet,LIVE_MAX_AGE_SECONDS,LIVE_REFRESH_MS} from './transit.js';
import {clamp,smooth} from './geometry.js';

const DEMO_DAY=Date.parse('2026-12-10T05:00:00Z')/1000;
// The saved service day is Boston local midnight in EST. Scenic rides can
// sample that day's demand without moving the dispatch timetable clock.
export const scenicServiceTime=hour=>DEMO_DAY+Math.round((Number.isFinite(hour)?hour:16)*3600);
const initTime=16*3600+27*60+54;
const wall=()=>Date.now()/1000;
// Extrapolation uses the *reported* timestamp, not the time of the HTTP response.
// An identical report cannot send the marker backwards and restart its 14 s glide.
export function projectedDistance(path,v,now){
 if(v.status==='STOPPED_AT'||!(v.speed>0)||!Number.isFinite(v.updated))return v.d;
 const next=path.stops.find(s=>s.id===v.stopId||s.parentId===v.stationId);
 const limit=next&&next.d>v.d?next.d-.025:path.stops.at(-1).d;
 return Math.max(v.d,Math.min(limit,v.d+v.speed*clamp(now-v.updated,0,14)));
}
export function filteredDistance(path,raw,now,correction=0,origin=now){
 const d=projectedDistance(path,raw,now);
 return clamp(d+correction*(1-smooth(0,2.5,now-origin)),path.stops[0].d,path.stops.at(-1).d);
}
export class Traffic{
 constructor({network,timetable,changed,alertsChanged,canAuto,observe}){
  Object.assign(this,{network,timetable,changed,alertsChanged,canAuto,observe});
  this.mode='schedule';this.intent='auto';
  this.epoch=performance.now();this.seed=initTime;
  this.current=[];this.raw=[];this.lastEvent=0;this.lastLive=[];this.lastLiveTime=0;
  this.state='checking';this.detail='';this.counts={};this.backoff=0;
  this.alerts=null;this.alertState='idle';this.alertTime=0;this.lastServiceSecond=-1;this.alertLastAttempt=0;
  this.opened=false;this.pathMap=new Map(network.paths.map(p=>[p.id,p]));this.lengths=new Map(network.paths.map(p=>[p.id,p.stops.at(-1).d]));
 }
 get live(){return this.mode==='live'}
 get time(){return this.live?wall():this.scheduleTime}
 get scheduleTime(){
  let seconds=this.seed+(performance.now()-this.epoch)/1000;
  if(seconds>24*3600+30*60){this.setTime(5*3600+28*60);seconds=this.seed}
  return DEMO_DAY+seconds;
 }
 get dayTime(){return Math.round(this.time-DEMO_DAY)}
 get secondsAgo(){return this.lastLiveTime?Math.round(wall()-this.lastLiveTime):null}
 setTime(s){this.epoch=performance.now();this.seed=s;this.lastServiceSecond=-1}
 jump(s){this.intent='schedule';this.setTime(s);this.mode='schedule';this.refresh(true)}
 init(){this.refresh(true);this.poll();this.pollAlerts()}
 set(mode){
  this.intent=mode;
  this.mode=mode==='auto'?(this.usable().length?'live':'schedule'):mode;
  this.refresh(true);
  if(this.intent!=='schedule'&&this.secondsAgo!==null&&this.secondsAgo<15)return;
  if(this.intent!=='schedule')this.poll();
 }
 usable(){return this.lastLive.filter(v=>wall()-v.updated<=LIVE_MAX_AGE_SECONDS)}
 // Keep a platform wait on its chosen source even when the *map* falls back.
 // No generated schedule vehicle ever enters the live wait's observation list.
 platformInputs(){return {fleet:this.usable(),now:wall(),scheduleNow:this.scheduleTime}}
 resumeService(){
  if(this.intent!=='schedule'&&!this.inFlight&&this.backoff===0&&
    (this.secondsAgo==null||this.secondsAgo*1000>=LIVE_REFRESH_MS))this.poll();
 }
 async poll(){
  if(this.inFlight)return;
  clearTimeout(this.timer);
  if(this.intent==='schedule'){this.timer=setTimeout(()=>this.poll(),45000);return}
  if(document.hidden){this.timer=setTimeout(()=>this.poll(),LIVE_REFRESH_MS);return}
  this.inFlight=true;
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),50000);
  let delay=LIVE_REFRESH_MS;
  try{
   const response=await fetchFleet(this.network,{signal:abort.signal,previous:this.lastLive});
   this.lastLive=response.vehicles;this.counts=response.counts;this.lastLiveTime=wall();this.backoff=0;this.opened=true;
   this.observe(response.vehicles);
   this.state=response.vehicles.length?'ready':'empty';this.detail='';
   const earlier=this.mode;
   if(this.intent==='auto'){
    if(response.vehicles.length&&this.canAuto())this.mode='live';
    else if(!response.vehicles.length)this.mode='schedule';
   }
   this.refresh(earlier!==this.mode,true);
  }catch(e){
   this.state='error';this.detail=e.status?'HTTP '+e.status:'Network unavailable';
   this.backoff=Math.min(3,this.backoff+1);
   delay=Math.max((e.retryAfter||0)*1000,Math.min(180000,30000*Math.pow(2,this.backoff-1)));
   this.refresh(false,true);
  }finally{
   clearTimeout(timeout);this.inFlight=false;this.timer=setTimeout(()=>this.poll(),delay);
  }
 }
 async pollAlerts(){
  if(this.alertState==='checking')return;
  if(this.alertLastAttempt&&wall()-this.alertLastAttempt<75)return;
  this.alertLastAttempt=wall();
  this.alertState='checking';
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),50000);
  try{this.alerts=await fetchServiceAlerts({signal:abort.signal});this.alertTime=wall();this.alertState='ready'}
  catch{this.alertState='offline';this.alerts=null}
  finally{clearTimeout(timeout);this.alertsChanged?.()}
 }
 refresh(reset=false,forced=false){
  if(this.live){
   const available=this.usable();
   if(!available.length&&this.intent==='auto'&&this.state!=='checking'){this.mode='schedule';reset=true}
   else{
    const prev=new Map(this.current.map(v=>[v.id,v])),now=wall();
    this.raw=available;this.lastEvent=now;
    this.current=available.map(v=>{
     const path=this.pathMap.get(v.pathId),est=projectedDistance(path,v,now),last=prev.get(v.id);
     const correction=!reset&&last?.pathId===v.pathId&&v.status!=='STOPPED_AT'&&Math.abs(last.d-est)<90?last.d-est:0;
     return {...v,d:est+correction,reportedD:v.d,correction};
    });
    this.changed({reset,forced});return;
   }
  }
  const t=this.time;
  this.raw=scheduledFleet(this.network,this.timetable,t).vehicles;
  this.current=this.raw.map(v=>({...v}));
  this.lastServiceSecond=Math.floor(t);this.lastEvent=t;
  this.changed({reset,forced});
 }
 tick(){
  const t=this.time;
  if(!this.live&&Math.floor(t)!==this.lastServiceSecond)this.refresh();
  if(this.live&&this.raw.some(v=>t-v.updated>LIVE_MAX_AGE_SECONDS))this.refresh(false,true);
  if(this.intent!=='schedule'&&this.alertLastAttempt&&wall()-this.alertLastAttempt>180&&!document.hidden)this.pollAlerts();
  const elapsed=t-this.lastEvent;
  if(elapsed>0){
   for(let i=0;i<this.current.length;i++){
    const a=this.raw[i],v=this.current[i];if(!a)continue;
    if(this.live){v.d=filteredDistance(this.pathMap.get(a.pathId),a,t,v.correction,this.lastEvent);continue}
    if(a.status==='STOPPED_AT'||!a.speed)continue;
    v.d=Math.min(this.lengths.get(v.pathId)??Infinity,a.d+a.speed*clamp(elapsed,0,1.1));
   }
  }
 }
}
