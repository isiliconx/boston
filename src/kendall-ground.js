// Main Street sidewalk and carriageway finish, in Kendall's fixed metre frame.
// Do not color any curbs by the renderer's tessellation: the survey rows are
// geometry only. All visual wear is cosmetic; nothing adjusts worldY or nav.
import * as T from 'three';
import {photoLayer} from './materials.js';
import {kw,ke,streetPatch} from './kendall-layout.js';

const f=x=>"("+x.toFixed(7)+")";
const center=c=>(c.w.x+c.n.x)*.5;
const mid=c=>(c.w.z+c.n.z)*.5;
const header=`
varying vec2 kdStreet;
float kdHash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float kdNoise(vec2 p){
 vec2 a=floor(p),t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(kdHash(a),kdHash(a+vec2(1,0)),t.x),mix(kdHash(a+vec2(0,1)),kdHash(a+1.),t.x),t.y);
}
vec2 kdRoad(vec2 p){
 float t=clamp((p.x-${f(kw.w.x)})/(${f(ke.w.x-kw.w.x)}),0.,1.);
 float z=mix(${f(mid(kw))},${f(mid(ke))},t);
 return vec2(p.y-z,6.11+.29*t);
}
float kdSq(float u){return u*u;}
float kdUnits(vec2 uv,float feather){
 vec2 e=min(fract(uv),1.-fract(uv))/max(fwidth(uv),vec2(.0001));
 return smoothstep(.0,1.2+feather,min(e.x,e.y));
}
`;
function makePatch(m,code,fragment,uniforms={},roughness='',relief=''){
 m.customProgramCacheKey=()=>code;
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms);
  sh.vertexShader='varying vec2 kdStreet;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    kdStreet=position.xz;
  `);
  sh.fragmentShader=header+Object.keys(uniforms).map(k=>k==='kdWet'?'uniform float kdWet;':'uniform sampler2D '+k+';').join('\n')+'\n'+sh.fragmentShader;
  sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+fragment)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+roughness)
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief);
 };
 return m;
}
export function kendallGroundFinish(mat){
 const wet={value:0};
 // Already licensed packed CC0 scan. Its average is neutralized below so
 // site lighting, not the source photograph, sets diffuse brightness.
 const asp=photoLayer('asphalt');
 const tex=asp?.clone();
 if(tex){tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;tex.anisotropy=4;}
 const surface=makePatch(mat('Kendall ground · measured brick zones and asphalt',0xffffff,.91),'kendall-ground-appearance-v1/'+!!tex,`
 vec2 p=kdStreet,rd=kdRoad(p);
 float d=abs(rd.x),curb=d-rd.y;
 float surfaceEdge=smoothstep(-.053,.053,curb);
 float t=kdNoise(p*.27)+.40*kdNoise(p*1.03);
 float fines=kdNoise(p*94.), grit=kdNoise(p*25.);
 float resolution=1.-smoothstep(.024,.105,length(fwidth(p)));
 float patchedRock=kdNoise(p*vec2(.11,.79));
 float tire=exp(-kdSq((d-2.53)*1.55))* .09+exp(-kdSq((d-4.03)*1.44))*.073;
 float curbsilt=exp(-abs(curb+.17)*3.8)*(.11+.20*kdNoise(p*vec2(1.28,6.4)));
 float agg=${tex?'texture2D(kdAsphalt, p/2.28).r':'(.49+grit*.17)'};
 float surfaceWear=clamp(.70+.28*t+resolution*(.19*grit+.10*fines)+.17*agg-tire-curbsilt,.45,1.3);
 vec3 asphalt=vec3(.102,.102,.099)*surfaceWear; // reflectance, not sRGB color
 // The dark binder in the gutter runs continuously between patched bays.
 float join=exp(-abs(rd.x-(-.2+.035*sin(p.x*1.8)))*83.)*smoothstep(.54,.62,kdNoise(vec2(p.x*.17,9.)));
 float crack=join*(.35+.65*kdNoise(p*87.));
 asphalt*=1.-.27*crack;
 // Crossings shown in the architect's photography use low-contrast dark
 // wine/red unit brick at the raised approaches, not extra-wide squares.
 float field=1.-smoothstep(4.20,4.30,min(abs(p.x-${f(center(kw))}),abs(p.x-${f(center(ke))})));
 vec2 brickUV=p/vec2(.204,.103);
 brickUV.x+=mod(floor(brickUV.y),2.)*.5;
 float h=kdHash(floor(brickUV));
 float grain=(grit+resolution*fines*.50)/1.5;
 vec3 brick=mix(vec3(.145,.075,.068),vec3(.198,.114,.094),h*.62+.38*t);
 brick*= (.77+.23*kdUnits(brickUV,.10))*(.93+.11*grain);
 float border=smoothstep(3.75,4.28,min(abs(p.x-${f(center(kw))}),abs(p.x-${f(center(ke))})));
 asphalt=mix(asphalt,mix(brick,asphalt,border*.44),field);
 // The brick "pixel" furniture band is genuinely local to Cambridge and
 // stays only beside the curb. Pale broomed panels are the walking strip.
 float nearBank=smoothstep(.19,.29,curb)*(1.-smoothstep(2.14,2.39,curb));
 float apron=(1.-smoothstep(2.15,3.15,min(abs(p.x-${f(center(kw))}),abs(p.x-${f(center(ke))}))));
 float air=smoothstep(1.8,5.3,min(min(p.x-${f(streetPatch.west)},${f(streetPatch.east)}-p.x),min(p.y-${f(streetPatch.north)},${f(streetPatch.south)}-p.y)));
 vec2 panel=vec2(p.x/1.54+2.038,rd.x/1.63+1.221);
 float seam=(1.-kdUnits(panel,.01))*.097;
 float brooms=kdNoise(vec2(p.x*18.0,p.y*156.))*resolution;
 float blemish=kdNoise(p*3.7)*kdNoise(p*8.1);
 vec3 concrete=vec3(.477,.458,.419)*(.90+.14*t+.08*grit+.035*brooms-seam-.045*blemish);
 float jointStain=exp(-max(0.,curb)*4.5)*(.08+.11*patchedRock);
 concrete*=1.-jointStain;
 vec2 q=p-vec2(14.34,-19.37);
 float g0=dot(q,vec2(.943,.332))/10.22,g1=dot(q,vec2(-.332,.943))/6.40;
 float grassR=g0*g0+g1*g1;
 float grassEdge=smoothstep(.985,1.055,grassR+(kdNoise(p*11.0)-.5)*.061);
 vec3 grass=(vec3(.100,.149,.062)+vec3(.061,.063,.036)*kdNoise(p*vec2(10.,41.))+
   vec3(.055,.044,.024)*kdNoise(p*.73))*(.92+.15*grit);
 // Kept out of both roadway and public paving strips.
 vec3 edging=vec3(.217,.201,.173)*(.90+.16*fines+.07*grit);
 float rim=smoothstep(.954,.985,grassR)*(1.-smoothstep(1.018,1.047,grassR));
 concrete=mix(mix(grass,concrete,grassEdge),edging,rim*.82);
 vec3 clay=mix(brick,vec3(.437,.412,.369)*(.88+.18*grain),smoothstep(.48,.72,kdNoise(floor(brickUV/4.)*.31))*.74);
 vec3 full=mix(asphalt,mix(concrete,clay,nearBank*(1.-apron)),surfaceEdge);
 // At the perimeter the point follows the pre-existing city terrain
 // exactly; only cross-fade pigment/relief, not the depth, to avoid holes.
 vec3 edgeFinish=mix(vec3(.148,.141,.128),vec3(.417,.409,.377),surfaceEdge)*(.92+.085*t);
 diffuseColor.rgb*=mix(edgeFinish,full,air)*(1.-kdWet*.22);
 `,{kdWet:wet,...(tex?{kdAsphalt:{value:tex}}:{})},`
 roughnessFactor=clamp(.91 - kdWet*(.26+.16*patchedRock)+.065*grit+.03*seam,.48,.99);
 `,`
 float raise=air*resolution*(mix(.80*agg,grit*.30+brooms*.18,surfaceEdge)-(seam+jointStain)*.39)*.016;
 // UV-invariant differential embossing: small-scale roughness, no height,
 // so strollers, pedestrians, and the platform cameras retain their datum.
 vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);
 vec3 v1=cross(dp2,normal),v2=cross(normal,dp1);
 float determinant=dot(dp1,v1);
 normal=normalize(abs(determinant)*normal-sign(determinant)*(v1*dFdx(raise)+v2*dFdy(raise)));
 `);
 const stripe=makePatch(mat('weathered mineral striping',0xbebcb0,.82),'kendall-worn-striping-v1',`
  float mottles=kdNoise(kdStreet*152.)*.56+kdNoise(kdStreet*22.)*.29+kdNoise(kdStreet*4.5)*.15;
  float wear=.64+.36*mottles;
  diffuseColor.rgb*=wear;
  diffuseColor.a*=smoothstep(.11,.35,mottles);
 `,{});
 stripe.alphaTest=.19;stripe.polygonOffset=true;stripe.polygonOffsetFactor=-1;
 const stripeGold=stripe.clone();
 stripeGold.name='small golden lane paint';stripeGold.color.setHex(0xb49b45);
 stripeGold.customProgramCacheKey=stripe.customProgramCacheKey;stripeGold.onBeforeCompile=stripe.onBeforeCompile;
 return {surface,stripe,stripeGold,update(w){wet.value=w;},dispose(){tex?.dispose();stripeGold.dispose();}};
}
