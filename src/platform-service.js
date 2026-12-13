import {clamp,smooth} from './geometry.js';
import {scheduledPlatformCalls,LIVE_MAX_AGE_SECONDS,LIVE_BOARDING_MAX_AGE} from './transit.js';
import {Run,lineOf,vehicleTag} from './service.js';

export {LIVE_BOARDING_MAX_AGE};
const GATE=.92;
const safeNum=(v,f=0)=>Number.isFinite(v)?v:f;
const identity=v=>v?.id?String(v.id)+'/'+String(v.tripId??''):'';
const berthReport=(v,m)=>v.stopId===m.stop.id||(!v.stopId&&v.stationId===m.stop.parentId);
const timestampValid=(v,now)=>Number.isFinite(v.updated)&&v.updated<=now+30&&now-v.updated<LIVE_BOARDING_MAX_AGE;
const terminalClear=180;

// The interchange departure board and the platform itself must agree on
// route, direction, stale observations, stops passed and estimated journey
// time. This function predicts arrival only. It never opens any doors.
export function livePlatformCalls(fleet,matchesByPath,now,unwanted=()=>false){
  const out=[];
  for(const v of fleet){
    if(v.manual||v.isScheduled||unwanted(v)||!timestampValid(v,now))continue;
    const m=matchesByPath.get(v.pathId);
    if(!m)continue;
    const raw=safeNum(v.reportedD,safeNum(v.d,NaN));
    if(!Number.isFinite(raw))continue;
    const distance=m.stop.d-raw;
    const confirmed=v.status==='STOPPED_AT'&&berthReport(v,m)&&Math.abs(distance)<45;
    const speed=safeNum(v.speed);
    const next=m.path.stops.findIndex(s=>s.id===v.stopId);
    const passed=!confirmed&&(distance< -21||next>m.index&&distance<16);
    if(passed)continue;
    // STOPPED_AT a previous platform is not arrival here. Include conservative
    // remaining stop time; the visible ETA is a distance estimate, not MBTA prediction.
    const between=m.path.stops.filter(s=>s.d>raw+24&&s.d<m.stop.d-25).length;
    const eta=confirmed?0:Math.max(0,distance)/clamp(speed||7.5,4,14)+between*19+(v.status==='STOPPED_AT'?12:0);
    out.push({...m,vehicle:v,raw,distance,confirmed,eta});
  }
  return out.sort((a,b)=>a.eta-b.eta||b.vehicle.updated-a.vehicle.updated);
}

