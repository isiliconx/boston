import {Float32BufferAttribute,Vector3} from 'three';

const sourcePoints=new WeakMap();
const hairMeshes=new WeakMap();
const meters=new Vector3();
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};

// Hair regions are expressed in the source head's bind coordinates. There
// is no dependence on world-space camera direction, pose, or body height.
export const groom=[
 ['tie',0],['sweep',.16],['crop',.22],['roll',.0],['taper',.06],['waves',.09],
 ['low-tie',.05],['sweep',-.20],['waves',-.18],['coils',.09],['coils',.25],['coils',-.14]
];
const charts={
 maya:[135,102,61],sam:[146,111,68],harper:[140,103,70],jordan:[143,109,71],
};
function points(o){
 const g=o.geometry;
 if(sourcePoints.has(g))return sourcePoints.get(g);
 const head=o.skeleton.bones.findIndex(b=>b.name==='head');
 if(head<0)return null;
 const fromBind=o.skeleton.boneInverses[head].clone().multiply(o.bindMatrix),toBind=fromBind.clone().invert();
 const positions=g.attributes.position,local=new Float32Array(positions.count*3);
 for(let i=0;i<positions.count;i++)meters.fromBufferAttribute(positions,i).applyMatrix4(fromBind).multiplyScalar(1000).toArray(local,i*3);
 const out={p:local,toBind};
 sourcePoints.set(g,out);
 return out;
}
export function scalpShape(x,y,z,id,style){
 const [type,direction]=groom[style]??[], [crown,front,temple]=charts[id];
 const tip=smooth(temple,crown,y), fringe=smooth(0,front,z);
 if(type==='roll'||type==='low-tie'){
  const tail=1-smooth(-153,-88,z),roll=type==='roll';
  return [x*(1+tail*(roll?.13:.09))+(roll?7:-5)*tail,
   y+tail*(roll?(43-.68*(y-9)):-.128*(y+54)),
   z+tail*(roll?.63:.27)*(-87-z)];
 }
 if(type==='coils'){
  const w=Math.sin(x*.143+z*.087)*Math.cos(y*.19-z*.061);
  const amount=(style===10?-.174:style===11?.145:.059);
  const spread=smooth(27,103,y)*(1-.50*fringe);
  return [x*(1+amount*spread)+tip*direction*19,
   y+(w*1.7)*smooth(28,111,y)+amount*(Math.max(0,y-96)),
   z+(z+15)*amount*spread*.66];
 }
 if(type==='taper')return [x-.085*x*tip,y-7.9*tip,z-4.2*fringe*tip];
 if(type==='crop')return [x*.987,y-4.3*tip,z-2.4*fringe*tip];
 if(type==='sweep'||type==='waves'){
  const bank=smooth(-49,41,x*Math.sign(direction||1));
  const fold=(type==='waves'?3.95:3.15)*Math.sin(.058*x+.021*z+.64)+2.2;
  return [x+tip*(.84+bank)*direction*20,
   y+tip*(.38+.62*bank)*(fold+Math.abs(direction)*27),
   z+fringe*tip*(2.2+.33*fold)*bank];
 }
 return [x,y,z];
}

export function fitRiderSurface(o,id,style){
 if(!o.isSkinnedMesh)return;
 const name=o.material.name??'';
 const relevant=/\.(body|ponytail01|short01|afro01)$/.exec(name)?.[1];
 if(!relevant)return;
 const g=o.geometry, source=points(o);
 if(!source)return;
 if(relevant==='body'){
  if(!g.hasAttribute('riderHeadPoint'))g.setAttribute('riderHeadPoint',new Float32BufferAttribute(source.p,3));
  return;
 }
 let family=hairMeshes.get(g);
 if(!family)hairMeshes.set(g,family=new Map());
 if(!family.has(style)){
  const copied=g.clone(), local=source.p.slice();
  const pos=new Float32BufferAttribute(new Float32Array(local.length),3);
  copied.setAttribute('position',pos);
  for(let i=0;i<pos.count;i++){
   const [x,y,z]=scalpShape(local[3*i],local[3*i+1],local[3*i+2],id,style);
   local[3*i]=x;local[3*i+1]=y;local[3*i+2]=z;
   meters.set(x*.001,y*.001,z*.001).applyMatrix4(source.toBind);
   pos.setXYZ(i,meters.x,meters.y,meters.z);
  }
  copied.setAttribute('riderHeadPoint',new Float32BufferAttribute(local,3));
  if(groom[style]?.[0]!=='tie')copied.computeVertexNormals();
  family.set(style,copied);
 }
 o.geometry=family.get(style);
}

