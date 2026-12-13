import {Vector3} from 'three';
import {createConsist,animateTrain} from './consists.js';
import {railTrace,clamp} from './geometry.js';
import {lineOf} from './service.js';
import {LIVE_MAX_AGE_SECONDS} from './transit.js';

const trainLength=route=>({Red:130,Orange:120,Blue:90,Mattapan:15}[route]??47);
const actual=v=>!v.manual&&!v.isScheduled;
const sourceMatches=(v,source)=>source==='live'?actual(v):source==='schedule'?v.isScheduled&&!v.manual:!v.manual;
const fresh=(v,now)=>!actual(v)||Number.isFinite(v.updated)&&v.updated<=now+30&&now-v.updated<=LIVE_MAX_AGE_SECONDS;

export function opposingProjection(run,other,alignment,v,eyeD,eye){
  const frame=run.frame, pos=railTrace(other,alignment).at(v.d);
  if(Math.abs(pos.x-eye.x)+Math.abs(pos.z-eye.z)>920)return null;
  let closest=70,d=eyeD;
  for(let probe=Math.max(-65,eyeD-410);probe<=Math.min(run.path.length+65,eyeD+600);probe+=7){
    const t=frame.point(probe),dist=Math.hypot(t.x-pos.x,t.z-pos.z);
    if(dist<closest){closest=dist;d=probe;}
  }
  const yaw=frame.yaw(d);
  if(closest>=20||Math.cos(yaw+pos.yaw)>=-.67)return null;
  const local=frame.point(d);
  const dx=pos.x-local.x,dz=pos.z-local.z;
  const side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
  d+=-dx*Math.sin(yaw)-dz*Math.cos(yaw);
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
    source=this.run.live?'live':null,wallNow=Date.now()/1000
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
      let actualSpeed=clamp(item.v.speed??0,0,24);
      if(item.v.status==='STOPPED_AT'||actual(item.v)&&wallNow-item.v.updated>14)actualSpeed=0;
      item.d-=actualSpeed*dt;item.measured-=actualSpeed*dt;
      item.d+=clamp(item.measured-item.d,-dt*4.4,dt*4.4);
      const stop=item.other.stops.find(s=>s.id===item.v.stopId);
      const door=Number(item.v.status==='STOPPED_AT'&&Boolean(stop)&&
        (!actual(item.v)||wallNow-item.v.updated<=45));
      this.animate(item.train,frame,-1,item.d,{speed:actualSpeed,door,side:stop?.side??1,time,night,view:'exterior'});
      const v=frame.point(item.d,-frame.spacing(item.d),1.8).sub(eye);
      const distance=v.length(),pan=v.normalize().dot(this.right);
      nearby.push({id,route:item.v.route,variant:item.train.fleet,speed:actualSpeed,distance,pan,
        radialVelocity:Math.sign(eyeD-item.d)*(actualSpeed+speed)});
    }
    return nearby;
  }
}
