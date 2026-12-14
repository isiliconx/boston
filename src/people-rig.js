import * as T from 'three';
import {knitMaterial} from './rider-knit.js';
import {riderEyes,riderFocus} from './rider-gaze.js';
import {fitRiderSurface,organicSurface} from './rider-surface.js';
import {restPose} from './people-stance.js';
import {createRiderProp} from './rider-props.js';
import {addHeadwear} from './rider-headwear.js';
import {sharePoseMatrices} from './skin-budget.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {tailorMaterial} from './rider-weave.js';
import {makeWornBag} from './people-bags.js';
import {faceAccessory,fitAccessory} from './rider-wear.js';
import {attachGait} from './people-gait.js';
import {attachCabinArms} from './people-arms.js';
import {peopleModels,whenPeopleReady} from './people-assets.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pool=[
 {id:'maya',name:'Wine sleeveless top',top:0x855565,bottom:0x2e353a,bag:0x68695a,height:1.67,width:1.025},
 {id:'sam',name:'Pine field shirt',top:0x546f5f,bottom:0x29394b,bag:0x46413a,height:1.77,width:1.025},
 {id:'harper',name:'Slate check blazer',top:0x626c75,bottom:0x2b343f,cloth:[.13,.11],bag:0x504142,height:1.69,width:.97},
 {id:'maya',name:'Taupe rib-knit shell',textile:'rib',top:0xa29683,bottom:0x24394d,skin:0x8c725b,hair:0x282c2c,bag:0x333e4a,height:1.73,width:.943},
 {id:'sam',name:'Copper sweatshirt',top:0x915b45,bottom:0x333839,skin:0x786450,hair:0x282622,bag:0x303436,height:1.83,width:1.015},
 {id:'harper',name:'Claret wool jacket',top:0x683848,bottom:0x3e3839,cloth:[.06,0],hair:0x51483e,skin:0xbc9f85,bag:0x303838,height:1.66,width:.99},
 {id:'maya',name:'Blue marled shell',textile:'marle',top:0x72949d,bottom:0x594f42,skin:0xb79979,hair:0x6a5141,bag:0x584536,height:1.64,width:1.075},
 {id:'sam',name:'Ash heather sweater',top:0x59636b,bottom:0x424039,hair:0x4e4a46,bag:0x54504a,height:1.70,width:.953},
 {id:'harper',name:'Camel wool and tote',top:0x927557,bottom:0x4d4238,cloth:[.095,.09],hair:0x3c3330,skin:0xa38b71,bag:0x594d43,height:1.75,width:1.075},
 {id:'jordan',name:'Indigo two-piece',top:0x243750,bottom:0x263448,cloth:[.19,0],bag:0x423d34,height:1.85,width:1.03},
 {id:'jordan',name:'Flax windowpane jacket',top:0x98928a,bottom:0x383739,cloth:[-.145,-.09],skin:0xc39877,bag:0x4f5657,height:1.76,width:.956},
 {id:'jordan',name:'Fir twill jacket',top:0x285149,bottom:0x4e493d,cloth:[.06,0],bag:0x303a3d,height:1.87,width:1.073},
];
export const pedestrianStyles=pool;
export const hashPeople=s=>{let t=0x9e3779b9;for(const c of String(s))t=Math.imul(t^c.charCodeAt(0),0x85ebca6b);return t>>>0;};
// Route chainage, not camera exposure: a bright outdoor day still looks
// like daylight even while the overhead lights inside a vehicle remain on.
export function riderLight(path,d,{cabin=false,night=0}={}){
 const section=Number.isFinite(d)?path?.sections?.find(s=>d<s.end):null;
 const confined=section?.type==='tunnel';
 return cabin?(confined||night>.69?'cabin-tunnel':'cabin'):confined?'platform-tunnel':night>.69?'platform-night':'outdoor';
}
const shades=pool.map(x=>new T.Color(x.top??(x.id==='harper'?0x586574:0x424a54)));
export function clothingSimilarity(a,b){
 if(a===b)return 1;
 const A=shades[pool.indexOf(a)],B=shades[pool.indexOf(b)];
 if(!A||!B)return 0;
 const d=Math.hypot(A.r-B.r,A.g-B.g,A.b-B.b);
 return Math.max(0,1-d/.275)**2;
}
export function crowdRandom(seed){
 return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296;};
}
const tuned=new Map(), grayscale=new Map(), localSurfaces=new Map();
let shadowTexture=null;
function texShadow(){
 if(shadowTexture||typeof document==='undefined')return shadowTexture;
 const c=document.createElement('canvas');c.width=c.height=64;
 const q=c.getContext('2d'), g=q.createRadialGradient(32,32,5,32,32,31);
 // One broad ambient penumbra and two much tighter articulated shoe
 // contacts. Keep the dark core under the sole as the heel lifts.
 g.addColorStop(0,'rgba(9,10,14,.75)');g.addColorStop(.36,'rgba(9,10,14,.54)');
 g.addColorStop(.70,'rgba(7,9,12,.16)');g.addColorStop(1,'rgba(8,10,14,0)');
 q.fillStyle=g;q.fillRect(0,0,64,64);
 shadowTexture=new T.CanvasTexture(c);return shadowTexture;
}
function textileMap(map,finish){
 if(!map?.image||typeof document==='undefined')return map;
 const key=map.uuid+'/'+(finish??'plain');
 if(grayscale.has(key))return grayscale.get(key);
 const im=map.image,c=document.createElement('canvas');
 c.width=im.width;c.height=im.height;
 if(!c.width||!c.height)return map;
 const ctx=c.getContext('2d');
 ctx.drawImage(im,0,0);ctx.globalCompositeOperation='saturation';ctx.fillStyle='#808080';ctx.fillRect(0,0,c.width,c.height);
 // Preserve the mesh's original cuts and opacity. Surface fibers are drawn
 // into the shirt UV atlas, not a second skin on the arms or head.
 if(finish){
  ctx.globalCompositeOperation='source-atop';
  const unit=Math.max(2,Math.round(c.width/(finish==='rib'?138:96)));
  if(finish==='rib'){
   for(let x=0;x<c.width;x+=unit){
    ctx.fillStyle='rgba(27,21,14,.095)';ctx.fillRect(x,0,Math.max(1,unit*.16),c.height);
    ctx.fillStyle='rgba(238,231,216,.057)';ctx.fillRect(x+unit*.29,0,Math.max(1,unit*.15),c.height);
   }
  }else{
   let state=23843;
   const next=()=>{state=Math.imul(state,1664525)+1013904223|0;return (state>>>0)/4294967296;};
   for(let y=0;y<c.height;y+=unit*.36)for(let x=0;x<c.width;x+=unit){
    ctx.fillStyle=next()>.5?'rgba(233,245,246,.068)':'rgba(22,35,42,.084)';
    ctx.fillRect(x+next()*unit*.62,y,unit*(.22+next()*.68),Math.max(1,unit*.085));
   }
  }
 }
 const texture=map.clone();texture.source=new T.Source(c);texture.needsUpdate=true;
 grayscale.set(key,texture);return texture;
}
function mayaFabricAtlas(name){
 // The simplified mesh retains the source garment's UVs but drops its
 // albedo in the decoded LOD. Reuse the exact existing near atlas so a
 // person does not swap from a dark blue vest to a pale one on approach.
 let map=null;
 peopleModels().get('maya/near')?.scene.traverse(o=>{
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.name===name&&m.map)map=m.map;
 });
 return map;
}
function materialFor(m,style,i,near){
 if(!m)return m;
 const key=m.uuid+':'+i+':'+Number(near);
 if(tuned.has(key))return tuned.get(key);
 let c=m.clone();const n=(m.name||'').toLowerCase();
 if(style.id==='maya'&&!c.map&&/satin full-length|tailored trousers/.test(n))c.map=mayaFabricAtlas(m.name);
 if(n.includes('original tailored'))tailorMaterial(c,style);
 if(n.includes('original top')&&style.id==='sam')knitMaterial(c,i);
 if((n.includes('original top')||n.includes('satin full-length'))&&style.top)c.color.setHex(style.top);
 if(n.includes('satin full-length')){
  if(c.map){c.map=textileMap(c.map,style.textile);c.color.multiplyScalar(style.textile?1.39:1.08);}
  c.roughness=Math.max(style.textile?.88:.74,c.roughness);
 }
 if(/shoes01/.test(n)&&i!==1)c.color.multiplyScalar(.45);
 if((n.includes('original bottom')||n.includes('tailored trousers'))&&style.bottom)c.color.setHex(style.bottom);
 if(n.endsWith('.body')||n.includes('skin')){
  if(style.skin)c.color.multiply(new T.Color(style.skin));
  if(n.endsWith('.body'))organicSurface(c,{style:i,near});
  c.roughness=Math.max(.63,c.roughness);c.envMapIntensity=.51;
 }
 if(/hair roots|short01|ponytail|afro01/.test(n)&&style.hair)c.color.multiply(new T.Color(style.hair));
 if(n.endsWith('afro01'))c.alphaTest=.135;
 if(/\.(short01|ponytail01|afro01)$/.test(n))organicSurface(c,{hair:true,style:i,near});
 if(n.includes('.eyebrow')||n.includes('.eyelashes')){
  // These two single-sheet hair cards encode individual hair coverage in
  // alpha. A binary cut erased eyebrows and fused eyelashes at a distance.
  c.transparent=true;c.depthWrite=false;c.forceSinglePass=true;
  c.alphaTest=.046;c.opacity=n.includes('.eyebrow')?.91:.735;c.roughness=.91;
 }
 if(n.endsWith('.low-poly'))riderEyes(c,i);
 if(/top|bottom|casualsuit|elegantsuit/.test(n))c.envMapIntensity=.60;
 c.needsUpdate=true;tuned.set(key,c);return c;
}
// Fill for the platform and carriage only applies to people. Under daylight
// give skin a small reflected fill and leave clothing on the regular shader.
function localLightMaterial(base,mode){
 const key=base.uuid+'/'+mode;
 if(localSurfaces.has(key))return localSurfaces.get(key);
 const n=(base.name||'').toLowerCase();
 const skin=n.endsWith('.body')||n.includes('skin'),hair=/hair roots|afro|short01|ponytail/.test(n);
 const shoes=/shoes|footwear|ankle lining/.test(n),cloth=/top|bottom|tailored|suit|knit/.test(n);
 if(!(skin||hair||shoes||cloth)){localSurfaces.set(key,base);return base;}
 const m=base.clone();
 const cabin=mode.startsWith('cabin'), confined=mode==='cabin-tunnel'||mode==='platform-tunnel';
 const cool=mode==='platform-tunnel';
 const gain=skin?.35:hair?.23:shoes?.21:cloth?.29:0;
 const highlight=skin?.019:hair?(n.includes('jordan')?.009:.041):shoes?.022:.028;
 const softness=hair?3.8:skin?5.1:7.0;
 const amplitude=confined?1:mode==='platform-night'?.61:cabin?.39:skin?.28:.20;
 const lightGain={value:new T.Vector3(gain*amplitude,highlight*amplitude,softness)};
 const lightTint={value:new T.Vector3(1,cool?1.018:.945,cool?1.045:.864)};
 m.envMapIntensity=Math.max(m.envMapIntensity??.5,skin?.64:hair?.78:shoes?.71:.77);
 // Fill behaves like a broad diffuser rather than glow paint: conserve
 // texture/complexion, favor upward-facing surfaces and shoulder/hair rims,
 // and roll off when a roof opening or daylight already lights the subject.
 m.onBeforeCompile=(shader,renderer)=>{
  base.onBeforeCompile(shader,renderer);
  shader.uniforms.headwayPeopleGain=lightGain;
  shader.uniforms.headwayPeopleTint=lightTint;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    uniform vec3 headwayPeopleGain;
    uniform vec3 headwayPeopleTint;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 npcView = normalize(vViewPosition);
    vec3 npcUp = normalize(vec3(viewMatrix[1]));
    float npcTop = dot(normal, npcUp) * .5 + .5;
    float npcFace = clamp(dot(normal, npcView), 0., 1.);
    float npcSmudge = .42 + .73*npcTop + .23*npcFace;
    float npcLit = dot(outgoingLight,vec3(.2126,.7152,.0722));
    float npcAir = 1. - .83*smoothstep(.125,.64,npcLit);
    vec3 npcBase = pow(max(vec3(0.),diffuseColor.rgb),vec3(.56));
    vec3 npcHalf = normalize(npcUp + npcView*.66);
    float npcRim = pow(max(0.,dot(normal,npcHalf)),headwayPeopleGain.z);
    float npcSpec = npcRim * (.41 + .59*npcFace) * headwayPeopleGain.y;
    outgoingLight += (npcBase*npcSmudge*headwayPeopleGain.x + npcSpec) * headwayPeopleTint * npcAir;
    #include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=>base.customProgramCacheKey()+'/headway-people-diffuser-v3';
 m.needsUpdate=true;localSurfaces.set(key,m);return m;
}
// Never alpha-blend the shells of a rig independently. At arm's length
// that reveals layers below the face or clothes when transparent triangles
// sort in a different order. This screen-space mask is identical for *all*
// the rig's submeshes, preserving normal depth testing, alpha cutouts, and
// the original light model at every retained fragment.
export function riderCoverageMaterial(source,coverage){
 const m=source.clone();
 m.onBeforeCompile=(shader,renderer)=>{
  source.onBeforeCompile(shader,renderer);
  shader.uniforms.riderCoverage=coverage;
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
    uniform float riderCoverage;`)
   .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    float riderMask = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715))));
    if(riderCoverage < 1. && riderMask >= riderCoverage) discard;`);
 };
 m.customProgramCacheKey=()=>source.customProgramCacheKey()+'/rider-coverage-1';
 return m;
}
function restBounds(model){
 model.updateMatrixWorld(true);
 const box=new T.Box3();
 model.traverse(o=>{
  if(!o.isMesh||/(accessory|teeth)/i.test(o.name))return;
  if(o.isSkinnedMesh){o.computeBoundingBox();box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));}
  else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}
 });
 return box;
}
const fit=new Map();
function modelFit(key,scene){
 if(fit.has(key))return fit.get(key);
 const b=restBounds(scene), height=b.max.y-b.min.y;
 const neck=scene.getObjectByName('head');
 const neckAt=neck?.getWorldPosition(V())??V(0,height*.89,0);
 const data={height, min:b.min.y, neckAt, top:b.max.y};
 fit.set(key,data);return data;
}
// The AnimationMixer is allowed to skip binding unchanged sample values
// (for example, a paused sit during dozens of identical warm renders). Any
// extra IK or gaze we put on those bones must therefore be removed before
// the next sample, rather than assuming the mixer overwrites it every frame.
const addonBones=/^(head|pelvis|spine_0[123]|(?:(?:upperarm|lowerarm|hand|thigh|calf|foot)|(?:index|middle|ring|pinky|thumb)_0[123])_[lr])$/;
export function poseLayers(rig){
 const entries=[];
 rig.traverse(o=>{
  if(o.isBone&&addonBones.test(o.name))entries.push({o,q:o.quaternion.clone(),
   p:/^(pelvis|foot_[lr])$/.test(o.name)?o.position.clone():null});
 });
 let recorded=false;
 return {
  remove(){
   if(!recorded)return;
   for(const {o,q,p}of entries){o.quaternion.copy(q);if(p)o.position.copy(p);}
  },
  record(){
   for(const {o,q,p}of entries){q.copy(o.quaternion);if(p)p.copy(o.position);}
   recorded=true;
  }
 };
}
function headGaze(head,spine,visual){
 if(!head||!spine)return ()=>{};
 const q=()=>new T.Quaternion(),chest=q(),world=q(),turn=q(),axisQ=q();
 const reference=spine.getWorldQuaternion(q()).invert().multiply(head.getWorldQuaternion(q()));
 const side=V(),UP=V(0,1,0);
 return ({yaw,pitch,seated})=>{
  spine.getWorldQuaternion(chest).multiply(reference);
  head.getWorldQuaternion(world);
  // Donor clips can contain an extreme original head tilt during the
  // stand-to-sit transition. Keep the look constrained around the torso.
  const angle=chest.angleTo(world),limit=seated?.34:.48;
  if(angle>limit)world.slerp(chest,1-limit/angle);
  const Y=clamp(yaw,-.38,.38),P=clamp(pitch,-.11,.33);
  visual.getWorldQuaternion(axisQ);
  side.set(1,0,0).applyQuaternion(axisQ);
  world.premultiply(turn.setFromAxisAngle(side,P));
  world.premultiply(turn.setFromAxisAngle(UP,Y));
  head.quaternion.copy(head.parent.getWorldQuaternion(chest).invert().multiply(world));
 };
}
export function createPedestrian({style=0,lod='near',phase=0,bag=true,shadow=true,initialPose='idle',wear='auto',activity=null,headwear=null}={}){
 const i=((style%pool.length)+pool.length)%pool.length, look=pool[i];
 const rest=restPose(i,phase);
 const accessory=wear==='auto'?faceAccessory(look.id,i,phase):wear;
 const carried=bag===true?(look.id==='maya'?'sling':'daypack'):bag;
 const root=new T.Group(), visual=new T.Group(), bodyScale=new T.Group();
 root.add(visual);visual.add(bodyScale);
 root.name='Rider · '+look.name;
 const isBrowser=typeof document!=='undefined';
 let disposed=false, rig=null,mixer=null,head=null, pelvis=null,skinActors=[],last=0,ready=false,mode=initialPose,active=null, sat=false, bagGroup=null, baseHeight=look.height;
 let gaitSign=1,spine=null,phone=null,gaitIK=()=>{},armsIK=()=>null,focusAlpha=1,currentLight=null,gripContact=null,feet=[];
 const fades=new Map(),coverage={value:1};
 function restoreMaterials(){
  visual.traverse(o=>{
   if(!o.userData.npcFadeBase)return;
   o.material=o.userData.npcFadeBase;delete o.userData.npcFadeBase;
  });
  focusAlpha=coverage.value=1;
 }
 function masked(m){
  if(!fades.has(m.uuid))fades.set(m.uuid,riderCoverageMaterial(m,coverage));
  return fades.get(m.uuid);
 }
 const worldAt=V();
 const actions={};
 let crossed=null,layers=null,gaze=()=>{},focus=()=>{},riderProp=null;
 let poses=new Set();
 function releasePalettes(){for(const s of poses)s.dispose();poses.clear()}
 const shadowGeo=shadow&&isBrowser?new T.PlaneGeometry(.85,.75):null;
 let shadowMesh;const soles=[];
 if(shadowGeo){
  const mat=new T.MeshBasicMaterial({map:texShadow(),transparent:true,depthWrite:false,color:0xffffff,polygonOffset:true,polygonOffsetFactor:-2});
  shadowMesh=new T.Mesh(shadowGeo,mat);
  shadowMesh.visible=false;shadowMesh.position.y=.008;shadowMesh.rotation.x=-Math.PI*.5;root.add(shadowMesh);
  for(let i=0;i<2;i++){
   const contact=new T.Mesh(shadowGeo,mat.clone());contact.visible=false;contact.rotation.x=-Math.PI*.5;contact.scale.set(.297,.552,1);
   contact.material.opacity=.70;root.add(contact);soles.push(contact);
  }
 }
 function install(which=lod){
  if(disposed)return;
  const map=peopleModels();
  const key=look.id+'/'+which;
  const p=map.get(key)||map.get(look.id+'/near')||[...map.values()][0];
  if(!p || rig?.userData.model===p)return;
  const fallbackMode=mode;
  if(rig){releasePalettes();mixer?.stopAllAction();mixer?.uncacheRoot(rig);bodyScale.remove(rig);}
  for(const m of fades.values())m.dispose();fades.clear();focusAlpha=1;currentLight=null;
  rig=clone(p.scene);rig.userData.model=p;rig.rotation.y=p.facing==='-Z'?Math.PI:0;
  gaitSign=p.facing==='-Z'?-1:1;
  const f=modelFit(p.id+'/'+p.lod,p.scene);
  const K=look.height/clamp(f.height,1.52,1.98);
  const Yscale=K;
  bodyScale.scale.set(K*(look.width??1),Yscale,K);
  bodyScale.position.y=-f.min*Yscale;
  rig.traverse(o=>{
   if(!o.isMesh)return;
   fitRiderSurface(o,look.id,i);
   o.material=Array.isArray(o.material)?o.material.map(m=>materialFor(m,look,i,p.lod==='near')):materialFor(o.material,look,i,p.lod==='near');
   o.frustumCulled=false;o.receiveShadow=true;o.castShadow=false;
  });
  poses=sharePoseMatrices(rig);
  bodyScale.add(rig);head=rig.getObjectByName('head');pelvis=rig.getObjectByName('pelvis');
  spine=rig.getObjectByName('spine_03');phone=rig.getObjectByName('Phone');
  if(!(headwear&&accessory==='headphones'))fitAccessory(root,head,look,accessory,which);
  addHeadwear(root,head,look,headwear,which,phase);
  // These donor briefcases have no matched grip in our seated, walking or
  // transfer poses. Their original bind location can put a floating black
  // polygon directly in the aisle. Only the phone has a verified carrying pose.
  const briefcase=rig.getObjectByName('Briefcase');
  if(briefcase)briefcase.visible=false;
  if(phone)phone.visible=false;

  if(bagGroup)visual.remove(bagGroup.mesh);
  if(riderProp)visual.remove(riderProp.mesh);
  riderProp=createRiderProp(visual,activity,phase,which);
  rig.updateWorldMatrix(true,true);
  bagGroup=makeWornBag(visual,spine,rig,look,carried);
  gaitIK=attachGait(visual,rig,look.height,rest);
  layers=poseLayers(rig);gaze=headGaze(head,spine??pelvis,visual);
  focus=riderFocus(rig,phase+.271*i);
  armsIK=attachCabinArms(rig,visual);feet=['l','r'].map(s=>rig.getObjectByName('foot_'+s));
  mixer=new T.AnimationMixer(rig);
  for(const k of Object.keys(actions))delete actions[k];
  for(const c of p.clips){actions[c.name]=mixer.clipAction(c);}
  skinActors=[];rig.traverse(o=>{if(o.isSkinnedMesh)skinActors.push(o);});
  active=null;ready=true;setMode(fallbackMode,0);
 }
 const stopListening=whenPeopleReady(()=>install(lod));
 function modeClip(m){
  return m==='walk'?'Walk_Relaxed':(m==='carry'||m==='phone')?'Walk_Carry':m==='brisk'?'Walk_Brisk':
    /^(sit|sitDown|rise)$/.test(m)?'Sit_Stand':'Idle_Standing';
 }
 function setMode(next,blend=.21){
  mode=next;
  const a=actions[modeClip(next)]??actions.Walk_Relaxed??Object.values(actions)[0];
  if(!a)return;
  const sitNext=modeClip(next)==='Sit_Stand';
  const prior=active;
  active=a;
  if(a===prior && sat===sitNext){a.paused=sitNext||next==='phone'||next==='idle';return;}
  a.enabled=true;a.reset().setEffectiveWeight(1.0).setEffectiveTimeScale(1).play();
  if(sitNext){a.paused=true;a.time=next==='rise'?3.2:2.82;}
  else if(next==='phone'){a.paused=true;a.time=.67;}
  else if(next==='walk'||next==='brisk'||next==='carry')a.time=(phase*.618)%a.getClip().duration;
  else {a.paused=true;a.time=.027;}
  if(prior&&prior!==a&&blend>0){a.crossFadeFrom(prior,blend,false);crossed={prior,remaining:blend+.05};}
  if(prior&&prior!==a&&blend===0)prior.stop();
  sat=sitNext;
  mixer.update(0);
 }
 function animate(dt,{pose=mode,speed=0,lookYaw=0,lookDown=0,progress,reduced=false,sway=0,quality=lod,ground,absoluteFeet,shortStep=false,cabin=false,lighting=cabin?'cabin':'outdoor',grip,lap=false,reader=false}={}){
  if(disposed)return;
  if(quality!==lod){
   const old=active?.time;
   lod=quality;install(lod);
   if(active&&Number.isFinite(old))active.time=old%active.getClip().duration;
  }
  layers?.remove();
  if(mode!==pose||!active)setMode(pose,reduced?0:.21);
  if(!ready)return;
  if(currentLight!==lighting){
   currentLight=lighting;
   if(focusAlpha!==1)restoreMaterials();
   rig.traverse(o=>{
    if(!o.isMesh)return;
    const natural=o.userData.crowdDayMaterial??=o.userData.npcFadeBase??o.material;
    const surface=m=>lighting==='outdoor'&&!m.name.toLowerCase().endsWith('.body')?m:localLightMaterial(m,lighting);
    // Keeping one shader across arm's-length contact avoids compiling a
    // dozen new skin, hair and clothing variants mid-stride on the first
    // crowded platform. Include the hard shells (spectacles, headphones,
    // etc.) as well as the skinned mesh. All share one coverage value.
    const covered=isBrowser;
    const lit=m=>covered?masked(surface(m)):surface(m);
    o.userData.coverageReady=covered;
    o.material=Array.isArray(natural)?natural.map(lit):lit(natural);
    delete o.userData.npcFadeBase;
   });
  }
  const wanted=modeClip(pose),walking=wanted.startsWith('Walk')&&pose!=='phone';
  visual.rotation.z=reduced?0:sway;
  if(shadowMesh)shadowMesh.visible=true;
  if(walking && active)active.setEffectiveTimeScale(clamp(speed/(pose==='brisk'?1.62:pose==='carry'?1.19:1.24),.12,1.52));
  const playhead=reduced?0:last;
  if(mode==='phone'&&active){active.paused=true;active.time=.63+.059*Math.sin(playhead*.62+phase);}
  if(mode==='idle'&&active){active.paused=true;active.time=.018+.029*(1+Math.sin(playhead*.71+phase));}
  if(wanted==='Sit_Stand'&&active){
   active.paused=true;
   if(pose==='rise')active.time=3.06+clamp(progress??0,0,1)*2.91;
   else if(pose==='sitDown')active.time=.14+clamp(progress??0,0,1)*2.72;
   else active.time=2.86+.023*Math.sin(playhead*.68+phase);
  }
  if(crossed){
   crossed.remaining-=dt;
   if(reduced||crossed.remaining<=0){
    active?.stopFading().setEffectiveWeight(1);crossed.prior.stop();crossed=null;
   }
  }
  mixer.update(reduced?0:dt);layers?.record();last+=dt;
  const carries=activity==='coffee'&&/^(idle|sit|walk|brisk)$/.test(pose);
  const useActivity=!grip&&!shortStep&&!absoluteFeet&&(carries||activity==='book'&&cabin&&pose==='sit')?activity:null;
  if(phone)phone.visible=!useActivity&&(pose==='carry'||pose==='phone'||sat&&reader);
  gaitIK(dt,{walk:walking,idle:pose==='idle'||pose==='phone',speed,ground,absoluteFeet,reduced,phase:playhead+phase,shortStep});
  rig.updateWorldMatrix(true,true);
  const relaxed=!sat&&!grip&&!lap&&!shortStep&&!absoluteFeet&&
   (pose==='idle'||pose==='walk'||pose==='brisk'||(!phone&&(pose==='phone'||pose==='carry')));
  gripContact=grip||lap||relaxed||useActivity?armsIK({grip,lap,relaxed,walking,seated:sat,phase:playhead+phase,reduced,activity:useActivity,stance:rest,dt}):null;
  riderProp?.update(gripContact);
  if(shadowMesh){
   shadowMesh.material.opacity=(cabin?.36:lighting==='platform-tunnel'?.50:.45)*focusAlpha;
   for(const [i,sole]of soles.entries()){
    const joint=feet[i];sole.visible=!!joint&&!absoluteFeet&&quality==='near';
    if(!sole.visible)continue;
    const pos=root.worldToLocal(joint.getWorldPosition(worldAt));
    sole.position.set(pos.x,.011,pos.z+.048);
    sole.material.opacity=(cabin?.83:lighting==='platform-tunnel'?.90:.85)*focusAlpha*(1-clamp((pos.y-.10)*4.15,0,.94));
   }
  }
  const f=reduced?0:Math.sin(last*.79+phase)*.036;
  focus(last,reduced,reader||pose==='phone'||pose==='carry',lookDown,lookYaw);
  gaze({yaw:lookYaw+f,pitch:lookDown+(reduced?0:.024*Math.sin(last*.52+phase)),seated:sat});
  bagGroup?.update({seated:sat,floor:pose==='sit'&&cabin&&bagGroup.kind!=='sling'&&phase%3.1<.79,
   side:phase%1>.5?1:-1,phase});

 }
 function fadeNear(eye){
  if(!ready||!eye?.isVector3)return;
  root.getWorldPosition(worldAt);
  let dd=Math.hypot(worldAt.x-eye.x,worldAt.z-eye.z);
  if(Math.abs(eye.y-worldAt.y)>2.24)dd=Infinity;
  // A seated, reading or nodding head can lie forward of the waist.
  // Only test the joint at close range. Normal arm's-length conversations
  // and riders in an adjacent seat remain completely opaque.
  if(dd<1.1&&head){
   head.getWorldPosition(worldAt);
   const dz=Math.max(0,Math.abs(eye.y-worldAt.y)-.17);
   dd=Math.min(dd,Math.hypot(worldAt.x-eye.x,dz,worldAt.z-eye.z));
  }
  if(dd>=.57){if(focusAlpha!==1)restoreMaterials();return}
  const a=clamp((dd-.26)/.31,0,1);
  if(a===0){root.visible=false;return}
  if(focusAlpha===1){
   visual.traverse(o=>{
    if(!o.isMesh||!o.material||o.userData.coverageReady)return;
    o.userData.npcFadeBase=o.material;
    o.material=Array.isArray(o.material)?o.material.map(masked):masked(o.material);
   });
  }
  focusAlpha=coverage.value=a*a*(3-2*a);
 }
 function dispose(){
  if(disposed)return;disposed=true;stopListening();
  releasePalettes();mixer?.stopAllAction();if(rig)mixer?.uncacheRoot(rig);
  root.removeFromParent();root.clear();
  shadowGeo?.dispose();shadowMesh?.material.dispose();for(const m of soles)m.material.dispose();for(const m of fades.values())m.dispose();fades.clear();
 }
 return {root,upper:visual,style:look,animate,fadeNear,dispose,get ready(){return ready;},get contact(){return gripContact?.world?gripContact:null;},get rig(){return rig;},get bones(){return {head,pelvis};},get height(){return baseHeight;},get carry(){return carried||false;},get hull(){return rig?restBounds(rig):null;},get gaitSign(){return gaitSign;}};
}

