import {KENMORE_WEST_MODELED_BUILDINGS} from './kenmore-west-fronts.js';
import {BEACON_FRONT} from './kenmore-beacon-plan.js';
import {insideStreetPolygon} from './street-navigation.js';
import {KENMORE_CITY_RECT} from './kenmore-neighborhood.js';
import {kenmoreLocal,kenmoreWorld} from './kenmore-floors.js';
import * as T from 'three';
import {COPLEY_CITY_RECT} from './copley-street.js';
import {copleyLocal,copleyWorld} from './copley-layout.js';
import {siteLocal,siteWorld,XY,streetPatch,KENDALL_FACADE_OVERRIDES} from './kendall-layout.js';
import {clamp,hash,materials,facadeCount} from './city-materials.js';
import {Y,MeshBatch,polygon,groundPolygon,terrainGrid,unpack,building,road,boundsOf,roadDist2,pointIn,parkTrees,lamp,addBox} from './city-geometry.js';
import {landmarks} from './city-landmarks.js';
import {createMfa,museumRoofs} from './city-mfa.js';
import {createReflection} from './city-reflection.js';
import {getTerrain} from './city-terrain.js';
import {stationRoadside,parkRoadside} from './city-parking.js';
import {shapeGroveLand,groveWings,roadCrossing,groveLight} from './riverside-approach.js';
import {groveWorldDrop,groveCenter} from './riverside-bridge.js';
import {createGround} from './city-ground.js';
import {createVerges,vergeSampleWork} from './city-verges.js';
import {createWoodlands,groundWoodlands} from './city-woodland.js';
import {createTrees} from './city-trees.js';
import {addParkedRoadCars,createStreetTraffic,genericRoadTraffic,isStreetRailCurb} from './city-road-traffic.js';
import {createRoadVehicleAssets} from './road-vehicle-visuals.js';
import {railTrafficGuard} from './road-traffic-clearance.js';
import {surfaceSections} from './terminal-leads.js';
import {crosswalks,findIntersections,startStreetDatum} from './city-streets.js';
import {farragutFence,streetFurniture,surfaceGrate,luminaire,surveyedLights} from './city-furniture.js';
import {createPedestrians,streetWalk} from './city-pedestrians.js';
import {addMissionChurch,missionChurchIds} from './city-church.js';
import {addKendallTowers} from './city-kendall.js';
import {makeKendallPlazaBuildings} from './kendall-plaza-buildings.js';
import {PLAZA_RETROFIT_IDS} from './kendall-plaza-massing.js';
import {buildRiverTowers,RIVER_TOWER_IDS} from './city-river-towers.js';
import {createRiverfront,RIVERFRONT_IDS} from './city-riverfront.js';
import {addAssemblyCorridor,assemblyRoofs,ASSEMBLY_ROOFS} from './city-assembly.js';
import {addTourArchitecture,addTourContext,TOUR_BUILDING_IDS} from './city-tour-blocks.js';
import {renderStreetfrontTile,STREETFRONT_IDS} from './city-streetfront.js';
import {cutTerrainShafts,surfaceShaftTiles} from './station-shafts.js';
import {cutStationGeometry} from './station-voids.js';
export {getTerrain} from './city-terrain.js';
const C=n=>new T.Color(n);
const KENMORE_WEST_CUSTOM=new Set(KENMORE_WEST_MODELED_BUILDINGS);
const CUSTOM_SURVEYED=new Set([34619,31014,...missionChurchIds,...ASSEMBLY_ROOFS,...TOUR_BUILDING_IDS,...RIVER_TOWER_IDS,...RIVERFRONT_IDS,...PLAZA_RETROFIT_IDS]);
const roadPoints=(flat,s)=>{
 const p=[];
 for(let k=0;k+1<flat.length;k+=2)p.push([flat[k]/s,flat[k+1]/s]);
 return p;
};
const square=s=>[[[0,0],[s,0],[s,s],[0,s]]];
const dist=(x,z,a,b)=>Math.abs(x-a)+Math.abs(z-b);
const meshKeys=['ground','road','paint','paving','trim','roof','grass','bulbs','bank','towerlight','retail','glass','trackBallast',...Array.from({length:facadeCount},(_,i)=>'f'+i)];
const createBatches=()=>Object.fromEntries(meshKeys.map(k=>[k,new MeshBatch()]));
function finish(g,batches,mat,shadow=false,cast=false,shafts=null,kendall=null,copley=false,kenmore=false){
 for(const k in batches){
  if(!batches[k].size)continue;
  const material=k[0]==='f'?mat.facades[Number(k.slice(1))]:mat[k];
  const slab=batches[k].geometry();
  let clipped=shafts?.length&&['ground','grass','paving'].includes(k)?cutTerrainShafts(slab,shafts):slab;
  if(kendall&&clipped&&['ground','road','paint','paving','grass','trim'].includes(k)){
    const a=clipped.attributes.position,xyz=new Float64Array(a.count*3);
    for(let i=0;i<a.count;i++){const q=siteLocal(a.getX(i)+g.position.x,a.getZ(i)+g.position.z);xyz.set([q.x,a.getY(i),q.z],i*3);}
    const cut=cutStationGeometry(clipped,xyz,[{low:[streetPatch.west,-30,streetPatch.north],high:[streetPatch.east,2.5,streetPatch.south]}]);
    if(cut!==clipped&&clipped!==slab)clipped.dispose();
    clipped=cut;
  }
  if(copley&&clipped&&['ground','road','paint','paving','grass','trim'].includes(k)){
    const a=clipped.attributes.position,xyz=new Float64Array(a.count*3);
    for(let i=0;i<a.count;i++){const [x,z]=copleyLocal(a.getX(i)+g.position.x,a.getZ(i)+g.position.z);xyz.set([x,a.getY(i),z],i*3);}
    const cut=cutStationGeometry(clipped,xyz,[COPLEY_CITY_RECT]);
    if(cut!==clipped&&clipped!==slab)clipped.dispose();
    clipped=cut;
  }
  if(kenmore&&clipped&&['ground','road','paint','paving','grass','trim'].includes(k)){
    const a=clipped.attributes.position,xyz=new Float64Array(a.count*3);
    for(let i=0;i<a.count;i++){const [x,z]=kenmoreLocal(a.getX(i)+g.position.x,a.getZ(i)+g.position.z);xyz.set([x,a.getY(i),z],i*3);}
    const cut=cutStationGeometry(clipped,xyz,[KENMORE_CITY_RECT]);
    if(cut!==clipped&&clipped!==slab)clipped.dispose();clipped=cut;
  }
  if(clipped!==slab)slab.dispose();
  if(!clipped)continue;
  const mesh=new T.Mesh(clipped,material);
  mesh.userData.cityMaterial=k;mesh.receiveShadow=shadow;mesh.castShadow=cast&&(k[0]==='f'||k==='roof'||k==='trim');g.add(mesh);
 }
}
function free(g){
 g.traverse(o=>{if(o.isMesh&&!o.userData.sharedGeometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose()});
 g.removeFromParent();g.clear();
}
function clearance(path,frame,tileSize){
 const map=new Map();
 const sections=surfaceSections(path,frame);
 for(let i=0;i<sections.length;i++){
  const s=sections[i];
  const ranges=s.type==='tunnel'?
   [[s.start,Math.min(s.start+105,s.end)],[Math.max(s.start,s.end-105),s.end]]:
   s.type==='surface'||s.type==='street' ? [[s.start,s.end]] : [];
  for(const [start,end] of ranges)for(let d=start;d<=end+.001;d+=s.lead?4:9){
   const p=frame(d)?.position;if(!p)continue;
   const r=s.type==='tunnel'?23:s.lead?5.4:s.type==='street'?4.8:7.3;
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
 for(const s of surfaceSections(path,frame)){
  if(s.type==='bridge'||s.type==='viaduct')continue;
  const ranges=s.type==='tunnel'?
   [[s.start,Math.min(s.start+80,s.end)],[Math.max(s.start,s.end-80),s.end]]:
   [[s.start,s.end]];
  for(const [start,end] of ranges){
   const step=s.lead?6:32;
   let f=frame(start),endD=end;
   for(let d=Math.min(start+step,endD);d<=endD+.001;d+=step){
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
    if(d>=endD||d+step>endD+.001){
     if(d<endD-3){d=endD-step;continue}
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
export function createCity({scene,data,terrain=data?.terrain,project,unproject,path,frame,reuseGround=null}){
 if(!data?.tiles||!data.tileSize||typeof document==='undefined'){
  reuseGround?.dispose?.();
  return {update(){},dispose(){},takeGround(){return null},stats(){return {terrain:false}}};
 }
 const terrainAt=(x,z)=>getTerrain(terrain,x,z);
 const flatten=railDatum(path,frame),streetDatum=startStreetDatum(path,frame);
 const riverside=path?.route==='Green-D'&&path.stops.some(s=>s.parentId==='place-river');
 const crossingSite=riverside?roadCrossing(path,frame):null;
 const worldTerrain=(x,z)=>flatten(x,z,terrainAt(x,z))-(riverside?groveWorldDrop(x,z):0);
 const world=new T.Group();world.name='Boston · MassGIS surface';world.userData.cityGround=true;scene.add(world);
 const pedestrians=createPedestrians(world);
 const resources=materials(),{mat}=resources,ground=createGround(data.ground,reuseGround,resources.streetFinish),forest=createTrees(),woodland=createWoodlands(),verges=createVerges();
 const cars=createRoadVehicleAssets(),railGuard=railTrafficGuard(path,frame);
 const sharedStreet=createStreetTraffic(path,frame,world,{assets:cars,guard:railGuard,material:mat.road});
 const far=new T.Group();far.name='Boston skyline';
 const riverfront=createRiverfront(data,worldTerrain,forest,mat);world.add(riverfront.group);
 const allWater=new T.Group();allWater.name='Boston water horizons';world.add(allWater);
 const backdrop=new T.Mesh(new T.PlaneGeometry(85000,85000),new T.MeshStandardMaterial({color:0x3c4844,roughness:1,depthWrite:false}));
 backdrop.name='City distant ground backdrop';
 backdrop.rotation.x=-Math.PI/2;backdrop.position.y=-105;backdrop.renderOrder=-30;
 // The distant fallback is never allowed to participate in surface depth.
 // Establish real water depth before any opaque streets, bridge or city.
 world.add(backdrop);
 world.add(far);
 const size=data.tileSize,S=data.scale;
 // Only tiles touching a shaft pay for triangle subdivision. Ground
 // handoffs reuse imagery, not stale cuts made with another track frame.
 const excavations=surfaceShaftTiles(path,frame,size);
 let kendall=null,copley=false,kenmore=false;
 const [kx,kz]=kenmoreWorld(0,0);
 const kenmoreTile=(ix,iz)=>Math.abs(ix*size+size*.5-kx)<size+100&&Math.abs(iz*size+size*.5-kz)<size+72;
 const kenmoreArea=(x,z,margin=0)=>{if(!kenmore)return false;
  const [u,v]=kenmoreLocal(x,z),{low,high}=KENMORE_CITY_RECT;
  return u>low[0]-margin&&u<high[0]+margin&&v>low[2]-margin&&v<high[2]+margin;};
 const beaconBuildings=[...BEACON_FRONT,[78.2,-89],[-78,-89]];
 const kenmoreHotel=(x,z)=>{if(!kenmore)return false;const [u,v]=kenmoreLocal(x,z);return u>-76&&u<71&&v>31&&v<61||insideStreetPolygon([u,v],beaconBuildings);};
 function useKenmore(enabled){
  if(kenmore===!!enabled)return;kenmore=!!enabled;custom.setKenmoreStreet(kenmore);
  for(const [key,t] of roots){if(!kenmoreTile(t.ix,t.iz))continue;t.releaseGround?.();t.traffic?.dispose();free(t.g);roots.delete(key);}
  ox=NaN;oz=NaN;
 }

 const copleyTile=(ix,iz)=>{const p=copleyWorld(50,21);return Math.abs(ix*size+size*.5-p.x)<size+342&&Math.abs(iz*size+size*.5-p.z)<size+310};
 const copleyArea=(x,z,margin=0)=>{if(!copley)return false;
  const p=copleyLocal(x,z),{low,high}=COPLEY_CITY_RECT;
  return p[0]>low[0]-margin&&p[0]<high[0]+margin&&p[1]>low[2]-margin&&p[1]<high[2]+margin};
 function useCopley(enabled){
  if(copley===!!enabled)return;
  copley=!!enabled;
  for(const [key,t] of roots){if(!copleyTile(t.ix,t.iz))continue;t.releaseGround?.();t.traffic?.dispose();free(t.g);roots.delete(key);}
  ox=NaN;oz=NaN;
 }
 function useKendall(plan){
   kendall=plan;
   for(const key of ['-6,-2','-6,-3']){
     const prev=roots.get(key);
     if(prev){prev.releaseGround?.();prev.traffic?.dispose();free(prev.g);roots.delete(key);}
   }
   ox=NaN;oz=NaN;
 }
 const kendallArea=(x,z,margin=0)=>{
   if(!kendall)return false;
   const p=siteLocal(x,z);
   return p.x>streetPatch.west-margin&&p.x<streetPatch.east+margin&&p.z>streetPatch.north-margin&&p.z<streetPatch.south+margin;
 };

 drawOpenWater(data.tiles,size,S,mat.water,allWater);
 for(const surface of allWater.children)surface.renderOrder=-20;
 const reflection=createReflection(data,worldTerrain,resources.waterProbe,scene,path,frame,world);
 // Refresh before Three.js starts its primary scene render state. Switching
 // FBOs during a water draw interrupted the multisampled color/depth pass.
 let previousBegin=scene.onBeforeRender;
 const beginCityReflection=function(renderer,activeScene,camera,target){
  previousBegin.call(this,renderer,activeScene,camera,target);
  if(world.visible&&allWater.visible&&!activeScene.overrideMaterial)reflection.before(renderer,activeScene,camera);
 };
 scene.onBeforeRender=beginCityReflection;
 // A staged outdoor arrival must retain its first visible streets and
 // trees at the instant the player steps onto the platform. Move the same
 // root and all tile workers, and rebind the scene's water prepass once.
 function attach(next){
  if(next===scene)return;
  if(scene.onBeforeRender===beginCityReflection)scene.onBeforeRender=previousBegin;
  scene=next;previousBegin=scene.onBeforeRender;
  world.visible=true;
  scene.add(world);reflection.attach(scene);
  scene.onBeforeRender=beginCityReflection;
 }
 const roots=new Map, queue=[];
 const coverage=clearance(path,frame,size);
 const curbPositions=path.route==='Green-E'?path.stops.filter(stop=>isStreetRailCurb(stop.name)).map(s=>frame(s.d).position):[];
 const shared={
  lampPool:new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false}),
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
 const riverTowers=buildRiverTowers(data,worldTerrain);world.add(riverTowers.group);
 const authoredSkyline=addKendallTowers(skyline,project,worldTerrain);
 let kendallPlaza=null;
 function setPlazaVisibility(x,z){
  const cameraDistance=Math.hypot(x-XY.x,z-XY.z);
  if(!kendallPlaza&&cameraDistance<4400){
   kendallPlaza=makeKendallPlazaBuildings((x,z)=>{const w=siteWorld(x,z);return worldTerrain(w.x,w.z)});
   kendallPlaza.group.position.set(XY.x,0,XY.z);kendallPlaza.group.rotation.y=-XY.angle;
   far.add(kendallPlaza.group);
  }
  if(kendallPlaza)kendallPlaza.group.visible=cameraDistance<5000;
 }
 const assemblyBlocks=assemblyRoofs(skyline,data,worldTerrain);
 const tourBuildings=addTourArchitecture(skyline,data,worldTerrain);
 finish(far,skyline,mat);
 const assemblyDetail=new T.Group();
 assemblyDetail.name='Assembly · rail corridor and Great River Road';
 if(path?.route==='Orange'&&assemblyBlocks){
  const works=createBatches();
  addAssemblyCorridor(works,project,(x,z)=>worldTerrain(x,z));
  finish(assemblyDetail,works,mat,true,false);world.add(assemblyDetail);
 }
 const tourDetail=new T.Group();tourDetail.name='Reconstructed corridor viewpoints';world.add(tourDetail);
 let tourContext=null,parkedCars=null;
 const roadside=stationRoadside(path,data,worldTerrain,railGuard);
 if(path?.route==='Green-B'||path?.route==='Mattapan'||path?.route==='Green-C'){
  const pocket=createBatches();
  tourContext=addTourContext(pocket,path,frame,worldTerrain);
  if(tourContext.point){
   finish(tourDetail,pocket,mat,true,false);
   parkedCars=addParkedRoadCars(tourDetail,tourContext.slot,cars,worldTerrain,railGuard);
   if(tourContext.trees.length)forest.add(tourDetail,tourContext.trees,'near',true);
  }
 }
 if(riverside||roadside){
  const pocket=createBatches();
  if(riverside)groveWings(pocket,worldTerrain,crossingSite);
  if(roadside)parkedCars=parkRoadside(tourDetail,pocket,cars,roadside);
  tourContext={point:roadside?.entrance??{x:groveCenter[0],z:groveCenter[1]},trees:[],lot:true};
  finish(tourDetail,pocket,mat,true,false);
 }
 const horizonMeshes=[];
 for(const block of backgroundBlocks.values())if(block.size){const mesh=new T.Mesh(block.geometry(),horizonMaterial);far.add(mesh);horizonMeshes.push(mesh);}
 const custom=landmarks(world,project,worldTerrain),museum=createMfa(project,worldTerrain);
 const missionChurch=addMissionChurch(world,project,worldTerrain);world.add(museum.group);
 let lod='',ox=Infinity,oz=Infinity,wi=0,edition=0,seedHandoff=!!reuseGround,handoffDetailed=0;
 function* buildTile(ix,iz,level){
  const key=ix+','+iz,raw=data.tiles[key];
  const g=new T.Group(), detailed=level==='near';
  g.position.set(ix*size,0,iz*size);
  const bat=createBatches(),green=C(0xadb18c),concrete=C(0xc6bdab);
  let understory=0;
  const rawGround=(x,z)=>worldTerrain(ix*size+x,iz*size+z),grid=level==='near'?30:level==='mid'?52:75;
  const xG=groveCenter[0]-ix*size,zG=groveCenter[1]-iz*size;
  const lot=roadside?.entrance;
  const lx=lot?.x-ix*size,lz=lot?.z-iz*size;
  const cut=riverside&&xG>-55&&xG<size+55&&zG>-74&&zG<size+74;
  const patch=lot&&lx>-126&&lx<size+126&&lz>-126&&lz<size+126?{x:lx,z:lz,w:126,h:127,grid:3.12}:
   cut?{x:xG,z:zG,w:42,h:66,grid:2.59}:null;
  const segments=patch&&!raw?.l?96:16,step=size/segments,heights=new Float32Array((segments+1)*(segments+1));heights.fill(NaN);
  const heightNode=(i,j)=>{
   if(i<0||i>segments||j<0||j>segments)return rawGround(i*step,j*step);
   const k=j*(segments+1)+i;
   if(Number.isNaN(heights[k]))heights[k]=rawGround(i*step,j*step);
   return heights[k];
  };
  const groundAt=(x,z)=>{
   if(patch&&Math.abs(x-patch.x)<patch.w&&Math.abs(z-patch.z)<patch.h)return rawGround(x,z);
   const i=Math.floor(x/step),j=Math.floor(z/step),u=x/step-i,v=z/step-j;
   const a=heightNode(i,j),b=heightNode(i+1,j),c=heightNode(i,j+1);
   return u+v<=1?a+(b-a)*u+(c-a)*v:heightNode(i+1,j+1)*(u+v-1)+b*(1-v)+c*(1-u);
  };
  const roadGround=(x,z)=>{
   const ground=groundAt(x,z),street=streetDatum(ix*size+x,iz*size+z);
   if(!street?.shared)return ground;
   const f=1-T.MathUtils.smoothstep(street.dist,street.spacing*.5+8.7,23.2);
   return ground+(street.y-.196-ground)*f;
  };
  const drape=(pos,y,center)=>{
   const base=roadGround(...center);
   return Math.abs(y-base)<.7 ? y+roadGround(...pos)-base :y;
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
  if(raw?.l){for(const p of land)groundPolygon(bat.ground,p,groundAt,concrete,grid,.125,patch);}
  else terrainGrid(bat.ground,size,groundAt,concrete,segments);
  if(cut)shapeGroveLand(bat.ground,ix*size,iz*size,groundAt);
  if(water.length){
   for(const p of water)for(let j=0;j<p[0].length;j++){
    const a=p[0][j],b=p[0][(j+1)%p[0].length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len<1.2||(Math.abs(a[0]-b[0])<.001&&(a[0]<.1||a[0]>size-.1))||(Math.abs(a[1]-b[1])<.001&&(a[1]<.1||a[1]>size-.1)))continue;
    const ux=-dz/len,uz=dx/len,Ay=groundAt(...a),By=groundAt(...b);
    if(Math.max(Ay,By)<-2.01)continue;
    const modern=Math.max(Ay,By)>1.7,shade=.72+.23*hash((a[0]*59)|0,(b[1]*13)|0);
    const shift=modern?.17:.33,depthA=Math.max(-1.92,Ay-.085),depthB=Math.max(-1.92,By-.086);
    const lowA=[a[0]+ux*shift,-2.10,a[1]+uz*shift],lowB=[b[0]+ux*shift,-2.10,b[1]+uz*shift];
    bat.bank.quad(lowA,lowB,[b[0],By,b[1]],[a[0],Ay,a[1]],[ux,.13,uz],[[a[0]*.37,-.6],[a[0]*.37+len*.37,-.6],[a[0]*.37+len*.37,By*.41],[a[0]*.37,Ay*.41]],C(0x99978b).multiplyScalar(shade));
    if(detailed&&modern&&len>3){
     bat.trim.quad([a[0]+ux*.14,depthA,a[1]+uz*.14],[b[0]+ux*.14,depthB,b[1]+uz*.14],[b[0],By+.02,b[1]],[a[0],Ay+.02,a[1]],[ux,.81,uz],null,C(0x848478).multiplyScalar(shade));
    }
   }
  }
  const wet=(x,z)=>water.some(p=>pointIn(x,z,p[0])&&!p.slice(1).some(h=>pointIn(x,z,h)));
  const parkBoxes=[];
  const surveyed=ground.surveyTrees(key);
  let trees=[];
  for(const pp of raw?.p??[]){
   const p=unpack(pp,S);
   // Below the mapped road ribbon (.055 m), even where a park polygon
   // includes its own public drive or footpath.
   groundPolygon(bat.grass,p,(x,z)=>groundAt(x,z)+.023,green,grid,.125,patch);
   if(!surveyed&&detailed)trees.push(...parkTrees(p,Math.floor(variants*20e6)));
   if(p[0])parkBoxes.push({p,b:boundsOf(p[0])});
  }
  const backedByTrees=(x,z)=>parkBoxes.some(({p,b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&pointIn(x,z,p[0])&&!p.slice(1).some(h=>pointIn(x,z,h)));
  const roomAt=(x,z,margin=2)=>{
   if(kendallArea(x+ix*size,z+iz*size,.15)||copleyArea(x+ix*size,z+iz*size,.15)||kenmoreArea(x+ix*size,z+iz*size,.15))return false;
   if(roadside?.occupied(x+ix*size,z+iz*size,margin))return false;
   if(cut&&groveWorldDrop(x+ix*size,z+iz*size)>.075)return false;
   for(const {r,b} of footprints){
    if(x<b[0]-margin||x>b[2]+margin||z<b[1]-margin||z>b[3]+margin)continue;
    if(pointIn(x,z,r[0]))return false;
    for(let k=0;k<r[0].length;k++)if(roadDist2(x,z,r[0][k],r[0][(k+1)%r[0].length])<margin*margin)return false;
   }
   return !skip.some(([u,v,r])=>((x-u)**2+(z-v)**2)<(r+margin)**2)&&!wet(x,z);
  };
  const shopCorridor=detailed&&(!tourContext?.lot&&tourContext?.point&&Math.hypot((ix+.5)*size-tourContext.point.x,(iz+.5)*size-tourContext.point.z)<490||ix*size>-5000&&ix*size<1000&&iz*size>1350&&iz*size<3100||ix*size>-1825&&ix*size<800&&iz*size>-1300&&iz*size<1000);
  const commercial=shopCorridor?(raw?.r??[]).filter(r=>r[0]===1||r[0]===2&&r[1]/S>=9.15).filter(r=>!r[2]).flatMap(([,w,,f])=>{
   const p=roadPoints(f,S);
   return p.slice(1).map((b,i)=>[p[i],b,w*.5/S+11.8]);
  }):[];
  const front=commercial.length?(x,z,ux,uz,nx,nz)=>commercial.some(([a,b,w])=>{
   const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
   if(l2<15||Math.abs(dx*ux+dz*uz)<.60*Math.sqrt(l2))return false;
   const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/l2,0,1);
   const vx=a[0]+dx*t-x,vz=a[1]+dz*t-z,d2=vx*vx+vz*vz;
   return d2<w*w&&vx*nx+vz*nz>.44*Math.sqrt(d2);
  }):null;
  for(const [h,style,known,id,rr,rise=0] of raw?.b??[]){
   if(groupCount++%28===0)yield;
   if(CUSTOM_SURVEYED.has(id)||kenmore&&KENMORE_WEST_CUSTOM.has(id))continue;
   if(h/S>=44&&known)continue;
   if(kendall&&KENDALL_FACADE_OVERRIDES.has(id))continue;
   if(level==='terrain'&&h/S<15)continue;
   const poly=unpack(rr,S);
   if(copley&&poly[0]?.length&&poly[0].every(([x,z])=>copleyArea(x+ix*size,z+iz*size)))continue;
   if(kenmore&&poly[0]?.length&&poly[0].filter(([x,z])=>kenmoreHotel(x+ix*size,z+iz*size)).length>=poly[0].length*.63)continue;
   if(clear(poly)){
    const bb=boundsOf(poly[0]);
    const sample=poly[0].filter((_,i)=>i%Math.max(1,Math.floor(poly[0].length/9))===0).map(v=>groundAt(...v));
    const base=Math.min(groundAt((bb[0]+bb[2])/2,(bb[1]+bb[3])/2),...sample)-.16;
    if(detailed&&STREETFRONT_IDS.includes(id)&&(yield* renderStreetfrontTile(bat,id,poly,ix*size,iz*size,base,groundAt)))continue;
    const neighborhood=Math.hypot(ix*size+(bb[0]+bb[2])*.5-ox,iz*size+(bb[1]+bb[3])*.5-oz);
    const ornament=detailed&&neighborhood<(lod==='high'?280:lod==='low'?92:188);
    building(bat,poly,h/S,style,id,level,base,rise/S,ornament,museumRoofs.has(id),ornament?front:null);
   }
  }
  const rows=[],pools=[],walkers=[];
  const sourceLights=detailed?surveyedLights(key):null;
  let actualLights=0,closestRoad=null;
  for(const [cls,wi,bridge,rr] of raw?.r??[]){
   if(groupCount++%16===0)yield;
   if(level==='terrain' && cls>1)continue;
   const line=roadPoints(rr,S);if(line.length<2)continue;
   const pts=[];
   for(let i=0;i<line.length-1;i++){
    const a=line[i],b=line[i+1];pts.push(a);
    const crossing=cut&&roadDist2(xG,zG,a,b)<65*65;
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(crossing?3.5:16));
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
   const offsets=pts.map(([x,z])=>wet(x,z)?(bridge===1?5.4:.1):roadGround(x,z)+.055);
   if(detailed)rows.push({pts,original:line,width:w,cls,heights:offsets,len,bridge});
   else road(bat,pts,cls,w,offsets,false,drape);
  }
  if(detailed){
   const roadNear=(x,z,margin)=>rows.some(({pts,width})=>{
    const bound=(width*.53+margin)**2;
    for(let i=1;i<pts.length;i++)if(roadDist2(x,z,pts[i-1],pts[i])<bound)return true;
    return false;
   });
   const railNear=(x,z,margin)=>{
    const h=streetDatum(ix*size+x,iz*size+z);
    return !!h&&h.dist<h.spacing*.5+(h.shared?1.14:2.2)+margin;
   };
   const roadCell=29,roadGrid=new Map();
   for(const {original,width,cls,bridge} of rows){
    if(cls===0||bridge)continue;
    for(let i=1;i<original.length;i++){
     const a=original[i-1],b=original[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
     if(l2<.05)continue;
     const segment={a,dx,dz,l2,width,cls};
     for(let j=Math.floor((Math.min(a[0],b[0])-19)/roadCell);j<=Math.floor((Math.max(a[0],b[0])+19)/roadCell);j++)
      for(let k=Math.floor((Math.min(a[1],b[1])-19)/roadCell);k<=Math.floor((Math.max(a[1],b[1])+19)/roadCell);k++){
       const key=j+','+k,items=roadGrid.get(key)??[];items.push(segment);roadGrid.set(key,items);
      }
    }
   }
   closestRoad=(x,z,max=19)=>{
    let best=max*max,result=null;
    for(const {a,dx,dz,l2,width,cls} of roadGrid.get(Math.floor(x/roadCell)+','+Math.floor(z/roadCell))??[]){
     const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/l2,0,1),u=a[0]+dx*t,v=a[1]+dz*t;
     const d=(x-u)**2+(z-v)**2;
     if(d<best){best=d;result={width,cls,u,v,dx,dz,dist:Math.sqrt(best)};}
    }
    return result;
   };
   if(lod!=='low'&&Math.hypot((ix+.5)*size-ox,(iz+.5)*size-oz)<560){
    const seeds=yield* vergeSampleWork({ix,iz,size,quality:lod,classify:(x,z)=>ground.groundClass(ix,iz,x,z),
     roomAt,railNear,pavementNear:(x,z,m)=>{
      const row=closestRoad(x,z,19);
      return !!row&&row.dist<row.width*.54+m;
     },
     onLand:(x,z)=>land.some(p=>pointIn(x,z,p[0])&&!p.slice(1).some(h=>pointIn(x,z,h))),
     parkAt:backedByTrees,heightAt:groundAt});
    understory=verges.add(g,seeds);
    yield;
   }
   const junctions=findIntersections(rows);
   const interruptions=new Map();
   for(const {x,z,a,b,angle} of junctions){
    for(const [t,f]of [[a,b],[b,a]]){
     const row=t.s.row;
     if(!interruptions.has(row))interruptions.set(row,[]);
     const radius=f.s.row.width*.5/angle+.93;
     interruptions.get(row).push([x,z,radius*radius]);
    }
   }
   for(const row of rows){
    const blocked=interruptions.get(row);
    const continuous=blocked?(x,z)=>!blocked.some(([a,b,r])=>(x-a)**2+(z-b)**2<r):null;
    const grove=cut&&row.cls===1&&row.width===8&&row.original.some((a,k)=>k&&roadDist2(xG,zG,a,row.original[k-1])<1);
    road(bat,row.pts,row.cls,row.width,row.heights,true,drape,continuous,grove);
   }
   crosswalks(bat,junctions,roadGround,railNear,roomAt,size,Math.floor(variants*2e4));
   if(key==='-10,6'){
    const fence=[[-71.106017,42.333626],[-71.105810,42.333751],[-71.105753,42.333798],[-71.105950,42.333916]]
     .map(([lon,lat])=>{const {x,z}=project(lon,lat);return [x-ix*size,z-iz*size]});
    farragutFence(bat,fence,(x,z)=>Math.max(roadGround(x,z)+.17,groundAt(x,z)));
   }
   trees=trees.filter(([x,z])=>roomAt(x,z,2.6)&&!roadNear(x,z,2.8));
   const pavedHeight=(x,z)=>roadGround(x,z)+.164;
   const nearBed=(x,z)=>Math.hypot(ix*size+x-ox,iz*size+z-oz)<225;
   const boardingZone=(x,z)=>curbPositions.some(p=>Math.hypot(ix*size+x-p.x,iz*size+z-p.z)<12.8);
   const byJunction=(x,z,r=9.7)=>junctions.some(v=>Math.hypot(v.x-x,v.z-z)<r);
   if(sourceLights?.length){
    const positions=[];
    const surveyLimit=lod==='low'?28:54;
    const points=sourceLights
     .map(row=>[row,Math.hypot(ix*size+row[0]-ox,iz*size+row[1]-oz)]).sort((a,b)=>a[1]-b[1]);
    for(const [[x,z,type],distance] of points){
     if(actualLights>=surveyLimit||distance>320)break;
     if(groupCount++%14===0)yield;
     if(x<.4||z<.4||x>size-.4||z>size-.4||!roomAt(x,z,.32)||railNear(x,z,1.9)||positions.some(row=>Math.hypot(x-row[0],z-row[1])<5.2))continue;
     const row=closestRoad(x,z,15);if(!row&&!backedByTrees(x,z))continue;
     let h=groundAt(x,z)+.025,angle=0;
     if(row){
      const outward=row.dist-row.width*.5;
      if(outward< -1.16)continue;
      const dx=(x-row.u)/Math.max(.01,row.dist),dz=(z-row.v)/Math.max(.01,row.dist);
      const extra=Math.max(0,.15-outward);
      const sx=x+dx*extra,sz=z+dz*extra;
      if(!roomAt(sx,sz,.21)||railNear(sx,sz,1.9))continue;
      if(outward<2.45)h=pavedHeight(sx,sz)-.008;
      angle=Math.atan2(-dz,-dx);
      const loc=luminaire(bat,sx,h,sz,angle,type,row.cls===1);
      pools.push([...loc,angle]);positions.push([sx,sz]);
     }else{
      pools.push([...luminaire(bat,x,h,z,angle,2,false),angle]);positions.push([x,z]);
     }
     actualLights++;
    }
   }
   for(const row of rows){
    if(groupCount++%12===0)yield;
    const {original:pts,width,cls,len}=row;
    if(len<16)continue;
    for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
     if(l<15)continue;
     const nx=-dz/l,nz=dx/l,flip=hash(ix*size+Math.floor(a[0]),iz*size+Math.floor(b[1]))>.5?1:-1;
     const ax=dx/l,az=dz/l;
     const mixSeed=(ix*27361217+iz*15731967+Math.floor(a[0]*517)+Math.floor(b[1]*127))|0;
     const midX=(a[0]+b[0])*.5,midZ=(a[1]+b[1])*.5;
     if(cls!==0&&shopCorridor&&nearBed(midX,midZ)&&walkers.length<36){
      for(const side of [-1,1]){
       if(cls===2&&hash(mixSeed,side)<.48)continue;
       walkers.push(...streetWalk(a,b,width,side,pavedHeight,
        (x,z)=>x>2&&x<size-2&&z>2&&z<size-2&&!railNear(x,z,1.9)&&!roadNear(x,z,.20)&&roomAt(x,z,.55)&&!byJunction(x,z,10)&&!boardingZone(x,z),
        mixSeed+side*919,cls===1?2:1));
      }
     }
     if(cls!==0&&nearBed(midX,midZ)){
      const angle=Math.atan2(dz,dx),seed=hash(mixSeed,44);
      for(let t=5+seed*8;t<l-7;t+=22+seed*13){
       const side=hash(mixSeed,(t*101)|0)<.5?-1:1;
       const x=a[0]+ax*t+nx*(width*.5+(cls===1?1.91:1.24))*side,z=a[1]+az*t+nz*(width*.5+(cls===1?1.91:1.24))*side;
       const variant=hash(mixSeed,(t*83)|0);
       const kind=cls===1?Math.floor(variant*6):variant>.63?0:variant>.31?1:2;
       if(x>3&&x<size-3&&z>3&&z<size-3&&roomAt(x,z,kind===3?1.12:.52)&&!boardingZone(x,z)&&!byJunction(x,z)&&!railNear(x,z,1.3)&&!roadNear(x,z,.58))
        streetFurniture(bat,x,pavedHeight(x,z)-.012,z,angle+(side>0?Math.PI:0),kind);
       if(variant<.55){
        const inset=width*.5-.21,u=a[0]+ax*(t+3)+nx*side*inset,v=a[1]+az*(t+3)+nz*side*inset;
        if(!railNear(u,v,.28)&&!byJunction(u,v,5)&&!boardingZone(u,v))surfaceGrate(bat,u,roadGround(u,v)+.053,v,angle,true);
       }else if(variant>.82&&width>=9){
        const u=a[0]+ax*(t+3)+nx*side*(width*.26),v=a[1]+az*(t+3)+nz*side*(width*.26);
        if(!railNear(u,v,.24)&&!byJunction(u,v,6)&&!boardingZone(u,v))surfaceGrate(bat,u,roadGround(u,v)+.042,v,angle,false);
       }
      }
     }
     for(let t=9+hash(ix,i)*9;t<l-2;t+=32+hash(iz,i)*8){
      for(const side of [flip]){
       const x=a[0]+dx*t/l+nx*(width*.5+1.65)*side,z=a[1]+dz*t/l+nz*(width*.5+1.65)*side;
       if(x<1||x>size-1||z<1||z>size-1||!roomAt(x,z,1.1)||roadNear(x,z,.85))continue;
       const h=pavedHeight(x,z)-.012;
       if((!sourceLights?.length||!actualLights)&&(cls<=1||hash(Math.floor(x),Math.floor(z))>.49)){
        lamp(bat,x,h,z,Math.atan2(-nz*side,-nx*side),cls);
        pools.push([x-nx*side*1.9,z-nz*side*1.9,cls===1?7.2:5.8,4.8,.44,.28,.13,Math.atan2(-nz*side,-nx*side)]);
       }
       if(!surveyed&&cls!==0&&hash(Math.floor(x*.81),Math.floor(z*.57))>.53&&!backedByTrees(x,z)){
        const u=x+dx/l*7.6+nx*side*.64,v=z+dz/l*7.6+nz*side*.64;
        if(roomAt(u,v,2)&&!roadNear(u,v,1.8))trees.push([u,v,4.9+6.1*hash((ix*size+u)|0,(iz*size+v)|0),Math.floor(u*800+v*13)]);
       }
      }
     }
    }
   }
  }
  if(surveyed&&level!=='terrain'){
   // LiDAR records describe crowns. Reject points embedded in surveyed buildings,
   // rather than pinning a trunk at a roof or through a platform edge.
   const pavement=rows.map(row=>({pts:row.pts,margin:Math.max(1.3,row.width*.5-.78)}));
   const offPavement=(x,z)=>!pavement.some(({pts,margin})=>{
    for(let i=1;i<pts.length;i++)if(roadDist2(x,z,pts[i-1],pts[i])<margin*margin)return true;
    return false;
   });
   trees=surveyed.filter(([x,z,h,r])=>h>=(detailed?3.4:8.2)&&roomAt(x,z,.55)&&(!detailed||offPavement(x,z))&&
    !(tourContext?.point&&Math.hypot(ix*size+x-tourContext.point.x,iz*size+z-tourContext.point.z)<245&&tourContext.trees.some(([u,v,height])=>height>4.5&&Math.hypot(u-ix*size-x,v-iz*size-z)<2.8)))
    .sort((a,b)=>b[2]+b[3]*.7-a[2]-a[3]*.7)
    .slice(0,detailed?340:190)
    .map(([x,z,h,r])=>[x,z,h,(ix*size+x)*553+(iz*size+z)*223,groundAt(x,z),r]);
  }else{
   const howFar=Math.hypot((ix+.5)*size-ox,(iz+.5)*size-oz);
   trees=trees.slice(0,howFar<430?155:115).map(row=>[...row,groundAt(row[0],row[1])]);
  }
  if(!surveyed&&raw){
   const budget=level==='terrain'?92:detailed?(lod==='low'?255:lod==='medium'?409:548):216;
   const rows=groundWoodlands({key,raw,scale:S,roomAt,groundAt,detail:detailed,budget});
   if(rows.length){
    woodland.add(g,rows);
    // Prefer the canopy mask when it coincides with an older procedural
    // park tree; avoid doubled trunks.
    trees=trees.filter(([x,z])=>!rows.some(c=>(c.x-x)**2+(c.z-z)**2<16));
   }
  }
  if(kendall||kenmore)trees=trees.filter(([x,z])=>!kendallArea(x+ix*size,z+iz*size)&&!kenmoreArea(x+ix*size,z+iz*size));
  if(trees.length){
   const howFar=Math.hypot((ix+.5)*size-ox,(iz+.5)*size-oz);
   forest.add(g,trees,detailed&&howFar<(lod==='high'?390:270)?'near':level==='terrain'?'far':'mid',detailed&&lod!=='low'&&howFar<220);
  }
  if(pools.length){
   const pos=[],colors=[],idx=[];
   const surface=(x,z)=>{
    const m=closestRoad?.(x,z,14);
    return m&&m.dist<m.width*.50+2.31?roadGround(x,z)+(m.dist<m.width*.50-.16?.078:.167):groundAt(x,z)+.022;
   };
   for(const [x,z,length,r,hueR,hueG,hueB,angle] of pools){
    if(groupCount++%20===0)yield;
    const o=pos.length/3;pos.push(x,surface(x,z),z);colors.push(hueR,hueG,hueB,.45);
    const co=Math.cos(angle),si=Math.sin(angle),segments=14;
    for(const factor of [.37,1])for(let i=0;i<segments;i++){
     const a=i/segments*2*Math.PI,u=x+factor*(co*Math.cos(a)*length-si*Math.sin(a)*r),v=z+factor*(si*Math.cos(a)*length+co*Math.sin(a)*r);
     pos.push(u,surface(u,v),v);colors.push(hueR,hueG,hueB,factor<.9?.285:0);
    }
    for(let i=0;i<segments;i++){
     const a=o+1+i,b=o+1+(i+1)%segments;
     idx.push(o,b,a,a,b+segments,a+segments,a,b,b+segments);
    }
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setIndex(idx);geo.computeBoundingSphere();
   const pool=new T.Mesh(geo,shared.lampPool);pool.renderOrder=2;g.add(pool);
  }
  if(cut)for(const batch of [bat.road,bat.paving,bat.paint,bat.trim])groveLight(batch,ix*size,iz*size,crossingSite);
  const traffic=detailed?genericRoadTraffic(g,rows,cars,{
   ox:ix*size,oz:iz*size,seed:Math.floor(variants*1000007),guard:railGuard,streetDatum,
   quality:lod,roadGround,parked:parkedCars?.footprints,excluded:p=>(wet(p.x-ix*size,p.z-iz*size)&&p.y<1)||copleyArea(p.x,p.z,1.75)||kenmoreArea(p.x,p.z,.72)
  }):null;
  finish(g,bat,mat,detailed,detailed&&lod==='high',excavations.get(key),kendall&&key==='-6,-2'?kendall:null,copley&&copleyTile(ix,iz),kenmore&&kenmoreTile(ix,iz));
  return {g,level,traffic,walkers,actualLights,understory,ix,iz};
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
  for(const [key,o] of roots)if(!wanted.has(key)){o.releaseGround?.();o.traffic?.dispose();free(o.g);roots.delete(key);edition++}
 }
 // A borrowed ortho texture should be visible on this very frame, even
 // when the facade/road/vegetation workers have not completed their tile.
 // These few terrain-only stubs are replaced by the normal tile worker.
 function paintHandoff(staging=false){
  seedHandoff=false;
  const tint=C(0xc6bdab);
  for(const entry of queue.filter(t=>t.a<size*1.36&&(staging||ground.hasReady(t.key))).slice(0,4)){
   const {key,ix,iz}=entry,raw=data.tiles[key],batch=new MeshBatch();
   const h=(x,z)=>worldTerrain(ix*size+x,iz*size+z);
   if(raw?.l){
    for(const shape of raw.l)groundPolygon(batch,unpack(shape,S),h,tint,52);
   }else terrainGrid(batch,size,h,tint,12);
   if(!batch.size)continue;
   const g=new T.Group();g.position.set(ix*size,0,iz*size);
   finish(g,{ground:batch},mat,true,false,excavations.get(key),kendall&&key==='-6,-2'?kendall:null,copley&&copleyTile(ix,iz),kenmore&&kenmoreTile(ix,iz));
   const releaseGround=ground.bind(g,ix,iz);
   world.add(g);roots.set(key,{g,level:'handoff',ix,iz,releaseGround,actualLights:0});edition++;
  }
 }
 const anchored=(x,z,d)=>{
  const s=path?.sections?.find(s=>d>=s.start&&d<=s.end);
  return s?.type!=='tunnel'||Math.min(d-s.start,s.end-d)<130;
 };
 function update({position,d=0,time=0,night=0,wet=0,quality='medium',ordinal,trainD=d-16,roadHold=false,staging=false,minBlocks=0,streetView=false}){
  if(!position)return;
  world.visible=streetView||anchored(position.x,position.z,d);
  reflection.update(position,quality,night,wet,!world.visible);
  if(!world.visible){
   const s=path?.sections?.find(s=>d>=s.start&&d<=s.end);
   if(!s||Math.min(d-s.start,s.end-d)>335)return;
  }
  const x=position.x,z=position.z;
  assemblyDetail.visible=(x+1410)**2+(z+4040)**2<720**2;
  tourDetail.visible=Boolean(tourContext?.point&&Math.hypot(x-tourContext.point.x,z-tourContext.point.z)<570);
  setPlazaVisibility(x,z);
  for(const mesh of horizonMeshes){const {center,radius}=mesh.geometry.boundingSphere;mesh.visible=Math.hypot(center.x-x,center.z-z)+radius>horizonNear.value;}
  resources.wave.value=time%3600;resources.waterNight.value=night;resources.facadeNight.value=night;
  for(let i=0;i<mat.facades.length;i++)mat.facades[i].emissiveIntensity=night*(i===10?1.01:i>=11?.925:i===3||i>=7?.76:.56);
  mat.bulbs.emissiveIntensity=.05+night*.84;mat.towerlight.emissiveIntensity=night*.95;mat.retail.emissiveIntensity=night*.34;
  resources.streetFinish.weather.value.set(wet,Number(quality!=='low'));
  mat.road.roughness=.91-.54*wet;
  mat.road.bumpScale=resources.streetFinish.enabled?.039-.019*wet:.077-.034*wet;
  shared.lampPool.opacity=night*(.39+wet*.19);
  riverfront.update(position);riverTowers.update(night);custom.update(time,night,wet,position);museum.update(night,position);missionChurch.update(night,position);
  forest.update(ordinal);woodland.update(ordinal,night,wet);cars.atmosphere(night,wet);sharedStreet.update(time,night,wet,trainD,d,roadHold,position,quality);
  if(!Number.isFinite(ox)||dist(x,z,ox,oz)>118||lod!==quality){
   target(x,z,quality);ox=x;oz=z;lod=quality;
  }
  const begin=staging&&!roots.size&&world.visible;
  const waking=begin||seedHandoff&&world.visible&&queue.slice(0,4).some(t=>ground.hasReady(t.key));
  if((seedHandoff||begin)&&world.visible)paintHandoff(staging);
  // Only a few blocks immediately behind the platform need to exist
  // before handoff. The main route resumes the ordinary streaming budget.
  if(wi<queue.length&&(!staging||wi<8)){
   const start=performance.now();let batches=0,complete=0;
   const allowance=waking?16:4.5,steps=waking?192:48;
   // Under normal rendering the 4.5 ms budget has many frames per metre.
   // After a skipped frame, catch up only the few immediately adjacent
   // blocks, not the entire route or the normally streamed middle distance.
   const needed=staging?Math.min(4,minBlocks):0;
   while(wi<queue.length&&(wi<needed||batches<steps&&(!waking||complete<2)&&(batches===0||performance.now()-start<allowance))){
    const next=queue[wi],o=roots.get(next.key);batches++;
    if(o?.level===next.level){wi++;continue;}
    next.worker??=buildTile(next.ix,next.iz,next.level);
    const step=next.worker.next();
    if(step.done){
     if(o){o.releaseGround?.();o.traffic?.dispose();free(o.g);}
     const tile=step.value;
     tile.releaseGround=ground.bind(tile.g,tile.ix,tile.iz);
     roots.set(next.key,tile);world.add(tile.g);edition++;complete++;
     next.worker=null;wi++;
    }
   }
   if(waking)handoffDetailed=complete;
  }
  ground.update(performance.now(),ordinal,wet);
  for(const o of roots.values())if(o.traffic&&Math.hypot((o.ix+.5)*size-x,(o.iz+.5)*size-z)<675)o.traffic.update(time,position);
  pedestrians.update(position,time,roots.values(),night,wet,quality,edition);
  // Terrain-only stubs must not replace a populated horizon while the
  // first block is still being built. The source can cover these frames.
  if(staging&&wi<Math.min(4,queue.length))world.visible=false;
 }
 return {update,attach,useKendall,useCopley,useKenmore,streetSound(eye){
  if(!kendall||!world.visible||!eye)return [];
  return [...roots.entries()].flatMap(([key,o])=>o.traffic?.sound?.(eye,key)??[]).map(({id,x,z,speed})=>{
    const p=siteLocal(x,z);return {id,point:[p.x,p.z],speed};
  });
 },canDraw:()=>world.visible,takeGround(position){return ground.takeGround(position??{x:ox,z:oz})},prepass(renderer,camera){
  if(world.visible){camera.updateMatrixWorld(true);reflection.before(renderer,scene,camera)}
 },stats(){return {tiles:roots.size,wanted:queue.length,remaining:Math.max(0,queue.length-wi),heightMatchedSkyline:heights,authoredSkyline,riverTowerCount:riverTowers.count,riverfrontTriangles:riverfront.group.visible?riverfront.triangles:0,assemblyBlocks,tourBuildings,tourScenery:tourDetail.visible,handoffDetailed,visible:world.visible,streetWalkers:pedestrians.stats(),surveyLights:[...roots.values()].reduce((n,v)=>n+v.actualLights,0),vergeTufts:[...roots.values()].reduce((n,v)=>n+(v.understory??0),0),...reflection.stats(),...ground.stats()}},
 dispose(){
  for(const o of roots.values()){o.releaseGround?.();o.traffic?.dispose();free(o.g)}
  ground.dispose();forest.dispose();woodland.dispose();verges.dispose();sharedStreet.dispose();parkedCars?.dispose();cars.dispose();pedestrians.dispose();
  kendallPlaza?.dispose();free(far);free(assemblyDetail);free(tourDetail);free(allWater);horizonMaterial.dispose();custom.dispose();museum.dispose();missionChurch.dispose();backdrop.geometry.dispose();backdrop.material.dispose();
  world.removeFromParent();world.clear();
  for(const v of Object.values(shared))v.dispose();
  if(scene.onBeforeRender===beginCityReflection)scene.onBeforeRender=previousBegin;
  reflection.dispose();riverTowers.dispose();riverfront.dispose();resources.dispose();roots.clear();queue.length=0;
 }};
}

// Do not construct the entire Boston skyline while the player is crossing
// an underground threshold. No surface asset is visible past 130 m from
// the portal, and the normal tile prefetch starts at 335 m. Build ahead of
// that queue on the first approach to daylight. A second transfer can leave
// a deep stop without ever allocating a city it cannot see.
export function transferCity(config,d,build=createCity){
 const deep=x=>Number.isFinite(x)&&config.path?.sections?.some(s=>
  s.type==='tunnel'&&x-s.start>520&&s.end-x>520);
 if(!deep(d))return build(config);
 let scene=null,carried=config.reuseGround,done=false;
 config={...config,reuseGround:null};
 return {
  update(state){
   if(done)return;
   if(!scene){
    if(deep(state?.d))return;
    scene=build({...config,reuseGround:carried});carried=null;
   }
   scene.update(state);
  },
  prepass(r,c){scene?.prepass?.(r,c)},
  takeGround(position){
   if(scene)return scene.takeGround?.(position);
   const copy=carried;carried=null;return copy;
  },
  stats(){return scene?.stats()??{visible:false,tiles:0,wanted:0,remaining:0,deferred:true}},
  dispose(){
   if(done)return;
   done=true;carried?.dispose?.();carried=null;scene?.dispose();scene=null;
  }
 };
}
