import {loadAsset,readSlice} from './packs.js';
import {foley, voices} from './audio-assets.js';
import {listenerSpace,createStepPlan,acousticAperture} from './audio-spatial.js';
import {wiperEnvelope} from './audio-wipers.js';
import {createLandmarkSound} from './landmark-audio.js';
import {createPorterSound} from './porter-sound.js';
import {authoredPA,jointBeat,phraseGap,speakerCharacter} from './audio-character.js';
import {murmurField,createMurmurPlan} from './car-murmur.js';
import {createPassengerVoices} from './passenger-voices.js';

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:a));
const step=(a,b,x)=>{const y=clamp((x-a)/(b-a)); return y*y*(3-2*y)};
const exteriorLaunchToneDuck=[.57,.48,.44,.65,.55,.46,.36];
const profiles={
  red:{motor:'ac',rpm:7.75,carrier:488,base:64,weight:.93,door:'crrc',road:'red-roll',hiss:1},
  orange:{motor:'ac',rpm:7.95,carrier:505,base:65,weight:.97,door:'crrc',road:'orange-roll',hiss:1},
  vintageRed:{motor:'dc',rpm:7.02,carrier:111,base:38,weight:1.13,door:'vintageRed',road:'red-roll',hiss:1.19},
  legacyRed:{motor:'ac',rpm:7.3,carrier:338,base:56,weight:1.08,door:'legacy',road:'red-roll',hiss:1.15},
  blue:{motor:'ac',rpm:9.6,carrier:365,base:62,weight:1.02,door:'blue',road:'blue-roll',hiss:.91},
  type7:{motor:'chopper',rpm:10.6,carrier:217,base:40,weight:1.05,door:'pneumatic',road:'green-roll',hiss:1.11},
  type8:{motor:'ac',rpm:10.1,carrier:332,base:51,weight:.91,door:'pneumatic',road:'type8-roll',hiss:1.05},
  type9:{motor:'ac',rpm:8.5,carrier:528,base:54,weight:.79,door:'lrv',road:'type9-roll',hiss:.18},
  pcc:{motor:'dc',rpm:9.8,carrier:86,base:24,weight:1.03,door:'pcc',road:'pcc-roll',hiss:.93}
};

function getProfile(route,variant){
  const r=String(route || 'Red').toLowerCase(), v=String((typeof variant==='object'?variant?.fleet:variant) || '').toLowerCase();
  if(r==='mattapan')return profiles.pcc;
  if(r.startsWith('green')) {
    if(/(?:type[ -]*|^)9(?:\b|$)|^39\d{2}$/.test(v))return profiles.type9;
    if(/(?:type[ -]*|^)7(?:\b|$)|^3[67]\d{2}$/.test(v))return profiles.type7;
    return profiles.type8;
  }
  if(r==='red' && /1[567]\d{2}|red1[567]/.test(v))return profiles.vintageRed;
  if(r==='red' && /18\d{2}|red18|legacy/.test(v))return profiles.legacyRed;
  return profiles[r] || profiles.red;
}

export function railAcoustics({speed,acceleration,curve,tunnel,wet,door,route,view,variant,station,section,throttle,gear,trainDistance}={}){
  const p=getProfile(route,variant);
  const v=clamp(Math.abs(speed),0,40), w=clamp(wet), t=clamp(tunnel), open=clamp(door), a=clamp(acceleration,-3,3);
  const ext=view==='platform'||view==='exterior'||view==='orbit'||view==='trackside', cab=view==='cab', street=section==='street', bridge=section==='bridge'||section==='viaduct';
  const green=/^green/i.test(route ?? ''), mattapan=/mattapan/i.test(route ?? '');
  const mechanicalLoad=clamp(a/1.16);
  const controlLoad=Number.isFinite(throttle)&&gear!=='N'?clamp(throttle):0;
  const load=Math.max(mechanicalLoad,controlLoad*.74)*(open>.02?.04:1);
  // Nearby 1900-series drive motors are only one part of a pull-away heard from
  // the platform. Constrain the extra undercarriage texture to slow starts;
  // the calibrated interior, other stock and high-speed running keep their mix.
  const exterior1900=p===profiles.red&&ext&&/^red$/i.test(route??'');
  const launch=exterior1900?load*step(.045,.74,v)*(1-step(5.75,9.75,v)):0;
  const regen=Math.max(clamp(-a/1.34),Number.isFinite(throttle)?clamp(-throttle)*.81:0)*step(.8,7,v), running=step(.08,2.8,v);
  const nearTight=green&&/boylston/i.test(station ?? '')&&t>.5;
  const radius=Math.abs(curve)||0;
  let curveStress=step(green?.0035:mattapan?.0048:.006,green?.019:mattapan?.032:.036,radius);
  if (nearTight) curveStress=clamp(curveStress*1.24);
  const squeal=curveStress*step(1.9,5.2,v)*(1-.47*w)*(green?1:mattapan?.8:.22);
  const brake=Math.max(clamp(-a/1.3),Number.isFinite(throttle)?clamp(-throttle)*.86:0)*step(.16,.95,v)*(1-step(4.6,9.5,v))*p.hiss;
  const roll=running*Math.pow(v/18,.63)*p.weight*(bridge?1.16:1);
  const face=ext?.84:cab?.77:1;
  const dry=ext?.92:cab?.72:.84;
  const shaft=p.base + v*p.rpm + load*12 + regen*7;
  const asynchronous=p.motor==='ac';
  const stages=asynchronous?1+Math.round(step(.3,7,v)*3):1;
  return {
    p,v,w,t,open,ext,cab,street,bridge,load,launch,exterior1900,regen,brake,roll,squeal,nearTight,green,mattapan,curveSign:Math.sign(curve)||0,
    shaft,carrier:p.carrier*(asynchronous?[1,1,.79,1.15,.94][stages]:1)+(asynchronous?shaft*.39:0),
    pulse:p.motor==='dc'?28+v*2.5:38+v*3.9,
    driveGain:(.156*load+.131*regen+.010*running)*face*(.34+.66*step(0,2.1,v)),
    roadGain:roll*.67*dry*(.80+.26*t+.24*open),
    filteredNoise:roll*.16*dry*(.73+.4*t+.36*open),
    bodyNoise:(.040+.035*running)*(ext?.48:cab?.67:1)*(1-open*.12),
    windGain:(1-t)*(.015+.094*step(4,23,v))*(ext?1:cab?.56:.43),
    rainGain:w*(1-t*.97)*(ext?.21:(.043+.095*open)),
    tunnelWet:t*(view==='platform'?.66:ext?.50:cab?.18:.34),
    airCutoff:ext?8500:cab?2200+2200*open:3600+2300*open,
    impactSpacing:street?11.7:mattapan?14.7:bridge?19.7:green?23.7:34.4
  };
}

const transfers={
  'Airport':'airport','Ashmont':'mattapan','Back Bay':'rail','JFK/UMass':'commuter','Porter':'commuter',
  'Quincy Center':'commuter','Ruggles':'commuter','South Station':'south',
  'Downtown Crossing':['red','orange'],'Park Street':['red','green'],'Government Center':['green','blue'],
  'Haymarket':['orange','green'],'State':['orange','blue'],'North Station':'north',
  'Copley':'eBranch'
};

