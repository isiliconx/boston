import data from '../data/state-plaza-grade.json' with {type:'json'};
import {at,STATE_HOUSE_SOUTH_DOOR as SOUTH} from './landmark-state-house.js';

const fit=[...data.samples.island,...data.samples.northSide,...data.samples.roads];
const base=(x,z)=>data.zeroNAVD88-Math.max(-43,Math.min(28,x))*.037+Math.max(-22,Math.min(28,z))*.009;
const smooth=(t)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const square=v=>v*v;
const sample=(rows,x,z)=>{
 let sum=0,n=0;
 for(const [u,v,y,span] of rows){
  const d2=square(u-x)+square(v-z);
  // Discontinuous near-facade or mixed curb/outside returns aren't used as
  // height constraints across the whole sidewalk.
  const w=1/square(d2+.22)/(1+3*span);
  sum+=w*(y-base(u,v));n+=w;
 }
 return n?sum/n:0;
};
const defaultRegion='fit';
const raw=(x,z,region)=>{
 const rows=data.samples[region]??fit;
 return base(x,z)+sample(rows,x,z)-data.zeroNAVD88;
};
const boundaries=[
 {id:'door-state-state',point:at(0,0),level:0,width:1.53,facing:'north'},
 {id:'door-state-devonshire',point:at(SOUTH.u,SOUTH.v),level:data.thresholdAprons.south[2]-data.zeroNAVD88,width:SOUTH.width,facing:'south'}
];
export const OLD_HOUSE_STREET_THRESHOLDS=Object.freeze(boundaries.map(p=>Object.freeze({...p,point:Object.freeze(p.point)})));
export function statePlazaGrade(x,z,region=defaultRegion){
 let h=raw(x,z,region),w=0,d=0;
 for(const p of OLD_HOUSE_STREET_THRESHOLDS){
  const radius=Math.hypot(x-p.point[0],z-p.point[1]);
  const gain=1-smooth((radius-.40)/2.6);
  if(!gain)continue;
  d+=(p.level-raw(p.point[0],p.point[1],region))*gain;w+=gain;
 }
 return h+d/Math.max(1,w);
}
export const stateGradeEvidence=()=>({
 source:data.sources,datum:data.zeroNAVD88,thresholds:OLD_HOUSE_STREET_THRESHOLDS,
 exactSillSurvey:false,impliesRailElevation:false,separateEntranceSpots:data.samples.separateEntrances
});