export function platformMatches(network,path,stop){
  const station=stop?.parentId||stop?.id;
  if(!station||!path)return [];
  const matches=[];
  for(const q of network.paths){
    if(q.direction!==path.direction||lineOf(q.route)!==lineOf(path.route))continue;
    const index=q.stops.findIndex(s=>(s.parentId||s.id)===station&&s.id===stop.id);
    if(index<0||index>=q.stops.length-1)continue; // alighting-only trip endpoint
    matches.push({path:q,index,stop:q.stops[index],direction:q.direction});
  }
  return matches;
}
export class PlatformService{
  constructor({network,timetable,alignment}={}){
    if(!network?.paths)throw new Error('A PlatformService needs the MBTA route network.');
    Object.assign(this,{network,timetable,alignment});
    this.paths=new Map(network.paths.map(p=>[p.id,p]));
    this.platforms=new Map();
  }
  wait({run,stop=run?.stop,mode=run?.live?'live':'schedule',departedId=run?.vehicle?.id,now=Date.now()/1000,scheduleNow=now}={}){
    if(!run?.frame||!stop||!Number.isFinite(stop.d))throw new Error('Waiting requires a platform and its track frame.');
    const path=this.paths.get(run.path.id)??run.path;
    const k=path.id+'/'+stop.id;
    if(!this.platforms.has(k))this.platforms.set(k,platformMatches(this.network,path,stop));
    return new PlatformWait({run,path,stop,mode,departedId,now,scheduleNow,timetable:this.timetable,matches:this.platforms.get(k)});
  }
}
class PlatformWait{
  constructor({run,path,stop,mode,departedId,now,scheduleNow,timetable,matches}){
    Object.assign(this,{run,path,stop,mode,timetable,matches,started:now,wall:now,scheduleTime:scheduleNow});
    this.berth=stop.d;
    this.clear=Math.max(45,Math.min(terminalClear,run.light?65:120));
    this.approach=run.light?175:225;
    this.lead=run.light?30:32;
    this.limit=run.light?10.5:14.5;
    this.excluded=new Set();
    this.departedId=departedId??null;
    this.departedTrip=run.vehicle?.tripId??null;
    this.active=null;this.lastQuery=NaN;this.cached=[];
    this.matchesByPath=new Map(matches.map(m=>[m.path.id,m]));
    this.output=this.snapshot('waiting');
    this.committed=false;
  }
  unwanted(v){
    return !v||this.excluded.has(identity(v))||v.id===this.departedId&&(!this.departedTrip||this.departedTrip===v.tripId);
  }
  snapshot(phase,{call=null,visible=false,door=0,eta=null,etaSource=null,d=this.berth,speed=0,canBoard=false,remainingDwell=null}={}){
    const v=call?.vehicle??null, q=call?.path??null, stop=call?.stop??null;
    return {phase,visible,vehicle:v,path:q,stop,stopIndex:call?.index??null,index:call?.index??null,
      direction:call?.direction??this.path.direction,d:Math.max(this.berth-this.approach-10,d),speed,door,
      side:this.stop.side??1,canBoard,next:v?{id:v.id,pathId:q.id,label:vehicleTag(v),
        headsign:v.headsign||q.headsign,eta,etaSource,stopIndex:call.index,direction:call.direction}:null,
      remainingDwell,eta,etaSource,waitSeconds:Math.max(0,this.wall-this.started),mode:this.mode,canWait:this.matches.length>0,
      crowdTime:this.mode==='live'?this.wall:this.scheduleTime};
  }
  update({fleet=[],dt=0,now=this.wall,scheduleNow=this.scheduleTime,occupied=false}={}){
    this.wall=Math.max(this.wall,safeNum(now,this.wall));
    const step=clamp(safeNum(dt),0,.5);
    const archiveClock=safeNum(scheduleNow,this.scheduleTime);
    // The overview may loop its saved demonstration clock after midnight.
    // This already-waiting passenger stays on the continuous service clock.
    this.scheduleTime=archiveClock<this.scheduleTime-.75?this.scheduleTime+step:Math.max(this.scheduleTime,archiveClock);
    if(this.committed)return this.output=this.snapshot('waiting');
    const result=this.mode==='live'?this.liveUpdate(fleet,step,occupied):this.scheduleUpdate(step,occupied);
    return this.output=result;
  }
  scheduleUpdate(dt,occupied){
    const now=this.scheduleTime;
    if(!this.timetable)return this.snapshot('waiting');
    if(Math.floor(now)!==this.lastQuery){
      this.lastQuery=Math.floor(now);
      this.cached=scheduledPlatformCalls(this.timetable,this.matches,now,{limit:24});
    }
    let a=this.active;
    if(a&&now>a.call.departure+36) {
      this.excluded.add(identity(a.call.vehicle));this.active=a=null;
    }
    const upcoming=this.cached.find(c=>!this.unwanted(c.vehicle)&&c.departure>now);
    if(!a){
      if(!upcoming)return this.snapshot('waiting');
      const eta=Math.max(0,upcoming.arrival-now);
      if(occupied||eta>this.lead)return this.snapshot('waiting',{call:upcoming,eta,etaSource:'published timetable'});
      // If this train first became visible late (e.g. the old train still occupied
      // the platform), it still has to run in; never appear at a player's feet.
      const fraction=clamp(1-eta/this.lead,0,1);
      const planned=this.berth-this.approach*(1-smooth(0,1,fraction));
      const late=eta<7;
      this.active=a={call:upcoming,d:late?Math.min(planned,this.berth-48):planned,speed:0,door:0,live:false};
    }
    const c=a.call, eta=Math.max(0,c.arrival-now);
    if(now>=c.closeAt){
      a.door=clamp((c.departure-now)*.56,0,a.door);
      if(now>=c.departure){
        a.door=0;
        this.roll(a,this.berth+terminalClear,this.limit,dt,false);
      }else if(a.d<this.berth)this.roll(a,this.berth,this.limit,dt,true);
      if(a.d>this.berth+this.clear) {
        this.excluded.add(identity(c.vehicle));this.active=null;
        return this.snapshot('waiting',{call:upcoming&&identity(upcoming.vehicle)!==identity(c.vehicle)?upcoming:null,
          eta:upcoming?Math.max(0,upcoming.arrival-now):null,etaSource:'published timetable'});
      }
      return this.snapshot('departing',{call:c,d:a.d,speed:a.speed,door:a.door,visible:!occupied,eta:0,etaSource:'published timetable'});
    }
    if(occupied) {
      a.door=0;
      return this.snapshot('waiting',{call:c,eta,etaSource:'published timetable'});
    }
    const physical=this.berth-this.approach*(1-smooth(0,1,1-eta/this.lead));
    // Solve presentation motion independently of the GTFS clock. If the previous
    // train clears late this one can miss its visual boarding window, but its
    // published departure never slides later to accommodate the player.
    this.roll(a,physical,this.limit,dt,true);
    const docked=this.berth-a.d<.065&&a.speed<.10;
    if(docked&&now>=c.arrival){
      a.d=this.berth;a.speed=0;a.door=Math.min(1,a.door+dt*.70);
      return this.snapshot('boarding',{call:c,d:a.d,visible:true,door:a.door,eta:0,etaSource:'published timetable',
        remainingDwell:Math.max(0,c.closeAt-now),canBoard:a.door>=GATE&&c.closeAt-now>.85});
    }
    return this.snapshot('approach',{call:c,d:a.d,speed:a.speed,visible:true,eta,etaSource:'published timetable'});
  }
  // Losing authority to board need not erase a standing consist. Hold its
  // last observed berth only until the map cutoff, never across a confirmed
  // replacement. This is a visual hold, not a scheduled extension or a
  // prediction that the doors are open. The clock and the feed keep running.
  holdOriginal(fleet,now){
    if(this.mode!=='live'||!this.run.live||this.run.terminal||this.run.ended)return false;
    const r=this.run,o=r.observation;
    const age=Math.max(r.liveReportAge,now-(o?.updated??-Infinity));
    if(!(age>=LIVE_BOARDING_MAX_AGE&&age<LIVE_MAX_AGE_SECONDS)||!r.docked||
       !o||o.status!=='STOPPED_AT'||o.stopId!==this.stop.id||r.stop.id!==this.stop.id)return false;
    this.wall=Math.max(this.wall,safeNum(now,this.wall));
    return !this.liveMatches(fleet).some(c=>c.confirmed&&c.vehicle.updated>o.updated);
  }
  liveMatches(fleet){
    return livePlatformCalls(fleet,this.matchesByPath,this.wall,v=>this.unwanted(v));
  }
  liveUpdate(fleet,dt,occupied){
    let a=this.active;
    const current=this.liveMatches(fleet);
    const forecast=current[0]??null;
    if(a){
      const fit=current.find(c=>identity(c.vehicle)===identity(a.call.vehicle));
      const direct=fleet.find(v=>!v.isScheduled&&!v.manual&&identity(v)===identity(a.call.vehicle));
      const last=a.call.vehicle;
      if(fit&&fit.vehicle.updated>=last.updated)a.call=fit;
      const m=a.call;
      const moved=direct&&timestampValid(direct,this.wall)&&direct.updated>=last.updated&&
        (direct.pathId!==m.path.id||((direct.reportedD??direct.d)>m.stop.d+13)||
        (a.hadBerth&&direct.updated>last.updated&&direct.status!=='STOPPED_AT'&&!berthReport(direct,m)));
      const fresh=!!fit&&fit.vehicle.updated>=last.updated&&timestampValid(fit.vehicle,this.wall);
      if(moved&&!a.departed)a.departed=this.wall;
      if(!fresh&&!a.departed){
        a.lost??=this.wall;
        a.door=Math.max(0,a.door-dt*.56);
        a.speed=Math.max(0,a.speed-dt*1.05);
        // Preserve the original report's physical location; do not fabricate a
        // departure when the feed is unavailable. Let the HUD mark tracking lost.
        const replacement=current.find(c=>c.confirmed&&identity(c.vehicle)!==identity(last)&&c.vehicle.updated>last.updated);
        if(replacement){
          // The reports can miss the departure completely. A different
          // vehicle at the berth supersedes the last observation immediately.
          this.active=null;
          return this.liveUpdate(fleet,dt,occupied);
        }
        const age=this.wall-last.updated;
        const hold=a.hadBerth&&Math.abs(a.d-this.berth)<.20&&age<LIVE_MAX_AGE_SECONDS;
        if(age>=LIVE_MAX_AGE_SECONDS||(!hold&&this.wall-a.lost>7)){
          this.active=null;
          return this.snapshot('untracked',{call:forecast,eta:forecast?.eta??null,etaSource:forecast?'position estimate':null});
        }
        const lost=this.snapshot('untracked',{call:a.call,d:a.d,speed:0,door:a.door,visible:!occupied});
        return {...lost,next:null,lastReport:last};
      }
      if(fresh)a.lost=null;
      if(a.departed){
        a.door=Math.max(0,a.door-dt*.56);
        if(!a.door)this.roll(a,this.berth+terminalClear,this.limit,dt,false);
        if(a.d>=this.berth+this.clear||this.wall-a.departed>32){
          this.excluded.add(identity(a.call.vehicle));
          this.active=null;
          return this.snapshot('waiting',{call:forecast,eta:forecast?.eta??null,etaSource:forecast?'position estimate':null});
        }
        return this.snapshot('departing',{call:a.call,d:a.d,speed:a.speed,door:a.door,visible:!occupied});
      }
    }
    if(!a){
      if(!forecast)return this.snapshot('waiting');
      if(occupied||forecast.distance>this.approach+14||forecast.eta>this.lead+16){
        return this.snapshot('waiting',{call:forecast,eta:forecast.eta,etaSource:'position estimate'});
      }
      const age=clamp(this.wall-forecast.vehicle.updated,0,14);
      const moving=forecast.vehicle.status!=='STOPPED_AT';
      const velocity=moving?clamp(safeNum(forecast.vehicle.speed),0,this.limit):0;
      // A fresh first sighting at the platform is already there. Replaying
      // a manufactured 64 m approach consumes the entire real dwell.
      const spawn=forecast.confirmed?0:clamp(forecast.distance-velocity*age,3,this.approach);
      const speed=forecast.confirmed?0:Math.min(velocity,Math.sqrt(1.64*spawn));
      this.active=a={call:forecast,d:this.berth-spawn,speed,door:forecast.confirmed?clamp(age*.70,0,1):0,
        departed:null,lost:null,hadBerth:forecast.confirmed};
    }
    const c=a.call,v=c.vehicle;
    if(occupied) {
      a.door=0;
      return this.snapshot('waiting',{call:c,eta:c.eta,etaSource:'position estimate'});
    }
    if((a.hadBerth&&v.status!=='STOPPED_AT'&&berthReport(v,c))||(!c.confirmed&&a.door>0)){
      a.door=Math.max(0,a.door-dt*.56);
      // Some trains report IN_TRANSIT_TO just before their GPS moves off the
      // boarding mark. Close immediately, but await actual motion to animate.
      if(v.speed>1&&a.hadBerth) a.departed??=this.wall;
      return this.snapshot(a.departed?'departing':'approach',{call:c,d:a.d,speed:a.speed,visible:true,door:a.door,eta:c.eta,etaSource:'position estimate'});
    }
    const age=clamp(this.wall-v.updated,0,14);
    const project=c.confirmed?this.berth:Math.min(this.berth-3,this.berth-c.distance+Math.max(0,safeNum(v.speed))*age);
    if(c.confirmed&&this.berth-a.d>2){
      // The next sampled fix has overtaken the smoothed position. Close
      // the residual gap promptly; never extend a stop past a new report.
      const gap=this.berth-a.d;
      a.speed=Math.min(this.limit,Math.max(a.speed,gap/3.2));
      a.d+=Math.min(gap,a.speed*dt);
    }else this.roll(a,project,this.limit,dt,true);
    if(c.confirmed&&this.berth-a.d<.065&&a.speed<.10){
      a.d=this.berth;a.speed=0;a.hadBerth=true;a.door=Math.min(1,a.door+dt*.70);
      return this.snapshot('boarding',{call:c,d:a.d,visible:true,door:a.door,eta:0,etaSource:'reported at station',
        canBoard:a.door>=GATE,remainingDwell:null});
    }
    return this.snapshot('approach',{call:c,d:a.d,speed:a.speed,visible:true,door:a.door,eta:c.eta,etaSource:'position estimate'});
  }
  roll(a,target,limit,dt,continual){
    if(!(dt>0))return;
    const gap=Math.max(0,target-a.d);
    const room=Math.max(0,(continual?this.berth:target)-a.d);
    const desired=Math.min(limit,Math.sqrt(2*.82*room),Math.sqrt(2*.98*gap));
    const v=clamp(desired,a.speed-1.24*dt,a.speed+1.04*dt);
    const step=Math.max(0,(a.speed+v)*dt*.5);
    a.d+=Math.min(step,Math.max(0,(continual?this.berth:target)-a.d));
    a.speed=gap<=step&&room<=step+.04?0:v;
  }
  board({now=this.wall,scheduleNow=this.scheduleTime}={}){
    now=Math.max(this.wall,safeNum(now,this.wall));
    scheduleNow=Math.max(this.scheduleTime,safeNum(scheduleNow,this.scheduleTime));
    const p=this.output, a=this.active;
    if(this.committed||!a||!p.canBoard||p.phase!=='boarding'||p.door<GATE)return null;
    if(this.mode==='live'&&(!timestampValid(p.vehicle,now)||!a.call.confirmed))return null;
    if(this.mode==='schedule'&&scheduleNow>=a.call.closeAt-.85)return null;
    this.committed=true;
    const vehicle={...p.vehicle,d:p.stop.d,reportedD:p.stop.d,stopId:p.stop.id,stationId:p.stop.parentId,speed:0,status:'STOPPED_AT'};
    if(this.mode==='schedule')vehicle.sampledAt=scheduleNow;
    const world=this.run.frame.point?.(this.berth);
    const anchor=world?{x:world.x,y:world.y,z:world.z,yaw:this.run.frame.yaw?.(this.berth)}:null;
    return {vehicle,path:p.path,stop:p.stop,index:p.index,stopIndex:p.index,d:this.berth,nativeD:p.stop.d,direction:p.direction,
      door:p.door,side:p.side,dwell:p.remainingDwell,live:this.mode==='live',wall:now,scheduleNow,anchor};
  }
}