export function announcementCues({kind,station='',headsign='',route='Red',side,terminal=false,platformTrack=null}={}){
  if(kind==='platformNotice')return {voice:'platform',keys:['platformNotice']};
  if(kind==='platformApproach'||kind==='platformArrive'){
    const named=kind==='platformApproach'&&route==='Red'&&headsign==='Alewife'&&
      (platformTrack==='Braintree'||platformTrack==='Ashmont');
    return {voice:'platform',keys:headsign?[kind+':'+route+':'+headsign+(named?':'+platformTrack:'')]:[]};
  }
  const light=/^(green|mattapan)/i.test(route), pcc=/^mattapan/i.test(route);
  const current=String(route || 'Red').replace(/-.+$/,'').toLowerCase();
  station=String(station).trim(); headsign=String(headsign).trim();
  const end=terminal||station&&station.toLowerCase()===headsign.toLowerCase();
  const dest=headsign && !end && `to:${headsign}`;
  let next=side===-1?'left':side===1?'right':side===0?'both':null;
  const ps=station==='Park Street'&&side===0;
  const elevator=ps?(light?'parkElevatorLight':'parkElevator'):null;
  if(pcc){
    next=null;
    if(kind==='approach')return {voice:'pcc',keys:[]};
  }
  let transfer=transfers[station];
  if(Array.isArray(transfer)) transfer='x'+(transfer.find(t=>t!==current) || '');
  if(transfer==='mattapan'&&pcc)transfer='xred';
  if(transfer==='north')transfer=light?'northGreen':'northOrange';
  if(transfer==='eBranch'&&(!/^Green-[BCD]$/i.test(route)||/^(government center|north station|union square|medford\/tufts|park street)$/i.test(headsign)))transfer=null;
  let keys=[];
  if(kind==='approach') keys=[station&&'approach:'+station,next,elevator,transfer,end&&'end'];
  if(kind==='arrive'||kind==='boarding') keys=[station?'arrive:'+station:'board',end&&kind==='arrive'?'end':dest];
  if(kind==='depart'||kind==='next')keys=[station&&'next:'+station,next,elevator];
  if(kind==='close') keys=['close'];
  return {voice:pcc?'pcc':light?'light':'rapid',keys:keys.filter(Boolean)};
}

function seedRandom(seed=21828){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0) / 4294967296;
}
const recentParams=new WeakMap();
const param=(p,x,t,lag=.08)=>{
  const last=recentParams.get(p);
  if(last!==undefined && Math.abs(x-last)<Math.max(.0002,.0006*Math.abs(last)))return;
  p.setTargetAtTime(x,t,lag);recentParams.set(p,x);
};
function filter(c,kind,f,q=.707){
  const n=c.createBiquadFilter();n.type=kind;n.frequency.value=f;n.Q.value=q;return n;
}
function makeGain(c,d,value=0){
  const n=c.createGain();n.gain.value=value;if(d)n.connect(d);return n;
}
function stereoPan(c,d,value=0){
  if(!c.createStereoPanner)return d;
  const n=c.createStereoPanner();n.pan.value=value;n.connect(d);return n;
}
function makeNoise(c,frames,rand,channels=1,color=0){
  const b=c.createBuffer(channels,frames,c.sampleRate);
  for(let ch=0;ch<channels;ch++) {
    const w=b.getChannelData(ch);let smooth=0;
    for(let i=0;i<w.length;i++){const x=rand()*2-1;smooth=.80*smooth+.20*x;w[i]=x*(1-color)+smooth*color}
    const pad=128;
    for(let i=0;i<pad;i++){w[i]*=i/pad; w[w.length-1-i]*=i/pad}
  }
  return b;
}
function makeImpulse(c,rand){
  const dt=1/c.sampleRate,n=Math.round(.94*c.sampleRate),b=c.createBuffer(2,n,c.sampleRate);
  for(let ch=0;ch<2;ch++){
    const data=b.getChannelData(ch);
    let smooth=0;
    for(let i=0;i<n;i++){
      const x=rand()*2-1,t=i*dt;smooth=.46*smooth+.54*x;
      data[i]=smooth*Math.exp(-t*5.25)*Math.min(t/.10,1)*.085;
    }
    const times=[.028,.049,.071,.092,.127,.171,.236,.303];
    for(let i=0;i<times.length;i++){
      const j=Math.round((times[i]+ch*(.0024+i*.00012))*c.sampleRate);
      data[j]+=(i%3===0?1:-1)*.24*Math.exp(-i*.23);
    }
  }
  return b;
}

// With a short dwell the next-stop cue can arrive halfway through the
// destination's final syllable. Wait for the end of this car's current PA,
// without letting platform announcements or old calls form a queue.
export function paContinuation(previous,event,now){
 if(!previous||!['boarding','arrive'].includes(previous.kind)||!['depart','next'].includes(event.kind))return 0;
 if(previous.route!==event.route||previous.headsign!==event.headsign)return 0;
 const gap=previous.until-now;
 return gap>0&&gap<1.65?previous.until:0;
}

