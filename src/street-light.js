import {streetContact} from './street-contact.js';
import * as T from 'three';
import {roofSurvey,skyAccess,solarShelter} from './street-horizon.js';
import {photoLayer} from './materials.js';

// Work with incident light, before tone mapping. A nearby tower removes
// skylight but cannot turn off a warm doorway lamp or a shop's lit signs.
// Keep the full-frequency specular response on glass and metal.
const declarations=`
uniform mat3 streetRotation;
uniform vec3 streetOrigin;
uniform vec3 surveyRect;
uniform sampler2D accessField;
uniform sampler2D footField;
uniform vec4 footRegion;
uniform sampler2D solarField;
uniform vec4 cityWeather;
uniform vec3 localSolar;
vec2 streetField(vec2 p){return (p-surveyRect.xy)*surveyRect.z;}
float inDistrict(vec2 uv){
 vec2 edge=min(uv,1.-uv);
 return smoothstep(.0,.080,min(edge.x,edge.y));
}
vec3 localStreet(vec3 p){return streetRotation*(p-streetOrigin);}
`;
const bounce=`
 vec3 stPosition=localStreet(cameraPosition-vViewPosition*mat3(viewMatrix));
 vec3 stNormal=streetRotation*(normal*mat3(viewMatrix));
 vec2 stUv=streetField(stPosition.xz+stNormal.xz*1.65);
 vec3 skySlices=texture2D(accessField,stUv).rgb;
 vec2 contactUV=(stPosition.xz-footRegion.xy)*footRegion.zw;
 vec2 footBase=texture2D(footField,contactUV).rg;
 float rise=stPosition.y-(footBase.g*31.875-4.);
 float edgeWeight=inDistrict(stUv);
 #ifdef WALKABLE_RAIL_CITY
 float streetPart=smoothstep(-.23,.02,rise);
 edgeWeight*=streetPart;
 #endif
 float skyPart=mix(skySlices.r,skySlices.g,clamp((stPosition.y-1.4)/14.6,0.,1.));
 skyPart=mix(skyPart,skySlices.b,clamp((stPosition.y-16.)/39.,0.,1.));
 skyPart=mix(skyPart,1.,smoothstep(55.,134.,stPosition.y));
 float shelter=(1.-skyPart)*edgeWeight;
 vec3 indirect=mix(vec3(1.),vec3(.391,.433,.498),shelter*(1.-.36*cityWeather.x));
 // A cool open hemisphere over a much warmer, less reflective pavement.
 indirect*=mix(vec3(1.027,1.002,.958),vec3(.935,.978,1.037),
     smoothstep(-.8,.49,stNormal.y)*(1.-cityWeather.x));
 reflectedLight.indirectDiffuse*=indirect;
 reflectedLight.indirectSpecular*=mix(vec3(1.),indirect,.67);
 float foot=footBase.r*(1.-smoothstep(.021,.91,abs(rise)))*inDistrict(contactUV);
 #ifdef WALKABLE_RAIL_CITY
 foot*=streetPart;
 #endif
 // Indirect contact persists under a cloud; a beam hitting the same
 // exposed slab retains nearly all of its direct light.
 reflectedLight.indirectDiffuse*=1.-foot*.84;
 reflectedLight.indirectSpecular*=1.-foot*.53;
 reflectedLight.directDiffuse*=1.-foot*.33;
 float stDistance=length(vViewPosition);
 float largeShadow=max(cityWeather.z,smoothstep(47.,64.,stDistance));
 #ifdef WALKABLE_RAIL_CITY
 // The open station has no separate outdoor sun or cast-shadow camera.
 // Apply the surveyed towers even on frames close to the stairs.
 largeShadow=.91;
 #endif
 if(largeShadow>.0 && localSolar.y>.0){
  float h=texture2D(solarField,streetField(stPosition.xz+stNormal.xz*1.10)).r*255.;
  float occluded=smoothstep(1.1,4.9,h-stPosition.y)*largeShadow*edgeWeight;
  float sunWindow=1.-occluded*(1.-.62*cityWeather.w)*.959;
  reflectedLight.directDiffuse*=sunWindow;
  reflectedLight.directSpecular*=sunWindow;
 }
`;
// Low-amplitude grains and wetting on the actual stone/metal/wood. This
// uses calibrated packed CC0 rock detail, never a photograph of the walk.
const weathering=`
uniform sampler2D stoneGrain;
vec2 stoneSample(vec3 at,vec3 n){
 vec3 a=abs(n);
 vec2 st=a.y>max(a.x,a.z)?at.xz:a.x>a.z?at.zy:at.xy;
 vec2 worn=texture2D(stoneGrain,st*.417).rg;
 vec2 stain=texture2D(stoneGrain,mat2(.7,.71,-.71,.7)*(st*.079)).rg;
 return vec2(dot(worn-.5,vec2(.83,.92)),stain.r+.198*(stain.g-.5));
}
`;
const textureLight=`
 vec2 grainField=stoneSample(stPosition,stNormal);
 float density=1.+clamp(grainField.x*.99+(grainField.y-.5)*.69,-.28,.28);
 #ifdef WALKABLE_RAIL_CITY
 density=mix(1.,density,streetPart*.31);
 #endif
 float exposedPaving=smoothstep(.82,.994,stNormal.y)*(1.-shelter*.65);
 density*=1.-cityWeather.y*(.1+.26*exposedPaving);
 reflectedLight.indirectDiffuse*=density;
 reflectedLight.directDiffuse*=density;
`;

