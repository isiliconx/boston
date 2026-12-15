import {makeStreetTexture,clamp,rng,lengths,streetTextureWorkerSource} from './landmark-audio-textures.js';
import {passengerTalkBanks} from './passenger-talk.js';
import voices from '../assets/audio/passenger-talk.json' with {type:'json'};

const radius=(d,r)=>1/(1+(d/r)**1.65);
const PI=Math.PI,TAU=PI*2;
const rotate=(x,z)=>[x*Math.cos(.404916386)+z*Math.sin(.404916386),-x*Math.sin(.404916386)+z*Math.cos(.404916386)];
const tide=[[[89,4],[327,-41]],[[137,-99],[165,-103]],[[325,-91],[327,-41]],[[85,7],[83,37]],[[86,61],[234,87]]];
const roads={
 common:[[[21,-58],[60,112],5.2],[[55,-65],[-97,-132],6.2],[[-132,-118],[-220,-74],8]],
 copley:[[rotate(-70,-7),rotate(254,-7),4.4],[rotate(68,14),rotate(68,131),6.5],[rotate(55,86),rotate(230,86),7.5]],
 state:[[[-54,-5],[8,-6],5.2],[[18,-42],[16.5,57],7.4],[[-53,20],[12,19],6.3]],
 wharf:[[[-12,-145],[-29,94],6.4]],
 kendall:[[[-39,.68],[127,-.23],5.3],[[30,-8],[30,-44],7.5]]
};
const birds={common:[[3,-16],[-32,-47],[-56,-93],[-84,-105],[-119,-94],[-58,-58],[-42,21]],copley:[rotate(36,2),rotate(90,58),rotate(105,64),rotate(150,62)],state:[[-21,-4],[20,5],[17,22]],kendall:[[-24.597,-8.567],[-14.333,7.806],[22.912,9.273],[42.228,-9.538],[18.395,-18.412]]};
// Exclude the in-car-only phrases about seats, next stops and moving over.
const outdoorPairs=voices.pairs.filter((_,i)=>![1,2,14,22,26].includes(i));
const quickPardon=voices.solos.slice(0,2);
const docks=[[103,11],[155,13],[229,-15],[284,-31],[312,-88],[326,-57],[137,79]];
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const unit=(x,z)=>[x/Math.max(.00001,Math.hypot(x,z)),z/Math.max(.00001, Math.hypot(x,z))];
const projection=(p,a,b)=>{
 const x=b[0]-a[0],z=b[1]-a[1],u=clamp(((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z));
 return [a[0]+x*u,a[1]+z*u];
};

export function soundBearing(ear,pan,source,height=0){
 const x=source[0]-ear[0],z=source[1]-ear[1],d=Math.hypot(x,z,height);
 const sn=Math.sin(pan),co=Math.cos(pan);
 return {distance:d,pan:clamp((co*x-sn*z)/Math.max(1,d),-.96,.96),behind:clamp((sn*x+co*z)/Math.max(1,d))};
}

export function streetField(s,weather='clear'){
 const valid=Object.hasOwn(roads,s?.id);
 const point=s?.point,position=Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)?point:[0,0];
 const use=valid?clamp(Number.isFinite(s.outside)?s.outside:0):0;
 const id=valid?s.id:null,night=clamp(Number.isFinite(s?.night)?s.night:0);
 const people=Array.isArray(s?.pedestrians)?s.pedestrians.filter(a=>a?.point?.length===2&&a.point.every(Number.isFinite)):[];
 return {id,position,pan:Number.isFinite(s?.pan)?s.pan:0,use,night,
  rain:weather==='rain'?1:weather==='mist'?.09:0,wind:weather==='rain'?.96:weather==='clouds'?.59:weather==='mist'?.19:.47,
  stairs:Boolean(s?.stairs),gate:Number.isFinite(s?.gate)?clamp(s.gate):null,
  listeners:clamp(Number.isFinite(s?.listeners)?s.listeners:people.length,0,20),people,moving:clamp(Number.isFinite(s?.moving)?s.moving:0)};
}

