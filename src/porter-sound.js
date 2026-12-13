// Separate acoustic sources for Porter's three reconstructed escalators.
// This is not a recording, nor a measurement of the installed drive train.
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const unit=n=>clamp(n,0,1);
const smooth=(a,b,n)=>{const x=unit((n-a)/(b-a));return x*x*(3-2*x)};
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const TAU=2*Math.PI;
const LOOP_SECONDS=4, TREADS_PER_LOOP=5;

/**
 * Read the sound perspective from the same metric shaft and rider position
 * as the rendering. Forward passage distance is +s; camera forward is -z.
 * The machinery does not depend on whether the rider is walking or mounted.
 */
export function porterField(profile,d,x,yaw,flight,shaftClock){
 const shaft=profile?.shaft;
 if(profile?.id!=='portr'||!shaft||shaft.lanes?.length!==3||!profile.at)return null;
 const {s0,s1,y0,y1}=shaft;
 if(![s0,s1,y0,y1].every(Number.isFinite)||s1<=s0)return null;
 const s=profile.at(d);
 if(!Number.isFinite(s))return null;
 const value=profile.floor?.(s);
 const y=finite(value,y0+(y1-y0)*unit((s-s0)/(s1-s0)))+1.60;
 const atX=finite(x),pan=finite(yaw);
 const cs=Math.cos(pan),sn=Math.sin(pan);
 const ds=s1-s0,dy=y1-y0,span=Math.hypot(ds,dy);
 const speed=span/clamp(finite(shaft.duration,90),10,240);
 const pitch=clamp(finite(shaft.pitch,.37),.24,.63);
 const interval=clamp(finite(shaft.period,pitch/speed),.344,1.75);
 const low=finite(shaft.low,s0-.22),high=finite(shaft.high,s1+.22);
 const projected=unit(((s-s0)*ds+(y-1.60-y0)*dy)/(span*span));
 const ridden=flight?.stage==='ride'?flight.lane:null;
 let live=false;
 function at(u,v,w){
  const dx=u-atX,zz=w-s;
  const distance=Math.hypot(dx,v-y,zz);
  const angle=(dx*cs+zz*sn)/Math.max(1,distance);
  // A little unlocalized room wash is always left in both ears. This avoids
  // hard left/right snaps as the eye moves through a side landing.
  return {distance,pan:clamp(angle,-1,1)*.83/(1+.021*distance)};
 }
 const lanes=[];
 let motorPower=0,motorPan=0,motorCutoff=0;
 for(const [index,lane] of shaft.lanes.entries()){
  if(!Number.isFinite(lane.x)||![-1,1].includes(lane.dir))return null;
  const roll=at(lane.x,y0+dy*projected-.36,s0+ds*projected);
  const down=at(lane.x,y0-.31,low),up=at(lane.x,y1-.31,high);
  const machine=at(lane.x,y1-.74,high+.72);
  const comb=(range,upper)=>{
   const quiet=1-smooth(6.5,18,range.distance);
   return {gain:(upper?.182:.156)*quiet/(1+(range.distance/2.55)**1.96),
    pan:range.pan,cutoff:Math.max(500,3340/(1+range.distance/6.4))};
  };
  const rolling=(1-smooth(8,24,roll.distance))/(1+(roll.distance/2.68)**1.31);
  // Structural conduction is strongest immediately below the carried rider.
  // Alignment/stepping off never switches or restarts the running machinery.
  const underfoot=1+.175*(1-smooth(.38,1.44,Math.abs(lane.x-atX)));
  const body={gain:.091*rolling*underfoot,pan:roll.pan,
   cutoff:Math.max(325,1670/(1+roll.distance/5.4))};
  const lower=comb(down,false),upper=comb(up,true);
  // One small shared motor voice, with its position taken from the energy-
  // weighted bearings of the three upper drive heads. The continuous side
  // rails also conduct a little low energy along the entire inclined truss.
  const head=(1-smooth(10,32,machine.distance))/(1+(machine.distance/4.1)**1.35);
  const conduct=.13*rolling;
  const power=(head+conduct)**2;
  motorPower+=power;motorPan+=power*(head*machine.pan+conduct*roll.pan)/(head+conduct||1);
  motorCutoff+=power*Math.max(170,784/(1+machine.distance/10));
  if(body.gain+lower.gain+upper.gain>.001)live=true;
  lanes.push({index,dir:lane.dir,ridden:index===ridden,body,lower,upper});
 }
 if(!live&&motorPower<.00008)return null;
 const motor={gain:.130*Math.sqrt(motorPower),pan:motorPan/(motorPower||1),
  cutoff:motorCutoff/(motorPower||1)||185};
 return {family:'porter',treadHz:1/interval,duration:span/speed,clock:Math.max(0,finite(shaftClock)),lanes,motor};
}

