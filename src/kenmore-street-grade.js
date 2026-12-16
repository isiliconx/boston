import {KENMORE_WEST_REFUGE,KENMORE_WEST_NORTH_CROSS,KENMORE_WEST_SOUTH_CROSS,westRefugeY,westNorthY,westSouthY,westRoadY} from './kenmore-west-plan.js';
import survey from '../data/kenmore-surface-grade.json' with {type:'json'};
import {BEACON_MOUTH,BEACON_REFUGE,BEACON_RED_PAVERS,BEACON_CONCRETE,beaconCurbZ} from './kenmore-beacon-plan.js';
import {KENMORE_STREET,KENMORE_CENTRE,KENMORE_GRASS,KENMORE_SOUTH_RED,KENMORE_SOUTH_GREY} from './kenmore-street-plan.js';
import {insideStreetPolygon} from './street-navigation.js';

export const KENMORE_EXTERIOR_LEVELS=Object.freeze({beacon:1.055,commonwealth:1.34,'south-lift':1.30,'bus-lift':1.73,'bus-stair':1.82,'bus-escalator':1.77});
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,k)=>a+(b-a)*k;
const ease=(v)=>{const t=clamp(v);return t*t*(3-2*t);};
const crossWest=(x,z)=>{
 const [[a,az],[b,bz]]=KENMORE_WEST_NORTH_CROSS;
 const offset=Math.abs(x-mix(a,b,clamp((z-az)/(bz-az))));
 return 1-ease((offset-1.74)/.76);
};
const crossWestSouth=(x,z)=>{
 const [[a,az],[b,bz]]=KENMORE_WEST_SOUTH_CROSS;
 const offset=Math.abs(x-mix(a,b,clamp((z-az)/(bz-az))));
 return 1-ease((offset-1.80)/.78);
};
function along(xs,x,fn){
 const clip=(a,b)=>mix(fn(a[1]),fn(b[1]),clamp((x-a[0])/(b[0]-a[0])));
 if(x<=xs[0][0])return fn(xs[0][1]);if(x>=xs.at(-1)[0])return fn(xs.at(-1)[1]);
 for(let j=1;j<xs.length;j++)if(x<=xs[j][0])return clip(xs[j-1],xs[j]);
}
const line=(rows,x,z)=>along(rows,x,ys=>ys.length===1?ys[0][1]:along(ys,z,y=>y));
export const kenmoreRoadHeight=(x,z)=>mix(westRoadY(x,z),line(survey.sections,x,z),ease((x+75)/11));
const beaconY=(x,z)=>{
 const y=mix(westNorthY(x,z),line(survey.northSidewalk,x,z),ease((x+75)/11));
 const region=beaconCurbZ(x)-z;
 // At curb the exposed asphalt lip should never overshoot the sidewalk.
 // Grade the short curb ramp down, not an invisible physical step.
 const atCross=(x-33.45)**2<5.0?1:crossWest(x,z);
 return mix(kenmoreRoadHeight(x,z)+.083*(1-atCross),y,ease(region/.66));
};
const southY=(x,z)=>{
 const h=mix(westSouthY(x,z),line(survey.southSidewalk,x,z),ease((x+75)/11));
 const curb=x<-110?15.0:14.8;
 return mix(h,mix(kenmoreRoadHeight(x,z),h,ease((z-curb)/1.18)),crossWestSouth(x,z));
};
const medY=(x,z)=>{
 const waiting=line(survey.median.waiting,x,z),road=kenmoreRoadHeight(x,z);
 // The raw north edge includes a steep planted bank; cap it independently.
 // Do not raise the whole busway slab to the planted bank's high point.
 return x>16?mix(waiting,road+.108,ease((x-16)/8)):waiting;
};
const separationY=(x,z)=>line(survey.median.separatorPavers,x,z);
const grassY=(x,z)=>medY(x,z)+clamp(line(survey.median.grass,x,z)-medY(x,z),.04,.37);
export function kenmoreSurfaceRegion(x,z){
 const p=[x,z];
 if(insideStreetPolygon(p,KENMORE_WEST_REFUGE))return 'west-refuge';
 if(insideStreetPolygon(p,BEACON_RED_PAVERS)||insideStreetPolygon(p,BEACON_CONCRETE))return 'beacon';
 if(insideStreetPolygon(p,BEACON_REFUGE))return 'refuge';
 if(insideStreetPolygon(p,KENMORE_SOUTH_RED)||insideStreetPolygon(p,KENMORE_SOUTH_GREY))return 'south';
 if(insideStreetPolygon(p,KENMORE_GRASS))return 'grass';
 if(insideStreetPolygon(p,KENMORE_CENTRE))return 'median';
 if(insideStreetPolygon(p,KENMORE_STREET.separator))return 'separator';
 return 'road';
}
export function kenmoreSurfaceHeight(x,z,region=kenmoreSurfaceRegion(x,z)){
 switch(region){
  case 'west-refuge':{
   const yc=westRefugeY(x,z),d=kenmoreRoadHeight(x,z);
   if(z<5)return mix(yc,mix(d,yc,ease((z-2.80)/1.47)),crossWest(x,z));
   if(z>7.5)return mix(yc,mix(d,yc,ease((9.18-z)/1.58)),crossWestSouth(x,z));
   return yc;
  }
  case 'beacon':return beaconY(x,z);
  case 'south':return southY(x,z);
  case 'grass':return grassY(x,z);
  case 'median':return medY(x,z);
  case 'separator':return separationY(x,z);
  case 'refuge':return kenmoreRoadHeight(x,z)+.085;
  default:return kenmoreRoadHeight(x,z);
 }
}
export function kenmoreStreetGrade(exterior){
 // Trim each collar to an eligible street door height while remaining on
 // the same grade surface. Never apply this smoothing to rails or the hall.
 const doors=Object.entries(exterior).map(([id,q])=>({x:q.point[0],z:q.point[1],y:q.y,id}));
 return (x,z,region=kenmoreSurfaceRegion(x,z))=>{
  const base=kenmoreSurfaceHeight(x,z,region);
  if(region==='road'||region==='grass')return base;
  let adjust=0,mass=0;
  for(const e of doors){
   if((region==='beacon'&&e.id!=='beacon')||(region==='south'&&e.id!=='south-lift'&&e.id!=='commonwealth')||
    (region!=='beacon'&&region!=='south'&&(e.id==='beacon'||e.id==='south-lift'||e.id==='commonwealth')))continue;
   const d=Math.hypot(x-e.x,z-e.z),w=1-ease((d-.73)/2.5);if(!w)continue;
   adjust+=(e.y-kenmoreSurfaceHeight(e.x,e.z,region))*w;mass+=w;
  }
  return base+adjust/Math.max(1,mass);
 };
}
// Agent data above preserves GTFS entry identity and separates the actual lip.
export const beaconAerialMouth=BEACON_MOUTH;