// Build only the material keys for a walker's two detail levels. Three's
// compile path reads the mesh type and geometry flags; it does not need a
// cloned skeleton, a second avatar or any changes to the animated actor.
// Hold one reference per lighting class until the world is released: a
// detail switch disposes the actor's own coverage masks on the same frame
// that it requests fresh ones, otherwise releasing a just-compiled program.
export class PedestrianPrograms{
 constructor(){this.variants=new Map()}
 samples(style,lighting,detail){
  const i=pool.indexOf(style);
  if(i<0)return [];
  const key=style.id+'/'+detail+'/'+(lighting==='outdoor'?'sun':'inside');
  if(this.variants.has(key))return this.variants.get(key);
  const donor=peopleModels().get(style.id+'/'+detail);
  if(!donor?.scene)return [];
  const result=[],coverage={value:1};
  const sample=source=>{
   const base=materialFor(source,style,i,detail==='near');
   const m=lighting==='outdoor'&&!base.name.toLowerCase().endsWith('.body')?base:localLightMaterial(base,lighting);
   return riderCoverageMaterial(m,coverage);
  };
  donor.scene.traverse(o=>{
   if(!o.isMesh||!o.material||o.name==='Briefcase')return;
   const mesh=Object.create(o);
   mesh.material=Array.isArray(o.material)?o.material.map(sample):sample(o.material);
   result.push(mesh);
  });
  this.variants.set(key,result);
  return result;
 }
 dispose(){
  for(const meshes of this.variants.values())for(const o of meshes)
   for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();
  this.variants.clear();
 }
}
