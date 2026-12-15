// A station visit is a reversible walk, not an extra service or a transfer.
// Preserve the published riser sequence, intermediate levels and direction.
// Distances along flat corridors are compressed to avoid repeating a platform
// approach that the passenger has just walked in the outdoor rail scene.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
import {rampMotion} from './harvard-walk.js';
import {stationCraft} from './farehall-craft.js';
import {hallSection} from './hall-families.js';
import {porterFlight,boardFlight,carryFlight,hasPorterFlight} from './porter-flight.js';
const styleNames={
 brntn:'braintree',sull:'sullivan',welln:'wellington',river:'riverside',
 pktrm:'park',boyls:'historic',armnl:'historic',coecl:'historic',hymnl:'historic',symcl:'historic',
 harsq:'harvard',portr:'porter',knncl:'kendall',gover:'civic',chmnl:'glass',astao:'glass',wlsta:'glass',
 aport:'glass',orhte:'glass',rugg:'truss',forhl:'truss',bbsta:'truss',rcmnl:'truss',jaksn:'truss',
 sbmnl:'truss',grnst:'truss',wondl:'coast',rbmnl:'coast',bmmnl:'coast',sdmnl:'coast',wimnl:'coast',
 north:'junction',state:'junction',dwnxg:'junction',sstat:'junction',haecl:'junction',kencl:'junction',
 aqucl:'aquarium',alfcl:'porter',davis:'porter',prmnl:'civic',tumnl:'junction',asmnl:'glass'
};
export function visitProfile(option,connection=null){
 if(option?.kind!=='visit'||!option.steps?.length||!option.threshold||!option.returnSteps?.length)
  throw Error('A visit requires an out-and-back station pathway.');
 const id=option.stationId.slice(6),paid=option.access==='fare',glx=['mdftf','balsq','mgngl','gilmn','lech','unsqu'].includes(id);
 const craft=paid&&stationCraft(id);
 const style=paid?(styleNames[id]??craft?.id??'local'):glx?'viaduct':'path';
 const section=hallSection(id,paid)?.spec;
 const glass=section?.glass??(!!craft?.glass||['civic','glass','viaduct','wellington','riverside'].includes(style));
 const old=['park','historic','kendall','junction'].includes(style);
 const deep=option.ascend+option.descend>65;
 const wide=section?.room?section.room>=5.58:deep||!!craft?.wide||['harvard','civic','truss','junction'].includes(style);
 const porter=hasPorterFlight(option);
 const half=porter?1.153:style==='path'?1.56:deep?2.1:wide?2.03:old?1.64:1.83;
 const room=section?.room??(paid?(wide?6.26:old?4.92:5.35):glx?4.24:3.75);
 const joined=connection?.start?.run;
 const rise=.171,run=porter ? .292 : .302,pieces=[];
 let y=0,s=0,metric=0,stairs=0;
 const add=(length,risers=0,edge=null)=>{
  // GTFS's maximum slope is a bound, not an average. On a published
  // ramp use a conservative representative grade in the signed direction.
  const grade=clamp((edge?.ramp?.maxSlope||0)*.75,-.062,.062);
  const climb=risers?risers*rise:length*grade,delta=Math.hypot(length,climb);
  pieces.push({s0:s,s1:s+length,y0:y,y1:y+climb,d0:metric,d1:metric+delta,risers,edge});
  s+=length;y+=climb;metric+=delta;stairs+=Math.abs(risers);
 };
 const first=joined?.steps?option.steps.findIndex(e=>e.mode===2):-1;
 for(const [i,e]of option.steps.entries()){
  if(e.mode===2){
   if(!s)add(joined?.steps?joined.lead:3.65);
   if(pieces.at(-1).risers)add(1.85);
   // Multiple flights are separated by landing slabs; the sum never
   // gains or loses a step when an odd number is split.
   const n=Math.abs(e.stairCount),count=Math.ceil(n/16);
   for(let k=0;k<count;k++){
    const steps=Math.round(n*(k+1)/count)-Math.round(n*k/count);
    if(k)add(porter&&e.id==='portr-041'?.655:deep?1.64:1.82);
    add(steps*run,steps*Math.sign(e.stairCount),e);
   }
  }else{
   const dist=e.distanceMeters??6;
   const compressed=clamp(Math.sqrt(dist)*(i===0?1.08:1.42),i===0?3.8:2.05,11);
   add(i<first?joined.lead/first:compressed,0,e);
  }
 }
 if(pieces.at(-1).risers)add(1.8);
 const hall=s,depth=paid?(wide?9.65:7.72):glx?7.9:6.75;
 add(depth);
 const gate=s+1.05,rear=gate+(wide?7.2:6.4),end=s,length=metric;
 const pieceAt=value=>pieces.find(p=>p.s1>=value)??pieces.at(-1);
 function floor(v){
  const p=pieceAt(v);
  return p.y0+(p.y1-p.y0)*clamp((v-p.s0)/(p.s1-p.s0),0,1);
 }
 function at(d){
  const p=pieces.find(x=>x.d1>=d)??pieces.at(-1);
  return p.s0+(p.s1-p.s0)*clamp((d-p.d0)/(p.d1-p.d0),0,1);
 }
 const eye=v=>1.60+(floor(v-.22)+floor(v)*2+floor(v+.22))*.25;
 // The gallery widens only after clearing the last jamb. A full width
 // barrier remains between the walking eye and anything outside fare control.
 const lateral=d=>half-.54+(room-half-.40)*smooth((at(d)-hall-.37)/2.40);
 const shaft=porterFlight(option,pieces);
 const cutStart=joined?.length??0;
 return {pieces,shaft,cutStart,style,id,paid,glass,wide,deep,old,glx,end,hall,gate,rear,depth,half,room,rise,run,
   stairs,top:y,length,at,eye,floor,lateral,pieceAt,surface:!paid||style==='riverside',ceiling:old?3.08:deep?3.85:3.34,
   sign:option.title,exitOnly:option.threshold.mode==='exit-only',
   roomHeight:section?.height??craft?.height??(style==='civic'?6.62:style==='wellington'?3.66:style==='braintree'?4.22:glass?5.04:style==='truss'?5.8:wide?3.92:3.28)};
}