function rng(seed){
 return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
}
function createLoops(context){
 // Procedural layers are low-passed below 3.4 kHz. A common 16 kHz
 // buffer keeps first-use startup and memory bounded on 48 kHz contexts.
 const rate=16000,frames=rate*LOOP_SECONDS;
 const motor=context.createBuffer(1,frames,rate),rollers=context.createBuffer(1,frames,rate),
  comb=context.createBuffer(1,frames,rate);
 const m=motor.getChannelData(0),r=rollers.getChannelData(0),c=comb.getChannelData(0);
 // Exact integer (or quarter-Hz) partials remain seamless at the loop seam.
 // Quiet sidebands produce slight load modulation, not a melodic whine.
 const mix=(f,t,p=0)=>Math.sin(TAU*(f*t)+p);
 const masses=[[59.75,.104,.27],[60.25,.062,1.65],[92,.079,.77],[119.75,.156,1.234],[120.25,.079,2.27],
  [177.5,.034,.49],[239.75,.044,1.91],[289.75,.019,2.2],[357.75,.009,0]];
 const phase=masses.map(([f,a,p])=>({s:Math.sin(p),c:Math.cos(p),a,
  sd:Math.sin(TAU*f/rate),cd:Math.cos(TAU*f/rate)}));
 function tap(t,detune,grit){
  if(t<0)return 0;
  const soft=1-Math.exp(-t*790);
  return soft*(.38*mix(307*detune,t)*Math.exp(-t*71)+
    .26*mix(654*detune,t,.27)*Math.exp(-t*118)+
    .18*mix(1051*detune,t,1.1)*Math.exp(-t*135)+.24*grit*Math.exp(-t*127));
 }
 let hush=0,weight=0,skate=0;
 const lowCoef=1-Math.exp(-TAU*620/rate),massCoef=1-Math.exp(-TAU*67/rate),skateCoef=1-Math.exp(-TAU*2020/rate);
 // Run one whole seeded cycle as filter warmup. Repeating the identical
 // sequence keeps the filter state continuous across the actual loop seam.
 for(let pass=0;pass<2;pass++){
  const rand=rng(0x172abe11);
  for(let i=0;i<frames;i++){
   const x=rand()*2-1;
   hush+=(x-hush)*lowCoef;weight+=(hush-weight)*massCoef;skate+=(x-skate)*skateCoef;
   if(!pass)continue;
   const t=i/rate,steps=t*TREADS_PER_LOOP/LOOP_SECONDS,n=Math.floor(steps),u=steps-n;
   let hum=0;
   for(let j=0;j<phase.length;j++){
    const p=phase[j];hum+=p.a*p.s;
    const old=p.s;p.s=p.s*p.cd+p.c*p.sd;p.c=p.c*p.cd-old*p.sd;
   }
   m[i]=hum*(.93+.055*mix(.75,t,1.12))+.19*weight;
   const wiggle=.83+.15*Math.cos(TAU*u+1.22)+.089*mix(1.25,t,2.45);
   const ring=.028*mix(257.75,t,1.74)+.013*mix(511.25,t,2.616);
   r[i]=wiggle*(2.24*(hush-weight)+.18*(skate-hush)+ring);
   // Comb contact: a shallow rolling clack and a smaller second burr. Both
   // decay in less than a tenth of a second. Not a beep or a whole footstep.
   const since=u*(LOOP_SECONDS/TREADS_PER_LOOP);
   if(since<.112){
    const detune=1+.028*Math.sin(n*TAU/5)+.011*Math.cos(n*TAU*2/5);
    c[i]=(tap(since,detune,skate-weight)+.42*tap(since-.0135,detune*.83,skate-weight))*(.81+.16*Math.sin(n*TAU/5+1.01));
   }
  }
 }
 return {motor,rollers,comb};
}

