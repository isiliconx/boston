// One physical flight of stairs can serve several signs and even two lines.
// The MBTA graph is authoritative for *which* stairs are shared. It does not
// supply the platform wall survey, beam spacing or exact tread dimensions.
import {verticalProfile} from './interchange-hall-profile.js';
import {hasPorterFlight} from './porter-flight.js';

const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const pathOf=o=>o.steps??o.pathways??[];

// Normalise just the first vertical leg. In particular, do not mistake the
// last level edge, a lift or one long link for a signed stair.
export function lowerFlight(stop,o){
 const paid=o.kind==='visit',list=pathOf(o);
 const shaft=paid&&hasPorterFlight(o);
 if(paid){
  for(const [i,e]of list.entries()){
   // When the platform itself leads to a walk before a surface stair or
   // ramp, begin with a ground-level path. Do not transplant the distant
   // bridge steps or the gradient from the far end onto the platform.
   if(i>0&&(e.mode===2&&o.access==='public'||e.ramp?.maxSlope&&stop.parentId!=='place-harsq')){
    const distance=list.slice(0,i).reduce((n,t)=>n+(t.distanceMeters??0),0);
    if(e.ramp||distance>16)return {item:e,kind:'approach',sign:Math.sign(e.stairCount||e.ramp.maxSlope),n:0};
   }
   if(e.mode===2&&e.stairCount){
    if(shaft&&e.id==='portr-041')return {item:e,kind:'approach',shaft:true,sign:1,n:0};
    const count=Math.abs(e.stairCount);
    return {item:e,kind:'steps',sign:Math.sign(e.stairCount),n:Math.floor(count/Math.ceil(count/16)),
     tread:shaft?.292:.302,riser:.171};
   }
   if(e.ramp?.maxSlope)return {item:e,kind:'ramp',sign:Math.sign(e.ramp.maxSlope),n:0,
    grade:clamp(e.ramp.maxSlope*.75,-.062,.062)};
  }
 }else if(o.access!=='surface'){
  const leg=verticalProfile(list,o.fromLevelIndex,o.levelIndex,{rise:.171,porter:stop.parentId==='place-portr'})
   .find(p=>Math.abs(p.dy)>1e-4);
  if(leg){
   const count=Math.abs(leg.risers);
   if(count)return {item:leg.edge,kind:'steps',sign:Math.sign(leg.dy),
    n:Math.floor(count/Math.ceil(count/16)),tread:.302,riser:.171};
   return {item:leg.edge,kind:'ramp',sign:Math.sign(leg.dy),n:0,grade:Math.sign(leg.dy)*(leg.maxSlope??.05)};
  }
 }
 return {item:list.at(-1),kind:'passage',n:0,sign:0};
}

export function groupLandings(list){
 const byRoot=new Map();
 for(const e of list){
  // Same signed first physical movement. Don't merge level gates merely
  // because they happen to lead to the same street, nor lift and stair.
  const name=e.first&&e.sign?e.kind+'/'+e.first+'/'+e.sign:e.key;
  if(!byRoot.has(name))byRoot.set(name,[]);
  byRoot.get(name).push(e);
 }
 return Array.from(byRoot.values(),ways=>{
  // A centre-line walk follows the major cross-line service or landmark;
  // individual signs/outer approach lanes lead to the remaining ways.
  const priority=e=>e.special==='link'?-2:e.label.line!=='exit'?0:e.label.sub.includes('Street exit')?1:2;
  ways.sort((a,b)=>priority(a)-priority(b));
  const e=ways[0],n=Math.min(...ways.map(v=>v.n));
  return {...e,n,ways,leadKey:e.key};
 });
}

// The last centimetres are in the far scene, with the SAME metre basis.
// Keep a small setback so the first tread cannot trigger from the side.
// Interleave the joint between risers instead of clipping one lengthwise.
export function landingRun(q){
 if(q.spanStyle)return {lead:.04,n:0,rise:0,length:q.band};
 const wide=q.kind==='passage'||q.kind==='approach';
 const lead=q.kind==='ramp'?0:wide?.04:.28;
 const max=q.face?q.depth-.016:wide?2.20:q.kind==='ramp'?2.76:3.87;
 if(q.kind==='steps'){
  const n=Math.min(q.n,Math.max(1,Math.floor((max-lead)/q.tread)));
  return {lead,n,rise:q.sign*n*q.riser,length:lead+n*q.tread,steps:true};
 }
 if(q.special==='ramp'){
  const e=1.40,l=q.stopId==='70068'?49.38:44.50,x=max;
  const rise=q.sign*(28*.171*l/(49.38+44.5))*((x<e?x*x/(2*e):x-e*.5)/(l-e));
  return {lead,n:0,rise,length:x,harvard:true};
 }
 return {lead,n:0,rise:q.kind==='ramp'?q.grade*max:0,length:max};
}

// A choice still owns its key and route even where it shares a footprint.
// The central lane always leads to the primary sign. No magical direction
// change if a person walks past the balustrade in the other direction.
export function entranceLanes(q){
 const count=q.ways.length,lim=Math.max(.19,Math.min(.64,q.width*.5-.259));
 const centre=Math.floor(count*.5);
 const order=Array.from({length:count},(_,i)=>i).sort((a,b)=>Math.abs(a-centre)-Math.abs(b-centre)||a-b);
 return q.ways.map(({key,label,special},i)=>{
  const slot=order[i],offset=slot-centre,span=lim/(Math.max(centre,count-centre-1)+.46);
  return {key,label,special,slot,lane:offset*span};
 });
}
export function laneFor(q,x){
 return q.lanes?.reduce((a,b)=>Math.abs(a.lane-x)<=Math.abs(b.lane-x)?a:b).key??q.key;
}
export const isMouth=q=>!q.leadKey||q.leadKey===q.key;


// One suspended enamel panel with clickable rows, not a doorframe per
// destination. Use two columns only on a very busy bank.
export function signFace(q,slot=q.lanes?.find(l=>l.key===q.key)?.slot??0){
 const n=q.lanes?.length||1,cols=n>=5?2:1,rows=Math.ceil(n/cols);
 const width=Math.max(1.72,Math.min(q.width+.33,3.55));
 const h=n>=5?.242:n===4?.245:n===3?.284:n===2?.306:.332;
 const y=q.sign>0?2.42:2.32;
 const column=slot%cols,row=Math.floor(slot/cols);
 const count=row===rows-1?n-(rows-1)*cols:cols;
 const w=width/count;
 return {width,height:rows*h,mid:y+rows*h/2,cols,rows,
  x:w*(column+.5-count/2),y:y+(rows-row-.5)*h,s:-.19,w,h};
}
