import {prepareLayers} from './materials.js';
import {calendarAt} from './sky-boston.js';
import {$,icon,esc,badge,tint,time4,hourOf,localClock,weatherIcon,weatherNames,loadAsset,toast,setText,setHTML,show,nextPaint,panel,dismiss} from './common.js';
import {createMetricFrame,clamp,nearestStop,sectionAt} from './geometry.js';
import {Run,MPH,routeName,vehicleTag,scenario,formatDistance} from './service.js';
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
 constructor({network,paths,settings,getFleet,now,onExit,showStops}){
  Object.assign(this,{network,paths,settings,getFleet,now,onExit,showStops});
  this.generation=0;this.loading=false;this.pending=[];this.run=null;this.world=null;this.audio=null;
  this.rate=1;this.paused=false;this.hud=true;this.lastFrame=0;this.tabs=views;
  this.lastTouch=0;this.guideDismissed=false;this.panelPause=false;
  // Keep a manual driver from missing a platform while adjusting settings.
  // An observed train stays on the clock unless the user explicitly pauses.
  const modal=$('modal');
  new MutationObserver(()=>{
   const next=Boolean(this.active&&modal.open&&!this.run.live&&!this.run.ended);
   if(this.panelPause===next)return;
   this.panelPause=next;
   if(this.active){this.lastFrame=performance.now();this.dirty=true;this.audioTick()}
  }).observe(modal,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',()=>{
   if(!this.run)return;
   if(document.hidden){this.freeze(true);if(this.run.live)this.detach('Live follow stopped while the page was hidden.')}
   else this.lastFrame=performance.now();
  });
  $('views').innerHTML=views.map(([id,sym,name])=>'<button data-do="camera" data-view="'+id+'" title="'+name+'" aria-label="'+name+'">'+icon(sym,18)+'<span>'+name+'</span></button>').join('');
  $('effort').innerHTML='<i></i>'.repeat(10);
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
  this.caption=null;show('caption',false);this.started=this.now();this.adaptive=false;this.windowSide=0;
  tint(path.route);
  setHTML('loadingMark',badge(path.route));setText('loadingText','To '+path.headsign);
  setText('loadingDetail','Preparing '+routeName(path.route)+' · '+vehicleTag(vehicle));
  show('loading');show('guide',false);show('toast',false);show('ride');show('hud');show('unhide',false);show('home',false);
  this.audio=createAudio();this.audio.volume(this.settings.volume);
  if(this.settings.sound)this.audio.resume().then(ok=>{if(!ok&&serial===this.generation){this.settings.sound=false;this.renderStatic()}});
  try{
   const [city,terrain,sky,alignment]=await Promise.all([loadAsset('city-world'),loadAsset('city-terrain'),loadAsset('sky',true),loadAsset('transit-rail'),prepareLayers()]);
   if(serial!==this.generation)return;
   setText('loadingDetail','Laying track and placing '+path.stops.length+' stations');
   await nextPaint();if(serial!==this.generation)return;
   const frame=createMetricFrame(path,terrain,alignment);
   const run=this.run=new Run(path,frame,vehicle,mode,event=>this.event(event));
   this.frame=frame;this.isLiveFollow=run.live;
   if(run.live&&Date.now()/1000-vehicle.updated>120){run.live=false;this.isLiveFollow=false}
   this.startDistance=run.d;this.via=custom.via||'';
   this.summaryShown=false;
   this.timeOffset=0;
   setText('loadingDetail','Preparing lights, reflections and cabin sound');
   await nextPaint();if(serial!==this.generation)return;
   const canvas=freshScreen();
   const world=this.world=new World({canvas,network:this.network,run,data:{...city,terrain,alignment},sky,quality:this.settings.quality,reduced:this.settings.reduced});
   const gl=world.renderer.getContext();
   const debug=gl.getExtension('WEBGL_debug_renderer_info');
   const software=debug&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
   if(software&&this.settings.quality==='low'){
    world.resolution=.55;world.resize();
   }
   this.software=Boolean(software);
   world.setView(custom.view||(mode==='drive'?'cab':'passenger'));
   if(custom.cam)Object.assign(world,custom.cam);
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
  this.generation++;this.loading=false;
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
  if(e.kind==='miss'){toast('Missed '+e.station+'. Continue to the next station.');return}
  const doors=e.route==='Mattapan'?'':e.side===-1?' · Doors on the left':e.side===1?' · Doors on the right':e.side===0?' · Both sides':'';
  const destination=e.station===e.headsign?' · Last stop':' · To '+e.headsign;
  const text=e.kind==='approach'?'Approaching '+e.station+doors:e.kind==='depart'?'Next stop: '+e.station+doors:e.station+destination;
  this.caption={text,until:(this.run?.clock||0)+6};
  this.pending.push(e);
 }
 params(){
  const {settings:s,run:r}=this;
  const synced=s.sun==='boston'||s.sun==='auto'&&this.isLiveFollow;
  const src=synced?hourOf(Date.now()/1000):s.hour;
  const speed=s.sun==='cycle'?60:synced?0:1;
  this.hour=(src+(r.clock-(r.clockStart||0))*speed/3600)%24;
  return {weather:s.weather,hour:this.hour,fleet:this.getFleet(),calendar:calendarAt(synced?Date.now()/1000:this.started)};
 }
 audioTick(){
  const {audio,run:r,world:w,settings:s}=this;if(!r||!audio||!w)return;
  const base={...w.audioInfo,speed:r.speed,acceleration:r.a,curve:r.frame.curve(r.d),door:r.door,route:r.path.route,
   station:r.path.stops[nearestStop(r.path,r.d)].name,section:sectionAt(r.path,r.d).type,
   view:w.view,time:r.clock,muted:this.paused||this.panelPause||!s.sound,side:r.side,trainId:r.vehicle.id,
   variant:w.train.fleet,doorCommand:r.commandOpen?'open':r.door>0?'close':''};
  audio.update(base);
  if(!s.sound||this.paused){this.pending.length=0;return}
  if(this.panelPause)return;
  if(audio.ready)while(this.pending.length)audio.announce(this.pending.shift()).catch(()=>{});
 }
 guide(){
  if(!this.run||this.guideDismissed||!this.settings.hints){show('guide',false);return}
  const r=this.run;
  let hint;
  const duration=r.automatic?10:23;
  if(r.automatic){
   hint=this.world.view==='passenger'?'Drag to look around. Pinch or scroll to zoom. Try a window seat or switch cameras above.':'Drag to look around. Pinch or scroll to zoom. Switch cameras above or take the controls.';
  }else if(r.commandOpen){
   hint='Close doors with D, then use + or W to add power. Start with two notches.';
  }else if(r.door>0)hint='Wait for the doors to close. The traction interlock holds the train still.';
  else hint='W / S adjust power and brake. X coasts. Stop at the marker before opening doors with D.';
  if(r.clock-this.lastChange>duration){show('guide',false);return}
  setHTML('guide','<span>'+hint+'</span><button data-do="hideHint" aria-label="Dismiss tip">'+icon('close',16)+'</button>');show('guide');
 }
 renderStatic(){
  const {world:w,run:r}=this;if(!r||!w)return;
  const drive=!r.automatic;
  setHTML('routeBox',badge(r.path.route)+'<span><b>'+esc(r.path.headsign)+'</b><small>'+esc(r.live?'Live follow':drive?'Driving · simulation':'Ride · simulation')+'<span class="railSeries"> · '+esc(w.train.series||routeName(r.path.route))+'</span></small></span>'+icon('down',15));
  for(const el of $('views').children){el.classList.toggle('active',w.view===el.dataset.view);el.setAttribute('aria-pressed',String(el.classList.contains('active')))}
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
  $('sound').setAttribute('aria-label',$('sound').title);show('pauseSign',this.paused&&this.hud);show('hud',this.hud);show('unhide',!this.hud);
  const {weather}=this.settings;
  setHTML('weatherHUD','<button class="dark" title="Weather and lighting" data-do="settings">'+icon(weatherIcon(weather),17)+(this.settings.linkedWeather?'Logan · ':'')+weatherNames[weather]+'</button>');
 }
 updateHUD(){
  const {run:r}=this;if(!r||!this.hud)return;
  const cue=this.caption,activeCaption=Boolean(this.settings.captions&&cue&&cue.until>r.clock);
  show('caption',activeCaption);if(activeCaption)setText('caption',cue.text);
  const prev=r.path.stops[r.next-1];
  setText('nextCaption',r.ended?'Terminus':r.docked||r.commandOpen?'At station':'Next station');
  setText('distance',r.docked||r.commandOpen?'On platform':r.remaining<0?'Overshot':formatDistance(r.remaining));
  setText('nextName',r.stop.name);
  const f=prev?clamp(1-r.remaining/Math.max(1,r.stop.d-prev.d),0,1):1;
  $('stopLine').firstElementChild.style.width=(f*100).toFixed(2)+'%';
  const section=sectionAt(r.path,r.d);
  setText('roadway',r.live?'Live · interpolated':categories[section.type]||'Surface');
  setText('simTime',time4(this.hour??this.settings.hour));
  const mph=Math.max(0,Math.round(r.speed*MPH)),limit=Math.round(r.limit*MPH);
  setText('mph',mph);setText('cap',limit);$('cap').title='Modeled advisory speed, mph';
  $('dial').style.strokeDasharray=(Math.min(1,mph/55)*75)+' 100';
  setText('warning',r.message);
  const g=$('mph').closest('.gauges');g.classList.toggle('over',mph>limit+1);g.classList.toggle('warn',r.remaining<r.brakingDistance+10&&r.speed>.1);
  const c=$('effort').children;
  if(this.oldLever!==r.lever){
   for(let i=0;i<10;i++){
    const a=i-5;
    c[i].style.backgroundColor=a<0&&r.lever<=a?'#f39c65':a>0&&r.lever>=a?'#5bdbb7':'';
   }
   this.oldLever=r.lever;
  }
  setText('driveType',r.automatic?r.live?'FOLLOW':'AUTO':'MANUAL');
  const target=r.docked?'Doors '+(r.side<0?'left':r.side>0?'right':'both sides'):'Brake dist. '+formatDistance(Math.max(0,r.brakingDistance));
  setText('stopTarget',target);setText('notch',r.lever===-5?'EB':r.lever<0?'B'+-r.lever:r.lever>0?'P'+r.lever:'N');
  setHTML('doors',icon('door',17)+'<span>'+(r.commandOpen?'Close':'Open')+'</span>');
  $('doors').classList.toggle('open',r.commandOpen);
  this.guide();
 }
 tick(ts){
  if(!this.active)return;
  const {run:r,world:w}=this;
  const raw=(ts-this.lastFrame)/1000;this.lastFrame=ts;
  if((this.paused||this.panelPause)&&!this.dirty&&Math.abs(w.walkGoal-w.walk)<.002)return;
  if(!this.paused&&!this.panelPause){
   if(r.live&&Date.now()/1000-r.observation.updated>120)this.detach('This train stopped reporting. Continuing in simulation.');
   const seconds=trim(raw,0,.40);
   r.advance(seconds*this.rate);
  }
  this.dirty=false;
  const env=this.params();
  w.render(env);this.audioTick();this.updateHUD();
  if(!this.summaryShown&&r.ended){this.summaryShown=true;this.summary()}
  if(!this.paused&&ts-this.lastResize>4300&&this.settings.quality!=='high'){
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
  if(value&&this.run.live)this.detach('Paused. This ride is now a separate simulation.');
  this.paused=value;this.lastFrame=performance.now();this.dirty=true;
  this.renderStatic();this.audioTick();
 }
 view(id){
  if(!views.find(([k])=>k===id))return;
  this.windowSide=0;this.world.setView(id);this.dirty=true;this.renderStatic();
 }
 window(){
  const w=this.world;
  if(w.view!=='passenger')return;
  this.windowSide=this.windowSide===0?1:this.windowSide===1?-1:0;
  w.side=this.windowSide*.32;
  w.pan=-this.windowSide*1.53;
  w.tilt=this.windowSide?.036:0;
  w.zoom=this.windowSide?.88:1;
  this.dirty=true;this.renderStatic();
 }
 take(){
  const r=this.run;
  if(!r.automatic)return;
  const live=r.live;
  r.takeControl();this.lastChange=r.clock;this.guideDismissed=false;
  this.view('cab');if(live)toast('Driving your own copy. The live train is unaffected.');
 }
 lever(n){
  if(this.run.ended)return;
  this.take();
  if(this.run.interlock&&n>0){toast(this.run.commandOpen?'Close doors first (D).':'Wait for the doors to finish closing.',1700);return}
  this.run.setLever(n);
  this.updateHUD();this.dirty=true;
 }
 action(name,button){
  if(name==='map'){this.leave();return true}
  if(name==='reverse'){this.restart(button.dataset.path);return true}
  if(!this.active)return false;
  const r=this.run,w=this.world;
  switch(name){
   case 'camera':this.view(button.dataset.view);break;
   case 'cycle':this.view(views[(views.findIndex(([k])=>k===w.view)+1)%views.length][0]);break;
   case 'window':this.window();break;
   case 'pause':if(r.ended)this.summary();else this.freeze(!this.paused);break;
   case 'rate':this.detach('Playback speed changes this to a simulated ride.');this.rate=this.rate===4?1:this.rate*2;this.renderStatic();break;
   case 'sound':this.settings.sound=!this.settings.sound;if(this.settings.sound)this.audio.resume();this.renderStatic();this.audioTick();break;
   case 'hud':this.hud=!this.hud;this.renderStatic();break;
   case 'hideHint':this.guideDismissed=true;show('guide',false);break;
   case 'control':if(r.automatic)this.take();else{r.handBack();this.renderStatic();this.updateHUD();toast('Automatic driver on. Continue to watch from any camera.')}break;
   case 'power':this.lever(r.automatic?1:r.lever+1);break;
   case 'brake':this.lever(r.automatic?-1:r.lever-1);break;
   case 'coast':this.lever(0);break;
   case 'emergency':this.lever(-5);break;
   case 'door':
    this.take();
    if(!r.toggleDoors())toast(r.commandOpen?'Wait until the doors are open.':r.speed>.055?'Come to a complete stop before opening doors.':'Stop at the station marker to open doors.',2150);
    this.updateHUD();break;
   case 'itinerary':this.showStops(r.path,r.next);break;
   case 'full':try{if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('Fullscreen is unavailable here.'));else toast('Fullscreen is unavailable here.')}catch{toast('Fullscreen is unavailable here.')}break;
   default:return false;
  }
  this.dirty=true;return true;
 }
 key(e){
  const k=e.key.toLowerCase();
  if((k==='q'||k==='e')&&this.world.view==='exterior'){
   e.preventDefault();const w=this.world;
   w.orbitAlong=clamp(w.orbitAlong+(k==='e'?-1:1)*(e.repeat?.44:2.25),-2,Math.max(0,w.train.total-7));
   this.dirty=true;return;
  }
  if((k==='q'||k==='e')&&this.world.view==='passenger'){
   e.preventDefault();const w=this.world,car=w.train.cars[0];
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
