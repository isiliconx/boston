import {foley, voices} from './audio-assets.js';

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:a));
const step=(a,b,x)=>{const y=clamp((x-a)/(b-a)); return y*y*(3-2*y)};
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

export function railAcoustics({speed,acceleration,curve,tunnel,wet,door,route,view,variant,station,section}={}){
  const p=getProfile(route,variant);
  const v=clamp(Math.abs(speed),0,40), w=clamp(wet), t=clamp(tunnel), open=clamp(door), a=clamp(acceleration,-3,3);
  const ext=view==='exterior'||view==='orbit'||view==='trackside', cab=view==='cab', street=section==='street', bridge=section==='bridge'||section==='viaduct';
  const green=/^green/i.test(route ?? ''), mattapan=/mattapan/i.test(route ?? '');
  const load=clamp(a/1.12), regen=clamp(-a/1.34)*step(.8,7,v), running=step(.08,2.8,v);
  const nearTight=green&&/boylston/i.test(station ?? '')&&t>.5;
  const radius=Math.abs(curve)||0;
  let curveStress=step(green?.0035:mattapan?.0048:.006,green?.019:mattapan?.032:.036,radius);
  if (nearTight) curveStress=clamp(curveStress*1.24);
  const squeal=curveStress*step(1.9,5.2,v)*(1-.47*w)*(green?1:mattapan?.8:.22);
  const brake=clamp(-a/1.3)*step(.14,.75,v)*(1-step(4.3,8.3,v))*p.hiss;
  const roll=running*Math.pow(v/18,.63)*p.weight*(bridge?1.16:1);
  const face=ext?.80:cab?.86:1;
  const dry=ext?.92:cab?.72:.84;
  const shaft=p.base + v*p.rpm + load*12 + regen*7;
  const asynchronous=p.motor==='ac';
  const stages=asynchronous?1+Math.round(step(.3,7,v)*3):1;
  return {
    p,v,w,t,open,ext,cab,street,bridge,load,regen,brake,roll,squeal,nearTight,
    shaft,carrier:p.carrier*(asynchronous?[1,1,.79,1.15,.94][stages]:1)+(asynchronous?shaft*.39:0),
    pulse:p.motor==='dc'?28+v*2.5:38+v*3.9,
    driveGain:(.28*load+.20*regen+.012*running)*face*(.23+.77*step(0,2.1,v)),
    roadGain:roll*.57*dry*(.78+.29*t+.26*open),
    filteredNoise:roll*.16*dry*(.73+.4*t+.36*open),
    bodyNoise:(.040+.035*running)*(ext?.48:cab?.67:1)*(1-open*.12),
    windGain:(1-t)*(.015+.094*step(4,23,v))*(ext?1:cab?.56:.43),
    rainGain:w*(1-t*.97)*(ext?.21:(.043+.095*open)),
    tunnelWet:t*(ext?.53:cab?.23:.33),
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

export function announcementCues({kind,station='',headsign='',route='Red',side,terminal=false}={}){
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

export function createAudio({context=null,destination=null}={}){
  let c=context, graph, initializing, disposed=false, targetVolume=.75, muted=false, eventId=0, speakers=new Set();
  let lastState,lastTime,lastRoute='',lastTrain,doorMotion=0,locator=0,distance=0,lastTick=0,squelch=0,latch=false;
  let activeRoll='',loopA;
  const passers=new Map(), curveLoops=new Map();
  const decoded=new Map(), effects=new Map(), rand=seedRandom();
  const offline=typeof context?.startRendering==='function';
  const usable=()=>graph && (c.state==='running'||offline&&c.state==='suspended') && !disposed;
  function decode(key,base64,cache=decoded,cacheCount=9){
    if (!base64||!c||disposed) return Promise.resolve(null);
    if(cache.has(key)){
      const v=cache.get(key);
      cache.delete(key);cache.set(key,v);return v;
    }
    let work=Promise.resolve().then(()=>{
      const bytes=Uint8Array.from(atob(base64),x=>x.charCodeAt(0));
      return c.decodeAudioData(bytes.buffer);
    }).catch(()=>null);
    cache.set(key,work);
    if(cache.size>cacheCount) cache.delete(cache.keys().next().value);
    return work;
  }
  function sample(key){return decode(key,foley[key],effects,32);}
  async function preload(){
    if(!usable())return false;
    const buffers=await Promise.all(Object.keys(foley).map(sample));
    return buffers.every(Boolean);
  }
  function bufferShot(buffer,dest,t,{offset=0,length,rate=1,amp=1,pan=0,attack=.01,release=.07}={}){
    if(!buffer||!usable())return null;
    const dur=Math.min((buffer.duration-offset)/rate,length??Infinity);
    if(dur<=0)return null;
    const v=c.createBufferSource();v.buffer=buffer;v.playbackRate.value=rate;
    const side=stereoPan(c,dest,clamp(pan,-1,1)),g=makeGain(c,side);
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
  function hiss(t,amp,len,f,pan=0){
    const side=stereoPan(c,graph.room,pan),o=c.createBufferSource(),g=makeGain(c,side),eq=filter(c,'bandpass',f,.67);
    o.buffer=graph.noise;
    o.connect(eq);eq.connect(g);
    g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(Math.max(.00002,amp),t+.038);
    g.gain.exponentialRampToValueAtTime(.00001,t+len);
    o.start(t,rand()*.8);o.stop(t+len+.008);o.onended=()=>{o.disconnect();g.disconnect();eq.disconnect();if(side!==graph.room)side.disconnect()};
  }
  function electricDoor(t,f,amp=.069,pan=0,len=.185){
    tone(graph.room,t,f,amp,len,{pan,attack:.013});
    tone(graph.room,t,f*3,.19*amp,len*.93,{pan});
    tone(graph.room,t+.018,f*1.007,.11*amp,len*.85,{pan});
  }
  function playField(key,t,amp,pan=0,opt={}){
    return sample(key).then(buffer=>{
      if(!buffer||!usable())return false;
      bufferShot(buffer,graph.room,Math.max(t,c.currentTime+.007),{amp,pan,...opt});return true;
    });
  }
  function arrivalChime(state,t){
    const pan=clamp((lastState?.side || 0)*.36,-1,1),gain=state.ext?.67:state.cab?.59:1;
    if (state.p.door==='crrc'){
      playField('crrc-open',t,.49*gain,pan).then(ok=>{
        if(!ok&&usable())electricDoor(c.currentTime+.01,588,.089*gain,pan,.21);
      });
    } else if(state.p.door==='lrv'){
      electricDoor(t,747,.070*gain,pan,.26);
    }
    hiss(t+.085,((state.p.door==='pneumatic'||state.p.door==='pcc')?.22:.10)*gain,.33,1300,pan);
    tone(graph.room,t+.067,174,.041*gain,.29,{shape:'triangle',pan,fall:77});
  }
  function closingChime(state,t,explicit=false){
    const pan=clamp((lastState?.side || 0)*.36,-1,1),gain=state.ext?.65:state.cab?.64:1;
    switch(state.p.door){
      case 'legacy':
        sample('red-chime').then(b=>{
          if(!usable())return;
          if(b)bufferShot(b,graph.room,Math.max(t,c.currentTime+.006),{amp:.71*gain,pan});
          else for(let i=0;i<2;i++)electricDoor(Math.max(t,c.currentTime+.006)+i*.55,658,.15*gain,pan,.29);
        });
        break;
      case 'crrc':
        playField('crrc-close',t,.65*gain,pan,{rate:explicit?1.012:1.085}).then(ok=>{
          if(!ok&&usable())for(let i=0;i<4;i++)electricDoor(c.currentTime+.01+i*.247,588,.11*gain,pan,.156);
        });
        break;
      case 'vintageRed':
        electricDoor(t,496,.12*gain,pan,.29);electricDoor(t+.55,496,.13*gain,pan,.29);
        break;
      case 'blue':
        electricDoor(t,898,.11*gain,pan,.27);electricDoor(t+.30,762,.11*gain,pan,.31);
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
    const amp=(.023+.064*step(1,21,s.v))*(s.bridge?1.46:1)*(s.ext?.83:s.cab?.71:1), detune=rand()*9;
    for(let i=0;i<2;i++){
      const pan=i===0?-.21:.18, u=t+i*clamp(2.05/Math.max(1,s.v),.058,.27);
      tone(graph.room,u,120+detune,amp,.265,{shape:'triangle',fall:63,pan});
      tone(graph.room,u+.001,347+detune,amp*.26,.093,{fall:80,pan});
      hiss(u+.001,amp*.31,.095,1470,pan);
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
    if(s.squeal>.035){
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
    if(loopA){
      param(loopA.g.gain,s.roadGain,t,.17);
      const r=s.p.road==='red-roll'?14.5:10.5;
      param(loopA.s.playbackRate,clamp(.47+(s.v/r)*.48,.47,1.48),t,.14);
    }
    for(const [key,loop] of curveLoops){
      if(!loop)continue;
      const right=(key==='boylston-screech')===s.nearTight;
      param(loop.g.gain,right?s.squeal*(s.ext?.70:s.cab?.45:.65):0,t,.145);
      param(loop.s.playbackRate,.91+.19*step(3,16,s.v)+.019*Math.sin(t*5.22),t,.28);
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
      param(v.g.gain,vol,t,.065);
      param(v.filter.frequency,clamp(3400/(1+a.distance/9),410,4000),t,.13);
      param(v.o.frequency,(p.base+speed*p.rpm)*doppler,t,.10);
      if(v.panner.pan)param(v.panner.pan,clamp(a.pan,-1,1)*.91,t,.09);
      if(v.src)param(v.src.playbackRate,clamp((.48+.040*speed)*doppler,.40,1.68),t,.11);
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
    const track=filter(c,'lowpass',3000);track.connect(room);
    const paH=filter(c,'highpass',255),paL=filter(c,'lowpass',3650),paPresence=filter(c,'peaking',1650,.85);
    paPresence.gain.value=3.8;
    const pa=makeGain(c,paH,.9);paH.connect(paL).connect(paPresence).connect(room);
    const noise=makeNoise(c,c.sampleRate*3,rand,1,.27),motorOsc=[],noiseLanes=[];
    function osc(type,dest){
      const o=c.createOscillator(),g=makeGain(c,dest);o.type=type;
      o.connect(g);g.gain.value=0;o.start();motorOsc.push([o,g]);return [o,g];
    }
    const tractionFilter=filter(c,'lowpass',1720);tractionFilter.connect(track);
    const tractionBus=makeGain(c,tractionFilter,1);
    for (const kind of ['triangle','sine','sine','sine','triangle','sine','triangle'])osc(kind,tractionBus);
    const stereoNoise=makeNoise(c,c.sampleRate*4,rand,2,.41);
    const noiseSpecs=[
      ['lowpass',390,.77,track,stereoNoise],
      ['bandpass',1300,.67,track,stereoNoise],
      ['bandpass',620,.68,room,stereoNoise],
      ['bandpass',2450,.65,room,stereoNoise],
      ['bandpass',78,3.4,room,noise],
      ['bandpass',880,.9,track,noise]
    ];
    for(const [type,f,q,dest,b] of noiseSpecs) {
      const n=c.createBufferSource();n.buffer=b;n.loop=true;
      const eq=filter(c,type,f,q),g=makeGain(c,dest);
      n.connect(eq).connect(g);n.start(0,rand()*b.duration*.64);
      noiseLanes.push([n,eq,g]);
    }
    return{master,room,tunnelSend,track,pa,paH,paL,noise,motorOsc,noiseLanes,tractionFilter,compressor};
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
    eventId++;
    for(const source of speakers) { try{source.stop()}catch{} }
    speakers.clear();
  }
  function update(st={}){
    const old=lastState;
    lastState=st;muted=Boolean(st.muted);
    if(!usable())return;
    const s=railAcoustics(st),real=c.currentTime,t=real+.006;
    const time=Number.isFinite(st.time)?st.time:real,dt=clamp(time-(lastTime??time),0,.15);lastTime=time;
    if(lastRoute!==st.route||lastTrain!==st.trainId||(!old&&st)){
      lastRoute=st.route;lastTrain=st.trainId;doorMotion=0;locator=t+.75;distance=0;latch=false;squelch=0;cancelVoice();
    }else if(old){
      const delta=s.open-clamp(old.door);
      const cmd=st.doorCommand;
      if(cmd==='open'&&old.doorCommand!=='open'||delta>.005&&doorMotion!==1){
        doorMotion=1;arrivalChime(s,t);locator=t+.78;latch=false;
      }else if(cmd==='close'&&old.doorCommand!=='close'||delta<-.005&&doorMotion!==-1){
        doorMotion=-1;closingChime(s,t,cmd==='close');locator=t+3.2;latch=false;
      }
      if(s.open<.018&&doorMotion===-1&&!latch&&clamp(old.door)>.018){
        latch=true;
        const pan=clamp((st.side ?? 0)*.33,-1,1);
        tone(graph.room,t,145,.092,.22,{shape:'triangle',fall:77,pan});
        hiss(t+.016,s.p.hiss*.069,.16,1360,pan);
      }
      if(s.open>.20&&s.p.door==='crrc'&&doorMotion!==-1&&t>=locator){
        locator=t+.518+rand()*.045;
        const pan=clamp((st.side??0)*.33,-1,1), gain=s.ext?.30:s.cab?.18:.31;
        playField('crrc-locator',t,gain,pan,{release:.030}).then(ok=>{
          if(!ok&&usable())electricDoor(c.currentTime+.01,588,gain*.23,pan,.183)
        });
      }
      if(old.muted!==st.muted&&muted)cancelVoice();
    }
    if(t-lastTick>.023){
      lastTick=t;
      param(graph.master.gain,muted?0:targetVolume,real,.06);
      param(graph.track.frequency,s.airCutoff,real,.145);
      param(graph.tunnelSend.gain,s.tunnelWet,real,.23);
      param(graph.pa.gain,s.ext?(.28+.43*s.open):s.cab?.67:1.14,real,.15);
      param(graph.paH.frequency,(st.route==='Mattapan'||st.view==='exterior')?172:247,real,.1);
      param(graph.paL.frequency,st.route==='Mattapan'?4500:s.ext?2900:3650,real,.1);
      param(graph.tractionFilter.frequency,s.cab?1420:s.ext?3400:2250,real,.16);
      const w=Math.sin(real*.94)*1.45;
      const sched=[
        [s.shaft,.43],[s.shaft*2.018+w,.16],[s.shaft*3.005-w,.08],
        [s.carrier, s.p.motor==='dc'?.11:.29],
        [s.carrier+s.shaft*1.08,s.p.motor==='chopper'?.11:.18],
        [Math.max(33,s.carrier-s.shaft*.73), .069], [s.pulse,.19]
      ];
      graph.motorOsc.forEach(([o,g],i)=>{
        const [pitch,amp]=sched[i];
        param(o.frequency,pitch,t,i===3?.044:.073);
        param(g.gain,s.driveGain*amp,t,.11);
      });
      const levels=[s.filteredNoise,s.filteredNoise*.42,s.windGain,s.rainGain,s.bodyNoise,s.brake*.155];
      graph.noiseLanes.forEach(([,eq,g],i)=>{
        param(g.gain,levels[i],t,.12);
        if(i===0)param(eq.frequency,340+s.v*20,t,.11);
        if(i===1)param(eq.frequency,(s.street?990:710)+s.v*33,t,.11);
        if(i===5)param(eq.frequency,710+s.v*74,t,.11);
      });
      updateLoops(s,t);
      updatePassing(s,t,st.nearby);
    }
    distance+=dt*s.v;
    if(distance>s.impactSpacing&&s.v>2.3&&!muted){distance-=s.impactSpacing;impact(t,s)}
    if((s.brake>.34&&s.v<5.1&&squelch===0)){
      squelch=1;
      if(/^Green-/i.test(st.route || '')&&!muted) sample('green-brake').then(b=>{
        if(usable()&&b)bufferShot(b,graph.track,Math.max(t,c.currentTime+.007),{amp:(s.ext?.39:.23)*(1-.25*s.w),rate:.95+rand()*.10,length:2.4,release:.7});
      });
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
    cancelVoice();
    const sequence=eventId;
    const parts=keys.map(key=>bank.cues[key]).filter(Boolean);
    const clips=await Promise.all(parts.map(async ([chunk,offset,dur])=>{
      const buf=await decode(`pa:${voice}:${chunk}`,bank.chunks[chunk]);
      return{buf,offset,dur};
    }));
    if(sequence!==eventId||!usable()||muted)return false;
    let t=c.currentTime+.025, count=0;
    for(const {buf,offset,dur} of clips){
      if(!buf)continue;
      const rate=event.route==='Mattapan'?1.02:1;
      const hit=bufferShot(buf,graph.pa,t,{offset:Math.max(0,offset-.006),length:(dur+.011)/rate,rate,amp:voice==='pcc'?.69:1.03,attack:.006,release:.014,pan:.082});
      if(hit){speakers.add(hit);count++}
      t+=(dur+.011)/rate + .129;
    }
    return count>0;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;cancelVoice();decoded.clear();effects.clear();
    for(const v of passers.values())retirePassingVoice(v,c.currentTime);
    passers.clear();
    for(const loop of [loopA,...curveLoops.values()]){if(loop){try{loop.s.stop()}catch{};loop.g.disconnect()}}
    curveLoops.clear();
    if(graph){
      for(const [o,g] of graph.motorOsc){try{o.stop()}catch{};o.disconnect();g.disconnect()}
      for(const [n,f,g] of graph.noiseLanes){try{n.stop()}catch{};n.disconnect();f.disconnect();g.disconnect()}
      graph.master.disconnect();graph.compressor.disconnect();
    }
    if(c&&!context&&c.state!=='closed')c.close().catch(()=>{});
  }
  return {resume,volume,update,announce,preload,dispose, get ready(){return Boolean(usable())}};
}
