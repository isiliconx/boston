// Original foley synthesis. No sampled wildlife, voices, or private reference
// recordings. The birds approximate phrasing, not a replay of a real call.
// Reference listening/description: Cornell Lab All About Birds, American
// Herring Gull (mew, long call) and House Sparrow (two-part chirrup).
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const rng=(seed=19227)=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
export const lengths={
 leaf:5.37, air:7.06, wave:2.74, fountain:4.75, rain:5.38,
 gull:3.39, sparrow:1.88, horn:4.01, ring:1.04, car:4.69, wetcar:4.82, bus:5.35,
 gate: .78, gullmew:1.08, wood:.29, brick:.265, gravel:.32,
};
export const makeStreetTexture=(kind,variant=0,sampleRate=22050)=>textureProgram(kind,variant,sampleRate,lengths[kind]);

// Function body is self-contained so it can be compiled on the audio
// texture worker even in the compressed file:// build.
function textureProgram(kind,variant,sampleRate,len){
 if(!len)throw Error('Unknown landmark sound: '+kind);
 const TAU=Math.PI*2;
 const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
 const rng=(seed)=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const shape=(t,len,a,b)=>smooth(t/a)*smooth((len-t)/b);
const pow=(x,n)=>Math.pow(clamp(x),n);

 const lapData=[[0,.46,.34],[.34,.57,.87],[.66,.91,.54],[1.15,.36,.33],[1.49,.72,.63],[1.77,.89,.46]];
 const random=rng(38754+variant*7919+kind.codePointAt(0)*5897);
 const samples=new Float32Array(Math.round(len*sampleRate)),dt=1/sampleRate;
 const low=(hz)=>1-Math.exp(-TAU*hz*dt);
 const a1=low(78),a2=low(430),a3=low(1813),a4=low(4250);
 let sub=0,bass=0,mid=0,high=0,phase=0,secondary=0,slow=0;
 const f0=(.93+random()*.145),salt=random()*TAU,shade=.82+random()*.33;
 const notes=[];
 if(kind==='sparrow'){
  const count=2+variant%4;
  let at=.046;
  for(let j=0;j<count;j++){
   const l=.086+random()*.065;
   notes.push([at,l,(2350+random()*920)*f0,.6+random()*.4]);
   at+=l+.127+random()*.18;
  }
 }else if(kind==='gull'||kind==='gullmew'){
  let at=.043;
  const mew=kind==='gullmew',count=mew?1:4+variant%4;
  for(let j=0;j<count;j++){
   const len=mew?.77:(j===0?.69:.245+random()*.15);
   notes.push([at,len,(821-j*46+random()*87)*f0,1-j*.071]);
   at+=len+.086+random()*.082;
  }
 }
 let dropped=0;
 for(let i=0;i<samples.length;i++){
  const t=i*dt,u=t/len,n=2*random()-1;
  sub+=(n-sub)*a1;bass+=(n-bass)*a2;mid+=(n-mid)*a3;high+=(n-high)*a4;
  const hiss=high-mid,pop=bass-sub,rough=mid-bass,rumble=sub;
  let v=0;
  if(kind==='leaf'||kind==='air'||kind==='fountain'||kind==='rain'){
   const breeze=.54+.19*Math.sin(t*1.65+salt)+.16*Math.sin(t*3.28+salt*.53)+.09*Math.sin(t*4.73+salt);
   const common=kind==='leaf'?((rough*.57+hiss*.62)*breeze+rumble*.340*(1+breeze)):
    kind==='air'?(pop*.75+rumble*2.2+rough*.105)*(.61+.3*breeze):
    kind==='fountain'?((hiss*.82+rough*.63+rumble*.112)*(.64+breeze*.41)):
    (hiss*.78+rough*.37)*(.86+.14*breeze);
   if(kind==='rain'||kind==='fountain'){
    if(random()>(kind==='rain'?.9984:.9969))dropped+=.08+random()*.28;
    dropped*=.974;
   }
   v=shape(t,len,.26,.32)*(common+dropped*(n*.39+rough*.51));
  }else if(kind==='wave'){
   let splash=0,foam=0;
   for(const [k,[a,l,g]] of lapData.entries()){
    const p=(t-(a+Math.sin(salt+k)*.085))/l;
    if(p<=0||p>=1)continue;
    splash+=Math.sin(Math.PI*pow(p,.57))*g;
    foam+=shape(p,1,.12+(k%3)*.124,.61)*g;
   }
   if(random()>.9981)dropped+=.25+random()*.51;
   dropped*=.963;
   v=(.46*rough+.84*pop+.69*rumble)*splash*(.71+.29*Math.sin(t*10.9+salt))+
       (hiss*.28+rough*.42+n*dropped*.28)*foam*(.73+.27*Math.sin(t*43+salt));
   v*=shape(t,len,.055,.19);
  }else if(kind==='sparrow'||kind==='gull'||kind==='gullmew'){
   const note=notes.find(([a,l])=>t>=a&&t<a+l);
   if(note){
    const [a,l,p,g]=note,q=t-a,e=q/l;
    if(kind==='sparrow'){
     const f=p*(1+.195*Math.exp(-((e-.28)**2)/.022)-.199*pow(e,.8))+116*Math.sin(q*167+salt)+260*hiss;
     phase+=f*TAU*dt;
     v=(Math.sin(phase)+.24*Math.sin(phase*2-.14)+.215*rough)*g*shape(q,l,.008,.039)
       *(.42+.58*pow(Math.abs(Math.sin(Math.PI*e*1.6)),.53))*.39;
    }else{
     const f=p*(.75+.30*pow(Math.sin(Math.PI*e),.67)-.16*pow(e,1.4))+
         Math.sin(q*42+salt)*p*.030+rough*133;
     phase+=f*TAU*dt;
     const r=Math.sin(phase)*.56+Math.sin(2*phase+.9)*.47+Math.sin(3*phase+1.9)*.29+Math.sin(4*phase-1.22)*.16+
        .089*Math.sin(phase*5.03)+.079*Math.sin(phase*1.466+1.86);
     const pulse=.85+.13*Math.sin(q*137+salt);
     v=(r*pulse+rough*.40+hiss*.165)*g*shape(q,l,.040,.127)*.52;
    }
   }
  }else if(kind==='horn'){
   const f=(55.3+13*(variant%3))*f0*(1-.023*u);
   phase+=TAU*dt*(f+Math.sin(t*1.8)*.98);
   secondary+=TAU*dt*(f*1.305+Math.sin(t*2.37+salt)*.74);
   v=(.57*Math.sin(phase)+.17*Math.sin(phase*2)+.19*Math.sin(3*phase-.4)+.11*Math.sin(2*secondary)+.18*Math.sin(secondary)+rumble*.32)*
     (shape(t,len,.43,.92)*(.69+.17*Math.sin(t*5.47+salt)+.14*Math.cos(t*9.2)))*.65;
  }else if(kind==='ring'){
   for(let j=0;j<2+variant%3;j++){
    const q=t-.048-j*.141-(j%2)*.04;
    if(q<0)continue;
    const f=(1073+j*157)*f0;
    v+=shape(q,1,.0018,.17)*Math.exp(-q*(11.2+j))*(.32*Math.sin(TAU*f*q)+.20*Math.sin(TAU*f*1.548*q)+.14*Math.sin(TAU*f*2.316*q)+.58*rough)*(.84-j*.20);
   }
  }else if(kind==='car'||kind==='bus'||kind==='wetcar'){
   const bus=kind==='bus',wet=kind==='wetcar',f=(bus?43:66)+(bus?13:12)*(variant%3);
   const throttle=.75+.29*u+.085*Math.sin(t*1.9+salt)+.032*Math.sin(t*10.43+salt);
   phase+=(f*throttle*f0+rumble*9)*TAU*dt;
   const tire=rough*(wet?1.2:.74)+hiss*(wet?.76:.23)+pop*.64;
   const motor=Math.sin(phase)*.31+Math.sin(phase*2)*.24+Math.sin(phase*4-.5)*.113+Math.sin(phase*6.01+.18)*.092;
   v=shape(t,len,.52,.79)*((motor*(bus?.59:.247)+rumble*(bus?2.41:1.39))*throttle+
      tire*(.62+.14*Math.sin(t*8.53+salt)));
  }else if(kind==='gate'){
   const a=shape(t,len,.084,.31),f=(138+42*Math.sin(Math.PI*u)+12*variant)*f0;
   phase+=f*TAU*dt;
   const q=t-.492;
   v=a*((Math.sin(phase)*.16+Math.sin(2.039*phase)*.09+rough*.36)*(.52+.22*Math.sin(t*101.36)))+
    (q>0?(.76*pop+.49*hiss)*Math.exp(-37*q):0);
  }else {
   const wooden=kind==='wood',g=kind==='gravel',d=t-.048;
   slow+=(n-slow)*low(1100);
   const step=shape(t,len,.002,.11);
   const f=(wooden?174:103)*shade;
   const heel=(Math.sin(TAU*t*f)+.42*Math.sin(TAU*t*f*1.643)+pop*(g?.88:1.36))*Math.exp(-t*(wooden?26:39));
   const toe=d>0?(.32*Math.sin(TAU*d*f*.75)+rough*.82)*Math.exp(-d*46):0;
   if(random()>(g?.982:.998))dropped+=.19+random()*.4;
   dropped*=.889;
   v=step*(heel*.62+toe+(g?hiss*dropped*3.1:0)+slow*(.11+.08*shade)*Math.exp(-t*11.2));
  }
  samples[i]=Math.max(-.98,Math.min(.98,v*shape(t,len,.001,.043)));
 }
 return samples;
}


export const streetTextureWorkerSource=()=>`
 const synth=(${textureProgram.toString()});
 self.onmessage=({data:{key,kind,variant,hz,len}})=>{
  try{
   const wave=synth(kind,variant,hz,len);
   self.postMessage({key,hz,wave},[wave.buffer]);
  }catch(err){self.postMessage({key,error:String(err)})}
 };
`;
