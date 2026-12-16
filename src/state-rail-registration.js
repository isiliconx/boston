import * as T from 'three';
import data from '../data/state-rail-evidence.json' with {type:'json'};
const project=([lon,lat])=>[(lon+71.06)*82200,(42.356-lat)*111100];
const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const blend=t=>(t=Math.max(0,Math.min(1,t)),t*t*t*(10+t*(-15+6*t)));
const tier={calibration:'Illustrative heights, not a survey; cross-line stacking is historical evidence only',
 street:5.43,blue:5.43-5.394,forest:5.43-8.294,oak:5.43-11.314,doorFloor:1.145};
export const STATE_RENDERED_RAIL_HEIGHTS=Object.freeze(tier);
function connected(ways){
 const lines=ways.map(k=>data.rails[k].coords.map(project));
 let points=lines.shift();
 for(let q of lines){
  const ns=[[d(points.at(-1),q[0]),false,false],[d(points.at(-1),q.at(-1)),false,true],[d(points[0],q[0]),true,true],[d(points[0],q.at(-1)),true,false]].sort((a,b)=>a[0]-b[0]);
  const [gap,begin,flip]=ns[0];
  if(gap>.04)throw Error('Noncontiguous State ways '+ways+' gap '+gap);
  if(flip)q=q.toReversed();
  points=begin?[...q.slice(0,-1),...points]:[...points,...q.slice(1)];
 }
 return points;
}
const ways={
 '70022':[832743618,832743615],
 '70023':[236579271,832743617],
 '70041':[236582588,236582597],
 '70042':[236589739]
};
const cache=new Map();
export function stateRailRegistration(id){
 if(cache.has(id))return cache.get(id);
 const row=data.mapping[id],list=ways[id];
 if(!row||!list)return null;
 const curve=connected(list),poly=data.rails[row.platform].coords.map(project),marker=project(data.stopMarkers[row.stop].coords);
 const axis=id.startsWith('7002')?1:0,deck=id==='70023'?tier.oak:id==='70022'?tier.forest:tier.blue;
 const coords=curve.toSorted((a,b)=>a[axis]-b[axis]);
 if(coords.some((p,i)=>i&&p[axis]-coords[i-1][axis]<=0))throw Error('Nonmonotone local State line '+id);
 const slope=coords.slice(1).map((p,i)=>(p[1-axis]-coords[i][1-axis])/(p[axis]-coords[i][axis]));
 const tangent=coords.map((p,i)=>{
  if(i===0)return slope[0];if(i===coords.length-1)return slope.at(-1);
  const a=slope[i-1],b=slope[i];if(a*b<=0)return 0;
  const d=p[axis]-coords[i-1][axis],e=coords[i+1][axis]-p[axis];
  return (3*(d+e))/((2*e+d)/a+(e+2*d)/b);
 });
 const lateral=(along)=>{
  const first=coords[0],last=coords.at(-1);
  if(along<=first[axis])return first[1-axis]+(along-first[axis])*tangent[0];
  if(along>=last[axis])return last[1-axis]+(along-last[axis])*tangent.at(-1);
  const i=coords.findIndex((b,j)=>j>0&&along<=b[axis]);
  const [a,b]=[coords[i-1],coords[i]],l=b[axis]-a[axis],t=(along-a[axis])/l,u=t*t,v=u*t;
  return a[1-axis]*(2*v-3*u+1)+tangent[i-1]*l*(v-2*u+t)+b[1-axis]*(-2*v+3*u)+tangent[i]*l*(v-u);
 };
 const min=Math.min(...poly.map(p=>p[axis])),max=Math.max(...poly.map(p=>p[axis]));
 // OpenStreetMap marks are near diametrically opposite ends. Middle of
 // the fully mapped platform is the playable centre-of-consist target.
 const center=(min+max)*.5,bx=axis===0?center:lateral(center),bz=axis===0?lateral(center):center;
 const r={id,axis,marker,platform:poly,platformExtent:[min,max],railDeck:deck-tier.doorFloor,platformY:deck,ways:list,lateral,berth:[bx,bz]};
 cache.set(id,r);return r;
}
export function stateRailSide(id,axisSign=1){
 const p=stateRailRegistration(id);
 if(!p)return 0;
 // The polygon centroid lies across the track from an official coach,
 // independent of whether the trip is increasing or decreasing stationing.
 let x=0,z=0,n=0;
 for(const a of p.platform){x+=a[0];z+=a[1];n++;}
 const along=p.axis===0?x/n:z/n;
 const sign=Math.sign((p.axis===0?z/n:x/n)-p.lateral(along));
 return p.axis===0?-axisSign*sign:axisSign*sign;
}
function atApproach(d,a){
 // Quintic endpoint matching in metres. The known platform grades must
 // not kink at the point where mapped core returns to older through bore.
 const run=d<a.min?a.south:a.north;
 return 1-blend(Math.max(a.min-d,d-a.max,0)/run);
}
export function stateFitPoint(point,layout,{preserve=false}={}){
 const p=stateRailRegistration(layout);
 if(!p||preserve)return point.clone();
 const axis=p.axis===0?'x':'z',across=p.axis===0?'z':'x',along=point[axis],q=point.clone();
 const [min,max]=p.platformExtent;
 const lw=atApproach(along,{min:min-3,max:max+3,south:105,north:105});
 const vw=atApproach(along,{min:min-10,max:max+10,south:246,north:246});
 q[across]+=(p.lateral(along)-q[across])*lw;
 q.y+=(p.railDeck-q.y)*vw;
 return q;
}
export function makeStateFittedRail(frame,id,{gradeCap=.043}={}){
 const fit=stateRailRegistration(id);
 if(!fit)throw Error('Unrecognized State directional platform');
 const sourceStop=frame.path.stops.find(s=>s.id===id),N=Math.ceil(frame.lengthMeters+2);
 const [a0,a1]=fit.platformExtent,vertical=[];
 const lo=Math.max(0,Math.floor(sourceStop.d-605)),hi=Math.min(N-1,Math.ceil(sourceStop.d+605));
 for(let i=lo;i<=hi;i++){
  const p=frame.point(i),w=fit.axis===0?p.x:p.z,target=stateFitPoint(p,id).y;
  vertical.push({i,orig:p.y,target,pin:w>=a0-10&&w<=a1+10,
   protected:!frame.path.sections.some(s=>s.type==='tunnel'&&i>=s.start&&i<=s.end)
    ||frame.path.stops.some(s=>s.id!==id&&Math.abs(i-s.d)<51)||i===lo||i===hi});
 }
 // Enforce all inherited neighbors and the protected surface before any
 // vertical model can be used. If a short approach will not fit the new
 // heights, the caller gets a failing contract, not a hidden steep bend.
 const max=Math.min(.041,gradeCap),fixed=[];
 for(const v of vertical){if(v.pin||v.protected)fixed.push(v);}
 const impossible=[];
 for(let i=1;i<fixed.length;i++){
  const a=fixed[i-1],b=fixed[i],A=a.pin&&!a.protected?a.target:a.orig,B=b.pin&&!b.protected?b.target:b.orig;
  if(Math.abs(B-A)>max*(b.i-a.i)+.002&&Math.abs(B-A)>Math.abs(b.orig-a.orig)+.002)impossible.push({from:a.i,to:b.i,difference:B-A});
 }
 for(const v of vertical){
  v.y=v.protected?v.orig:v.target;
  if(v.protected||v.pin)continue;
  let l=-Infinity,h=Infinity;
  for(const e of fixed){
   const pin=e.pin&&!e.protected?e.target:e.orig,d=Math.abs(e.i-v.i)*max;
   l=Math.max(l,pin-d);h=Math.min(h,pin+d);
  }
  v.y=l<=h?Math.max(l,Math.min(h,v.y)):v.orig;
 }
 // A per-point bound to the hard ties is necessary but not sufficient:
 // neighboring free points can still have an excessively steep derivative.
 // Project both directions repeatedly, preserving existing steep grades
 // only where the original selected rail already had them.
 const isFixed=v=>v.pin||v.protected;
 for(let pass=0;pass<8;pass++){
  for(let i=1;i<vertical.length;i++){
   const a=vertical[i-1],b=vertical[i],limit=Math.max(max,Math.abs(a.orig-b.orig));
   if(!isFixed(b))b.y=Math.max(a.y-limit,Math.min(a.y+limit,b.y));
  }
  for(let i=vertical.length-2;i>=0;i--){
   const a=vertical[i],b=vertical[i+1],limit=Math.max(max,Math.abs(a.orig-b.orig));
   if(!isFixed(a))a.y=Math.max(b.y-limit,Math.min(b.y+limit,a.y));
  }
 }
 function verticalY(d,base){
  if(d<lo||d>hi)return base;
  const k=Math.min(vertical.length-2,Math.max(0,Math.floor(d-lo))),f=d-lo-k;
  return vertical[k].y+(vertical[k+1].y-vertical[k].y)*f;
 }
 const point=(d,side=0,alt=0)=>{
  const base=frame.point(d),inTunnel=frame.path.sections.some(s=>s.type==='tunnel'&&d>=s.start&&d<=s.end),
   p=inTunnel?stateFitPoint(base,id):base.clone();
  if(inTunnel){
   let tie=1;
   for(const s of frame.path.stops)if(s.id!==id)tie=Math.min(tie,blend((Math.abs(d-s.d)-51)/37));
   const tunnel=frame.path.sections.find(s=>s.type==='tunnel'&&d>=s.start&&d<=s.end);
   tie=Math.min(tie,blend(Math.min(d-tunnel.start,tunnel.end-d)/31));
   p.x=base.x+(p.x-base.x)*tie;p.z=base.z+(p.z-base.z)*tie;
  }
  p.y=verticalY(d,p.y);
  if(side===0&&alt===0)return p;
  const w=yaw(d);
  return p.add(new T.Vector3(side*Math.cos(w),alt,-side*Math.sin(w)));
 };
 const yaw=d=>{const a=point(d-1.3),b=point(d+1.3);return Math.atan2(a.x-b.x,b.z-a.z);};
 const pitch=d=>{const a=point(d-1.3),b=point(d+1.3);return Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z));};
 const step=d=>{
  const position=point(d),a=yaw(d),b=pitch(d);
  return {position,yaw:a,pitch:b,spacing:frame.spacing(d),quaternion:new T.Quaternion().setFromEuler(new T.Euler(b,a,0,'YXZ'))};
 };
 let first=Infinity,last=-Infinity;const s=sourceStop;
 for(let a=Math.max(0,s.d-370);a<Math.min(frame.lengthMeters,s.d+380);a+=.5){
  const b=point(a),v=fit.axis===0?b.x:b.z;
  if(v>=fit.platformExtent[0]&&v<=fit.platformExtent[1]){
   first=Math.min(a,first);last=Math.max(a,last);
  }
 }
 if(!Number.isFinite(first+last))throw Error('Could not register State mapped platform to route '+id);
 const berth=(first+last)*.5;
 const audits=[...impossible];
 for(let d=Math.max(1,first-227);d<Math.min(frame.lengthMeters-1,last+227);d+=2){
  const pitchAt=pitch(d),base=frame.pitch(d);
  if(Math.abs(Math.tan(pitchAt))>gradeCap&&Math.abs(pitchAt)>Math.abs(base)+.0033)audits.push({d,pitch:pitchAt,base});
 }
 return Object.assign(step,{point,yaw,pitch,spacing:frame.spacing,curve:d=>(yaw(d+3)-yaw(d-3))/6,
  path:frame.path,lengthMeters:frame.lengthMeters,registration:fit,berth,entranceRange:[first,last],audits,placed:!audits.length});
}