export function createPorterSound(context,destination){
 let voices=null,buffers=null,lastSeen=-Infinity;
 const lastValues=new WeakMap();
 const set=(p,v,t,lag)=>{
  if(!p||!Number.isFinite(v))return;
  const prev=lastValues.get(p);
  if(prev!==undefined&&Math.abs(v-prev)<Math.max(.000025,.0017*Math.abs(prev))&&v!==0)return;
  if(v===prev)return;
  p.setTargetAtTime(v,t,lag);lastValues.set(p,v);
 };
 function voice(buffer,offset){
  const input=context.createBufferSource(),g=context.createGain(),f=context.createBiquadFilter();
  const pan=context.createStereoPanner?.();
  input.buffer=buffer;input.loop=true;
  f.type='lowpass';f.Q.value=.46;f.frequency.value=600;
  g.gain.value=0;
  input.connect(f);f.connect(g);
  if(pan){g.connect(pan);pan.connect(destination)}else g.connect(destination);
  input.start(context.currentTime,offset%buffer.duration);
  return {input,f,g,pan};
 }
 function fill(field){
  buffers??=createLoops(context);
  const playback=field.treadHz*LOOP_SECONDS/TREADS_PER_LOOP;
  const lanes=field.lanes.map(({index:i,dir})=>{
   // Each visible tread arrives once per clock period. Seed terminal taps
   // from that same modeled shaft clock, with separate timbre offsets and
   // tiny delays from the two return rollers. After startup audio time keeps
   // the mechanism coherent even under uneven renderer updates.
   const nominal=LOOP_SECONDS/TREADS_PER_LOOP;
   const transit=(dir>0?1:-1)*field.duration*playback;
   const low=field.clock*playback+i*nominal-.010*(i+1)*playback;
   const high=low-transit+(3+i)*nominal-.009*playback;
   const align=x=>((x%LOOP_SECONDS)+LOOP_SECONDS)%LOOP_SECONDS;
   return [voice(buffers.rollers,1.37+i*2.01),voice(buffers.comb,align(low)),voice(buffers.comb,align(high))];
  });
  const motor=voice(buffers.motor,.23);
  return {lanes,motor,all:[motor,...lanes.flat()]};
 }
 function dispose(){
  if(!voices)return;
  for(const {input,f,g,pan} of voices.all){
   try{input.stop()}catch{}
   input.disconnect();f.disconnect();g.disconnect();pan?.disconnect();
  }
  voices=null;
 }
 function update(field,{muted=false,duck=false}={}){
  const t=context.currentTime;
  if(!field){
   if(!voices)return;
   if(t-lastSeen>.48){dispose();return}
   for(const v of voices.all)set(v.g.gain,0,t,.062);
   return;
  }
  if(muted&&!voices)return;
  voices??=fill(field);
  lastSeen=t;
  const amp=muted?0:duck?.58:1;
  function mix(v,p,rate){
   set(v.g.gain,p.gain*amp,t,.103);
   set(v.pan?.pan,p.pan,t,.119);
   set(v.f.frequency,p.cutoff,t,.134);
   set(v.input.playbackRate,rate,t,.188);
  }
  mix(voices.motor,field.motor,1);
  for(const lane of field.lanes){
   const [body,down,up]=voices.lanes[lane.index];
   const rate=field.treadHz*LOOP_SECONDS/TREADS_PER_LOOP;
   // Identical speed in both directions; start with offset comb phases so
   // the parallel units do not land every tread audibly in unison.
   mix(body,lane.body,clamp(.80+.21*rate,.84,1.23));mix(down,lane.lower,rate);mix(up,lane.upper,rate);
  }
 }
 return {update,dispose(){dispose();buffers=null}};
}
