import * as T from 'three';
import {makeStateFittedRail,stateRailSide} from './state-rail-registration.js';
import {insideStreetPolygon} from './street-navigation.js';

// Input source chainage still addresses the existing alignments and live
// feeds. Output chainage addresses the registered 3-D rail used for movement.
// Replacing the two with one number would move stops and distort speed.
export function makeStateMetricStudy(source,id){
 const fitted=makeStateFittedRail(source,id);
 if(!fitted.placed)throw Error('State fitted approach cannot meet inherited grade constraints: '+id);
 const step=.5,border=240,start=-border,end=Math.ceil(source.lengthMeters/step)*step+border;
 const n=Math.round((end-start)/step)+1,arc=new Float64Array(n),zero=Math.round(-start/step);
 let previous=fitted.point(start);
 for(let i=1;i<n;i++){
  const p=fitted.point(start+i*step);
  arc[i]=arc[i-1]+Math.max(.00001,p.distanceTo(previous));previous=p;
 }
 const origin=arc[zero];
 const fromSource=d=>{
  const u=(d-start)/step,i=Math.min(n-2,Math.max(0,Math.floor(u)));
  return arc[i]+(arc[i+1]-arc[i])*(u-i)-origin;
 };
 const toSource=d=>{
  const target=d+origin;let a=0,b=n-1;
  while(b-a>1){const m=(a+b)>>>1;if(arc[m]>target)b=m;else a=m;}
  return start+(a+(target-arc[a])/(arc[b]-arc[a]))*step;
 };
 const fromNative=d=>fromSource(source.fromNative?.(d)??d),toNative=d=>source.toNative?.(toSource(d))??toSource(d);
 const point=(d,x=0,y=0)=>fitted.point(toSource(d),x,y);
 const yaw=d=>fitted.yaw(toSource(d)),pitch=d=>fitted.pitch(toSource(d)),spacing=d=>source.spacing(toSource(d));
 const frame=d=>{const a=yaw(d),b=pitch(d);return {position:point(d),yaw:a,pitch:b,spacing:spacing(d),quaternion:new T.Quaternion().setFromEuler(new T.Euler(b,a,0,'YXZ'))};};
 const curve=d=>{
  const w=yaw(d+2)-yaw(d-2);
  return Math.atan2(Math.sin(w),Math.cos(w))/4;
 };
 const length=fromSource(source.lengthMeters),stateBerth=fromSource(fitted.berth);
 const mapSection=s=>({...s,start:fromSource(s.start),end:fromSource(s.end)});
 const station=source.path.stops.find(s=>s.id===id),tangent=point(stateBerth+.33).sub(point(stateBerth-.33));
 const side=stateRailSide(id,Math.sign(fitted.registration.axis===0?tangent.x:tangent.z));
 // Derive the true centerline-to-platform envelope independently of the
 // rough OpenStreetMap way/polygon survey. Do not enable service when it
 // leaves incompatible gaps; for Blue the outbound photos are decisive.
 const offsets=[];
 for(let x=-5;x<5.001;x+=.035)if(insideStreetPolygon([point(stateBerth,x).x,point(stateBerth,x).z],fitted.registration.platform))offsets.push(x);
 const shore=Object.freeze({min:offsets[0]??null,max:offsets.at(-1)??null});
 const deployable=Boolean(offsets.length)&&((side===-1&&shore.min<-1.76&&shore.max<-.80)||(side===1&&shore.min>.80&&shore.max>1.76));
 const path={...source.path,length,sections:source.path.sections.map(mapSection),
  stops:source.path.stops.map(s=>s===station?{...s,side,d:stateBerth}:{...s,d:fromSource(s.d)})};
 Object.assign(frame,{point,yaw,pitch,spacing,curve,path,lengthMeters:length,fromNative,toNative,fromSource,toSource,
  registration:fitted.registration,entranceRange:fitted.entranceRange.map(fromSource),shore,deployable,section:'unregistered circulation study only'});
 if(source.trackSections)frame.trackSections=source.trackSections.map(mapSection);
 for(const k of ['trackStart','trackEnd','trackDrawStart','trackDrawEnd','terminalExitStart','terminalTrackStart','terminalJoin']){
  if(Number.isFinite(source[k]))frame[k]=fromSource(source[k]);
 }
 for(const k of ['throughId','terminalSingle','terminalSpeed'])if(source[k]!=null)frame[k]=source[k];
 if(source.returnSeam)frame.returnSeam={spur:fromSource(source.returnSeam.spur),stem:fromSource(source.returnSeam.stem)};
 return frame;
}

export function stateMetricGeometryAudit(frame,original){
 const {registration:r,entranceRange:[from,to]}=frame;
 const max={nearBerthStepError:0,yawRate:0,addedYawRate:0,neighborOffset:0,edgeGrade:0,berth:frame.path.stops.find(s=>s.id===r.id).d};
 for(let d=from-115;d<to+115;d+=.5){
  const p=frame.point(d),q=frame.point(d+.5),near=d>max.berth-79&&d<max.berth+79;
  if(near)max.nearBerthStepError=Math.max(max.nearBerthStepError,Math.abs(p.distanceTo(q)-.5));
  const a=frame.curve(d),b=original.curve(frame.toSource(d)),g=Math.tan(frame.pitch(d));
  max.yawRate=Math.max(max.yawRate,Math.abs(a));
  max.addedYawRate=Math.max(max.addedYawRate,Math.abs(a)-Math.abs(b));
  if(near)max.edgeGrade=Math.max(max.edgeGrade,Math.abs(g));
 }
 for(const s of original.path.stops)if(s.id!==r.id)max.neighborOffset=Math.max(max.neighborOffset,original.point(s.d).distanceTo(frame.point(frame.fromSource(s.d))));
 return max;
}
