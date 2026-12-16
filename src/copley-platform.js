import {COPLEY} from './copley-datum.js';
import {COPLEY_EAST,COPLEY_WEST,copleyBanks,copleyLocal,copleyWorld} from './copley-layout.js';
import {projectTrack} from './kendall-layout.js';

export function isPhysicalCopley(frame,stop){
 return !!frame?.copleyPhysical&&stop?.parentId===COPLEY;
}
const bankFor=id=>id===COPLEY_EAST?copleyBanks.eastbound:copleyBanks.westbound;
const other=id=>id===COPLEY_EAST?COPLEY_WEST:COPLEY_EAST;

function aperture(frame,stop,deck,floor,id){
 const bank=bankFor(id),width=id===COPLEY_EAST?3.55:4.12,wb=id===COPLEY_WEST;
 const local=(u,v)=>{const p=copleyWorld(u,v);return projectTrack(frame,stop,p.x,p.z)};
 const samples=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([side,end])=>
  local(bank.anchor[0]+side*width*.5,wb?-14.55+end*.82:-5.70+end*.52));
 const xx=samples.map(s=>s.x),dd=samples.map(s=>s.d),spacing=d=>frame.spacing(d);
 const c=local(bank.anchor[0],wb?-14.50:-5.72),back=deck.back(c.d,spacing(c.d));
 const x=back-.24*deck.side;
 const point=frame.point(c.d,x,floor),lowX=Math.min(...xx),highX=Math.max(...xx);
 const span=dd.sort((a,b)=>a-b);
 const cut={key:bank.id,kind:'Copley physical fare passage',
  low:[Math.min(back-.49,lowX),floor-.012,span[0]-.045],
  high:[Math.max(back+.49,highX),floor+2.75,span.at(-1)+.045]};
 return {stopId:id,d:c.d,side:deck.side,x,y:floor,point,local:copleyLocal(point.x,point.z),cut};
}
export function copleyMouth(frame,stop,nav){
 if(!isPhysicalCopley(frame,stop))return null;
 const s=nav.sample(stop.d,stop.side);
 return aperture(frame,stop,{side:s.side,back:d=>nav.sample(d,stop.side).back},s.floor,stop.id);
}
export function copleyCuts(frame,stop,platforms,floor){
 if(!isPhysicalCopley(frame,stop))return [];
 return platforms.map(d=>aperture(frame,stop,d,floor,d.opposite?other(stop.id):stop.id).cut);
}
// Taper the shorter EB wall toward the GTFS fare bank, not toward the
// running rails. Only the rear edge changes; train gap and the tactile
// lane are still defined by the true mapped active track geometry.
export function copleyDeckWidth(frame,stop,deck,fallback,d){
 const id=deck.opposite?other(stop.id):stop.id;
 if(id!==COPLEY_EAST)return fallback;
 const v=frame.point(d),[u]=copleyLocal(v.x,v.z),t=Math.min(1,Math.max(0,(Math.abs(u+1.93)-2.45)/11.5));
 return 1.25+(fallback-1.25)*t*t*(3-2*t);
}

// Opposite berth and its deck are longitudinally staggered in the same
// tunnel shell. Derive the shifted route chainage in the active frame.
export function copleyOppositeBerth(frame,stop){
 const ll=stop.id===COPLEY_EAST?[62.96,-8.5]:[1.54,-8.2];
 const p=copleyWorld(...ll);
 return projectTrack(frame,stop,p.x,p.z).d;
}
export function copleyShellLimits(frame,stop,half){
 if(!isPhysicalCopley(frame,stop))return [stop.d-half,stop.d+half];
 const d=copleyOppositeBerth(frame,stop);
 return [Math.min(stop.d,d)-half,Math.max(stop.d,d)+half];
}

export function projectCopleyWalkFloor(frame,stop,nav,worldX,worldZ){
 if(!isPhysicalCopley(frame,stop))return null;
 const local=copleyLocal(worldX,worldZ),bank=bankFor(stop.id),wb=stop.id===COPLEY_WEST;
 if(Math.abs(local[0]-bank.anchor[0])>(wb?2.06:1.775)-.16)return null;
 const toe=wb?[-15.18,-14.05]:[-6.24,bank.anchor[1]-.41];
 if(local[1]<toe[0]||local[1]>toe[1])return null;
 const {d,x}=projectTrack(frame,stop,worldX,worldZ),s=nav.sample(d,stop.side,x);
 if(!s?.inBounds||!nav.canStand(d,x,{side:stop.side,radius:.16}))return null;
 const y=s.floor,point=frame.point(d,x,y);
 return {d,x,y,point};
}
