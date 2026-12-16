import {parkGreenPlatformNav} from './park-green-platform-nav.js';
import {spanCameras,drawPaidPlatform} from './paid-platform.js';
import {outdoorSeam,drawOutdoorSeam} from './public-outdoor-seam.js';
import {installOutdoorVisit} from './station-public-world.js';
import {streetFov} from './landmark-photo.js';
import {ConnectedView,pickOpening,passageLook,WALK_PITCH} from './continuous-view.js';
import {setWorkingEnd,startsEmpty,consistAim} from './reverse-cab.js';
import {ArrivalView} from './arrival-view.js';
import {rampSightline} from './harvard-ramps.js';
import {canPrepare,queuePrograms,finishPrograms,openingDrawList,platformPrograms} from './program-prep.js';
import {doorwayField,speakerField} from './cabin-ear.js';
import {drawingSize} from './drawing-size.js';
import {PeopleFrustum} from './skin-budget.js';
import {PedestrianPrograms} from './people-rig.js';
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
import {bowdoinDoorState} from './bowdoin-doors.js';
import {Opposing} from './opposing.js';
import {createPlatformPeople} from './platform-people.js';
import {createCity,transferCity} from './city.js';
import {Atmosphere} from './atmosphere.js';
import {RailScene} from './railworks.js';
import {passageAcoustics} from './passage-acoustics.js';
import {murmurField} from './murmur-field.js';
import {stationHalfLength,platformNavigation} from './station.js';
import {project,unproject,sectionAt,nearestStop,clamp,mix,smooth} from './geometry.js';

