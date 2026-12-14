
/* Ground projection of the current skinned pose. One draw per actor, even
   with two independent shoe contacts. The penumbra widens with caster height;
   it is not a rigid oval or a fake directional decal cast in all rooms. */
import * as T from 'three';

const v=()=>new T.Vector3(), floorLocal=v(), floorWorld=v(), sunLocal=v(), worldPosition=v(), lightAt=v(), lightTarget=v();
const inverse=new T.Matrix4(), white=new T.Color(0x262523), lampCache=new WeakMap();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const S=[
 ['pelvis','spine_03',.171,.206],['spine_03','head',.147,.096],['head','head',.103,.116,.11],
 ['upperarm_l','lowerarm_l',.068,.050],['lowerarm_l','hand_l',.046,.044],
 ['upperarm_r','lowerarm_r',.068,.050],['lowerarm_r','hand_r',.046,.044],
 ['thigh_l','calf_l',.113,.081],['calf_l','foot_l',.078,.055],
 ['thigh_r','calf_r',.113,.081],['calf_r','foot_r',.078,.055]
];
function sceneSun(root){
 let scene=root;
 while(scene.parent)scene=scene.parent;
 if(lampCache.has(scene))return lampCache.get(scene);
 const lamps=[];
 // Directional lights live at the scene level in Headway's renderers.
 for(const child of scene.children){
  if(child.isDirectionalLight)lamps.push(child);
  else if(child.isGroup&&child.children.length<18)
   for(const lamp of child.children)if(lamp.isDirectionalLight)lamps.push(lamp);
 }
 if(lamps.length)lampCache.set(scene,lamps);
 return lamps;
}
const vertex=/* glsl */ `
 varying vec2 floorAt;
 varying vec3 streetLightAt;
 uniform vec4 extent;
 uniform mat4 architectureShadowMatrix;
 void main(){
  floorAt=mix(extent.xy,extent.zw,uv);
  vec4 world=modelMatrix*vec4(position,1.);
  streetLightAt=(architectureShadowMatrix*vec4(world.xyz+vec3(0.,.026,0.),1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`;
