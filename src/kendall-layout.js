// Physical scene coordinates. Public reproducibility and fit limits: docs/kendall-walk.md.
import {clamp,project,unproject} from './geometry.js';
import {getTerrain} from './city-terrain.js';
import {PLAZA_RETROFIT_IDS,plazaMasses} from './kendall-plaza-massing.js';
import {pointIn,roadDist2,unpack} from './city-geometry.js';
export const KENDALL='place-knncl';
export const XY={x:-2150,z:-715,angle:.104};
const co=Math.cos(XY.angle),si=Math.sin(XY.angle);
export function siteLocal(x,z){x-=XY.x;z-=XY.z;return {x:co*x+si*z,z:-si*x+co*z}}
export function siteWorld(x,z){return {x:XY.x+co*x-si*z,z:XY.z+si*x+co*z}}
const xy=(lat,lon)=>{const p=project(lon,lat);return siteLocal(p.x,p.z)};
export const kw={w:xy(42.362383848,-71.086269371),n:xy(42.362493912,-71.086255052)};
export const ke={w:xy(42.362362685,-71.086055547),n:xy(42.362477359,-71.086037914)};
export const doors=Object.fromEntries(Object.entries({
 nm:[42.362593,-71.086172],nh:[42.362736,-71.086132],ne:[42.362439,-71.084837],sm:[42.362303,-71.086149],
 sc:[42.362005,-71.086255],sl:[42.362125,-71.086145],se:[42.362232,-71.084862]
}).map(([key,v])=>[key,xy(...v)]));
export const KENDALL_FACADE_OVERRIDES=new Set([91015500,91017919]);
export const streetPatch={west:-37,east:123,north:-43,south:59};
export const platformRailLevel=-6.42; // reconstructed common rail datum, not an archival elevation
const gates=Object.freeze({
  sm:{from:'70071',x:-1.67,w:5.8,z:11.3,in:'knncl-035',out:'knncl-036',name:'Main St · Carleton St'},
  se:{from:'70071',x:92.59,w:3.50,z:10.25,in:'knncl-037',out:'knncl-038',name:'Main St · Broadway'},
  nm:{from:'70072',x:-5.59,w:5.6,z:-8.8,in:'knncl-039',out:'knncl-040',name:'Main St · Third St'},
  ne:{from:'70072',x:92.83,w:3.39,z:-8.9,in:'knncl-041',out:'knncl-042',name:'Main St · Broadway'}
});
export const gateBanks=gates;
export function kendallQueueMouths(frame,stop,side,sample){
 return Object.values(gates).filter(k=>k.from===stop.id).map(k=>{
   const p=siteWorld(k.x,0),d=projectTrack(frame,stop,p.x,p.z).d,q=sample(d,side);
   return {side,mouth:{minD:d-k.w*.5,maxD:d+k.w*.5,minX:q.back-.97,maxX:q.back+.03}};
 });
}

