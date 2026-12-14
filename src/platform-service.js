import {clamp} from './geometry.js';
import {scheduledPlatformCalls,scheduledStopWindow,scheduledPose,LIVE_MAX_AGE_SECONDS,LIVE_BOARDING_MAX_AGE} from './transit.js';
import {Run,lineOf,vehicleTag} from './service.js';
import {stationHalfLength} from './station-profiles.js';
import {platformMotionEnvelope,rollForward,approachPlan,advanceApproach,shuntPlan} from './platform-motion.js';

export {LIVE_BOARDING_MAX_AGE};
const GATE=.92;
const UNION_OUT='70504',UNION_IN='70503';
// Model a crossover reservation, not MBTA signal blocks or cab-change timing.
const REVERSAL_MARK=185, REVERSAL_HANDOVER=12, REVERSAL_GAP=18, UNION_CLEAR_TIME=44;
const UNION_THROAT=310;
const safeNum=(v,f=0)=>Number.isFinite(v)?v:f;
const identity=v=>v?.id?String(v.id)+'/'+String(v.tripId??''):'';
const berthReport=(v,m)=>v.stopId===m.stop.id||(!v.stopId&&v.stationId===m.stop.parentId);
const timestampValid=(v,now)=>Number.isFinite(v.updated)&&v.updated<=now+30&&now-v.updated<LIVE_BOARDING_MAX_AGE;
const usableSnap=v=>Number.isFinite(v.snapError)&&v.snapError>=0&&v.snapError<=18;