export function createAudio({context=null,destination=null}={}){
  let previousPA=null;
  let c=context, graph, initializing, disposed=false, targetVolume=.75, muted=false, eventId=0, speakers=new Set();
  let lastState,lastTime,lastRoute='',lastTrain,doorMotion=0,locator=0,distance=0,jointScale=1,lastTick=0,squelch=0,latch=false;
  let activeRoll='',loopA,recordedKey='',recordedMotor,voiceDuckUntil=0,previousGear='',previousNotch=null,controlAt=-9,pressure=.82,compressorOn=false,compressorUntil=0,signalHold=null,selectedDoppler=1;
  const passers=new Map(), curveLoops=new Map(), beds=new Map(), bedRetryAt=new Map(), planStep=createStepPlan();
  const decoded=new Map(), effects=new Map(), rand=seedRandom();
  const rainRand=seedRandom(30861), jointRand=seedRandom(98460), paRand=seedRandom(48371);
  const murmurPlan=createMurmurPlan(seedRandom(28713));
  let murmurBuffer=null,murmurPending=null,murmurRetryAt=0,murmurScene=null;
  const murmurs=new Set();
  let lastWiperPhase,lastWiperClock,lastWindshieldTrain,nextDrop=0;
  let porterSound=null,passengerVoices=null,landmarkSound=null;
  const offline=typeof context?.startRendering==='function';
  const usable=()=>graph && (c.state==='running'||offline&&c.state==='suspended') && !disposed;
  function decode(key,base64,cache=decoded,cacheCount=9){
    if (!base64||!c||disposed) return Promise.resolve(null);
    if(cache.has(key)){
      const v=cache.get(key);
      cache.delete(key);cache.set(key,v);return v;
    }
    const work=Promise.resolve().then(async()=>{
      const bytes=Array.isArray(base64)?await readSlice(base64):Uint8Array.from(atob(base64),x=>x.charCodeAt(0)).buffer;
      return disposed?null:c.decodeAudioData(bytes);
    }).catch(()=>{if(cache.get(key)===work)cache.delete(key);return null});
    cache.set(key,work);
    if(cache.size>cacheCount) cache.delete(cache.keys().next().value);
    return work;
  }
  function sample(key){return decode(key,foley[key],effects,32);}
  function prepare(route){
    // Only the selected vehicle's PA bank is needed before departure.
    const kind=route==='Mattapan'?'pcc':route?.startsWith('Green')?'light':'rapid';
    const pack=voices[kind].chunks[0];
    if(Array.isArray(pack))loadAsset(pack[0],true).catch(()=>{});
  }
  async function preload(){
    if(!usable())return false;
    const buffers=await Promise.all(Object.keys(foley).map(sample));
    return buffers.every(Boolean);
  }
  function bufferShot(buffer,dest,t,{offset=0,length,rate=1,amp=1,pan=0,attack=.01,release=.07,mono=false}={}){
    if(!buffer||!usable())return null;
    const dur=Math.min((buffer.duration-offset)/rate,length??Infinity);
    if(dur<=0)return null;
    const v=c.createBufferSource();v.buffer=buffer;v.playbackRate.value=rate;
    const side=stereoPan(c,dest,clamp(pan,-1,1)),g=makeGain(c,side);
    // A spatialized fragment is one point field. Downmix before panning
    // so the recording's microphone bias cannot imply the wrong seat.
    if(mono){g.channelCount=1;g.channelCountMode='explicit';}
    v.connect(g);g.gain.value=0;g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(amp,t+Math.min(attack,dur*.22));
    g.gain.setValueAtTime(amp,Math.max(t+dur-release,t+Math.min(attack,dur*.22)));
    g.gain.linearRampToValueAtTime(0,t+dur);v.start(t,offset,dur*rate);
    v.onended=()=>{speakers.delete(v);v.disconnect();g.disconnect();if(side!==dest)side.disconnect()};
    return v;
  }
  function tone(dest,t,f,amp,len,{shape='sine',fall=0,attack=.010,pan=0}={}){
    const side=stereoPan(c,dest,pan),o=c.createOscillator(),g=makeGain(c,side);
    o.type=shape;o.frequency.value=f;
    if(fall)o.frequency.exponentialRampToValueAtTime(Math.max(18,f-fall),t+len);
    g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(Math.max(.00002,amp),t+attack);
    g.gain.exponentialRampToValueAtTime(.00001,t+len);
    o.connect(g);o.start(t);o.stop(t+len+.006);
    o.onended=()=>{o.disconnect();g.disconnect();if(side!==dest)side.disconnect()};
  }
  function hiss(t,amp,len,f,pan=0,dest=graph.vehicle){
    const side=stereoPan(c,dest,pan),o=c.createBufferSource(),g=makeGain(c,side),eq=filter(c,'bandpass',f,.67);
    o.buffer=graph.noise;
    o.connect(eq);eq.connect(g);
    g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(Math.max(.00002,amp),t+.038);
    g.gain.exponentialRampToValueAtTime(.00001,t+len);
    o.start(t,rand()*.8);o.stop(t+len+.008);o.onended=()=>{o.disconnect();g.disconnect();eq.disconnect();if(side!==dest)side.disconnect()};
  }
  function electricDoor(t,f,amp=.069,pan=0,len=.185){
    tone(graph.vehicle,t,f,amp,len,{pan,attack:.013});
    tone(graph.vehicle,t,f*3,.19*amp,len*.93,{pan});
    tone(graph.vehicle,t+.018,f*1.007,.11*amp,len*.85,{pan});
  }
  function playField(key,t,amp,pan=0,opt={}){
    return sample(key).then(buffer=>{
      if(!buffer||!usable())return false;
      const {bus=graph.vehicle,...opts}=opt;
      return Boolean(bufferShot(buffer,bus,Math.max(t,c.currentTime+.007),{amp,pan,...opts}));
    });
  }
  function doorPosition(st={}){
    const pan=Number.isFinite(st.doorPan)?clamp(.82*st.doorPan,-.9,.9):clamp((st.side||0)*.36,-1,1);
    const gain=Number.isFinite(st.doorDistance)?clamp(1.12/(1+.065*st.doorDistance),.54,1):1;
    return {pan,gain};
  }
  function arrivalChime(state,t){
    const {pan,gain:near}=doorPosition(lastState),gain=(state.ext?.67:state.cab?.59:1)*near;
    if (state.p.door==='crrc'){
      playField('crrc-open',t,.49*gain,pan).then(ok=>{
        if(!ok&&usable())electricDoor(c.currentTime+.01,588,.089*gain,pan,.21);
      });
    } else if(state.p.door==='blue'){
      playField('blue-door-mech',t,.54*gain,pan,{release:.16});
    } else if(state.p.door==='lrv'){
      electricDoor(t,747,.070*gain,pan,.26);
    }
    hiss(t+.085,((state.p.door==='pneumatic'||state.p.door==='pcc')?.22:.10)*gain,.33,1300,pan);
    tone(graph.vehicle,t+.067,174,.041*gain,.29,{shape:'triangle',pan,fall:77});
  }
  function closingChime(state,t){
    const {pan,gain:near}=doorPosition(lastState),gain=(state.ext?.65:state.cab?.64:1)*near;
    switch(state.p.door){
      case 'legacy':
        sample('red-chime').then(b=>{
          if(!usable())return;
          if(b)bufferShot(b,graph.vehicle,Math.max(t,c.currentTime+.006),{amp:.71*gain,pan});
          else for(let i=0;i<2;i++)electricDoor(Math.max(t,c.currentTime+.006)+i*.55,658,.15*gain,pan,.29);
        });
        break;
      case 'crrc':
        playField('crrc-close',t,.65*gain,pan,{rate:1}).then(ok=>{
          if(!ok&&usable())for(let i=0;i<4;i++)electricDoor(c.currentTime+.01+i*.247,588,.11*gain,pan,.156);
        });
        break;
      case 'vintageRed':
        playField('red-close-alt',t,.57*gain,pan,{rate:.985,release:.1}).then(ok=>{
          if(!ok&&usable()){electricDoor(c.currentTime+.01,496,.12*gain,pan,.29);electricDoor(c.currentTime+.56,496,.13*gain,pan,.29)}
        });
        break;
      case 'blue':
        // MBTA cites the 0700 closing sound as its reference for the CRRC opening cue.
        electricDoor(t,588,.121*gain,pan,.268);electricDoor(t+.319,588,.112*gain,pan,.266);
        break;
      case 'lrv':
      case 'pneumatic':
        for(let i=0;i<3;i++)electricDoor(t+i*.23,801,.071*gain,pan,.15);
        break;
      default:
        // PCC door operator and latch are mechanical; no modern locator alarm.
        break;
    }
  }
  function impact(t,s){
    const beat=jointBeat(s,jointRand()),detune=jointRand()*15-6;
    const amp=(.017+.061*step(1,21,s.v))*(s.bridge?1.24:1)*(s.ext?.83:s.cab?.74:1)*beat.shade;
    for(let i=0;i<2;i++){
      const pan=clamp(s.curveSign*.08+(i===0?-.14:.12),-.4,.4);
      const u=t+i*beat.delay,a=amp*(i? .86+jointRand()*.20:1);
      // The axle touches first, then the carbody rings. Fixed structural
      // modes replace the same downward-pitched knock used on every track.
      tone(graph.vehicle,u,beat.ring+detune,a,.208,{shape:'sine',attack:.004,pan});
      tone(graph.vehicle,u+.006,beat.ring*2.68+detune,a*.28,.084,{attack:.004,pan});
      hiss(u+.002,a*.37,.104,1170+beat.ring*3.7,pan);
    }
    return beat.nextScale;
  }
  function cabClick(t,kind='switch',value){
    const heavy=kind==='notch'||kind==='reverser';
    hiss(t,heavy?.12:.085,heavy?.113:.078,heavy?1850:2850,-.18,graph.local);
    tone(graph.local,t,heavy?209:494,heavy?.043:.027,.104,{shape:'triangle',fall:heavy?87:256,attack:.002,pan:-.17});
    if(heavy||kind==='door')hiss(t+.038,.055,.112,1500,.14,graph.local);
  }
  function gong(t,route,soft=false){
    const mattapan=route==='Mattapan',p=mattapan?771:655,a=soft?.120:.214;
    tone(graph.vehicle,t,p,a,mattapan?.98:.68,{attack:.002,fall:2,pan:-.23});
    tone(graph.vehicle,t,p*1.532,a*.41,mattapan?.79:.52,{attack:.002,pan:-.17});
    tone(graph.vehicle,t,p*2.187,a*.23,.36,{attack:.0015,pan:-.18});
    tone(graph.vehicle,t,p*2.76,a*.10,.195,{attack:.002,pan:-.18});
    hiss(t,.047,.078,2560,-.19);
  }
  function stopHorn(t){
    if(!signalHold)return;
    const old=signalHold;signalHold=null;
    old.g.gain.cancelScheduledValues(t);
    old.g.gain.setTargetAtTime(0,t,.033);
    for(const o of old.osc)try{o.stop(t+.18)}catch{}
  }
  function playHorn(t,route,held){
    stopHorn(t);
    const light=route?.startsWith('Green'),pcc=route==='Mattapan';
    if(pcc){gong(t,route);return}
    // Two selected brass fundamentals on rapid transit, an asymmetric shorter light-rail blast.
    const pitches=light?[438,519]:route==='Blue'?[389,490]:[341,436];
    const out=filter(c,'lowpass',light?2140:2450,.76);out.connect(graph.vehicle);
    const g=makeGain(c,out),osc=[];
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(light?.34:.39,t+.065);
    g.gain.setTargetAtTime(light?.29:.32,t+.10,.088);
    for(const [n,f] of pitches.entries()){
      for(const [h,level] of [[1,.36],[2,.17],[3,.061],[4,.028]]){
        const o=c.createOscillator(),v=makeGain(c,g,level*(n?.82:1));
        o.type='sine';o.frequency.setValueAtTime((f-9)*h,t);
        o.frequency.setTargetAtTime(f*h,t+.017,.034);
        o.connect(v);o.start(t+n*.007);osc.push(o);
        o.onended=()=>{v.disconnect();o.disconnect();if(o===osc.at(-1)){g.disconnect();out.disconnect()}};
      }
    }
    const end=t+(held?2.65:light?.36:.52);
    g.gain.setTargetAtTime(0,end,.043);
    for(const o of osc)o.stop(end+.27);
    signalHold={g,osc};
    hiss(t,.082,.211,2120,-.1);
  }
  function control(e={}){
    if(!usable())return false;
    const t=c.currentTime+.004;
    if(e.kind==='horn'&&e.on===false){stopHorn(t);return true}
    if(muted)return false;
    const route=e.route||lastState?.route||'Red';
    if(e.kind==='horn'){playHorn(t,route,e.on===true);return true}
    if(e.kind==='bell'){gong(t,route);return true}
    if(e.kind==='compressor'){
      if(e.on===false){compressorUntil=0;compressorOn=false;return true}
      compressorOn=true;compressorUntil=t+clamp(Number(e.duration)||4.2,.15,9);return true;
    }
    if(['switch','notch','reverser','door'].includes(e.kind)){
      controlAt=t;cabClick(t,e.kind,e.value);return true;
    }
    return false;
  }
  function footstep(stepInfo,t){
    if(landmarkSound?.foot(stepInfo,t))return;
    const speed=stepInfo.speed;
    const gain=(.34+.24*step(0,2.3,speed))*stepInfo.level;
    const pan=stepInfo.pan;
    const id=Math.floor(rand()*6);
    const motion=stepInfo.rate*(.93+.12*rand())*(.98+.057*step(1.3,3.0,speed));
    param(graph.footEq.frequency,stepInfo.brightness,t,.12);
    playField(stepInfo.asset,t,gain,pan,{bus:graph.footEq,offset:id*.50,length:.42,rate:motion,attack:.004,release:.057}).then(ok=>{
      if(!ok&&usable()&&!muted){
        hiss(c.currentTime+.004,.125*gain,.139,stepInfo.brightness*.31,pan,graph.footEq);
        tone(graph.footEq,c.currentTime+.006,124,.082*gain,.15,{fall:65,attack:.002,pan});
      }
    });
    if(stepInfo.key==='metal'||stepInfo.key==='gravel')hiss(t+.035,.065*gain,.17,stepInfo.key==='metal'?4200:2580,pan,graph.footEq);
  }
  function updateRoomBed(space,ap,t){
    const people=.61+.55*space.crowd;
    for(const [key,factor] of [['ambient-platform',1-ap.surface],['ambient-boston',ap.surface]]){
      const level=ap.level*factor*people;
      if(level>.008&&!beds.has(key)&&t>=(bedRetryAt.get(key)||0)){
        beds.set(key,null);
        sample(key).then(b=>{
          if(!usable()||!b){
            beds.delete(key);
            if(usable())bedRetryAt.set(key,c.currentTime+1.25);
            return;
          }
          bedRetryAt.delete(key);
          const g=makeGain(c,graph.bedEQ),source=c.createBufferSource();
          source.buffer=b;source.loop=true;source.connect(g);
          source.start(c.currentTime+.012,b.duration*.27);beds.set(key,{g,s:source});
        });
      }
      const bed=beds.get(key);
      if(bed)param(bed.g.gain,level,t,.24);
    }
    param(graph.bedEQ.frequency,ap.cutoff,t,.17);
    if(graph.bedPan.pan)param(graph.bedPan.pan,ap.pan,t,.14);
    param(graph.stationAir.gain,space.mounted?0:space.ambience*(.040+.022*ap.depth),t,.31);
    param(graph.carStationAir.gain,space.mounted?ap.level*(.142+.068*(1-ap.surface)):0,t,.24);
  }
  function updateMurmur(st,real,voicesNearby){
    const field=murmurField(st);
    if(!murmurBuffer&&field.level&&!murmurPending&&real>=murmurRetryAt){
      murmurPending=sample('ambient-boston').then(b=>{
        murmurPending=null;
        if(b&&!disposed)murmurBuffer=b;
        else murmurRetryAt=real+2.1;
      });
    }
    const speaking=voiceDuckUntil>real;
    // A separate bus protects intelligibility. Scene changes cutoff old
    // reflections; an announcement also ducks fragments already in flight.
    const gain=muted?0:field.level*(speaking?.23:voicesNearby?.62:1);
    param(graph.murmurGain.gain,gain,real,.061);
    param(graph.murmurH.frequency,field.passing?235:184,real,.15);
    param(graph.murmurL.frequency,field.passing?1180:1470,real,.15);
    param(graph.murmurRoom.gain,field.passing?.36:0,real,.08);
    param(graph.murmurCabin.gain,field.passing?0:.73,real,.08);
    const scene=String(st.trainId??'')+'/'+(field.level?st.view:'absent');
    if(scene!==murmurScene){
      murmurScene=scene;
      // A grain may have been queued across the seat or portal transition.
      for(const source of murmurs){try{source.stop(real+.009)}catch{}}
    }
    const grains=murmurPlan.take(real+.016,field,scene,muted||speaking||!murmurBuffer);
    for(const grain of grains){
      const shot=bufferShot(murmurBuffer,graph.murmurGain,grain.when,{...grain,mono:true});
      if(shot){
        murmurs.add(shot);
        const ended=shot.onended;
        shot.onended=()=>{murmurs.delete(shot);ended()};
      }
    }
  }
  function updateLoops(s,t){
    if(activeRoll!==s.p.road){
      const key=s.p.road;
      activeRoll=key;
      sample(key).then(buf=>{
        if(!usable()||activeRoll!==key||!buf)return;
        if(loopA){
          param(loopA.g.gain,0,c.currentTime,.06);
          const obsolete=loopA;
          obsolete.s.stop(c.currentTime+.4);
          obsolete.s.onended=()=>{obsolete.s.disconnect();obsolete.g.disconnect()};
        }
        const g=makeGain(c,graph.track), v=c.createBufferSource();
        v.buffer=buf;v.loop=true;v.connect(g);v.start(c.currentTime+.011,buf.duration*.24);
        loopA={s:v,g,ref:key};
      });
    }
    if(s.green&&s.squeal>.035){
      const key=s.nearTight?'boylston-screech':'green-screech';
      if(!curveLoops.has(key)){
        curveLoops.set(key,null);
        sample(key).then(b=>{
          if(!usable()||!b)return;
          const g=makeGain(c,graph.track),v=c.createBufferSource();
          v.buffer=b;v.loop=true;v.connect(g);v.start(c.currentTime+.008,b.duration*.18);
          curveLoops.set(key,{s:v,g});
        });
      }
    }
    const {exterior1900}=s;
    // Real Red wheel bed + a related CRRC family underframe recording.
    // The secondary sample is filtered running texture, not a claim of an exact 1900 recording.
    const layer=exterior1900?'red1900-underframe':s.p===profiles.type9?'type9-running':s.p===profiles.legacyRed&&s.ext?'red18-running':s.p===profiles.blue?'blue-traction':s.p===profiles.pcc?'pcc-traction':
      s.p===profiles.type7||s.p===profiles.type8?'green-traction':
      /^red/.test(String(lastState?.route||'').toLowerCase())&&!s.ext?'red-cabin-roll':'';
    if(recordedKey!==layer){
      recordedKey=layer;
      if(recordedMotor){
        const retired=recordedMotor;recordedMotor=null;
        param(retired.g.gain,0,c.currentTime,.081);
        retired.v.stop(c.currentTime+.49);
        retired.v.onended=()=>{retired.v.disconnect();retired.g.disconnect()};
      }
      if(layer)sample(exterior1900?'orange-roll':layer).then(b=>{
        if(!usable()||recordedKey!==layer||recordedMotor||!b)return;
        const v=c.createBufferSource(),g=makeGain(c,graph.track);
        v.buffer=b;v.loop=true;v.connect(g);v.start(c.currentTime+.011,b.duration*.24);
        recordedMotor={v,g};
      });
    }
    if(recordedMotor){
      const inRed=layer==='red-cabin-roll';
      const newRunning=layer==='red18-running'||layer==='type9-running';
      const applied=exterior1900?s.launch*(.40+s.roll*.17):
        newRunning?(s.load*.22+s.regen*.115+s.roll*.165)*(s.ext?1:.77):
        inRed?(.076+s.roll*.37)*(!s.ext?(s.cab?.83:1):0):s.load*.24+s.regen*.09+s.roll*.095;
      param(recordedMotor.g.gain,applied,t,.15);
      param(recordedMotor.v.playbackRate,clamp((exterior1900?.79+s.v*.034:inRed?.67+s.v*.026:.66+s.v*.037)*selectedDoppler,.53,1.54),t,.13);
    }
    if(loopA){
      param(loopA.g.gain,s.roadGain*(1+1.15*s.launch),t,.17);
      const r=s.p.road==='red-roll'?14.5:10.5;
      param(loopA.s.playbackRate,clamp((.57+(s.v/r)*.38)*selectedDoppler,.46,1.58),t,.14);
    }
    for(const [key,loop] of curveLoops){
      if(!loop)continue;
      const right=s.green&&(key==='boylston-screech')===s.nearTight;
      const bend=clamp(.74+.14*Math.sin(t*3.99)+.068*Math.sin(t*9.7+1.2),.51,.96);
      param(loop.g.gain,right?s.squeal*bend*(s.ext?.83:s.cab?.53:.78):0,t,.12);
      param(loop.s.playbackRate,(.91+.17*step(3,16,s.v)+.014*Math.sin(t*5.22))*selectedDoppler,t,.28);
    }
  }
  function retirePassingVoice(v,t){
    param(v.g.gain,0,t,.075);
    v.o.stop(t+.43);
    if(v.src)v.src.stop(t+.43);
    v.o.onended=()=>{
      v.o.disconnect();v.filter.disconnect();v.g.disconnect();
      if(v.src)v.src.disconnect();
      if(v.panner!==graph.room)v.panner.disconnect();
    };
  }
  function updatePassing(s,t,nearby=[]){
    if(!passers.size && !nearby?.length)return;
    const closest=nearby.filter(x=>x.id!=null&&Number.isFinite(x.distance)&&x.distance>=0&&x.distance<62)
      .sort((a,b)=>a.distance-b.distance).slice(0,3);
    const keep=new Set(closest.map(x=>x.id));
    for(const [id,v] of passers){
      if(!keep.has(id)){passers.delete(id);retirePassingVoice(v,t)}
    }
    for(const a of closest){
      let v=passers.get(a.id);
      const p=getProfile(a.route||lastRoute,a.variant);
      if(!v){
        const panner=stereoPan(c,graph.room,clamp(a.pan,-1,1)),g=makeGain(c,panner),f=filter(c,'lowpass',1500);
        const o=c.createOscillator(),carrierGain=makeGain(c,f,.036);
        o.type='triangle';o.connect(carrierGain);o.start(t+.004);f.connect(g);
        v={o,g,filter:f,panner,src:null};
        passers.set(a.id,v);
        const target=v;
        sample(p.road).then(b=>{
          if(!usable()||!b||passers.get(a.id)!==target)return;
          const src=c.createBufferSource();src.buffer=b;src.loop=true;src.connect(target.filter);
          src.start(c.currentTime+.01,rand()*.78*b.duration);target.src=src;
        });
      }
      const speed=clamp(Math.abs(a.speed),0,39);
      const radial=clamp(a.radialVelocity ?? 0,-49,49);
      const move=step(.1,5.5,speed);
      const doppler=343/(343+radial);
      const range=1/(1+Math.pow(a.distance/8.7,1.73));
      const vol=(.018+.73*move)*range*(s.ext?1:.72)*(1+.18*s.t)*(1-step(51,62,a.distance));
      const screen=Number.isFinite(a.apertureGain)?clamp(a.apertureGain):1;
      const cutoff=Number.isFinite(a.apertureCutoff)?clamp(a.apertureCutoff,280,7600):4000;
      param(v.g.gain,vol*screen,t,.065);
      param(v.filter.frequency,clamp(3400/(1+a.distance/9),Math.min(410,cutoff),cutoff),t,.13);
      param(v.o.frequency,(p.base+speed*p.rpm)*doppler,t,.10);
      if(v.panner.pan)param(v.panner.pan,clamp(a.pan,-1,1)*.91,t,.09);
      if(v.src)param(v.src.playbackRate,clamp((.48+.040*speed)*doppler,.40,1.68),t,.11);
    }
  }
  function updateWindshield(state,s,space,t,clock,reset){
    const wet=clamp(Number.isFinite(state.windshieldRain)?state.windshieldRain:state.wet);
    const drops=space.cab&&!muted?wet*(1-clamp(s.t))**2:0;
    const phase=space.cab&&!muted?state.wiperPhase:undefined;
    const elapsed=clock-(lastWiperClock??clock);
    const wipe=reset?null:wiperEnvelope(lastWiperPhase,phase,state.wiperMode,wet,elapsed);
    lastWiperPhase=phase;lastWiperClock=clock;
    const audio=graph.windshield;
    const brush=wipe?.motion||0;
    const dry=1-(wipe?.damp??wet);
    const close=1-.24*step(6,28,s.v);
    param(audio.sweep.gain,brush*(.051+.036*dry)*close,t,.037);
    param(audio.rubber.frequency,(wipe?.returning?1030:1300)+dry*640+brush*140,t,.07);
    if(audio.pan.pan)param(audio.pan.pan,wipe?.pan??0,t,.058);
    param(audio.motorLevel.gain,wipe&&!wipe.park?(.016+.009*brush)*close:0,t,.032);
    param(audio.motor.frequency,72+24*(wipe?.pace||.66)+12*brush,t,.046);
    param(audio.rainLevel.gain,drops*(.025+.017*step(2,24,s.v))*(1-.27*brush),t,.25);
    if(!reset&&wipe&&(wipe.start||wipe.turn||wipe.park)){
      const p=wipe.park?-.27:wipe.turn?.23:-.23;
      const level=wipe.park?.043:wipe.turn?.019:.015;
      tone(audio.movement,t,wipe.park?187:wipe.turn?222:142,level,.102,{shape:'triangle',fall:75,attack:.002,pan:p});
      tone(audio.movement,t+.002,wipe.park?770:575,level*.47,.053,{fall:285,attack:.001,pan:p});
    }
    if(drops>.055&&t>=nextDrop){
      nextDrop=t+(.040+.109*rainRand())/(.43+drops*.9);
      const hit=(.004+.014*rainRand()**2)*drops*(1-.52*brush);
      const pan=(rainRand()-.5)*1.22,f=1740+rainRand()*1750;
      tone(audio.movement,t,f,hit,.047,{fall:790,attack:.001,pan});
      if(rainRand()>.74)tone(audio.movement,t+.014,f*.53,hit*.35,.039,{fall:280,attack:.001,pan});
    }
  }
  function init(){
    const master=makeGain(c,null,0);
    const compressor=c.createDynamicsCompressor();
    compressor.threshold.value=-11;compressor.knee.value=13;compressor.ratio.value=6;
    compressor.attack.value=.004;compressor.release.value=.22;
    master.connect(compressor).connect(destination || c.destination);
    const room=makeGain(c,master,1);
    const tunnelSend=makeGain(c,null);
    const impulse=c.createConvolver();impulse.buffer=makeImpulse(c,rand);
    const revHighpass=filter(c,'highpass',127),revLowpass=filter(c,'lowpass',4250);
    room.connect(tunnelSend).connect(impulse).connect(revHighpass).connect(revLowpass).connect(master);
    const vehiclePan=stereoPan(c,room),vehicle=makeGain(c,vehiclePan,1);
    const track=filter(c,'lowpass',3000),carbodyEQ=filter(c,'peaking',330,1.10);
    track.connect(carbodyEQ).connect(vehicle);
    const cabinEquipment=makeGain(c,vehicle,0),cabinParts=[];
    for(const [f,a] of [[58.7,.73],[61.4,.14],[117.5,.11],[143.5,.18],[219.2,.055]]){
      const osc=c.createOscillator(),gain=makeGain(c,cabinEquipment,a);
      osc.type='sine';osc.frequency.value=f;
      osc.connect(gain);osc.start();cabinParts.push(osc);
    }
    // Dry cabin actions still arrive immediately. This second, small room
    // only supplies close interior reflections, never the distant platform tail.
    const cabinSend=makeGain(c,null,0),cabinEarly=c.createConvolver();
    const shortIR=c.createBuffer(2,Math.round(c.sampleRate*.148),c.sampleRate);
    for(let side=0;side<2;side++){
      const x=shortIR.getChannelData(side);
      for(const [i,[delay,amp]] of [[.011,.20],[.019,.14],[.028,.11],[.044,.076],
                                    [.059,.058],[.079,.043],[.103,.029],[.128,.017]].entries()){
        const j=Math.round((delay+(side===i%2?.0037:0))*c.sampleRate);
        x[j]+=amp*(i%3===1?-.7:1);x[j+1]+=amp*.31;
      }
    }
    cabinEarly.normalize=false;cabinEarly.buffer=shortIR;
    cabinSend.connect(cabinEarly).connect(filter(c,'highpass',257)).connect(filter(c,'lowpass',3650)).connect(master);
    const murmurGain=makeGain(c,null,0),murmurH=filter(c,'highpass',184,.69),murmurL=filter(c,'lowpass',1470,.78);
    const murmurRoom=makeGain(c,room,0),murmurCabin=makeGain(c,cabinSend,.73);
    murmurGain.connect(murmurH).connect(murmurL).connect(master);
    murmurL.connect(murmurRoom);murmurL.connect(murmurCabin);
    const bedEQ=filter(c,'lowpass',4500),bedPan=stereoPan(c,room);bedEQ.connect(bedPan);
    const footEq=filter(c,'lowpass',5600);footEq.connect(room);footEq.connect(cabinSend);
    const local=makeGain(c,room,.85);local.connect(cabinSend);
    const stationAir=makeGain(c,room),carStationAir=makeGain(c,bedEQ);
    const paH=filter(c,'highpass',205),paL=filter(c,'lowpass',4200),paPresence=filter(c,'peaking',1940,1.38);
    const paLow=filter(c,'lowshelf',385),paComp=c.createDynamicsCompressor(),paPan=stereoPan(c,room,.085);
    const paReflection=makeGain(c,cabinSend,.15),paOutput=makeGain(c,paPan,.875),paColor=c.createWaveShaper();
    const a=1.09,g=1/Math.tanh(a);
    paColor.curve=Float32Array.from({length:512},(_,i)=>g*Math.tanh(a*(2*i/511-1)));
    paColor.oversample='2x';
    paPresence.gain.value=1.5;paLow.gain.value=-2.7;
    paComp.threshold.value=-21;paComp.ratio.value=2.2;paComp.knee.value=9;paComp.attack.value=.006;paComp.release.value=.115;
    const pa=makeGain(c,paH,1);paH.connect(paL).connect(paLow).connect(paPresence).connect(paColor).connect(paComp).connect(paOutput);
    paComp.connect(paReflection);
    const stagePAH=filter(c,'highpass',240),stagePAL=filter(c,'lowpass',4100),stagePA=makeGain(c,stagePAH,.83);
    const stagePresence=filter(c,'peaking',1635,1.46);
    stagePresence.gain.value=1.95;
    stagePAH.connect(stagePAL).connect(stagePresence).connect(room);
    const noise=makeNoise(c,c.sampleRate*3,rand,1,.27),motorOsc=[],noiseLanes=[];
    function osc(type,dest){
      const o=c.createOscillator(),g=makeGain(c,dest);o.type=type;
      o.connect(g);g.gain.value=0;o.start();motorOsc.push([o,g]);return [o,g];
    }
    const tractionFilter=filter(c,'lowpass',1720);tractionFilter.connect(track);
    const tractionBus=makeGain(c,tractionFilter,1);
    for (const kind of ['triangle','sine','sine','sine','triangle','sine','triangle'])osc(kind,tractionBus);
    const stereoNoise=makeNoise(c,c.sampleRate*4,rand,2,.41);
    const carriageBed=c.createBufferSource(),cabinetGains=[];
    carriageBed.buffer=stereoNoise;carriageBed.loop=true;carriageBed.start(0,1.113);
    for(const [f,q] of [[74,.66],[149,.75],[848,1.45],[1470,1.58]]){
      const eq=filter(c,'bandpass',f,q),g=makeGain(c,carbodyEQ,0);
      carriageBed.connect(eq).connect(g);cabinetGains.push(g);
    }
    const noiseSpecs=[
      ['lowpass',390,.77,track,stereoNoise],
      ['bandpass',1300,.67,track,stereoNoise],
      ['bandpass',620,.68,room,stereoNoise],
      ['bandpass',2450,.65,room,stereoNoise],
      ['bandpass',78,3.4,vehicle,noise],
      ['bandpass',880,.9,track,noise]
    ];
    for(const [type,f,q,dest,b] of noiseSpecs) {
      const n=c.createBufferSource();n.buffer=b;n.loop=true;
      const eq=filter(c,type,f,q),g=makeGain(c,dest);
      n.connect(eq).connect(g);n.start(0,rand()*b.duration*.64);
      noiseLanes.push([n,eq,g]);
    }
    const nv=c.createBufferSource(),nFilter=filter(c,'bandpass',820,.50);
    nv.buffer=stereoNoise;nv.loop=true;nv.connect(nFilter).connect(stationAir);nFilter.connect(carStationAir);nv.start(0,stereoNoise.duration*.43);
    const pump=makeGain(c,vehicle,0),pumpBP=filter(c,'lowpass',880);pumpBP.connect(pump);
    const pumpOsc=c.createOscillator(),pumpNoise=c.createBufferSource();
    pumpOsc.type='sawtooth';pumpOsc.frequency.value=57.2;
    const pumprattle=makeGain(c,pumpBP,.42),pumpTone=makeGain(c,pumpBP,.52);
    pumpOsc.connect(pumpTone);pumpOsc.start();pumpNoise.buffer=noise;pumpNoise.loop=true;pumpNoise.connect(pumprattle);pumpNoise.start(0,.48);
    // Send glass and cab hardware to the dry local speaker, never the virtual tunnel.
    const movement=makeGain(c,master,.87),pan=stereoPan(c,movement),sweep=makeGain(c,pan);
    const rubber=filter(c,'bandpass',1360,.96),grain=c.createBufferSource();
    grain.buffer=noise;grain.loop=true;grain.connect(rubber).connect(sweep);grain.start(0,1.163);
    const motorLevel=makeGain(c,movement),motor=c.createOscillator(),motorTone=filter(c,'lowpass',360,.66);
    motor.type='sawtooth';motor.connect(motorTone).connect(motorLevel);motor.start();
    const drops=c.createBufferSource(),glass=filter(c,'bandpass',2700,.63),rainLevel=makeGain(c,movement);
    drops.buffer=stereoNoise;drops.loop=true;drops.connect(glass).connect(rainLevel);drops.start(0,2.19);
    const windshield={movement,pan,sweep,rubber,grain,drops,motor,motorLevel,rainLevel};
    return{master,room,tunnelSend,track,vehicle,vehiclePan,pa,paH,paL,paPresence,paPan,paReflection,stagePA,noise,motorOsc,noiseLanes,tractionFilter,compressor,
      bedEQ,bedPan,cabinSend,stationAir,carStationAir,stationSource:nv,footEq,local,pump,pumpOsc,pumpNoise,carbodyEQ,cabinEquipment,cabinParts,carriageBed,cabinetGains,windshield,murmurGain,murmurH,murmurL,murmurRoom,murmurCabin};
  }
  async function resume(){
    if(disposed)return false;
    if(initializing)return initializing;
    if(!c){
      const C=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!C)return false;
      try{c=new C({latencyHint:'interactive',sampleRate:24000})}catch{
        try{c=new C()}catch{return false}
      }
    }
    let resuming;
    try{resuming=offline||c.state==='running'?null:c.resume()}catch{return false}
    initializing=Promise.resolve().then(async()=>{
      try{
        if(!offline&&c.state!=='running')await resuming;
        if(disposed||c.state==='closed'||!offline&&c.state!=='running')return false;
        if(!graph){graph=init();for(const key of ['crrc-open','crrc-locator','crrc-close','green-screech','boylston-screech','red-chime'])sample(key)}
        param(graph.master.gain,muted?0:targetVolume,c.currentTime,.08);
        if(lastState) update(lastState);
        return true;
      }catch{return false}finally{initializing=null}
    });
    return initializing;
  }
  function volume(value){
    targetVolume=clamp(value);
    if(usable())param(graph.master.gain,muted?0:targetVolume,c.currentTime,.075);
  }
  function cancelVoice(){
    eventId++;voiceDuckUntil=0;previousPA=null;
    for(const source of speakers) { try{source.stop()}catch{} }
    speakers.clear();
  }
  function update(st={}){
    const old=lastState;
    const wasMuted=muted;
    lastState=st;muted=Boolean(st.muted||st.paused);
    if(!usable())return;
    const s=railAcoustics(st),space=listenerSpace(st),real=c.currentTime,t=real+.006;
    if(wasMuted!==muted){
      if(muted){cancelVoice();stopHorn(t)}
      // Mute is absolute; short 9 ms smoothing prevents speakers clicking.
      param(graph.master.gain,muted?0:targetVolume,real,.009);
    }
    selectedDoppler=space.doppler;
    const time=Number.isFinite(st.time)?st.time:real,dt=clamp(time-(lastTime??time),0,.15);lastTime=time;
    const switched=lastRoute!==st.route||lastTrain!==st.trainId||(!old&&st);
    if(switched){
      lastRoute=st.route;lastTrain=st.trainId;doorMotion=0;locator=t+.62;distance=0;jointScale=1;squelch=0;latch=false;
      pressure=.805;compressorOn=false;compressorUntil=0;previousGear=st.gear;previousNotch=null;cancelVoice();stopHorn(t);
    }else if(old){
      const delta=s.open-clamp(old.door);
      const cmd=st.doorCommand;
      if(cmd==='open'&&old.doorCommand!=='open'||delta>.005&&doorMotion!==1){
        doorMotion=1;if(!muted)arrivalChime(s,t);locator=t+.73;latch=false;pressure-=s.p.hiss*.063;
      }else if(cmd==='close'&&old.doorCommand!=='close'||delta<-.005&&doorMotion!==-1){
        doorMotion=-1;if(!muted)closingChime(s,t);locator=t+3.2;latch=false;pressure-=s.p.hiss*.051;
      }
      if(!muted&&s.open<.018&&doorMotion===-1&&!latch&&clamp(old.door)>.018){
        latch=true;
        const {pan}=doorPosition(st);
        if(st.route==='Red'&&s.p.door!=='crrc')playField('red-door-mech',t-.058,.49,pan);
        else if(st.route==='Blue')playField('blue-door-mech',t,.38,pan,{rate:1.09,release:.15});
        else tone(graph.vehicle,t,145,.092,.22,{shape:'triangle',fall:77,pan});
        hiss(t+.016,s.p.hiss*.069,.16,1360,pan);
      }
      if(!muted&&s.open>.20&&s.p.door==='crrc'&&doorMotion!==-1&&t>=locator){
        locator+=.53;
        if(locator<t+.32)locator=t+.53;
        const at=doorPosition(st),pan=at.pan,gain=(s.ext?.30:s.cab?.18:.31)*at.gain;
        playField('crrc-locator',t,gain,pan,{release:.030}).then(ok=>{
          if(!ok&&usable())electricDoor(c.currentTime+.01,588,gain*.23,pan,.183)
        });
      }
    }
    if(t-lastTick>.023){
      lastTick=t;
      param(graph.master.gain,muted?0:targetVolume,real,.06);
      param(graph.track.frequency,Math.min(s.airCutoff,space.cutoff),real,.145);
      updateWindshield(st,s,space,t,time,switched||lastWindshieldTrain!==st.trainId);
      lastWindshieldTrain=st.trainId;
      // Interior equipment at power-line pitch is independent of moving traction and track speed.
      const redRoom=st.route==='Red'&&space.mounted?(space.passenger?1:.71):0;
      const warble=1+.070*Math.sin(real*1.51)+.039*Math.sin(real*3.31)+.025*Math.sin(real*8.93);
      const cabinLevel=redRoom*(.041+.029*step(3,16,s.v))*(.33+.67*(1-s.open));
      param(graph.cabinEquipment.gain,cabinLevel*warble,real,.26);
      const rollLive=step(1,16,s.v),bridgeGain=s.bridge?1.17:1;
      const carTimbre=[.54-.21*rollLive,.27+.27*rollLive,.084+.030*rollLive,.036+.015*rollLive];
      graph.cabinetGains.forEach((g,i)=>param(g.gain,redRoom*bridgeGain*carTimbre[i]*Math.sqrt(warble),real,.24));
      param(graph.carbodyEQ.gain,redRoom*(-3.5-.8*step(2,11,s.v)),real,.23);
      const street=st.street;
      const outside=street?clamp(street.outside):0;
      const quiet=1-outside;
      const aperture=acousticAperture(st,space);
      if(street){
        // Shrink the old hall field as the stair opens to sunlight. Rail
        // energy still leaks from the station, but doesn't follow you out.
        aperture.level*=1-.94*outside;
        space.ambience*=1-.98*outside;
      }
      param(graph.tunnelSend.gain,s.tunnelWet*aperture.diffuseGate*quiet,real,.23);
      param(graph.cabinSend.gain,aperture.cabinSend,real,.16);
      const duck=voiceDuckUntil>real?(space.platform?.79:.65):1;
      param(graph.vehicle.gain,space.trackGain*duck,real,.13);
      if(graph.vehiclePan.pan)param(graph.vehiclePan.pan,space.trackPan,real,.13);
      param(graph.local.gain,space.cab?.94:space.passenger?.40:.22,real,.15);
      const speaker=speakerCharacter(st,s.p);
      const onboard=s.ext?(.23+.48*s.open)*Math.sqrt(space.trackGain):s.cab?.77:1.23;
      param(graph.pa.gain,onboard*speaker.gain*(1-.964*outside),real,.16);
      param(graph.paH.frequency,speaker.highpass,real,.10);
      param(graph.paL.frequency,speaker.lowpass,real,.10);
      param(graph.paPresence.frequency,speaker.center,real,.10);
      param(graph.paPresence.gain,speaker.ring,real,.12);
      param(graph.paReflection.gain,speaker.reflection,real,.12);
      if(graph.paPan.pan)param(graph.paPan.pan,space.mounted?speaker.pan:space.trackPan*.74,real,.11);
      param(graph.stagePA.gain,(space.platform?1:space.passenger?.29:.24)*(1-.988*outside),real,.15);
      param(graph.tractionFilter.frequency,s.cab?1060:s.ext?3670:1930,real,.16);
      const w=Math.sin(real*.94)*1.45;
      const sched=[
        [s.shaft,.43],[s.shaft*2.018+w,.16],[s.shaft*3.005-w,.08],
        [s.carrier, s.p.motor==='dc'?.11:.29],
        [s.carrier+s.shaft*1.08,s.p.motor==='chopper'?.11:.18],
        [Math.max(33,s.carrier-s.shaft*.73), .069], [s.pulse,.19]
      ];
      graph.motorOsc.forEach(([o,g],i)=>{
        const [pitch,amp]=sched[i];
        param(o.frequency,pitch*selectedDoppler,t,i===3?.064:.089);
        param(g.gain,s.driveGain*amp*(1-exteriorLaunchToneDuck[i]*s.launch),t,.11);
      });
      const levels=[s.filteredNoise+s.launch*.063,s.filteredNoise*.42+s.launch*.043,s.windGain,s.rainGain,s.bodyNoise,s.brake*.155];
      graph.noiseLanes.forEach(([,eq,g],i)=>{
        param(g.gain,levels[i],t,.12);
        if(i===0)param(eq.frequency,340+s.v*20,t,.11);
        if(i===1)param(eq.frequency,(s.street?990:710)+s.v*33,t,.11);
        if(i===5)param(eq.frequency,710+s.v*74,t,.11);
      });
      updateLoops(s,t);
      const railLeak=quiet**2;
      const nearby=railLeak<.025?[]:outside>0?st.nearby?.map(q=>({...q,
        apertureGain:(q.apertureGain??1)*railLeak,
        apertureCutoff:(q.apertureCutoff??3500)*(1-.66*outside)
      })):st.nearby;
      updatePassing(s,t,nearby);
      updateRoomBed(space,aperture,real);
      if(!passengerVoices&&!muted&&st.view==='passenger'&&st.murmur?.talk?.candidates?.length)
        passengerVoices=createPassengerVoices(c,{master:graph.master,cabinSend:graph.cabinSend,load:sample,random:seedRandom(1835885)});
      const voicesNearby=passengerVoices?.update(st,real,{muted,duck:voiceDuckUntil>real});
      updateMurmur(outside>.64?{...st,murmur:null}:st,real,voicesNearby);
      if(street&&!muted&&!landmarkSound)landmarkSound=createLandmarkSound(c,
        {destination:graph.master,steps:graph.master,load:sample});
      landmarkSound?.update(street,real,{mute:muted,weather:st.weather??(s.w>.4?'rain':'clear'),duck:voiceDuckUntil>real});
      const shaft=st.passage&&st.porter?.family==='porter'?st.porter:null;
      if(shaft&&!muted&&!porterSound)porterSound=createPorterSound(c,graph.room);
      porterSound?.update(shaft,{muted,duck:voiceDuckUntil>real});
    }
    if(!muted){
      const detail=st.street;
      const stepInfo=planStep(detail?{...st,
        surface:detail.stairs?'stair':detail.surface??st.surface,
        walkSpeed:Number.isFinite(st.walkSpeed)?st.walkSpeed:detail.moving*1.61
      }:st,dt);
      if(stepInfo)footstep(stepInfo,t);
      if(space.cab){
        const gear=String(st.gear||'');
        const notch=Number.isFinite(st.throttle)?Math.round(8*st.throttle)/8:null;
        if(gear&&previousGear&&gear!==previousGear&&real>controlAt+.12)cabClick(t,'reverser',gear);
        else if(notch!==null&&previousNotch!==null&&notch!==previousNotch&&Math.abs(notch-previousNotch)>.07&&real>controlAt+.12)cabClick(t,'notch',notch);
        previousGear=gear;previousNotch=notch;
      }
      const airdraw=(s.brake*.10+s.regen*.009)*dt*s.p.hiss;
      pressure=clamp(pressure-airdraw+(compressorOn?.069*dt:0),0,1);
      if(s.p.hiss>.4&&!compressorOn&&pressure<.66){
        compressorOn=true;compressorUntil=t+Math.max(3.4,(.88-pressure)/.069);
        hiss(t,.045,.244,370);
      }
      if(compressorOn&&t>compressorUntil){compressorOn=false;hiss(t+.021,.058,.183,1280)}
    }else planStep(st,0);
    param(graph.pump.gain,compressorOn&&!muted?(space.cab?.14:space.passenger?.085:.071):0,real,.27);
    param(graph.pumpOsc.frequency,57.2+2.85*step(.50,.97,pressure),real,.22);
    distance+=dt*s.v;
    if(distance>s.impactSpacing*jointScale){
      distance%=s.impactSpacing*jointScale;
      if(s.v>2.3&&!muted)jointScale=impact(t,s);
    }
    if((s.brake>.34&&s.v<5.1&&squelch===0)){
      squelch=1;
      if(/^Green-/i.test(st.route || '')&&!muted) sample('green-brake').then(b=>{
        if(usable()&&b)bufferShot(b,graph.track,Math.max(t,c.currentTime+.007),{amp:(s.ext?.39:.23)*(1-.25*s.w),rate:.95+rand()*.10,length:2.4,release:.7});
      });
      if(st.route==='Blue'&&!muted)playField('blue-heavy-brake',t+.055,s.ext?.48:.30,space.trackPan*.13,{release:.39,bus:graph.track});
      if(st.route==='Mattapan'&&!muted)playField('pcc-brake',t+.06,s.ext?.56:.40,0,{release:.07});
      if(!muted&&s.p.hiss>.4)hiss(t+.05,.17*s.p.hiss,.54,1680);
    }
    if(s.v>8.9)squelch=0;
  }
  async function announce(event={}){
    if(!usable()||muted)return false;
    const {voice,keys}=announcementCues(event);
    if(!keys.length)return false;
    const bank=voices[voice]||voices[voice==='pcc'?'light':voice];
    if(!bank)return false;
    const after=paContinuation(previousPA,event,c.currentTime);
    if(after)eventId++;else cancelVoice();
    const sequence=eventId;
    const talkKeys=authoredPA(keys,bank.cues);
    const parts=talkKeys.map(key=>({key,clip:bank.cues[key]})).filter(x=>x.clip);
    const clips=await Promise.all(parts.map(async ({key,clip:[chunk,offset,dur]})=>{
      const buf=await decode(`pa:${voice}:${chunk}`,bank.chunks[chunk]);
      return{buf,offset,dur,key};
    }));
    if(sequence!==eventId||!usable()||muted)return false;
    const platformVoice=voice==='platform';
    let t=Math.max(c.currentTime+.027,after),count=0;
    if(!platformVoice&&parts.length&&event.route==='Orange'&&event.kind!=='close'){
      playField('orange-pa-tone',t,.39,.04,{bus:graph.pa});t+=.47;
    }
    const profile=getProfile(event.route,lastState?.variant);
    const paStyle=speakerCharacter(lastState,profile);
    const manual=!platformVoice&&(paStyle.installed==='narrow'||paStyle.installed==='street');
    if(manual&&clips.length){
      const lead=.095+paRand()*.045;
      hiss(t,.015,.104,1435,0,graph.pa);
      t+=lead;
    }
    for(let i=0;i<clips.length;i++){
      const {buf,offset,dur,key}=clips[i];
      if(!buf)continue;
      const rate=event.route==='Mattapan'?1.02:1;
      const hit=bufferShot(buf,platformVoice?graph.stagePA:graph.pa,t,{offset:Math.max(0,offset-.006),length:(dur+.011)/rate,rate,
        amp:voice==='pcc'?.86:platformVoice?.96:1.02,attack:.007,release:.020,pan:platformVoice?.16:0});
      if(hit){speakers.add(hit);count++}
      t+=(dur+.011)/rate + phraseGap(key,i,clips.length);
    }
    if(manual&&count)hiss(t+.016,.011,.096,1560,0,graph.pa);
    if(count){
      voiceDuckUntil=t+.13;passengerVoices?.interrupt(c.currentTime,voiceDuckUntil);
      previousPA={kind:event.kind,route:event.route,headsign:event.headsign,until:t+.055};
    }
    return count>0;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;cancelVoice();decoded.clear();effects.clear();
    porterSound?.dispose();porterSound=null;
    landmarkSound?.dispose();landmarkSound=null;
    passengerVoices?.dispose();passengerVoices=null;
    for(const source of murmurs){try{source.stop()}catch{}}
    murmurs.clear();murmurBuffer=null;
    if(c&&c.state!=='closed')stopHorn(c.currentTime);
    for(const v of passers.values())retirePassingVoice(v,c.currentTime);
    passers.clear();
    if(recordedMotor){try{recordedMotor.v.stop()}catch{};recordedMotor.v.disconnect();recordedMotor.g.disconnect();recordedMotor=null}
    for(const loop of [loopA,...beds.values(),...curveLoops.values()]){if(loop){try{loop.s.stop()}catch{};loop.g.disconnect()}}
    curveLoops.clear();beds.clear();bedRetryAt.clear();
    if(graph){
      for(const [o,g] of graph.motorOsc){try{o.stop()}catch{};o.disconnect();g.disconnect()}
      for(const [n,f,g] of graph.noiseLanes){try{n.stop()}catch{};n.disconnect();f.disconnect();g.disconnect()}
      for(const n of [graph.stationSource,graph.pumpOsc,graph.pumpNoise,graph.carriageBed,graph.windshield.grain,graph.windshield.drops,graph.windshield.motor,...graph.cabinParts]){try{n.stop()}catch{};n.disconnect()}
      graph.master.disconnect();graph.compressor.disconnect();
    }
    if(c&&!context&&c.state!=='closed')c.close().catch(()=>{});
  }
  return {resume,volume,update,announce,control,preload,prepare,dispose, get ready(){return Boolean(usable())}};
}
