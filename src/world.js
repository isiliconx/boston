import {canPrepare,queuePrograms,finishPrograms} from './program-prep.js';
import {doorwayField,speakerField} from './cabin-ear.js';
import {drawingSize} from './drawing-size.js';
import {PeopleFrustum} from './skin-budget.js';
import {WindowReflection} from './rail-glass.js';
import {createPlatformSigns} from './platform-signs.js';
import {createOptics} from './optics.js';
import {sunDirection} from './sky-boston.js';
import {createBridgeTraffic} from './bridge-traffic.js';
import {createCommuters} from './commuters.js';
import * as T from 'three';
import {Traveler,carCenter,walkingFloor} from './walking.js';
import {createCabinet} from './cabinet.js';
import {Driver} from './driver.js';
import {createConsist,animateTrain} from './consists.js';
import {Opposing} from './opposing.js';
import {createPlatformPeople} from './platform-people.js';
import {createCity} from './city.js';
import {Atmosphere} from './atmosphere.js';
import {RailScene} from './railworks.js';
import {passageAcoustics} from './passage-acoustics.js';
import {murmurField} from './murmur-field.js';
import {stationHalfLength,platformNavigation} from './station.js';
import {project,unproject,sectionAt,nearestStop,clamp,mix,smooth} from './geometry.js';