export function createLandmarkSound(c,{destination,steps=destination,load,seed=441190}){
 const random=rng(seed),loopMap=new Map(),active=new Set(),buffers=new Map();
 const traffic=new Map(),talk=new Map(),bags=new Map();
 let field=streetField(),last=t(),lastGate=null,dead=false,muted=false,generation=0;
 const makeGain=(to,amp=0)=>{const a=c.createGain();a.gain.value=amp;if(to)a.connect(to);return a};
 const low=c.createBiquadFilter();low.type='lowpass';low.frequency.value=7200;low.Q.value=.35;
 const top=makeGain(destination),wall=makeGain(low,1);low.connect(top);
 const media=makeGain(null,1),bus=makeGain(null);media.connect(wall);bus.connect(destination);
 const footBus=makeGain(steps,.88);
 let next={},preparedAt=0;
 const requested=new Set();
 let worker=null,workerURL='';
 if(typeof Worker!=='undefined'&&typeof c.startRendering!=='function'){
  try{
   workerURL=URL.createObjectURL(new Blob([streetTextureWorkerSource()],{type:'text/javascript'}));
   worker=new Worker(workerURL);
   worker.onmessage=({data})=>{
    requested.delete(data.key);
    if(!dead&&data.wave)store(data.key,data.hz,data.wave);
    else if(!dead&&data.error)retireWorker();
   };
   worker.onerror=()=>retireWorker();
  }catch{retireWorker()}
 }
 function retireWorker(){
  worker?.terminate();worker=null;requested.clear();
  if(workerURL){URL.revokeObjectURL(workerURL);workerURL=''}
 }
 function t(){return c.currentTime}
 function choose(tag,k){
  const old=bags.get(tag);
  const n=old===undefined?Math.floor(random()*k):(old+1+Math.floor(random()*Math.max(1,k-1)))%k;
  bags.set(tag,n);return n;
 }
 function position(v,time,location,amplitude,r=10,height=0,fmax=6800,nowField=field){
  const p=location??nowField.position;
  const {distance:d,pan,behind}=soundBearing(nowField.position,nowField.pan,p,height);
  const gain=clamp(amplitude,0,3)*radius(d,r),cutoff=clamp(fmax/(1+.032*d)*(1-.36*behind),440,fmax);
  set(v.out.gain,gain,time,.072);
  if(v.pan)set(v.pan.pan,pan,time,.093);
  set(v.eq.frequency,cutoff,time,.104);
  return {d,gain,pan,cutoff};
 }
 const previous=new WeakMap();
 function set(a,n,time,tc){
  if(Math.abs(n-(previous.get(a)??Infinity))<Math.max(.00045,Math.abs(n)*.0017))return;
  a.setTargetAtTime(n,time,tc);previous.set(a,n);
 }
 function store(key,hz,data){
  const buffer=c.createBuffer(1,data.length,hz);
  buffer.copyToChannel(data,0);buffers.set(key,buffer);
  if(buffers.size>58)buffers.delete(buffers.keys().next().value);
  return buffer;
 }
 function sample(kind,variant=0){
  const key=kind+'-'+variant;
  if(buffers.has(key))return buffers.get(key);
  const hz=Math.min(22050,c.sampleRate);
  if(!worker)return store(key,hz,makeStreetTexture(kind,variant,hz));
  if(!requested.has(key)){requested.add(key);worker.postMessage({key,kind,variant,hz,len:lengths[kind]})}
  // A nearby alternate is better than calling the whole synthesizer on
  // the WebGL render thread when an unprepared variant is first heard.
  for(const [k,b]of buffers)if(k.startsWith(kind+'-'))return b;
  return null;
 }
 function prepare(f){
  if(!worker)return;
  for(const key of ['air','leaf','gate','brick','gravel','car','rain'])sample(key);
  if(f.id==='wharf')for(const key of ['wave','wood','gull','gullmew','ring','horn'])sample(key);
  else sample('sparrow');
  if(f.id==='copley')sample('fountain');
  if(f.rain||requested.size<15)sample('wetcar');
 }
 function voice(buffer,to,when,o={}){
  if(!buffer||dead)return null;
  const {loop=false,offset=0,rate=1,length=buffer.duration,loc=null,amp=1,radius=10,height=0,cutoff=6200,attack=.024,tied=false}=o;
  const dur=Math.min(length,Math.max(0,(buffer.duration-offset)/rate));
  if(!loop&&dur<.035)return null;
  const source=c.createBufferSource(),eq=c.createBiquadFilter(),envelope=makeGain(null),out=makeGain(null);
  const pan=c.createStereoPanner?.();
  source.buffer=buffer;source.loop=loop;source.playbackRate.value=rate;
  eq.type='lowpass';eq.Q.value=.42;eq.frequency.value=cutoff;
  source.connect(eq).connect(envelope).connect(out);
  if(pan)out.connect(pan).connect(to);else out.connect(to);
  when=Math.max(when,t());
  const v={source,eq,envelope,out,pan,loc,amp,radius,height,cutoff,begin:when,tied,until:loop?Infinity:when+dur};
  const start=position(v,when,loc,amp,radius,height,cutoff);
  out.gain.value=start.gain;
  eq.frequency.value=start.cutoff;
  if(pan)pan.pan.value=start.pan;
  envelope.gain.setValueAtTime(0,when);
  envelope.gain.linearRampToValueAtTime(1,when+attack);
  if(!loop){
   const end=when+dur;
   envelope.gain.setValueAtTime(1,Math.max(when+attack,end-.120));
   envelope.gain.linearRampToValueAtTime(0,end);
   source.start(when,offset);source.stop(end+.007);
  }else source.start(when,offset%buffer.duration);
  active.add(v);
  source.onended=()=>{active.delete(v);source.disconnect();eq.disconnect();envelope.disconnect();out.disconnect();pan?.disconnect()};
  return v;
 }
 function retire(v,when,quick=false){
  if(!v||v.dead)return;
  v.dead=true;
  v.envelope.gain.cancelScheduledValues(when);
  v.envelope.gain.setTargetAtTime(0,when,quick?.012:.065);
  try{v.source.stop(when+(quick?.056:.3))}catch{}
 }
 function play(kind,when,loc,amp,r=12,x={}){
  const v=choose(kind,x.variants??5),rate=x.rate??(.942+random()*.116);
  return voice(sample(kind,v),x.to??media,when,{...x,rate,loc,amp,radius:r});
 }
 function bed(key,kind,loc,scale,r,when,cutoff=5400){
  let v=loopMap.get(key);
  if(!v&&scale>.014){
   v=voice(sample(kind,0),media,when,{loop:true,loc,amp:scale,radius:r,offset:random()*lengths[kind],attack:.34,cutoff});
   if(v)loopMap.set(key,v);
  }
  if(v)position(v,when,loc,scale,r,0,cutoff);
 }
 function nextTime(key,time,a,b,f=1){
  next[key]=time+(a+random()*(b-a))*f;
 }
 function closestRoad({position:p,id}){
  return roads[id]?.map(([a,b,weight])=>{const point=projection(p,a,b);return {a,b,weight,point,d:near(point,p)}})
   .sort((a,b)=>a.d-b.d)[0];
 }
 function carPass(time,road){
  if(!road||road.d>115)return;
  const {a,b,d,point}=road,[ux,uz]=unit(b[0]-a[0],b[1]-a[1]);
  const bus=random()<.16,kind=bus?'bus':field.rain&&random()<.8?'wetcar':'car';
  const speed=(bus?6.1:8.7)+(random()-.5)*5.1;
  const when=time+.012,travel=(random()<.76?1:-1)*speed,span=lengths[kind];
  const locAt=f=>[point[0]+(f-span*.52)*travel*ux,point[1]+(f-span*.52)*travel*uz];
  const v=play(kind,when,locAt(0),(.44+random()*.19)*(bus?1.13:1),bus?11:8.7,{rate:1,cutoff:4200-11*Math.min(100,d)});
  if(v)v.locAt=locAt;
 }
 function actualCars(items,when){
  const closest=items.filter(s=>Array.isArray(s.point)&&s.point.length===2&&s.point.every(Number.isFinite)&&Number.isFinite(s.speed))
   .map(s=>({...s,range:near(s.point,field.position)})).filter(s=>s.range<65).sort((a,b)=>a.range-b.range).slice(0,5);
  for(const [id,v]of traffic){
   if(!closest.some(s=>s.id===id)){retire(v,when);traffic.delete(id)}
  }
  for(const s of closest){
   let v=traffic.get(s.id);
   const movement=clamp(s.speed/9),amp=.032+.40*movement**.88;
   if(!v){
    const kind=field.rain?'wetcar':'car',buffer=sample(kind,Math.abs(Number(s.id)||choose('realcar',5))%5);
    // Use interior of the rolling texture with a crossfaded seam; ignore
    // recorded approach envelopes because the vehicles are moving spatially.
    if(!buffer)continue;
    const start=Math.floor(buffer.sampleRate*.93),end=buffer.length-Math.floor(buffer.sampleRate);
    const pl=c.createBuffer(1,end-start,buffer.sampleRate),data=buffer.getChannelData(0),o=pl.getChannelData(0);
    const blend=Math.floor(.092*buffer.sampleRate);
    for(let j=0;j<o.length;j++){
     const u=Math.min(1,j/blend);o[j]=j>=blend?data[start+j]:data[start+j]*u+(1-u)*data[end+j-blend];
    }
    v=voice(pl,media,when,{loop:true,loc:s.point,amp,radius:7.5,offset:random()*pl.duration,attack:.20,cutoff:4500});
    if(v)traffic.set(s.id,v);
   }
   if(!v)continue;
   v.loc=s.point;v.amp=amp;
   position(v,when,v.loc,v.amp,v.radius,0,v.cutoff);
   set(v.source.playbackRate,.72+.34*movement,when,.18);
  }
 }
 function speak(when){
  if(!load||field.listeners<1||field.use<.78)return;
  const p=field.position;
  const close=field.people.filter(q=>near(p,q.point)>.55&&near(p,q.point)<14)
   .sort((a,b)=>near(p,a.point)-near(p,b.point)).slice(0,3);
  const speaker=close[choose('speaker',Math.max(1,close.length))];
  if(field.people.length&&!speaker)return;
  // No imaginary ghost speech if there is no nearby visible NPC. An
  // integration sending only a count uses the diffuse city bed instead.
  if(!speaker)return;
  const second=field.people.filter(q=>q.id!==speaker.id&&near(q.point,speaker.point)>1.35&&near(q.point,speaker.point)<4.8)[0];
  if(!second&&(near(p,speaker.point)>3.45||random()<.55))return;
  const group=second?outdoorPairs[choose('talk',outdoorPairs.length)]:[quickPardon[choose('solo',quickPardon.length)]];
  if(!group?.length)return;
  const tag=generation;
  let at=when+.032;
  for(const [i,[bank,offset,length]]of group.entries()){
   const s=i?second:speaker;
   if(!s)break;
   const when=at,amp=(.33+random()*.073)*(i?.90:1),rate=.955+random()*.075;
   at+=length/rate+.34+random()*.42;
   Promise.resolve(load(passengerTalkBanks[bank])).then(buffer=>{
    if(!buffer||dead||muted||tag!==generation||field.use<.65||t()>when+.57)return;
    const same=field.people.find(p=>p.id===s.id);
    if(!same||near(same.point,field.position)>14)return;
    const v=voice(buffer,media,when,{offset,length:length/rate,rate,loc:same.point,amp,radius:2.6,height:.13,cutoff:3650,tied:true});
    if(v)talk.set(v,s.id);
   }).catch(()=>{});
  }
 }
 function nudge(field,time){
  const {id,position:p,use,wind,rain,night}=field;
  const isWater=id==='wharf',green=id==='common',city=id==='state'||id==='copley'||id==='kendall';
  const breeze=.92+.058*Math.sin(time*.741)+.029*Math.sin(time*2.11)+.016*Math.sin(time*4.2);
  const edge=closestRoad(field),streetDist=edge?.d??190;
  // Wind's stereo component is two air paths, not a strongly panned mono
  // hiss. It remains diffuse when the head turns and varies independently
  // of the leaf, rain and water beds.
  const az=.7+Math.sin(time*.029)*.35,leafStrength=(green?1:city?.39:.19)*wind*(1-.2*rain);
  bed('air-a','air',[p[0]+12*Math.cos(az),p[1]+12*Math.sin(az)],(isWater?.12:green?.079:.054)*wind*breeze,22,time,2450);
  bed('air-b','air',[p[0]-9*Math.sin(az),p[1]-9*Math.cos(az)],(isWater?.078:.048)*wind*(1.95-breeze),18,time,2540);
  bed('rustle','leaf',[p[0]+6,p[1]-4],leafStrength*.28*(.91+.11*Math.sin(time*.439+1)),12,time,5600);
  bed('rain','rain',p,rain*.35*(.96+.049*Math.sin(time*.32)),14,time,7950);
  const fountain=rotate(135.4,24.4),fStrength=id==='copley'&&near(p,fountain)<41;
  bed('pour','fountain',fountain,fStrength?.61:0,6.9,time,7340);
  // A facing pair of small irregular wave sources on actual basin edges.
  const edges=isWater?tide.map(([a,b])=>projection(p,a,b)).sort((a,b)=>near(a,p)-near(b,p)):[];
  if(isWater&&time>=next.wave){
   const loc=edges[0],d=near(loc,p);
   if(d<56)play('wave',time+.015,loc,(.64+.22*rain)*(.78+.28*random()),13,{cutoff:5200});
   if(near(edges[1],p)<38&&random()<.83)play('wave',time+.21+random()*.63,edges[1],.43+.12*rain,11,{cutoff:4650});
   nextTime('wave',time,1.23,2.74,1-.25*rain);
  }
  if(isWater&&time>=next.ring){
   const a=docks.slice().sort((a,b)=>near(a,p)-near(b,p))[choose('dock',3)];
   if(near(a,p)<57)play('ring',time+.008,a,(.29+.32*wind)*(.82+.23*random()),10,{height:1.3,cutoff:3200});
   nextTime('ring',time,8,26,1-.51*wind);
  }
  if(isWater&&time>=next.horn){
   const angle=-.23+(random()-.5)*1.49,d=209+random()*275;
   if(p[0]>43)play('horn',time+.025,[p[0]+Math.cos(angle)*d,p[1]+Math.sin(angle)*d],.43+random()*.39,155,{cutoff:610});
   nextTime('horn',time,40,111);
  }
  if(isWater&&time>=next.gull){
   const dir=random()*TAU,d=18+random()*49;
   if(p[0]>13&&random()>.70*night){
    const at=[p[0]+Math.cos(dir)*d,p[1]+Math.sin(dir)*d];
    const v=play(random()>.37?'gull':'gullmew',time+.025,at,.48+random()*.31,24,{height:6+random()*9,cutoff:6500});
    if(v){const s=(random()-.5)*.88;v.locAt=x=>[at[0]+x*4.45*Math.cos(dir+s),at[1]+x*4.45*Math.sin(dir+s)];}
   }
   nextTime('gull',time,8.35,26,1+2.8*night+.79*rain);
  }else if(!isWater&&time>=next.sparrow){
   const point=birds[id].slice().sort((a,b)=>near(a,p)-near(b,p))[choose('birds-'+id,3)];
   if(near(point,p)<56&&random()>.94*night)
    play('sparrow',time+.01,point,(green?.60:.33)*(.71+random()*.28),12.5,{height:3+random()*3.8,cutoff:8000});
   nextTime('sparrow',time,green?4.5:12,green?12:29,1+2.8*night+.79*rain);
  }
  if(time>=next.traffic){
   if((!actualTraffic||!['copley','state','kendall'].includes(field.id))&&random()>.41*night)carPass(time,edge);
   nextTime('traffic',time,edge?.weight??6,green?11:8.6,1+night*2.25+clamp((streetDist-21)/100)*2.21);
  }
  if(time>=next.speech){
   speak(time);
   nextTime('speech',time,7.2,16,1+.71*night);
  }
 }
 let actualTraffic=false;
 function update(state,when,{mute=false,weather='clear',duck=false}={}){
  if(dead)return;
  const nextField=streetField(state,weather),changed=field.id!==nextField.id;
  muted=mute;
  const time=Math.max(t(),Number.isFinite(when)?when:t());
  if(changed){
   generation++;
   for(const v of active)retire(v,time);
   loopMap.clear();traffic.clear();talk.clear();lastGate=null;
   next={
    wave:time+.15,ring:time+4.5+random()*10,horn:time+19+random()*52,
    gull:time+2.2+random()*8.5,sparrow:time+1.25+random()*5,traffic:time+.62+random()*1.67,
    speech:time+2.4+random()*3.4
   };
   preparedAt=time;
    if(nextField.id)prepare(nextField);
  }
  field=nextField;
  set(wall.gain,Math.pow(field.use,.88)*(duck?.72:1),time,.165);
  set(low.frequency,520+6370*(field.use**.77),time,.148);
  set(top.gain,muted?0:1,time,.012);
  set(bus.gain,muted?0:1,time,.012);
  set(footBus.gain,muted?0:.88,time,.012);
  if(!field.id||muted)return;
  if(field.gate!==null){
   if(lastGate!==null&&lastGate<.29&&field.gate>=.29&&time>preparedAt+.24)
    play('gate',time+.01,null,.33,7,{to:bus,cutoff:3460,variants:3});
   lastGate=field.gate;
  }
  if(field.use<.009){last=time;return;}
  if(time-last<.033)return;
  last=time;
  actualTraffic=Array.isArray(state.traffic);
  if(actualTraffic)actualCars(state.traffic,time);
  else if(traffic.size){for(const v of traffic.values())retire(v,time);traffic.clear();}
  nudge(field,time);
  for(const v of active){
   if(v.dead||v.until<=time){talk.delete(v);continue}
   if(v.locAt){
    v.loc=v.locAt(Math.max(0,time-v.begin));
    position(v,time,v.loc,v.amp,v.radius,v.height,v.cutoff);
    if(v.cutoff<4500&&v.radius<=12.5){
     const dt=.09,delta=near(v.locAt(Math.max(0,time-v.begin)+dt),field.position)-near(v.loc,field.position);
     set(v.source.playbackRate,clamp(343/(343+delta/dt),.925,1.072),time,.10);
    }
   }else if(v.tied){
    const actor=field.people.find(p=>p.id===talk.get(v));
    if(!actor){retire(v,time,true);continue}
    position(v,time,actor.point,v.amp,v.radius,v.height,v.cutoff);
   }else if(v.until!==Infinity&&v.loc)position(v,time,v.loc,v.amp,v.radius,v.height,v.cutoff);
  }
 }
 function foot({key,pan,speed},when){
  if(!['brick','wood','gravel'].includes(key)||field.use<.4||muted||dead)return false;
  const dir=[Math.cos(field.pan),-Math.sin(field.pan)];
  const point=[field.position[0]+dir[0]*pan*1.35,field.position[1]+dir[1]*pan*1.35];
  return Boolean(play(key,when,point,(key==='wood'?.44:.36)+clamp(speed,0,4)*.042,3,
   {to:footBus,attack:.006,cutoff:key==='gravel'?6800:4200,rate:.95+random()*.13}));
 }
 return {update,foot,dispose(){
  dead=true;generation++;retireWorker();
  for(const v of active)retire(v,t(),true);
  for(const n of [media,bus,top,wall,low,footBus])n.disconnect();
  buffers.clear();traffic.clear();talk.clear();loopMap.clear();
 }};
}
