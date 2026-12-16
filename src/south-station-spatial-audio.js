import {makeStreetTexture,rng} from './landmark-audio-textures.js';
import {SOUTH_DEWEY_CROSSING_LAYOUT as L} from './south-dewey-crossing-layout.js';
import {SOUTH_MEZZANINE as M,SOUTH_OUTMAIN as O} from './south-mezzanine-layout.js';
import {SOUTH_TERMINAL as T} from './south-terminal-motion.js';

const f=Object.freeze,clamp=(a,b,c)=>Math.min(Math.max(a,b),c);
const MAX=22050,TAU=Math.PI*2,xy=o=>[o.x,o.z];
const R=f([L.roads.summerAxis.map(xy),L.roads.atlanticAxis.map(xy)]);
const heading=(ear,world)=>{const x=world[0]-ear.x,z=world[1]-ear.z;
 return {d:Math.hypot(x,z),pan:clamp((x*Math.cos(ear.yaw??0)+z*Math.sin(ear.yaw??0))/Math.max(Math.hypot(x,z),.01),-.96,.96)};
};
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const path=n=>{
 const marks=[0];for(let i=1;i<n.length;i++)marks.push(marks.at(-1)+distance(n[i-1],n[i]));
 const length=marks.at(-1);return {length,at(d){
  let i=1;while(i<marks.length-1&&marks[i]<d)i++;
  const u=clamp((d-marks[i-1])/(marks[i]-marks[i-1]),0,1);
  return [n[i-1][0]+(n[i][0]-n[i-1][0])*u,n[i-1][1]+(n[i][1]-n[i-1][1])*u];
 }};
};
const roads=R.map(path);
const bank=M.gate.origin;
export function southAudioField(p,{traffic=0}={}){
 const z=p.zone,x=p.x;
 let mouth,open=0,ambience='tile';
 if(z==='dewey-surface'||z==='east-apron'){open=1;ambience='street';}
 else if(z==='outmain-upper'){open=.87;ambience='stairs';}
 else if(z==='outmain-steps'){
  const s=O.frame.local(x,p.z)[1];mouth=O.street;open=1-ease(.48,11.42,s);ambience='stairs';
 }else if(z==='ground'){
  mouth=[T.entryX,T.streetEntry];open=ease(T.streetEntry-1.81,T.streetEntry+3.99,p.z);ambience=open>.62?'street':'terminal';
 }else if(z==='steps'||z==='down'||z==='up'){mouth=[T.entryX,T.streetEntry];open=.042*(1-ease(.4,8.6,p.z));ambience='stairs';}
 else if(z==='main-passage'){mouth=O.street;open=.09*Math.exp(-Math.hypot(x-O.toe[0],p.z-O.toe[1])*.15);}
 const tileWet=ambience==='street'?0:ambience==='tile'?.28:ambience==='stairs'?.22:.38;
 const bed=.025+.33*open;
 const cut=470+4950*open;
 const at=mouth?heading(p,mouth):{d:0,pan:0};
 return f({open,ambience,tileWet,bed,cut,streetPan:at.pan*(1-open),d:at.d,
  trafficPressure:clamp(traffic,0,1)*(.13+.87*open)});
}
export const SOUTH_AUDIO_CUES=f({
 fareAccepted:[{hz:1020,when:0,gain:.064,length:.105}],
 // Store a measured playback count, not a sampled authentic pitch.
 charlieCardBeepCount:1,contactlessGreenSignal:true,authenticWaveform:false,
 traceLabel:'Original synthesized street, footsteps, gate and mechanisms; levels and timings not a station audio survey.'
});
function contextBuffer(c,sampleRate,data){
 const b=c.createBuffer(1,data.length,sampleRate);b.copyToChannel(data,0);return b;
}
function roomImpulse(c,decay,early,seed){
 const hz=c.sampleRate,count=Math.ceil(hz*decay),r=rng(seed),buffer=c.createBuffer(2,count,hz);
 for(let channel=0;channel<2;channel++){
  const a=buffer.getChannelData(channel);let lp=0;
  for(let i=0;i<count;i++){
   const t=i/hz,n=r()-.5;lp=lp*.54+n*.46;
   a[i]=lp*Math.exp(-t*5.33/decay)*.28*(1-Math.exp(-t*96));
  }
  for(const [i,[t,weight]]of early.entries())for(let j=0;j<13;j++){
   const k=Math.round(hz*(t+channel*.0014)*(1+.0031*i))+j;
   if(k<a.length)a[k]+=(1-j/13)*weight*(j%2===0?1:-.65);
  }
 }
 return buffer;
}
export function makeSouthStationSound(c){
 const master=c.createGain(),direct=c.createGain(),dry=c.createGain(),wet=c.createGain();
 const room=c.createConvolver(),roomFilter=c.createBiquadFilter(),dc=c.createBiquadFilter();
 master.gain.value=.56;dry.gain.value=.72;wet.gain.value=.11;room.normalize=false;
 room.buffer=roomImpulse(c,.76,[[.016,.40],[.033,.21],[.045,.15],[.054,.09],[.093,.05],[.123,.043]],12704);
 roomFilter.type='lowpass';roomFilter.Q.value=.36;roomFilter.frequency.value=3500;dc.type='highpass';dc.frequency.value=28;dc.Q.value=.6;
 direct.connect(dry);direct.connect(room);room.connect(roomFilter).connect(wet);wet.connect(master);dry.connect(master);master.connect(dc).connect(c.destination);
 const active=new Set(),banked=new Map(),hz=Math.min(MAX,c.sampleRate),r=rng(17023);
 let old=null,field=southAudioField({x:0,z:1,zone:'ground'}),ear={x:0,z:1,yaw:0},streetAt=c.currentTime+1.05,shoeIndex=0,trafficTrips=0,gates=0;
 function filt(type,f){const q=c.createBiquadFilter();q.type=type;q.frequency.value=f;q.Q.value=.57;return q;}
 function get(k,i){
  const id=k+i;
  if(banked.has(id))return banked.get(id);
  const b=contextBuffer(c,hz,makeStreetTexture(k,i,hz));banked.set(id,b);
  return b;
 }
 function roll(kind,i,gain,rate=1,at=null,output=direct,loop=false){
  const audio=c.createBufferSource(),env=c.createGain(),eq=filt('lowpass',13500),pan=c.createStereoPanner(),now=c.currentTime;
  const b=get(kind,i),ttl=b.duration/rate;
  audio.buffer=b;audio.loop=loop;audio.playbackRate.value=rate;
  env.gain.value=0; audio.connect(eq).connect(env).connect(pan).connect(output);
  const o={audio,env,eq,pan,now,expire:loop?Infinity:now+ttl,at,gain,kind};
  if(!loop){
   env.gain.setValueAtTime(0,now);env.gain.linearRampToValueAtTime(gain,now+.012);
   env.gain.setValueAtTime(gain,Math.max(now+.017,now+ttl-.073));env.gain.linearRampToValueAtTime(0,now+ttl);
  }
  audio.start(now);if(!loop)audio.stop(now+ttl+.012);active.add(o);
  audio.onended=()=>{active.delete(o);audio.disconnect();env.disconnect();eq.disconnect();pan.disconnect()};
  return o;
 }
 function beep({hz,when,gain,length},position){
  const start=c.currentTime+when,node=c.createOscillator(),g=c.createGain(),low=filt('lowpass',3100),pan=c.createStereoPanner();
  const a=heading(ear,position);pan.pan.value=a.pan;node.type='sine';node.frequency.value=hz;
  g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(gain/(1+a.d*.18),start+.006);
  g.gain.exponentialRampToValueAtTime(.0001,start+length);
  node.connect(g).connect(low).connect(pan).connect(direct);
  node.start(start);node.stop(start+length+.003);node.onended=()=>{node.disconnect();g.disconnect();low.disconnect();pan.disconnect()};
 }
 const fan=c.createOscillator(),drive=filt('lowpass',284),fanGain=c.createGain();
 fan.type='triangle';fan.frequency.value=56;fanGain.gain.value=0;fan.connect(drive).connect(fanGain).connect(direct);fan.start();
 const base=roll('air',0,0,1.03,null,direct,true),leaf=roll('leaf',2,0,.98,null,direct,true);
 function update(p,{belt=false,lift=null,fare=null,street=false}={}){
  const now=c.currentTime;ear=p;field=southAudioField(p);
  wet.gain.setTargetAtTime(field.tileWet,now,.162);roomFilter.frequency.setTargetAtTime(field.ambience==='terminal'?4300:3050,now,.13);
  base.env.gain.setTargetAtTime(field.bed*.73,now,.21);base.eq.frequency.setTargetAtTime(field.cut,now,.19);base.pan.pan.setTargetAtTime(field.streetPan,now,.21);
  leaf.env.gain.setTargetAtTime(street?field.open*.12:0,now,.14);leaf.eq.frequency.setTargetAtTime(field.cut*.85,now,.15);
  const working=!!belt||lift?.phase==='moving',stepBelt=working?(lift?.phase==='moving'?62:53):48;
  fan.frequency.setTargetAtTime(stepBelt,now,.39);fanGain.gain.setTargetAtTime(working?.041:.008+field.tileWet*.016,now,.16);
  if(fare?.phase==='opening'&&old?.phase!=='opening'&&fare.from){
   gates++;
   if(fare.from==='unpaid'&&old?.phase==='closed')for(const cue of SOUTH_AUDIO_CUES.fareAccepted)beep(cue,bank);
   const v=roll('gate',gates%2,.053,.99,bank);v.pan.pan.value=heading(p,bank).pan;
  }
  old=fare??null;
  if(street&&field.open>.08&&now>=streetAt){
   const path=roads[trafficTrips%roads.length],r0=.05+r()*.18,i=trafficTrips++;
   const begin=i%2?r0:1-r0,end=1-begin,way=Math.sign(end-begin),len=Math.abs(end-begin)*path.length;
   const from=begin*path.length,left=.66+r()*.36,seconds=Math.min(5.12,Math.max(3.9,len/(15+randomRate(i))));
   const k=i%5===3?'bus':'car';
   const voice=roll(k,i%3,.001,left,sec=>path.at(from+way*len*ease(0,seconds,sec)),master);
   voice.dynamic=true;streetAt=now+4.1+r()*4.8;
  }
  for(const q of active)if(q.dynamic){
   const pos=q.at(now-q.now),p=heading(ear,pos),window=ease(0,.36,now-q.now)*(1-ease(q.expire-.21,q.expire,now));
   const level=.23*window*(.025+.975*field.open)/(1+(p.d/13.2)**1.50);
   q.env.gain.setTargetAtTime(level,now,.082);
   q.pan.pan.setTargetAtTime(p.pan*.87,now,.105);
   q.eq.frequency.setTargetAtTime(field.cut/(1+.011*p.d),now,.123);
  }
 }
 function randomRate(i){return (i*71%11)*.36;}
 function foot(){
  if(c.state!=='running'&&typeof c.startRendering!=='function')return;
  const rough=field.ambience==='street',stairs=field.ambience==='stairs',i=shoeIndex++;
  const sample=roll(rough?'brick':stairs?'brick':'wood',i%4,rough?.152:stairs?.173:.108,.94+(i%5)*.024);
  sample.eq.frequency.value=rough?3700:stairs?5150:3460;
  sample.pan.pan.value=(i%2?1:-1)*.071;
 }
 const state=()=>({trafficTrips,gates,active:active.size,field});
 function dispose(){
  try{fan.stop();}catch{}
  for(const v of active)try{v.audio.stop();}catch{}
  for(const n of [master,direct,dry,room,roomFilter,wet,drive,fanGain,dc])n.disconnect();
 }
 return {update,foot,state,dispose};
}