const activeDoorAtRoad=(run,incoming)=>incoming?incoming.info.door>.025:run.door>.025;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const offset=new T.Quaternion(),rot=new T.Euler(0,0,0,'YXZ');
const tunnelAmount=(p,d)=>{
  const s=sectionAt(p,d);
  if(s.type!=='tunnel')return 0;
  return smooth(-1,38,Math.min(s.start===0?1e3:d-s.start,s.end>=p.length-.1?1e3:s.end-d));
};
export class World{
  constructor({canvas,run,network,data,sky,quality='medium',reduced=false,openingCam=null}){
    this.canvas=canvas;this.run=run;this.network=network;this.quality=quality;this.reduced=reduced;
    const scene=this.scene=new T.Scene(),frame=run.frame;
    const context=canvas.getContext('webgl2',{antialias:quality!=='low',alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
    if(!context)throw new Error('WebGL 2 is not available. Enable graphics acceleration or use a newer browser.');
    context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL,false);
    context.pixelStorei(context.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    this.renderer=new T.WebGLRenderer({canvas,context,antialias:quality!=='low',alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.windowMirror=new WindowReflection(this.renderer);this.peopleFrustum=new PeopleFrustum();
    this.renderer.info.autoReset=false;this.optics=createOptics(this.renderer,quality);
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.camera=new T.PerspectiveCamera(67,1,.042,9400);
    this.atmo=new Atmosphere(scene,this.renderer,sky,quality);
    this.data=data;this.walker=new Traveler();this.stopNav=new Map();
    this.train=createConsist(scene,run.path,run.vehicle,false,quality);
    this.cabinet=createCabinet(this.train,run);
    this.rail=new RailScene(scene,run.path,frame,quality);
    this.bridge=createBridgeTraffic({scene,path:run.path,frame,quality});
    this.commuters=createCommuters({train:this.train,run,quality,openingCam,crowdTime:run.crowdTime});
    this.platformSigns=createPlatformSigns({scene,run,quality});
    this.platformPeople=createPlatformPeople({scene,run,train:this.train,quality,commuters:this.commuters});
    this.city=createCity({scene,data,path:run.path,frame,project,unproject});
    this.opposing=new Opposing(scene,run,network,data.alignment);
    this._rendered=false;this.setView(run.mode==='drive'?'cab':'passenger');
    this.resolution=this.quality==='low'?.84:1;this.resize();this.bindInputs();
  }
  get driver(){return this.cabinet.driver}
  preparePrograms(scene=this.scene,root=scene){
    return queuePrograms(this.renderer,scene,this.camera,this.optics?.linearTarget??null,root);
  }
  async prepareOpening(active,progress){
    if(!canPrepare(this.renderer))return;
    const {scene,camera,view,walker,train,quality}=this;
    const car=view==='passenger'&&!walker.outside&&!walker.cross?train.cars[this.carIndex]:null;
    // The reflected carriage has no station lamps. Queue that lighting
    // variant on its actual target before the scene. A frustum-only
    // warm-up stutters when the passenger walks out onto the platform.
    const mirror=this.windowMirror.queueOpening(scene,camera,car,quality,target=>
      queuePrograms(this.renderer,scene,camera,target,car.group));
    const jobs=[...mirror,...this.preparePrograms()];
    await finishPrograms(jobs,()=>active()&&!this.renderer.getContext().isContextLost(),progress);
  }
  stationNav(stop){
    if(!stop)return null;
    if(!this.stopNav.has(stop)){
      const {frame,path}=this.run;
      const nav=platformNavigation({route:path.route,stop,type:sectionAt(path,stop.d).type,frame});
      this.stopNav.set(stop,nav);
    }
    return this.stopNav.get(stop);
  }
  discardDeparted(){
    if(this.departedDisposed)return;
    // The arriving vehicle uses a complete, independently numbered consist.
    // Once out of sight the old one must not keep two sets of rolling stock
    // in VRAM. Platform walkers remain owned by the station until transfer.
    for(const car of this.train.cars)car.group.visible=false;
    this.departedDisposed=true;this.cabinet.dispose();this.train.dispose();
  }
  setIncoming(info){
    const valid=info?.visible&&info.path&&info.vehicle;
    const key=valid?info.vehicle.id+'/'+info.path.id:null;
    if(this.incoming&&key!==this.incoming.key){
      this.platformPeople.releaseConsist?.(this.incoming.train);
      this.incoming.people.dispose();this.incoming.train.dispose();this.incoming=null;
    }
    if(!key)return;
    if(!this.incoming){
      const train=createConsist(this.scene,info.path,info.vehicle,false,this.quality);
      // Cast seats before the player can see through the arriving windows.
      // The station exchange separately owns people at the threshold.
      const source={vehicle:info.vehicle,path:info.path,stop:this.walker.station,d:info.d,speed:info.speed,
        live:info.mode==='live',serviceTime:info.crowdTime};
      const people=createCommuters({train,run:source,quality:this.quality,arriving:true});
      this.incoming={key,train,people,source};
    }
    this.incoming.info=info;
    Object.assign(this.incoming.source,{d:info.d,speed:info.speed,vehicle:info.vehicle,serviceTime:info.crowdTime,live:info.mode==='live'});
  }
  // Independently timed service at the far edge of a verified island.
  // Its cars move in their own metric track frame. The visible platform and
  // camera remain in the original frame through the entire crossing.
  setReturning(info,frame){
    const key=info?.visible&&info.path&&info.vehicle?info.vehicle.id+'/'+info.path.id:null;
    if(this.returning&&key!==this.returning.key){
      this.returning.people.dispose();this.returning.train.dispose();this.returning=null;
    }
    if(!key)return;
    if(!this.returning){
      const train=createConsist(this.scene,info.path,info.vehicle,false,this.quality);
      const source={vehicle:info.vehicle,path:frame.path,frame,d:info.d,speed:info.speed,stop:frame.path.stops[info.stopIndex],
        live:info.mode==='live',serviceTime:info.crowdTime};
      const people=createCommuters({train,run:source,quality:this.quality});
      this.returning={key,train,frame,people,source};
    }
    const item=this.returning;
    item.info=info;
    Object.assign(item.source,{d:info.d,speed:info.speed,vehicle:info.vehicle,serviceTime:info.crowdTime,live:info.mode==='live'});
  }
  boardReturning(){
    const far=this.returning;
    if(!far)throw new Error('Return train is no longer at this platform.');
    this.setIncoming(null);
    this.incoming=far;this.returning=null;
  }
  stagePlatform(walk){
    if(!walk?.target?.run||walk.back||walk.step<.8||!canPrepare(this.renderer))return;
    const {run}=walk.target;
    if(run.frame===this.run.frame)return;
    const rail=walk.stagedRail??=new RailScene(new T.Group(),run.path,run.frame,this.quality);
    const piece=rail.stageNext(run.d);
    if(piece)this.preparePrograms(this.scene,piece);
  }
  waitAt(run,staged=null){
    if(!run.platformOnly)throw new Error('A transfer needs an empty platform.');
    this.setIncoming(null);this.follow(run,true,staged);
  }
  follow(run,empty=false,staged=null){
    this.setReturning(null);
    if(!this.incoming&&!empty)throw new Error('No train is at this platform.');
    const {scene,data,quality,network}=this;
    const shared=run.frame===this.run.frame;
    const cabin=this.incoming?.people;
    const existing=empty?[]:this.platformPeople.takeOnboard?.(this.incoming.train);
    this.windowMirror.reset();this.platformSigns.dispose();this.opposing.dispose();this.platformPeople.dispose();this.commuters.dispose();
    this.cabinet.dispose();this.train.dispose();
    // An empty arrival deck has no hidden driving stock. The first arrival
    // becomes the actual train object only after the doorway crossing.
    this.train=empty?{cars:[],total:0,dispose(){}}:this.incoming.train;
    this.incoming=null;
    this.cabinet=empty?{driver:new Driver(run),dispose(){}}:createCabinet(this.train,run);
    this.run=run;this.stopNav.clear();
    if(!shared){
      const {path,frame}=run;
      const reuseGround=this.city.takeGround?.(this.camera.position);
      this.bridge.dispose();this.rail.dispose();this.city.dispose();
      if(staged&&staged.frame===frame&&staged.quality===quality){
        staged.attach(scene);this.rail=staged;
      }else{
        staged?.dispose();this.rail=new RailScene(scene,path,frame,quality);
      }
      this.bridge=createBridgeTraffic({scene,path,frame,quality});
      try{this.city=createCity({scene,data,path,frame,project,unproject,reuseGround})}
      catch(error){reuseGround?.dispose();throw error}
      this._rendered=false;
    }
    this.opposing=new Opposing(scene,run,network,data.alignment);
    if(cabin?.continueAboard){cabin.continueAboard(run,existing);this.commuters=cabin}
    else{
      cabin?.dispose();
      this.commuters=empty?{people:[],update(){},dispose(){}}:createCommuters({train:this.train,run,quality,existing});
    }
    this.platformSigns=createPlatformSigns({scene,run,quality});
    this.platformPeople=createPlatformPeople({scene,run,train:empty?null:this.train,quality,commuters:this.commuters});
    this.departedDisposed=empty;
    this.renderer.shadowMap.needsUpdate=true;
  }
  travelerPose(point){
    const {run}=this,frame=run.frame;
    if(point.place==='platform'){
      const {d,x,y}=point;
      return {position:frame.point(d,x,y+1.61),quaternion:offset.clone().setFromEuler(rot.set(0,frame.yaw(d),0,'YXZ')),d};
    }
    const {train,x,z}=point,car=train.cars[point.car],g=car.group;
    const position=V(x,(point.y??walkingFloor(car.profile,z))+1.61,z),quaternion=g.quaternion.clone();
    const half=car.sections[Number(z>0)];
    if(half){position.applyQuaternion(half.quaternion);quaternion.multiply(half.quaternion)}
    position.applyQuaternion(g.quaternion).add(g.position);
    if(Number.isFinite(point.islandYaw)){
      quaternion.setFromEuler(rot.set(0,point.islandYaw,0,'YXZ'));
      return {position,quaternion,d:point.islandD};
    }
    return {position,quaternion,d:carCenter(train,point.d,point.car)-z};
  }
  setQuality(next){
    if(next===this.quality)return;
    this.quality=next;
    this.optics?.dispose();this.optics=createOptics(this.renderer,next);
    this.atmo.useQuality(next);this.resolution=next==='low'?.80:1;
    this.resize();
  }
  setView(view){
    const wasOutside=this.walker?.outside;
    if(wasOutside&&view!=='passenger')return;
    this.releaseKeys?.();this.driver.focus=false;
    this.view=view;
    this.pan=0;this.tilt=0;this.zoom=1;
    this.orbitYaw=.62;this.orbitPitch=.19;this.orbitRadius=14.7;this.orbitAlong=0;this.orbitTargetY=1.82;
    this.walk=0;this.walkGoal=0;this.side=0;this.windowDrop=0;this.carIndex=this.walker?.car||0;this.tracksideD=null;
    this.windowSide=0;
    this.resize();
  }
  frameSize(shutter=false){
    const c=this.canvas;
    return drawingSize(c.clientWidth,c.clientHeight,devicePixelRatio,this.quality,this.resolution,shutter);
  }
  resize(shutter=false){
    const {w,h,r}=this.frameSize(shutter);
    this.renderer.setPixelRatio(r);this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  }
  bindInputs(){
    const c=this.canvas,ptrs=new Map();
    const signal=(this.inputAbort=new AbortController()).signal;
    const gap=()=>{const [a,b]=ptrs.values();return Math.hypot(a.x-b.x,a.y-b.y)};
    const hit=e=>{
      if(this.lens||this.view!=='cab'||this.run.automatic||this.run.ended)return null;
      const rect=c.getBoundingClientRect();
      return this.cabinet.hit(this.camera,{x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height});
    };
    const hint=(name,e)=>{
      c.style.cursor=name?name==='lever'?'ns-resize':'pointer':'';
      this.onCabHint?.(name?this.driver.status(name):'',e?.clientX,e?.clientY);
    };
    const release=()=>{
      this.driver.release();this.controlPress=null;ptrs.clear();hint(null);c.classList.remove('dragging');
    };
    this.releaseKeys=release;
    c.addEventListener('pointerdown',e=>{
      if(this.controlPress||e.button>0)return;
      const name=ptrs.size?null:hit(e);
      c.setPointerCapture(e.pointerId);
      if(name){
        this.controlPress={id:e.pointerId,x:e.clientX,y:e.clientY,lever:this.run.lever,name,last:this.run.lever};
        if(name==='signal')this.onCabCommand?.(name);
        hint(name,e);return;
      }
      hint(null);
      ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});c.classList.add('dragging');
    },{signal});
    c.addEventListener('pointermove',e=>{
      const press=this.controlPress;
      if(press){
        if(press.id!==e.pointerId)return;
        if(press.name==='lever'){
          const notch=clamp(press.lever+Math.round((press.y-e.clientY)/clamp(c.clientHeight*.035,13,29)),-4,4);
          if(notch!==press.last){press.last=notch;this.onCabCommand?.('lever',notch)}
        }
        hint(press.name,e);return;
      }
      const p=ptrs.get(e.pointerId);
      if(!p){
        if(e.pointerType!=='touch'&&this.view==='cab'&&!this.run.automatic)hint(hit(e),e);
        return;
      }
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      const prev=ptrs.size===2?gap():0;
      ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(ptrs.size===2){this.scale(prev/Math.max(5,gap()));return}
      this.look(dx,dy);
    },{signal});
    const end=e=>{
      const press=this.controlPress;
      if(press?.id===e.pointerId){
        this.controlPress=null;
        if(press.name==='signal')this.driver.release();
        else if(e.type==='pointerup'&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<14)
          this.onCabCommand?.(press.name==='lever'?'coast':press.name);
        hint(e.pointerType==='touch'?null:hit(e),e);
      }
      ptrs.delete(e.pointerId);if(!ptrs.size)c.classList.remove('dragging');
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(type,end,{signal});
    c.addEventListener('pointerleave',()=>{if(!this.controlPress)hint(null)},{signal});
    c.addEventListener('wheel',e=>{e.preventDefault();hint(null);this.scale(Math.exp(clamp(e.deltaY,-130,130)*.0014))},{passive:false,signal});
    c.addEventListener('dblclick',e=>{if(!hit(e)){this.pan=0;this.tilt=0;this.zoom=1;if(this.view!=='cab')this.setView(this.view)}},{signal});
    window.addEventListener('blur',release,{signal});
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
    else this.zoom=clamp(this.zoom*k,this.view==='passenger'?.405:.49,1.2);
  }
  cameraPose(){
    const {camera,run,train,view}=this,frame=run.frame;
    const roll=this.reduced?0:clamp(run.speed/14,0,1);
    const index=view==='passenger'?this.carIndex:0;
    const car=train.cars[index]||train.cars[0],g=car?.group;
    const cabD=run.d+train.total*.5,front=frame.point(cabD),look=frame.point(cabD+30);
    const cabinD=this.walker.outside?this.walker.d:carCenter(train,run.d,index)-(view==='exterior'?this.orbitAlong:0);
    const s=run.path.stops[nearestStop(run.path,cabinD)],ds=Math.abs(s.d-cabinD),hlen=stationHalfLength(run.path.route,s);
    const platform=1-smooth(hlen-6,hlen+15,ds);
    let eyeD=cabinD,fov=61;
    const desk=view==='cab'&&this.driver.focus?this.cabinet.viewPose(camera.aspect):null;
    if(view==='passenger'&&this.walker.active){
      const a=this.walker,rider=a.rest?.pose;
      const point=rider?{place:'car',car:a.car,train,d:run.d,x:rider.x,z:rider.z,y:rider.y-1.61}:a.describe(train,run.d);
      const feet=this.travelerPose(point);
      if(point.into){
        const into=this.travelerPose(point.into);
        const height=mix(feet.position.y,into.position.y,point.heightBlend??point.t);
        feet.position.lerp(into.position,point.t);
        feet.position.y=height;
        feet.quaternion.slerp(into.quaternion,point.t);
        feet.d=mix(feet.d,into.d,point.t);
      }
      const k=this.reduced?0:clamp(a.speed/1.60,0,1),phase=a.distance*Math.PI/.73;
      const vertical=-.019*Math.cos(phase*2)*k+(this.reduced?0:.0025*Math.sin(a.since*2.31));
      camera.position.copy(feet.position).add(V(Math.cos(phase)*k*.011,vertical,0).applyQuaternion(feet.quaternion));
      camera.quaternion.copy(feet.quaternion);
      camera.quaternion.multiply(offset.setFromEuler(rot.set(this.tilt-.052,this.pan,.0029*k*Math.sin(phase),'YXZ')));
      eyeD=feet.d;fov=71;
    }else if(view==='passenger'||view==='cab'){
      const passenger=view==='passenger';
      const local=passenger?train.passenger.clone():desk?desk.eye:train.cab.clone();
      if(!passenger&&!desk){
        local.y+=car.profile.articulated?.035:.089;
        local.z-=car.profile.articulated?.035:.099;
      }
      if(passenger){
        local.y=car.profile.floor+1.54-clamp(this.windowDrop||0,0,.37);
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
      rot.set((passenger?-.082:desk?desk.pitch:-.130)+this.tilt+Math.sin(run.clock*2.3)*.001*roll,this.pan,Math.sin(run.d*.112)*.0026*roll,'YXZ');
      camera.quaternion.multiply(offset.setFromEuler(rot));
      eyeD=cabinD-local.z;
      fov=passenger?68:desk?desk.fov:69;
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
    fov=clamp(fov*(desk?1:mod)*this.zoom,25,desk?105:95);
    if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
    if(this.walker.outside&&this.incoming){
      const d=this.incoming.info.d+this.incoming.train.total*.5;
      return {lead:frame.point(d),front:frame.point(d+27),eyeD,platform:1};
    }
    return {lead:front,front:look,eyeD,platform};
  }
  renderPassage(skipDraw,time,hour,weather,calendar,departedHidden=false){
    const {hall,step,x,visit}=this.passage;
    const open=this.passage.option.access==='surface'||!!hall.profile?.surface;
    const solar=visit?sunDirection(hour,calendar):null;
    const night=solar?.night??0,wet=visit&&open&&weather==='rain'?1:0;
    const {camera,renderer,walker:a}=this;
    const pose=hall.pose(step/hall.length,x,this.passage);
    const dt=Math.max(0,time-(this.passage.drawTime??time));this.passage.drawTime=time;
    const pace=this.reduced?0:clamp(a.speed/1.7,0,1),phase=a.distance*Math.PI/.73;
    camera.position.copy(pose.position);
    camera.position.y-=.014*pace*Math.cos(phase*2);
    camera.quaternion.copy(pose.quaternion);
    camera.quaternion.multiply(offset.setFromEuler(rot.set(this.tilt,this.pan,.0024*pace*Math.sin(phase),'YXZ')));
    hall.update?.({passage:this.passage,dt,eye:camera.position,reduced:this.reduced,night,wet,ordinal:calendar?.ordinal,weather,time,solar});
    const fov=clamp((camera.aspect<.9?78:70)*this.zoom,27,96);
    if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
    if(!skipDraw){
      this.prepassCalls=this.prepassTriangles=0;
      renderer.toneMappingExposure=(hall.exposure??1.16)*(this.lens?2**this.lens.ev:1);
      renderer.info.reset();
      if(this.optics&&!this.ungraded)this.optics.draw(hall.scene,camera,open?0:1,open?night:0,null,this.lens);
      else renderer.render(hall.scene,camera);
      this.stagePlatform(this.passage);
    }
    // Train sound leaks into the passage from the platform ends. No
    // motor, bell or powered door is attached to the listener.
    const acoustic=passageAcoustics({passage:this.passage,run:this.run,train:this.train,
      incoming:this.incoming,returning:this.returning,stop:a.station,
      departedHidden:departedHidden||this.departedDisposed,pan:this.pan+(pose.yawOffset||0),now:Date.now()/1000});
    return this.audioInfo={murmur:murmurField(hall.people,camera),tunnel:open?0:1,wet,
      walkSpeed:a.speed,stepDistance:a.distance,...acoustic};
  }
  render({hour=15.1,weather='clear',fleet=[],calendar,skipDraw=false,time=this.run.clock,source,scheduleNow,departedHidden=false,platformInfo=null}={}){
    const {run,train,scene,camera,atmo,city,renderer,rail,view,walker:a,incoming,returning}=this;
    if(this.passage)return this.renderPassage(skipDraw,time,hour,weather,calendar,departedHidden);
    const solarPosition=sunDirection(hour,calendar),night=solarPosition.night;
    const platform=a.outside,mode=platform?'platform':view;
    const visible=!this.departedDisposed&&(!platform||!departedHidden&&Math.abs(run.d-a.station.d)<train.total*.5+310);
    if(visible)animateTrain(train,run.frame,1,run.d,{door:run.door,side:run.side,speed:run.speed,
      time,night,view:mode,wet:weather==='rain'?1-tunnelAmount(run.path,run.d):0,throttle:run.lever/4});
    else for(const car of train.cars)car.group.visible=false;
    if(incoming){
      const i=incoming.info;
      animateTrain(incoming.train,run.frame,1,i.d,{door:i.door,side:i.side,speed:i.speed,time,night,
        view:'platform',wet:weather==='rain'?1-tunnelAmount(run.path,i.d):0});
    }
    if(returning){
      const i=returning.info;
      animateTrain(returning.train,returning.frame,1,i.d,{door:i.door,side:i.side,speed:i.speed,time,night,
        view:'platform',wet:weather==='rain'?1:0});
    }
    const pose=this.cameraPose(),tunnel=tunnelAmount(run.path,pose.eyeD);
    const eye=camera.position;
    const {wet}=atmo.update({...pose,eye,hour,weather,clock:time,tunnel,view:mode,solarPosition});
    if(this.lens)renderer.toneMappingExposure*=2**this.lens.ev;
    const relight=(consist,state)=>{
      const life=consist.hanger??={last:time,v:state.speed,x:0,z:0};
      const delta=time-life.last;
      // A stable, damped lean on changes of speed, plus low-amplitude roll.
      if(delta>0){
        const a=clamp((state.speed-life.v)/delta,-1.88,1.26);
        const mix=1-Math.exp(-Math.min(.15,delta)*5.65);
        life.z+=(a/9.81-life.z)*mix;
        life.x+=(.029*Math.sin(state.d*.061)-life.x)*mix;
        life.v=state.speed;life.last=time;
      }
      consist.operator?.update({view:mode,eye,time,night,reduced:this.reduced,
        speed:state.speed,door:state.door,lever:(state.lever||0)/4});
      for(const car of consist.cars){
        const u=car.materials.deck.userData;
        car.glass.userData.cabTint.value=(mode==='exterior'||mode==='trackside'||mode==='platform')
          ?(1-night)*(1-tunnel):0;
        u.railEnv.value.set(tunnel,night,pose.platform,state.door||0);
        if(u.suspension)u.suspension.value.set(time,life.x,life.z,
          this.reduced?0:Math.min(1,Math.abs(life.z)*16+Math.abs(state.speed)*.30));
        u.railMotion.value.x=state.d;u.railMotion.value.y=state.side;
      }
    };
    if(incoming){
      relight(incoming.train,incoming.info);
      incoming.people.update({view:mode,night,time,door:incoming.info.door,station:a.station,eye,reduced:this.reduced});
    }
    if(returning){
      const {train,info:i,people,source}=returning;
      relight(train,i);train.signs?.update({...i,stop:source.stop,remaining:source.stop.d-i.d},time);
      people.update({view:mode,night,time,door:i.door,station:source.stop,eye,reduced:this.reduced});
    }
    if(visible){
      relight(train,run);
      this.cabinet.update(time,wet*(1-tunnel),mode);
      train.signs?.update(run,time);
    }
    if(incoming)incoming.train.signs?.update({...incoming.info,stop:a.station,remaining:a.station.d-incoming.info.d},time);
    atmo.lamp.intensity*=incoming?1:visible?this.driver.lamp:0;
    if(mode==='cab'&&this.driver.cabLamp){
      atmo.cabin.intensity+=2.28;
      atmo.cabin.color.setHex(0xffe1bb);
    }else atmo.cabin.color.setHex(0xe4efff);
    const focus=platform?pose.eyeD:run.d;
    const cover=tunnel>.999&&sectionAt(run.path,pose.eyeD);
    const enclosed=Boolean(cover&&Math.min(pose.eyeD-cover.start,cover.end-pose.eyeD)>215);
    rail.update(focus,night,wet,time,!this._rendered,pose.eyeD,enclosed);
    this.bridge.update({d:focus,night,wet,time,occluded:enclosed});
    city.update({position:eye,cameraPosition:eye,ordinal:calendar?.ordinal,trainD:incoming?.info.d??run.d,roadHold:!!a.cross?.door.street||activeDoorAtRoad(run,incoming),d:pose.eyeD,time,night,wet,quality:this.quality});
    if(!this.departedDisposed)this.commuters.update({view:mode,night,time,door:run.door,station:run.stop,eye,reduced:this.reduced});
    const stop=platform?a.station:run.path.stops[nearestStop(run.path,pose.eyeD)];
    const near=stop&&Math.abs(pose.eyeD-stop.d)<stationHalfLength(run.path.route,stop)+91;
    const active=incoming?.info||run;
    const consist=incoming?.train||(visible?train:null);
    this.platformSigns.update({station:near?stop:null,navigation:near?this.stationNav(stop):null,eye,info:platform?platformInfo:null,time,
       mode:platformInfo?.mode,now:Date.now()/1000});
    const reserved=a.active&&consist&&(a.cross?.train??a.target?.train??a.frameState?.train)===consist?
      (a.cross?.door??(!a.target?.islandWalk?a.target?.door??a.closest?.door:null)):null;
    const playerDoor=reserved?{consist,car:reserved.car,z:reserved.z0??reserved.z,side:reserved.side,
      d:reserved.d,active:!!(a.cross||a.target),
      landing:!platform&&run.docked&&run.commandOpen&&(a.cross||a.target?.alight)?reserved.landing:null}:null;
    this.platformPeople.update({time,view:mode,eye,night,weather,reduced:this.reduced,playerDoor,door:active.door,station:near?stop:null,
      navigation:near?this.stationNav(stop):null,consist,trainD:active.d,trainCrowd:incoming?.people,
      crowdTime:platform?platformInfo?.crowdTime??run.crowdTime:run.crowdTime,crowdLive:platform?platformInfo?.mode==='live':run.live,
      approach:platform&&a.target?.platformWalk?{side:a.side,d:a.d,x:a.x,path:a.target.path}:null,
      trainState:incoming?
        {automatic:true,commandOpen:active.phase==='boarding',speed:active.speed,dwell:active.remainingDwell,
          path:active.path,vehicle:active.vehicle,live:active.mode==='live',serviceTime:active.crowdTime}:run});
    const nearby=this.opposing.update(fleet,eye,night,mode,camera,{eyeD:pose.eyeD,time,speed:platform?0:run.speed,
      source,scheduleNow,excludedIds:[run.vehicle.id,incoming?.info.vehicle.id,returning?.info.vehicle.id].filter(Boolean)});
    this.eyeD=pose.eyeD;
    if(!skipDraw){
      // The shoreline pass must happen before binding the multisampled main
      // framebuffer. Never change targets mid-opaque-pass.
      renderer.info.reset();
      city.prepass?.(renderer,camera);
      if(view==='passenger'&&!platform&&!a.cross)this.windowMirror.draw(scene,camera,train.cars[this.carIndex],this.quality,Math.max(tunnel,night));
      else if((view==='exterior'||view==='trackside'||platform)&&!a.cross)
        this.windowMirror.drawOutside(scene,camera,platform&&returning&&returning.info.door>0?returning.train:consist,this.quality,Math.max(tunnel,night),time);
      else this.windowMirror.reset();
      this.prepassCalls=renderer.info.render.calls;this.prepassTriangles=renderer.info.render.triangles;
      renderer.info.reset();
      this.peopleFrustum.begin(camera,this.commuters.people||[],this.platformPeople.passengers||[]);
      if(incoming)for(const p of incoming.people.people)this.peopleFrustum.test(p.root);
      if(returning)for(const p of returning.people.people)this.peopleFrustum.test(p.root);
      try{
        if(this.optics&&this.quality!=='low'&&!this.ungraded){
          const ground=run.frame.point(pose.eyeD).y,delta=eye.y-ground;
          const rain=weather==='rain'?1-tunnel:0;
          const floor=mode==='passenger'?{height:a.rest?.pose?a.rest.pose.y-a.rest.seat.cushion.floor:a.active?1.61:1.54-(this.windowDrop||0),tolerance:.24,strength:.120,wet:0}:
            platform?{height:1.61,tolerance:.23,strength:.16+.17*rain,wet:rain}:
            rain>.15?{height:delta+.16,tolerance:.65,strength:.32*rain,wet:rain}:null;
          const motion=mode==='passenger'&&!this.reduced&&!a.cross&&run.speed>.35?
            {car:train.cars[this.carIndex],speed:run.speed}:null;
          this.optics.draw(scene,camera,tunnel,night,floor,this.lens,motion);
        }
        else renderer.render(scene,camera);
      }finally{this.peopleFrustum.end()}
      this._rendered=true;
    }
    this.audioInfo={tunnel,wet:wet*(1-tunnel),nearby};
    if(mode==='passenger')this.audioInfo.murmur=murmurField(this.commuters.people,camera,train.cars[this.carIndex]);
    if(!platform&&(mode==='passenger'||mode==='cab')){
      const car=train.cars[mode==='cab'?0:this.carIndex];
      this.audioInfo.audioVariant=car?.profile?.id;
      speakerField(car,camera,this.audioInfo);
      doorwayField(car,run.docked||run.door>.0015?run.side:run.stop.side,camera,this.audioInfo);
    }
    if(a.active){
      const surface=platform?(tunnel>.3?'tile':run.light?'concrete':'concrete'):'rubber';
      Object.assign(this.audioInfo,{walkSpeed:a.speed,stepDistance:a.distance,surface});
    }
    if(platform){
      const soundFrame=returning?.frame??run.frame,soundTrain=returning?.train??consist;
      const subject=returning?.info??active,end=(soundTrain?.total??0)*.5;
      const listenerD=returning?returning.source.stop.d-(pose.eyeD-a.station.d):pose.eyeD;
      const d=clamp(listenerD,subject.d-end,subject.d+end);
      const from=soundFrame.point(d,0,1.65).sub(eye);
      const trainDistance=soundTrain?from.length():900;
      from.normalize();
      Object.assign(this.audioInfo,{trainDistance,trainPan:from.dot(V(1,0,0).applyQuaternion(camera.quaternion)),
        trainRadialVelocity:soundTrain?subject.speed*from.dot(V(0,0,1).applyQuaternion(soundFrame(d).quaternion)):0});
    }
    run.wet=this.audioInfo.wet;
    return this.audioInfo;
  }
  stats(){
    const r=this.renderer.info;
    return {calls:r.render.calls,triangles:r.render.triangles,prepassCalls:this.prepassCalls,prepassTriangles:this.prepassTriangles,textures:r.memory.textures,geometries:r.memory.geometries,programs:r.programs?.length,tiles:this.city.stats?.()};
  }
  dispose(){
    this.inputAbort.abort();this.releaseKeys?.();this.cabinet.dispose();
    this.windowMirror.dispose();this.platformSigns.dispose();this.setIncoming(null);this.setReturning(null);this.platformPeople.dispose();
    this.bridge.dispose();this.commuters.dispose();this.rail.dispose();this.train.dispose();this.city.dispose();this.opposing.dispose();this.atmo.dispose();
    this.optics?.dispose();this.scene.clear();this.renderer.resetState();this.renderer.dispose();
  }
}