// The nearest large glazed buildings reflect the same block as the
// player. March a horizontal height field, refine first interception, and
// shade the reflected wall in local metres. The simplified image in a pane
// is a 2½-D approximation, not a second scene or a baked skyline poster.
const cityGlass=`
uniform vec4 windowCut;
uniform sampler2D streetDome;
uniform vec4 streetHaze;
float windowRand(vec2 v){
 vec3 p=fract(v.xyx*vec3(.1063,.1199,.1093));
 p+=dot(p,p.yzx+31.71);
 return fract((p.x+p.z)*p.y);
}
float skylineHeight(vec2 p){
 vec2 uv=streetField(p);
 return texture2D(accessField,uv).a*255.*inDistrict(uv);
}
vec3 paneLight(vec3 p,vec3 n,vec3 view,vec2 cell){
 vec3 ray=reflect(-view,n);
 // Small manufacturing deviations in the plate glass, constant per pane.
 ray.xz+=vec2(windowRand(cell),windowRand(cell+19.06))*.013-.0065;
 vec3 launch=p+n*1.55;
 float prev=.88,span=1.06;
 vec3 tint=vec3(.916,.977,1.017);
 for(int i=0;i<16;i++){
  span=span*1.281+1.37;
  vec3 pt=launch+ray*span;
  float roof=skylineHeight(pt.xz);
  if(pt.y<.24||roof>pt.y+.13){
   for(int j=0;j<4;j++){
    float mid=(prev+span)*.5;
    vec3 v=launch+ray*mid;
    if(v.y<.24||skylineHeight(v.xz)>v.y+.13)span=mid;else prev=mid;
   }
   vec3 v=launch+ray*span;
   vec3 albedo=mix(vec3(.073,.091,.113),vec3(.283,.232,.185),fract(sin(floor(roof)*4.13)*37.21));
   vec2 line=vec2((v.x+v.z)*.444,v.y*.268);
   vec2 bay=fract(line);
   float aperture=smoothstep(.24,.31,min(bay.x,1.-bay.x))*smoothstep(.050,.11,min(bay.y,1.-bay.y));
   float light=windowRand(floor(line));
   vec3 glass=mix(vec3(.035,.052,.077),vec3(.099,.114,.124),light);
   vec3 opposite=mix(albedo,glass,aperture);
   if(v.y<.4)opposite=mix(vec3(.18,.148,.126),vec3(.093,.089,.088),smoothstep(5.,28.,span));
   opposite*=1.-.91*cityWeather.x;
   opposite+=cityWeather.x*aperture*smoothstep(.876,.904,light)*vec3(.421,.304,.184);
   return mix(opposite,streetHaze.rgb,smoothstep(0.,330.,span)*.53)*tint;
  }
  prev=span;
 }
 float h=clamp(ray.y,.0,1.);
 vec3 worldRay=ray*streetRotation;
 vec2 uv=vec2(atan(worldRay.z,worldRay.x)*.159154943+.5+streetHaze.w*.000035,.5+asin(clamp(.286+.714*h,.0,.9999))*.31830989);
 vec3 cloud=texture2D(streetDome,uv).rgb;
 float grey=dot(cloud,vec3(.21,.72,.07));
 vec3 sky=mix(vec3(.070,.217,.458),streetHaze.rgb,exp(-h*3.18));
 sky=mix(sky,cloud*.94,smoothstep(.161,.7,grey));
 sky=mix(sky,streetHaze.rgb*(.52+.42*grey),cityWeather.w);
 float glint=pow(clamp(dot(normalize(ray),localSolar),.0,1.),214.)*(1.-cityWeather.w);
 return mix(sky+vec3(1.93,1.76,1.54)*glint,streetHaze.rgb,cityWeather.x);
}
`;
const glassLight=`
 vec2 paneCell=floor((stPosition.xz+stPosition.y*1.47)*.44);
 float cut=1.;
 #ifdef STREET_PANES
  vec2 u=vMapUv*8.;
  paneCell=floor(u)+floor(stPosition.xz*.033)*19.;
  vec2 t=fract(u)*64.;
  t.y=64.-t.y;
  vec2 space=min(t-windowCut.xy,windowCut.xy+windowCut.zw-t);
  float aa=clamp(fwidth(u.x+u.y)*28.,.37,5.);
  cut=smoothstep(-aa,aa,min(space.x,space.y));
 #endif
 cut*=1.-smoothstep(104.,250.,stDistance);
 if(cut>.001){
  vec3 paneView=normalize(localStreet(cameraPosition)-stPosition+vec3(0.,1.e-5,0.));
  float refl=.113+.41*pow(1.-clamp(dot(paneView,stNormal),.0,1.),3.);
  float tint=.85+.37*windowRand(paneCell+1.34);
  vec3 incident=paneLight(stPosition,stNormal,paneView,paneCell);
  reflectedLight.indirectSpecular+=incident*(cut*refl*tint);
  reflectedLight.directDiffuse*=1.-cut*.48;
 }
`;
function install(m,uniforms,texture,quality,walkCity){
 const old=m.onBeforeCompile,oldKey=m.customProgramCacheKey,signature=oldKey.call(m);
 const raw=m.userData.cityGlazing,panes=Array.isArray(raw);
 const glass=!!raw&&quality!=='low';
 const finish=texture&&!raw&&!m.transparent&&m.roughness>.51&&m.metalness<.18&&!m.alphaTest;
 const key='/street-10-'+(glass?panes?'tower':'pane':'wall')+(finish?'-grain':'')+(walkCity?'-physical-rail':'');
 m.customProgramCacheKey=()=>signature+key;
 m.onBeforeCompile=function(sh,renderer){
  old.call(this,sh,renderer);
  Object.assign(sh.uniforms,uniforms);
  if(glass)sh.uniforms.windowCut={value:new T.Vector4(...(panes?raw:[0,0,64,64]))};
  if(glass&&panes)sh.defines.STREET_PANES=1;
  if(walkCity){sh.defines??={};sh.defines.WALKABLE_RAIL_CITY=1;}
  const tag='#include <aomap_fragment>';
  sh.fragmentShader=declarations+(finish?weathering:'')+(glass?cityGlass:'')+
   sh.fragmentShader.replace(tag,tag+bounce+(finish?textureLight:'')+(glass?glassLight:''));
 };
 return ()=>{m.onBeforeCompile=old;m.customProgramCacheKey=oldKey;m.needsUpdate=true};
}
function dataTexture(bytes,n,format,height=n){
 const t=new T.DataTexture(bytes,n,height,format,T.UnsignedByteType);
 t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;
 return t;
}
export function streetLight(group,id,quality,atmosphere,floor,{opaqueRoofs=[]}={}){
 const contacts=streetContact(id,floor);
 const survey=roofSurvey(group,id,contacts,opaqueRoofs),{n,left,back,step}=survey;
 const field=contacts.finish(),base=dataTexture(field.data,field.w,T.RGFormat,field.h);
 const sky=dataTexture(skyAccess(survey),n,T.RGBAFormat);
 const shadow=dataTexture(new Uint8Array(n*n),n,T.RedFormat);
 const former=new T.Vector3(0,-8,0),rotation=new T.Matrix3().setFromMatrix4(group.matrixWorld).transpose();
 const origin=new T.Vector3().setFromMatrixPosition(group.matrixWorld);
 const grain=photoLayer('copley_parkgrain');
 const climate=new T.Vector4(),azimuth=new T.Vector3(),haze=new T.Vector4();
 const fields={
  footField:{value:base},footRegion:{value:new T.Vector4(field.left,field.back,1/(field.step*field.w),1/(field.step*field.h))},
  accessField:{value:sky},solarField:{value:shadow},surveyRect:{value:new T.Vector3(left,back,1/(n*step))},
  streetRotation:{value:rotation},streetOrigin:{value:origin},localSolar:{value:azimuth},
  cityWeather:{value:climate},stoneGrain:{value:grain},streetDome:{value:atmosphere?.panorama},streetHaze:{value:haze}
 };
 const seen=new Map();
 group.traverse(o=>{
  if(!o.isMesh||o.isSkinnedMesh)return;
  for(const m of [].concat(o.material||[])){
   if(!m?.isMeshStandardMaterial||seen.has(m))continue;
   seen.set(m,install(m,fields,grain,quality,id==='kendall'));
  }
 });
 return {
  get field(){return survey},
  // Same shadow edge for feet and façades. Bilinear sampling makes a
  // walk across a sun patch continuous as a heel finds the next paving slab.
  directLight(x,y,z){
   const u=(x-left)/step-.5,v=(z-back)/step-.5;
   if(u<0||u>=n-1||v<0||v>=n-1)return 1;
   const ix=Math.floor(u),iz=Math.floor(v),at=ix+iz*n;
   const dx=u-ix,dz=v-iz,field=shadow.image.data;
   const end=(offset)=>Math.min(1,Math.max(0,(field[at+offset]-y-1.07)/2.48));
   const a=end(0)*(1-dx)+end(1)*dx,b=end(n)*(1-dx)+end(n+1)*dx;
   return 1-(a*(1-dz)+b*dz);
  },
  update({sun,weather,night,time}){
   const fog=atmosphere?.scene.fog?.color;
   haze.set(fog?.r??.48,fog?.g??.56,fog?.b??.63,time);
   azimuth.copy(sun);
   climate.set(night,+(weather==='rain'),+(quality==='low'),weather==='clear'?0:weather==='clouds'?.62:.907);
   if(former.distanceToSquared(sun)>.000005){
    solarShelter(survey,sun,shadow.image.data);
    shadow.needsUpdate=true;former.copy(sun);
   }
  },
  dispose(){for(const restore of seen.values())restore();seen.clear();sky.dispose();base.dispose();shadow.dispose()}
 };
}
