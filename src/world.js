import {createOptics} from './optics.js';
import {sunDirection} from './sky-boston.js';
import {createBridgeTraffic} from './bridge-traffic.js';
import {createCommuters} from './commuters.js';
import * as T from 'three';
import {createTrain} from './train.js';
import {createCity} from './city.js';
import {Atmosphere} from './atmosphere.js';
import {RailScene,overhead} from './railworks.js';
import {stationHalfLength} from './station.js';
import {project,unproject,sectionAt,nearestStop,railTrace,clamp,mix,smooth,tau} from './geometry.js';
import {trainLabel,lineOf} from './service.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=V(0,1,0),Z=V(0,0,-1),offset=new T.Quaternion(),rot=new T.Euler(0,0,0,'YXZ');
const tunnelAmount=(p,d)=>{
  const s=sectionAt(p,d);
  if(s.type!=='tunnel')return 0;
  return smooth(-1,38,Math.min(s.start===0?1e3:d-s.start,s.end>=p.length-.1?1e3:s.end-d));
};
function animateTrain(train,frame,direction,d,state){
  const angles=[];
  let z=train.total*.5;
  for(const car of train.cars){
    const a=d+direction*(z-car.length*.5);z-=car.length;
    const g=car.group,other=direction<0;
    if(!other)g.visible=!(state.view==='cab'&&car!==train.cars[0]);
    const h=frame(a),wheelbase=car.profile.wheelbase||car.length*.32;
    const at=t=>frame.point(t,other?-frame.spacing(t):0);
    const f=at(a+direction*wheelbase),b=at(a-direction*wheelbase);
    const q=new T.Quaternion().setFromEuler(rot.set(
      Math.atan2(f.y-b.y,Math.hypot(f.x-b.x,f.z-b.z)),
      Math.atan2(b.x-f.x,b.z-f.z),0,'YXZ'));
    g.quaternion.copy(q);
    const center=at(a);
    if(car.sections.length){
      g.position.copy(center);
      const arm=car.length*.25;
      angles.push(frame.yaw(a+direction*arm)-frame.yaw(a-direction*arm));
    }else{
      g.position.copy(f).lerp(b,.5);
      angles.push(0);
    }
    g.rotateZ(Math.sin(state.time*2.22+z*.26)*.002*clamp(state.speed/14,0,1));
    if(car.shadow)car.shadow.visible=true;
  }
  train.update({...state,articulation:angles,overhead:overhead(frame.path,d)});
}
function createConsist(scene,path,vehicle,low=false){
  const label=vehicle.carriages?.length?vehicle.carriages.join('-'):trainLabel(vehicle);
  const train=createTrain({route:path.route,headsign:vehicle.headsign||path.headsign,label,
    variant:{detail:low?'low':'high',fleet:vehicle.fleet||undefined}});
  train.total=train.cars.reduce((n,c)=>n+c.length,0);
  for(const car of train.cars){
    scene.add(car.group);
    car.group.traverse(o=>{
      if(!o.isMesh)return;
      o.receiveShadow=true;
      o.castShadow=!low&&!o.material.transparent&&o.material.opacity>.9;
    });
  }
  return train;
}
class Opposing{
  constructor(scene,run,network,alignment){this.alignment=alignment;this.scene=scene;this.run=run;this.network=network;this.active=new Map();this.refreshAt=-1}
  dispose(){for(const x of this.active.values())x.train.dispose();this.active.clear()}
  update(fleet,eye,night,view,camera){
    const {run,scene}=this,p=run.path,frame=run.frame;
    if(run.clock>this.refreshAt){
      this.refreshAt=run.clock+1.5;
      const candidate=[];
      for(const v of fleet){
        if(v.id===run.vehicle.id||v.direction===p.direction||lineOf(v.route)!==lineOf(p.route))continue;
        const other=this.network.paths.find(path=>path.id===v.pathId);
        if(!other)continue;
        const pos=railTrace(other,this.alignment).at(v.d);
        if(Math.abs(pos.x-eye.x)+Math.abs(pos.z-eye.z)>830)continue;
        let closest=70,d=0;
        for(let probe=Math.max(0,run.d-350);probe<=Math.min(p.length,run.d+580);probe+=7){
          const t=frame.point(probe),dist=Math.hypot(t.x-pos.x,t.z-pos.z);
          if(dist<closest){closest=dist;d=probe}
        }
        if(closest<18&&Math.cos(frame.yaw(d)+pos.yaw)<-.65){
          const local=frame.point(d);
          d+=(pos.x-local.x)*-Math.sin(frame.yaw(d))+(pos.z-local.z)*-Math.cos(frame.yaw(d));
          candidate.push({v,d,other});
        }
      }
      const order=candidate.sort((a,b)=>Math.abs(a.d-run.d)-Math.abs(b.d-run.d)).slice(0,2);
      for(const [id,entry]of this.active)if(!order.some(x=>x.v.id===id)){entry.train.dispose();this.active.delete(id)}
      for(const {v,d,other}of order){
        if(!this.active.has(v.id))this.active.set(v.id,{d,train:createConsist(scene,other,v,true)});
        const item=this.active.get(v.id);item.v=v;item.measured=d;
        item.speed=clamp(v.speed??(v.status==='STOPPED_AT'?0:9),0,24);
      }
    }
    const near=[];
    for(const [id,it]of this.active){
      const dt=clamp(run.clock-(it.last??run.clock),0,.5);
      it.last=run.clock;
      it.d-=it.speed*dt;
      it.measured-=it.speed*dt;
      it.d+=clamp(it.measured-it.d,-dt*4,dt*4);
      animateTrain(it.train,frame,-1,it.d,{speed:it.speed,door:it.v.status==='STOPPED_AT'?1:0,side:1,time:run.clock,night,view:'exterior'});
      const v=frame.point(it.d,-frame.spacing(it.d),1.8).sub(eye);
      const distance=v.length();
      const pan=v.normalize().dot(V(1,0,0).applyQuaternion(camera.quaternion));
      near.push({id,route:it.v.route,variant:it.train.fleet,speed:it.speed,distance,pan,radialVelocity:Math.sign(run.d-it.d)*(it.speed+run.speed)});
    }
    return near;
  }
}

