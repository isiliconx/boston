import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {clamp,hash,rng,materials,facadeCount} from './city-materials.js';
import {Y,MeshBatch,polygon,groundPolygon,terrainGrid,unpack,building,road,boundsOf,roadDist2,pointIn,parkTrees,sceneryTrees,lamp,addBox} from './city-geometry.js';
import {landmarks} from './city-landmarks.js';
import {createReflection} from './city-reflection.js';
import {getTerrain} from './city-terrain.js';
export {getTerrain} from './city-terrain.js';
const C=n=>new T.Color(n);
const CUSTOM_SURVEYED=new Set([34619]);
const roadPoints=(flat,s)=>{
 const p=[];
 for(let k=0;k+1<flat.length;k+=2)p.push([flat[k]/s,flat[k+1]/s]);
 return p;
};
const square=s=>[[[0,0],[s,0],[s,s],[0,s]]];
const dist=(x,z,a,b)=>Math.abs(x-a)+Math.abs(z-b);
const meshKeys=['ground','road','paint','paving','trim','roof','grass','bulbs',...Array.from({length:facadeCount},(_,i)=>'f'+i)];
const createBatches=()=>Object.fromEntries(meshKeys.map(k=>[k,new MeshBatch()]));
function finish(g,batches,mat,shadow=false,cast=false){
 for(const k in batches){
  if(!batches[k].size)continue;
  const material=k[0]==='f'&&k.length===2?mat.facades[Number(k[1])]:mat[k];
  const mesh=new T.Mesh(batches[k].geometry(),material);
  mesh.receiveShadow=shadow;mesh.castShadow=cast&&(k[0]==='f'||k==='roof'||k==='trim');g.add(mesh);
 }
}
function free(g){
 g.traverse(o=>{if(o.isMesh&&!o.userData.sharedGeometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose()});
 g.removeFromParent();g.clear();
}
function roadTraffic(g,rows,shared,mat,seed,size){
 const cars=[],colors=[0x787e87,0x354752,0x712928,0xd1d0c2,0x685e58,0x213241,0xc4a054,0x45484f];
 let r=rng(seed);
 for(const row of rows){
  const {pts,width,cls,heights,len}=row;
  if(r()<.37 || len<31 || cls>1 && r()<.52)continue;
  const segments=[];let miles=0;
  for(let i=1;i<pts.length;i++){
   const [x,z]=pts[i-1],[u,v]=pts[i],l=Math.hypot(u-x,v-z);
   if(l<.35)continue;segments.push({x,z,dx:(u-x)/l,dz:(v-z)/l,a:heights[i-1],b:heights[i],at:miles,l});miles+=l;
  }
  if(!segments.length||miles<31)continue;
  const count=cls===0?Math.min(5,1+Math.floor(miles/65)):Math.min(3,1+Math.floor(miles/80));
  const path={miles,segments,side:Math.min(3.3,Math.max(1.46,width*.23))};
  for(let i=0;i<count;i++){
   cars.push({path,speed:cls===0?15+r()*6:5.8+r()*6,phase:r()*miles,sign:r()>.44?1:-1,color:C(colors[Math.floor(r()*colors.length)]),w:1.68+r()*.37,len:3.7+r()*.98,hi:.96+r()*.26,van:r()>.89});
   if(cars.length>=16)break;
  }
  if(cars.length>=16)break;
 }
 if(!cars.length)return null;
 const body=new T.InstancedMesh(shared.roundCar,shared.carBody,cars.length);
 const top=new T.InstancedMesh(shared.roundCar,shared.carGlass,cars.length);
 const rubber=new T.InstancedMesh(shared.carWheel,shared.rubber,cars.length*4);
 const lamps=new T.InstancedMesh(shared.carBox,shared.autoLamp,cars.length*4);
 const shadow=new T.InstancedMesh(shared.carBox,shared.contact,cars.length);
 const all=[body,top,rubber,lamps,shadow];
 for(const m of all){m.userData.sharedGeometry=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.boundingSphere=new T.Sphere(new T.Vector3(size*.5,20,size*.5),size*.78+54);g.add(m)}
 cars.forEach((p,i)=>{
  body.setColorAt(i,p.color);top.setColorAt(i,C(p.van?0x68737a:0x344451));
  for(let n=0;n<4;n++)lamps.setColorAt(i*4+n,C(n<2?0xfff3e4:0xe33e22));
 });
 const O=new T.Object3D();
 return {update(time){
  for(let i=0;i<cars.length;i++){
   const p=cars[i],m=p.path.miles;
   const off=((p.phase+p.speed*time*p.sign)%m+m)%m;
   const s=p.path.segments.find(v=>v.at+v.l>=off)??p.path.segments.at(-1),delta=off-s.at;
   const x=s.x+s.dx*delta-s.dz*p.sign*p.path.side,z=s.z+s.dz*delta+s.dx*p.sign*p.path.side;
   const y=T.MathUtils.lerp(s.a,s.b,clamp(delta/s.l,0,1)),heading=Math.atan2(s.dx*p.sign,s.dz*p.sign),co=Math.cos(heading),si=Math.sin(heading);
   const taper=clamp(Math.min(off,m-off)*.53,.002,1);
   const t=(mesh,j,u,v,h,w,hi,l,roll=0)=>{
    O.position.set(x+u*co+v*si,y+h,z-u*si+v*co);O.rotation.set(0,heading,roll,'YXZ');
    O.scale.set(w*taper,hi*taper,l*taper);O.updateMatrix();mesh.setMatrixAt(j,O.matrix);
   };
   t(body,i,0,0,.56,p.w,.67,p.len);
   t(top,i,0,-.12,p.hi,p.w*.86,p.van?.94:.53,p.len*(p.van?.70:.48));
   t(shadow,i,0,0,.013,p.w*1.04,.014,p.len*.97);
   for(let k=0;k<4;k++){
    const si=k%2?1:-1,fr=k<2?1:-1;
    t(rubber,i*4+k,si*p.w*.475,fr*p.len*.32,.30,.59,.24,.59,Math.PI/2);
    t(lamps,i*4+k,si*p.w*.341,fr*(p.len*.489),.56,.28,.132,.085);
   }
  }
  for(const m of all)m.instanceMatrix.needsUpdate=true;
 }};
}
function clearance(path,frame,tileSize){
 const map=new Map();
 const sections=path?.sections??[];
 for(let i=0;i<sections.length;i++){
  const s=sections[i];
  const ranges=s.type==='tunnel'?
   [[s.start,Math.min(s.start+105,s.end)],[Math.max(s.start,s.end-105),s.end]]:
   s.type==='surface'||s.type==='street' ? [[s.start,s.end]] : [];
  for(const [start,end] of ranges)for(let d=start;d<=end+.001;d+=9){
   const p=frame(d)?.position;if(!p)continue;
   const r=s.type==='tunnel'?23:s.type==='street'?4.8:7.3;
   for(let ix=Math.floor((p.x-r)/tileSize);ix<=Math.floor((p.x+r)/tileSize);ix++)
    for(let iz=Math.floor((p.z-r)/tileSize);iz<=Math.floor((p.z+r)/tileSize);iz++){
     const k=ix+','+iz;if(!map.has(k))map.set(k,[]);
     map.get(k).push([p.x-ix*tileSize,p.z-iz*tileSize,r]);
    }
  }
 }
 return map;
}
function railDatum(path,frame){
 const data=new Map(),size=192;
 for(const s of path?.sections??[]){
  if(s.type==='bridge'||s.type==='viaduct')continue;
  const ranges=s.type==='tunnel'?
   [[s.start,Math.min(s.start+80,s.end)],[Math.max(s.start,s.end-80),s.end]]:
   [[s.start,s.end]];
  for(const [start,end] of ranges){
   let f=frame(start),endD=end;
   for(let d=Math.min(start+32,endD);d<=endD+.001;d+=32){
    const next=frame(d);
    if(f?.position&&next?.position){
     const a=f.position,b=next.position;
     const r=s.type==='tunnel'?90:135;
     let o={a,b,r,type:s.type};
     for(let i=Math.floor((Math.min(a.x,b.x)-r)/size);i<=Math.floor((Math.max(a.x,b.x)+r)/size);i++)
      for(let j=Math.floor((Math.min(a.z,b.z)-r)/size);j<=Math.floor((Math.max(a.z,b.z)+r)/size);j++){
       const k=i+','+j;if(!data.has(k))data.set(k,[]);
       data.get(k).push(o);
      }
    }
    f=next;
    if(d>=endD||d+32>endD+.001){
     if(d<endD-3){d=endD-32;continue}
     break;
    }
   }
  }
 }
 return function(x,z,y){
  const arr=data.get(Math.floor(x/size)+','+Math.floor(z/size));
  if(!arr)return y;
  let closest=99999,ref=y,rad=100;
  for(const {a,b,r} of arr){
   const dx=b.x-a.x,dz=b.z-a.z,L2=dx*dx+dz*dz;
   if(L2<1)continue;
   const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/L2,0,1);
   const dist=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
   if(dist<closest&&dist<r*r){closest=dist;ref=a.y+(b.y-a.y)*t+Y.ground;rad=r;}
  }
  if(closest>rad*rad)return y;
  const q=clamp((Math.sqrt(closest)-15)/(rad-15),0,1),w=q*q*(3-2*q);
  return ref+(y-ref)*w;
 };
}
function foliageGeometry(detail){
 const g=new T.IcosahedronGeometry(1,detail),a=g.attributes.position,n=g.attributes.normal;
 const uv=g.attributes.uv;
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
  const warp=1 + .15*Math.sin(14*x-5*z+3*y)*Math.cos(11*z+2.7*y-1.2*x)+.099*Math.sin(23*y-6*x);
  a.setXYZ(i,x*warp,y*warp,z*warp);
  n.setXYZ(i,x,y,z);
  uv.setXY(i,uv.getX(i)*1.75,uv.getY(i)*1.4);
 }
 g.computeBoundingSphere();return g;
}
function drawOpenWater(tiles,size,scale,material,root){
 const mats=new Map;
 for(const [key,t] of Object.entries(tiles)){
  if(!t.w?.length)continue;
  const [ix,iz]=key.split(',').map(Number),k=Math.floor(ix/8)+','+Math.floor(iz/8);
  if(!mats.has(k))mats.set(k,new MeshBatch());
  const batch=mats.get(k);
  for(const packed of t.w){
   const ring=unpack(packed,scale).map(p=>p.map(([x,z])=>[x+ix*size,z+iz*size]));
   polygon(batch,ring,Y.water,material.color);
  }
 }
 for(const batch of mats.values())if(batch.size)root.add(new T.Mesh(batch.geometry(),material));
}
function appendHorizon(batch,outline,y,top,c){
 if(outline.length<3)return;
 polygon(batch,[outline],top,c,.01);
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length];
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(l<.06)continue;
  batch.quad([a[0],y,a[1]],[b[0],y,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],[dz/l,0,-dx/l],null,c);
 }
}
export function createCity({scene,data,terrain=data?.terrain,project,unproject,path,frame}){
 if(!data?.tiles||!data.tileSize||typeof document==='undefined')return {update(){},dispose(){},stats(){return {terrain:false}}};
 const terrainAt=(x,z)=>getTerrain(terrain,x,z);
 const flatten=railDatum(path,frame);
 const worldTerrain=(x,z)=>flatten(x,z,terrainAt(x,z));
 const world=new T.Group();world.name='Boston · MassGIS surface';scene.add(world);
 const resources=materials(),{mat}=resources;
 const far=new T.Group();far.name='Boston skyline';
 const allWater=new T.Group();allWater.name='Boston water horizons';world.add(allWater);
 const backdrop=new T.Mesh(new T.PlaneGeometry(85000,85000),new T.MeshStandardMaterial({color:0x3c4844,roughness:1,depthWrite:false}));
 backdrop.name='City distant ground backdrop';
 backdrop.rotation.x=-Math.PI/2;backdrop.position.y=-105;backdrop.renderOrder=-30;
 // The distant fallback is never allowed to participate in surface depth.
 // Establish real water depth before any opaque streets, bridge or city.
 world.add(backdrop);
 world.add(far);
 const size=data.tileSize,S=data.scale;
 drawOpenWater(data.tiles,size,S,mat.water,allWater);
 for(const surface of allWater.children)surface.renderOrder=-20;
 const reflection=createReflection(data,worldTerrain,resources.waterProbe,scene);
 // Refresh before Three.js starts its primary scene render state. Switching
 // FBOs during a water draw interrupted the multisampled color/depth pass.
 const previousBegin=scene.onBeforeRender;
 const beginCityReflection=function(renderer,activeScene,camera,target){
  previousBegin.call(this,renderer,activeScene,camera,target);
  if(world.visible&&allWater.visible&&!activeScene.overrideMaterial)reflection.before(renderer,activeScene,camera);
 };
 scene.onBeforeRender=beginCityReflection;
 const roots=new Map, queue=[];
 const coverage=clearance(path,frame,size);
 const shared={
  trunk:new T.CylinderGeometry(.46,1,1,7,1),leaves:foliageGeometry(1),leavesFar:foliageGeometry(0),
  carBox:new T.BoxGeometry(),roundCar:new RoundedBoxGeometry(1,1,1,1,.16),carWheel:new T.CylinderGeometry(.49,.49,1,8,1),
  carBody:new T.MeshStandardMaterial({color:0xffffff,metalness:.30,roughness:.41}),
  carGlass:new T.MeshStandardMaterial({color:0xffffff,metalness:.3,roughness:.27}),
  rubber:new T.MeshStandardMaterial({color:0x151513,roughness:1}),
  autoLamp:new T.MeshStandardMaterial({color:0xffffff,emissive:0xffdb98,emissiveIntensity:.07}),
  lampPool:new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false}),
  contact:new T.MeshBasicMaterial({color:0x10181b,transparent:true,opacity:.36,depthWrite:false}),
 };
