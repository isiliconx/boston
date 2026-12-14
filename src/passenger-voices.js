import {createPassengerTalkPlan,passengerTalkBanks,passengerTalkField} from './passenger-talk.js';

// A dedicated point-source bus. Never put a passenger at the PA speaker or
// glue the conversation to the listener's ears. Only impulse reflections
// go through the existing cabin sends. They share the normal mute path.
export function createPassengerVoices(c,{master,cabinSend,load,random}){
 const plan=createPassengerTalkPlan(random);
 let scene=null,current=null,deferred=null,retired=false,everythingMuted=false,paUntil=-Infinity;
 const cache=new Map(),staged=new Set();
 function decoded(index){
  if(cache.has(index)){
   const work=cache.get(index);cache.delete(index);cache.set(index,work);return work;
  }
  const work=Promise.resolve(load(passengerTalkBanks[index])).catch(()=>null).then(buf=>{
   if(!buf&&cache.get(index)===work)cache.delete(index);
   return buf;
  });
  cache.set(index,work);
  if(cache.size>2)cache.delete(cache.keys().next().value);
  return work;
 }
 function release(clip,t){
  if(!clip||clip.retiring)return;
  clip.retiring=true;
  clip.fade.gain.cancelScheduledValues(t);
  clip.fade.gain.setTargetAtTime(0,t,.012);
  try{clip.source.stop(t+.057)}catch{}
 }
 function apply(clip,speaker,now,underPA){
  if(!clip||clip.retiring)return;
  const x=speaker??null;
  const gain=everythingMuted?0:(x?.gain??0)*clip.accent*(underPA?.125:1);
  if(Math.abs(gain-clip.gain)>.003){
   clip.gain=gain;clip.distance.gain.setTargetAtTime(gain,now,.062);
  }
  if(!x)return;
  if(Math.abs(x.cutoff-clip.cutoff)>28){
   clip.cutoff=x.cutoff;clip.low.frequency.setTargetAtTime(x.cutoff,now,.105);
  }
  if(clip.panner&&Math.abs(x.pan-clip.pan)>.012){
   clip.pan=x.pan;clip.panner.pan.setTargetAtTime(x.pan,now,.078);
  }
 }
 function play(buf,line,speaker,t){
  if(retired||!buf||!speaker)return;
  const legal=(buf.duration-line.offset)/line.rate;
  const duration=Math.min(legal,line.length);
  if(duration<.35)return;
  const source=c.createBufferSource(),high=c.createBiquadFilter(),low=c.createBiquadFilter();
  const fade=c.createGain(),distance=c.createGain(),indirect=c.createGain(),panner=c.createStereoPanner?.();
  source.buffer=buf;source.playbackRate.value=line.rate;
  high.type='highpass';high.frequency.value=145;high.Q.value=.63;
  low.type='lowpass';low.frequency.value=speaker.cutoff;low.Q.value=.62;
  const gain=speaker.gain*line.accent;
  distance.gain.value=gain;
  indirect.gain.value=.24;
  source.connect(high).connect(low).connect(fade).connect(distance);
  if(panner){panner.pan.value=speaker.pan;distance.connect(panner)}
  (panner??distance).connect(master);
  (panner??distance).connect(indirect).connect(cabinSend);
  fade.gain.value=0;
  fade.gain.setValueAtTime(0,t);
  fade.gain.linearRampToValueAtTime(1,t+.026);
  fade.gain.setValueAtTime(1,t+duration-.052);
  fade.gain.linearRampToValueAtTime(0,t+duration);
  const clip={source,fade,distance,low,panner,gain,cutoff:speaker.cutoff,pan:speaker.pan,
   accent:line.accent,speaker:line.speaker};
  staged.add(clip);
  current=clip;
  source.onended=()=>{
   source.disconnect();high.disconnect();low.disconnect();fade.disconnect();distance.disconnect();panner?.disconnect();indirect.disconnect();
   staged.delete(clip);
   if(current===clip)current=null;
  };
  source.start(t,line.offset,duration*line.rate);
 }
 return {
  interrupt(now,until){
   paUntil=Math.max(paUntil,until);
   deferred=null;plan.interrupt(now);
   if(current&&!current.retiring){
    current.gain=0;current.distance.gain.setTargetAtTime(0,now,.041);
   }
  },
  update(state,now,{muted,duck}={}){
   if(retired)return false;
   const field=passengerTalkField(state),underPA=Boolean(duck||paUntil>now);
   everythingMuted=Boolean(muted);
   if(scene!==field.scene||muted){
    if(scene!==field.scene)scene=field.scene;
    for(const clip of staged)release(clip,now);
    deferred=null;
   }
   const find=id=>field.speakers.find(p=>p.id===id);
   if(current){
    const speaker=find(current.speaker);
    if(!speaker)release(current,now);
    else apply(current,speaker,now,underPA);
   }
   const suppress=Boolean(muted||underPA);
   if(deferred&&(suppress||now-deferred.since>.9||!find(deferred.line.speaker)))deferred=null;
   if(deferred?.buffer&&!suppress){
    const next=deferred;deferred=null;
    if(current)release(current,now);
    play(next.buffer,next.line,find(next.line.speaker),now+.012);
    plan.delay(now-next.since+.012);
   }
   const line=plan.step(now,field,suppress);
   if(line&&!deferred){
    const packet={line,since:now,buffer:null};
    deferred=packet;
    decoded(line.bank).then(buf=>{if(deferred===packet){if(!buf)deferred=null;else packet.buffer=buf}});
   }
   return Boolean(current&&!current.retiring&&!suppress);
  },
  dispose(){
   retired=true;deferred=null;cache.clear();
   for(const clip of staged){try{clip.source.stop()}catch{}}
   current=null;
  }
 };
}
