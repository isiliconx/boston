import {kenmoreConnectedAtX,KENMORE_SHARED_X} from './kenmore-track.js';
// Reconstructed model elevations, not a surveyed modern rail profile. The
// 1932 transverse section puts the former top of rail about eight metres
// below the roadway; December 2026 GTFS records two 30-riser paid flights.
export const KENMORE_RAIL=-7.33;
export const KENMORE_DECK=KENMORE_RAIL+.34;
export const KENMORE_PAID_DECK=KENMORE_DECK+30*.174;
export const KENMORE_CORE_X=KENMORE_SHARED_X;
// Most of the GTFS inbound pin lies near the east edge, not at the centre
// of a 45 m coupled consist. This is the reconstructed usable stop mark.
export const KENMORE_INBOUND_BERTH_X=-2907.40;
export function kenmoreBerthX(stop){return stop?.parentId==='place-kencl'&&['70150','71150'].includes(stop.id)?KENMORE_INBOUND_BERTH_X:null;}
// Four OSM ways agree only over this box. The historical deck is shorter
// than the sampled box; keep approach elevation constant through the box.
const ease=t=>t<=0?0:t>=1?1:t*t*t*(t*(t*6-15)+10);
export function fitKenmoreWeight(id,x){
 const west=String(id).startsWith('711')?[-3144,-3094]:[-3231,-3110];
 return ease((x-west[0])/(west[1]-west[0]))*(1-ease((x+2650)/67));
}
export const mappedKenmoreCenter=kenmoreConnectedAtX;

// Integrated easing provides a long constant gradient and no instantaneous
// pitch change. Both ramps use original locked surface controls at the
// street boundary; grade in the protected street samples is not modified.
const integrated=t=>t*t*t*(1-.5*t);
export function makeKenmoreIncline({portalX,portalY,portalGrade=0,easeIn=20,easeOut=16}){
 const [west]=KENMORE_CORE_X,end=west,span=end-portalX;
 if(!(span>easeIn+easeOut)||!Number.isFinite(portalY+portalGrade))throw Error('Invalid Kenmore incline control');
 const grade=(KENMORE_RAIL-portalY-portalGrade*easeIn/2)/(span-(easeIn+easeOut)/2);
 return Object.freeze({grade,portalX,end,y(x){
  const u=x-portalX;
  if(u<=0)return portalY+u*portalGrade;
  if(u>=span)return KENMORE_RAIL;
  if(u<easeIn)return portalY+u*portalGrade+(grade-portalGrade)*easeIn*integrated(u/easeIn);
  const linear=portalY+(portalGrade-grade)*easeIn/2+u*grade;
  const v=u-(span-easeOut);
  return v<=0?linear:linear-grade*easeOut*integrated(v/easeOut);
 }});
}

// Outside the station, both branch joins on its east side use one common
// model profile. Existing tunnel levels resume before the Mass Ave curve.
export function kenmoreVertical(x,prior,westIncline){
 const [a,b]=KENMORE_CORE_X;
 if(x<a){
  if(westIncline)return x<westIncline.portalX?prior:westIncline.y(x);
  return KENMORE_RAIL+(prior-KENMORE_RAIL)*ease((a-x)/140);
 }
 if(x<=b)return KENMORE_RAIL;
 const common=KENMORE_RAIL+(-10.78-KENMORE_RAIL)*ease((x-b)/223);
 const blend=ease((x+2650)/77);
 return common+(prior-common)*blend;
}