const skyline=createBatches(),backgroundBlocks=new Map(),horizonNear={value:1800};
 const horizonMaterial=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.94,side:T.DoubleSide});
 horizonMaterial.onBeforeCompile=shader=>{
  shader.uniforms.cityHorizonNear=horizonNear;
  shader.vertexShader='varying vec3 cityBlockPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncityBlockPosition = (modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='varying vec3 cityBlockPosition;\nuniform float cityHorizonNear;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
   float r=length(cityBlockPosition.xz-cameraPosition.xz),o=fract(sin(dot(gl_FragCoord.xy,vec2(12.563,61.728)))*42651.334);
   if (r<cityHorizonNear+o*170.0) discard;
  `);
 };
 let heights=0;
 const distantColors=[C(0x897266),C(0x987b70),C(0xaab0a7),C(0x6e8b9b),C(0x8e9184),C(0x7b7f81),C(0x676961)];
 for(const [key,t] of Object.entries(data.tiles)){
  if(!t.b)continue;
  const [ix,iz]=key.split(',').map(Number),boxKey=Math.floor(ix/3)+','+Math.floor(iz/3);
  for(const [h,style,known,id,poly] of t.b){
   if(CUSTOM_SURVEYED.has(id))continue;
   if(h/S>=44&&known){
    const g=unpack(poly,S).map(r=>r.map(([x,z])=>[x+ix*size,z+iz*size]));
    const b=boundsOf(g[0]);building(skyline,g,h/S,style,id,'far',worldTerrain((b[0]+b[2])/2,(b[1]+b[3])/2));heights++;
   }else if(h/S>12.6&&ix*size>-9000&&ix*size<4050&&iz*size>-5700&&iz*size<5600&&hash(id,ix+iz)<.73){
    const f=poly[0];
    const g=[];
    for(let j=0;j<f.length;j+=f.length>28?4:2)g.push([f[j]/S+ix*size,f[j+1]/S+iz*size]);
    const b=boundsOf(g),x=(b[0]+b[2])*.5,z=(b[1]+b[3])*.5;
    if((b[2]-b[0])*(b[3]-b[1])<135)continue;
    if(!backgroundBlocks.has(boxKey))backgroundBlocks.set(boxKey,new MeshBatch());
    const y=worldTerrain(x,z);appendHorizon(backgroundBlocks.get(boxKey),g,y-1,y+h/S-.36,distantColors[style].clone().multiplyScalar(.77+hash(id,ix)*.24));
   }
  }
 }
 finish(far,skyline,mat);
 const horizonMeshes=[];
 for(const block of backgroundBlocks.values())if(block.size){const mesh=new T.Mesh(block.geometry(),horizonMaterial);far.add(mesh);horizonMeshes.push(mesh);}
 const custom=landmarks(world,project,worldTerrain);
 let lod='',ox=Infinity,oz=Infinity,wi=0;
 function* buildTile(ix,iz,level){
  const key=ix+','+iz,raw=data.tiles[key];
  const g=new T.Group(), detailed=level==='near';
  g.position.set(ix*size,0,iz*size);
  const bat=createBatches(),green=C(0xd8d4b7),concrete=C(0xe0dfd2);
  const rawGround=(x,z)=>worldTerrain(ix*size+x,iz*size+z),grid=level==='near'?30:level==='mid'?52:75;
  const segments=16,step=size/segments,heights=new Float32Array((segments+1)*(segments+1));heights.fill(NaN);
  const heightNode=(i,j)=>{
   if(i<0||i>segments||j<0||j>segments)return rawGround(i*step,j*step);
   const k=j*(segments+1)+i;
   if(Number.isNaN(heights[k]))heights[k]=rawGround(i*step,j*step);
   return heights[k];
  };
  const groundAt=(x,z)=>{
   const i=Math.floor(x/step),j=Math.floor(z/step),u=x/step-i,v=z/step-j;
   const a=heightNode(i,j),b=heightNode(i+1,j),c=heightNode(i,j+1);
   return u+v<=1?a+(b-a)*u+(c-a)*v:heightNode(i+1,j+1)*(u+v-1)+b*(1-v)+c*(1-u);
  };
  const drape=(pos,y,center)=>{
   // Longitudinal bridge grades are explicit; drape only terrain-following pavement.
   const base=groundAt(...center);
   return Math.abs(y-base)<.7 ? y+groundAt(...pos)-base :y;
  };
  const skip=coverage.get(key)??[];
  const variants=hash(ix,iz);
  const footprints=[];
  let groupCount=0;
  for(const [, , , ,co] of raw?.b??[]){
   if(groupCount++%52===0)yield;
   const r=unpack(co,S);if(!r.length)continue;
   footprints.push({r,b:boundsOf(r[0])});
  }
  function clear(poly){
   if(!poly.length||!skip.length)return true;
   const ring=poly[0],b=boundsOf(ring);
   for(const [x,z,r] of skip){
    if(x<b[0]-r||x>b[2]+r||z<b[1]-r||z>b[3]+r)continue;
    if(pointIn(x,z,ring)&&!poly.slice(1).some(h=>pointIn(x,z,h)))return false;
    for(let i=0;i<ring.length;i++)if(roadDist2(x,z,ring[i],ring[(i+1)%ring.length])<r*r)return false;
   }
   return true;
  }
  const water=(raw?.w??[]).map(r=>unpack(r,S));
  const land=raw?.l?raw.l.map(r=>unpack(r,S)):[square(size)];
  if(raw?.l){for(const p of land)groundPolygon(bat.ground,p,groundAt,concrete,grid);}
  else terrainGrid(bat.ground,size,groundAt,concrete,segments);
  if(water.length){
   for(const p of water)for(let j=0;j<p[0].length;j++){
    const a=p[0][j],b=p[0][(j+1)%p[0].length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len<1.2||(Math.abs(a[0]-b[0])<.001&&(a[0]<.1||a[0]>size-.1))||(Math.abs(a[1]-b[1])<.001&&(a[1]<.1||a[1]>size-.1)))continue;
    bat.trim.quad([a[0],-2.1,a[1]],[b[0],-2.1,b[1]],[b[0],groundAt(...b),b[1]],[a[0],groundAt(...a),a[1]],[-dz/len,0,dx/len],null,C(0x585b53));
   }
  }
  const wet=(x,z)=>water.some(p=>pointIn(x,z,p[0])&&!p.slice(1).some(h=>pointIn(x,z,h)));
  const parkBoxes=[];
  let trees=[];
  for(const pp of raw?.p??[]){
   const p=unpack(pp,S);
   groundPolygon(bat.grass,p,(x,z)=>groundAt(x,z)+.055,green,grid);
   if(detailed)trees.push(...parkTrees(p,Math.floor(variants*20e6)));
   if(p[0])parkBoxes.push({p,b:boundsOf(p[0])});
  }
  const backedByTrees=(x,z)=>parkBoxes.some(({p,b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&pointIn(x,z,p[0]));
  const roomAt=(x,z,margin=2)=>{
   for(const {r,b} of footprints){
    if(x<b[0]-margin||x>b[2]+margin||z<b[1]-margin||z>b[3]+margin)continue;
    if(pointIn(x,z,r[0]))return false;
    for(let k=0;k<r[0].length;k++)if(roadDist2(x,z,r[0][k],r[0][(k+1)%r[0].length])<margin*margin)return false;
   }
   return !skip.some(([u,v,r])=>((x-u)**2+(z-v)**2)<(r+margin)**2)&&!wet(x,z);
  };
  for(const [h,style,known,id,rr,rise=0] of raw?.b??[]){
   if(groupCount++%28===0)yield;
   if(CUSTOM_SURVEYED.has(id))continue;
   if(h/S>=44&&known)continue;
   if(level==='terrain'&&h/S<15)continue;
   const poly=unpack(rr,S);
   if(clear(poly)){
    const bb=boundsOf(poly[0]);
    const sample=poly[0].filter((_,i)=>i%Math.max(1,Math.floor(poly[0].length/9))===0).map(v=>groundAt(...v));
    const base=Math.min(groundAt((bb[0]+bb[2])/2,(bb[1]+bb[3])/2),...sample)-.16;
    const neighborhood=Math.hypot(ix*size+(bb[0]+bb[2])*.5-ox,iz*size+(bb[1]+bb[3])*.5-oz);
    const ornament=detailed&&neighborhood<(lod==='high'?280:lod==='low'?92:188);
    building(bat,poly,h/S,style,id,level,base,rise/S,ornament);
   }
  }
  const rows=[],pools=[];
  for(const [cls,wi,bridge,rr] of raw?.r??[]){
   if(groupCount++%16===0)yield;
   if(level==='terrain' && cls>1)continue;
   const line=roadPoints(rr,S);if(line.length<2)continue;
   const pts=[];
   for(let i=0;i<line.length-1;i++){
    const a=line[i],b=line[i+1];pts.push(a);
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/16);
    for(let j=1;j<n;j++)pts.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
   }
   pts.push(line.at(-1));
   const mid=pts[Math.floor(pts.length/2)];
   const centerLonLat=unproject(ix*size+mid[0],iz*size+mid[1]);
   // The river crossing is part of the dedicated track/bridge model.
   if(bridge===2|| (Math.abs((centerLonLat.lon+71.075)*.49-(centerLonLat.lat-42.3632))<.00037&&centerLonLat.lon>-71.0781&&centerLonLat.lon< -71.0716&&centerLonLat.lat>42.3601&&centerLonLat.lat<42.3655&&wet(mid[0],mid[1])))continue;
   if(bridge===3)continue;
   const w=wi/S;
   let len=0;for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
   // Under-river highways are not above-ground scenery.
   const allWater=pts.every(p=>wet(...p));
   if(allWater&&cls<=1&&!bridge&&len>170)continue;
   const offsets=pts.map(([x,z])=>wet(x,z)?(bridge===1?5.4:.1):groundAt(x,z)+.055);
   road(bat,pts,cls,w,offsets,detailed,drape);
   if(detailed)rows.push({pts,original:line,width:w,cls,heights:offsets,len});
  }
  if(detailed){
   const roadNear=(x,z,margin)=>rows.some(({pts,width})=>{
    const bound=(width*.53+margin)**2;
    for(let i=1;i<pts.length;i++)if(roadDist2(x,z,pts[i-1],pts[i])<bound)return true;
    return false;
   });
   trees=trees.filter(([x,z])=>roomAt(x,z,2.6)&&!roadNear(x,z,2.8));
   for(const row of rows){
    if(groupCount++%12===0)yield;
    const {original:pts,width,cls,len}=row;
    if(len<16)continue;
    for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
     if(l<15)continue;
     const nx=-dz/l,nz=dx/l,flip=hash(ix*size+Math.floor(a[0]),iz*size+Math.floor(b[1]))>.5?1:-1;
     for(let t=9+hash(ix,i)*9;t<l-2;t+=32+hash(iz,i)*8){
      for(const side of [flip]){
       const x=a[0]+dx*t/l+nx*(width*.5+1.65)*side,z=a[1]+dz*t/l+nz*(width*.5+1.65)*side;
       if(x<1||x>size-1||z<1||z>size-1||!roomAt(x,z,1.1)||roadNear(x,z,.85))continue;
       const h=groundAt(x,z)+.144;
       if(cls<=1||hash(Math.floor(x),Math.floor(z))>.49){
        lamp(bat,x,h,z,Math.atan2(-nz*side,-nx*side),cls);
        pools.push([x-nx*side*1.9,z-nz*side*1.9,cls===1?7.2:5.8]);
       }
       if(cls!==0&&hash(Math.floor(x*.81),Math.floor(z*.57))>.53&&!backedByTrees(x,z)){
        const u=x+dx/l*7.6+nx*side*.64,v=z+dz/l*7.6+nz*side*.64;
        if(roomAt(u,v,2)&&!roadNear(u,v,1.8))trees.push([u,v,4.9+6.1*hash((ix*size+u)|0,(iz*size+v)|0),Math.floor(u*800+v*13)]);
       }
      }
     }
    }
   }
   if(trees.length){
    const howFar=Math.hypot((ix+.5)*size-ox,(iz+.5)*size-oz);
    sceneryTrees(g,trees.slice(0,howFar<430?155:115).map(row=>[...row,groundAt(row[0],row[1])]),mat,howFar<300||lod==='high'?shared:{...shared,leaves:shared.leavesFar});
    for(const o of g.children)if(o.isInstancedMesh)o.userData.sharedGeometry=true;
   }
  }
  if(pools.length){
   const pos=[],colors=[],idx=[];
   for(const [x,z,r] of pools){
    const o=pos.length/3;pos.push(x,groundAt(x,z)+.23,z);colors.push(.47,.24,.082,.33);
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;
     pos.push(u,groundAt(u,v)+.225,v);colors.push(.47,.24,.082,0);
     idx.push(o,o+1+i,o+1+(i+1)%12);
    }
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setIndex(idx);geo.computeBoundingSphere();
   const pool=new T.Mesh(geo,shared.lampPool);pool.renderOrder=2;g.add(pool);
  }
  const traffic=detailed?roadTraffic(g,rows,shared,mat,Math.floor(variants*1000007),size):null;
  finish(g,bat,mat,detailed,detailed&&lod==='high');
  return {g,level,traffic,ix,iz};
 }
 function target(x,z,quality){
  queue.length=0;wi=0;
  const q=quality==='low'||quality===0 ? 0:quality==='high'||quality===2?2:1;
  const inner=q===0?420:q===2?710:570,middle=q===0?850:q===2?1290:1040,outer=q===0?1390:q===2?2360:1940;
  horizonNear.value=outer-137;
  let wanted=new Map;
  const ix0=Math.floor(x/size),iz0=Math.floor(z/size),t=Math.ceil(outer/size)+1;
  for(let ix=ix0-t;ix<=ix0+t;ix++)for(let iz=iz0-t;iz<=iz0+t;iz++){
   const key=ix+','+iz;
   const a=Math.hypot((ix+.5)*size-x,(iz+.5)*size-z);
   if(a>outer||!data.tiles[key]&&a>middle)continue;
   const level=a<inner?'near':a<middle?'mid':'terrain';
   wanted.set(key,level);
   if(roots.get(key)?.level!==level)queue.push({ix,iz,level,a,key});
  }
  queue.sort((a,b)=>a.a-b.a);
  for(const [key,o] of roots)if(!wanted.has(key)){free(o.g);roots.delete(key)}
 }
 const anchored=(x,z,d)=>{
  const s=path?.sections?.find(s=>d>=s.start&&d<=s.end);
  return s?.type!=='tunnel'||Math.min(d-s.start,s.end-d)<130;
 };
 function update({position,d=0,time=0,night=0,wet=0,quality='medium'}){
  if(!position)return;
  world.visible=anchored(position.x,position.z,d);
  reflection.update(position,quality,night,wet,!world.visible);
  if(!world.visible){
   const s=path?.sections?.find(s=>d>=s.start&&d<=s.end);
   if(!s||Math.min(d-s.start,s.end-d)>335)return;
  }
  const x=position.x,z=position.z;
  for(const mesh of horizonMeshes){const {center,radius}=mesh.geometry.boundingSphere;mesh.visible=Math.hypot(center.x-x,center.z-z)+radius>horizonNear.value;}
  resources.wave.value=time%3600;resources.waterNight.value=night;
  for(const m of mat.facades) m.emissiveIntensity=night*.53;
  mat.bulbs.emissiveIntensity=.05+night*.84;
  mat.road.roughness=.91-.54*wet;
  mat.road.bumpScale=.077-.034*wet;
  shared.autoLamp.emissiveIntensity=.03+night*.43;
  shared.lampPool.opacity=night*(.39+wet*.19);
  custom.update(time,night,wet,position);
  if(dist(x,z,ox,oz)>118||lod!==quality){
   target(x,z,quality);ox=x;oz=z;lod=quality;
  }
  if(wi<queue.length){
   const start=performance.now();let batches=0;
   while(wi<queue.length&&batches<48&&(batches===0||performance.now()-start<4.5)){
    const next=queue[wi],o=roots.get(next.key);batches++;
    if(o?.level===next.level){wi++;continue;}
    next.worker??=buildTile(next.ix,next.iz,next.level);
    const step=next.worker.next();
    if(step.done){
     if(o)free(o.g);
     roots.set(next.key,step.value);world.add(step.value.g);
     next.worker=null;wi++;
    }
   }
  }
  for(const o of roots.values())if(o.traffic&&Math.hypot((o.ix+.5)*size-x,(o.iz+.5)*size-z)<675)o.traffic.update(time);
 }
 return {update,prepass(renderer,camera){
  if(world.visible){camera.updateMatrixWorld(true);reflection.before(renderer,scene,camera)}
 },stats(){return {tiles:roots.size,wanted:queue.length,remaining:Math.max(0,queue.length-wi),heightMatchedSkyline:heights,visible:world.visible,...reflection.stats()}},
 dispose(){
  for(const o of roots.values())free(o.g);
  free(far);free(allWater);horizonMaterial.dispose();custom.dispose();backdrop.geometry.dispose();backdrop.material.dispose();
  world.removeFromParent();world.clear();
  for(const v of Object.values(shared))v.dispose();
  if(scene.onBeforeRender===beginCityReflection)scene.onBeforeRender=previousBegin;
  reflection.dispose();resources.dispose();roots.clear();queue.length=0;
 }};
}
