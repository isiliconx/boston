import {platformSpan,bandPosition,bandLength} from './platform-span.js';
import {broadwayExit,broadwayOpeningPreference} from './public-footpath.js';
import {entranceLanes,groupLandings,landingRun,lowerFlight} from './landing-plan.js';
import {landingOf} from './landmark-paths.js';
// Paid-side openings, shared by the station mesh, pedestrian collision and
// the walk controller. d increases in the path's direction; x is train-right.
// A stop is not a room: opposing tracks, a second island and the outer sides
// at Park can have different routes. Never select a route by parent name.
import network from '../data/network.json' with {type:'json'};
import data from '../data/station-visits.json' with {type:'json'};
import {stationVisits} from './station-visits.js';
import {transferOptions} from './interchanges.js';

const cache=new Map();
const paths=new Map(network.paths.map(p=>[p.id,p]));
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const rectGap=(a,b)=>Math.hypot(Math.max(a.minD-b.maxD,b.minD-a.maxD,0),Math.max(a.minX-b.maxX,b.minX-a.maxX,0));
// Keep an approach and a view out, not just enough space to stand. A tall
// elevator box immediately outside a landing can technically pass collision
// checks but hide a whole platform. Score along the centre of the sightline
// and protect the already-placed mouths when adding later stair enclosures.
function obstruction(q,box){
 if(!q.face)return 0;
 const x=Math.abs(q.x-clamp(q.x,box.minX,box.maxX));
 if(x>.73||box.yMax!=null&&box.yMax-q.y<1.28)return 0;
 const far=q.face>0?q.d-box.minD:box.maxD-q.d;
 if(far<=.01)return 0;
 const near=q.face>0?q.d-box.maxD:box.minD-q.d;
 return Math.max(0,3.82-near)*(1-clamp((x-.16)/.57,0,1));
}
export function openingKey(o){
 if(!o||['same-platform','along-platform','island'].includes(o.access))return null;
 if(o.kind==='visit')return 'gate/'+(o.threshold.gateId??o.entrance.id);
 return 'berth/'+(o.platformGroup??o.platformKey);
}
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const routeColor=o=>o.kind==='visit'?'exit':o.route.startsWith('Green')?'Green':o.route;
function nameFor(members){
 const o=members[0];
 if(o.kind==='visit'){
  const place=members.map(landingOf).find(Boolean);
  if(place)return {line:'exit',title:place.label,sub:place.street+' · Street exit',marker:o.threshold.gateId};
  const match=o.title.match(/^Exit (\d+) · (.*)/);
  return {line:'exit',title:match?'Exit '+match[1]:'Exit',sub:match?match[2]:o.title,marker:o.threshold.gateId};
 }
 const destinations=[...new Set(members.filter(m=>!m.variant).map(m=>m.destination))];
 const line=routeColor(o),variants=members.some(m=>m.variant);
 const sub=destinations.length>0?destinations.join(' · '):o.destination;
 const label=line==='Green'&&o.platformGroup?.startsWith('park-green-west')?'Green '+(o.platformGroup.endsWith('bd')?'B · D':'C · E'):
   line==='Mattapan'?'Mattapan Trolley':line+' Line';
 return {line,title:label,sub:o.via==='Winter Street Concourse'?'Downtown Crossing · '+o.destination:
  o.stop.id==='70200'?'Government Center & North':clean(sub),variants,marker:o.stop.id};
}
function catalogue(route,stop,side,dual,source){
 const path=paths.get(source?.id)??network.paths.find(p=>p.route===route&&p.primary&&p.stops.some(s=>s.id===stop.id));
 if(!path)return [];
 const id=path.id+'/'+stop.id+'/'+side+'/'+dual;
 if(cache.has(id))return cache.get(id);
 const deck=dual?(side===-1?'center':'outer'):null;
 const items=stationVisits(path,stop).filter(o=>!o.sourceDeck||o.sourceDeck===deck);
 const connections=transferOptions(network,path,stop,{sourceSide:side,islandReady:true});
 const options=new Map();
 for(const o of [...connections,...items]){
  const k=openingKey(o);if(k==null)continue;
  if(!options.has(k))options.set(k,[]);
  options.get(k).push(o);
 }
 const entries=[];
 for(const [key,group] of options){
  const list=group.slice().sort((a,b)=>Number(!!a.variant)-Number(!!b.variant)||Number(!a.path.primary)-Number(!b.path.primary));
  const o=list[0];
  const {item,...flight}=lowerFlight(stop,o),detail=data.edges[item?.id];
  const origin=item?.from?.id??detail?.[0];
  const target=item?.to?.id??detail?.[1];
  const harvard=stop.parentId==='place-harsq';
  const special=harvard&&key==='gate/harsq-071'?'ramp':
    harvard&&key==='gate/harsq-146'?'church':harvard?'link':null;
  entries.push({key,...flight,origin:origin===stop.id?target:origin,target,first:item?.id,
   special,apron:o.access==='surface',options:list.map(x=>x.id),label:nameFor(list),loose:o.kind==='visit'&&o.access==='public'});
 }
 const banks=groupLandings(entries);
 cache.set(id,banks);return banks;
}

