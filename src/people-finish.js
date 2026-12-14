
import {ShaderChunk,Color,Vector3} from 'three';

// Angle and roughness response are layered over the CC0 base atlases.
// Preserve the garment's dyed colour and normal atlas; the new weave is a
// very low-amplitude second yarn layer, filtered at several pixels/metre.
const P=(m,key,hook)=>{
 const before=m.onBeforeCompile,cache=m.customProgramCacheKey.bind(m);
 m.onBeforeCompile=(shader,renderer)=>{before.call(m,shader,renderer);hook(shader)};
 const id=cache();m.customProgramCacheKey=()=>id+'/rider-finish-'+key;
};
const lum=[.2126,.7152,.0722];
const baseTone=new Color();
export function skinBalance(material,tint){
 if(tint===undefined)return;
 baseTone.setHex(tint);
 const y=baseTone.r*lum[0]+baseTone.g*lum[1]+baseTone.b*lum[2];
 // Raw hex multiplication absorbed between 60–91% of the donor skin
 // reflectance. Retain real variation without baking a second brown layer
 // over the photographed pigmentation. The neutral weight removes
 // poster-like orange shifts, not the naturally warm skin register.
 const gain=.91*y+.057+.021*Math.sqrt(y);
 const unit=1/Math.max(.07,y);
 material.color.multiply(baseTone.multiplyScalar(unit).lerp(new Color(0xffffff),.235).multiplyScalar(gain));
}

const wardNoise=`
float cloth12(vec2 p){
 vec3 q=fract(p.xyx*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
`;

export function groundedFinish(m,kind,{style=0,near=true}={}){
 const skin=kind==='skin',hair=kind==='hair',shoe=kind==='shoe',cloth=kind==='cloth';
 if(skin){
  m.roughness=Math.min(.655,Math.max(.53,m.roughness));
  m.specularIntensity=.56;
  m.envMapIntensity=.54;
  const base=ShaderChunk.lights_physical_pars_fragment;
  const port=base.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',`
   reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
   // Shallow diffuse wrapping only in the terminator, using the same
   // incident (already shadowed) light as the direct BRDF. This is not
   // emissive skin and cannot brighten a fully unlit carriage.
   float undertone = dot( geometryNormal, directLight.direction );
   float diffusion=(1.-smoothstep(.09,.84,abs(undertone+.13)))*
     smoothstep(-.57,-.14,undertone)*.115;
   reflectedLight.directDiffuse += directLight.color * vec3(.158,.050,.024) *
     diffusion * ( .56 + .44*BRDF_Lambert( material.diffuseColor ) );
  `);
  P(m,'skin-depth',shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',port);
  });
  return m;
 }
 if(hair){
  m.envMapIntensity=.52;
  m.roughness=.60+((style*7)%5)*.024;
  m.specularIntensity=.42;
  if(m.alphaTest>0){
   m.alphaTest=Math.min(m.alphaTest,.38);
   // Multi-sampled scenes preserve fractional strand coverage. Other
   // scenes use the existing cutout and never get transparent depth cuffs.
   m.alphaToCoverage=true;
  }
  return m;
 }
 if(!(cloth||shoe))return m;
 const tailoring=/tailor|fabric/.test(m.name.toLowerCase());
 const knit=/original top/.test(m.name.toLowerCase());
 const tile=shoe?new Vector3(99,154,.095):tailoring?new Vector3(109,142,.065):
    knit?new Vector3(116,106,.086):new Vector3(154,138,.088);
 const materialClass={value:tile},detail={value:near?1:0};
 if(shoe){
  m.roughness=/shoes03/.test(m.name.toLowerCase())?.65:.72;
  m.envMapIntensity=.64;
  m.specularIntensity=.64;
  if(!m.map)m.color.multiplyScalar(1.17);
 }else{
  m.roughness=knit?.88:tailoring?.78:Math.max(.80,m.roughness);
  m.envMapIntensity=tailoring?.61:.48;
  m.specularIntensity=tailoring?.47:.34;
 }
 // Cloth types already share the same shader and differ in fabricScale.
 // LOD keeps its original math without requiring another program.
 P(m,shoe?'worn-leather-v2':'fabric-v2',shader=>{
  shader.uniforms.fabricScale=materialClass;
  shader.uniforms.fabricDetail=detail;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    varying vec2 riderWeaveCoord;`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
     riderWeaveCoord=uv;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec2 riderWeaveCoord;
    uniform vec3 fabricScale;
    uniform float fabricDetail;
    ${wardNoise}`)
   .replace('#include <roughnessmap_fragment>',`
     vec2 weaveUV=riderWeaveCoord*fabricScale.xy;
     float unit=min(1., 1.35/(.85+length(fwidth(weaveUV))));
     float weavePatch=cloth12(floor(weaveUV/7.));
     float weaveBand=0.;
     if(fabricDetail>.5){
       float w=sin(weaveUV.x*6.283185)*sin(weaveUV.y*6.283185);
       float repeat=cos((weaveUV.x+weaveUV.y*.75)*6.283185);
       weaveBand=(w*.57+repeat*.34+weavePatch*.18)*unit;
     }else{
       weaveBand=(weavePatch-.5)*unit*.25;
     }
     float softWear=smoothstep(.35,.68,weavePatch)*unit;
     diffuseColor.rgb*=1.+fabricScale.z*(weaveBand+(weavePatch-.5)*.22);
     ${shoe?`diffuseColor.rgb=mix(diffuseColor.rgb,sqrt(max(vec3(.0001),diffuseColor.rgb))*vec3(.24,.23,.22),softWear*.14);`:''}
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor+weaveBand*.069+(softWear-.36)*.043,.42,.97);`)
   .replace('#include <opaque_fragment>',`
     ${shoe?'':`float softThreads=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.4);
      outgoingLight+=sqrt(max(vec3(.0),diffuseColor.rgb))*
        softThreads*.039*(.92+.08*weaveBand)*smoothstep(.014,.12,dot(outgoingLight,vec3(.2126,.7152,.0722)));`}
     #include <opaque_fragment>`);
 });
 return m;
}

/** Keep atlas-based eyes and their inked iris, but not the screen-painted
    glint that looked like a white button in a dark station. */
export function tameEyeReflectance(m){
 m.roughness=.323;m.specularIntensity=.62;m.envMapIntensity=.47;
 P(m,'iris-halation',shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('eyeCatch+=.318','eyeCatch+=.122')
   .replace('*.128*softEye','*.054*softEye').replace('float eyeCatch=.032','float eyeCatch=.017');
 });
}
