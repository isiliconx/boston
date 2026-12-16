import * as T from 'three';
import {EARTH_COLOR,EARTH_UNIFORMS,earthMaskTexture,earthNoiseTexture,groundClassification,earthClimate,bindEarthSurface} from './city-earth.js';
import {groundCover} from '../assets/city/ground-cover.js';
import {canopyCells} from '../assets/city/woodland-data.js';

// HWO1: tile size and padding in metres, count, then records [ix,iz,WebP byte count,WebP].
export function readGroundPack(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<12)return null;
 const view=new DataView(buffer);
 if(view.getUint32(0)!==0x48574f31)return null;
 const size=view.getUint16(4,true),padding=view.getUint16(6,true),count=view.getUint32(8,true),tiles=new Map(),canopy=new Map();
 if(size!==384||padding>size*.1||count>4000)return null;
 let at=12;
 for(let i=0;i<count;i++){
  if(at+8>view.byteLength)return null;
  const x=view.getInt16(at,true),z=view.getInt16(at+2,true),n=view.getUint32(at+4,true);
  if(n<20||at+8+n>view.byteLength)return null;
  tiles.set(x+','+z,new Uint8Array(buffer,at+8,n));at+=8+n;
 }
 if(at+6<=view.byteLength&&view.getUint32(at)===0x48575431){
  const entries=view.getUint16(at+4,true);
  at+=6;
  for(let i=0;i<entries&&at+6<=view.byteLength;i++){
   const key=view.getInt16(at,true)+','+view.getInt16(at+2,true),n=view.getUint16(at+4,true);at+=6;
   if(at+n*6>view.byteLength)break;
   canopy.set(key,[at,n]);at+=n*6;
  }
 }
 return {size,padding,tiles,canopy,view};
}
const strengths={ground:.92,grass:.70,paving:.31,roof:.37};
const vertex='varying vec2 surveyPosition;\n';
const fragment=`varying vec2 surveyPosition;
uniform sampler2D surveyMap;
uniform vec4 surveyEdges;
uniform vec3 surveyRegion;
uniform float surveyPadding;
uniform float surveyStrength;
`;
function surveyMaterial(base,texture,region,edges,padding,strength,fade,earth=null,streetFinish=null){
 const material=base.clone();
 if(earth){
  material.map=null;material.bumpMap=null;
  material.roughness=.98;material.metalness=0;
  material.envMapIntensity=.33;
 }
 material.onBeforeCompile=s=>{
  s.uniforms.surveyMap=texture;s.uniforms.surveyRegion=region;s.uniforms.surveyEdges=edges;
  s.uniforms.surveyPadding={value:padding};s.uniforms.surveyStrength=fade;
  if(earth){
   s.uniforms.earthMask={value:earth.mask};bindEarthSurface(s,earth.detail,earth.climate);
   s.uniforms.earthOrigin=earth.origin;s.uniforms.earthPark={value:Number(earth.park)};
  }
  s.vertexShader=vertex+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nsurveyPosition = (modelMatrix*vec4(position,1.)).xz;');
  s.fragmentShader=fragment+(earth?EARTH_UNIFORMS+'uniform float earthPark;\n':'')+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 surveyCell=(surveyPosition-surveyRegion.xy)/surveyRegion.z;
   vec4 onEdge=vec4(surveyCell,vec2(1.)-surveyCell);
   vec4 edgeWeights=mix(smoothstep(vec4(-.017),vec4(.055),onEdge),vec4(1.),
    surveyEdges*smoothstep(vec4(-.021),vec4(-.004),onEdge));
   vec2 orthoUV=(surveyCell+surveyPadding)/(1.+2.*surveyPadding);
   vec3 surveyColor=texture2D(surveyMap,clamp(orthoUV,vec2(.007),vec2(.993))).rgb;
   float surveyEdge=edgeWeights.x*edgeWeights.y*edgeWeights.z*edgeWeights.w;
   ${earth?'vec2 eUV=((surveyPosition-earthOrigin)/6.+vec2(1.))/66.;'+EARTH_COLOR:`
    vec3 recovered=pow(max(surveyColor,vec3(.001)),vec3(.94))*1.08;
    float amount=${strength.toFixed(3)}*surveyStrength*surveyEdge;
    diffuseColor.rgb=mix(diffuseColor.rgb,recovered,amount);
   `}
  `);
 };
 material.customProgramCacheKey=()=>earth?'city-mapped-earth-r8':`city-survey-${strength}`;
 if(base.userData.streetFinishKind)streetFinish?.apply(material,base.userData.streetFinishKind);
 return material;
}
function decode(bytes){
 const blob=new Blob([bytes],{type:'image/webp'});
 if(typeof createImageBitmap==='function')return createImageBitmap(blob,{colorSpaceConversion:'none'});
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(blob),i=new Image();
  i.onload=()=>{URL.revokeObjectURL(url);resolve(i)};
  i.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Invalid survey WebP'))};i.src=url;
 });
}
function releaseTexture(texture){
 texture.image?.close?.();
 texture.dispose();
}
export function createGround(buffer,reuseGround=null,streetFinish=null){
 const pack=readGroundPack(buffer);
 const live=new Map();
 // A non-imagery tile can have a land-cover classification of its own.
 const fallback=new T.DataTexture(new Uint8Array([88,83,73,255]),1,1);
 fallback.colorSpace=T.SRGBColorSpace;fallback.needsUpdate=true;
 const earthDetail=earthNoiseTexture(),climate={value:new T.Vector3()};
 const carried=reuseGround?.claim?.(pack?buffer:null)??new Map();
 let carryStart=null,inFlight=0,loaded=0,failed=0,reused=0;
 return {
  hasReady(key){return carried.has(key)||!!live.get(key)?.result},
  takeGround(eye){
   if(!pack)return null;
   const pool=new Map(carried);carried.clear();
   for(const [key,state] of live)if(state.result)pool.set(key,state.result);
   const keys=[...pool.keys()];
   if(Number.isFinite(eye?.x)&&Number.isFinite(eye?.z)){
    const distance=k=>{
     const [x,z]=k.split(',').map(Number);
     return ((x+.5)*pack.size-eye.x)**2+((z+.5)*pack.size-eye.z)**2;
    };
    keys.sort((a,b)=>distance(a)-distance(b));
   }
   let retained=new Map(keys.slice(0,16).map(k=>[k,pool.get(k)]));
   for(const [k,texture] of pool){
    const state=live.get(k);
    if(state?.result===texture){
     state.result=null;state.survey.value=fallback;
     for(const m of state.materials.values())m.dispose();
     state.materials.clear();
    }
    if(!retained.has(k))releaseTexture(texture);
   }
   const token={
    claim(candidate){
     if(candidate!==buffer){token.dispose();return new Map()}
     const result=retained;retained=new Map();return result;
    },
    dispose(){for(const t of retained.values())releaseTexture(t);retained.clear()}
   };
   return token;
  },
  groundClass(ix,iz,x,z){return groundClassification(groundCover,canopyCells,ix,iz,x,z)},
  surveyTrees(key){
   const range=pack?.canopy.get(key);
   if(!range)return;
   const {view}=pack,points=[];
   let [at,n]=range;
   for(let i=0;i<n;i++,at+=6)points.push([
    view.getUint16(at,true)*.25,view.getUint16(at+2,true)*.25,view.getUint8(at+4)*.20,view.getUint8(at+5)*.125
   ]);
   return points;
  },
  bind(tile,ix,iz){
   const key=ix+','+iz,bytes=pack?.tiles.get(key);
   const shared=live.get(key);
   if(shared){
    shared.groups.add(tile);shared.install(tile);
    return ()=>shared.groups.delete(tile);
   }
   const groups=new Set([tile]);
   const size=pack?.size??384;
   const region={value:new T.Vector3(ix*size,iz*size,size)};
   const edges={value:new T.Vector4(...[[ix-1,iz],[ix,iz-1],[ix+1,iz],[ix,iz+1]].map(v=>Number(pack?.tiles.has(v.join(','))??0)))};
   const fade={value:0},survey={value:fallback},origin={value:new T.Vector2(ix*size,iz*size)};
   const state={groups,fade,survey,result:null,earth:null,materials:new Map(),
    install(g){
     for(const mesh of g.children){
      const kind=mesh.userData.cityMaterial,strength=strengths[kind];
      const natural=kind==='ground'||kind==='grass';
      if(!strength||mesh.material.userData.survey||(!natural&&!state.result))continue;
      if(!state.materials.has(kind)){
       if(natural&&!state.earth)state.earth=earthMaskTexture(groundCover,canopyCells,ix,iz);
       const earth=natural?{mask:state.earth,detail:earthDetail,origin,park:kind==='grass',climate}:null;
       const m=surveyMaterial(mesh.material,survey,region,edges,(pack?.padding??0)/size,strength,fade,earth,streetFinish);
       m.userData.survey=true;state.materials.set(kind,m);
      }
      mesh.material=state.materials.get(kind);
     }
    },
    dispose(){
     for(const m of state.materials.values())m.dispose();
     state.earth?.dispose();
     if(state.result){releaseTexture(state.result);state.result=null;}
    }
   };
   live.set(key,state);
   state.install(tile);
   if(!bytes)return ()=>groups.delete(tile);
   if(carried.has(key)){
    state.result=carried.get(key);state.survey.value=state.result;carried.delete(key);state.appeared=performance.now()-330;
    fade.value=1;state.install(tile);loaded++;reused++;
    return ()=>groups.delete(tile);
   }
   const load=state.load=()=>{
    state.load=null;inFlight++;
    decode(bytes).then(image=>{
     if(!groups.size||live.get(key)!==state){image.close?.();return}
     const map=state.result=new T.Texture(image);
     map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
     map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
     state.survey.value=map;
     for(const group of groups)state.install(group);
     loaded++;
    }).catch(()=>{failed++}).finally(()=>{inFlight--});
   };
   if(inFlight<5)load();
   return ()=>groups.delete(tile);
  },
  update(now,ordinal,wet=0){
   const {dormancy,litter}=earthClimate(ordinal);
   climate.value.set(dormancy,litter,wet);
   if(carried.size){
    carryStart??=now;
    if(now-carryStart>2600){for(const t of carried.values())releaseTexture(t);carried.clear()}
   }
   for(const [key,state] of live){
    if(!state.groups.size){state.dispose();live.delete(key);continue}
    if(state.load&&inFlight<5)state.load();
    if(state.result){
     state.appeared??=now;
     state.fade.value=Math.max(0,Math.min(1,(now-state.appeared)/330));
    }
   }
  },
  dispose(){
   for(const g of live.values())g.dispose();live.clear();
   for(const t of carried.values())releaseTexture(t);carried.clear();
   fallback.dispose();earthDetail.dispose();
  },
  stats(){return {surveyAvailable:pack?.tiles.size??0,surveyVisible:[...live.values()].filter(s=>s.result).length,surveyLoaded:loaded,surveyFailed:failed,surveyReused:reused,surveyCarry:carried.size,surveyCanopyTiles:pack?.canopy.size??0}}
 };
}