// Map a recorded station node onto the fitted rail. GTFS coordinates for
// many indoor nodes coincide, or fall in the gauge. They are a preference,
// never permission to put a portal between a car and the platform edge.
function projected(frame,id,d0){
 const n=data.nodes[id];if(!n||!Number.isFinite(n[1])||!Number.isFinite(n[2])||!frame.point||!frame.yaw)return;
 const x=(n[2]+71.06)*82200,z=(42.356-n[1])*111100;
 let d=d0;
 for(let i=0;i<4;i++){
  const p=frame.point(d),yaw=frame.yaw(d);
  d+=clamp(-(x-p.x)*Math.sin(yaw)-(z-p.z)*Math.cos(yaw),-62,62);
 }
 return Number.isFinite(d)?d:null;
}
export function openingAxis(q){
 // f points into the passage and r points towards the walking person's right.
 const fd=q.face,fx=fd?0:q.side;
 return {fd,fx,rd:-fx,rx:fd,yaw:Math.atan2(-fx,fd)};
}
export function openingCoordinates(q,d,x){
 const {fd,fx,rd,rx}=openingAxis(q);
 return {s:(d-q.d)*fd+(x-q.x)*fx,x:(d-q.d)*rd+(x-q.x)*rx};
}
export function openingPoint(q,s=0,x=0){
 const {fd,fx,rd,rx}=openingAxis(q);
 return {d:q.d+s*fd+x*rd,x:q.x+s*fx+x*rx,side:q.side,y:q.y,entrance:q.kind};
}
export const doorwayLimit=q=>Math.max(.19,Math.min(q.special==='ramp'?1.36:.64,q.width*.5-.259));

function rect(d,x,len,w){
 return {minD:d-len*.5,maxD:d+len*.5,minX:x-w*.5,maxX:x+w*.5};
}

