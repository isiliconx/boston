import network from '../data/network.json' with {type:'json'};

// A service can start at a station in the middle of an existing track.
// Some GTFS trip shapes end inside the platform, up to ~69 m from the
// through service's stop mark. Fitting the cut shape independently would
// also fit a fictitious tunnel mouth there. Reuse the continuous shape
// for geometry only. Do not redirect live identities, schedules or stops.
const patterns=new Map();
function sharedPattern(short){
 const ids=short.stops.map(s=>s.id);
 if(ids.length<3)return null;
 let best=null;
 for(const full of network.paths){
  if(short.route!==full.route||short.direction!==full.direction||
    full.stops.length<=(best?.full.stops.length??ids.length))continue;
  const first=full.stops.findIndex(s=>s.id===ids[0]);
  if(first<0||!ids.every((id,i)=>full.stops[first+i]?.id===id&&
      full.stops[first+i].side===short.stops[i].side))continue;
  // Require a contiguous run on the same branch, direction, boarding
  // edges and alignment. Do not turn an express or diversion into a local.
  const local=short.stops.map(s=>s.d);
  const main=local.map((_,i)=>full.stops[first+i].d);
  const offset=main[1]-local[1];
  if(local.slice(1,-1).some((d,i)=>Math.abs(main[i+1]-d-offset)>.10))continue;
  const toMain=d=>translate(d,local,main);
  const toLocal=d=>translate(d,main,local);
  best={full,toMain,toLocal};
 }
 return best;
}

// Piecewise between homologous stop marks. On either side of the trip
// preserve metre spacing instead of extrapolating a compressed interval.
function translate(d,a,b){
 const k=a.length-1;
 if(d<=a[0])return b[0]+(d-a[0]);
 if(d>=a[k])return b[k]+(d-a[k]);
 let lo=0,hi=k;
 while(hi-lo>1){
  const j=(lo+hi)>>1;
  if(a[j]<=d)lo=j;else hi=j;
 }
 return b[lo]+(d-a[lo])/(a[hi]-a[lo])*(b[hi]-b[lo]);
}

export function throughPattern(native,alignment){
 if(!alignment?.profiles?.[native.id]||native.stops[0]?.nativeD!=null)return null;
 if(!patterns.has(native.id)){
  const source=network.paths.find(p=>p.id===native.id);
  patterns.set(native.id,source&&{source,link:sharedPattern(source)});
 }
 const {source,link}=patterns.get(native.id)??{};
 if(!link||!alignment.profiles[link.full.id]||native.route!==source.route||
    native.direction!==source.direction||native.length!==source.length||
    native.stops.length!==source.stops.length)return null;
 if(native!==source&&!native.stops.every((s,i)=>s.id===source.stops[i].id&&s.d===source.stops[i].d))return null;
 return link;
}

export function sharedMetricFrame(native,link,base){
 const origin=base.fromNative(link.toMain(0));
 const fromNative=d=>base.fromNative(link.toMain(d))-origin;
 const toNative=d=>link.toLocal(base.toNative(d+origin));
 const length=fromNative(native.length);
 const trackSections=base.path.sections.map(s=>({...s,start:s.start-origin,end:s.end-origin}));
 const sections=trackSections
   .filter(s=>s.end>.001&&s.start<length-.001)
   .map(s=>({...s,start:Math.max(0,s.start),end:Math.min(length,s.end)}));
 sections[0].start=0;sections.at(-1).end=length;
 const path={...native,length,sections,stops:native.stops.map(s=>{
   const fitted=base.kenmoreFitted&&s.parentId==='place-kencl'&&base.path.stops.find(q=>q.id===s.id);
   return {...s,d:fitted?fitted.d-origin:fromNative(s.d),nativeD:s.d};
 })};
 const frame=d=>base(d+origin);
 for(const k of ['point','spacing','yaw','pitch','curve'])frame[k]=(d,...args)=>base[k](d+origin,...args);
 // These limits are for staging approaching/departing trains only. The
 // player's service still begins and ends at its own scheduled terminals.
 const trackStart=base.path.stops[0].d-origin,trackEnd=base.path.stops.at(-1).d-origin;
 const extra=path.route==='Blue'?320:275;
 const trackDrawStart=Math.min(-175,Math.max(-extra,trackStart));
 let trackDrawEnd=Math.max(length+175,Math.min(length+extra,trackEnd));
 if(native.turnback&&base.returnSeam)frame.returnSeam={spur:base.returnSeam.spur-origin,stem:base.returnSeam.stem-origin};
 if(native.stops.at(-1).id===base.path.stops.at(-1).id&&Number.isFinite(base.terminalExitStart)){
  frame.terminalExitStart=base.terminalExitStart-origin;
  trackDrawEnd=base.trackDrawEnd-origin;
 }
 if(native.stops[0].id===base.path.stops[0].id&&Number.isFinite(base.terminalTrackStart)){
  frame.terminalTrackStart=base.terminalTrackStart-origin;
  frame.terminalJoin=base.terminalJoin-origin;
  frame.terminalSingle=base.terminalSingle;
  frame.terminalSpeed=base.terminalSpeed;
 }
 return Object.assign(frame,{fromNative,toNative,lengthMeters:length,path,trackSections,throughId:link.full.id,
  trackStart,trackEnd,trackDrawStart,trackDrawEnd});
}