const fragment=/* glsl */ `
 varying vec2 floorAt;
 varying vec3 streetLightAt;
 #include <packing>
 uniform sampler2D architectureShadow;
 uniform vec2 architectureBias;
 uniform vec4 jointA[11],jointB[11];
 uniform vec3 nearFoot[2];
 uniform float direct,ambient,mask;
 uniform vec3 tint;
 float streetSun(){
  if(architectureBias.x<.00001||any(lessThan(streetLightAt,vec3(0.)))||any(greaterThan(streetLightAt,vec3(1.))))return 1.;
  vec2 d=vec2(architectureBias.x*.62,0.);
  float z=streetLightAt.z+architectureBias.y;
  vec2 p=streetLightAt.xy;
  return .25*(step(z,unpackRGBAToDepth(texture2D(architectureShadow,p-d)))+
    step(z,unpackRGBAToDepth(texture2D(architectureShadow,p+d)))+
    step(z,unpackRGBAToDepth(texture2D(architectureShadow,p-d.yx)))+
    step(z,unpackRGBAToDepth(texture2D(architectureShadow,p+d.yx))));
 }
 float underShoe(vec3 p){
  vec2 uv=(floorAt-p.xy)*vec2(11.9,7.1);
  float sole=1.-smoothstep(.75,1.38,length(uv));
  return sole*p.z;
 }
 void main(){
  float shade=0.;
  if(direct>.009)for(int i=0;i<11;i++){
   vec4 a=jointA[i],b=jointB[i];
   vec2 d=b.xy-a.xy;
   float t=clamp(dot(floorAt-a.xy,d)/max(.00001,dot(d,d)),0.,1.);
   vec4 s=mix(a,b,t);
   float r=distance(floorAt,s.xy)-s.z;
   float alpha=1.-smoothstep(-s.w*.48,s.w,max(-.3,r));
   shade=max(shade,alpha);
  }
  if(shade>.003)shade*=streetSun();
  float contact=max(underShoe(nearFoot[0]),underShoe(nearFoot[1]));
  vec2 contactCenter=(nearFoot[0].xy+nearFoot[1].xy)*.50;
  vec2 radial=(floorAt-contactCenter)*vec2(3.0,2.62);
  float base=(1.-smoothstep(.18,1.28,length(radial)))*ambient*.39;
  float alpha=(1.-(1.-shade*direct)*(1.-contact*ambient)*(1.-base))*mask;
  if(alpha<.003)discard;
  gl_FragColor=vec4(tint,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;

export function personShadow(root){
 const geometry=new T.PlaneGeometry(1,1,2,2).rotateX(-Math.PI/2);
 const attr=geometry.getAttribute('position'),UV=geometry.getAttribute('uv');
 const A=Array.from({length:S.length},()=>new T.Vector4()),B=Array.from({length:S.length},()=>new T.Vector4()),
  nearFoot=[v(),v()];
 const U={extent:{value:new T.Vector4()},jointA:{value:A},jointB:{value:B},nearFoot:{value:nearFoot},
  direct:{value:0},ambient:{value:.64},mask:{value:0},tint:{value:white},
  architectureShadow:{value:null},architectureShadowMatrix:{value:new T.Matrix4()},architectureBias:{value:new T.Vector2()}};
 const material=new T.ShaderMaterial({uniforms:U,vertexShader:vertex,fragmentShader:fragment,transparent:true,
  side:T.DoubleSide,forceSinglePass:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-2});
 const mesh=new T.Mesh(geometry,material);
 mesh.name='Animated rider ground contact';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3;
 root.add(mesh);
 let sunLamp=null;
 mesh.onBeforeRender=renderer=>{
  const s=sunLamp?.shadow;
  // The renderer has already drawn its architecture map for this frame.
  // Keep contact in that shade, but do not add direct sun shadow to it.
  if(U.direct.value>.009&&sunLamp?.castShadow&&s?.map&&renderer.shadowMap.enabled&&renderer.shadowMap.type!==T.VSMShadowMap){
   U.architectureShadow.value=s.map.texture;U.architectureShadowMatrix.value.copy(s.matrix);
   U.architectureBias.value.set(1/s.mapSize.x,s.bias-.00007);
  }else{U.architectureShadow.value=null;U.architectureBias.value.set(0,0);}
  material.uniformsNeedUpdate=true;
 };
 let chain=[],feet=[],outer={minX:0,minZ:0,maxX:0,maxZ:0};
 function attach(rig){
  chain=S.map(([a,b,r0,r1,adjust])=>({a:rig.getObjectByName(a),b:rig.getObjectByName(b),r0,r1,adjust:adjust??0}));
  feet=['foot_l','foot_r'].map(n=>rig.getObjectByName(n));
 }
 function visit(x,z,r){
  outer.minX=Math.min(outer.minX,x-r);outer.minZ=Math.min(outer.minZ,z-r);
  outer.maxX=Math.max(outer.maxX,x+r);outer.maxZ=Math.max(outer.maxZ,z+r);
 }
 function joint(out,bone,radius,dy=0){
  if(!bone){out.set(0,0,.001,.001);return}
  worldPosition.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse);
  const h=Math.max(0,worldPosition.y+dy),mag=Math.min(2.55,h/Math.max(.17,sunLocal.y));
  const x=worldPosition.x-sunLocal.x*mag,z=worldPosition.z-sunLocal.z*mag;
  const soften=.046+h*.051+(1-sunLocal.y)*.033;
  out.set(x,z,radius,soften);visit(x,z,radius+soften+.03);
 }
 function update({alpha=1,lighting='outdoor',sun,sunAmount,contactGround,contactSun=1,seated=false,shortStep=false}={}){
  mesh.visible=alpha>.005&&!!feet[0];
  U.mask.value=alpha;
  if(!mesh.visible)return;
  // Project only when the caller supplies the walk's ground. Rail
  // platforms and cars keep sole contact, not a shadow floating over rails.
  const daylight=lighting==='outdoor'&&!shortStep&&(!!contactGround||!!sun);
  let intensity=0;sunLamp=null;
  if(daylight){
   if(sun?.isVector3){sunLocal.copy(sun);intensity=sunAmount??.8;}
   else{
    const lamps=sceneSun(root);
    const lamp=lamps?.reduce((a,b)=>!a||b.intensity>a.intensity?b:a,null);
    if(lamp){
     sunLamp=lamp;
     lamp.getWorldPosition(lightAt);lamp.target.getWorldPosition(lightTarget);
     sunLocal.copy(lightAt).sub(lightTarget);intensity=clamp((lamp.intensity-.22)/2.3,0,1);
    }
   }
  }
  root.updateWorldMatrix(true,false);
  inverse.copy(root.matrixWorld).invert();
  if(intensity>0){sunLocal.transformDirection(inverse);intensity*=clamp((sunLocal.y-.12)/.36,0,1);}
  U.direct.value=clamp(intensity*.48*(sunLamp?.castShadow?1:contactSun),0,.48);
  U.ambient.value=seated?.54:lighting==='platform-tunnel'?.65:.68;
  outer.minX=-.24;outer.maxX=.24;outer.minZ=-.24;outer.maxZ=.24;
  if(U.direct.value>.006)for(let i=0;i<chain.length;i++){
   const {a,b,r0,r1,adjust}=chain[i];
   joint(A[i],a,r0,adjust);joint(B[i],b,r1,adjust);
  }
  for(let j=0;j<feet.length;j++){
   const b=feet[j];
   if(!b)continue;
   worldPosition.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inverse);
   const w=(1-clamp((worldPosition.y-.102)*7.7,0,.91))*(seated?.85:1);
   nearFoot[j].set(worldPosition.x,worldPosition.z+.046,w);
   visit(worldPosition.x,worldPosition.z+.05,.302);
  }
  U.extent.value.set(outer.minX,outer.minZ,outer.maxX,outer.maxZ);
  for(let i=0;i<attr.count;i++){
   const x=T.MathUtils.lerp(outer.minX,outer.maxX,UV.getX(i)),z=T.MathUtils.lerp(outer.minZ,outer.maxZ,UV.getY(i));
   let y=.007;
   if(contactGround){
    floorWorld.set(x,0,z).applyMatrix4(root.matrixWorld);
    const q=contactGround(floorWorld);
    if(q?.isVector3)y=clamp(floorLocal.copy(q).applyMatrix4(inverse).y+.007,-.45,.45);
   }
   attr.setXYZ(i,x,y,z);
  }
  attr.needsUpdate=true;
 }
 return {attach,update,mask(a){U.mask.value=a;},dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}};
}
