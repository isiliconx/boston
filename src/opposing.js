import {Vector3} from 'three';
import {createConsist,animateTrain} from './consists.js';
import {railTrace,clamp} from './geometry.js';
import {lineOf} from './service.js';
import {LIVE_MAX_AGE_SECONDS,scheduledPose} from './transit.js';

const trainLength=route=>({Red:130,Orange:120,Blue:90,Mattapan:15}[route]??47);
const actual=v=>!v.manual&&!v.isScheduled;
const sourceMatches=(v,source)=>source==='live'?actual(v):source==='schedule'?v.isScheduled&&!v.manual:!v.manual;
const fresh=(v,now)=>!actual(v)||Number.isFinite(v.updated)&&v.updated<=now+30&&now-v.updated<=LIVE_MAX_AGE_SECONDS;

export function opposingProjection(run,other,alignment,v,eyeD,eye){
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
  if(closest>=20||Math.cos(yaw+pos.yaw)>=-.67)return null;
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
     (side>-.9||Math.abs(side+frame.spacing(d))>12))return null;
  return {d,side};
}

export class Opposing{
  constructor(scene,run,network,alignment,{build=createConsist,animate=animateTrain}={}){
    Object.assign(this,{scene,run,alignment,build,animate});
    this.paths=new Map(network.paths.map(p=>[p.id,p]));
    this.active=new Map();this.refreshAt=-Infinity;this.lastTime=-Infinity;
    this.frame=null;this.right=new Vector3();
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
      this.dispose();this.refreshAt=-Infinity;this.frame=frame;
    }
    const dt=Number.isFinite(this.lastTime)?clamp(time-this.lastTime,0,.5):0;
    this.lastTime=time;
    const excluded=new Set([run.vehicle?.id,...excludedIds]);
    const published=new Map(fleet.filter(v=>v?.id&&!excluded.has(v.id)&&sourceMatches(v,source)&&fresh(v,wallNow))
      .map(v=>[v.id,v]));
    // Remove stale, vanished or now player-controlled items immediately,
    // independently of the less frequent spatial culling pass.
    for(const [id,a] of this.active){
      const v=published.get(id);
      if(!v||v.pathId!==a.v.pathId||v.tripId&&a.v.tripId&&v.tripId!==a.v.tripId)this.remove(id);
      else a.v=v; // Never let culling delay a door/stop observation.
    }
    if(time>=this.refreshAt||this.source!==source||Math.abs(eyeD-(this.eyeD??Infinity))>72){
      this.refreshAt=time+1.15;this.eyeD=eyeD;this.source=source;
      const options=[];
      for(const v of published.values()){
        if(v.direction===p.direction||lineOf(v.route)!==lineOf(p.route))continue;
        const other=this.paths.get(v.pathId);
        if(!other)continue;
        const approach=opposingProjection(run,other,alignment,v,eyeD,eye);
        if(approach)options.push({v,other,d:approach.d});
      }
      options.sort((a,b)=>Math.abs(a.d-eyeD)-Math.abs(b.d-eyeD)||a.v.id.localeCompare(b.v.id));
      const selected=[];
      for(const it of options){
        if(selected.some(a=>Math.abs(a.d-it.d)<(trainLength(a.v.route)+trainLength(it.v.route))*.5+14))continue;
        selected.push(it);
        if(selected.length>=2)break;
      }
      for(const id of this.active.keys())if(!selected.some(x=>x.v.id===id))this.remove(id);
      for(const {v,other,d} of selected){
        if(!this.active.has(v.id)){
          this.active.set(v.id,{d,measured:d,v,other,train:this.build(scene,other,v,true)});
        }else{
          const a=this.active.get(v.id);
          a.v=v;a.other=other;a.measured=d;
        }
      }
    }
    const nearby=[];
    this.right.set(1,0,0).applyQuaternion(camera.quaternion);
    for(const [id,item] of this.active){
      let actualSpeed;
      if(item.v.isScheduled&&item.v.schedule&&Number.isFinite(scheduleNow)){
        const pose=scheduledPose(item.other,item.v.schedule,scheduleNow);
        const projection=opposingProjection(run,item.other,alignment,pose,eyeD,eye);
        if(!projection){this.remove(id);continue}
        item.d=projection.d;
        actualSpeed=pose.speed;
        item.door=pose.door;
        item.side=pose.stop.side??1;
      }else{
        const report=item.v,age=actual(report)?wallNow-report.updated:0;
        const stop=item.other.stops.find(s=>s.id===report.stopId);
        const stopped=report.status==='STOPPED_AT',opening=stopped&&Boolean(stop)&&age<=45;
        // A stop report is not a door sensor. Animate a plausible slide and
        // retain the previous platform side until the last leaf seats.
        if(opening||item.side==null)item.side=stop?.side??1;
        const wasOpen=item.door>0;
        item.door=item.door==null?Number(opening):clamp(item.door+dt*(opening?.70:-.56),0,1);
        if(wasOpen&&!opening)item.releasing=true;
        const estimated=stopped||age>14?0:clamp(report.speed??0,0,24);
        item.measured-=estimated*dt;
        const error=clamp(item.d-item.measured-estimated*dt,-dt*4.4,dt*4.4);
        const requested=estimated+(dt>0?error/dt:0);
        actualSpeed=0;
        if(!stopped&&!wasOpen&&age<=14){
          actualSpeed=item.releasing?clamp(requested,0,(item.speed||0)+dt*1.2):Math.max(0,requested);
          if(actualSpeed>=requested)item.releasing=false;
          item.d-=actualSpeed*dt;
        }
        item.speed=actualSpeed;
      }
      this.animate(item.train,frame,-1,item.d,{speed:actualSpeed,door:item.door,side:item.side,time,night,view:'exterior'});
      const v=frame.point(item.d,-frame.spacing(item.d),1.8).sub(eye);
      const distance=v.length(),pan=v.normalize().dot(this.right);
      nearby.push({id,route:item.v.route,variant:item.train.fleet,speed:actualSpeed,distance,pan,
        radialVelocity:Math.sign(eyeD-item.d)*(actualSpeed+speed)});
    }
    return nearby;
  }
}
