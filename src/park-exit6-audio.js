import {PARK_EXIT6 as P} from './park-exit6-layout.js';
import {parkBeltSpeed} from './park-exit6-profile.js';
import {makeStreetTexture,rng} from './landmark-audio-textures.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
const tau=Math.PI*2;
function perspective(p,x,s){
 const xx=x-p.x,zz=s-p.s,d=Math.hypot(xx,zz),yaw=p.yaw??0;
 // In this model +s is forward at yaw zero; screen-right is local -x.
 return {d,pan:clamp((-xx*Math.cos(yaw)+zz*Math.sin(yaw))/Math.max(.15,d),-.84,.84)};
}
export function parkExit6AudioField(p,{running=true}={}){
 const outside=p.zone==='street',height=Number.isFinite(p.y)?p.y:-P.rise;
 const mouth=perspective(p,0,P.length+2.7), entrance=p.s-P.length;
 const spill=outside?1:ease(-5.85,.12,entrance)*(.28+.72*clamp(p.door??0));
 const motorAt=perspective(p,-.31,0.45),stepAt=perspective(p,.09,clamp(p.s+.63,.36,P.length-.36));
 const inTunnel=p.zone==='belt',motor=running?(outside?.013*Math.exp(-mouth.d*.31):.017+.050*Math.exp(-Math.hypot(motorAt.d,height+P.rise)*.064)):0;
 return {outside,spill,streetGain:.022*spill,streetCut:270+4250*spill,streetPan:mouth.pan*(1-spill*.53),
  motor,motorPan:motorAt.pan*.65,cadence:running?(inTunnel?.062*(1-.23*spill):outside?.008*Math.exp(-mouth.d*.20):.042*Math.exp(-Math.max(0,-p.s)*.14)):0,
  stepPan:stepAt.pan*.46,wet:outside?.028:.16+.09*(1-spill),wetCut:outside?1600:3180};
}
function impulse(ctx){
 const sampleRate=ctx.sampleRate,len=Math.round(sampleRate*.72),b=ctx.createBuffer(2,len,sampleRate);
 for(let ch=0;ch<2;ch++){
  const arr=b.getChannelData(ch),r=rng(37589+ch*731);let lp=0;
  for(let i=0;i<len;i++){
   const t=i/sampleRate;lp=lp*.62+(r()-.5)*.38;
   arr[i]=lp*Math.exp(-t*10.4)*.065*(1-Math.exp(-t*181));
  }
  for(const [t,k] of [[.010,.36],[.021,.20],[.034,.12],[.051,.10],[.070,.071],[.112,.052],[.161,.032]]){
   const i=Math.round((t+ch*.0011)*sampleRate);
   for(let j=0;j<10;j++)arr[i+j]+=(1-j/10)*k*(j%2?.42:-.71);
  }
 }
 return b;
}
function buffer(context,n,hz,each){
 const b=context.createBuffer(1,n,hz),out=b.getChannelData(0);each(out);return b;
}
function bandNoise(n,hz,seed,fn){
 const r=rng(seed),a=Math.min(1,tau*87/hz),b=Math.min(1,tau*430/hz),c=Math.min(1,tau*1510/hz);
 let l=0,m=0,h=0;
 for(let i=0;i<n.length;i++){
  const q=r()-.5;l+=(q-l)*a;m+=(q-m)*b;h+=(q-h)*c;
  n[i]=fn(i/hz,l,m-l,h-m,i/n.length);
 }
}
export function makeParkExit6Audio(ctx){
 const at=()=>ctx.currentTime,nodes=new Set(),rolling=new Set(),bank=new Map(),rate=Math.min(24000,ctx.sampleRate);
 const add=o=>(nodes.add(o),o),gain=v=>{const n=add(ctx.createGain());n.gain.value=v;return n;};
 const filter=(type,f)=>{const n=add(ctx.createBiquadFilter());n.type=type;n.frequency.value=f;n.Q.value=.57;return n;};
 const pan=()=>add(ctx.createStereoPanner());
 const input=gain(.82),master=gain(.62),dry=gain(.79),wet=gain(0),streetOut=gain(.80);
 const hp=filter('highpass',32),wetFilter=filter('lowpass',3200),reverb=add(ctx.createConvolver());
 reverb.normalize=true;reverb.buffer=impulse(ctx);
 input.connect(dry).connect(master);input.connect(reverb).connect(wetFilter).connect(wet).connect(master);
 streetOut.connect(master);master.connect(hp).connect(ctx.destination);
 const set=(a,v,tc=.08)=>a.setTargetAtTime(v,at(),tc);
 const earDefault={x:0,s:-13,zone:'paid',yaw:0,y:-P.rise,t:0};
 let ear=earDefault,prior=null,field=parkExit6AudioField(ear),lastTime=0,nextBeat=-Infinity,streetEvent=0,shoe=0,
  gait=0,clinks=0,swishes=0,taps=0,closed=false;
 function sample(kind,i=0){
  const id=kind+':'+i;if(bank.has(id))return bank.get(id);
  const duration=kind==='motor'?2.84:kind==='step'?.20:kind==='swish'?.48:0;
  const b=duration?buffer(ctx,Math.round(duration*rate),rate,n=>{
   bandNoise(n,rate,375381+i*51,(t,l,m,h,u)=>{
    if(kind==='motor'){
     const w=ease(0,.075,u)*ease(0,.075,1-u),wind=.80+.12*Math.sin(t*tau*1.42);
     return w*(l*.94+m*.10)*wind;
    }
    if(kind==='step'){
     const strike=(1-Math.exp(-t*480))*Math.exp(-t*(i%2?36:28));
     const ring=(Math.sin(t*tau*(112+13*i))*.075+Math.sin(t*tau*(325+8*i))*.024)*strike;
     return strike*(l*.68+m*.52+h*.12)+ring;
    }
    const fade=ease(0,.23,u)*ease(0,.31,1-u);
    return fade*(m*.62+h*.13)*(1+.12*Math.sin(t*tau*16.4));
   });
  }):(()=>{const d=makeStreetTexture(kind,i,rate);return buffer(ctx,d.length,rate,n=>n.set(d));})();
  bank.set(id,b);return b;
 }
 function source(kind,i,route,{level=0,position=0,cut=6800,start=at(),pitch=1,loop=false}={}){
  const b=sample(kind,i),n=add(ctx.createBufferSource()),g=gain(loop?level:0),p=pan(),eq=filter('lowpass',cut);
  n.buffer=b;n.loop=loop;n.playbackRate.value=pitch;p.pan.value=position;
  n.connect(eq).connect(g).connect(p).connect(route);
  const interval=b.duration/pitch;
  if(!loop){
   g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(level,start+.010);
   g.gain.setValueAtTime(level,start+Math.max(.015,interval*.62));g.gain.linearRampToValueAtTime(0,start+interval);
  }
  n.start(start);rolling.add(n);
  n.onended=()=>{rolling.delete(n);for(const q of [n,g,p,eq]){q.disconnect();nodes.delete(q);}};
  if(!loop)n.stop(start+interval+.012);
  return {n,g,p,eq};
 }
 const motor=source('motor',0,input,{loop:true,cut:520}),street=source('air',2,streetOut,{loop:true,cut:280});
 const hum=add(ctx.createOscillator()),humGain=gain(0);hum.type='triangle';hum.frequency.value=47.6;
 hum.connect(filter('lowpass',180)).connect(humGain).connect(input);hum.start();rolling.add(hum);
 const period=.40/parkBeltSpeed(P.length,P.rise);
 function update(p,{running=true}={}){
  if(closed||!p)return;
  ear=p;field=parkExit6AudioField(p,{running});const now=at(),t=Number.isFinite(p.t)?p.t:now;
  if(t<lastTime-.08){nextBeat=now;prior=null;gait=0;streetEvent=now+2;}
  lastTime=t;
  set(wet.gain,field.wet,.143);set(wetFilter.frequency,field.wetCut,.158);
  set(street.g.gain,field.streetGain,.21);set(street.p.pan,field.streetPan,.20);set(street.eq.frequency,field.streetCut,.18);
  set(motor.g.gain,field.motor,.19);set(motor.p.pan,field.motorPan,.17);
  set(humGain.gain,field.motor*.26,.27);
  if(field.cadence>.009&&now>=nextBeat){
   if(nextBeat<now-.18||!Number.isFinite(nextBeat))nextBeat=now;
   source('step',(taps++)%4,input,{start:Math.max(now,nextBeat),position:field.stepPan,cut:p.zone==='belt'?1710:900,level:field.cadence});
   nextBeat+=period;
  }else if(!running)nextBeat=now+.17;
  if(field.spill>.37&&now>=streetEvent){
   const sourceX=-1.9,src=p.zone==='street'?perspective(p,sourceX,P.length+8.9):perspective(p,0,P.length+.5);
   source('car',Math.floor(t*2)%4,streetOut,{position:src.pan*.74,level:.063*field.spill,cut:field.streetCut,pitch:.98});
   streetEvent=now+9.1+(Math.sin(t*.61)*.5+.5)*4.12;
  }
  if(prior&&Math.abs(p.s-P.gateS)<2.5&&((prior.gate??0)<.70&&(p.gate??0)>=.70||
    (prior.gate??0)>.27&&(p.gate??0)<=.27)){
   clinks++;const src=perspective(p,P.gateX,P.gateS);
   source('gate',clinks%3,input,{level:.053/(1+src.d*.24),position:src.pan,cut:2320,pitch:1.07});
  }
  if(prior&&Math.abs(p.s-P.length)<3.5&&(prior.door??0)<.13&&(p.door??0)>=.13){
   swishes++;const src=perspective(p,0,P.length);
   source('swish',swishes%2,input,{level:.073/(1+src.d*.32),position:src.pan,cut:3050});
  }
  prior={door:p.door,gate:p.gate};
 }
 function foot(distance){
  if(closed)return;
  if(Number.isFinite(distance)){
   if(distance<=0||distance>1.5)return;
   gait+=distance;const step=ear.zone==='belt'?.56:.66;
   if(gait<step)return;
   gait%=step;
  }
  const i=shoe++,outside=ear.zone==='street';
  source(outside?'brick':'wood',i%4,input,{level:(outside?.055:ear.zone==='belt'?.045:.063)*(i%2?.89:1),
   position:i%2?.105:-.105,cut:outside?4800:2200,pitch:outside?.99:.93});return true;
 }
 function dispose(){
  if(closed)return;
  closed=true;for(const n of rolling){try{n.stop(at());}catch{}}
  for(const n of nodes)n.disconnect();nodes.clear();rolling.clear();bank.clear();
 }
 return {update,foot,dispose,state:()=>({...field,clinks,swishes,steps:taps,footfalls:shoe,disposed:closed,nativeImpulseRate:reverb.buffer.sampleRate,
  hasFareAcceptanceCue:false,synthetic:true})};
}