export function boardRun(transition,newFrame,emit=()=>{}){
  const {path,vehicle,stop,index,dwell,door,side,live,scheduleNow,anchor}=transition;
  const run=new Run(path,newFrame,vehicle,'ride',()=>{});
  run.emit=emit;
  run.next=index;
  const berth=run.path.stops[index]?.d??(newFrame.fromNative?.(stop.d)??stop.d);
  run.d=berth;
  if(anchor&&newFrame.point){
    let best=Infinity, candidate=berth;
    const measure=d=>{
      const q=newFrame.point(d), yaw=newFrame.yaw?.(d);
      if(Number.isFinite(yaw)&&Number.isFinite(anchor.yaw)&&Math.cos(yaw-anchor.yaw)<.87)return;
      const e=(q.x-anchor.x)**2+(q.y-anchor.y)**2+(q.z-anchor.z)**2;
      if(e<best){best=e;candidate=d;}
    };
    for(let u=-38;u<=38;u+=.4)measure(berth+u);
    const near=candidate;
    for(let u=-.44;u<=.44;u+=.045)measure(near+u);
    if(best<1.7**2)run.d=candidate;
    run.boardingAlignment=Math.sqrt(best);
  }
  run.tripStart=run.d;
  run.live=live;
  run.door=door;
  run.side=side;
  run.commandOpen=true;
  run.speed=run.a=0;
  run.dwell=dwell??0;
  if(Number.isFinite(scheduleNow)&&!live)run.serviceTime=scheduleNow;
  return run;
}