const activeDoorAtRoad=(run,incoming)=>run.door>.025||incoming?.info.door>.025;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=V(0,1,0);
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
    this.opposing=new Opposing(scene,run,network,data.alignment,{terrain:data.terrain});
    this._rendered=false;this.setView(run.mode==='drive'?'cab':'passenger');
    this.resolution=this.quality==='low'?.84:1;this.resize();this.bindInputs();
  }
  get site(){return this.kendall??this.copley??this.kenmore??this.parkGreen}
  get driver(){return this.cabinet.driver}
  preparePrograms(scene=this.scene,root=scene){
    return queuePrograms(this.renderer,scene,this.camera,this.optics?.linearTarget??null,root);
  }
  prepareRiders(scene,people,lighting,target){
    if(!people?.length||!canPrepare(this.renderer))return;
    this.riderPrograms??=new PedestrianPrograms();
    this.warmActors??=new WeakMap();
    if(!this.warmActors.has(scene))this.warmActors.set(scene,new Set());
    const warmed=this.warmActors.get(scene);
    for(const p of people){
      const style=p.actor?.style;
      if(!style)continue;
      const key=style.id+(lighting==='outdoor'?'/day':'/local')+'/'+this.quality;
      if(warmed.has(key))continue;
      const samples=this.riderPrograms.samples(style,lighting,'far');
      if(!samples.length)continue;
      const draw=this.quality==='low'?samples:samples.concat(this.riderPrograms.samples(style,lighting,'near'));
      queuePrograms(this.renderer,scene,this.camera,target,draw);
      if(!this.optics&&target)queuePrograms(this.renderer,scene,this.camera,null,draw);
      warmed.add(key);
      return; // one unique rider family per frame
    }
  }
  async prepareOpening(active,progress,entry=null,onFoot=false){
    if(!canPrepare(this.renderer))return;
    const {scene,camera,view,walker,train,quality}=this;
    const car=view==='passenger'&&!walker.outside&&!walker.cross?train.cars[this.carIndex]:null;
    // Mirror and direct views keep the same station light count. Queue
    // the actual reflection target before the visible scene: that covers
    // any hidden trim and also the separate Low output color space.
    const mirror=this.windowMirror.queueOpening(scene,camera,car,quality,target=>
      queuePrograms(this.renderer,scene,camera,target,car.group),onFoot);
    const jobs=[...mirror,...this.preparePrograms()];
    if(onFoot&&car){
      // A passenger starts with the far side and the cab shell culled.
      // Their materials become visible together when stepping off. Queue
      // those variants before releasing control, without unhiding the train.
      const variants=[];
      for(const end of new Set([car,train.cars[0],train.cars.at(-1)]))
        end.group.traverse(o=>{if(o.material)variants.push(o)});
      jobs.push(...this.preparePrograms(scene,variants));
    }
    if(entry?.physicalRoom){
      jobs.push(...this.preparePrograms(scene,entry.physicalRoom.root));
      entry.warm=null;
    }else if(entry?.hall?.sourceGround){
      jobs.push(...this.preparePrograms(scene,entry.hall.worldRoot));
      entry.warm=null;
    }else if(entry?.hall?.openSection){
      entry.warm=null;
    }else if(entry){
      const pair=this.sightlines(entry),passage=entry.hall.scene;
      const models=openingDrawList(passage,entry.hall.street?.root);
      // The view through the opening is always linear even when the main
      // buffer is sRGB on a low-power device. Prepare the correct variants.
      jobs.push(...queuePrograms(this.renderer,passage,camera,pair.a.target,models));
      if(!this.optics)jobs.push(...this.preparePrograms(passage,models));
      jobs.push(...this.preparePrograms(scene,pair.a.face));
      entry.warm=null;
    }
    await finishPrograms(jobs,()=>active()&&!this.renderer.getContext().isContextLost(),progress);
    if(!active()||!onFoot||!car||this.renderer.getContext().isContextLost())return;
    this.primeWalk(entry);
  }
  primeWalk(entry){
    // Prime texture uploads and the driver's first draw while the loading
    // screen is present. Both cameras are disposable: neither rider location,
    // UI, timetable nor current world camera are advanced to manufacture a walk.
    const {run,renderer,scene,train,carIndex}=this,frame=run.frame;
    const nav=this.stationNav(run.stop),side=run.side||nav?.preferredSide;
    if(!nav||!side)return;
    const d=carCenter(train,run.d,carIndex),floor=nav.sample(d,side);
    if(!floor)return;
    const camera=this.camera.clone(),prior=renderer.getRenderTarget(),shadow=renderer.shadowMap;
    const update=shadow.autoUpdate,needs=shadow.needsUpdate;
    const tiny=new T.WebGLRenderTarget(36,24,{type:this.optics?.linearTarget?.texture.type??T.UnsignedByteType});
    try{
      shadow.autoUpdate=false;shadow.needsUpdate=false;
      renderer.setRenderTarget(tiny);
      camera.position.copy(frame.point(d,floor.edge+side*1.18,floor.y+1.61));
      camera.rotation.set(-.043,frame.yaw(d)+(carIndex<train.cars.length/2?Math.PI:0),'YXZ');
      renderer.render(scene,camera);
      if(entry&&!entry.physicalRoom&&!entry.hall.sourceGround&&!entry.hall.openSection){
        const pose=entry.hall.pose(0,entry.x,entry);
        camera.position.copy(pose.position);camera.quaternion.copy(pose.quaternion);
        renderer.render(entry.hall.scene,camera);
        entry.hall.street?.prime(camera);
      }
    }finally{
      renderer.setRenderTarget(prior);shadow.autoUpdate=update;shadow.needsUpdate=needs;
      tiny.dispose();
    }
  }
  stationNav(stop){
    if(!stop)return null;
    if(!this.stopNav.has(stop)){
      const {frame,path}=this.run;
      const nav=parkGreenPlatformNav({frame,stop,terrain:this.data.terrain})??platformNavigation({route:path.route,stop,type:sectionAt(path,stop.d).type,frame});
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
    this.departedDisposed=true;this.cabinet.dispose();
    this.platformPrograms??=platformPrograms(this.renderer);
    this.train.dispose(this.platformPrograms.release);
  }
  setIncoming(info){
    const valid=info?.visible&&info.path&&info.vehicle;
    const key=valid?info.vehicle.id+'/'+info.path.id:null;
    if(this.incoming&&key!==this.incoming.key){
      this.platformPeople.releaseConsist?.(this.incoming.train);
      this.incoming.people.dispose();this.incoming.train.dispose(this.platformPrograms?.release);this.incoming=null;
    }
    if(!key)return;
    if(!this.incoming){
      const train=createConsist(this.scene,info.path,info.vehicle,false,this.quality);
      // Cast seats before the player can see through the arriving windows.
      // The station exchange separately owns people at the threshold.
      const source={vehicle:info.vehicle,path:info.path,stop:this.walker.station,d:info.d,speed:info.speed,
        live:info.mode==='live',serviceTime:info.crowdTime};
      const people=createCommuters({train,run:source,quality:this.quality,arriving:true,emptyStart:startsEmpty(info)});
      this.incoming={key,train,people,source};
    }
    setWorkingEnd(this.incoming.train,info,this.quality);
    this.incoming.info=info;
    Object.assign(this.incoming.source,{d:info.d,speed:info.speed,vehicle:info.vehicle,serviceTime:info.crowdTime,live:info.mode==='live'});
  }
  // Independently timed service at the far edge of a verified island.
  // Its cars move in their own metric track frame. The visible platform and
  // camera remain in the original frame through the entire crossing.
  setReturning(info,frame){
    const key=info?.visible&&info.path&&info.vehicle?info.vehicle.id+'/'+info.path.id:null;
    if(this.returning&&key!==this.returning.key){
      this.returning.people.dispose();this.returning.train.dispose(this.platformPrograms?.release);this.returning=null;
    }
    if(!key)return;
    if(!this.returning){
      const train=createConsist(this.scene,info.path,info.vehicle,false,this.quality);
      const source={vehicle:info.vehicle,path:frame.path,frame,d:info.d,speed:info.speed,stop:frame.path.stops[info.stopIndex],
        live:info.mode==='live',serviceTime:info.crowdTime};
      const people=createCommuters({train,run:source,quality:this.quality,emptyStart:startsEmpty(info)});
      this.returning={key,train,frame,people,source};
    }
    const item=this.returning;
    setWorkingEnd(item.train,info,this.quality);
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
    if(!walk?.target?.run)return;
    const {run}=walk.target;
    if(run.frame===this.run.frame)return;
    const rail=walk.stagedRail??=new RailScene(new T.Scene(),run.path,run.frame,this.quality);
    const piece=rail.stageNext(run.d);
    if(piece){if(canPrepare(this.renderer))this.preparePrograms(this.scene,piece);return}
    if(this.connection?.walk===walk&&this.connection.b&&canPrepare(this.renderer)){
      const preview=rail.preview??=new ArrivalView(this,walk);
      preview.prime(this,this.connection.b.target);
    }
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
    const sameRoster=shared&&!empty?this.platformPeople:null;
    this.windowMirror.reset();this.platformSigns.dispose();this.opposing.dispose();
    if(!sameRoster)this.platformPeople.dispose();
    this.commuters.dispose();
    this.cabinet.dispose();this.train.dispose();
    this.platformPrograms?.dispose();this.platformPrograms=null;
    // An empty arrival deck has no hidden driving stock. The first arrival
    // becomes the actual train object only after the doorway crossing.
    this.train=empty?{cars:[],total:0,dispose(){}}:this.incoming.train;
    this.incoming=null;
    this.cabinet=empty?{driver:new Driver(run),dispose(){}}:createCabinet(this.train,run);
    this.run=run;this.stopNav.clear();
    if(!shared){
      const {path,frame}=run;
      const city=staged?.frame===frame&&staged.quality===quality&&staged.preview?.city;
      const localStation=this.kendall?'place-knncl':this.copley?'place-coecl':this.kenmore?'place-kencl':this.parkGreen?'place-pktrm':null;
      const keepCity=!!localStation&&this.site.stationID!==run.stop?.id&&run.stop?.parentId===localStation;
      const reuseGround=city||keepCity?null:this.city.takeGround?.(this.camera.position);
      const sharedStation=keepCity?this.rail.takeStation(localStation):null;
      this.bridge.dispose();this.rail.dispose();if(!keepCity)this.city.dispose();
      if(staged&&staged.frame===frame&&staged.quality===quality){
        staged.attach(scene);this.rail=staged;
      }else{
        staged?.preview?.dispose();staged?.dispose();this.rail=new RailScene(scene,path,frame,quality);
      }
      this.bridge=createBridgeTraffic({scene,path,frame,quality});
      if(keepCity){this.rail.adoptStation(run.stop,sharedStation)}
      else if(city){
       city.attach(scene);this.city=city;staged.preview.city=null;
      }else{
       try{this.city=transferCity({scene,data,path,frame,project,unproject,reuseGround},empty?run.d:null);if(this.kendall)this.city.useKendall?.(this.kendall.plan);if(this.copley)this.city.useCopley?.(true);if(this.kenmore)this.city.useKenmore?.(true)}
       catch(error){reuseGround?.dispose();throw error}
      }
      this._rendered=false;
    }
    const preview=staged===this.rail?staged.preview:null;
    this.opposing=preview?.takePassing(scene)??new Opposing(scene,run,network,data.alignment,{terrain:data.terrain});
    if(cabin?.continueAboard){cabin.continueAboard(run,existing);this.commuters=cabin}
    else{
      cabin?.dispose();
      this.commuters=empty?{people:[],update(){},dispose(){}}:createCommuters({train:this.train,run,quality,existing});
    }
    this.platformSigns=createPlatformSigns({scene,run,quality});
    if(preview){preview.adopt(this);staged.preview=null}
    else if(!sameRoster?.rebind?.(run,this.train,this.commuters)){
      sameRoster?.dispose();
      this.platformPeople=createPlatformPeople({scene,run,train:empty?null:this.train,quality,commuters:this.commuters});
    }
    this.departedDisposed=empty;
    this.renderer.shadowMap.needsUpdate=true;
  }
  travelerPose(point){
    const {run}=this,frame=run.frame;
    if(point.place==='platform'){
      const {d,x,y}=point,f=this.walker?.platformFrame??frame;
      const eyeD=f===frame?d:run.stop.d;
      return {position:f.point(d,x,y+1.61),quaternion:offset.clone().setFromEuler(rot.set(0,f.yaw(d),0,'YXZ')),d:eyeD};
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
      if(!ptrs.size&&this.walker.outside&&!this.passage&&!this.lens)this.openPress={id:e.pointerId,x:e.clientX,y:e.clientY};
      else this.openPress=null;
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
      if(this.openPress&&Math.hypot(e.clientX-this.openPress.x,e.clientY-this.openPress.y)>7)this.openPress=null;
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
      const opening=this.openPress;
      this.openPress=null;
      if(opening&&e.type==='pointerup'&&opening.id===e.pointerId&&Math.hypot(e.clientX-opening.x,e.clientY-opening.y)<8){
        const r=c.getBoundingClientRect();
        const q=pickOpening(this.camera,this.run.frame,this.walker,(e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
        if(q)this.onOpening?.(q);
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
    const walk=this.passage;
    if(!this.lens&&walk?.street&&walk.auto&&Math.hypot(dx,dy)>.05){
      walk.auto=false;walk.street.wait=0;walk.street.trail=null;
    }
    if(this.view==='exterior'){
      this.orbitYaw-=dx*.006;this.orbitPitch=clamp(this.orbitPitch+dy*.005,-.067,1.14);
    }else{
      const gain=walk?.street&&this.lens?.mm?this.camera.fov/71:this.zoom;
      this.pan-=dx*.0041*gain;this.tilt=clamp(this.tilt-dy*.0041*gain,-1.18,1.11);
      if(this.view==='cab')this.pan=clamp(this.pan,-1.48,1.48);
    }
  }
  scale(k){
    if(this.passage?.street&&this.lens?.mm){this.lens.mm=clamp(this.lens.mm/k,17,110);return}
    if(this.view==='exterior')this.orbitRadius=clamp(this.orbitRadius*k,3.25,75);
    else this.zoom=clamp(this.zoom*k,this.view==='passenger'?.405:.49,1.2);
  }
  renderGroundPose(liveWalk,mapped,pose){
    const {camera,walker:a}=this;
    const {hall,step,x}=liveWalk;
    const local=hall.pose(step/hall.length,x,liveWalk);
    const pace=this.reduced?0:clamp(a.speed/1.60,0,1),phase=a.distance*Math.PI/.73;
    const vertical=-.019*pace*Math.cos(phase*2)+(this.reduced?0:.0025*Math.sin(a.since*2.31));
    local.position.add(V(Math.cos(phase)*pace*.011,vertical,0).applyAxisAngle(UP,this.pan));
    passageLook(local.quaternion,this.pan,this.tilt,.0029*pace*Math.sin(phase),camera.quaternion);
    camera.position.copy(local.position).applyMatrix4(mapped.out);
    camera.quaternion.premultiply(mapped.rotation);
    liveWalk.siteEye=camera.position;
    const {d}=liveWalk.connection.start;
    const anchor=this.run.frame.point(d);
    const yaw=this.run.frame.yaw(d);
    pose.eyeD=d-(camera.position.x-anchor.x)*Math.sin(yaw)-(camera.position.z-anchor.z)*Math.cos(yaw);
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
      camera.position.copy(feet.position).add(V(Math.cos(phase)*k*.011,vertical,0).applyAxisAngle(UP,this.pan).applyQuaternion(feet.quaternion));
      camera.quaternion.copy(feet.quaternion);
      camera.quaternion.multiply(offset.setFromEuler(rot.set(this.tilt+WALK_PITCH,this.pan,.0029*k*Math.sin(phase),'YXZ')));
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
    if(this.walker.outside&&this.incoming&&!this.incoming.info.behindTrain){
      const aim=consistAim(this.incoming.info,this.incoming.train);
      return {lead:frame.point(aim.lead),front:frame.point(aim.front),eyeD,platform:1};
    }
    return {lead:front,front:look,eyeD,platform};
  }
  releaseThreshold(s=null,arrived=false){
    if(!s||this.openSection?.state===s)this.openSection=null;
    if(!s||this.openVisit?.state===s){this.openVisit?.root.removeFromParent();this.openVisit=null}
    if(!s||this.connection?.walk===s){this.connection?.dispose();this.connection=null}
    if(s?.stagedRail?.preview&&!arrived){
      s.stagedRail.preview.dispose();s.stagedRail.preview=null;
    }
    if(!s||this.threshold===s)this.threshold=null;
  }
  attachOpenVisit(s){
    if(this.openVisit?.state!==s){
      this.openVisit?.root.removeFromParent();
      this.openVisit=s?.hall?.sourceGround?installOutdoorVisit(this.scene,this.run.frame,s):null;
    }
    return this.openVisit;
  }
  openOutdoorSection(s){
    if(this.openSection?.state!==s){
      this.openSection=s?.hall?.openSection?outdoorSeam(s,this.run.frame):null;
      if(this.openSection){
        const root=s.hall.openSection;
        root.matrix.copy(this.openSection.out);root.matrixAutoUpdate=false;
        root.updateMatrixWorld(true);
      }
    }
    return this.openSection;
  }
  sightlines(walk){
    if(this.connection?.walk!==walk){
      this.connection?.dispose();
      this.connection=walk?.connection?new ConnectedView(this.renderer,this.run.frame,walk):null;
    }
    return this.connection;
  }
  cullRiders(camera){
    this.peopleFrustum.begin(camera,this.commuters.people||[],this.platformPeople.passengers||[]);
    if(this.incoming)for(const p of this.incoming.people.people)this.peopleFrustum.test(p.root);
    if(this.returning)for(const p of this.returning.people.people)this.peopleFrustum.test(p.root);
  }
  // A view uphill can pass through the landing to the next platform.
  // Render that far sightline in the hall camera before compositing the
  // near one. Only one nested pass, only when looking into a short route.
  farPlatform(pair,eye,forward,light,{time,hour,weather,calendar}){
    const {walk:s}=pair,{renderer}=this;
    if(!pair.b||!s.hall.path||s.hall.path.limit>29)return;
    const far=forward?pair.b:pair.a,frame=forward?pair.end:pair.start;
    if(!forward){
      far.draw(renderer,eye,s.hall.scene,this.scene,frame,false,(s.sourceLight??light)/light,view=>{
        this.cullRiders(view);
        return ()=>this.peopleFrustum.end();
      });
    }else{
      if(!s.stagedRail)return;
      const {run,stop}=s.target,night=sunDirection(hour,calendar).night;
      const tunnel=sectionAt(run.path,stop.d).type==='tunnel';
      const exposure=(tunnel?1.22:1+.19*night)*(this.lens?2**this.lens.ev:1);
      far.draw(renderer,eye,s.hall.scene,s.stagedRail.scene,frame,false,exposure/light,view=>{
        const preview=s.stagedRail.preview??=new ArrivalView(this,s);
        preview.update(this,view,{time,night,weather});
        this.peopleFrustum.begin(view,preview.incoming?.people?.people||[],preview.platformPeople.passengers||[]);
        return ()=>this.peopleFrustum.end();
      });
    }
    return ()=>far.hide();
  }
  // A shared island has no aperture. Keep the two actual platform
  // populations in the same depth buffer, and stage the other route only
  // while a passenger can see it here or is actually walking across.
  sharedView(s,time,hour,weather,calendar,atPlatform,traffic){
    const {renderer,camera,scene}=this;
    const path=s?.hall?.path;
    if(!(path?.span||path?.apron)||!s.target)return null;
    const pair=this.sightlines(s);pair.hide();
    this.stagePlatform(s);
    const far=s.stagedRail;
    if(!far)return null;
    const frames=spanCameras(camera,pair,atPlatform);
    if(path.apron){
     // Give cut-bank ground under the approach a skirt; only the middle
     // draw expands. Neither station's own running-bed clip moves.
     frames.span[0].constant+=path.cutStart+.04;
     frames.span[1].constant+=path.cutEnd+.04;
     const {sun,ambient}=this.atmo;
     const section=s.hall.scene;
     section.environmentIntensity=scene.environmentIntensity;
     for(const light of section.children){
      if(light.isDirectionalLight){
       light.color.copy(sun.color);light.intensity=sun.intensity;
       light.position.copy(sun.position).sub(sun.target.position).transformDirection(pair.start.into);
      }else if(light.isHemisphereLight){
       light.intensity=ambient.intensity;light.color.copy(ambient.color);light.groundColor.copy(ambient.groundColor);
      }
     }
     if(scene.fog&&section.fog)section.fog.color.copy(scene.fog.color);
    }
    s.siteEye=frames.main.position.clone();
    const night=sunDirection(hour,calendar).night;
    const arrival=far.preview??=new ArrivalView(this,s);
    arrival.update(this,frames.target,{time,night,weather});
    if(path.apron){
     arrival.passing(this,frames.target,{time,night},traffic);
     // A preview can borrow the nearby blocks. Once committed to a walk,
     // stage the other route's real terrain cut and carry it across, so the
     // street and trees cannot disappear for the first frames on arrival.
     const {run,stop}=s.target;
     if(!atPlatform&&!arrival.city){
      far.scene.userData.citySky=scene.userData.citySky;
      arrival.city=createCity({scene:far.scene,data:this.data,path:run.path,frame:run.frame,project,unproject});
     }
     if(arrival.city){
      arrival.city.update({position:frames.target.position,d:stop.d,time,night,quality:this.quality,
       ordinal:calendar?.ordinal,wet:weather==='rain'?1:0,trainD:arrival.incoming?.info.d??stop.d,staging:true,
       minBlocks:Math.floor(5*s.step/s.hall.length)});
     }
     if(!arrival.city?.canDraw())frames.horizon=frames.cuts[1];
    }
    // The near scene supplies the sky.
    if(arrival.sky)arrival.sky.visible=false;
    const draw=()=>drawPaidPlatform(renderer,frames,scene,s.hall.scene,far.scene);
    return {draw,frames,night};
  }
  outsideDoor(time,hour,weather,calendar){
    const s=this.threshold,{renderer,camera,scene}=this;
    this.connection?.hide();
    if(!s?.connection||!s.hall||s.physicalRoom||s.hall.sourceGround||s.hall.openSection||s.hall.path?.span||s.hall.path?.apron||!this.walker.outside)return;
    // The articulated stairs are built as the passenger approaches. When
    // far along a platform there is no need to draw the far end as well.
    const q=s.connection.start;
    if(Math.hypot(q.x-this.walker.x,q.d-this.walker.d)>15)return;
    const pair=this.sightlines(s),hall=s.hall;
    const solar=s.visit?sunDirection(hour,calendar):null;
    const night=solar?.night??0,wet=weather==='rain'?1:0;
    const light=renderer.toneMappingExposure;
    s.sourceLight=light;
    const gain=(hall.exposure??1.16)*(this.lens?2**this.lens.ev:1)/light;
    pair.a.draw(renderer,camera,scene,hall.scene,pair.start,true,gain,eye=>{
      const dt=Math.max(0,time-(s.lookTime??time));s.lookTime=time;
      hall.update?.({dt,passage:s,eye:eye.position,reduced:this.reduced,night,wet,calendar,weather,time,solar,ordinal:calendar?.ordinal});
      if(s.target&&hall.path?.limit<=29&&Math.hypot(q.x-this.walker.x,q.d-this.walker.d)<6.2){
        this.stagePlatform(s);
        return this.farPlatform(pair,eye,true,light*gain,{time,hour,weather,calendar});
      }
    });
  }
  insideDoor(time,hour,weather,calendar){
    const {renderer,camera,passage:s}=this,scene=s.hall.scene;
    const pair=this.sightlines(s);
    if(!pair)return;
    pair.hide();
    const light=renderer.toneMappingExposure;
    const distance=b=>camera.position.distanceTo(new T.Vector3().setFromMatrixPosition(b));
    s.siteEye=camera.position.clone().applyMatrix4(pair.start.out);
    const r=s.hall.profile?.ramps;
    if(distance(pair.start.inside)<48&&rampSightline(r,r?.source,camera.position,pair.a.q)){
      pair.a.draw(renderer,camera,scene,this.scene,pair.start,false,(s.sourceLight??light)/light,eye=>{
        this.cullRiders(eye);
        return ()=>this.peopleFrustum.end();
      });
    }
    if(pair.end&&distance(pair.end.inside)<47&&s.stagedRail&&rampSightline(r,r?.opposite,camera.position,pair.b.q)){
      const {run,stop}=s.target,night=sunDirection(hour,calendar).night;
      const tunnel=sectionAt(run.path,stop.d).type==='tunnel';
      const exposure=(tunnel?1.22:1+.19*night)*(this.lens?2**this.lens.ev:1);
      pair.b.draw(renderer,camera,scene,s.stagedRail.scene,pair.end,false,exposure/light,eye=>{
        const preview=s.stagedRail.preview??=new ArrivalView(this,s);
        preview.update(this,eye,{time,night,weather});
        this.peopleFrustum.begin(eye,preview.incoming?.people?.people||[],preview.platformPeople.passengers||[]);
        return ()=>this.peopleFrustum.end();
      });
    }
  }
  // The player can stop, turn around and look out over the tracks on
  // the first flight. Render that walk in the actual platform scene on
  // either side of a transfer, not in an enclosed duplicate staircase.
  // The controller keeps a single metric profile throughout. Only the
  // camera basis changes and is restored before audio and input read it.
  renderLanding(time,hour,weather,calendar){
    const s=this.passage,{camera,renderer}=this,pair=this.sightlines(s);
    if(!pair)return false;
    const r=s.hall.profile?.ramps;
    const atStart=pair.start.cut>0&&(!r||s.rampLane===r.source)&&-camera.position.z<(r?.source.a??0)+pair.start.cut;
    const atEnd=!!(pair.end?.cut>0&&s.stagedRail&&
      (r?s.rampLane===r.opposite&&-camera.position.z<r.opposite.a+pair.end.cut:
       -camera.position.z>s.hall.path.limit-pair.end.cut));
    if(!atStart&&!atEnd)return false;
    const frame=atStart?pair.start:pair.end;
    const sight=atStart?pair.a:pair.b;
    const rail=atStart?this.scene:s.stagedRail.scene;
    const pos=camera.position.clone(),rot=camera.quaternion.clone(),light=renderer.toneMappingExposure;
    pair.hide();camera.position.applyMatrix4(frame.out);
    camera.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(frame.out));
    camera.updateMatrixWorld(true);
    const night=sunDirection(hour,calendar).night;
    const run=atStart?this.run:s.target.run,stop=atStart?this.walker.station:s.target.stop;
    const tunnel=sectionAt(run.path,stop.d).type==='tunnel';
    const exposure=(tunnel?1.22:1+.19*night)*(this.lens?2**this.lens.ev:1);
    s.siteEye=pos.clone().applyMatrix4(pair.start.out);
    try{
      renderer.toneMappingExposure=atStart?s.sourceLight??exposure:exposure;
      sight.draw(renderer,camera,rail,s.hall.scene,frame,true,light/renderer.toneMappingExposure,
        eye=>this.farPlatform(pair,eye,atStart,light,{time,hour,weather,calendar}));
      this.prepassCalls=renderer.info.render.calls;this.prepassTriangles=renderer.info.render.triangles;
      renderer.info.reset();
      if(atEnd){
        const preview=s.stagedRail.preview??=new ArrivalView(this,s);
        preview.update(this,camera,{time,night,weather});
        this.peopleFrustum.begin(camera,preview.incoming?.people?.people||[],preview.platformPeople.passengers||[]);
      }else this.cullRiders(camera);
      try{
        if(this.optics&&this.quality!=='low'&&!this.ungraded)
          this.optics.draw(rail,camera,tunnel?1:0,night,null,this.lens);
        else renderer.render(rail,camera);
      }finally{this.peopleFrustum.end()}
    }finally{
      camera.position.copy(pos);camera.quaternion.copy(rot);camera.updateMatrixWorld(true);
      renderer.toneMappingExposure=light;
    }
    return true;
  }
  renderPassage(skipDraw,time,hour,weather,calendar,departedHidden,traffic){
    const {hall,step,x,visit}=this.passage;
    const open=this.passage.option.access==='surface'||!!hall.profile?.surface||this.passage.street?.stage==='outside';
    const solar=visit?sunDirection(hour,calendar):null;
    const night=solar?.night??0,wet=visit&&open&&weather==='rain'?1:0;
    const {camera,renderer,walker:a}=this;
    const pose=hall.pose(step/hall.length,x,this.passage);
    const dt=Math.max(0,time-(this.passage.drawTime??time));this.passage.drawTime=time;
    const pace=this.reduced?0:clamp(a.speed/1.60,0,1),phase=a.distance*Math.PI/.73;
    const vertical=-.019*pace*Math.cos(phase*2)+(this.reduced?0:.0025*Math.sin(a.since*2.31));
    camera.position.copy(pose.position).add(V(Math.cos(phase)*pace*.011,vertical,0).applyAxisAngle(UP,this.pan));
    passageLook(pose.quaternion,this.pan-(pose.axis??0),this.tilt,.0029*pace*Math.sin(phase),camera.quaternion);
    const fov=this.passage.street&&this.lens?.mm?streetFov(this.lens.mm,camera.aspect):
     clamp(71*(camera.aspect<.9?1.15:1)*this.zoom,25,95);
    if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
    hall.update?.({passage:this.passage,camera,hour,dt,eye:camera.position,reduced:this.reduced,night,wet,ordinal:calendar?.ordinal,weather,time,solar});
    if(!skipDraw){
      this.prepassCalls=this.prepassTriangles=0;
      const light=hall.street?.info?.outside??0;
      renderer.toneMappingExposure=((hall.exposure??1.16)*(1-light)+(1+.19*night)*light)*(this.lens?2**this.lens.ev:1);
      renderer.info.reset();
      this.prepareRiders(hall.scene,hall.people,open?'outdoor':'platform-tunnel',this.connection?.a?.target??this.optics?.linearTarget);
      const across=this.sharedView(this.passage,time,hour,weather,calendar,false,traffic);
      if(across){
       const indoor=!!hall.path.span&&!['ruggles','lechmere'].includes(hall.path.span.style);
       renderer.toneMappingExposure=(indoor?1.22:1+.19*across.night)*(this.lens?2**this.lens.ev:1);
       this.cullRiders(across.frames.main);
       try{
        if(this.optics&&this.quality!=='low'&&!this.ungraded)
         this.optics.draw(hall.scene,camera,indoor?1:0,across.night,{height:1.61,tolerance:.23,strength:.16,wet:0},this.lens,null,null,across.draw);
        else across.draw();
       }finally{this.peopleFrustum.end()}
      }else{
      if(!this.passage.street)this.stagePlatform(this.passage);
      const landing=!this.passage.street&&this.renderLanding(time,hour,weather,calendar);
      if(!landing){
      if(!this.passage.street){
       this.insideDoor(time,hour,weather,calendar);
      }else this.connection?.hide();
      this.prepassCalls=renderer.info.render.calls;this.prepassTriangles=renderer.info.render.triangles;
      renderer.info.reset();
      if(this.optics&&!this.ungraded){
       const street=this.passage.street,stationFloor=!street||street.stage!=='outside';
       const common=hall.profile?.gateway?.def?.id==='common';
       const floor=stationFloor?{height:1.60,tolerance:.127,strength:.17,wet:0}:
        {height:1.60,tolerance:common?.30:.223,strength:common?.038+.148*wet:.086+.417*wet,wet};
       this.optics.draw(hall.scene,camera,open?0:1-light,open?night:night*light,floor,this.lens);
      }
      else renderer.render(hall.scene,camera);
      }
      }
    }
    // Train sound leaks into the passage from the platform ends. No
    // motor, bell or powered door is attached to the listener.
    const acoustic=passageAcoustics({passage:this.passage,run:this.run,train:this.train,
      incoming:this.incoming,returning:this.returning,stop:a.station,
      departedHidden:departedHidden||this.departedDisposed,pan:this.pan+(pose.yawOffset||0),now:Date.now()/1000});
    const street=hall.street?.info;
    if(street){street.pan=this.pan-hall.streetProfile.streetYaw;street.moving=clamp(a.speed/1.6,0,1)}
    return this.audioInfo={murmur:murmurField(hall.people,camera),tunnel:open?0:1,wet,street,weather,
      walkSpeed:a.speed,stepDistance:a.distance,...acoustic};
  }
  render({hour=15.1,weather='clear',fleet=[],calendar,skipDraw=false,time=this.run.clock,source,scheduleNow,departedHidden=false,platformInfo=null,returningSelected=false,oppositeId=null,background=false}={}){
    const {run,train,scene,camera,atmo,city,renderer,rail,view,walker:a,incoming,returning}=this;
    const s=this.passage??this.threshold;
    const seam=this.openOutdoorSection(s);
    const ground=this.attachOpenVisit(s?.hall?.sourceGround?s:null);
    const mapped=s?.physicalRoom??ground??seam;
    const liveWalk=mapped&&this.passage===s?s:null;
    if(this.passage&&!background&&!liveWalk){
      if(!skipDraw&&this.passage.step<48&&!this.passage.street){
        const keep=this.pan;
        this.pan+=this.passage.entryYaw??0;
        try{
          this.render({hour,weather,fleet,calendar,skipDraw:true,time,source,scheduleNow,departedHidden,platformInfo,returningSelected,oppositeId,background:true});
          this.passage.sourceLight=renderer.toneMappingExposure;
        }finally{this.pan=keep}
      }
      return this.renderPassage(skipDraw,time,hour,weather,calendar,departedHidden,{fleet,source,scheduleNow});
    }
    const solarPosition=sunDirection(hour,calendar),night=solarPosition.night;
    const platform=a.outside,mode=platform?'platform':view;
    const visible=!this.departedDisposed&&(!platform||!departedHidden&&Math.abs(run.d-a.station.d)<train.total*.5+310);
    if(visible)animateTrain(train,run.frame,1,run.d,{door:run.door,release:bowdoinDoorState(train,run.stop),side:run.side,speed:run.speed,
      time,night,view:mode,wet:weather==='rain'?1-tunnelAmount(run.path,run.d):0,throttle:run.lever/4});
    else for(const car of train.cars)car.group.visible=false;
    if(incoming){
      const i=incoming.info;
      animateTrain(incoming.train,run.frame,1,i.d,{door:i.door,release:bowdoinDoorState(incoming.train,i.stop),side:i.side,speed:i.speed,time,night,
        view:'platform',wet:weather==='rain'?1-tunnelAmount(run.path,i.d):0});
    }
    if(returning){
      const i=returning.info;
      animateTrain(returning.train,returning.frame,1,i.d,{door:i.door,side:i.side,speed:i.speed,time,night,
        view:'platform',wet:weather==='rain'?1:0});
    }
    const pose=this.cameraPose();
    if(this.siteState)this.site?.pose(pose);
    if(liveWalk)this.renderGroundPose(liveWalk,mapped,pose);
    if(mapped&&!mapped.root?.userData.physicalStationRoom){
      const s=mapped.state,dt=Math.max(0,time-(s.lookTime??time));s.lookTime=time;
      s.hall.update?.({dt,passage:s,eye:camera.position.clone().applyMatrix4(mapped.into),night,wet:weather==='rain'?1:0,
        calendar,weather,time,solar:solarPosition,reduced:this.reduced});
    }
    for(const mappedRoom of this.physicalRooms?.values()??[]){
      const s=mappedRoom.state,dt=Math.max(0,time-(s.lookTime??time));s.lookTime=time;
      mappedRoom.template.hall.update({dt,passage:s,eye:camera.position.clone().applyMatrix4(mappedRoom.into),
        night,wet:0,calendar,weather,time,solar:solarPosition,reduced:this.reduced});
    }
    const tunnel=this.siteState?1-smooth(-3.00,.78,this.siteState.y):tunnelAmount(run.path,pose.eyeD);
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
      const local=bowdoinDoorState(consist,state.stop);
      for(const [i,car] of consist.cars.entries()){
        const u=car.materials.deck.userData;
        car.glass.userData.cabTint.value=(mode==='exterior'||mode==='trackside'||mode==='platform')
          ?(1-night)*(1-tunnel):0;
        u.railEnv.value.set(tunnel,night,pose.platform,local?local.carAmount(i):state.door||0);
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
    const presenting=incoming?.info.behindTrain?null:incoming;
    atmo.lamp.intensity*=presenting?1:visible?this.driver.lamp:0;
    if(mode==='cab'&&this.driver.cabLamp){
      atmo.cabin.intensity+=2.28;
      atmo.cabin.color.setHex(0xffe1bb);
    }else atmo.cabin.color.setHex(0xe4efff);
    const focus=platform?pose.eyeD:run.d;
    const cover=tunnel>.999&&sectionAt(run.path,pose.eyeD);
    const enclosed=Boolean(cover&&Math.min(pose.eyeD-cover.start,cover.end-pose.eyeD)>215);
    rail.update(focus,night,wet,time,!this._rendered,pose.eyeD,enclosed);
    this.bridge.update({d:focus,night,wet,time,occluded:enclosed});
    city.update({position:eye,cameraPosition:eye,streetView:!!this.siteState&&this.siteState.y>-3.6,ordinal:calendar?.ordinal,trainD:presenting?.info.d??run.d,roadHold:!!a.cross?.door.street||activeDoorAtRoad(run,incoming),d:pose.eyeD,time,night,wet,quality:this.quality});
    if(!this.departedDisposed)this.commuters.update({view:mode,night,time,door:run.door,station:run.stop,eye,reduced:this.reduced});
    const stop=platform?a.station:run.path.stops[nearestStop(run.path,pose.eyeD)];
    const near=stop&&Math.abs(pose.eyeD-stop.d)<stationHalfLength(run.path.route,stop)+91;
    const active=presenting?.info||run;
    const consist=presenting?.train||(visible?train:null);
    this.platformSigns.update({station:near?stop:null,navigation:near?this.stationNav(stop):null,eye,info:platform?platformInfo:null,time,
       mode:platformInfo?.mode,now:Date.now()/1000});
    const reserved=a.active&&consist&&(a.cross?.train??a.target?.train??a.frameState?.train)===consist?
      (a.cross?.door??(!a.target?.islandWalk?a.target?.door??a.closest?.door:null)):null;
    const playerDoor=reserved?{consist,car:reserved.car,z:reserved.z0??reserved.z,side:reserved.side,
      d:reserved.d,active:!!(a.cross||a.target),
      landing:!platform&&run.docked&&run.commandOpen&&(a.cross||a.target?.alight)?reserved.landing:null}:null;
    this.platformPeople.update({time,view:mode,eye,night,weather,reduced:this.reduced,playerDoor,door:active.door,station:near?stop:null,
      navigation:near?this.stationNav(stop):null,consist,trainD:active.d,trainCrowd:presenting?.people,
      crowdTime:platform?platformInfo?.crowdTime??run.crowdTime:run.crowdTime,crowdLive:platform?platformInfo?.mode==='live':run.live,
      approach:platform&&a.target?.platformWalk?{side:a.side,d:a.d,x:a.x,path:a.target.path}:null,
      trainState:presenting?
        {automatic:true,commandOpen:active.phase==='boarding',speed:active.speed,dwell:active.remainingDwell,
          path:active.path,vehicle:active.vehicle,live:active.mode==='live',serviceTime:active.crowdTime}:run});
    const nearby=this.opposing.update(fleet,eye,night,mode,camera,{eyeD:pose.eyeD,time,speed:platform?0:run.speed,
      source,scheduleNow,excludedIds:[run.vehicle.id,incoming?.info.vehicle.id,returning?.info.vehicle.id,oppositeId,this.site?.preview?.incoming?.info.vehicle.id,...(this.parkGreen?.excludedIds??[])].filter(Boolean)});
    this.eyeD=pose.eyeD;
    this.site?.render({time,hour,night,weather,wet,eye,calendar,solar:solarPosition,reduced:this.reduced,skipDraw});
    if(!skipDraw){
      // The shoreline pass must happen before binding the multisampled main
      // framebuffer. Never change targets mid-opaque-pass.
      renderer.info.reset();
      this.connection?.hide();
      city.prepass?.(renderer,camera);
      if(view==='passenger'&&!platform&&!a.cross)this.windowMirror.draw(scene,camera,train.cars[this.carIndex],this.quality,Math.max(tunnel,night));
      else if((view==='exterior'||view==='trackside'||platform)&&!a.cross)
        this.windowMirror.drawOutside(scene,camera,platform&&returningSelected&&returning&&returning.info.door>0?returning.train:consist,this.quality,Math.max(tunnel,night),time);
      else this.windowMirror.reset();
      this.outsideDoor(time,hour,weather,calendar);
      const backdrop=this.threshold??this.stationSpan;
      const across=!this.passage&&this.walker.outside&&this.sharedView(backdrop,time,hour,weather,calendar,true,{fleet,source,scheduleNow});
      const compose=across?.draw??(seam&&this.walker.outside?()=>drawOutdoorSeam(renderer,camera,scene,s.hall.scene,seam):null);
      if(!across&&this.threshold&&this.connection?.a)
        this.prepareRiders(scene,this.platformPeople.passengers,tunnel>.5?'platform-tunnel':night>.69?'platform-night':'outdoor',this.connection.a.target);
      this.prepassCalls=renderer.info.render.calls;this.prepassTriangles=renderer.info.render.triangles;
      renderer.info.reset();
      this.cullRiders(camera);
      try{
        if(this.optics&&this.quality!=='low'&&!this.ungraded){
          const ground=run.frame.point(pose.eyeD).y,delta=eye.y-ground;
          const rain=weather==='rain'?1-tunnel:0;
          const floor=mode==='passenger'?{height:a.rest?.pose?a.rest.pose.y-a.rest.seat.cushion.floor:a.active?1.61:1.54-(this.windowDrop||0),tolerance:.24,strength:.120,wet:0}:
            platform?{height:1.61,tolerance:.23,strength:.16+.17*rain,wet:rain}:
            rain>.15?{height:delta+.16,tolerance:.65,strength:.32*rain,wet:rain}:null;
          const motion=mode==='passenger'&&!this.reduced&&!a.cross&&run.speed>.35?
            {car:train.cars[this.carIndex],speed:run.speed}:null;
          const lamps=tunnel>.025||night>.04?{
            main:visible?train:null,next:incoming?.train,back:returning?.train,other:this.opposing.active
          }:null;
          this.optics.draw(scene,camera,tunnel,night,floor,this.lens,motion,lamps,compose);
        }
        else if(compose)compose();else renderer.render(scene,camera);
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
      const subjectFar=returningSelected?returning:null;
      const soundFrame=subjectFar?.frame??run.frame,soundTrain=subjectFar?.train??consist;
      const subject=subjectFar?.info??active,end=(soundTrain?.total??0)*.5;
      const listenerD=subjectFar?subjectFar.source.stop.d-(pose.eyeD-a.station.d):pose.eyeD;
      const d=clamp(listenerD,subject.d-end,subject.d+end);
      const from=soundFrame.point(d,0,1.65).sub(eye);
      const trainDistance=soundTrain?from.length():900;
      from.normalize();
      Object.assign(this.audioInfo,{trainDistance,trainPan:from.dot(V(1,0,0).applyQuaternion(camera.quaternion)),
        trainRadialVelocity:soundTrain?subject.speed*from.dot(V(0,0,1).applyQuaternion(soundFrame(d).quaternion)):0});
    }
    if(this.siteState){
      Object.assign(this.audioInfo,{surface:this.siteState.mode==='stairs'?'stair':this.siteState.mode==='street'?'concrete':'tile',
       tunnel,walkSpeed:this.siteState.speed,stepDistance:this.siteState.distance,weather,
       street:this.kendall?.geometry.outside(this.siteState,eye,this.pan,night,this.city.streetSound?.(eye))??this.copley?.sound(camera,night)??this.kenmore?.sound(camera,night)});
    }
    if(liveWalk){
      const shape=liveWalk.hall.profile.pieceAt(liveWalk.hall.profile.at(liveWalk.step));
      this.audioInfo.surface=shape.risers?'stair':'concrete';
      if(liveWalk.physicalRoom)this.audioInfo.murmur=murmurField(liveWalk.hall.people,camera);
    }
    run.wet=this.audioInfo.wet;
    return this.audioInfo;
  }
  stats(){
    const r=this.renderer.info;
    return {calls:r.render.calls,triangles:r.render.triangles,prepassCalls:this.prepassCalls,prepassTriangles:this.prepassTriangles,textures:r.memory.textures,geometries:r.memory.geometries,programs:r.programs?.length,tiles:this.city.stats?.()};
  }
  dispose(){
    this.site?.dispose();this.inputAbort.abort();this.releaseThreshold();this.releaseKeys?.();this.cabinet.dispose();
    this.windowMirror.dispose();this.platformSigns.dispose();this.setIncoming(null);this.setReturning(null);this.platformPeople.dispose();
    this.bridge.dispose();this.commuters.dispose();this.rail.dispose();this.train.dispose();this.city.dispose();this.opposing.dispose();this.atmo.dispose();
    this.platformPrograms?.dispose();this.riderPrograms?.dispose();this.optics?.dispose();this.scene.clear();this.renderer.resetState();this.renderer.dispose();
  }
}
