import * as T from 'three';
import {platformBasis} from './continuous-view.js';

const forward=new T.Vector3(0,0,1);
export function outdoorSeam(state,frame){
 const base=platformBasis(frame,state.connection.start),q=state.connection.start;
 const s=q.run?.length??0,p=state.hall.profile;
 if(p.paid||!p.surface)return null;
 const normal=forward.clone().transformDirection(base);
 const at=new T.Vector3(0,p.floor(s),-s).applyMatrix4(base);
 const close=new T.Plane().setFromNormalAndCoplanarPoint(normal,at);
 const lateral=new T.Vector3(1,0,0).transformDirection(base);
 const half=Math.min(2.25,p.half+.38);
 const makeSides=(half)=>[-1,1].map(side=>new T.Plane().setFromNormalAndCoplanarPoint(lateral.clone().multiplyScalar(-side),
   new T.Vector3(side*half,0,-s).applyMatrix4(base)));
 const sidePlanes=q.face?makeSides(half):[];
 const narrow=q.face?makeSides(Math.min(1.16,q.width*.50+.026)):[];
 const far=close.clone().negate();
 return {state,out:base,into:base.clone().invert(),rotation:new T.Quaternion().setFromRotationMatrix(base),close,far,sidePlanes,narrow};
}

export function composeDepthSections(renderer,eye,near,staging,{before,fromPlanes,toPlanes}){
 const previous=renderer.clippingPlanes,save=renderer.autoClear,local=renderer.localClippingEnabled;
 const shadow=renderer.shadowMap,active=shadow.autoUpdate,needs=shadow.needsUpdate;
 const oldBG=staging.background,oldFog=staging.fog,oldEnv=staging.environment,oldEnvIntensity=staging.environmentIntensity;
 let reset;
 try{
  staging.background=null;staging.fog=near.fog;staging.environment=near.environment;
  staging.environmentIntensity=near.environmentIntensity;
  renderer.autoClear=true;renderer.clippingPlanes=fromPlanes;
  reset=before?.();
  renderer.render(near,eye);
  reset?.();reset=null;
  renderer.autoClear=false;renderer.clippingPlanes=toPlanes;
  shadow.autoUpdate=false;shadow.needsUpdate=false;
  renderer.render(staging,eye);
 }finally{
  reset?.();
  staging.background=oldBG;staging.fog=oldFog;staging.environment=oldEnv;staging.environmentIntensity=oldEnvIntensity;
  renderer.clippingPlanes=previous;renderer.localClippingEnabled=local;renderer.autoClear=save;
  shadow.autoUpdate=active;shadow.needsUpdate=needs;
 }
}
export function drawOutdoorSeam(renderer,eye,near,staging,connection){
 const scoped=connection.sidePlanes.length>0;
 const narrow=[connection.close,...connection.narrow.map(p=>p.clone().negate())];
 const before=scoped?()=>{
  const edited=new Map();
  renderer.localClippingEnabled=true;
  const from=connection.state.from.stop;
  const restore=()=>{for(const [m,[planes,intersection]] of edited){m.clippingPlanes=planes;m.clipIntersection=intersection}};
  try{
   for(const station of near.children){
    if(station.userData.station?.id!==from.id)continue;
    station.traverseVisible(o=>{
     if(!o.material)return;
     for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(edited.has(m)||m.clippingPlanes?.length||m.isShaderMaterial)continue;
      edited.set(m,[m.clippingPlanes,m.clipIntersection]);
      m.clippingPlanes=narrow;m.clipIntersection=true;
     }
    });
   }
  }catch(error){restore();throw error}
  return restore;
 }:null;
 composeDepthSections(renderer,eye,near,staging,{before,fromPlanes:scoped?[]:[connection.close],
  toPlanes:[connection.far,...connection.sidePlanes]});
}
