import packet from '../data/park-green-geometry.json' with {type:'json'};
import {parkPath,parkNode} from './park-exit6-layout.js';

const f=Object.freeze,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u;
const [S,C]=packet.sineCosine;
export const parkGreenMetres=(longitude,latitude)=>{
 const e=(longitude-packet.origin[0])*82200,s=(packet.origin[1]-latitude)*111100;
 return [C*e+S*s,C*s-S*e];
};
export const parkGreenGeo=(x,s)=>[packet.origin[0]+(C*x-S*s)/82200,packet.origin[1]-(S*x+C*s)/111100];
const sit=k=>{const a=parkNode(k);if(!a)throw Error(k);return f(parkGreenMetres(a.lon,a.lat));};
export const parkGreenLength=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const parkGreenUnit=(a,b)=>{const h=parkGreenLength(a,b);return [(b[0]-a[0])/h,(b[1]-a[1])/h];};
const step=(a,d,u)=>[a[0]+d[0]*u,a[1]+d[1]*u];
const unitSide=v=>[v[1],-v[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
export const parkGreenOrtho=(a,b,p)=>{
 const v=parkGreenUnit(a,b),x=p[0]-a[0],s=p[1]-a[1];
 return [x*v[1]-s*v[0],x*v[0]+s*v[1]];
};
function section(id,s){
 const p=packet.lines[id]?.vertices;if(!p)throw RangeError('Unknown Park Street track '+id);
 const n=p.length;let i=0;while(i<n-2&&s>p[i+1][1])i++;
 const [x,a]=p[i],[X,b]=p[i+1];
 return mix(x,X,(s-a)/(b-a));
}
export const PARK_GREEN_RAIL=f({source:packet.source,credit:packet.credit,sha256:packet.sourceSha256,
 rails:f(Object.fromEntries(Object.entries(packet.lines).map(([i,r])=>[i,f({id:r.id,modified:r.modified,first:r.vertices[0][1],last:r.vertices.at(-1)[1]})]))),
 aprilRehabMapped:false,octoberNewGeometryMapped:false, officialSurvey:false,
 first:-47,last:34,gauge:1.435,head:-.219,ballast:-.414,edge:1.49,
 // Three rails cross the passage overhead. Track 3 is the inner loop track
 // between Track 2 and 4, not an alternative through service.
 branches:f({1:f(['C','E']),2:f(['B','D']),3:f([]),4:f(['B','C','D','E'])}),
 x:section});
const sky=-3.115,E=sit('node-pktrm-ebupassstairs-platform'),e=sit('node-pktrm-ebupassstairs-under'),
 W=sit('node-pktrm-wbupassstairs-platform'),w=sit('node-pktrm-wbupassstairs-under');
const main=f([504,505,508,509,510,511].map(n=>parkPath('pktrm-'+n)));
function assembly(kind,top,toe,count){
 const unit=parkGreenUnit(top,toe),right=unitSide(unit),length=parkGreenLength(top,toe),W=kind==='east'?2.13:2.24;
 const landing=f(step(toe,unit,1.38)),start=.59,finish=length-.56,run=(finish-start)/count;
 const at=(x,s)=>[top[0]+x*right[0]+s*unit[0],top[1]+x*right[1]+s*unit[1]];
 const transform=p=>parkGreenOrtho(top,toe,p);
 const slope=s=>sky*clamp((s-start)/(finish-start),0,1);
 // Render exact counted treads. For eye motion, a monotonic interpolation
 // centered on each tread eliminates a 16 cm jump at every stair edge.
 const tread=s=>sky*clamp(Math.ceil((s-start)/run),0,count)/count;
 const y=s=>{
  const q=clamp((s-start)/run,0,count),base=Math.floor(q),u=q-base,
   x=clamp((u-.08)/.84,0,1);
  return sky*(base+x*x*(3-2*x))/count;
 };
 return f({kind,top,toe,unit,right,length,landing,start,finish,run,count,width:W,at,transform,slope,tread,y,
  ascend:parkPath(kind==='east'?'pktrm-502':'pktrm-506'),
  descend:parkPath(kind==='east'?'pktrm-503':'pktrm-507')});
}
const east=assembly('east',E,e,18),west=assembly('west',W,w,19);
const start=west.landing,end=east.landing,across=parkGreenUnit(start,end),span=parkGreenLength(start,end);
const overlap=.014;
const hall={
 start,end,length:span,width:2.46,y:sky,unit:f(across),right:f(unitSide(across)),
 at:(x,s)=>step(step(start,across,s),unitSide(across),x),
 transform:p=>parkGreenOrtho(start,end,p),
 walkwayMeters:parkPath('pktrm-494').metres,
 chord:parkGreenLength(w,e),
 geometricRoute:span+2*1.38,slabNotSurveyed:true,
 overlaps:overlap};
function sectionIntersections(){
 const count=340,found=[];
 for(let i=1;i<=4;i++){
  const reading=t=>{const p=hall.at(0,t);return p[0]-section(i,p[1]);};
  let mark=0,last=reading(0);
  for(let j=1;j<=count;j++){
   const rel=span*j/count,next=reading(rel);
   if(Math.sign(last)!==Math.sign(next)){
    const root=mix(mark,rel,Math.abs(last)/(Math.abs(last)+Math.abs(next)));
    found.push(f({id:i,s:root,position:f(hall.at(0,root))}));
   }
   last=next;mark=rel;
  }
 }
 return f(found.sort((a,b)=>a.s-b.s));
}
export const parkGreenIntersections=sectionIntersections;
export const parkGreenDeck=(key,s)=>{
 const {edge}=PARK_GREEN_RAIL,t=i=>section(i,s),t4=t(4),p=t4+edge;
 if(key==='west')return [t(1)+edge,t(2)-edge];
 if(key==='middle')return [t(3)+edge,p-2*edge];
 // The OSM polygon hugs Track 4, while the photographed distal wall/facilities
 // sit beyond its rough surface boundary. A bounded landing envelope is a
 // reconstruction, never a shift of the documented track or stair pins.
 if(key==='east'){
  const wall=Math.max(p+5.1,15.18-Math.max(0,Math.abs(s+1.25)-11)*.206);
  return [p,wall];
 }
 throw RangeError('Unknown Park Street deck '+key);
};
export const parkGreenCorner=(leg)=>{
 // A real lower landing follows each stair and then turns beneath the rails.
 // Door opening is the midpoint facing into the underpass, not the slope.
 const v=leg===west?across:across.map(q=>-q);
 const right=unitSide(v),P=leg.landing,max=hall.width*.5;
 const point=(x,s)=>step(step(P,v,s),right,x);
 const inside=(p,r=0)=>{const [x,s]=parkGreenOrtho(P,point(0,1),p);return Math.abs(x)<=max-r+.028&&s>=-1.68+r&&s<=.014+r;};
 return {v,right,point,inside,max};
};
const e0=f(east.at(-.24,-3.72)),w0=f(west.at(.08,-3.77));
export const PARK_GREEN_WALK=f({eastStart:e0,westStart:w0,
 eastSill:f(east.at(0,-.25)),eastUpper:f(east.at(0,.82)),eastStairsMid:f(east.at(0,east.length*.55)),
 eastToe:f(east.at(0,east.length)),eastTurn:end,lowerMid:f(hall.at(0,span*.51)),
 westTurn:start,westToe:f(west.at(0,west.length)),westStairsMid:f(west.at(0,west.length*.55)),westUpper:f(west.at(0,.82)),
 westSill:f(west.at(0,-.22)),westAisle:f(west.at(.26,-3.37)),
 // Walk to each real western track's safe boarding side (not in a car).
 track1View:f([section(1,-10)+2.22,-10]),track2View:f([section(2,-10)-2.22,-10]),
 track4View:f([section(4,-14)+2.20,-14])
});
export const PARK_GREEN=f({east,west,hall:f(hall),rail:PARK_GREEN_RAIL,otherLinks:main,trackJoined:false,
 ground:0,station:'place-pktrm',levelIds:f(['level_-1_green_platform','level_-2_passageway']),
 gtfsForward:f([105,503,494,506,375,395,413,429].map(n=>parkPath('pktrm-'+n))),
 gtfsReverse:f([507,491,502,121].map(n=>parkPath('pktrm-'+n))),
 modeledCorridorNoFare:true, dimensionsAreReconstruction:true, rain:false,footingRadius:.20});
