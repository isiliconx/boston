import {FLEET} from './trainSpec.js';

// Anechoic transfer approximations, not measured impulse responses. Values describe
// the mounted PA speaker, separate from the saloon/doorway/station acoustics.
const profiles={
  wide:{highpass:205,lowpass:4200,center:1940,ring:1.5,reflection:.15},
  retro:{highpass:272,lowpass:3280,center:1480,ring:2.3,reflection:.20},
  narrow:{highpass:287,lowpass:2950,center:1620,ring:2.8,reflection:.23},
  street:{highpass:310,lowpass:2950,center:1658,ring:2.3,reflection:.09},
  platform:{highpass:240,lowpass:4100,center:1635,ring:1.95,reflection:.34}
};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:a));
export function speakerCharacter({route,view,paPan,paDistance}={},p){
 const installed=view==='platform'?'platform':route==='Mattapan'?'street':
  p?.door==='vintageRed'?'narrow':p?.door==='legacy'||p?.door==='pneumatic'?'retro':'wide';
 const a=profiles[installed], cab=view==='cab', passenger=view==='passenger';
 const distance=Number.isFinite(paDistance)?clamp(paDistance,0,16):2;
 return {...a,installed,
  lowpass:a.lowpass*(cab?.82:1)*(1-.10*clamp((distance-2)/8,0,1)),
  gain:clamp(1.09- .041*(distance-1),.76,1.09),
  pan:(passenger||cab)&&Number.isFinite(paPan)?clamp(paPan*.67,-.64,.64):.085
 };
}

// Pauses in a single already-authored sentence belong to the recording.
// Separate scripts only need a short beat between them, not uniform word gaps.
export const phraseGap=(key,index,length)=>{
 if(index===length-1)return .038;
 if(/^approach:|^next:/.test(key))return .078;
 if(/^arrive:/.test(key))return .19;
 if(key==='left'||key==='right'||key==='both'||key.startsWith('parkElevator'))return .163;
 return .118;
};

// Preserve the cue's semantic identity. Integrated speech wins only when
// the bank can speak *the entire* stop/door/transfer sequence. Otherwise
// use the existing word/phrase coverage without substituting content.
export function authoredPA(keys,cues){
 const whole='full:'+keys.join('|');
 if(keys.length>1&&cues[whole])return [whole];
 const fragments=keys.slice();
 if(fragments.length>1&&/^(next|approach):/.test(fragments[0])&&/^(left|right|both)$/.test(fragments[1])){
  const combined=fragments[0]+':'+fragments[1];
  if(cues[combined])fragments.splice(0,2,combined);
 }
 return fragments;
}

// Pair distance is the axle spacing of one truck, not total truck separation.
// Track joints never use the streetcar gauge/spacing for a subway car.
export function jointBeat(s,variance=.5){
 const door=s.p.door,street=s.street;
 const wheel=(door==='pcc'?FLEET.pcc:door==='blue'?FLEET.blue:door==='pneumatic'||door==='lrv'?FLEET.type9:FLEET.red).bogieAxle;
 const bridge=s.bridge, covered=s.t>.55;
 const displacement=wheel*(.97+.06*variance);
 return {
   distance:displacement,
   delay:clamp(displacement/Math.max(1,s.v),.052,.39),
   shade:bridge?1.22:street?.93:covered?1.04:.92,
   ring:bridge?162:street?191:covered?114:139,
   nextScale:.86+.28*variance
 };
}
