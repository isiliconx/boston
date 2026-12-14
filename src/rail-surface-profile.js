/**
 * Visual profiles in metres relative to the unchanged running rail tread.
 * Not a track maintenance spec; no part is used in train physics.
 */
import {runningRailGaugeCenter as gauge} from './rail-detail.js';

export const RAIL_TOP_REPEAT=1.60;
export const RAIL_LOCAL_U=2.65;
export const STREET_TRACK_WIDTH=2.52;
export const FLANGE_DEPTH=-.104;
export const FLANGE_OPENING=.050;
export const STREET_TREAD_Y=-.018;
const flank=.036;
const levelBlend=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k);};
export const embeddedMaterialMix=(spacing,x,d)=>levelBlend(1.24,1.98,Math.max(x,-spacing-x)+.034*Math.sin(d*.665)+.033*Math.sin(d*.117));
const hash=x=>{const h=Math.sin(x*15.1167+36.11)*8171.482;return h-Math.floor(h);};

// Shared concrete pad around both streetcar tracks. Gauge-side flangeways
// are physically recessed; the field side is filled up to the rail shoulder.
export function embeddedStreetSection(trackSeparation,d,single=false){
 if(single)trackSeparation=0;
 const phase=.0058*Math.sin(d*.17)+.0034*Math.sin(d*1.72);
 const shoulder=.021*Math.cos(d*.156)+.011*Math.sin(d*.617);
 const ripple=.0017*Math.sin(d*1.37)+.0013*Math.cos(d*.517);
 const railY=STREET_TREAD_Y+ripple;
 const a=-trackSeparation-STREET_TRACK_WIDTH,z=STREET_TRACK_WIDTH;
 const out=[[a,-.09], [a+.40,-.074],[a+.63,-.066],[a+.89,-.055],[-trackSeparation-1.46,-.048]];
 for(const center of single?[0]:[-trackSeparation,0]){
  for(const side of [-1,1]){
   const x=center+side*gauge;
   const limit=flank+FLANGE_OPENING+phase;
   const section=[
    [x-side*(limit+.024),railY-.004],
    [x-side*limit,railY-.008],
    [x-side*(limit-.008),FLANGE_DEPTH+.008],
    [x-side*(flank-.004),FLANGE_DEPTH],
    [x+side*(flank-.006),FLANGE_DEPTH],
    [x+side*(flank-.003),railY-.002],
    [x+side*(flank+.016),railY+.001],
    [x+side*(flank+.073),railY-.005],
   ];
   out.push(...(side===1?section:section.reverse()));
   if(side===-1)out.push([center,railY-.030+shoulder*.16]);
  }
  if(center!==0)out.push([center*.5,railY-.031+shoulder*.12]);
 }
 out.push([1.46,-.048],[z-.89,-.055],[z-.63,-.066],[z-.40,-.074],[z,-.09]);return out;
}

// Segment patterns are anchored to full-section chainage, not every draw
// chunk. The bridge and rebuilt subway use long continuously welded strings;
// bolted joints are reserved for older yard/Mattapan and isolated exceptions.
export function individualRailJoints(start,end,sectionStart,{welded=true,track=0,side=1}={},visit){
 const interval=welded?105.6:37.9;
 const phase=sectionStart+17.3+track*5.79+(side<0?3.26:0);
 for(let k=Math.floor((start-phase)/interval)-1;k<=Math.ceil((end-phase)/interval)+1;k++){
  const d=phase+k*interval+(hash(k*4.173+track*13.4+side*2.56)-.5)*(welded?13.2:4.3);
  if(d>=start&&d<end)visit({d,bolted:!welded});
 }
}