export function projectTrack(frame,stop,x,z){
 let d=stop.d;
 for(let i=0;i<6;i++){
   const a=frame.point(d),yaw=frame.yaw(d);
   d-=clamp((x-a.x)*Math.sin(yaw)+(z-a.z)*Math.cos(yaw),-83,83);
 }
 const a=frame.point(d),yaw=frame.yaw(d);
 return {d,x:(x-a.x)*Math.cos(yaw)-(z-a.z)*Math.sin(yaw)};
}
export function nearestKendall(path){return path?.stops.find(s=>s.parentId===KENDALL)}
function companionStop(stop){return stop.id==='70071'?'70072':'70071'}
// Same four wall apertures independent of which native run is drawing the hall.
export function kendallCuts(frame,stop,platforms,y){
 if(stop.parentId!==KENDALL)return [];
 return Object.entries(gates).flatMap(([key,k])=>{
   const deck=platforms.find(p=>Boolean(p.opposite)===(k.from!==stop.id));
   if(!deck)return [];
   const p=siteWorld(k.x,0),d=projectTrack(frame,stop,p.x,p.z).d;
   const rear=deck.back(d,frame.spacing(d)),w=k.w*.5;
   return [{key,kind:'Kendall gate passage',low:[rear-1.15,y+.001,d-w],high:[rear+1.15,y+2.78,d+w]}];
 });
}
export function makeKendallPlan({frame,stop,nav,target,terrain,tiles,tileSize=384,scale=5}){
 const decks={},rooms=[],g=[],lifts=[],fixtures=[];
 const lower=frame.point(stop.d).y+nav.floorAt(stop.d,undefined,stop.side);
 decks[stop.id]={frame,stop,nav};
 decks[target.stop.id]={frame:target.frame,stop:target.stop,nav:target.nav};
 const cell=(id,x0,x1,z0,z1,h,kind='room',group=null)=>{
   const p={id,x0:Math.min(x0,x1),x1:Math.max(x0,x1),z0:Math.min(z0,z1),z1:Math.max(z0,z1),h,kind,group};
   rooms.push(p);return p;
 };
 const roadZ=x=>{
   const k=clamp((x-kw.w.x)/(ke.w.x-kw.w.x),0,1);
   const from=(kw.w.z+kw.n.z)/2,to=(ke.w.z+ke.n.z)/2;
   return from+(to-from)*k;
 };
 const roadEdge=(x,side)=>{
   const k=clamp((x-kw.w.x)/(ke.w.x-kw.w.x),0,1);
   return side*(6.11+.29*k)+roadZ(x);
 };
 // The level at each shaft is blended into the existing bare-earth city, not a second street scene.
 const worldY=(x,z)=>{
   const w=siteWorld(x,z),original=getTerrain(terrain,w.x,w.z);
   const edge=Math.min(x-streetPatch.west,streetPatch.east-x,z-streetPatch.north,streetPatch.south-z);
   const plaque=.56+clamp(x,-37,123)*.0019-clamp(z-4,-43,59)*.0030;
   const t=clamp(edge/6,0,1);
   const dist=Math.abs(z-roadZ(x));
   const q=clamp((6.5-dist)/.95,0,1);
   const crown=(-.077+.041*(1-clamp(dist/5.8,0,1)))*q*q*(3-2*q);
   return original+(plaque+crown-original)*t*t*(3-2*t);
 };
 const yDoor=(key)=>worldY(doors[key].x,doors[key].z);
 for(const [id,k] of Object.entries(gates)){
   const p=decks[k.from],side=k.from==='70071'?1:-1;
   const wp=siteWorld(k.x,0),d=projectTrack(p.frame,p.stop,wp.x,wp.z).d;
   const sam=p.nav.sample(d,p.stop.side),rear=p.frame.point(d,sam.back,sam.floor),w=siteLocal(rear.x,rear.z);
   const y=rear.y;
   // About 65cm overlap into the platform; the engine connector is only a physics ownership handoff.
   cell(id+'-toe',w.x-k.w*.5,k.w*.5+w.x,w.z-side*.81,w.z+side*1.28,y,'toe',k.from);
   cell(id+'-flared',Math.min(w.x,k.x)-k.w*.52,Math.max(w.x,k.x)+k.w*.52,w.z+side*.53,k.z+side*.81,y,'room',id);
   g.push({...k,id,side,y,railD:d,railX:sam.back,threshold:w.z-side*.61,mouthX:w.x});
 }
 const at=id=>g.find(v=>v.id===id);
 const rect=(id,x0,x1,z0,z1,y,group)=>cell(id,x0,x1,z0,z1,y,'room',group);
 const flight=(id,x,w,z0,z1,h0,h1,risers,group,escalator=null)=>{
   const p=cell(id,x-w*.5,x+w*.5,z0,z1,(X,Z)=>h0+(h1-h0)*clamp((Z-z0)/(z1-z0),0,1),'flight',group);
   Object.assign(p,{h0,h1,from:z0,to:z1,risers,flight:true,escalator});return p;
 };
 const shaft=(id,x,z,lo,hi,group,streetDoor,face)=>{
   const width=1.94,depth=2.30,p=cell('lift-'+id,x-width*.5,x+width*.5,z-depth*.5,z+depth*.5,lo,'lift',group);
   const lift={id,x,z,lo,hi,group,streetDoor,face,width,depth,cell:p,floor:lo,goal:lo,door:1,phase:'open',wait:0,occupied:false};
   p.lift=lift;p.h=()=>lift.floor;lifts.push(lift);return lift;
 };
 let k=at('sm'),y=k.y;
 rect('sm-paid',-10.2,9.0,k.z+.24,38.30,y,'sm');
 rect('sm-carleton',-6.9,8.1,31.0,37.94,y,'sm');
 flight('sm-main',doors.sm.x,3.41,29.96,doors.sm.z,y,yDoor('sm'),28,'sm');
 flight('sm-carl',doors.sc.x,2.38,36.0,doors.sc.z,y,yDoor('sc'),26,'sm');
 flight('sm-escalator',-6.25,1.21,32.17,doors.sc.z-1.18,y,yDoor('sc')-.012,30,'sm',450);
 rect('sm-carl-top',-7.45,doors.sc.x+1.20,doors.sc.z-1.20,doors.sc.z+1.25,yDoor('sc'),'sm');
 for(const [id,x,z] of [[756,2.22,32.44],[757,2.28,36.15]])shaft(id,x,z,y,worldY(x,z),'sm','sl',1);
 k=at('nm');y=k.y;
 rect('nm-paid',-11.8,2.45,-18.8,k.z+.43,y,'nm');
 rect('nm-lift-hall',-12.55,-7.42,-33.85,-17.3,y,'nm');
 rect('nm-hotel-bay',-12.53,-4.15,-34.8,-29.1,y,'nm');
 const mid=y+(yDoor('nm')-y)*.535;
 flight('nm-lower',-5.16,2.85,-16.11,-24.08,y,mid,16,'nm');
 rect('nm-mezz',-7.28,-2.55,-25.49,-23.93,mid,'nm');
 flight('nm-main',doors.nm.x,2.45,-24.19,doors.nm.z,mid,yDoor('nm'),14,'nm');
 flight('nm-hotel',doors.nh.x,2.42,-24.19,doors.nh.z,mid,yDoor('nh'),14,'nm');
 rect('nm-spur',-6.56,.15,-26.38,-24.06,mid,'nm');
 flight('nm-escalator',1.30,1.26,-16.39,-32.32,y,yDoor('nh')-.012,32,'nm',362);
 rect('nm-hotel-top',-3.4,2.34,doors.nh.z-1.82,-32.05,yDoor('nh'),'nm');
 for(const [id,x,z] of [[777,-9.06,-16.86],[866,-8.93,-32.19]])shaft(id,x,z,y,worldY(x,z),'nm',id===777?'nm':'nh',1);
 for(const id of ['se','ne']){
   k=at(id);y=k.y;
   rect(id+'-outer',k.x-k.w*.5,105.14,k.side>0?k.z-.31:-14.3,k.side>0?14.1:k.z+.37,y,id);
   flight(id+'-stairs',doors[id].x,2.68,k.side>0?26.15:-27.70,doors[id].z,y,yDoor(id),id==='se'?28:32,id);
   rect(id+'-foot',103.0,doors[id].x+1.34,k.side>0?13.63:-28.45,k.side>0?26.69:-13.85,y,id);
 }
 // Street apertures open through the top two metres of each actual stair flight.
 const holes=rooms.filter(p=>p.flight).map(p=>{
   const start=p.from+(p.to-p.from)*clamp(1-2.68/(p.h1-p.h0),.30,.80),z1=p.to;
   return {x0:p.x0-.052,x1:p.x1+.052,z0:Math.min(start,z1),z1:Math.max(start,z1),face:Math.sign(z1-start),name:p.id};
 });
 for(const l of lifts)holes.push({x0:l.cell.x0-.055,x1:l.cell.x1+.055,z0:l.cell.z0-.055,z1:l.cell.z1+.055,name:'lift-'+l.id,face:l.face});
 // Two intersecting branched stairs at 325 Main have separate finished runs.
 // Split the approaches into independent lanes so neither is a blocked drawn door.
 const buildings=[],roofs=[];
 for(let i=-7;i<=-5;i++)for(let j=-3;j<=-2;j++)for(const [h,s,k,id,packed] of tiles?.[i+','+j]?.b??[]){
   const r=unpack(packed,scale).map(r=>r.map(([x,z])=>siteLocal(x+i*tileSize,z+j*tileSize)).map(p=>[p.x,p.z]));
   if(!r.length)continue;
   if(!KENDALL_FACADE_OVERRIDES.has(id))buildings.push(r);
   if(!PLAZA_RETROFIT_IDS.has(id)&&h/scale>3.6&&r[0].some(([x,z])=>x>-130&&x<230&&z>-185&&z<195)){
     const edge=r[0],x=edge.reduce((a,p)=>a+p[0],0)/edge.length,z=edge.reduce((a,p)=>a+p[1],0)/edge.length;
     const w=siteWorld(x,z);roofs.push({id,rings:r,top:getTerrain(terrain,w.x,w.z)+h/scale});
   }
 }
 // Both plaza buildings keep their original navigation polygons. Roof
 // shadows use the visible architectural tiers, not the tall roof outline
 // that used to cover the full low retail wing.
 for(const m of plazaMasses){
   const c=m.id===91015501?siteWorld(16,-53):siteWorld(55,-14);
   roofs.push({id:m.id,rings:[m.ring],top:getTerrain(terrain,c.x,c.z)+m.top});
 }
 const paints=[
   {x0:-36,x1:-10.4,z0:-43,z1:-13.97,kind:0,solid:true},
   {x0:-10.4,x1:2.48,z0:-43,z1:-35.82,kind:2,solid:true}];
 for(const v of paints.filter(f=>f.solid))fixtures.push({...v,y:-1,h:30,name:'325 Main storefront'});
 // One surveyed planted island, screened by trees in the public square.
 // 5cm of rise close to the border eases normal foot motion, rather than
 // hiding a curb-high discontinuity beneath the painted grass.
 const plazaGreen=(x,z)=>{
   const u=x-14.34,v=z+19.37,U=.943*u+.332*v,V=-.332*u+.943*v;
   return clamp(1-(U/10.22)**2-(V/6.40)**2,0,1);
 };
 const grade=(x,z)=>worldY(x,z)+plazaGreen(x,z)**.71*.189;
 const baseY=worldY;
 const lateralStreet=(x,z)=>Math.min(Math.abs(z-roadEdge(x,-1)),Math.abs(z-roadEdge(x,1)));
 const bounds=(x,z,p)=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1;
 function streetSolid(x,z,r=.17){
   for(const pp of buildings){
     const rr=pp[0];if(pointIn(x,z,rr)&&!pp.slice(1).some(b=>pointIn(x,z,b)))return true;
     if(rr.some((a,i)=>roadDist2(x,z,a,rr[(i+1)%rr.length])<r*r))return true;
   }
   return fixtures.some(p=>p.y<worldY(x,z)+1.8&&p.y+p.h>worldY(x,z)&&x>=p.x0-r&&x<=p.x1+r&&z>=p.z0-r&&z<=p.z1+r);
 }
 const platformFor=(x,z,deck)=>{
   if(!deck)return null;
   const q=siteWorld(x,z),p=projectTrack(deck.frame,deck.stop,q.x,q.z);
   const s=deck.nav.sample(p.d,deck.stop.side,p.x);
   if(!s.inBounds||p.x<s.minX+.165||p.x>s.maxX+.11)return null;
   if(!deck.nav.canStand(p.d,Math.min(p.x,s.maxX-.24),{side:deck.stop.side,radius:.16}))return null;
   return {...p,y:s.y,id:deck.stop.id,point:deck.frame.point(p.d,p.x,s.y),deck};
 };
 const fitStreet=(x,z)=>{
   const p=siteWorld(x,z);const {lon,lat}=unproject(p.x,p.z);
   return lon>=-71.098&&lon<=-71.064&&lat>=42.354&&lat<=42.372;
 };
 const deckY=lower;
 const facades=paints;
 return {stop,decks,rooms,streetPatch,deckY,lower,roadZ,roadEdge,lateralStreet,worldY:grade,baseY,plazaGreen,holes,gates:g,lifts,fixtures,buildings,roofs,
   platformFor,bounds,streetSolid,fitStreet,facades,other:companionStop(stop)};
}