const noise=`
float riderHash(vec3 v) {
 v = fract(v*.31831+vec3(.31,.71,.11))*17.0;
 return fract(v.x*v.y*v.z*(v.x+v.y+v.z));
}
float riderNoise(vec3 u) {
 vec3 p=floor(u), f=fract(u);f=f*f*(3.-2.*f);
 return mix(mix(mix(riderHash(p),riderHash(p+vec3(1,0,0)),f.x),
  mix(riderHash(p+vec3(0,1,0)),riderHash(p+vec3(1,1,0)),f.x),f.y),
  mix(mix(riderHash(p+vec3(0,0,1)),riderHash(p+vec3(1,0,1)),f.x),
  mix(riderHash(p+vec3(0,1,1)),riderHash(p+vec3(1,1,1)),f.x),f.y),f.z);
}`;
const skin=`
 float skinMicro = 0.;
 vec3 skinP = riderHead;
 float skinFootprint = length(fwidth(skinP.xy)) + .55*fwidth(skinP.z);
 if(skinP.y > -107.){
 float skinZone = smoothstep(-104.,-69.,skinP.y);
 float skinSide = smoothstep(36.,69.,abs(skinP.x));
 float skinEye = (1.-smoothstep(10.,31.,length((skinP.xy-vec2(sign(skinP.x)*29.,34.))*vec2(.67,1.2)))) *
                smoothstep(56.,74.,skinP.z);
 float skinCheek = exp(-pow(abs((abs(skinP.x)-42.)*.033),2.)-pow(abs((skinP.y-1.)*.040),2.))*smoothstep(37.,73.,skinP.z);
 float skinBlood = skinZone*(skinSide*(.23 + .77*exp(-pow(abs((skinP.y-10.)*.021),2.))) +
                   .63*skinCheek + .48*exp(-pow(abs((skinP.y-3.)*.046),2.)-pow(abs(skinP.x*.028),2.))*smoothstep(82.,108.,skinP.z));
#ifdef RIDER_CLOSE
 float skinMid = riderNoise(skinP*.114);
 float skinDetail = riderNoise(skinP*.48);
#else
 float skinMid = .5, skinDetail = .48;
#endif
 skinMicro = (skinDetail-.48)*(1.-smoothstep(.7,2.6,skinFootprint));
 float skinVariation = skinZone*((skinMid-.5)*.105+skinMicro*.106);
 float freckles = smoothstep(.70,.88,skinDetail)*max(.0,1.-skinFootprint*.32);
 float lipBody = exp(-pow(abs((skinP.y-skinIdentity.z)*.31),2.))*exp(-pow(abs(skinP.x*.056),4.))*smoothstep(78.,103.,skinP.z);
 diffuseColor.rgb *= vec3(1.) + skinVariation - skinEye*.095 - freckles*skinCheek*skinIdentity.y +
   skinBlood*vec3(.091,-.039,-.081) + lipBody*vec3(.016,-.069,-.12);
 float chinHair = smoothstep(-83.,-68.,skinP.y) *
   (1.-smoothstep(skinIdentity.z-9.,skinIdentity.z+6.,skinP.y)) *
   smoothstep(-14.,26.,skinP.z+12.*sin(skinP.x*.041)) *
   smoothstep(16.,57.,skinP.z+20.*smoothstep(33.,70.,abs(skinP.x)));
 float moustache = (1.-smoothstep(17.,30.,abs(skinP.x))) * smoothstep(62.,95.,skinP.z) *
   exp(-pow(abs((skinP.y-(skinIdentity.z+10.+sin(abs(skinP.x)*.14)*2.))*.19),2.));
 float hairShadow = skinIdentity.x * skinZone*(chinHair*.59+moustache*.44) *
   (.71+.36*skinMid+.48*skinMicro);
 diffuseColor.rgb *= 1. - clamp(hairShadow,.0,.48);
 }

`;
const skinReflect=`
 float skinFore = smoothstep(62.,99.,riderHead.z) * smoothstep(-65.,-33.,riderHead.y);
 float skinMask = smoothstep(-102.,-61.,riderHead.y);
 float skinOil = skinFore * (.45+.55*(1.-smoothstep(17.,76.,abs(riderHead.x)))) * skinMask;
 roughnessFactor = min(1.,max(.51,roughnessFactor-.142*skinOil+.12*skinMicro));
`;
const hairSource=`
 vec3 hairP = riderHead;
 float hairCrown = smoothstep(55.,145.,hairP.y);
 float width = fwidth(hairP.x)+fwidth(hairP.y)+fwidth(hairP.z)*.58;
 float hairFine = 1. - smoothstep(1.4,5.9,width);
 float hairCoarse = 1. - smoothstep(4.,17.,width);
#ifdef RIDER_CLOSE
 float hairTexture = riderNoise(hairP*vec3(.27,.23,.28));
#else
 float hairTexture = .50;
#endif
 float fiberPhase = atan(hairP.x,hairP.z+19.)*31. + hairP.y*(.030-hairDirection*.13) +
               sin(hairP.y*.073+hairP.z*.042+hairDirection)*1.05;
 float strands = sin(fiberPhase*(3.1+hairCurl)+.62*sin(fiberPhase*.43))*.5+.5;
 float strandMottling = mix(strands,hairTexture,hairCurl);
 float fibers = (strandMottling-.5)*hairFine+.51*(hairTexture-.5)*hairCoarse;
 float baseL = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb *= .89+.26*fibers+.08*hairCrown;
 diffuseColor.rgb += hairFiberColor*(.66+.82*strandMottling*hairFine+.34*hairCrown)*(.83+.17*smoothstep(.0,.025,baseL));
`;
const hairLight=`
 vec3 hairView = normalize(vViewPosition);
 vec3 hairUp = normalize(vec3(viewMatrix[1]));
 vec3 hairHalf = normalize(hairView*.83 + hairUp*.59);
 float broadFiber = pow(max(0.,dot(normal,hairHalf)),4.5+3.0*hairCurl);
 float behindFiber = (1.-smoothstep(.31,.9,dot(normal,hairView)))*smoothstep(-.36,.72,dot(normal,hairUp));
 float fiberSoft = 1. - .71*smoothstep(.10,.43,dot(outgoingLight,vec3(.2126,.7152,.0722)));
 outgoingLight += (hairFiberColor*.51+vec3(.0014,.00165,.0019)) *
   (broadFiber*(4.2+.98*fibers)+behindFiber*1.45)*fiberSoft;
`;
const palettes=[
 [.0051,.0022,.0017],[.0037,.0022,.0019],[.0039,.0030,.0025],
 [.0056,.0031,.0023],[.0035,.0025,.0024],[.0082,.0045,.00311],
 [.0112,.00614,.00408],[.0081,.0073,.00665],[.0062,.0043,.0032],
 [.0040,.0022,.0016],[.0059,.0036,.0027],[.0032,.0018,.0014],
];
export function organicSurface(m,{hair=false,style=0,near=true}={}){
 const [look,dir]=groom[style]??groom[0];
 const [r,g,b]=palettes[style]??palettes[0];
 const rgb={value:new Vector3(r,g,b)};
 const direction={value:dir},curl={value:look==='coils'?1:look==='waves'?.32:.0};
 const identity={value:new Vector3(
  [0,.09,0,0,.45,0,0,.91,0,.24,.62,.38][style]??0,
  [.09,0,.22,.1,0,.02,.19,0,.1,0,0,0][style]??0,
  [-29,-38,-27,-29,-38,-27,-29,-38,-27,-31,-31,-31][style]??-31)};
 m.roughness=hair?.735:Math.max(.64,m.roughness);
 m.envMapIntensity=hair?.64:.57;
 if(hair)m.specularIntensity=look==='coils'?.27:.41;
 m.onBeforeCompile=shader=>{
  if(near)shader.defines.RIDER_CLOSE=1;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    attribute vec3 riderHeadPoint;
    varying vec3 riderHead;`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    riderHead = riderHeadPoint;`);
  shader.uniforms.hairDirection=direction;shader.uniforms.hairCurl=curl;shader.uniforms.hairFiberColor=rgb;shader.uniforms.skinIdentity=identity;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 riderHead;
    uniform float hairDirection,hairCurl;
    uniform vec3 hairFiberColor,skinIdentity;
    ${noise}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
    ${hair?hairSource:skin}`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    ${hair?'roughnessFactor=clamp(roughnessFactor-.087*fibers,.60,.96);':skinReflect}`)
   .replace('#include <opaque_fragment>',`${hair?hairLight:''}
    #include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=>(hair?'headway-strands-6b':'headway-skin-6b')+'/'+(+near);
}
