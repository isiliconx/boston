import * as T from 'three';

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
function surveyMaterial(base,texture,region,edges,padding,strength,fade){
 const material=base.clone();
 material.onBeforeCompile=s=>{
  s.uniforms.surveyMap={value:texture};s.uniforms.surveyRegion=region;s.uniforms.surveyEdges=edges;
  s.uniforms.surveyPadding={value:padding};s.uniforms.surveyStrength=fade;
  s.vertexShader=vertex+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nsurveyPosition = (modelMatrix*vec4(position,1.)).xz;');
  s.fragmentShader=fragment+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 surveyCell=(surveyPosition-surveyRegion.xy)/surveyRegion.z;
   vec4 onEdge=vec4(surveyCell,vec2(1.)-surveyCell);
   vec4 edgeWeights=mix(smoothstep(vec4(-.017),vec4(.055),onEdge),vec4(1.),
    surveyEdges*smoothstep(vec4(-.021),vec4(-.004),onEdge));
   vec2 orthoUV=(surveyCell+surveyPadding)/(1.+2.*surveyPadding);
   vec3 surveyColor=texture2D(surveyMap,clamp(orthoUV,vec2(.007),vec2(.993))).rgb;
   vec3 recovered=pow(max(surveyColor,vec3(.001)),vec3(.94))*1.08;
   float amount=${strength.toFixed(3)}*surveyStrength*edgeWeights.x*edgeWeights.y*edgeWeights.z*edgeWeights.w;
   diffuseColor.rgb=mix(diffuseColor.rgb,recovered,amount);
  `);
 };
 material.customProgramCacheKey=()=>`city-survey-${strength}`;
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
export function createGround(buffer,reuseGround=null){
 const pack=readGroundPack(buffer);
 const live=new Map();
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
     state.result=null;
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
   if(!bytes)return;
   const shared=live.get(key);
   if(shared){
    shared.groups.add(tile);if(shared.result)shared.install(tile);
    return ()=>shared.groups.delete(tile);
   }
   const groups=new Set([tile]);
   const region={value:new T.Vector3(ix*pack.size,iz*pack.size,pack.size)};
   const edges={value:new T.Vector4(...[[ix-1,iz],[ix,iz-1],[ix+1,iz],[ix,iz+1]].map(v=>Number(pack.tiles.has(v.join(',')))))};
   const fade={value:0};
   const state={groups,fade,result:null,materials:new Map(),
    install(g){
     for(const mesh of g.children){
      const kind=mesh.userData.cityMaterial,strength=strengths[kind];
      if(!strength||mesh.material.userData.survey)continue;
      if(!state.materials.has(kind)){
       const m=surveyMaterial(mesh.material,state.result,region,edges,pack.padding/pack.size,strength,fade);
       m.userData.survey=true;state.materials.set(kind,m);
      }
      mesh.material=state.materials.get(kind);
     }
    },
    dispose(){
     for(const m of state.materials.values())m.dispose();
     if(state.result){releaseTexture(state.result);state.result=null;}
    }
   };
   live.set(key,state);
   if(carried.has(key)){
    state.result=carried.get(key);carried.delete(key);state.appeared=performance.now()-330;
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
     for(const group of groups)state.install(group);
     loaded++;
    }).catch(()=>{failed++}).finally(()=>{inFlight--});
   };
   if(inFlight<5)load();
   return ()=>groups.delete(tile);
  },
  update(now){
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
  },
  stats(){return {surveyAvailable:pack?.tiles.size??0,surveyVisible:[...live.values()].filter(s=>s.result).length,surveyLoaded:loaded,surveyFailed:failed,surveyReused:reused,surveyCarry:carried.size,surveyCanopyTiles:pack?.canopy.size??0}}
 };
}