export class World{
  constructor({canvas,run,network,data,sky,quality='medium',reduced=false}){
    this.canvas=canvas;this.run=run;this.network=network;this.quality=quality;this.reduced=reduced;
    const scene=this.scene=new T.Scene(),frame=run.frame;
    const context=canvas.getContext('webgl2',{antialias:quality!=='low',alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
    if(!context)throw new Error('WebGL 2 is not available. Enable graphics acceleration or use a newer browser.');
    context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL,false);
    context.pixelStorei(context.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    this.renderer=new T.WebGLRenderer({canvas,context,antialias:quality!=='low',alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.info.autoReset=false;this.optics=createOptics(this.renderer,quality);
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.camera=new T.PerspectiveCamera(67,1,.042,9400);
    this.atmo=new Atmosphere(scene,this.renderer,sky,quality);
    this.train=createConsist(scene,run.path,run.vehicle);
    this.rail=new RailScene(scene,run.path,frame,quality);
    this.bridge=createBridgeTraffic({scene,path:run.path,frame,quality});
    this.commuters=createCommuters({train:this.train,run,quality});
    this.city=createCity({scene,data,path:run.path,frame,project,unproject});
    this.opposing=new Opposing(scene,run,network,data.alignment);
    this._rendered=false;this.setView(run.mode==='drive'?'cab':'passenger');
    this.resolution=this.quality==='low'?.84:1;this.resize();this.bindInputs();
  }
  setQuality(next){
    if(next===this.quality)return;
    this.quality=next;
    this.optics?.dispose();this.optics=createOptics(this.renderer,next);
    this.atmo.useQuality(next);this.resolution=next==='low'?.80:1;
    this.resize();
  }
  setView(view){
    this.view=view;
    this.pan=0;this.tilt=0;this.zoom=1;
    this.orbitYaw=.62;this.orbitPitch=.19;this.orbitRadius=14.7;this.orbitAlong=0;this.orbitTargetY=1.82;
    this.walk=0;this.walkGoal=0;this.side=0;this.carIndex=0;this.tracksideD=null;
    this.windowSide=0;
    this.resize();
  }
  resize(){
    const canvas=this.canvas,quality=this.quality;
    const pixelRatio=Math.min(devicePixelRatio,quality==='high'?1.85:quality==='low'?1:1.36)*this.resolution;
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    const r=Math.min(pixelRatio,Math.sqrt((quality==='high'?3300000:quality==='low'?790000:1900000)/(w*h)));
    this.renderer.setPixelRatio(r);this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  }
  bindInputs(){
    const c=this.canvas,ptrs=new Map();
    const signal=(this.inputAbort=new AbortController()).signal;
    const gap=()=>{const [a,b]=ptrs.values();return Math.hypot(a.x-b.x,a.y-b.y)};
    c.addEventListener('pointerdown',e=>{
      ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});c.setPointerCapture(e.pointerId);c.classList.add('dragging')
    },{signal});
    c.addEventListener('pointermove',e=>{
      const p=ptrs.get(e.pointerId);if(!p)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      const prev=ptrs.size===2?gap():0;
      ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(ptrs.size===2){this.scale(prev/Math.max(5,gap()));return}
      this.look(dx,dy);
    },{signal});
    const end=e=>{ptrs.delete(e.pointerId);if(!ptrs.size)c.classList.remove('dragging')};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(type,end,{signal});
    c.addEventListener('wheel',e=>{e.preventDefault();this.scale(Math.exp(clamp(e.deltaY,-130,130)*.0014))},{passive:false,signal});
    c.addEventListener('dblclick',()=>this.setView(this.view),{signal});
    window.addEventListener('resize',()=>this.resize(),{signal});
  }
  look(dx,dy){
    if(this.view==='exterior'){
      this.orbitYaw-=dx*.006;this.orbitPitch=clamp(this.orbitPitch+dy*.005,-.067,1.14);
    }else{
      this.pan-=dx*.0041*this.zoom;this.tilt=clamp(this.tilt-dy*.0041*this.zoom,-1.18,1.11);
      if(this.view==='cab')this.pan=clamp(this.pan,-1.48,1.48);
    }
  }
  scale(k){
    if(this.view==='exterior')this.orbitRadius=clamp(this.orbitRadius*k,3.25,75);
    else this.zoom=clamp(this.zoom*k,.49,1.2);
  }
  cameraPose(){
    const {camera,run,train,view}=this,frame=run.frame;
    const roll=this.reduced?0:clamp(run.speed/14,0,1);
    const car=train.cars[0],g=car.group;
    const cabD=run.d+train.total*.5,front=frame.point(cabD),look=frame.point(cabD+30);
    const cabinD=cabD-car.length*.5-(view==='exterior'?this.orbitAlong:0);
    const s=run.path.stops[nearestStop(run.path,cabinD)],ds=Math.abs(s.d-cabinD),hlen=stationHalfLength(run.path.route,s);
    const platform=1-smooth(hlen-6,hlen+15,ds);
    let eyeD=cabinD,fov=61;
    if(view==='passenger'||view==='cab'){
      const passenger=view==='passenger';
      const local=passenger?train.passenger.clone():train.cab.clone();
      if(passenger){
        const delta=this.walkGoal-this.walk;
        const stamp=performance.now(),dt=Math.min(.15,(stamp-(this.walkStamp??stamp-16))/1000);
        this.walk+=this.reduced?delta:clamp(delta,-2*dt,2*dt);this.walkStamp=stamp;
        local.z=clamp(local.z+this.walk,-car.length*.5+2.4,car.length*.5-2.4);
        // Follow the short ramp into the high-floor area of Type 8/9 cars.
        const model=car.profile.id;
        if(model==='type8'||model==='type9'){
          const step=model==='type8'?6.25:6.62;
          local.y+=(model==='type8'?.44:.28)*smooth(step-.47,step+.47,Math.abs(local.z));
        }
        local.x+=this.side;
      }
      const half=car.sections.length?car.sections[Number(local.z>0)]:null;
      if(half)local.applyQuaternion(half.quaternion);
      camera.position.copy(local).applyQuaternion(g.quaternion).add(g.position);
      camera.position.y+=roll*(Math.sin(run.d*.684)*.004+Math.cos(run.d*.92)*.003);
      camera.quaternion.copy(g.quaternion);
      if(half)camera.quaternion.multiply(half.quaternion);
      rot.set((passenger?-.082:-.097)+this.tilt+Math.sin(run.clock*2.3)*.001*roll,this.pan,Math.sin(run.d*.112)*.0026*roll,'YXZ');
      camera.quaternion.multiply(offset.setFromEuler(rot));
      eyeD=cabinD-local.z;
      fov=passenger?68:66;
    }else if(view==='trackside'){
      if(this.tracksideD===null||run.d>this.tracksideD+train.total*.5+18){
        const stopD=run.stop.d;
        this.tracksideD=run.remaining<135?stopD+Math.min(hlen-5,train.total*.5+4):cabD+73;
      }
      const d=this.tracksideD,under=sectionAt(run.path,d).type==='tunnel';
      const onStation=Math.abs(d-run.stop.d)<hlen;
      const x=onStation?(run.stop.side<0?-2.22:2.28):under?1.78:3.08;
      camera.position.copy(frame.point(d,x,onStation?(run.light?1.9:2.73):under?1.94:1.71));
      camera.lookAt(frame.point(clamp(d-5,run.d-train.total*.4,cabD-1),0,1.82));
      camera.quaternion.multiply(offset.setFromEuler(rot.set(this.tilt,this.pan,0,'YXZ')));
      eyeD=d;fov=52;
    }else{
      const targetD=cabD-Math.min(4.53,car.length*.3)-this.orbitAlong;
      const center=frame.point(targetD,0,this.orbitTargetY);
      const under=tunnelAmount(run.path,targetD);
      const lock=under*(1-platform);
      const radius=mix(this.orbitRadius,Math.max(8,Math.min(this.orbitRadius,24)),lock);
      let yaw=this.orbitYaw;
      const lateral=radius*Math.cos(this.orbitPitch)*Math.sin(yaw);
      let side=clamp(lateral,-mix(85,1.64,lock),mix(85,1.64,lock));
      if(under>.4&&platform>.25){
        const dir=s.side<0?-1:1;
        side=clamp(side,dir<0?-3.63:-1.58,dir>0?3.18:1.58);
        if(Math.abs(Math.sin(yaw))>.2)side=dir*Math.abs(side);
      }
      const dist=radius*Math.cos(this.orbitPitch)*Math.cos(yaw);
      let along=mix(dist,Math.sign(dist||1)*Math.max(7,Math.abs(dist)),lock);
      if(under>.1&&along<0){
        // In a bore, avoid placing the orbiting eye inside the following cars.
        along=Math.abs(along);side*=-1;
      }
      eyeD=targetD+along;
      const h=clamp(1.87+radius*Math.sin(this.orbitPitch),.57,mix(84,4.04,under));
      camera.position.copy(frame.point(eyeD,side,h));camera.lookAt(center);
      fov=54;
    }
    const mod=this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight)<.9?1.15:1;
    fov=clamp(fov*mod*this.zoom,25,95);
    if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
    return {lead:front,front:look,eyeD,platform};
  }
  render({hour=15.1,weather='clear',fleet=[],calendar,skipDraw=false}={}){
    const {run,train,scene,camera,atmo,city,renderer,rail,view}=this;
    const solarPosition=sunDirection(hour,calendar),night=solarPosition.night;
    animateTrain(train,run.frame,1,run.d,{door:run.door,side:run.side,speed:run.speed,
      time:run.clock,night,view,wet:weather==='rain'?1-tunnelAmount(run.path,run.d):0,throttle:run.lever/4});
    this.commuters.update({view,night,time:run.clock,door:run.door,station:run.stop});
    const pose=this.cameraPose(),tunnel=tunnelAmount(run.path,pose.eyeD);
    const {wet}=atmo.update({...pose,eye:camera.position,hour,weather,clock:run.clock,tunnel,view,solarPosition});
    rail.update(run.d,night,wet,run.clock,!this._rendered);
    this.bridge.update({d:run.d,night,wet,time:run.clock});
    city.update({position:camera.position,d:pose.eyeD,time:run.clock,night,wet,quality:this.quality});
    const nearby=this.opposing.update(fleet,camera.position,night,view,camera);
    if(!skipDraw){
      // The shoreline pass must happen before binding the multisampled main
      // framebuffer. Never change targets mid-opaque-pass.
      city.prepass?.(renderer,camera);
      renderer.info.reset();
      if(this.optics&&this.quality!=='low'&&!this.ungraded)this.optics.draw(scene,camera,tunnel,night);
      else renderer.render(scene,camera);
      this._rendered=true;
    }
    this.audioInfo={tunnel,wet:wet*(1-tunnel),nearby};
    run.wet=this.audioInfo.wet;
    return this.audioInfo;
  }
  stats(){
    const r=this.renderer.info;
    return {calls:r.render.calls,triangles:r.render.triangles,textures:r.memory.textures,geometries:r.memory.geometries,programs:r.programs?.length,tiles:this.city.stats?.()};
  }
  dispose(){
    this.inputAbort.abort();
    this.bridge.dispose();this.commuters.dispose();this.rail.dispose();this.train.dispose();this.city.dispose();this.opposing.dispose();this.atmo.dispose();
    this.optics?.dispose();this.scene.clear();this.renderer.resetState();this.renderer.dispose();
  }
}
