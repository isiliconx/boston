import * as T from 'three';
import {ROAD_CAR_MODELS,roadCarGeometry,roadTyreGeometry,roadAlloyGeometry,roadContactTexture,roadLightTexture} from './bridge-traffic.js';

const LIVERY=[0xbcc3c3,0xbdb6a5,0x3d4a51,0x334b5e,0x614943,0x68332d,0x695e55,0x4b5a4a,0x292e31,0x7d8184,0xd7d8ce,0x74674f,0x393947,0x40545a];
export const roadwayPaint=i=>LIVERY[Math.abs(i|0)%LIVERY.length];
const channels={
 body:[0xffffff,1,.275,.36,0], glass:[0x60737b,0,.180,.18,0,1],
 privacy:[0x455864,0,.203,.21,0,2], windscreen:[0x74858b,0,.174,.14,0,3],
 backlite:[0x4b626d,0,.191,.19,0,4], seal:[0x222526,0,.67,.06,0],
 wheelhouse:[0x171719,0,.84,0,0], dark:[0x121619,0,.63,.075,0],
 metal:[0xa7adab,0,.32,.66,0], white:[0xd1d7d7,0,.255,.22,1],
 redlight:[0x8d201d,0,.235,.23,.89],reflect:[0x768e97,0,.16,.58,0], mirrors:[0xffffff,1,.269,.37,0]
};
function compound(parts,model){
 const xyz=[],colors=[],indices=[],scalars=[],normals=[],interiors=[];
 for(const [key,g] of Object.entries(parts)){
  if(!g?.isBufferGeometry||!channels[key])continue;
  const [hex,paint,rough,metal,signal,optics=0]=channels[key],v=new T.Color(hex),start=xyz.length/3;
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),tone=g.getAttribute('color');
  for(let i=0;i<p.count;i++){
   const value=tone?tone.getX(i):1;
   xyz.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));
   colors.push(v.r*value,v.g*value,v.b*value);
   scalars.push(paint,rough,metal,signal);
   interiors.push(optics,(p.getY(i)-model.hood)/Math.max(.32,model.height-model.hood),p.getZ(i)/model.length);
  }
  if(g.index)for(const i of g.index.array)indices.push(start+i);
  else for(let i=0;i<p.count;i++)indices.push(start+i);
  g.dispose();
 }
 const g=new T.BufferGeometry();g.setIndex(indices);
 for(const [name,vals,size] of [['position',xyz,3],['normal',normals,3],['vehBase',colors,3],['vehMaterial',scalars,4],['vehOptics',interiors,3]])g.setAttribute(name,new T.Float32BufferAttribute(vals,size));
 g.computeBoundingSphere();return g;
}
export function createRoadVehicleAssets(){
 const models=new Map(),geos=[],mats=[];
 const night={value:0},rain={value:0};
 const material=new T.MeshPhysicalMaterial({color:0xffffff,side:T.DoubleSide,clearcoat:.73,clearcoatRoughness:.167,roughness:1,metalness:1});
 const parkedMaterial=material.clone();
 function shadeVehicle(mat,parked=false){
 mat.customProgramCacheKey=()=>parked?'parked car finish v7.2':'moving car finish v7.2';
 mat.onBeforeCompile=s=>{
  s.uniforms.roadNight=night;s.uniforms.roadWet=rain;s.uniforms.roadLampPower={value:parked?0:1};
  s.vertexShader='attribute vec3 vehBase; attribute vec4 vehMaterial; attribute vec3 vehOptics; varying vec3 bodyFX, opticFX, opticN; varying vec4 surfaceFX; varying vec3 coordFX;\n'+s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    surfaceFX=vehMaterial; coordFX=position; opticFX=vehOptics; opticN=normalize(transformedNormal);
    #ifdef USE_INSTANCING_COLOR
      bodyFX=vehBase*mix(vec3(1.),instanceColor,vehMaterial.x);
    #else
      bodyFX=vehBase;
    #endif
  `);
  s.fragmentShader=`uniform float roadNight, roadWet, roadLampPower; varying vec3 bodyFX, coordFX, opticFX, opticN; varying vec4 surfaceFX;\n`+s.fragmentShader
   .replace('#include <color_fragment>',`
    diffuseColor.rgb*=bodyFX;
    float lower=1.-smoothstep(.29,.72,coordFX.y);
    diffuseColor.rgb*=1.-.083*lower;
    float windowKind=opticFX.x;
    if(windowKind>.5) {
     // Non-translucent transmission proxy: glass, dark headrests/dash and
     // real sky reflections in a single opaque instanced batch.
     float facing=abs(dot(normalize(opticN),normalize(vViewPosition)));
     float fresnel=pow(1.-facing,3.4);
     float raised=clamp(opticFX.y,0.,1.);
     float carZ=opticFX.z;
     bool endPane=windowKind>2.5;
     float horiz=endPane?abs(coordFX.x)-.36:
       min(abs(carZ+.108),abs(carZ-.145))*(windowKind<1.5?.98:1.14);
     float headrest=(1.-smoothstep(.026,.060,abs(horiz)))*
       smoothstep(.26,.35,raised)*(1.-smoothstep(.48,.56,raised));
     float seat=(1.-smoothstep(.054,.115,abs(horiz-.02)))*(1.-smoothstep(.28,.43,raised));
     float dashboard=1.-smoothstep(.13,.42,raised);
     float headliner=smoothstep(.76,.97,raised);
     float booth=(.29+.28*raised-.065*headliner)*(1.-headrest*.47)*(1.-seat*.32)*(1.-dashboard*.55);
     float frit=(smoothstep(.81,.98,raised)+1.-smoothstep(.15,.31,raised))*.27;
     float f=fract((coordFX.y+.045*abs(coordFX.x))*41.);
     float defrost=windowKind>3.5?(1.-smoothstep(.017,.056+fwidth(f),abs(f-.5)))*.053:0.;
     float shadow=(windowKind>1.5&&windowKind<2.5)?.63:1.;
     diffuseColor.rgb*=mix(booth*shadow,.89+.26*headliner,fresnel*.93+.10)*(1.-min(.47,frit));
     diffuseColor.rgb+=vec3(.072,.072,.059)*defrost;
    }else if(surfaceFX.x>.5) {
     // Paint below the upper belt gets less fill; side sheet catches a
     // narrower reflected highlight over the curved shoulder.
     float shoulder=exp(-pow(abs(coordFX.y-.72)*6.8,2.))*smoothstep(.41,.88,abs(coordFX.x));
     diffuseColor.rgb*=1.+.10*shoulder;
    }
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(surfaceFX.y-roadWet*(opticFX.x>.5?.033:.068),.098,.91);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=surfaceFX.z;')
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance += diffuseColor.rgb*surfaceFX.w*(.018+roadLampPower*(.038+roadNight*1.62));');
 };
 }
 shadeVehicle(material);shadeVehicle(parkedMaterial,true);
 const tire=roadTyreGeometry(),hub=roadAlloyGeometry(),farTire=new T.CylinderGeometry(.5,.5,1,9,1),
  farHub=new T.CylinderGeometry(.5,.5,1,9,1),shadowPlane=new T.PlaneGeometry().rotateX(-Math.PI/2);
 geos.push(tire,hub,farTire,farHub,shadowPlane);
 const tireMat=new T.MeshStandardMaterial({color:0x252822,roughness:.94}),
  hubMat=new T.MeshStandardMaterial({color:0xa7adae,metalness:.62,roughness:.41,side:T.DoubleSide,vertexColors:true}),
  farHubMat=new T.MeshStandardMaterial({color:0x747875,metalness:.43,roughness:.56}),
  contact=roadContactTexture(),
  shadowMat=new T.MeshBasicMaterial({map:contact,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 const lightMaps=[roadLightTexture(),roadLightTexture(true)];
 const casts=lightMaps.map(map=>new T.MeshBasicMaterial({map,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,
  toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2}));
 mats.push(material,parkedMaterial,tireMat,hubMat,farHubMat,shadowMat,...casts);
 function geometry(model,near){
  const id=model.id+':'+Number(near);
  if(!models.has(id)){const g=compound(roadCarGeometry(model,near),model);models.set(id,g);geos.push(g);}
  return models.get(id);
 }
 return {material,parkedMaterial,casts,night,tire,hub,farTire,farHub,shadowPlane,tireMat,hubMat,farHubMat,shadowMat,geometry,
  atmosphere(n,w){night.value=T.MathUtils.clamp(n,0,1);rain.value=T.MathUtils.clamp(w,0,1);casts[0].opacity=night.value*(.42+rain.value*.32);casts[1].opacity=night.value*rain.value*.65;},
  dispose(){for(const g of geos)g.dispose();for(const m of mats)m.dispose();contact.dispose();for(const t of lightMaps)t.dispose();}
 };
}

const U=new T.Vector3(0,1,0),E=new T.Vector3(0,0,1),Y180=new T.Quaternion().setFromAxisAngle(U,Math.PI),
 tireQ=new T.Quaternion().setFromAxisAngle(E,Math.PI/2);
export function createVehicleBatch(parent,assets,items,{label='Boston road vehicles',quality='medium',nearDistance=85,showDistance=385,projectLights=false,parked=false}={}){
 if(!items.length)return null;
 const root=new T.Group();root.name=label;parent.add(root);
 const meshes=[],models=new Map(),n=items.length;
 function batch(g,m,capacity,name,color=false){
  const b=new T.InstancedMesh(g,m,capacity);b.count=0;b.visible=false;b.frustumCulled=false;
  b.userData.sharedGeometry=true;b.name=name;b.instanceMatrix.setUsage(T.DynamicDrawUsage);
  if(color)b.setColorAt(0,new T.Color(0xffffff));
  root.add(b);meshes.push(b);return b;
 }
 for(const {model=ROAD_CAR_MODELS[0]} of items)models.set(model,(models.get(model)??0)+1);
 const packed=new Map();
 for(const [model,count]of models){
  const finish=parked?assets.parkedMaterial:assets.material;
  const far=batch(assets.geometry(model,false),finish,count,model.id+' distant shell',true);
  const near=quality==='low'?null:batch(assets.geometry(model,true),finish,count,model.id+' formed body and glazing',true);
  packed.set(model,{near,far});
 }
 const shadow=batch(assets.shadowPlane,assets.shadowMat,n,'soft tyre contact');
 const beam=projectLights?batch(assets.shadowPlane,assets.casts[0],n,'road headlights on asphalt'):null,
  redCast=projectLights?batch(assets.shadowPlane,assets.casts[1],n,'wet road tail light bloom'):null;
 const tires=batch(assets.farTire,assets.tireMat,n*4,'rolling road tyres'),
  hubs=batch(assets.farHub,assets.farHubMat,n*4,'road alloys, distant');
 const detailedTyres=quality==='low'?null:batch(assets.tire,assets.tireMat,n*4,'rounded rubber tyre sidewalls');
 const detailedHubs=quality==='low'?null:batch(assets.hub,assets.hubMat,n*4,'machined alloy spokes');
 const O=new T.Object3D(),matrix=new T.Matrix4(),basis=new T.Matrix4(),R=new T.Quaternion(),identity=new T.Quaternion(),reusable=new T.Color();
 function put(m,b,x,y,z,w,h,l,q=identity){
  O.position.set(x,y,z);O.quaternion.copy(q);O.scale.set(w,h,l);O.updateMatrix();
  matrix.multiplyMatrices(b,O.matrix);m.setMatrixAt(m.count++,matrix);
 }
 function update(sampleAt,eye=null,detail=true){
  for(const mesh of meshes)mesh.count=0;
  for(const [i,item] of items.entries()){
   const p=sampleAt(item,i);
   if(!p?.live||!p.position?.isVector3||!p.orientation?.isQuaternion)continue;
   const distance=p.viewDistance??(eye?.isVector3?eye.distanceTo(p.position):0);
   if(distance>showDistance)continue;
   const f=item.model??ROAD_CAR_MODELS[0],shell=packed.get(f);
   const hi=detail&&shell.near&&distance<nearDistance,b=hi?shell.near:shell.far;
   basis.compose(p.position,p.orientation,O.scale.setScalar(1));
   b.setMatrixAt(b.count,basis);b.setColorAt(b.count++,reusable.setHex(item.color??roadwayPaint(i)));
   put(shadow,basis,0,.016,0,f.width*1.34,1,f.length*1.13);
   if(beam&&distance<143&&assets.night.value>.09){
    put(beam,basis,0,.025,-f.length*.5-3.41,f.width*1.50,1,6.36,Y180);
    if(assets.casts[1].opacity>.025)put(redCast,basis,0,.024,f.length*.5+1.34,f.width*1.22,1,2.90);
   }
   const rad=f.wheel,W=f.id==='van'?.209:.186;
   for(const s of [-1,1])for(const dir of [-1,1]){
    const x=s*(f.width*.5-W*.371),z=dir*f.length*.286+(dir>0?.118:-.036);
    R.setFromAxisAngle(U,p.roll??0).premultiply(tireQ);
    put(hi?detailedTyres:tires,basis,x,rad,z,rad*2,W,rad*2,R);
    if(s>0)R.setFromAxisAngle(U,-(p.roll??0)).premultiply(tireQ).premultiply(Y180);
    put(hi?detailedHubs:hubs,basis,x+s*(W*.505),rad,z,f.hub*2,.030,f.hub*2,R);
   }
  }
  for(const m of meshes){
   m.visible=m.count>0;
   if(!m.visible)continue;
   m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
 }
 return {update,root,dispose(){
  root.removeFromParent();
  for(const m of meshes)m.dispose();
  root.clear();
 }};
}
