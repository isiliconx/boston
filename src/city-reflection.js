import * as T from 'three';
import {MeshBatch,polygon,boundsOf,unpack,Y} from './city-geometry.js';
import {hash} from './city-materials.js';
import {createShore} from './city-shore.js';
import {reflectRiverTowers,RIVER_TOWER_IDS} from './city-river-towers.js';

// This pass contains only a batched GIS silhouette. It never renders the
// main scene recursively (no trains, particles, shadows or post-processing).
const GLASS_PALETTE=[0x917b6d,0x977e74,0xbbb3a4,0x7195ad,0xa5a395,0x8a928f,0x696960];
const REFLECT_PLANE=new T.Vector3(0,1,0);
const TEMP={
 world:new T.Vector3(),direction:new T.Vector3(),orientation:new T.Quaternion(),look:new T.Vector3(),color:new T.Color(),
};
function hull(batch,rings,y,top,base,id,spacing=3.1){
 const p=rings[0],stories=Math.max(1,Math.round((top-y)/3.8));
 polygon(batch,[p],top,base.clone().multiplyScalar(1.18),.001);
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(l<.25)continue;
  const normal=[dz/l,0,-dx/l];
  const c=base.clone().multiplyScalar(.72+.22*Math.abs(.58*normal[0]-.82*normal[2]));
  const cols=Math.max(1,Math.round(l/spacing)),u=2+Math.floor(hash(i,id)*256),v=2+Math.floor(hash(id,i+213)*154);
  batch.quad([b[0],y,b[1]],[a[0],y,a[1]],[a[0],top,a[1]],[b[0],top,b[1]],normal,[[u,v],[u+cols,v],[u+cols,v+stories],[u,v+stories]],c);
 }
}
export function createReflection(data,ground,resource,sourceScene,path,frame,shoreRoot){
 const projection=new T.PerspectiveCamera();
 const caster=new T.Scene();
 const shores=createShore(data,ground,shoreRoot,caster);
 const fill=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
 const frameLight={value:1},frameNight={value:0},reflection={value:null},reflectionMatrix={value:new T.Matrix4()},enabled={value:0};
 let framebuffer=null, built=false, ticking=false,last=-Infinity, previous=new T.Vector3(Infinity,0,0);
 let quality='medium',night=0,wet=0,draws=0,eyeAllowed=false,lastTriangles=0,lastCalls=0;
 const previousOrientation=new T.Quaternion();
 let previousNight=NaN,previousWet=NaN;
 const sun=new T.Vector3(.6,.65,.4).normalize();
 const sunUniform={value:sun},sunStrength={value:.7},sunTint={value:new T.Color(0xffe6c8)};
 fill.onBeforeCompile=s=>{
  s.uniforms.cityFrameLight=frameLight;s.uniforms.cityFrameNight=frameNight;
  s.vertexShader='varying vec2 cityMirrorPane;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cityMirrorPane=uv;');
  s.fragmentShader='uniform float cityFrameLight;\nuniform float cityFrameNight;\nvarying vec2 cityMirrorPane;\n'+s.fragmentShader.replace(
   '#include <color_fragment>',`#include <color_fragment>
   diffuseColor.rgb *= cityFrameLight;
   if(cityFrameNight>.02 && cityMirrorPane.x>1.25){
    vec2 tile=floor(cityMirrorPane),inPane=abs(fract(cityMirrorPane)-.5);
    float rand=fract(sin(dot(tile,vec2(16.389,55.112)))*14241.253);
    vec2 dx=fwidth(cityMirrorPane);
    float blur=clamp(max(dx.x,dx.y)-.12,0.0,1.0);
    float glass=1.0-max(smoothstep(.20,.31,inPane.x),smoothstep(.23,.37,inPane.y));
    float row=fract(sin(dot(vec2(tile.y,fract(cityMirrorPane.x*.004)),vec2(41.1,99.8)))*3861.19);
    float lit=mix(glass*smoothstep(.69,1.02,.66*rand+.49*row),.053+.033*row,blur);
    vec3 warm=mix(vec3(.65,.43,.28),vec3(.53,.65,.83),smoothstep(.57,.87,rand));
    diffuseColor.rgb+=warm*lit*cityFrameNight*.57;
   }`);
 };
 function build(){
  const span=data.tileSize,scale=data.scale,batches=new Map();
  for(const [key,tile] of Object.entries(data.tiles)){
   const [i,j]=key.split(',').map(Number),ix=i*span,iz=j*span;
   if(!tile.b||ix< -6400||ix>4300||iz< -4200||iz>3500)continue;
   const index=Math.floor(i/4)+','+Math.floor(j/4);
   for(const [h,style,known,id,co] of tile.b){
    if(h/scale<8.5||RIVER_TOWER_IDS.has(id))continue;
    const poly=unpack(co.slice(0,1),scale);
    if(!poly[0]?.length)continue;
    const b=boundsOf(poly[0]),x=ix+(b[0]+b[2])*.5,z=iz+(b[1]+b[3])*.5,A=(b[2]-b[0])*(b[3]-b[1]);
    if(h/scale<22&&A<280)continue;
    const y=Math.max(Y.water-.07,ground(x,z));if(y+h/scale<1.7)continue;
    if(!batches.has(index))batches.set(index,new MeshBatch());
    const packed=poly.map(r=>r.filter((_,i)=>r.length<12||i%2===0).map(([X,Z])=>[ix+X,iz+Z]));
    hull(batches.get(index),packed,y,y+h/scale,new T.Color(GLASS_PALETTE[style]??GLASS_PALETTE[2]).multiplyScalar(.76+.30*hash(id,i)),id);
   }
  }
  reflectRiverTowers(data,ground,(key,rings,y,top,tint,id,spacing)=>{
   const [i,j]=key.split(',').map(Number),idx=Math.floor(i/4)+','+Math.floor(j/4);
   if(!batches.has(idx))batches.set(idx,new MeshBatch());
   hull(batches.get(idx),rings,y,top,tint,id,spacing);
  });
  for(const batch of batches.values())if(batch.size)caster.add(new T.Mesh(batch.geometry(),fill));
  const bridge=path?.route==='Red'&&path.sections.find(s=>s.type==='bridge'&&s.end-s.start>325);
  if(bridge&&frame){
   const deck=new MeshBatch(),stone=new T.Color(0x5e6060),steel=new T.Color(0x434746);
   for(let d=bridge.start;d<bridge.end;d+=22){
    const end=Math.min(d+22,bridge.end),fa=frame(d),fb=frame(end);
    const corner=(f,x,y)=>new T.Vector3(x-f.spacing*.5,y,0).applyQuaternion(f.quaternion).add(f.position).toArray();
    for(const side of [-1,1]){
     const x=side*(side===1?13.8:10.3);
     deck.quad(corner(fa,x,-1.7),corner(fb,x,-1.7),corner(fb,x,-.25),corner(fa,x,-.25),[side,0,0],null,steel);
    }
    if(Math.floor((d-bridge.start)/22)%3===1){
     const at=frame((d+end)*.5),mat=stone.clone().multiplyScalar(.91+.10*Math.sin(d));
     for(const side of [-1,1]){
      const x=side*(side===1?12.9:9.5);
      const a=corner(fa,x,Y.water-fa.position.y-.05),b=corner(fb,x,Y.water-fb.position.y-.05);
      const h=a.map((v,i)=>i===1?v:(v+at.position.getComponent(i))*.5),j=b.map((v,i)=>i===1?v:(v+at.position.getComponent(i))*.5);
      deck.quad(h,j,corner(fb,x,-1.48),corner(fa,x,-1.48),[side,0,0],null,mat);
     }
    }
   }
   if(deck.size)caster.add(new T.Mesh(deck.geometry(),fill));
  }
  built=true;
 }
 function moveLight(){
  const day=sourceScene.children.find(x=>x.isDirectionalLight);
  if(day){
   sun.copy(day.position).sub(day.target.position).normalize();
   sunStrength.value=Math.min(1.2,day.intensity*.55)*(1-.41*wet);
   sunTint.value.copy(day.color).lerp(new T.Color(0xfff4e4),.25);
  }
 }
 function update(p,q,n,w,hidden){
  quality=q;night=n;wet=w;resource.surfaceDetail.value=Number(q!=='low');moveLight();shores.update(night,!hidden);
  const sky=sourceScene.userData.citySky;
  resource.skyMap.value=sky?.panorama.value??null;resource.skyEnabled.value=Number(!!resource.skyMap.value);
  resource.skyHaze.value.copy(sky?.haze.value??resource.skyHaze.value);
  resource.skyWeather.value=sky?.weather.value??0;
  resource.skyTwilight.value=sky?.twilight.value??0;
  frameLight.value=(.63-.19*w)*(1-.965*n);frameNight.value=n*(1-.36*w);
  // The Charles and the harbor fill most exposed water views. Suburban
  // ponds do not pay for, or incorrectly receive, the downtown probe.
  const charles=p.x> -6800&&p.x< -130&&p.z> -2320&&p.z< 850;
  const harbor=p.x> -150&&p.x< 5100&&p.z> -3650&&p.z< 2400;
  eyeAllowed=q!=='low'&&!hidden&&(charles||harbor)&&p.y>Y.water+.6;
  if(!eyeAllowed)enabled.value=0;
 }
 function before(renderer,scene,camera){
  if(!eyeAllowed||ticking||!camera?.isPerspectiveCamera)return;
  const p=TEMP.world.setFromMatrixPosition(camera.matrixWorld);
  if(p.y<Y.water+.25)return;
  const now=performance.now(),wait=quality==='high'?95:160;
  const change=previous.distanceToSquared(p);camera.getWorldQuaternion(TEMP.orientation);
  if(now-last<wait&&change<324)return;
  if(change<.00001&&1-Math.abs(previousOrientation.dot(TEMP.orientation))<.000001&&previousNight===night&&previousWet===wet&&enabled.value===1)return;
  if(!built)build();
  if(!framebuffer){
   framebuffer=new T.WebGLRenderTarget(416,240,{depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
   framebuffer.texture.generateMipmaps=false;framebuffer.texture.name='City shore reflection · GIS proxy';
   reflection.value=framebuffer.texture;
  }
  previous.copy(p);previousOrientation.copy(TEMP.orientation);previousNight=night;previousWet=wet;
  projection.position.copy(p);projection.position.y=2*Y.water-p.y;
  camera.getWorldQuaternion(TEMP.orientation);camera.getWorldDirection(TEMP.direction).reflect(REFLECT_PLANE);
  projection.up.set(0,1,0).applyQuaternion(TEMP.orientation).reflect(REFLECT_PLANE);
  projection.lookAt(TEMP.look.copy(projection.position).add(TEMP.direction));
  projection.updateMatrixWorld(true);projection.projectionMatrix.copy(camera.projectionMatrix);
  reflectionMatrix.value.multiplyMatrices(projection.projectionMatrix,projection.matrixWorldInverse);
  const matrix=reflectionMatrix.value,near=matrix.elements.every(Number.isFinite);
  if(!near)return;
  const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
  const alpha=renderer.getClearAlpha(),color=renderer.getClearColor(TEMP.color).clone();
  const xr=renderer.xr.enabled,auto=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate;
  const info={...renderer.info.render};
  ticking=true;
  try{
   renderer.xr.enabled=false;renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(framebuffer);renderer.setClearColor(0x000000,0);
   renderer.state.buffers.depth.setMask(true);
   renderer.render(caster,projection);
   const count=renderer.info.render;
   lastTriangles=count.triangles-(renderer.info.autoReset?0:info.triangles);
   lastCalls=count.calls-(renderer.info.autoReset?0:info.calls);
   enabled.value=1;last=now;draws++;
  }finally{
   renderer.setRenderTarget(target,face,mip);renderer.setClearColor(color,alpha);
   renderer.xr.enabled=xr;renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadow;
   Object.assign(renderer.info.render,info);
   if(camera.viewport)renderer.state.viewport(camera.viewport);
   ticking=false;
  }
 }
 Object.assign(resource,{reflection,reflectionMatrix,reflectionEnabled:enabled,sunUniform,sunStrength,sunTint});
 return {update,before,attach(scene){sourceScene=scene},stats:()=>({reflectionRenders:draws,reflectionTriangles:lastTriangles,reflectionCalls:lastCalls}),dispose(){
  framebuffer?.dispose();shores.dispose();for(const mesh of caster.children)mesh.geometry.dispose();
  caster.clear();fill.dispose();
 }};
}
