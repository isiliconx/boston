import {Vector3} from 'three';
import {COPLEY} from './copley-datum.js';
import {KENMORE} from './kenmore-circulation.js';
import {createConsist,animateTrain} from './consists.js';
import {createMetricFrame,railTrace,clamp} from './geometry.js';
import {lineOf} from './service.js';
import {LIVE_MAX_AGE_SECONDS,LIVE_BOARDING_MAX_AGE,scheduledPose} from './transit.js';
import {platformMotionEnvelope,rollForward} from './platform-motion.js';

const stackedStops=new Set(['place-harsq','place-portr']);
const trainLength=route=>({Red:130,Orange:120,Blue:90,Mattapan:15}[route]??47);
const actual=v=>!v.manual&&!v.isScheduled;
const sourceMatches=(v,source)=>source==='live'?actual(v):source==='schedule'?v.isScheduled&&!v.manual:!v.manual;
const fresh=(v,now)=>!actual(v)||Number.isFinite(v.updated)&&v.updated<=now+30&&now-v.updated<=LIVE_MAX_AGE_SECONDS;

export function opposingProjection(run,other,alignment,v,eyeD,eye,{stacked=false}={}){
  const frame=run.frame, pos=railTrace(other,alignment).at(v.d);
  if(Math.abs(pos.x-eye.x)+Math.abs(pos.z-eye.z)>920)return null;
  let closest=70,d=eyeD;
  // Anchor the coarse search to the rails, not to the eye: moving the
  // camera cannot shake the stopped train on the other platform.
  for(let probe=Math.ceil(Math.max(-65,eyeD-410)/7)*7;probe<=Math.min(run.path.length+65,eyeD+600);probe+=7){
    const t=frame.point(probe),dist=Math.hypot(t.x-pos.x,t.z-pos.z);
    if(dist<closest){closest=dist;d=probe;}
  }
  const yaw=frame.yaw(d);
  if(closest>=(stacked?34:20)||Math.cos(yaw+pos.yaw)>=-.67)return null;
  const local=frame.point(d);
  const dx=pos.x-local.x,dz=pos.z-local.z;
  const side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
  d+=-dx*Math.sin(yaw)-dz*Math.cos(yaw);
  // Refine along the tangent so a 7 m probe change on a curve does not
  // introduce a visible step.
  for(let i=0;i<3;i++){
    const c=frame.point(d),a=frame.yaw(d);
    const delta=-(pos.x-c.x)*Math.sin(a)-(pos.z-c.z)*Math.cos(a);
    if(Math.abs(delta)<.00002)break;
    d+=clamp(delta,-3.5,3.5);
  }
  // Do not put a reported train on a made-up parallel track at a single-track
  // terminus or loop. This check is useful only where both lanes are mapped.
  if(alignment?.profiles?.[other.id]&&alignment?.profiles?.[run.path.id]&&
     (stacked?Math.abs(side)>(frame.kenmoreFitted||frame.parkGreenTrack?38:13):(side>-.9||Math.abs(side+frame.spacing(d))>12)))return null;
  return {d,side};
}