function inboundUnionWindow(call){
  const {path,vehicle:{schedule},index}=call;
  const arrival=scheduledStopWindow(schedule,path,index+1);
  const edge=path.stops[index+1].d-UNION_THROAT;
  let lo=call.departure,hi=arrival.arrival;
  // Reserve the throat at the same predicted pose used by ambient traffic,
  // not the full trip from Lechmere. Some calls allow seven minutes for it.
  if(call.stop.d<edge){
    for(let i=0;i<16;i++){
      const t=(lo+hi)/2;
      if(scheduledPose(path,schedule,t).d<edge)lo=t;else hi=t;
    }
  }
  return [lo-3,Math.max(arrival.arrival,arrival.publishedArrival)+12];
}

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
    this.unionInbound=network.paths.flatMap(path=>{
      const index=path.stops.length-2;
      return index>=0&&path.stops[index+1].id===UNION_IN?[{path,index,stop:path.stops[index],direction:path.direction}]:[];
    });
  }
  wait({run,stop=run?.stop,mode=run?.live?'live':'schedule',departedId=run?.vehicle?.id,now=Date.now()/1000,scheduleNow=now}={}){
    if(!run?.frame||!stop||!Number.isFinite(stop.d))throw new Error('Waiting requires a platform and its track frame.');
    const path=this.paths.get(run.path.id)??run.path;
    const k=path.id+'/'+stop.id;
    if(!this.platforms.has(k))this.platforms.set(k,platformMatches(this.network,path,stop));
    return new PlatformWait({run,path,stop,mode,departedId,now,scheduleNow,timetable:this.timetable,matches:this.platforms.get(k),
      unionInbound:this.unionInbound});
  }
}
class PlatformWait{
  constructor({run,path,stop,mode,departedId,now,scheduleNow,timetable,matches,unionInbound}){
    Object.assign(this,{run,path,stop,mode,timetable,matches,started:now,wall:now,scheduleTime:scheduleNow});
    this.berth=stop.d;
    const half=stationHalfLength(path.route,stop);
    Object.assign(this,platformMotionEnvelope(path.route,half));
    // A trip's first boarding stop isn't necessarily the start of the
    // physical track. At Government Center a D/E train can approach the
    // very same stop at which a shorter B/C service starts.
    this.trackStart=run.frame.trackStart??run.frame.path?.stops?.[0]?.d??0;
    const runningStart=Math.max(safeNum(run.frame.trackDrawStart,-175),Math.min(0,this.trackStart));
    this.liveTrackStart=runningStart;
    const stagingStart=Math.min(runningStart,safeNum(run.frame.terminalTrackStart,runningStart));
    const stagedDistance=Math.min(this.approach,this.berth-stagingStart-this.half-4);
    this.minimumShunt=Math.max(2*this.half+18,half+this.half+8);
    this.light=path.route.startsWith('Green')||path.route==='Mattapan';
    this.storage=Number.isFinite(run.frame.terminalTrackStart)&&this.berth===run.frame.path?.stops?.[0]?.d;
    this.storageSpeed=this.storage&&run.frame.terminalSpeed>0?safeNum(run.frame.terminalSpeed,Infinity):Infinity;
    this.shunt=stagedDistance>=this.minimumShunt?shuntPlan(stagedDistance,this.light,Infinity,this.storageSpeed):null;
    const end=run.frame.trackEnd??run.frame.path?.stops?.at(-1)?.d??Infinity;
    const isUnion=mode==='schedule'&&stop.id===UNION_OUT&&run.frame.path?.stops?.[0]?.id===UNION_OUT;
    const blockEnd=this.berth+REVERSAL_MARK+2*this.half+REVERSAL_GAP;
    if(isUnion&&end>blockEnd&&run.frame.path.stops[1]?.d>blockEnd){
      this.reversal=shuntPlan(REVERSAL_MARK,true,Infinity,5);
      this.reversalBlockEnd=blockEnd;
      this.unionInbound=unionInbound;
      this.clear=Math.max(this.clear,blockEnd-this.berth);
    }
    this.atTerminalEdge=end-this.berth<=this.clear;
    this.clear=Math.max(0,Math.min(this.clear,end-this.berth));
    this.samples=0;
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
  needsOriginRunway(call){
    return call.index===0||this.berth-this.trackStart<=this.half+4;
  }
  reversingCall(call){return !!this.reversal&&call?.index===0&&call.stop.id===UNION_OUT}
  reversalTraffic(now,call){
    const tick=Math.floor(now/120);
    if(this.reversalTick!==tick){
      this.reversalTick=tick;
      const start=tick*120-1800;
      const range={lookAhead:3600,limit:256};
      this.unionWindows=scheduledPlatformCalls(this.timetable,this.unionInbound,start,range).map(inboundUnionWindow);
      this.unionDepartures=scheduledPlatformCalls(this.timetable,this.matches,start,range).map(c=>c.departure);
    }
    // A freshly opened station has no old mesh, but its prior scheduled
    // outbound trip can still be in the throat.
    return this.unionDepartures.some(departure=>departure<call.departure&&departure<=now&&departure+UNION_CLEAR_TIME>now)||
      this.unionWindows.some(([enters,clears])=>enters<call.departure+UNION_CLEAR_TIME&&clears>now);
  }
  originalInThroat(){
    const r=this.run;
    return !r.platformOnly&&!r.ended&&r.d>this.berth+.05&&r.d<this.reversalBlockEnd;
  }
  seedReversal(call,now,dt,seeded){
    const plan={...this.reversal};
    let dockAt=call.arrival-REVERSAL_HANDOVER;
    if(now<dockAt-plan.duration)return null;
    if(!seeded)dockAt=Math.max(dockAt,now+plan.duration-dt);
    const ready=dockAt+REVERSAL_HANDOVER;
    if(ready+GATE/.70+3>=call.closeAt)return null;
    return {call,plan,reverseDockAt:dockAt,reverseReady:ready,d:this.berth+plan.shuntDistance,speed:0,door:0};
  }
  upstreamFix(call){
    const {vehicle:v,raw}=call;
    // A yard tangent is not an observation. Only use a clean approach fix on
    // this call's actual archived track, with room for the complete consist.
    if(call.path.id!==this.path.id||!berthReport(v,call)||raw<0||!usableSnap(v)||!(v.speed>.25)||
       (v.status!=='INCOMING_AT'&&v.status!=='IN_TRANSIT_TO'))return null;
    const d=this.run.frame.fromNative?.(raw)??raw;
    if(d>=this.berth||d-this.half-4<this.liveTrackStart)return null;
    const yaw=this.run.frame.yaw?.(d);
    if(Number.isFinite(v.bearing)&&Number.isFinite(yaw)&&Math.cos(yaw+v.bearing*Math.PI/180)<.67)return null;
    return d;
  }
  snapshot(phase,{call=null,visible=false,door=0,eta=null,etaSource=null,d=this.berth,speed=0,canBoard=false,remainingDwell=null,behindTrain=false,shuntStage=null}={}){
    const v=call?.vehicle??null, q=call?.path??null, stop=call?.stop??null;
    return {phase,visible,vehicle:v,path:q,stop,stopIndex:call?.index??null,index:call?.index??null,
      direction:call?.direction??this.path.direction,d,speed,door,
      side:this.stop.side??1,canBoard,behindTrain,next:v?{id:v.id,pathId:q.id,label:vehicleTag(v),
        headsign:v.headsign||q.headsign,eta,etaSource,stopIndex:call.index,direction:call.direction}:null,
      remainingDwell,eta,etaSource,waitSeconds:Math.max(0,this.wall-this.started),mode:this.mode,canWait:this.matches.length>0,
      shuntLead:this.reversingCall(call)?this.reversal.duration+REVERSAL_HANDOVER:
        this.mode==='schedule'&&call&&this.needsOriginRunway(call)?this.shunt?.duration??0:0,
      travelDirection:shuntStage?-1:1,emptyStock:!!shuntStage,shuntStage,
      crowdTime:this.mode==='live'?this.wall:this.scheduleTime};
  }
  update({fleet=[],dt=0,now=this.wall,scheduleNow=this.scheduleTime,occupied=false,reversalBlocked=false}={}){
    this.wall=Math.max(this.wall,safeNum(now,this.wall));
    const step=clamp(safeNum(dt),0,.5);
    const archiveClock=safeNum(scheduleNow,this.scheduleTime);
    const seek=archiveClock>this.scheduleTime+step+.75;
    // The overview may loop its saved demonstration clock after midnight.
    // This already-waiting passenger stays on the continuous service clock.
    this.scheduleTime=archiveClock<this.scheduleTime-.75?this.scheduleTime+step:Math.max(this.scheduleTime,archiveClock);
    if(this.committed)return this.output=this.snapshot('waiting');
    this.samples++;
    const result=this.mode==='live'?this.liveUpdate(fleet,step,occupied):this.scheduleUpdate(step,occupied,seek,reversalBlocked);
    return this.output=result;
  }
  scheduleUpdate(dt,occupied,seek,reversalBlocked){
    const now=this.scheduleTime;
    if(!this.timetable)return this.snapshot('waiting');
    if(Math.floor(now)!==this.lastQuery){
      this.lastQuery=Math.floor(now);
      this.cached=scheduledPlatformCalls(this.timetable,this.matches,now,{limit:24});
    }
    let a=this.active;
    const blocked=this.reversal&&(reversalBlocked||occupied||this.originalInThroat());
    if(a&&this.reversingCall(a.call)&&(blocked||(seek&&now>=a.call.departure))){
      this.excluded.add(identity(a.call.vehicle));
      this.active=a=null;
    }
    const upcoming=this.cached.find(c=>!this.unwanted(c.vehicle)&&c.departure>now);
    if(!a){
      if(!upcoming)return this.snapshot('waiting');
      const eta=Math.max(0,upcoming.arrival-now);
      const forecast=()=>this.snapshot('waiting',{call:upcoming,eta,etaSource:'published timetable'});
      const opening=this.samples===1&&dt===0;
      if(this.reversingCall(upcoming)){
        if(blocked||eta>this.reversal.duration+REVERSAL_HANDOVER||this.reversalTraffic(now,upcoming))return forecast();
        const seeded=this.samples===1||seek;
        if(seeded&&now>=upcoming.arrival){
          const door=clamp(Math.min((now-upcoming.arrival)*.70,(upcoming.departure-now)*.56),0,1);
          this.active=a={call:upcoming,plan:null,d:this.berth,speed:0,door};
        }else{
          a=this.seedReversal(upcoming,now,dt,seeded);
          if(!a)return forecast();
          this.active=a;
        }
      }else if(this.needsOriginRunway(upcoming)){
        if(occupied)return forecast();
        // A timetable seek replaces the rendered instant. It does not put a
        // train in the middle of an approach during continuous playback.
        const seeded=opening||seek;
        if(seeded&&now>=upcoming.arrival){
          const door=clamp(Math.min((now-upcoming.arrival)*.70,(upcoming.departure-now)*.56),0,1);
          this.active=a={call:upcoming,plan:null,d:this.berth,speed:0,door};
        }else if(!this.shunt){
          // Platform reversals and unmodeled loops have no honest run-in.
          // They can only be shown parked inside the modeled boarding window.
          if(now<upcoming.arrival||now+GATE/.70+.85>=upcoming.closeAt)return forecast();
          this.active=a={call:upcoming,plan:null,d:this.berth,speed:0,door:0};
        }else{
          if(eta>this.shunt.duration){
            // With the berth clear, a train standing on an actual storage
            // lead is already visible before it starts to move. This must
            // never park a short-turn consist on a shared through line.
            if(this.storage)return this.snapshot('waiting',{call:upcoming,eta,etaSource:'published timetable',
              d:this.berth-this.shunt.shuntDistance,visible:true,behindTrain:true});
            return forecast();
          }
          let plan={...this.shunt};
          if(seeded||eta+dt>=plan.duration)plan.remaining=eta+dt;
          else if(now+plan.duration-dt+GATE/.70+3>=upcoming.closeAt){
            const usable=upcoming.closeAt-now+dt-GATE/.70-3;
            plan=shuntPlan(plan.shuntDistance,this.light,usable,this.storageSpeed);
            if(!plan||plan.shuntDistance<this.minimumShunt)return forecast();
          }
          this.active=a={call:upcoming,plan,d:this.berth-plan.shuntDistance,speed:0,door:0};
        }
      }else{
        if(eta>this.lead)return forecast();
        const parked=opening&&now>=upcoming.arrival;
        const d=parked?this.berth:Math.max(this.trackStart,this.berth-this.approach);
        const plan=occupied?null:approachPlan(this.berth-d,eta+dt,this.limit);
        const heldRoom=this.berth-2*this.half-18-d;
        const speed=plan?.cruise??(parked?0:Math.min(this.entrySpeed,Math.sqrt(1.68*Math.max(0,heldRoom))));
        this.active=a={call:upcoming,plan,d,speed,door:0};
      }
    }
    const c=a.call, eta=Math.max(0,c.arrival-now);
    if(a.reverseReady!=null&&a.plan){
      // The mesh stays on the same rail and keeps the same car order; the
      // cabs trade roles only after the consist is stopped with doors shut.
      a.plan.remaining=clamp(a.reverseDockAt-now+dt,0,a.plan.duration+dt);
      advanceApproach(a,this.berth,dt,-1);
      if(now<a.reverseReady)return this.snapshot('approach',{call:c,d:a.d,speed:a.speed,visible:true,eta,etaSource:'published timetable',
        shuntStage:now<a.reverseDockAt?'reverse-in':'cab-change'});
      a.plan=null;
    }
    if(occupied){
      a.plan=null; // Never jump to a planned pose after a train ahead clears.
      return this.holdApproach(a,dt,eta,'published timetable');
    }
    if(now>=c.closeAt){
      a.door=clamp((c.departure-now)*.56,0,a.door);
      if(now>=c.departure){
        a.door=0;
        rollForward(a,this.berth+this.clear,dt,this.limit,{exit:!this.atTerminalEdge});
      }else if(a.d<this.berth)rollForward(a,this.berth,dt,this.limit,{stopAt:this.berth});
      if(a.d>=this.berth+this.clear-.001) {
        this.excluded.add(identity(c.vehicle));this.active=null;
        return this.snapshot('waiting',{call:upcoming&&identity(upcoming.vehicle)!==identity(c.vehicle)?upcoming:null,
          eta:upcoming?Math.max(0,upcoming.arrival-now):null,etaSource:'published timetable'});
      }
      return this.snapshot('departing',{call:c,d:a.d,speed:a.speed,door:a.door,visible:true,eta:0,etaSource:'published timetable'});
    }
    // Solve presentation motion independently of the GTFS clock. If the previous
    // train clears late this one can miss its visual boarding window, but its
    // published departure never slides later to accommodate the player.
    if(a.plan)advanceApproach(a,this.berth,dt);
    else rollForward(a,this.berth,dt,this.limit,{stopAt:this.berth});
    const docked=this.berth-a.d<.065&&a.speed<.10;
    if(docked&&now>=c.arrival){
      a.d=this.berth;a.speed=0;a.door=Math.min(1,a.door+dt*.70);
      return this.snapshot('boarding',{call:c,d:a.d,visible:true,door:a.door,eta:0,etaSource:'published timetable',
        remainingDwell:Math.max(0,c.closeAt-now),canBoard:a.door>=GATE&&c.closeAt-now>.85});
    }
    return this.snapshot('approach',{call:c,d:a.d,speed:a.speed,visible:true,eta,etaSource:'published timetable'});
  }
  holdApproach(a,dt,eta,etaSource,target=this.berth){
    // A train can be seen closing up behind a vehicle in front, but its
    // leading end must never enter the occupying train's rear envelope.
    const heldAt=this.berth-this.half*2-18;
    a.door=0;
    const {call}=a;
    if(a.d>heldAt)
      return this.snapshot('waiting',{call,eta,etaSource});
    rollForward(a,Math.min(target,heldAt),dt,this.limit,{stopAt:heldAt});
    return this.snapshot('approach',{call,eta,etaSource,d:a.d,speed:a.speed,visible:true,behindTrain:true});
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
    const forecast=current.find(c=>c.confirmed)??current[0]??null;
    if(a){
      const originApproach=this.needsOriginRunway(a.call)&&!a.hadBerth;
      const fit=current.find(c=>identity(c.vehicle)===identity(a.call.vehicle)&&
        (!originApproach||c.confirmed||this.upstreamFix(c)!=null));
      const direct=fleet.find(v=>!v.isScheduled&&!v.manual&&identity(v)===identity(a.call.vehicle));
      const last=a.call.vehicle;
      if(fit&&fit.vehicle.updated>=last.updated)a.call=fit;
      const m=a.call;
      const moved=direct&&timestampValid(direct,this.wall)&&direct.updated>=last.updated&&
        (!originApproach||usableSnap(direct))&&
        direct.pathId===m.path.id&&((direct.reportedD??direct.d)>m.stop.d+13||
        (a.hadBerth&&direct.updated>last.updated&&direct.status!=='STOPPED_AT'&&!berthReport(direct,m)));
      const fresh=!!fit&&fit.vehicle.updated>=last.updated&&timestampValid(fit.vehicle,this.wall);
      if(moved&&!a.departed)a.departed=this.wall;
      if(!fresh&&!a.departed){
        a.lost??=this.wall;
        a.door=Math.max(0,a.door-dt*.56);
        a.speed=0;
        // Preserve the original report's physical location; do not fabricate a
        // departure when the feed is unavailable. Let the HUD mark tracking lost.
        const replacement=current.find(c=>c.confirmed&&identity(c.vehicle)!==identity(last)&&c.vehicle.updated>last.updated);
        if(replacement){
          // The reports can miss the departure completely. A different
          // vehicle at the berth supersedes the last observation immediately.
          this.excluded.add(identity(last));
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
        if(occupied)return this.holdApproach(a,dt,0,'position estimate');
        a.door=Math.max(0,a.door-dt*.56);
        if(!a.door)rollForward(a,this.berth+this.clear,dt,this.limit,{exit:!this.atTerminalEdge});
        if(a.d>=this.berth+this.clear-.001){
          this.excluded.add(identity(a.call.vehicle));
          this.active=null;
          return this.snapshot('waiting',{call:forecast,eta:forecast?.eta??null,etaSource:forecast?'position estimate':null});
        }
        return this.snapshot('departing',{call:a.call,d:a.d,speed:a.speed,door:a.door,visible:!occupied});
      }
    }
    if(!a){
      if(!forecast)return this.snapshot('waiting');
      const origin=this.needsOriginRunway(forecast);
      const fix=origin&&!forecast.confirmed?this.upstreamFix(forecast):null;
      const distanceToFix=this.berth-(fix??this.berth);
      if((origin&&(occupied||!forecast.confirmed&&distanceToFix<12))||forecast.distance>this.approach+14||forecast.eta>this.lead+16){
        return this.snapshot('waiting',{call:forecast,eta:forecast.eta,etaSource:'position estimate'});
      }
      const age=clamp(this.wall-forecast.vehicle.updated,0,14);
      const moving=forecast.vehicle.status!=='STOPPED_AT';
      const velocity=moving?clamp(safeNum(forecast.vehicle.speed),0,this.limit):0;
      const opening=this.samples===1&&dt===0;
      // First verified terminal sighting can be stationary, never a synthetic
      // live shunt. Only an already-open view seed can inherit reported age
      // as door motion; a late report starts from closed leaves.
      const preset=!occupied&&forecast.confirmed&&(origin||opening);
      const distance=Math.max(0,forecast.distance-velocity*age);
      const reach=Math.max(0,this.berth-this.trackStart);
      const spawn=preset?0:origin?distanceToFix:Math.min(reach,Math.max(this.approach,Math.min(this.approach+14,distance)));
      const speed=preset?0:Math.min(this.limit,Math.sqrt(1.64*spawn),origin?velocity:Math.max(velocity,this.entrySpeed));
      this.active=a={call:forecast,d:this.berth-spawn,speed,door:preset&&opening?clamp(age*.70,0,1):0,
        departed:null,lost:null,hadBerth:preset};
    }
    const c=a.call,v=c.vehicle;
    const age=clamp(this.wall-v.updated,0,14);
    const observedD=this.needsOriginRunway(c)&&c.path.id===this.path.id?this.run.frame.fromNative?.(c.raw):null;
    const measuredSpeed=clamp(safeNum(v.speed),0,observedD==null?Infinity:this.limit);
    const project=c.confirmed?this.berth:Math.min(this.berth-3,(observedD??this.berth-c.distance)+measuredSpeed*age);
    if(occupied)return this.holdApproach(a,dt,c.eta,'position estimate',project);
    if((a.hadBerth&&v.status!=='STOPPED_AT'&&berthReport(v,c))||(!c.confirmed&&a.door>0)){
      a.door=Math.max(0,a.door-dt*.56);
      // Some trains report IN_TRANSIT_TO just before their GPS moves off the
      // boarding mark. Close immediately, but await actual motion to animate.
      if(v.speed>1&&a.hadBerth) a.departed??=this.wall;
      return this.snapshot(a.departed?'departing':'approach',{call:c,d:a.d,speed:a.speed,visible:true,door:a.door,eta:c.eta,etaSource:'position estimate'});
    }
    rollForward(a,project,dt,this.limit,{stopAt:this.berth,observedStop:c.confirmed});
    if(c.confirmed&&this.berth-a.d<.065&&a.speed<.10){
      a.d=this.berth;a.speed=0;a.hadBerth=true;a.door=Math.min(1,a.door+dt*.70);
      return this.snapshot('boarding',{call:c,d:a.d,visible:true,door:a.door,eta:0,etaSource:'reported at station',
        canBoard:a.door>=GATE,remainingDwell:null});
    }
    return this.snapshot('approach',{call:c,d:a.d,speed:a.speed,visible:true,door:a.door,eta:c.eta,etaSource:'position estimate'});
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
