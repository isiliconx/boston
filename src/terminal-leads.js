import {Euler,Quaternion,Vector3} from 'three';
import leads from '../data/terminal-leads.json' with {type:'json'};
import {stationHalfLength} from './station-profiles.js';

const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));

// Follow one connected, mapped lead behind the outgoing berth. The pose
// belongs to the visual model, not the trip shape. There is no new stop,
// paid passenger trip, yard routing decision or live service assertion.
export function withTerminalLead(base){
 const path=base.path,stop=path.stops[0],track=leads.tracks[stop?.id];
 if(path.turnback){
  const {departure,stopId}=path.turnback,pcc=stopId==='70261';
  if(departure){
   base.terminalSingle=true;
   base.terminalJoin=base.returnSeam.stem;
   base.terminalTrackStart=base.fromNative(pcc?-135:-165);
   base.terminalSpeed=pcc?3.7:3.4;
  }else{
   const at=path.stops.at(-1).nativeD;
   base.terminalExitStart=base.returnSeam.stem;
   base.trackDrawEnd=base.fromNative(at+(pcc?217:196));
  }
 }
 if(!track)return base;
 const light=path.route.startsWith('Green')||path.route==='Mattapan',pcc=path.route==='Mattapan';
 const bowdoin=stop.id==='70038';
 // Loops and diverging storage legs use a single approach ribbon.
 // Medford/Tufts, on the other hand, has a parallel pair of tail tracks.
 const single=bowdoin||light&&stop.id!=='70512';
 const half=stationHalfLength(path.route,stop),diverge=stop.d-half-.5;
 // The Bowdoin tangent starts to turn before the end wall, beside
 // the unused two-car return. A late blend creates a 13 m kink.
 const join=diverge+(bowdoin?13:0);
 const anchor=base.point(join),vertices=track.points;
 let arclen=0,best=Infinity,at=0;
 const marks=[0];
 for(let i=1;i<vertices.length;i++){
  const [x,z]=vertices[i-1],dx=vertices[i][0]-x,dz=vertices[i][1]-z;
  const len=Math.hypot(dx,dz);
  const t=Math.min(1,Math.max(0,((anchor.x-x)*dx+(anchor.z-z)*dz)/(len*len)));
  const err=Math.hypot(anchor.x-x-t*dx,anchor.z-z-t*dz);
  if(err<best){best=err;at=arclen+len*t}
  arclen+=len;marks.push(arclen);
 }
 if(best>8||arclen-at<(light?89:bowdoin?105:180))return base;
 // Smooth the polyline and blend tangentially into the existing running
 // rail past the platform. Re-sample arc length after that transition,
 // so the car centres, wheels, sleepers and light advance together.
 const end=Math.floor(Math.min(arclen-at,(light?(pcc?132:161):bowdoin?200:290)-half));
 const travel=[],x=[],z=[];
 const read=(arr,v)=>{
  const i=Math.max(0,Math.min(arr.length-2,Math.floor(v)));
  return mix(arr[i],arr[i+1],v-i);
 };
 const sx=[],sz=[];
 let k=1;
 for(let j=0;j<=end+10;j++){
  const s=at+j;
  while(k<marks.length-1&&s>marks[k])k++;
  const t=(s-marks[k-1])/(marks[k]-marks[k-1]);
  sx.push(mix(vertices[k-1][0],vertices[k][0],t));
  sz.push(mix(vertices[k-1][1],vertices[k][1],t));
 }
 for(let j=0;j<=end;j++){
  const p=base.point(join-j);
  const ease=bowdoin?12:single?stop.id==='70106'?47:28:65,blend=smooth(j/ease);
  let xsum=0,zsum=0;
  const r=single?7:10;
  for(let s=1-r;s<r;s++){
   const m=Math.max(0,j+s),weight=(r-Math.abs(s))/(r*r);
   xsum+=sx[m]*weight;zsum+=sz[m]*weight;
  }
  x.push(mix(p.x,xsum,blend));z.push(mix(p.z,zsum,blend));
  travel.push(j===0?0:travel[j-1]+Math.hypot(x[j]-x[j-1],z[j]-z[j-1]));
 }
 const n=Math.floor(travel.at(-1)),xx=[],zz=[],angles=[],height=[],grade=[];
 const tunnel=path.sections[0].type==='tunnel',entryGrade=Math.tan(base.pitch(join));
 k=1;
 for(let j=0;j<=n;j++){
  while(k<travel.length-1&&j>travel[k])k++;
  const u=k-1+(j-travel[k-1])/(travel[k]-travel[k-1]);
  xx.push(read(x,u));zz.push(read(z,u));
  // No surveyed grade in the plan view. Retain the terrain fit outdoors,
  // smoothly flatten the underground lead rather than climb to a false portal.
  const d=Math.min(24,j);
  height.push(tunnel||single?anchor.y-entryGrade*d*(1-d/48):base.point(join-j).y);
 }
 const heading=base.yaw(join);
 for(let j=0;j<=n;j++){
  const a=Math.max(0,j-3),b=Math.min(n,j+3),t=smooth(j/5);
  const y=Math.atan2(xx[b]-xx[a],zz[b]-zz[a]);
  const last=angles.at(-1)??heading;
  const unwrapped=last+Math.atan2(Math.sin(y-last),Math.cos(y-last));
  angles.push(mix(heading,unwrapped,t));
  grade.push(mix(base.pitch(join),Math.atan2(height[a]-height[b],b-a),t));
 }
 const yaw=d=>d>=join?base.yaw(d):read(angles,join-d);
 const pitch=d=>d>=join?base.pitch(d):read(grade,join-d);
 const point=(d,off=0,h=0)=>{
  if(d>=join)return base.point(d,off,h);
  const u=join-d,a=yaw(d);
  return new Vector3(read(xx,u)+Math.cos(a)*off,read(height,u)+h,read(zz,u)-Math.sin(a)*off);
 };
 const frame=d=>{
  if(d>=join)return base(d);
  const a=yaw(d),g=pitch(d);
  return {position:point(d),quaternion:new Quaternion().setFromEuler(new Euler(g,a,0,'YXZ')),
   yaw:a,pitch:g,spacing:base.spacing(d)};
 };
 return Object.assign(frame,base,{yaw,pitch,point,curve:d=>(yaw(d+5)-yaw(d-5))/10,
  terminalTrackStart:join-n,terminalJoin:diverge,terminalSingle:single,
  terminalSpeed:bowdoin?4.1:pcc?3.7:stop.id==='70160'?4.7:stop.id==='70106'?4.9:undefined});
}

// Non-revenue track is outside GTFS, but it still needs a cleared swath
// in the terrain. Keep that swath out of station lookup and GTFS distance.
export function surfaceSections(path,frame){
 const sections=path?.sections??[],first=sections[0];
 if(path?.turnback&&!path.turnback.departure&&frame?.trackDrawEnd>path.length){
  return [...sections,{...sections.at(-1),start:path.length,end:frame.trackDrawEnd,lead:true,single:true}];
 }
 if(!first||!['street','surface'].includes(first.type)||
    !(frame?.terminalTrackStart<first.start))return sections;
 return [{...first,start:frame.terminalTrackStart,end:first.start,
  lead:true,single:frame.terminalSingle},...sections];
}
