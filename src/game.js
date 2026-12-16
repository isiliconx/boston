import {rideLoadContext,drawLoad,loadSummary,loadDetails} from './load-display.js';
import {scenicServiceTime} from './traffic.js';
import {cabKeys,notch} from './driver.js';
import {preparePeople} from './people-assets.js';
import {Journey} from './journey.js';
import {isBowdoinRelease,bowdoinDoorState} from './bowdoin-doors.js';
import {LIVE_BOARDING_MAX_AGE} from './transit.js';
import {Viewfinder} from './photo.js';
import {prepareLayers} from './materials.js';
import {calendarAt} from './sky-boston.js';
import {$,icon,esc,badge,tint,time4,hourOf,localClock,previews,weatherIcon,weatherNames,loadAsset,optionalAsset,toast,setText,setHTML,show,nextPaint,panel,dismiss} from './common.js';
import {createMetricFrame,clamp,nearestStop,sectionAt} from './geometry.js';
import {Run,MPH,routeName,lineOf,vehicleTag,scenario,formatDistance} from './service.js';
import {World} from './world.js';
import {createAudio} from './audio.js';

const views=[['cab','cab','Cab'],['passenger','passenger','Passenger'],['exterior','train','Exterior'],['trackside','track','Trackside']];
const categories={street:'Street running',bridge:'Bridge',viaduct:'Elevated',tunnel:'Subway',surface:'Surface',cut:'Open cut',elevated:'Elevated'};
const same=(a,b)=>a&&b&&a.id===b.id&&a.pathId===b.pathId;
const trim=(n,min,max)=>Math.max(min,Math.min(n,max));
const freshScreen=()=>{
 const old=$('screen');
 const canvas=old.cloneNode(false);old.replaceWith(canvas);
 return canvas;
};
export class Experience{
 constructor({network,paths,settings,timetable,platformInputs,getFleet,now,onExit,showStops,resumeService}){
  Object.assign(this,{network,paths,settings,timetable,platformInputs,getFleet,now,onExit,showStops,resumeService});
  this.photo=new Viewfinder(this);
  this.generation=0;this.loading=false;this.pending=[];this.run=null;this.world=null;this.audio=null;
  this.rate=1;this.paused=false;this.hud=true;this.lastFrame=0;this.tabs=views;
  this.lastTouch=0;this.guideDismissed=false;this.panelPause=false;
  // Keep a manual driver from missing a platform while adjusting settings.
  // An observed train stays on the clock unless the user explicitly pauses.
  const modal=$('modal');
  new MutationObserver(()=>{
   const next=Boolean(this.active&&modal.open&&modal.dataset.topic!=='transfers'&&!this.journey?.live&&(!this.run.ended||this.journey?.outside));
   if(this.panelPause===next)return;
   this.panelPause=next;
   if(this.active){this.lastFrame=performance.now();this.dirty=true;this.audioTick()}
  }).observe(modal,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',()=>{
   if(!this.run)return;
   if(document.hidden){
    this.world?.releaseKeys?.();
    if(this.journey?.live){this.wasAway=Date.now()/1000;this.audioTick()}
    else this.freeze(true);
   }
   else{
    if(this.wasAway){this.journey?.returnToService(Date.now()/1000-this.wasAway);this.wasAway=null;this.resumeService?.()}
    this.lastFrame=performance.now();
   }
  });
  $('views').innerHTML=views.map(([id,sym,name])=>'<button data-do="camera" data-view="'+id+'" title="'+name+'" aria-label="'+name+'">'+icon(sym,18)+'<span>'+name+'</span></button>').join('');
  $('effort').innerHTML='<i></i>'.repeat(10);
  window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='b')this.world?.driver.release()});
  const signal=$('cabSignal');
  $('cabTouch').addEventListener('click',e=>{
   const key=e.target.closest('[data-cab]')?.dataset.cab;
   if(key&&this.active&&!this.run.automatic&&this.world.view==='cab'&&this.world.driver.focus)this.cabCommand(key);
  });
  // The horn is a momentary control, including on touch. A light-rail bell
  // instead rings once on the leading edge of each press.
  signal.addEventListener('pointerdown',e=>{
   if(!this.active||this.run.automatic||e.button>0)return;
   signal.setPointerCapture(e.pointerId);this.cabCommand('signal');
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
   signal.addEventListener(type,()=>this.world?.driver.release());
  signal.addEventListener('click',e=>{
   if(e.detail===0&&this.active&&!this.run.automatic){this.cabCommand('signal');this.world.driver.release()}
  });
 }
 get active(){return Boolean(this.run&&this.world&&!this.loading)}
 async start(vehicle,mode,custom={}){
  if(!vehicle||this.loading)return;
  dismiss();
  if(this.world||this.run)this.reset();
  const serial=++this.generation,path=this.paths.get(vehicle.pathId);
  if(!path){toast('This train no longer has a matching route.');return}
  if(vehicle.status==='STOPPED_AT'&&Math.abs(path.stops.at(-1).d-vehicle.d)<4){
   const back=this.reverseFor(path);
   if(back){this.terminalChoice(back);return}
  }
  this.loading=true;this.paused=false;this.guideDismissed=false;
  this.vehicle={...vehicle};this.rate=1;this.hud=true;this.pending=[];
  this.caption=null;show('caption',false);this.started=custom.guidedExit?.startsWith('landmark:')?Date.UTC(2026,7,1,16)/1000:this.now();this.adaptive=false;this.windowSide=0;
  tint(path.route);
  const closest=path.stops[nearestStop(path,vehicle.d)];
  const stop=vehicle.status==='STOPPED_AT'||custom.stationStart;
  const stationPoster=stop&&({
   'Park Street':'Park','Kendall/MIT':'Kendall','Assembly':'Assembly','Boylston':'Boylston',
   'Riverside':'Riverside','Harvard':'Harvard','Porter':'Porter','Charles/MGH':'Esplanade','Mission Park':'Huntington'
  })[closest.name];
  const line=routeName(path.route),scene=custom.poster||(stationPoster==='Park'&&path.route!=='Red'?null:stationPoster);
  const image=previews[scene]||previews[lineOf(path.route)];
  show('loadingArt',Boolean(image));if(image)$('loadingPicture').src=image;
  setHTML('loadingMark',badge(path.route));
  setText('loadingLine',line+'  /  '+(custom.stationStart?'On foot':mode==='ride'?'Passenger':'Operator'));
  setText('loadingText',custom.stationStart?closest.name:'To '+path.headsign);
  setText('loadingStation',custom.stationStart?'Platform for '+path.headsign:(stop?'At ':'Near ')+closest.name);
  setText('loadingTip',custom.guidedExit?.startsWith('landmark:')?'Follow the walk to '+custom.name+'. Move to take over or turn back to the train at any time.':custom.guidedExit==='ramps'?'Follow both ramps from the Alewife platform to the inbound trains. Start walking to take over.':custom.guidedExit==='escalator'?'You’ll step off and walk to the escalator. Ride up, then take the stairs or ride back down.':custom.kenmorePreview?'Both Green Line directions share the paid lobby. Use the signed stairs or elevators.':custom.physicalCopley?'Use the library and Old South entrances. To change directions, walk outside and cross Boylston Street.':custom.stationStart?'You’ll step off through the open doors. Follow the signs or tap one to walk there.':'The first ride on this device may take a minute while the lights and reflections load.');
  setText('loadingDetail',custom.stationStart?'Preparing the platform':'Preparing '+vehicleTag(vehicle));
  show('loading');show('guide',false);show('toast',false);show('ride');show('hud');show('unhide',false);show('home',false);
  this.audio=createAudio();this.audio.volume(this.settings.volume);
  if(this.settings.sound)this.audio.prepare(path.route);
  if(this.settings.sound)this.audio.resume().then(ok=>{if(!ok&&serial===this.generation){this.settings.sound=false;this.renderStatic()}});
  try{
   const [city,terrain,sky,alignment,ground]=await Promise.all([
    loadAsset('city-world'),loadAsset('city-terrain'),loadAsset('sky',true),loadAsset('transit-rail'),
    optionalAsset('ground'),prepareLayers(),optionalAsset('people').then(preparePeople)
   ]);
   if(serial!==this.generation)return;
   setText('loadingDetail','Building the route · '+path.stops.length+' stops');
   await nextPaint();if(serial!==this.generation)return;
   const frame=createMetricFrame(path,terrain,alignment,{fitCopley:path.route.startsWith('Green-')&&path.stops.some(s=>s.parentId==='place-coecl'),
    fitKenmore:custom.kenmorePreview===true,fitParkGreen:custom.parkGreen===true||new URLSearchParams(location.search).has('parkGreen')});
   const run=this.run=new Run(path,frame,vehicle,mode,event=>this.event(event));
   this.frame=frame;this.isLiveFollow=run.live;
   this.lastLoadKey=null;
   run.crowdTime=run.serviceTime??(run.live||this.settings.sun==='boston'?Date.now()/1000:scenicServiceTime(this.settings.hour));
   this.startDistance=run.d;this.via=custom.via||'';
   this.summaryShown=false;
   this.timeOffset=0;
   setText('loadingDetail','Preparing the train and surroundings');
   await nextPaint();if(serial!==this.generation)return;
   const canvas=freshScreen();
   const world=this.world=new World({canvas,network:this.network,run,data:{...city,terrain,alignment,ground},sky,quality:this.settings.quality,reduced:this.settings.reduced,
    openingCam:custom.view==='passenger'?custom.cam:null});
   const gl=world.renderer.getContext();
   const debug=gl.getExtension('WEBGL_debug_renderer_info');
   const software=debug&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
   if(software&&this.settings.quality==='low'){
    world.resolution=.55;world.resize();
   }
   this.software=Boolean(software);
   world.setView(custom.view||(mode==='drive'?'cab':'passenger'));
   if(custom.cam)Object.assign(world,custom.cam);
   if(custom.desk&&!run.automatic&&world.view==='cab')world.driver.focus=true;
   // A scenic ride may be hours away from the map's current dispatch time.
   // Keep its own timetable after stepping off, including across transfers.
   const scenicTime=custom.poster&&vehicle.manual&&mode==='ride'?scenicServiceTime(this.settings.hour):null;
   this.journey=new Journey(this,scenicTime);this.journey.startOnFoot=Boolean(custom.stationStart&&vehicle.manual);
   if(this.journey.startOnFoot)this.journey.guidedExit=custom.guidedExit;
   this.bindCab();
   canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    if(this.generation===serial)this.fail(new Error('Your browser reset the 3D scene. Try Performance quality or close other graphics-heavy tabs.'));
   });
   this.lastChange=0;this.dirty=false;
   for(const ev of ['wheel','pointermove','dblclick'])canvas.addEventListener(ev,()=>{this.dirty=true},{passive:true});
   this.renderStatic();this.updateHUD();
   await nextPaint();if(serial!==this.generation)return;
   // Stage a few near tiles, not the entire network, before the first frame.
   const env=this.params();
   // Yield between geometry batches so the loading indicator keeps moving
   // even on a device with a slow GPU. Start with the entire near city ready.
   for(let n=0;n<96;n++){
    world.render({...env,skipDraw:true});
    const stats=world.city.stats();
    if(!stats.visible||stats.remaining===0||stats.tiles>=26)break;
    if(n%12===10){await new Promise(resolve=>setTimeout(resolve,0));if(serial!==this.generation)return}
   }
   const foot=stop&&mode==='ride'&&!this.software;
   const entry=foot?this.journey.transfers.prepareEntrance(this.journey.guidedExit):null;
   if(entry?.hall?.street&&this.journey.guidedExit?.startsWith('landmark:')){
    // A named itinerary is going outside. Let its street materials compile
    // alongside the train instead of interrupting the final flight of stairs.
    setText('loadingDetail','Preparing '+custom.name);
    await nextPaint();if(serial!==this.generation)return;
    entry.hall.street.build();
   }
   await world.prepareOpening(()=>serial===this.generation,(n,total)=>
    setText('loadingDetail','Preparing lighting · '+n+' of '+total),entry,foot);
   if(serial!==this.generation)return;
   world.render(env);
   setText('loadingDetail','Opening '+(world.view==='cab'?'the cab':world.view==='passenger'?'the carriage':'the scene'));
   await nextPaint();if(serial!==this.generation)return;
   this.loading=false;this.lastFrame=performance.now();
   show('loading',false);
   this.audioTick();this.guide();
   this.monitorFrames=[];this.lastResize=this.lastFrame;
   if(this.software)toast('Software graphics detected. Use a hardware-accelerated browser for smoother travel.',5500);
   canvas.focus({preventScroll:true});
  }catch(error){if(serial===this.generation)this.fail(error)}
 }
 fail(error){
  console.warn('Scene unavailable:',error?.message||error);
  const detail=esc(error?.message||'The browser could not open this scene.');
  this.reset();this.onExit();
  panel('graphics','Scene unavailable','<p>'+detail+'</p><p>The map, timetable and route browser are still available.</p><button class="solid stretch" data-do="settings">Open settings</button>');
 }
 reset(){
  this.photo.close(true);this.generation++;this.loading=false;
  try{this.journey?.dispose()}catch{}
  this.journey=null;this.wasAway=null;
  this.world?.driver.clear();
  try{this.audio?.dispose()}catch{}
  try{const renderer=this.world?.renderer;this.world?.dispose();renderer?.forceContextLoss()}catch{}
  this.run=this.world=this.audio=null;this.pending=[];
  show('ride',false);show('loading',false);show('home');
  freshScreen();dismiss();
 }
 leave(){this.reset();this.onExit()}
 reverseFor(path){
  const station=path.stops.at(-1).parentId;
  return this.network.paths.find(q=>q.primary&&q.route===path.route&&q.stops[0].parentId===station&&q.stops.at(-1).parentId===path.stops[0].parentId)
    ||this.network.paths.find(q=>q.primary&&q.route===path.route&&q.stops[0].parentId===station)
    ||this.network.paths.find(q=>q.primary&&q.route===path.route&&q.direction!==path.direction);
 }
 terminalChoice(back){
  panel('terminal','End of the line','<p>This train has reached its last stop. Start a new simulated run from '+esc(back.stops[0].name)+' toward '+esc(back.headsign)+'.</p><button class="solid stretch" data-do="reverse" data-path="'+esc(back.id)+'">'+icon('back')+'Return to '+esc(back.headsign)+'</button>');
 }
 restart(pathId,index=0,mode=this.run?.mode||'ride'){
  const path=this.paths.get(pathId);
  if(!path)return;
  const v=scenario(path,index);v.fleet=this.vehicle.fleet;
  this.start(v,mode);
 }
 event(e){
  const platform=e.kind.startsWith('platform');
  if(this.journey?.outside&&!platform&&e.kind!=='boarding')return;
  if(e.kind==='miss'){toast('Missed '+e.station+'. Continue to the next station.');return}
  const doors=e.route==='Mattapan'?'':e.side===-1?' · Doors on the left':e.side===1?' · Doors on the right':e.side===0?' · Both sides':'';
  const destination=e.station===e.headsign?' · Last stop':' · To '+e.headsign;
  const text=platform?(e.kind==='platformApproach'?'Approaching: ':'Now boarding: ')+routeName(e.route)+' to '+e.headsign+(e.platformTrack?' · '+e.platformTrack+' platform':''):e.kind==='approach'?'Approaching '+e.station+doors:e.kind==='depart'?'Next stop: '+e.station+doors:e.station+destination;
  this.caption={text,until:(this.journey?.elapsed??this.run?.clock??0)+6};
  this.pending.push(e);
 }
 params(){
  const {settings:s,run:r}=this;
  const synced=s.sun==='boston'||s.sun==='auto'&&this.isLiveFollow;
  const src=synced?hourOf(Date.now()/1000):s.hour;
  const speed=s.sun==='cycle'?60:synced?0:1;
  this.hour=(src+((this.journey?.elapsed??r.clock)-(r.clockStart||0))*speed/3600)%24;
  if(!r.live&&!r.schedule)r.crowdTime=synced?Date.now()/1000:scenicServiceTime(this.hour);
  return {weather:s.weather,hour:this.hour,...(this.journey?.environment()??{fleet:this.getFleet()}),calendar:calendarAt(synced?Date.now()/1000:this.started)};
 }
 audioTick(){
  const {audio,run:r,world:w,settings:s}=this;if(!r||!audio||!w)return;
  const base={...w.audioInfo,speed:r.speed,acceleration:r.a,curve:r.frame.curve(r.d),door:r.door,route:r.path.route,
   station:r.path.stops[nearestStop(r.path,r.d)].name,section:sectionAt(r.path,r.d).type,
   view:this.journey?.outside?'platform':w.view,time:this.journey?.elapsed??r.clock,muted:this.paused||this.panelPause||document.hidden||!s.sound,side:r.side,trainId:r.vehicle.id,
   variant:w.audioInfo?.audioVariant??w.train.fleet,doorCommand:r.commandOpen?'open':r.door>0?'close':''};
  let release=bowdoinDoorState(w.train,r.stop);
  if(this.journey?.outside){
   const next=w.returning??(w.incoming?.info.behindTrain?null:w.incoming),i=next?.info,station=this.journey.atStation;
   if(i)release=bowdoinDoorState(next.train,i.stop);
   Object.assign(base,{station:station.name,section:sectionAt(r.path,station.d).type,curve:r.frame.curve(station.d)});
   if(i)Object.assign(base,{speed:i.speed,acceleration:i.phase==='approach'?-.65:i.phase==='departing'?.8:0,door:i.door,side:i.side,
      route:i.path.route,trainId:i.vehicle.id,variant:next.train.fleet,doorCommand:i.phase==='boarding'?'open':'close'});
  }
  if(release)Object.assign(base,{door:release.door,doorCommand:release.opening?'open':release.door>0?'close':''});
  if(w.passage)Object.assign(base,{speed:0,acceleration:0,door:0,doorCommand:'',curve:0,trainId:'passage',
   station:this.journey.atStation.name,section:w.passage.option.access==='surface'||w.passage.hall.profile?.surface?'surface':'tunnel'});
  base.throttle=r.lever/4;base.gear=w.driver.gear;
  base.wiperMode=w.driver.wipers;base.wiperPhase=w.driver.wiperPhase;
  audio.update(base);
  if(!s.sound||this.paused){this.pending.length=0;return}
  if(this.panelPause)return;
  if(audio.ready)while(this.pending.length)audio.announce(this.pending.shift()).catch(()=>{});
 }
 guide(){
  if(!this.run||this.guideDismissed||!this.settings.hints||this.world?.driver.focus){show('guide',false);return}
  const r=this.run;
  let hint;
  const duration=r.automatic?10:23;
  if(this.journey?.startOnFoot){
   hint='You’ll step off when the doors open.';
  }else if(this.journey?.a.frameState?.release?.enabled){
   hint='At Bowdoin, press E or tap Open door by an illuminated door button. Only the short boarding platform is served.';
  }else if(this.journey?.running){
   hint=this.journey.outside?(this.journey.transfers.options().length?'Walk through a signed opening or tap it for directions. E boards a train.':'Walk with WASD or the joystick. When doors open, use E to board. Trains leave on their own.'):
    'Walk with WASD or the joystick. Y sits in a nearby empty seat. E walks to the exit.';
  }else if(r.automatic){
   hint=this.world.view==='passenger'?'Tap Walk or press G, then use WASD to explore. E takes you to an open door.':'Drag to look around. Pinch or scroll to zoom. Switch cameras above or take the controls.';
  }else if(r.commandOpen){
   hint='Press Z for the desk, or D to close the doors. Use + or W for power.';
  }else if(r.door>0)hint='Wait for the doors to close. The traction interlock holds the train still.';
  else hint='W / S control power and brake. X coasts. Z shows the desk. Open doors at the marker with D.';
  if((this.journey?.outside?this.journey.elapsed-this.journey.exitedAt:r.clock-this.lastChange)>duration){show('guide',false);return}
  setHTML('guide','<span>'+hint+'</span><button data-do="hideHint" aria-label="Dismiss tip">'+icon('close',16)+'</button>');show('guide');
 }
 renderStatic(){
  const {world:w,run:r}=this;if(!r||!w)return;
  const drive=!r.automatic;
  setHTML('routeBox',badge(r.path.route)+'<span><b>'+esc(r.path.headsign)+'</b><small>'+esc(r.live?'Live follow':drive?'Driving · simulation':'Ride · simulation')+'<span class="railSeries"> · '+esc(w.train.series||routeName(r.path.route))+'</span></small></span>'+icon('down',15));
  for(const el of $('views').children){el.classList.toggle('active',w.view===el.dataset.view);el.setAttribute('aria-pressed',String(el.classList.contains('active')))}
  show('cabHUD',drive&&w.view==='cab');
  $('ride').classList.toggle('atDesk',drive&&w.view==='cab'&&w.driver.focus);
  $('desk').setAttribute('aria-pressed',String(w.driver.focus));
  setHTML('desk',icon(w.driver.focus?'cab':'drive',16)+(w.driver.focus?'Look up':'Controls'));
  this.cabLabels();
  setText('cabSignal',w.driver.bell?'Bell':'Horn');$('cabSignal').title=w.driver.status('signal');
  show('manual',drive);show('sightsee',!drive&&w.view==='passenger');
  $('routeBox').title=routeName(r.path.route)+' · '+(w.train.series||'Train')+' · View itinerary';
  $('bottomHUD').classList.toggle('compactRide',!drive&&w.view!=='passenger');
  setHTML('control',drive?icon('passenger',17)+'<span class="autoOnly">Auto</span>':icon('drive',18)+'<span>Drive</span>');
  $('control').title=drive?'Hand back to automatic driver':'Take control in a separate simulation';
  $('control').setAttribute('aria-label',$('control').title);
  const sight=$('sightsee').firstElementChild;
  sight.innerHTML=icon('window',18)+'<span>'+(this.windowSide===1?'Other side':this.windowSide===-1?'Face front':'Window seat')+'</span>';
  setHTML('pause',icon(this.paused?'play':'pause',18));$('pause').title=this.paused?'Resume (P)':'Pause (P)';
  $('pause').setAttribute('aria-label',this.paused?'Resume':'Pause');
  setText('rate',this.rate+'×');$('rate').title='Change simulation speed (1× / 2× / 4×)';
  setHTML('sound',icon(this.settings.sound?'audio':'mute',18));$('sound').title=this.settings.sound?'Mute (M)':'Enable sound (M)';
  $('sound').setAttribute('aria-label',$('sound').title);show('pauseSign',this.paused&&this.hud);show('hud',this.hud);
  show('unhide',!this.hud&&!this.photo.lens);show('lensStub',!this.hud&&!this.photo.lens);
  if(this.photo.lens)this.photo.changed();
  this.journey?.staticHUD();
  const {weather}=this.settings;
  setHTML('weatherHUD','<button class="dark" title="Weather and lighting" data-do="settings">'+icon(weatherIcon(weather),17)+(this.settings.linkedWeather?'Logan · ':'')+weatherNames[weather]+'</button>');
 }
 loadReading(){
  return loadSummary(rideLoadContext(this.run,this.journey));
 }
 refreshLoad(){
  const r=this.run,j=this.journey,v=j?.current;
  // A fresh position need not have a fresh sensor reading. Refresh this
  // small view on location changes and once a second, not on every draw.
  const key=[r.vehicle.id,r.next,r.live,r.observation?.updated,!!j?.outside,!!j?.original,
   !!j?.transfers?.active,j?.island?.selected,v?.vehicle?.id,v?.phase,Math.floor(Date.now()/1000),Math.floor(this.hour??0)].join('/');
  if(key===this.lastLoadKey)return;
  this.lastLoadKey=key;drawLoad($('rideLoad'),this.loadReading());
 }
 updateHUD(){
  const {run:r}=this;if(!r||!this.hud)return;
  const cue=this.caption,activeCaption=Boolean(this.settings.captions&&cue&&cue.until>(this.journey?.elapsed??r.clock));
  show('caption',activeCaption);if(activeCaption)setText('caption',cue.text);
  const prev=r.path.stops[r.next-1];
  setText('nextCaption',r.ended?'Terminus':r.docked||r.commandOpen?'At station':'Next station');
  const local=bowdoinDoorState(this.world.train,r.stop),available=local?.enabled,selective=isBowdoinRelease(r.stop);
  const label=available?(local.door>.023?'Selected doors':'Use door buttons'):local?.door>0?'Doors closing':'';
  setText('distance',label||r.doorLabel||(r.docked?'Stopped':r.remaining<0?'Overshot':formatDistance(r.remaining)));
  setText('nextName',r.stop.name);
  const f=prev?clamp(1-r.remaining/Math.max(1,r.stop.d-prev.d),0,1):1;
  $('stopLine').firstElementChild.style.width=(f*100).toFixed(2)+'%';
  const section=sectionAt(r.path,r.d);
  setText('roadway',r.live?r.liveReportAge>=LIVE_BOARDING_MAX_AGE?'Waiting for data':'Live · interpolated':categories[section.type]||'Surface');
  setText('simTime',r.live?localClock(Date.now()/1000):
   (r.schedule||r.mode==='ride'&&r.vehicle.manual)&&this.journey?localClock(this.journey.scheduleNow):time4(this.hour??this.settings.hour));
  const mph=Math.max(0,Math.round(r.speed*MPH)),limit=Math.round(r.limit*MPH);
  setText('mph',mph);setText('cap',limit);$('cap').title='Modeled advisory speed, mph';
  $('dial').style.strokeDasharray=(Math.min(1,mph/55)*75)+' 100';
  const d=this.world.driver;
  const reset=d.eb&&r.speed<=.055;
  $('eb').classList.toggle('latched',d.eb);$('eb').title=d.status('emergency')+' (Space)';
  $('eb').setAttribute('aria-label',$('eb').title);$('eb').setAttribute('aria-pressed',String(d.eb));
  setText('warning',r.live&&r.liveReportAge>=LIVE_BOARDING_MAX_AGE?'No recent report':reset?'Stopped · press EB to reset':d.eb?'Emergency brake':!d.traction?'Traction neutral · T':available?(local.door>.023?'Selected doors enabled':'Passenger buttons enabled'):r.message);
  const g=$('mph').closest('.gauges');g.classList.toggle('over',mph>limit+1);g.classList.toggle('warn',r.remaining<r.brakingDistance+10&&r.speed>.1);
  const c=$('effort').children;
  if(this.oldLever!==r.lever){
   for(let i=0;i<10;i++){
    const a=i-5;
    c[i].style.backgroundColor=a<0&&r.lever<=a?'#f39c65':a>0&&r.lever>=a?'#5bdbb7':'';
   }
   this.oldLever=r.lever;
  }
  setText('driveType',r.automatic?r.live?r.liveReportAge>=LIVE_BOARDING_MAX_AGE?'SIGNAL':'FOLLOW':'AUTO':'MANUAL');
  const target=r.docked?'Doors '+(r.side<0?'left':r.side>0?'right':'both sides'):'Brake dist. '+formatDistance(Math.max(0,r.brakingDistance));
  setText('stopTarget',target);setText('notch',notch(r.lever));
  setHTML('doors',icon('door',17)+'<span>'+(r.commandOpen?'Close':selective?'Enable':'Open')+'</span>');
  $('doors').classList.toggle('open',r.commandOpen);
  this.journey?.updateHUD();this.refreshLoad();this.guide();
 }
 tick(ts){
  if(!this.active)return;
  const {run:r,world:w}=this;
  const raw=(ts-this.lastFrame)/1000;this.lastFrame=ts;
  if((this.paused||this.panelPause)&&!this.dirty&&Math.abs(w.walkGoal-w.walk)<.002)return;
  if(!this.paused&&!this.panelPause){
   if(r.live&&!this.journey.outside&&r.liveReportAge>=LIVE_BOARDING_MAX_AGE&&!this.lostNotice){
    this.lostNotice=true;toast('Signal lost. Waiting for fresh MBTA data. Choose Drive for a simulation.',4500);
   }
   if(r.liveReportAge<LIVE_BOARDING_MAX_AGE)this.lostNotice=false;
   const seconds=trim(raw,0,this.journey.live?3:.40);
   this.journey.advance(seconds*this.rate);
  }
  this.dirty=false;
  const env=this.params();
  const cameraFrame=this.photo.beforeDraw();
  w.render(env);this.photo.frame();this.audioTick();this.updateHUD();
  if(!this.summaryShown&&this.run.ended&&!this.journey.outside&&!this.journey.running){this.summaryShown=true;this.summary()}
  if(!cameraFrame&&!this.paused&&ts-this.lastResize>4300&&this.settings.quality!=='high'){
   this.monitorFrames.push(raw);
   if(this.monitorFrames.length>=39){
    const median=this.monitorFrames.sort((a,b)=>a-b)[19];this.monitorFrames=[];
    const old=w.resolution,mul=this.settings.quality==='low'?.88:1;
    w.resolution=clamp(old*(median>.046?.82:median<.018?1.10:1),this.software?.39:.60,mul);
    if(Math.abs(w.resolution-old)>.01){w.resize();this.lastResize=ts}
   }
  }
 }
 summary(){
  const r=this.run;this.freeze(true);
  const avg=r.stopErrors.length?formatDistance(r.stopErrors.reduce((a,b)=>a+b,0)/r.stopErrors.length):'—';
  const back=this.reverseFor(r.path);
  panel('finished','Arrival · '+r.path.headsign,'<p>'+esc(routeName(r.path.route))+' · '+formatDistance(Math.max(0,r.d-r.tripStart))+' traveled in '+Math.floor(r.clock/60)+' min '+Math.floor(r.clock%60)+' sec.</p><p>Stops served: <b>'+r.served+'</b> · Missed: <b>'+r.missed+'</b><br>Mean stopping error: '+avg+' · Over advisory: '+Math.round(r.secondsFast)+' sec</p>'+(back?'<button class="solid stretch" data-do="reverse" data-path="'+esc(back.id)+'">'+icon('back')+'Return to '+esc(back.headsign)+'</button>':'')+'<p></p><button class="soft stretch" data-do="map">'+icon('map')+'Map</button>');
 }
 observe(vehicles){
  if(!this.run?.live)return;
  const v=vehicles.find(a=>same(a,this.run.vehicle));
  if(v)this.run.observe(v);
 }
 detach(note){
  if(!this.run?.live)return;
  this.run.live=false;
  this.renderStatic();if(note)toast(note);
 }
 freeze(value){
  if(!this.run)return;
  if(value&&this.journey?.outside&&this.journey.live)return;
  if(value&&this.run.live)this.detach('Paused. This ride is now a separate simulation.');
  if(value)this.world?.releaseKeys?.();
  this.paused=value;this.lastFrame=performance.now();this.dirty=true;
  this.renderStatic();this.audioTick();
 }
 view(id){
  if(this.journey?.outside||this.journey?.a.cross)return;
  if(this.journey?.running&&!this.journey.sit())return;
  if(!views.find(([k])=>k===id))return;
  this.windowSide=0;this.world.setView(id);this.dirty=true;this.renderStatic();
 }
 window(){
  const w=this.world;
  if(w.view!=='passenger')return;
  this.windowSide=this.windowSide===0?1:this.windowSide===1?-1:0;
  // A drop to seated eye level puts the window, rather than the top
  // weather strip, at eye height. Never lean into an occupied seat.
  const sign=this.windowSide,car=w.train.cars[w.carIndex];
  const z=w.train.passenger.z+w.walk;
  const near=w.commuters?.people?.some(p=>p.car===car&&sign*p.seat.x>0&&Math.abs(p.seat.z-z)<.72);
  const room=car.profile.width*.5-.61;
  w.side=sign*(near?.29:Math.min(.79,room));
  w.windowDrop=sign?(near?.096:.209):0;
  w.pan=-sign*1.539;
  w.tilt=sign?.061:0;
  w.zoom=sign?.787:1;
  this.dirty=true;this.renderStatic();
 }
 take(){
  const r=this.run;
  if(!r.automatic||this.journey?.outside)return;
  const live=r.live;
  r.takeControl();this.lastChange=r.clock;this.guideDismissed=false;
  this.view('cab');if(live)toast('Driving your own copy. The live train is unaffected.');
 }
 bindCab(){
  const w=this.world,d=w.driver;
  d.sound=e=>{
   if(e.on===false||this.settings.sound&&!this.paused&&!this.panelPause)this.audio?.control?.(e);
  };
  d.notice=text=>toast(text,2100);
  d.announce=e=>this.event(e);
  w.onCabCommand=(name,n)=>this.cabCommand(name,n);
  w.onCabHint=(text,x,y)=>{
   const box=$('cabTooltip');show('cabTooltip',!!text&&this.hud);
   if(!text||!this.hud)return;
   setText('cabTooltip',text);
   box.style.left=clamp(x+12,5,Math.max(5,innerWidth-box.offsetWidth-8))+'px';
   box.style.top=clamp(y-box.offsetHeight-22,6,innerHeight-45)+'px';
  };
 }
 cabLabels(){
  const d=this.world.driver;
  if(!d.focus)return;
  const labels={headlamps:['Lights off','Lights dim','Lights on'][d.headlamps],
   wipers:'Wipe: '+d.wiperMode,cabLamp:d.cabLamp?'Cab on':'Cab off',enable:d.traction?'Traction':'Neutral'};
  for(const el of $('cabTouch').children){
   const key=el.dataset.cab;
   if(labels[key])el.textContent=labels[key];
   el.title=d.status(key);el.setAttribute('aria-label',el.title);
   if(key==='enable'||key==='cabLamp')el.setAttribute('aria-pressed',String(key==='enable'?d.traction:d.cabLamp));
  }
 }
 cabCommand(name,value){
  const r=this.run,w=this.world;
  if(!r||r.ended||r.automatic||this.journey?.outside)return;
  if(name==='desk'&&w.view!=='cab')this.view('cab');
  const d=w.driver;
  const ok=name==='lever'?d.lever(value):d.command(name);
  if(ok&&name==='desk'){
   w.pan=0;w.tilt=0;w.zoom=1;w.onCabHint?.('');
   this.guideDismissed=true;this.renderStatic();
  }
  if(ok)this.cabLabels();
  if(ok&&['wipers','cabLamp','headlamps','enable'].includes(name))toast(d.status(name).replace(/ \([A-Z]\)$/,''),1200);
  if(ok&&name==='emergency'&&!d.eb)toast('Brake reset. Controller in neutral.',1700);
  this.audioTick();this.updateHUD();this.dirty=true;
 }
 action(name,button){
  if(name==='map'){this.leave();return true}
  if(name==='reverse'){this.restart(button.dataset.path);return true}
  if(!this.active)return false;
  const r=this.run,w=this.world;
  if(this.photo.action(name))return true;
  if(this.journey.action(name,button))return true;
  if((this.journey.running||this.journey.a.cross)&&['control','power','brake','coast','emergency','door','desk','signal'].includes(name))return true;
  if(this.journey.outside&&['window','cycle','camera'].includes(name))return true;
  if(this.journey.outside&&this.journey.live&&(name==='rate'||name==='pause')){
   toast('Live service keeps moving while you wait.');return true;
  }
  switch(name){
   case 'camera':this.view(button.dataset.view);break;
   case 'cycle':this.view(views[(views.findIndex(([k])=>k===w.view)+1)%views.length][0]);break;
   case 'window':this.window();break;
   case 'pause':if(r.ended&&!this.journey.running)this.summary();else this.freeze(!this.paused);break;
   case 'rate':this.detach('Playback speed changes this to a simulated ride.');this.rate=this.rate===4?1:this.rate*2;this.renderStatic();break;
   case 'sound':this.settings.sound=!this.settings.sound;if(this.settings.sound)this.audio.resume();this.renderStatic();this.audioTick();break;
   case 'hud':this.hud=!this.hud;this.renderStatic();break;
   case 'hideHint':this.guideDismissed=true;show('guide',false);break;
   case 'control':
    if(r.automatic)this.take();
    else if(w.driver.eb)toast('Reset the emergency brake before switching to Auto.',2200);
    else{w.driver.resetAuto();r.handBack();this.renderStatic();this.updateHUD();toast('Automatic driver on. Continue to watch from any camera.')}
    break;
   case 'power':case 'brake':case 'coast':case 'emergency':case 'door':case 'desk':
    this.take();this.cabCommand(name);break;
   case 'load':panel('load','Passenger load',loadDetails(this.loadReading()));break;
   case 'itinerary':this.showStops(r.path,this.journey.outside?r.path.stops.indexOf(this.journey.atStation):r.next);break;
   case 'full':try{if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('Fullscreen is unavailable here.'));else toast('Fullscreen is unavailable here.')}catch{toast('Fullscreen is unavailable here.')}break;
   default:return false;
  }
  this.dirty=true;return true;
 }
 key(e){
  if(this.photo.key(e)||this.journey?.key(e))return;
  const k=e.key.toLowerCase();
  if(cabKeys[k]&&!this.run.automatic){
   e.preventDefault();if(!e.repeat)this.cabCommand(cabKeys[k]);return;
  }
  if((k==='q'||k==='e')&&this.world.view==='exterior'){
   e.preventDefault();const w=this.world;
   w.orbitAlong=clamp(w.orbitAlong+(k==='e'?-1:1)*(e.repeat?.44:2.25),-2,Math.max(0,w.train.total-7));
   this.dirty=true;return;
  }
  if((k==='q'||k==='e')&&this.world.view==='passenger'){
   e.preventDefault();const w=this.world,car=w.train.cars[w.carIndex];
   const reach=car.length*.5-(car.profile.heritage?2.55:2.80);
   w.walkGoal=clamp(w.walkGoal+(k==='e'?-1:1)*(e.repeat?.092:.60),-reach-w.train.passenger.z,reach-w.train.passenger.z);
   this.dirty=true;return;
  }
  const id={w:'power',arrowup:'power',s:'brake',arrowdown:'brake',x:'coast',' ':'emergency',d:'door',c:'cycle',v:'window',p:'pause',h:'hud',f:'full',m:'sound',a:'control',escape:'map','1':'cab','2':'passenger','3':'exterior','4':'trackside'}[k];
  if(!id)return;
  e.preventDefault();if(e.repeat&&!['power','brake'].includes(id))return;
  if(views.some(([key])=>key===id))this.view(id);else this.action(id);
 }
}
