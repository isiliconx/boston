import * as T from 'three';

// Material tuning in metre scale, informed by appearance references, not
// measured alloy, coating samples or the state of a particular numbered car.
//   [panel flex amplitude (m), road film, fine abrasion, wetting response]
const stock=Object.freeze({
 red:[.00053,.71,.72,1],orange:[.00049,.77,.70,1],
 blue:[.00063,.86,.81,.96],red18:[.00047,.99,.93,.88],
 red15:[.00093,1.16,.91,.73],red16:[.00093,1.19,.92,.73],red17:[.00088,1.13,.89,.76],
 type7:[.00104,1.17,.80,.82],type8:[.00068,.95,.93,1],type9:[.00053,.64,.68,.97],
 pcc:[.00143,.84,.67,.79],
});
export function railSheetProfile(profile){
 const cfg=stock[profile.id];
 if(!cfg)throw new RangeError('Missing exterior finish for '+profile.id);
 return cfg.slice();
}

export function installRailSheetFinish(m,p,detail,enabled=typeof location==='undefined'||new URLSearchParams(location.search).get('stockFinish')!=='0'){
 if(!enabled)return;
 // Finish defined by actual material assignment; reuse existing geometry.
 // Painted PCC skirt/belt must not inherit the stainless treatment.
 const names=[
  ['shell',p.metal?1:2],['exteriorColor',2],['paint',2],['pccOrange',2],
  ['pccMaroon',2],['pccMaroonShadow',2],['silver',3],['roof',4],['trim',4],
 ];
 const lite=detail==='low';
 const stockFinish={value:new T.Vector4(...railSheetProfile(p))};
 const weather=m.glass.userData.wet;
 const dimensions={value:new T.Vector3(p.width*.5,p.floor,p.windowBottom)};
 for(const [key,kind] of names){
  const material=m[key];if(!material)continue;
  const old=material.onBeforeCompile,cache=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cache+'/rail-sheet-v1/'+kind+'/'+(lite?0:1);
  material.onBeforeCompile=function(s,r){
   old.call(this,s,r);
   Object.assign(s.uniforms,{stockFinish,stockWeather:weather,stockDimensions:dimensions});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRailSheet;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvRailSheet=position;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`
#include <common>
varying vec3 vRailSheet;
uniform vec4 stockFinish;
uniform float stockWeather;
uniform vec3 stockDimensions;
float stockHash(vec2 p){
 vec3 h=fract(p.xyx*vec3(.11369,.13787,.0981));
 h+=dot(h,h.yzx+17.71);
 return fract((h.x+h.y)*h.z);
}
float stockBlend(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(stockHash(i),stockHash(i+vec2(1.,0.)),u.x),
            mix(stockHash(i+vec2(0.,1.)),stockHash(i+1.),u.x),u.y);
}
`).replace('#include <color_fragment>',`
#include <color_fragment>
vec3 sheet=vRailSheet;
vec2 stockUV=vec2(sheet.z+.779*sheet.x,sheet.y);
float sid=smoothstep(stockDimensions.x-.27,stockDimensions.x-.105,abs(sheet.x));
float heightAbove=sheet.y-stockDimensions.y;
float slopeNoise=stockBlend(stockUV*vec2(3.3,3.7));
float sillFilm=(1.-smoothstep(-.11,.81,heightAbove))*(.24+.76*slopeNoise);
float sheetDrip=0.;
${lite?'':'float wash=stockBlend(stockUV*vec2(9.3,.71)+vec2(stockDimensions.x,0.));\n'+
'float streak=stockBlend(stockUV*vec2(26.3,1.23));\n'+
'sheetDrip=pow(max(0.,wash*.71+streak*.29),5.)*(.30+.70*stockBlend(stockUV*vec2(.62,3.9)));'}
float ledge=(1.-smoothstep(.025,.222,abs(sheet.y-stockDimensions.z+.086)))*slopeNoise*.09;
float surfaceFilm=clamp(stockFinish.y*(.22*sillFilm+.22*sheetDrip+ledge)*mix(.32,1.,sid),0.,.37);
vec3 residue=${kind===1?'vec3(.20,.183,.152)':kind===4?'vec3(.088,.069,.054)':'vec3(.16,.132,.110)'};
diffuseColor.rgb=mix(diffuseColor.rgb,residue,surfaceFilm);
diffuseColor.rgb*=1.0-.13*surfaceFilm*stockWeather;
`).replace('#include <roughnessmap_fragment>',`
#include <roughnessmap_fragment>
float stockWetting=stockWeather*stockFinish.w*(1.-surfaceFilm*1.24);
roughnessFactor=clamp(roughnessFactor+surfaceFilm*.41+(slopeNoise-.5)*.080-${key==='shell'||key==='paint'?'.026':'.124'}*stockWetting,.21,.93);
`);
   if(!lite)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
#include <normal_fragment_maps>
 // Filter the displacement field before differentiation to stop rail-cam
 // shimmer. View-space cotangent frame respects the hinged car sections.
 float walkAlong=stockUV.x*1.11;
 float longFold=sin(walkAlong*3.12+sin(sheet.y*1.78)*.94+.66*sin(walkAlong*.81));
 float micro=stockBlend(stockUV*${kind===1?'vec2(13.3,181.)':'vec2(63.,92.)'});
 float fine=1.-smoothstep(.24,.86,max(fwidth(stockUV.x),fwidth(stockUV.y))*${kind===1?'181.':'92.'});
 float shift=stockFinish.x*(longFold+.40*slopeNoise)*mix(.28,1.,sid)+micro*fine*stockFinish.z*${kind===1?'.00060':'.00043'};
 vec3 sheetSX=dFdx(-vViewPosition),sheetSY=dFdy(-vViewPosition);
 vec3 sheetR1=cross(sheetSY,normal),sheetR2=cross(normal,sheetSX);
 float sheetDet=dot(sheetSX,sheetR1);
 vec3 sheetGradient=sign(sheetDet)*(dFdx(shift)*sheetR1+dFdy(shift)*sheetR2);
 if(abs(sheetDet)>1.e-9)normal=normalize(abs(sheetDet)*normal-sheetGradient);
`);
  };
 }
}