export function platformOpenings({route,stop,frame,platforms,start,end,obstacles,y,type,p}){
 const result=[];
 const dual=platforms.filter(d=>!d.opposite).length>1;
 for(const deck of platforms){
  if(deck.opposite||p.street)continue;
  const side=deck.side,span=end-start,mid=(start+end)/2;
  const entries=catalogue(route,stop,side,dual,frame.path);
  if(!entries.length)continue;
  const existing=obstacles.find(o=>o.kind==='stair enclosure'&&o.side===side&&!o.opposite);
  const goods=obstacles.filter(o=>o.side===side&&!o.opposite&&o!==existing);
  const edgeAt=d=>deck.edge(d,frame.spacing?.(d)??frame(d).spacing??4.35);
  const backAt=d=>deck.back(d,frame.spacing?.(d)??frame(d).spacing??4.35);
  const low=stop.id==='70067';
  const preferences=entries.map((e,i)=>{
   if(deck.inside&&type==='surface'&&stop.parentId==='place-balsq'&&e.loose&&e.key===broadwayExit)return {e,...broadwayOpeningPreference(frame,stop,start,end),priority:-5};
   const shared=platformSpan(e);
   if(shared)return {e,pref:mid+shared.offset,face:0,priority:.23};
   const geometry=projected(frame,e.origin,mid);
   const target=projected(frame,e.target,mid);
   const known=Number.isFinite(geometry)&&Math.abs(geometry-mid)<=span*.68;
   const pref=known?geometry:start+span*(i+1)/(entries.length+1);
   const face=known&&Math.abs(target-geometry)>1?Math.sign(target-geometry):pref>mid?1:-1;
   if(e.special==='ramp')return {e,pref:mid+(low?55.38:-60.58),face:low?1:-1,priority:-4};
   if(e.special==='link')return {e,pref:mid+(low?-3.12:6.14),face:low?1:-1,priority:-3};
   if(e.special==='church')return {e,pref:mid-(low?3.12:1.10),face:-1,priority:-2};
   return {e,pref,face,priority:(e.sign?0:1)+(e.label.line==='exit'?0:.35)+i*.01};
  }).sort((a,b)=>a.priority-b.priority);
  if(existing){
   // Replace the decorative stair block with a usable stair core. Direction
   // is fixed by the recorded path, not by the old decoration's silhouette.
   obstacles.splice(obstacles.indexOf(existing),1);
  }
  let usedStair=false;
  for(const {e,pref,face,nearest}of preferences){
   const joint=platformSpan(e);
   const main=!usedStair&&!!existing&&e.sign!==0;
   // A recorded position near the end of the platform is a better
   // starting point than the previous decoration at exactly 67 percent.
   const anchor=pref;
   const desired=face;
   let best=null;
   for(const soft of [false,true]){
    const desiredD=clamp(anchor,start+1.15,end-1.15);
    for(let i=0;i<=Math.ceil(span/.31)*2;i++){
     const d=desiredD+Math.ceil(i/2)*.31*(i%2?-1:1);
     if(d<start+1.03||d>end-1.03)continue;
     const away=Math.abs(d-desiredD);
     if(best&&away>best.cost+1.4)break;
     const edge=edgeAt(d),back=backAt(d),w=Math.abs(back-edge);
     if(w<1.16)continue;
     const rear=!deck.inside;
     // A broad island maintains separate walking lanes around an axial
     // stair. Narrow side platforms use a flush opening in the back wall.
     const busy=entries.length>=5;
     const axial=deck.inside||w>=3.64&&e.sign&&(!e.loose||!!existing);
     const candidates=axial?(rear?[desired,-desired,0]:[desired,-desired]):[0,desired,-desired];
     for(const orientation of nearest||joint?[desired]:candidates){
      if(!orientation&&!rear&&!joint)continue;
      const capacity=w-(deck.inside?2.02:2.25);
      const doorWidth=joint?(soft?1.39:2.39):e.special==='ramp'?3.42:e.special?2.12:!orientation?(soft?1.38:e.sign?2.44:2.66):
       soft?clamp(capacity,1.18,1.58):clamp(capacity,1.27,e.ways.length>=2||!e.sign?2.49:2.18);
      const height=e.special==='ramp'?2.65:2.42;
      const thick=doorWidth+.207;
      const x=joint?bandPosition(edge,back,side):!orientation?back-side*.51:deck.inside?(edge+back)*.5:
        back-side*(thick*.5+(e.special==='ramp'?.123:Math.min(.64,Math.max(.23,w-thick-2.25))));
      const full=e.kind==='steps'?Math.min(e.n,13)*e.tread+.32:
       e.special==='ramp'?3.72:e.kind==='ramp'?2.76:e.shaft?2.44:2.04;
      const depth=orientation?soft?Math.min(1.66,full):full:.43;
      const insideD=d+orientation*(depth+.28)*.5;
      const block=joint?rect(d,x+side*.85,thick,1.103):orientation?rect(insideD,x,depth-.28,thick):rect(d,back-side*.115,thick,.196);
      const mouth=orientation?rect(d-orientation*.52,x,1.57,thick):rect(d,x-side*.38,thick,1.06);
      if(block.maxD>end-.72||block.minD<start+.72||mouth.minD<start+.33||mouth.maxD>end-.33)continue;
      const approach=openingPoint({d,x,side,face:orientation},-.88);
      const reach=openingPoint({d,x,side,face:orientation},-.42);
      const overlap=goods.find(o=>rectGap(o,mouth)<(soft?.004:.095)||
         rectGap(o,block)<(soft?.008:.128));
      if(overlap)continue;
      if(!orientation&&Math.min(Math.abs(x-edgeAt(d-.56)),Math.abs(x-edgeAt(d+.56)))<.97)continue;
      if(orientation){
       let narrow=false;
       for(const s of [0,.6,1]){
        const q=d+orientation*depth*s,left=edgeAt(q),right=backAt(q);
        if(Math.abs(x-left)-thick*.5<(soft?.51:.88)||Math.abs(x-right)-thick*.5<(deck.inside?(soft?.48:.79):.085)){narrow=true;break}
       }
       if(narrow)continue;
      }
      const next={...e,...(joint?{spanStyle:joint.style,band:bandLength(w)}:{}),d,x,side,face:orientation,width:doorWidth,height,depth,block,mouth,y,inside:deck.inside,stopId:stop.id,
       approach,reach,pref:anchor,main};
      const prior=result.filter(r=>r.side===side);
      const spacing=busy?Math.min(span/entries.length*.91,12.4):8.1;
      const influence=prior.reduce((sum,r)=>sum+Math.max(0,spacing-Math.abs(r.d-d))*(busy?1.1:.76),0);
      const blind=Math.max(0,...obstacles.filter(o=>o.side===side&&!o.opposite).map(o=>obstruction(next,o)),...prior.map(o=>obstruction(o,block)));
      const cost=away+influence+Math.min(22,blind*8.8)+(orientation===candidates[0]?0:orientation===-desired?2.61:axial?5.75:3.81);
      if(!best||cost<best.cost)best={cost,next};
     }
    }
    if(best)break;
   }
   if(!best)continue;
   const q=best.next;
   if(main)usedStair=true;
   q.run=landingRun(q);q.lanes=entranceLanes(q);
   q.station=stop.parentId;q.route=route;
   result.push(q);
   const box={...q.block,id:'passage-'+side+'-'+result.length,kind:q.face&&(main||q.sign)?'stair enclosure':'entrance',
    side,opposite:false,yMin:y,yMax:y+(q.run.rise>0?q.run.rise+1.08:1.11)};
   goods.push(box,q.mouth);
   if(!q.spanStyle)obstacles.push(box);
  }
 }
 return result.flatMap(({ways,...q})=>ways.map(({key,label,options,special,loose})=>({
  ...q,key,label,options,special,loose,lane:q.lanes.find(l=>l.key===key).lane
 })));
}