function groundMotion(state,{dt,forward,right,pan,brisk}){
 const route=state.hall.profile.publicFootpath;
 const old=state.step,before=state.x,manual=Math.hypot(forward,right);
 if(manual>.06){state.auto=false;state.turning=false}
 const grade=route.at(old).risers;
 const pace=grade?(brisk?1.53:1.07):brisk?2.56:state.auto?1.73:1.59;
 const gain=pace/Math.max(1,manual);
 // Head orientation follows the same turning tangent as the rail-to-platform
 // controller, so W stays along a bend and doesn't throw the player sideways.
 const ds=state.auto?(state.back?-1:1)*pace:(Math.sin(pan)*right+Math.cos(pan)*forward)*gain;
 const dx=state.auto?-clamp(before*3,-pace,pace):(Math.cos(pan)*right-Math.sin(pan)*forward)*gain;
 let step=clamp(old+dt*ds,0,route.total);
 const x=before+dt*dx;
 if(Math.abs(x)>route.lane(step)&&Math.abs(before)>route.lane(step)&&step<old)step=old;
 const width=route.lane(step);
 state.x=clamp(x,-width,width);state.step=step;
 const end=step>=route.total-.001;
 const first=end&&!state.visited;
 if(end){state.auto=false;state.back=false;state.visited=true}
 state.atGate=end;
 return {first,displacement:Math.hypot(step-old,state.x-before),
  outcome:step<=.0001&&ds<-.05?'return':null};
}

export function exploreMotion(state,{dt,forward=0,right=0,pan=0,brisk=false}){
 const {profile:profile,length}=state.hall;
 if(profile.publicFootpath)return groundMotion(state,{dt,forward,right,pan,brisk});
 if(profile.ramps)return rampMotion(state,{dt,forward,right,pan,brisk});
 if(profile.shaft){
  state.shaftClock=(state.shaftClock||0)+dt;
  if(state.flight)return carryFlight(state,dt);
 }
 const manual=Math.hypot(forward,right)>.06;
 if(manual){state.turning=false;state.auto=false}
 const before=state.step,x=state.x;
 const slope=profile.pieceAt(profile.at(before)).risers;
 // Stair cadence uses distance on the slope, not projected map distance.
 const pace=(slope?(brisk?1.58:1.07):brisk?2.56:state.auto?1.73:1.59);
 const gain=pace/Math.max(1,Math.hypot(forward,right));
 let dz=state.auto?(state.back?-1:1)*pace:(Math.sin(pan)*right+Math.cos(pan)*forward)*gain;
 const dx=state.auto?-clamp(x*3,-pace,pace):(Math.cos(pan)*right-Math.sin(pan)*forward)*gain;
 if(state.auto&&Math.abs(x)>.72)dz*=.18;
 const localX=x+dx*dt;
 let next=clamp(before+dz*dt,0,length);
 // Slide along the return jamb if a rider approaches off-centre. Do not
 // teleport a wide-room lateral position into the narrow stair corridor.
 if(next<before&&Math.abs(localX)>profile.lateral(next)&&Math.abs(localX)>=Math.abs(x)-1e-6)next=before;
 if(next>=length-.001&&dz>0)next=length;
 if(next<=.0001&&dz<0)next=0;
 if(profile.shaft&&state.escalator){
  const boarding=boardFlight(state,before,next);
  if(boarding)return boarding;
 }
 const w=state.sourceLimit==null?profile.lateral(next):
  Math.min(profile.lateral(next),state.sourceLimit+Math.max(0,next-(state.sourceApron??.14))*.66);
 if(Math.abs(x)>w+.001&&next<before)next=before;
 const width=next===before&&state.sourceLimit!=null?Math.max(w,Math.abs(x)):w;
 state.x=clamp(localX,-width,width);state.step=next;
 const reached=next>=length-.001;
 const first=reached&&!state.visited;
 if(reached){state.auto=false;state.visited=true;state.back=false}
 state.atGate=reached;
 const displacement=Math.hypot(next-before,state.x-x);
 return {outcome:next<=.0001&&dz<-.05?'return':null,displacement,first};
}