export class Opposing{
  constructor(scene,run,network,alignment,{build=createConsist,animate=animateTrain,terrain=null}={}){
    Object.assign(this,{scene,run,alignment,build,animate,terrain});
    this.stacks=new Map();
    this.berths=run.path.route==='Red'?run.path.stops.filter(s=>stackedStops.has(s.parentId)):
      run.path.stops.filter(s=>run.frame.copleyPhysical&&s.parentId===COPLEY||run.frame.kenmoreFitted&&s.parentId===KENMORE||run.frame.parkGreenTrack&&s.parentId==='place-pktrm');
    this.paths=new Map(network.paths.map(p=>[p.id,p]));
    this.active=new Map();this.refreshAt=-Infinity;this.lastTime=-Infinity;
    this.frame=null;this.right=new Vector3();
  }
  stacked(other,d,nativeD){
    return Boolean(this.terrain&&this.berths.some(a=>{
      const copley=a.parentId===COPLEY||a.parentId===KENMORE||a.parentId==='place-pktrm';
      if(copley?!other.route.startsWith('Green-'):other.route!=='Red')return false;
      return Math.abs(a.d-d)<(copley?420:550)&&other.stops.some(b=>b.parentId===a.parentId&&Math.abs(b.d-nativeD)<660);
    }));
  }
  stackFrame(item){
    // Use the real independent transit basis at stacked Red stops and at
    // Copley's modelled separate Green running rails instead of improvising
    // a parallel offset from the player's present line.
    if(!this.stacked(item.other,item.d,item.nativeMark))return null;
    if(!this.stacks.has(item.other.id)){
      this.stacks.set(item.other.id,createMetricFrame(item.other,this.terrain,this.alignment,{fitCopley:this.run.frame.copleyPhysical===true,fitKenmore:this.run.frame.kenmoreFitted===true,fitParkGreen:!!this.run.frame.parkGreenTrack}));
    }
    return this.stacks.get(item.other.id);
  }
  // A platform preview and its full view share the destination rail basis.
  // Keep the observed positions, freshness checks and timetable clock, not
  // just the mesh. Re-seeding a live observer would snap a moving car to
  // the last packet or open the doors a second time.
  attach(scene){
    if(this.scene!==scene){
      for(const {train} of this.active.values())for(const car of train.cars)scene.add(car.group);
      this.scene=scene;
    }
    return this;
  }
  dispose(){
    for(const item of this.active.values())item.train.dispose();
    this.active.clear();
  }
  remove(id){const a=this.active.get(id);if(a){a.train.dispose();this.active.delete(id);}}
  update(fleet,eye,night,view,camera,{
    eyeD=this.run.d,time=this.run.clock,speed=this.run.speed,excludedIds=[],
    source=this.run.live?'live':null,scheduleNow,wallNow=Date.now()/1000
  }={}){
    const {run,scene,alignment}=this,p=run.path,frame=run.frame;
    if(this.frame!==frame||time<this.lastTime-1e-4){
      this.dispose();this.refreshAt=-Infinity;this.frame=frame;this.cold=true;
    }
    const dt=Number.isFinite(this.lastTime)?clamp(time-this.lastTime,0,.5):0;
    this.lastTime=time;
    const excluded=new Set([run.vehicle?.id,...excludedIds]);
    const published=new Map(fleet.filter(v=>v?.id&&!excluded.has(v.id)&&sourceMatches(v,source)&&fresh(v,wallNow))
      .map(v=>[v.id,v]));
    // Ownership changes are immediate. A lost packet is not a train leaving:
    // keep the last verified silhouette, close its doors, and never predict
    // beyond the 120-second map age. Explicit schedule seeks are discontinuous
    // by design, not a succession of high-speed frames.
    if(source==='schedule'&&Number.isFinite(this.lastSchedule)&&
       Math.abs(scheduleNow-this.lastSchedule)>1.8){
      this.dispose();this.refreshAt=-Infinity;this.cold=true;
    }
    this.lastSchedule=scheduleNow;
    for(const [id,a] of this.active){
      const v=published.get(id);
      if(excluded.has(id)||!sourceMatches(a.v,source)||!fresh(a.v,wallNow)||
          v&&(v.pathId!==a.v.pathId||v.tripId&&a.v.tripId&&v.tripId!==a.v.tripId)){
        this.remove(id);continue;
      }
      a.missing=!v;
      if(v&&(!actual(v)||v.updated>=a.v.updated))a.v=v;
    }
    const seed=this.cold;
    this.cold=false;
    if(time>=this.refreshAt||this.source!==source||Math.abs(eyeD-(this.eyeD??Infinity))>72){
      this.refreshAt=time+1.15;this.eyeD=eyeD;this.source=source;
      const options=[];
      for(const v of published.values()){
        if(v.direction===p.direction||lineOf(v.route)!==lineOf(p.route))continue;
        const other=this.paths.get(v.pathId);
        if(!other)continue;
        const stacked=this.stacked(other,eyeD,v.d);
        const approach=opposingProjection(run,other,alignment,v,eyeD,eye,{stacked});
        if(approach)options.push({v,other,d:approach.d});
      }
      options.sort((a,b)=>Math.abs(a.d-eyeD)-Math.abs(b.d-eyeD)||a.v.id.localeCompare(b.v.id));
      const selected=[];
      for(const it of options){
        if(actual(it.v)&&wallNow-it.v.updated>=LIVE_BOARDING_MAX_AGE&&it.v.stopId&&options.some(x=>
          x.v.id!==it.v.id&&actual(x.v)&&x.v.status==='STOPPED_AT'&&x.v.stopId===it.v.stopId&&
          wallNow-x.v.updated<LIVE_BOARDING_MAX_AGE&&Math.abs(x.d-it.d)<20))continue;
        if(selected.some(a=>Math.abs(a.d-it.d)<(trainLength(a.v.route)+trainLength(it.v.route))*.5+14))continue;
        selected.push(it);
        if(selected.length>=2)break;
      }
      for(const [id,item] of this.active){
        if(Math.abs(item.d-eyeD)>platformMotionEnvelope(item.v.route,70).clear+190){
          this.remove(id);
        }else if(item.v.isScheduled&&item.missing&&item.speed<=.05){
          // Timetable end. No mapped movement after the last station.
          this.remove(id);
        }
      }
      for(const {v,other,d} of selected){
        if(v.status==='STOPPED_AT'&&actual(v)&&wallNow-v.updated<LIVE_BOARDING_MAX_AGE){
          for(const [id,item] of this.active){
            if(id!==v.id&&v.stopId&&v.stopId===item.v.stopId&&v.updated>item.v.updated&&
               (item.missing||wallNow-item.v.updated>=LIVE_BOARDING_MAX_AGE)&&
               Math.abs(item.d-d)<20)this.remove(id);
          }
        }
        if(this.active.has(v.id)||this.active.size>=2)continue;
        const {approach}=platformMotionEnvelope(v.route,85);
        let drawAt=d;
        const stopIndex=other.stops.findIndex(q=>q.id===v.stopId);
        // Keep the train outside the immediate platform footprint at the
        // moment of its first fix, but never invent a run-in before a terminus.
        if(actual(v)&&!seed&&stopIndex!==0&&d<eyeD+approach&&d>eyeD-approach*.45){
          drawAt=Math.max(d,eyeD+approach);
          for(const it of this.active.values()){
            if(it.d<drawAt+160){
              drawAt=Math.max(drawAt,it.d+(trainLength(it.v.route)+trainLength(v.route))*.50+14);
            }
          }
        }
        if([...this.active.values()].some(a=>Math.abs(a.d-drawAt)<(trainLength(a.v.route)+trainLength(v.route))*.5+14))continue;
        this.active.set(v.id,{d:drawAt,measured:d,nativeMark:v.d,v,other,speed:0,seed,
          train:this.build(scene,other,v,true)});
      }
    }
    const nearby=[];
    this.right.set(1,0,0).applyQuaternion(camera.quaternion);
    for(const [id,item] of this.active){
      let actualSpeed,dByClock;
      if(item.v.isScheduled&&item.v.schedule&&Number.isFinite(scheduleNow)){
        const pose=scheduledPose(item.other,item.v.schedule,scheduleNow);
        const projection=opposingProjection(run,item.other,alignment,pose,eyeD,eye,
          {stacked:this.stacked(item.other,eyeD,pose.d)});
        if(!projection){this.remove(id);continue}
        item.d=projection.d;item.nativeMark=dByClock=pose.d;
        actualSpeed=pose.speed;
        item.door=pose.door;
        item.side=pose.stop.side??1;
      }else{
        const report=item.v,age=actual(report)?wallNow-report.updated:0;
        const stop=item.other.stops.find(s=>s.id===report.stopId);
        const stopped=report.status==='STOPPED_AT';
        const observedStop=!item.missing&&stopped&&Boolean(stop)&&
          Math.abs(stop.d-report.d)<45&&age<LIVE_BOARDING_MAX_AGE;
        const held=item.door>0;
        if(stopped&&stop&&item.side==null)item.side=stop.side??1;
        const mark=observedStop?stop.d:report.d;
        if(item.lastMark!==mark||Math.abs(eyeD-(item.lastEye??Infinity))>46){
          const measured=opposingProjection(run,item.other,alignment,{d:mark},eyeD,eye,
            {stacked:this.stacked(item.other,eyeD,mark)})?.d;
          if(measured!=null){item.measured=measured;item.nativeMark=mark;}
          item.lastMark=mark;item.lastEye=eyeD;
        }
        let target=item.measured-(observedStop||stopped?0:clamp(report.speed??0,0,22)*clamp(age,0,14));
        for(const [otherId,q] of this.active){
          if(otherId!==id&&q.d<=item.d)target=Math.max(target,q.d+(trainLength(q.v.route)+trainLength(report.route))*.50+14);
        }
        const docked=observedStop&&Math.abs(item.d-item.measured)<.065&&item.speed<.11;
        if(docked)item.side=stop.side??1;
        if(item.door==null)item.door=Number(item.seed&&docked);
        item.door=clamp(item.door+dt*(docked?.70:-.56),0,1);
        if(held||item.door>0){
          item.speed=0;
        }else if(!item.missing&&age<LIVE_BOARDING_MAX_AGE&&item.d-target>.009){
          // Positive chainage is opposite the parallel train's travel.
          const ahead={d:-item.d,speed:item.speed};
          const {limit}=platformMotionEnvelope(report.route);
          rollForward(ahead,-target,dt,limit,{stopAt:-target,observedStop});
          item.d=-ahead.d;item.speed=ahead.speed;
        }else item.speed=0;
        actualSpeed=item.speed;
      }
      // Remain in that track frame for the life of the consist so changing
      // distance to the station does not swap the model up/down a deck.
      const stack=item.stack??=this.stackFrame(item);
      const nativeStop=stack?.kenmoreFitted&&item.other.stops.find(q=>q.parentId===KENMORE&&Math.abs(q.d-(dByClock??item.nativeMark))<.021);
      const berth=nativeStop&&stack.path.stops.find(q=>q.id===nativeStop.id)?.d;
      const d=stack?(dByClock!=null?(Number.isFinite(berth)?berth:stack.fromNative(dByClock)):
        (Number.isFinite(berth)?berth:stack.fromNative(item.nativeMark))+item.measured-item.d):item.d;
      const renderFrame=stack??frame,direction=stack?1:-1;
      this.animate(item.train,renderFrame,direction,d,{speed:actualSpeed,door:item.door,side:item.side,time,night,view:'exterior'});
      const v=renderFrame.point(d,stack?0:-frame.spacing(item.d),1.8).sub(eye);
      const distance=v.length(),pan=v.normalize().dot(this.right);
      nearby.push({id,route:item.v.route,variant:item.train.fleet,speed:actualSpeed,distance,pan,
        radialVelocity:Math.sign(eyeD-item.d)*(actualSpeed+speed)});
    }
    return nearby;
  }
}
