import * as T from 'three';
import {curbParking,curbDetails,parkedBatch} from './farehall-curb.js';
import {project} from './geometry.js';
import {getTerrain} from './city-terrain.js';
import {createWoodlands,portalWoodlands} from './city-woodland.js';
import {groveDrop} from './riverside-bridge.js';
import {readGroundPack} from './city-ground.js';
import {EARTH_COLOR,EARTH_UNIFORMS,earthNoiseTexture,earthPatchTexture,earthClimate,bindEarthSurface} from './city-earth.js';
import {groundCover} from '../assets/city/ground-cover.js';
import {canopyCells} from '../assets/city/woodland-data.js';
import {createTrees} from './city-trees.js';
import {MeshBatch,addBox,boundsOf,building,groundPolygon,pointIn,polygon,polygonArea,roadDist2,unpack} from './city-geometry.js';
import {hash} from './city-materials.js';

const finite=Number.isFinite,clamp=(a,min,max)=>Math.max(min,Math.min(max,a));
const C=n=>new T.Color(n);
const point=o=>o&&finite(o.lat)&&finite(o.lon)?project(o.lon,o.lat):null;
const cachedPack=new WeakMap();
function packFor(buffer){
 if(!(buffer instanceof ArrayBuffer))return null;
 if(!cachedPack.has(buffer))cachedPack.set(buffer,readGroundPack(buffer));
 return cachedPack.get(buffer);
}
function delta(from,to){
 if(!from||!to)return null;
 const x=to.x-from.x,z=to.z-from.z,len=Math.hypot(x,z);
 return len>=1.7&&len<160?[x/len,z/len]:null;
}

/** Fit a rigid map-to-hall frame. Gate = official street entrance; the synthetic
 * room floor remains authoritative for access, altitude and player motion.
 */
export function fareOutlookFrame(profile,option){
 const entrance=point(option?.entrance);
 if(!entrance||!finite(profile?.gate)||!finite(profile?.top))return null;
 // The short encoded finish at Lechmere turns within the station. The
 // georeferenced south-portal view places the open door on the opposite face.
 const sight=option.entrance.id==='door-lech-obrien'?point({lat:42.370775,lon:-71.075714}):null;
 // All Green/Blue pathways terminate at the same glass doors. One mapped
 // Green segment turns inside the hall; use the plaza-facing door frame.
 const plaza=option.entrance.id==='door-gover-main';
 let axis=plaza?[-0.22089703456036852,-0.9752971342736712]:sight?delta(entrance,sight):profile.paid?delta(point(option.threshold),entrance):null;
 let method=axis?(plaza?'shared City Hall Plaza doorway':sight?'georeferenced south-portal photo':'mapped street threshold'):null;
 if(!axis)for(const e of (option.steps??[]).slice().reverse()){
  const a=point(e.from),b=point(e.to);
  if(!b||Math.hypot(b.x-entrance.x,b.z-entrance.z)>120)continue;
  axis=delta(a,b);
  if(axis){method='last nondegenerate GTFS approach';break;}
 }
 if(!axis){
  axis=delta(point(option.source),entrance);
  if(axis)method='platform-to-entrance displacement';
 }
 if(!axis)return null;
 const [fx,fz]=axis,rx=-fz,rz=fx;
 const toLocal=(x,z)=>{
  const a=x-entrance.x,b=z-entrance.z;
  return [a*rx+b*rz,-profile.gate-a*fx-b*fz];
 };
 const toWorld=(x,z)=>{
  const s=-z-profile.gate;
  return [entrance.x+x*rx+s*fx,entrance.z+x*rz+s*fz];
 };
 return {entrance,axis,method,toLocal,toWorld};
}
const boxHit=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const boxCenter=b=>[(b[0]+b[2])*.5,(b[1]+b[3])*.5];
const expanded=(b,w)=>[b[0]-w,b[1]-w,b[2]+w,b[3]+w];
const asPoly=(flat,S,transform)=>unpack(flat,S).map(r=>r.map(([x,z])=>transform(x,z)));
const midpoint=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
const score=(x,z,gate)=>Math.hypot(x*.79,(z+gate)*1.11)+Math.max(0,z+gate-9)*1.46;
const polyEdges=(ring,fn)=>ring.some((a,i)=>fn(a,ring.at(i-1)));
function masked(x,z,list){
 return list.some(({b,ring})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&pointIn(x,z,ring));
}

// Liang–Barsky on the world-derived street segments, in hall-local coordinates.
function insideSegment(a,b,box){
 let lo=0,hi=1;
 const dx=b[0]-a[0],dz=b[1]-a[1];
 for(const [p,q] of [[-dx,a[0]-box[0]],[dx,box[2]-a[0]],[-dz,a[1]-box[1]],[dz,box[3]-a[1]]]){
  if(Math.abs(p)<1e-6){if(q<0)return null;continue;}
  const v=q/p;if(p<0)lo=Math.max(lo,v);else hi=Math.min(hi,v);
  if(lo>hi)return null;
 }
 return [[a[0]+dx*lo,a[1]+dz*lo],[a[0]+dx*hi,a[1]+dz*hi]];
}

/** Pure, bounded neighborhood selection (no remote fetch or temporary scene). */
export function fareOutlookLayout({profile,option,data,quality='medium'}={}){
 if(!profile||profile.paid&&!profile.glass||!finite(profile.room)||!finite(profile.rear)||
    !data?.tiles||!(data.tileSize>0)||!(data.scale>0))return null;
 const frame=fareOutlookFrame(profile,option);
 if(!frame)return null;
 const {entrance,toLocal,toWorld}=frame,{tileSize:size,scale:S,tiles}=data;
 const level=quality==='low'?0:quality==='high'?2:1;
 const radius=[132,174,202][level],maxBuildings=[24,35,46][level],maxTrees=[14,26,39][level];
 const core=[-profile.room-1.62,-profile.rear-1.26,profile.room+1.62,5.0];
 const area=[-radius,-profile.gate-radius,radius,Math.min(6,-profile.gate+38)];
 const lechWide=option.entrance.id==='door-lech-obrien',gov=option.entrance.id===GOV_SITE;
 const buildingsArea=gov?[area[0]-158,area[1]-192,area[2]+110,area[3]+57]:lechWide?[area[0]-91,area[1]-115,area[2]+91,area[3]+73]:area;
 const {x,z}=entrance,ground0=getTerrain(data.terrain,x,z);
 const grade=(u,v)=>{
  const [gx,gz]=toWorld(u,v),n=getTerrain(data.terrain,gx,gz);
  // The Wellington upper bus deck spans the low rail cutting. The
  // bare-earth cell under its threshold is not the top of the slab.
  // Tie the local plateau to the adjoining paved apron before blending
  // back into the true DEM on its far side.
  if(profile.id==='welln'){
   const range=Math.hypot(u,v+profile.gate);
   const dissolve=clamp((range-84)/76,0,1);
   return profile.top+clamp(n-ground0-2.55,-24,22)*(.11+.89*dissolve);
  }
  return profile.top+clamp(n-ground0,-24,22)-(profile.id==='river'?groveDrop(u,-v-profile.gate):0);
 };
 const parks=[],water=[],houses=[],roads=[],treeCandidates=[];
 const pack=packFor(data.ground),seen=new Set();
 // Roofprints live in their owning tile, not split on the tile edge.
 const reach=radius+(gov?228:lechWide?140:95),ix0=Math.floor((x-reach)/size),iz0=Math.floor((z-reach)/size);
 for(let ix=ix0;ix<=Math.floor((x+reach)/size);ix++)for(let iz=iz0;iz<=Math.floor((z+reach)/size);iz++){
  const key=ix+','+iz,tile=tiles[key];if(!tile)continue;
  const ox=ix*size,oz=iz*size,t=(u,v)=>toLocal(u+ox,v+oz);
  for(const [h,style,known,id,raw,rise=0] of tile.b??[]){
   if(!raw?.length||seen.has(id))continue;
   const rings=asPoly(raw,S,t),ring=rings[0],b=boundsOf(ring);
   if(ring.length<3||!boxHit(b,buildingsArea)||boxHit(expanded(b,.80),core))continue;
   if(Math.abs(polygonArea(ring))<12||h/S<3.2||ring.length>128)continue;
   const [cx,cz]=boxCenter(b),d=score(cx,cz,profile.gate);
   const landmark=gov&&(id===GOV_JFK||id===GOV_HALL||GOV_HALL_PARTS.has(id));
   const skyline=gov&&d<392&&h/S>44&&h/S<=126&&cz<-profile.gate-172;
   if(d>radius*1.18&&!landmark&&!skyline&&(!lechWide||d>248||h/S<10.8))continue;
   const height=clamp(h/S,3.2,126),base=Math.min(grade(cx,cz),...ring.filter((_,i)=>i%Math.max(1,Math.floor(ring.length/8))===0).map(([u,v])=>grade(u,v)))-.12;
   houses.push({rings,ring,b,id,height,style,known,rise:rise/S,base,score:landmark?d-600:d-Math.min(9,height*.13)});
   seen.add(id);
  }
  for(const [list,target] of [[tile.p,parks],[tile.w,water]])for(const raw of list??[]){
   const ring=asPoly(raw,S,t)[0];if(!ring||ring.length<3)continue;
   const b=boundsOf(ring);if(boxHit(b,area))target.push({b,ring});
  }
  for(const [classId,w,gradeFlag,flat] of tile.r??[]){
   if(gradeFlag||w/S<3.1||!flat?.length)continue; // no deck/underground roads.
   const width=clamp(w/S,.5,19.5);
   for(let i=2;i<flat.length;i+=2){
    const clipped=insideSegment(t(flat[i-2]/S,flat[i-1]/S),t(flat[i]/S,flat[i+1]/S),area);
    if(!clipped)continue;
    const [a,b]=clipped,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<1.2)continue;
    const count=Math.min(25,Math.ceil(length/8));
    for(let j=0;j<count;j++){
     const u=[a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count],
      v=[a[0]+(b[0]-a[0])*(j+1)/count,a[1]+(b[1]-a[1])*(j+1)/count];
     const wide=expanded(boundsOf([u,v]),width*.54+.75);
     if(boxHit(wide,core))continue;
     const center=midpoint(u,v),d=score(...center,profile.gate);
     if(d<radius*.96)roads.push({a:u,b:v,classId,width,score:d});
    }
   }
  }
  const canopy=pack?.canopy.get(key);
  if(canopy){
   const {view}=pack;let [at,count]=canopy;
   for(let i=0;i<count;i++,at+=6){
    const east=view.getUint16(at,true)*.25+ox,north=view.getUint16(at+2,true)*.25+oz,
     [u,v]=toLocal(east,north),h=view.getUint8(at+4)*.20,r=view.getUint8(at+5)*.125;
    if(h<3.5||r<.6||u<area[0]||u>area[2]||v<area[1]||v>area[3])continue;
    // Conservative radius covers bend, card extents and seasonal branch tips.
    const clear=clamp(Math.max(r*1.75,h*.27),1.8,16);
    if(boxHit([u-clear,v-clear,u+clear,v+clear],core))continue;
    const d=score(u,v,profile.gate);
    if(d>radius*.86)continue;
    treeCandidates.push({u,v,h:Math.min(h,27),r:Math.min(r,8.8),d,seed:Math.round(east*353+north*639)});
   }
  }
 }
 houses.sort((a,b)=>a.score-b.score||a.id-b.id);
 roads.sort((a,b)=>a.score-b.score);
 const footprints=houses.map(h=>({b:h.b,ring:h.ring}));
 const chosenRoads=roads.slice(0,[74,135,190][level]);
 // Massachusetts municipalities without a tree-centroid survey still have
 // mapped public green space. Sparse stands in those polygons are illustrative,
 // unlike the LiDAR crown locations. Never invent roadside rows.
 if(treeCandidates.length<Math.min(12,maxTrees)){
  for(const [j,{b,ring}] of parks.entries()){
   if(treeCandidates.length>=maxTrees)break;
   const sampleArea=[Math.max(b[0],area[0]),Math.max(b[1],area[1]),Math.min(b[2],area[2]),Math.min(b[3],area[3])];
   for(let i=0;i<13&&treeCandidates.length<maxTrees;i++){
    const u=sampleArea[0]+(sampleArea[2]-sampleArea[0])*hash(i,j+75),
     v=sampleArea[1]+(sampleArea[3]-sampleArea[1])*hash(i*4+11,j+75);
    const d=score(u,v,profile.gate),r=1.9+hash(i+3,j)*1.8,h=6.3+hash(i,j*7+5)*4.3,clear=r*1.80;
    if(d>radius*.85||!pointIn(u,v,ring)||boxHit([u-clear,v-clear,u+clear,v+clear],core)||
       treeCandidates.some(t=>Math.hypot(t.u-u,t.v-v)<Math.max(5.7,t.r+r)))continue;
    treeCandidates.push({u,v,r,h,d:d+3.0,seed:Math.round(u*439+v*331+j*867),inferred:true});
   }
  }
 }
 const trees=treeCandidates.sort((a,b)=>a.d-b.d||a.seed-b.seed).filter(({u,v,r})=>
  !masked(u,v,footprints)&&!masked(u,v,water)&&
  !chosenRoads.some(o=>roadDist2(u,v,o.a,o.b)<(o.width*.45+Math.min(.5,r*.25))**2))
  .slice(0,maxTrees).map(({u,v,h,r,seed,inferred})=>[u,v,h,seed,grade(u,v),r,!!inferred]);
 if(!houses.length&&!chosenRoads.length&&!trees.length)return null;
 return {frame,area,core,grade,parks,water,houses:houses.slice(0,maxBuildings),roads:chosenRoads,trees,level};
}

function steelFacade(clock){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:.025});
 m.onBeforeCompile=sh=>{
  sh.uniforms.fareBackdropClock=clock;
  sh.vertexShader='varying vec2 fareFacadeUv;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fareFacadeUv=uv;');
  sh.fragmentShader=`varying vec2 fareFacadeUv;
    uniform float fareBackdropClock;
    float outlookHash(vec2 a) { return fract(sin(dot(a,vec2(101.19,47.17)))*3549.15); }
    float outlookWindow=0.;
    float outlookLamp=0.;
  `+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 cell=fareFacadeUv*vec2(4.,2.);
    vec2 block=floor(cell);
    vec2 f=fract(cell);
    float seed=outlookHash(vec2(floor(fareFacadeUv.x), floor(fareFacadeUv.y*.7)));
    float glassiness=smoothstep(-.02,.045,diffuseColor.b-diffuseColor.r)*.72;
    float halfBay=mix(.295,.441,glassiness);
    float aperture=max(abs(f.x-.5)-halfBay,abs(f.y-.53)-mix(.327,.393,glassiness));
    float aa=clamp(max(fwidth(cell.x),fwidth(cell.y))*.65,.010,.138);
    float casing=1.-smoothstep(.031-aa,.031+aa,aperture);
    outlookWindow=1.-smoothstep(-aa,aa,aperture);
    float sash=(1.-smoothstep(.012,.014+aa,abs(f.x-.50)))*outlookWindow;
    float rail=(1.-smoothstep(.009,.014+aa,abs(f.y-.57)))*outlookWindow;
    float row=fract(f.y*15.+.23);
    float bond=fract(cell.x*8.+mod(floor(cell.y*15.+.23),2.)*.5);
    float grout=step(.94,max(row,bond))*(1.-smoothstep(.026,.19,aa))*(1.-glassiness);
    vec3 walls=diffuseColor.rgb*(.89+.20*seed-.10*grout);
    vec3 glass=mix(vec3(.045,.063,.074),vec3(.142,.212,.247),smoothstep(.03,.93,f.y)*.79+
     .15*outlookHash(block));
    diffuseColor.rgb=mix(walls,walls*.68+vec3(.031),casing);
    diffuseColor.rgb=mix(diffuseColor.rgb,glass,outlookWindow);
    diffuseColor.rgb=mix(diffuseColor.rgb,walls*.62+vec3(.024),(sash+rail)*.66);
    outlookLamp=outlookWindow*(1.-clamp(sash+rail,0.,1.))*smoothstep(.72,.84,outlookHash(block+vec2(4.,11.)));
  `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance+=vec3(.73,.48,.25)*outlookLamp*fareBackdropClock*.58;
  `);
 };
 m.customProgramCacheKey=()=>'fare-outlook-facades-v1';
 return m;
}

// One small atlas from tiles already present in the loaded game pack.
// Each canvas/image is independently owned; the live city's GPU objects are not used.
function terrainColors(data,layout,stats){
 const pack=packFor(data.ground);
 if(typeof document==='undefined')return null;
 const radius=173,S=radius*2,{x,z}=layout.frame.entrance,ox=x-radius,oz=z-radius;
 const tiles=[];
 if(pack&&typeof createImageBitmap==='function')for(let ix=Math.floor(ox/pack.size);ix<=Math.floor((x+radius)/pack.size);ix++)
  for(let iz=Math.floor(oz/pack.size);iz<=Math.floor((z+radius)/pack.size);iz++){
   const bytes=pack.tiles.get(ix+','+iz);
   if(bytes)tiles.push({bytes,ix,iz});
  }
 const c=document.createElement('canvas');c.width=c.height=layout.level?512:256;
 const ctx=c.getContext('2d');if(!ctx)return null;
 const tex=new T.CanvasTexture(c);tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const map={value:tex},fade={value:0};
 const earth=earthPatchTexture(groundCover,canopyCells,ox,oz,S,64);
 const detail=earthNoiseTexture(),origin=new T.Vector2(ox,oz),climate={value:new T.Vector3()};
 let start=null,ended=false;
 Promise.all(tiles.map(async ({bytes,ix,iz})=>{
  let image;
  try{
   image=await createImageBitmap(new Blob([bytes],{type:'image/webp'}),{colorSpaceConversion:'none'});
   if(ended||!image)return false;
   const px=(ix*pack.size-ox)*c.width/S,pz=(iz*pack.size-oz)*c.height/S;
   const dx=pack.padding*image.width/(pack.size+2*pack.padding),
    dz=pack.padding*image.height/(pack.size+2*pack.padding);
   const w=pack.size*c.width/S;
   ctx.drawImage(image,dx,dz,image.width-2*dx,image.height-2*dz,px,pz,w+.12,w+.12);
   return true;
  }catch{return false}
  finally{image?.close?.()}
 })).then(ok=>{
  if(!ended&&ok.some(Boolean)){
   tex.needsUpdate=true;start=performance.now();stats.orthoTiles=ok.filter(Boolean).length;
  }
 });
 return {
  uv(x,z){const [u,v]=layout.frame.toWorld(x,z);return [(u-ox)/S,(v-oz)/S]},
  material(mat){
   mat.onBeforeCompile=sh=>{
    sh.uniforms.fareOrthoMap=map;sh.uniforms.fareOrthoFade=fade;
    sh.uniforms.earthMask={value:earth};bindEarthSurface(sh,detail,climate);
    sh.uniforms.earthOrigin={value:origin};
    sh.uniforms.fareEarthSize={value:S};
    sh.vertexShader=`attribute float fareOrthoMask;
     varying float vFareOrthoMask;
     varying vec2 vFareOrthoUV;
    `+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFareOrthoMask=fareOrthoMask; vFareOrthoUV=uv;');
    sh.fragmentShader=`varying float vFareOrthoMask;
     varying vec2 vFareOrthoUV;
     uniform sampler2D fareOrthoMap;
     uniform float fareOrthoFade,fareEarthSize;
     ${EARTH_UNIFORMS}
    `+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec2 margin=min(vFareOrthoUV,vec2(1.)-vFareOrthoUV);
     float edge=smoothstep(0.,.056,min(margin.x,margin.y));
     float nearMask=smoothstep(.009,.063,distance(vFareOrthoUV,vec2(.5)));
     vec4 survey=texture2D(fareOrthoMap,clamp(vFareOrthoUV,vec2(.002),vec2(.998)));
     // The street surface, open water, and the retaining cut keep their
     // own materials. Only the exposed terrain shares the city's earth shader.
     vec3 stock=diffuseColor.rgb;
     vec2 eUV=vFareOrthoUV,surveyPosition=earthOrigin+eUV*fareEarthSize;
     float surveyStrength=survey.a*fareOrthoFade*nearMask,surveyEdge=edge;
     vec3 surveyColor=mix(vec3(.08,.073,.066),survey.rgb,surveyStrength);
     float earthPark=smoothstep(.004,.026,stock.g-stock.r);
     float landMask=step(.5,vFareOrthoMask)*(1.-step(stock.r*1.16,stock.b));
     ${EARTH_COLOR}
     diffuseColor.rgb=mix(stock,diffuseColor.rgb,edge*landMask);
    `);
   };
   mat.customProgramCacheKey=()=>'fare-outlook-mapped-earth-v2';
  },
  update(ordinal,wet=0){
   if(start!==null)fade.value=clamp((performance.now()-start)/275,0,1);
   const {dormancy,litter}=earthClimate(ordinal);climate.value.set(dormancy,litter,wet);
  },
  dispose(){if(ended)return;ended=true;tex.dispose();earth.dispose();detail.dispose();c.width=c.height=1;}
 };
}

function fillGround(b,L,profile,ortho){
 const {area,grade,parks,water,level}=L;
 const horizon=[area[0]-192,area[1]-192,area[2]+192,area[3]+192];
 const room=profile.room,rear=profile.rear,top=profile.top;
 const walk=L.core;
 const y=(x,z)=>{
  const height=grade(x,z)-.053;
  // Tie exterior ground to the real street. Never slope it up to the
  // synthetic platform elevation beside an elevated stair or viaduct.
  const gateDistance=Math.max(Math.abs(x)-room,-z-rear),apronDepth=top-.17;
  if(z<-profile.hall&&gateDistance<7.1){
   const q=clamp((gateDistance-2.86)/4.25,0,1);
   const best=Math.min(height,apronDepth);
   return best+(height-best)*q*q*(3-2*q);
  }
  const off=Math.max(area[0]-x,x-area[2],area[1]-z,z-area[3],0);
  const q=clamp(off/192,0,1);
  return height+(top-1.25-height)*q*q;
 };
 const land=C(0x6b6556),park=C(0x65704f),waterColor=C(0x566976);
 const range=(a,b,step,...anchors)=>[a,...Array.from({length:Math.floor((b-a)/step)},(_,i)=>a+(i+1)*step).filter(v=>v<b-.01),...anchors.filter(v=>v>a&&v<b),b].sort((l,r)=>l-r).filter((v,i,A)=>i===0||v-A[i-1]>.005);
 const extend=(a,b,c,d,t,anchors)=>[
  ...range(a,b,38).slice(0,-1),...range(b,c,t,...anchors),...range(c,d,38).slice(1)
 ];
 const patch=profile.id==='river';
 const X=extend(horizon[0],area[0],area[2],horizon[2],level?12:18,[walk[0],walk[2],walk[0]-3,walk[2]+3,
  ...(patch?range(-70,14,2.5):[])]);
 const Z=extend(horizon[1],area[1],area[3],horizon[3],level?12:18,[walk[1],walk[3],walk[1]-3,
  ...(patch?range(-profile.gate-92,-profile.gate-27,2.5):[])]);
 const levels=Array.from(Z,z=>X.map(x=>y(x,z)));
 const sample=(x,z)=>{
  // Use the exact piecewise-linear terrain mesh for roads/pits. Independent
  // bilinear DEM drapes can otherwise intersect and expose triangular wedges.
  const i=Math.max(1,X.findIndex(v=>v>=x)),j=Math.max(1,Z.findIndex(v=>v>=z));
  if(x<X[0]||x>X.at(-1)||z<Z[0]||z>Z.at(-1))return y(x,z);
  const tx=(x-X[i-1])/(X[i]-X[i-1]),tz=(z-Z[j-1])/(Z[j]-Z[j-1]);
  const a=levels[j-1][i-1],c=levels[j][i];
  return tx>=tz?a*(1-tx)+levels[j-1][i]*(tx-tz)+c*tz:a*(1-tz)+levels[j][i-1]*(tz-tx)+c*tx;
 };
 for(let j=1;j<Z.length;j++)for(let i=1;i<X.length;i++){
  const x=X[i-1],v=X[i],z=Z[j-1],u=Z[j];
  if(boxHit([x,z,v,u],walk))continue;
  const center=[(x+v)*.5,(z+u)*.5],edge=Math.max(Math.abs(center[0])-room,-center[1]-rear);
  const waterHere=edge>13&&masked(...center,water),green=masked(...center,parks);
  const tone=(waterHere?waterColor:green?park:land);
  const shade=(x,z)=>tone.clone().multiplyScalar(.93+.072*Math.sin(x*.027-z*.045)+.031*Math.sin(x*.13+z*.22));
  const points=[[x,levels[j-1][i-1],z],[v,levels[j-1][i],z],[v,levels[j][i],u],[x,levels[j][i-1],u]];
  // Matching diagonal and per-vertex color; no coarse random patch boundaries.
  const k=b.p.length/3;
  for(const [ax,h,az] of points)b.vertex([ax,h,az],[0,1,0],ortho?ortho.uv(ax,az):[ax*.08,az*.08],shade(ax,az));
  b.f.push(k,k+2,k+1,k,k+3,k+2);
 }
 // Close the modeled access cut below its walk datum. A single upward
 // terrain skin can disappear entirely while the rider is looking out from
 // a lower stair landing. The solid earth faces below are not walkable,
 // don't cover a stair tread and never rise above the underlying ground.
 const [left,back,right,front]=walk,plane=[[left,back],[right,back],[right,front],[left,front]];
 const bed=Math.min(profile.top,...(profile.pieces??[]).flatMap(q=>[q.y0,q.y1]))-.72;
 const low=Math.min(bed,...plane.map(([x,z])=>y(x,z)-.12)),dark=C(0x615a4c);
 const UV=[[-.1,-.1],[-.1,-.1],[-.1,-.1],[-.1,-.1]];
 b.quad(...plane.map(([x,z])=>[x,low,z]),[0,1,0],UV,dark);
 for(let j=0;j<plane.length;j++){
  const a=plane[j],d=plane[(j+1)%plane.length],dx=d[0]-a[0],dz=d[1]-a[1],len=Math.hypot(dx,dz);
  if(profile.openSection&&j%2===1){
   // Blend tall old rectangular cut banks into the surrounding grade via
   // terrace and natural sloped mesh, rather than a five-metre upright
   // sheet. Keep the path itself and retaining structure unchanged.
   const side=j===1?1:-1,x=a[0],extent=profile.id==='waban'?10.6:7.2;
   const bank=C(profile.id==='waban'?0x556044:0x68644d);
   for(let i=0,n=Math.max(1,Math.ceil(len/2.6));i<n;i++){
    const za=a[1]+dz*i/n,zb=a[1]+dz*(i+1)/n;
    const lowAt=v=>profile.floor(Math.max(0,-v))-.13;
    const a0=[x,lowAt(za),za],b0=[x,lowAt(zb),zb];
    const a1=[x+side*extent,sample(x+side*extent,za),za],b1=[x+side*extent,sample(x+side*extent,zb),zb];
    const points=side>0?[a0,a1,b1,b0]:[a1,a0,b0,b1];
    b.quad(...points,[0,1,0],UV,bank.clone().multiplyScalar(.86+.196*hash(i,j+74)));
   }
   continue;
  }
  const cuts=Math.max(1,Math.ceil(len/3.8)),normal=[-dz/len,0,dx/len];
  for(let i=0;i<cuts;i++){
   const p=[a[0]+dx*i/cuts,a[1]+dz*i/cuts],q=[a[0]+dx*(i+1)/cuts,a[1]+dz*(i+1)/cuts];
   const h=Math.max(low,sample(...p)+.018);
   const hh=Math.max(low,sample(...q)+.018);
   if(Math.max(h,hh)-low<.025)continue;
   b.quad([p[0],low,p[1]],[q[0],low,q[1]],[q[0],hh,q[1]],[p[0],h,p[1]],normal,UV,
    dark.clone().multiplyScalar(.82+.14*hash(i,j+442)));
  }
 }
 return sample;
}

function drawRoad(batch,{a,b,width,classId},y,lod,marked){
 const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
 if(length<.45)return;
 const normal=[-dz/length,dx/length],segments=Math.ceil(length/(lod===0?3.42:2.3));
 const vertex=([x,z],half,lift)=>[x+normal[0]*half,y(x+normal[0]*half,z+normal[1]*half)+lift,z+normal[1]*half];
 for(let j=0;j<segments;j++){
  const u=[a[0]+dx*j/segments,a[1]+dz*j/segments],v=[a[0]+dx*(j+1)/segments,a[1]+dz*(j+1)/segments];
  const span=width*.5,slabs=Math.ceil(width/(lod===0?4.35:2.85));
  for(const side of [-1,1]){
   if(marked&&classId<=1)continue;
   const inner=span*side,outer=(span+.55)*side;
   batch.quad(vertex(u,inner,.061),vertex(v,inner,.061),vertex(v,outer,.061),vertex(u,outer,.061),[0,1,0],null,C(0x89897e));
  }
  for(let i=0;i<slabs;i++){
   const a=-span+width*i/slabs,d=-span+width*(i+1)/slabs;
   batch.quad(vertex(u,a,.076),vertex(v,a,.076),vertex(v,d,.076),vertex(u,d,.076),[0,1,0],null,C(marked?(classId===0?0x424642:classId===1?0x494b46:0x4c4f48):0x454843));
  }
 }
 if(!marked&&classId<=1&&length>3.8&&width>6.9){
  const center=midpoint(a,b),u=.86/length;
  const s=[center[0]-dx*u,center[1]-dz*u],r=[center[0]+dx*u,center[1]+dz*u];
  batch.quad(vertex(s,-.044,.085),vertex(r,-.044,.085),vertex(r,.044,.085),vertex(s,.044,.085),[0,1,0],null,C(0xb79b5e));
 }
}

// Cambridge O'Brien final design, sheet 48 (MassDOT/City of Cambridge),
// aligned to the existing MassGIS road tracks and 2025 ortho. Curb/paint
// dimensions and fixture placement are reconstructed, not operational.
const MOB_NEAR=[[-105,-102],[-72,-91],[-53.8,-84.6],[-30.9,-77.6],[-16.3,-72.2],[-2.4,-66.0],[11.5,-59.9],[18.5,-56.8],[30.8,-50.0],[43.4,-44.3],[62.9,-37.6],[81,-31.3]];
const MOB_FAR=[[-104,-120],[-73,-112],[-43,-98],[-24,-91.1],[-9.8,-85.3],[4.5,-78.6],[18.8,-72],[38,-62.3],[58.4,-53.5],[83,-45.1]];
const EAST=[ [11.55,-30.1],[13,-35.6],[16.6,-49.7],[18.5,-56.8] ];
const ivory=C(0xc3baa1),stripes=C(0xcfc7aa), curb=C(0xaaa59b);
function way(points){
 const stations=[0];
 for(let i=1;i<points.length;i++)stations.push(stations[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 const length=stations.at(-1);
 const p=(d,w=0)=>{
  d=clamp(d,0,length);
  const i=Math.max(1,stations.findIndex(s=>s>=d)),a=points[i-1],b=points[i],l=stations[i]-stations[i-1],u=(d-stations[i-1])/l;
  return [a[0]+(b[0]-a[0])*u-(b[1]-a[1])*w/l,a[1]+(b[1]-a[1])*u+(b[0]-a[0])*w/l];
 };
 return {length,stations,p};
}
function stripe(batch,F,y,from,to,left,right,shade,lift=.165,vertical=0){
 const n=Math.max(1,Math.ceil((to-from)/2.5));
 for(let i=0;i<n;i++){
  const s=from+(to-from)*i/n,d=from+(to-from)*(i+1)/n,
   liftPt=(xy,h=0)=>[xy[0],y(...xy)+lift+h,xy[1]];
  const a=F.p(s,left),b=F.p(d,left),c=F.p(d,right),e=F.p(s,right);
  batch.quad(liftPt(a),liftPt(b),liftPt(c),liftPt(e),[0,1,0],null,shade);
  if(vertical){
   for(const [pt,q] of [[a,b],[c,e]]){
    const len=Math.hypot(q[0]-pt[0],q[1]-pt[1]);if(len<.006)continue;
    batch.quad(liftPt(pt,-vertical),liftPt(q,-vertical),liftPt(q),liftPt(pt),[(q[1]-pt[1])/len,0,(pt[0]-q[0])/len],null,shade.clone().multiplyScalar(.60));
   }
  }
 }
}
function crosswalk(b,a,v,width,y,stripeCount=11){
 const F=way([a,v]);
 for(let k=0;k<stripeCount;k++){
  const step=F.length/stripeCount,L=(k+.14)*step,R=(k+.67)*step;
  stripe(b,F,y,L,R,-width*.5,width*.5,stripes.clone().multiplyScalar(.82+.12*hash(k,117)),.178);
 }
}
function signal(b,x,z,dir,reach,y){
 const base=y(x,z),iron=C(0x383d37),mustard=C(0x895f27),lead=C(0x585951);
 const u=Math.cos(dir),v=Math.sin(dir);
 addBox(b,x,base-.03,z,.50,.23,.47,lead);
 addBox(b,x,base+.18,z,.158,5.29,.161,iron);
 addBox(b,x+u*reach*.5,base+5.23,z+v*reach*.5,reach,.16,.13,iron,dir);
 addBox(b,x+.24,base+.13,z+.23,.40,1.03,.41,C(0x75796f),dir);
 const A=[x+u*reach,z+v*reach];
 addBox(b,A[0],base+4.55,A[1],.27,.80,.248,mustard,dir);
 const Q=way([[A[0]-u*.122,A[1]-v*.122],[A[0]+u*.122,A[1]+v*.122]]);
 const cap=(s,Y,w)=>{const [x,z]=Q.p(s,w);return[x,Y,z]};
 for(const sign of [-1,1])for(const [i,c] of [0x9c3427,0x655142,0x364735].entries()){
  const Y=base+5.20-i*.211,p=cap(.019,Y-.066,sign*.136),q=cap(.223,Y-.066,sign*.136);
  const n=[-v*sign,0,u*sign];
  b.quad(p,q,cap(.223,Y+.066,sign*.136),cap(.019,Y+.066,sign*.136),n,null,C(c));
 }
}
function roadsidePolish(mesh,terrain,profile,option){
 if(option.entrance.id!=='door-lech-obrien')return;
 // The street survey is anchored to the entrance, not a directional
 // platform's walk length. The two station pathways have different p.gate.
 const dz=45.390593503359746-profile.gate;
 const vertex=([x,y,z])=>[x,y,z+dz],ground=(x,z)=>terrain(x,z+dz);
 const batch={
  quad(a,b,c,d,n,uv,t){mesh.quad(vertex(a),vertex(b),vertex(c),vertex(d),n,uv,t)},
  face(a,b,c,n,uv,t){mesh.face(vertex(a),vertex(b),vertex(c),n,uv,t)}
 };
 const F=way(MOB_NEAR),A=way(MOB_FAR),E=way(EAST);
 for(const [S,w,from,to] of [[F,3.75,2,F.length-5],[A,-5.03,2,A.length-5]]){
  stripe(batch,S,ground,from,to,w-.052,w+.053,ivory,.151);
  stripe(batch,S,ground,from,to,-w-.052,-w+.053,ivory,.141);
 }
 for(const [S,lanes] of [[F,[.12]],[A,[-1.40,1.59]]])for(const d of lanes){
  for(let k=2;k<S.length-4;k+=6.25){
   const [x,z]=S.p(k,d);
   if(x>7.0&&x<33.5&&z>-83&&z<-46)continue;
   stripe(batch,S,ground,k,k+2.72,d-.061,d+.061,stripes.clone().multiplyScalar(.83+.14*hash(k*67,d*123)),.159);
  }
 }
 // True-scale curb face, concrete verge and joints where the south door looks
 // over the near carriageway. Keep the plated walk wholly out of the hall.
 for(const [a,b] of [[45,100],[130,Math.min(169,F.length-1.5)]]){
  const far=a>=130;
  if(b<=a)continue;
  stripe(batch,F,ground,a,b,4.10,4.36,curb,.194,.155);
  stripe(batch,F,ground,a,b,4.36,6.55,C(0xa29a88),.183);
  stripe(batch,F,ground,a,b,3.92,4.13,C(0x353b35),.107);
  for(let s=a+.8;s<b-.3;s+=2.26)stripe(batch,F,ground,s,s+.034,4.39,6.52,C(0x888474),.189);
  if(far)stripe(batch,F,ground,a+2,b-2,6.51,6.79,C(0x7a7a64),.139);
 }
 // Measured approach axis, illustrative zebra rhythm and signal state.
 stripe(batch,E,ground,12.0,E.length-1.25,-.055,.055,C(0xb59c58),.155);
 crosswalk(batch,[12.33,-52.9],[21.39,-50.47],2.0,ground,7);
 crosswalk(batch,[10.69,-54.44],[4.43,-64.54],1.88,ground,8);
 crosswalk(batch,[4.54,-71.90],[-2.36,-82.66],1.86,ground,8);
 stripe(batch,way([[24.6,-60.4],[26.54,-65.3]]),ground,.30,4.65,-.16,.16,ivory,.171);
 signal(batch,8.68,-55.67,.229,5.38,ground);
 signal(batch,27.30,-68.56,2.87,7.26,ground);
 signal(batch,37.90,-62.39,2.35,4.24,ground);
 // Low poly street lamps and concrete footing, not extra shadow lights.
 const pole=C(0x55594f),base=C(0x85857c), lamp=C(0xb8ad86);
 for(const [x,z,yaw] of [[-18.4,-68.7,.4],[-43.2,-77.0,.29],[46.6,-35.9,.15],[62.1,-54.9,3.37],[-24.8,-102,2.05]]){
  const Y=ground(x,z);
  addBox(batch,x,Y-.014,z,.35,.23,.34,base);
  addBox(batch,x,Y+.20,z,.084,5.96,.083,pole);
  addBox(batch,x+.41*Math.cos(yaw),Y+6.09,z+.41*Math.sin(yaw),.91,.09,.081,pole,yaw);
  addBox(batch,x+.77*Math.cos(yaw),Y+6.046,z+.77*Math.sin(yaw),.31,.088,.222,lamp,yaw);
 }
}

// The measured block visible across O'Brien. Distinct from a texture-swapped
// extrusion: lintels, projecting floor bands, masonry groups and a glazed
// ground floor are modeled on the original footprint. East Street references
// inform the brick and stone vocabulary; individual tenancies are not assumed.
function lechmereBlock(batch,record){
 const {rings,height,base}=record;
 const tone=C(0x8d6353),beige=C(0xaa9f89),cap=C(0x777267),brown=C(0x6d5549);
 polygon(batch,rings,base+height,C(0x6b6d5e),.21);
 const Q=(F,a,b,lo,hi,d,c)=>{
  if(a>=b||lo>=hi)return;
  batch.quad(F.p(a,lo,d),F.p(b,lo,d),F.p(b,hi,d),F.p(a,hi,d),F.n,
   [[0,0],[(b-a)*.5,0],[(b-a)*.5,(hi-lo)*.47],[0,(hi-lo)*.47]],c);
 };
 for(const [k,r] of rings.entries()){
  const ccw=polygonArea(r)>0, sign=(ccw===!k)?1:-1;
  for(let i=0;i<r.length;i++){
   const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
   if(L<.048)continue;
   const u=dx/L,v=dz/L,n=[v*sign,0,-u*sign],
    F={n,p:(s,y,depth=0)=>[a[0]+u*s+n[0]*depth,y,a[1]+v*s+n[2]*depth]};
   const front=n[2]>.40||n[0]>.60;
   const skin=tone.clone().lerp(brown,hash(i,721)*.45);
   const light=beige.clone().multiplyScalar(.83+.23*hash(i,308));
   const summit=i%9===3?height-.18:height;
   Q(F,0,L,base-.24,base+summit,0,skin);
   Q(F,0,L,base-.10,base+3.82,.020,light.clone().multiplyScalar(.86));
   Q(F,0,L,base+3.88,base+4.24,.066,light);
   Q(F,0,L,base+height-1.02,base+height-.46,.028,skin.clone().multiplyScalar(.80));
   Q(F,0,L,base+height-.43,base+height,.096,cap);
   if(L<1.75)continue;
   const w0=front?3.38:4.01,count=Math.max(1,Math.round(L/w0)),step=L/count;
   const nFloors=6,first=4.30,floorSpan=(height-first-.54)/nFloors;
   for(let bay=0;bay<count;bay++){
    const m=(bay+.5)*step,w=step*(front?.36:.25),seed=73*i+bay;
    if(front){
     const pier=(bay%4===2||bay===0);
     if(pier)Q(F,bay*step+.09,bay*step+.26,base+4.16,base+height-.42,.080,skin.clone().multiplyScalar(.73));
     Q(F,m-w-.16,m+w+.16,base+.18,base+3.61,.084,brown);
     const groundGlass=C([0x596a6d,0x3d5050,0x768185,0x536368,0x676659][seed%5]);
     Q(F,m-w,m+w,base+.37,base+3.46,.097,groundGlass);
     Q(F,m-.035,m+.035,base+.35,base+3.45,.103,cap);
     Q(F,m-w,m+w,base+2.61,base+2.67,.112,cap);
    }
    for(let floor=0;floor<nFloors;floor++){
     const s=base+first+floorSpan*floor+.49,
      f=hash(seed,41*floor+18),t=hash(i*41+floor,bay),corner=bay%4===3;
     const paneW=corner?w*.73:w,h=floorSpan*(corner?.59:.68);
     Q(F,m-paneW-.074,m+paneW+.074,s-.09,s+h+.095,.041,brown.clone().multiplyScalar(.71));
     const glazing=C([0x506679,0x78878c,0x647072,0x4c6269,0x657981][Math.floor(f*5)]);
     if(t>.78)glazing.lerp(C(0xb29f7e),.42);
     Q(F,m-paneW,m+paneW,s,s+h,.050,glazing);
     Q(F,m-paneW,m+paneW,s+h*.59,s+h*.92,.058,glazing.clone().multiplyScalar(.83+.33*t));
     for(const k of corner?[-.32,.32]:[0])Q(F,m+k*paneW-.031,m+k*paneW+.031,s,s+h,.066,cap);
     Q(F,m-paneW,m+paneW,s+h*.60,s+h*.63,.067,cap.clone().multiplyScalar(.80));
     Q(F,m-paneW-.11,m+paneW+.11,s-.115,s-.03,.124,light.clone().multiplyScalar(.91));
     if(floor===2||floor===4||i%5===4)
      Q(F,bay*step,(bay+1)*step,s+h+.26,s+h+.354,.038,skin.clone().multiplyScalar(1.18));
    }
   }
  }
 }
}

// City Hall and the JFK complex retain their Boston/MassGIS survey envelopes.
// Sasaki's completed condition, municipal landmark survey and GSA anatomy
// guide the elevations and finishes; measured and inferred heights are separate.
const GOV_JFK=5328, GOV_HALL=33408, GOV_SITE='door-gover-main';
const GOV_HALL_PARTS=new Set([31551,31552,31976,31977,31978,32630]);
const GOV_REF_GATE=55.45513706809173;
const solidClay=C(0x825d52);
function segments(rings){
 return rings.flatMap((raw,k)=>{
  const ring=(polygonArea(raw)>0)===(k===0)?[...raw].reverse():raw;
  return ring.map((a,i)=>{
   const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),u=dx/l,v=dz/l;
   return {l,dx:u,dz:v,n:[-v,0,u],yaw:Math.atan2(v,u),f:(s,y,t=0)=>[a[0]+s*u-t*v,y,a[1]+s*v+t*u]};
  }).filter(e=>e.l>.07);
 });
}
function panel(batch,F,a,b,lo,hi,d,c){
 if(b-a<.007||hi-lo<.007)return;
 batch.quad(F.f(a,lo,d),F.f(b,lo,d),F.f(b,hi,d),F.f(a,hi,d),F.n,[[0,0],[1,0],[1,1],[0,1]],c);
}
function relief(batch,F,x,y,w,h,d,color,d0=0){
 addBox(batch,...F.f(x,y,d*.5+d0),w,h,d,color,F.yaw);
}
function hallBuilding(batch,r,geo){
 const red=C(0x825147),sand=C(0xb6ad99),grey=C(0x9f9886),light=C(0xc3bba8),dark=C(0x3f4546);
 // The landmark's stepped lower red-brick plinth is recessed under the
 // suspended upper concrete ring. The City roof holes and set-backs remain.
 const {rings,base,height}=r,edge=segments(rings),y0=base,y1=base+height;
 polygon(batch,rings,y1,C(0x948e7c),.16);
 for(const [i,F] of edge.entries()){
  const L=F.l,sandstone=sand.clone().multiplyScalar(.90+.15*hash(i,761));
  panel(batch,F,0,L,y0-.35,y0+8.3,-2.65,red);
  panel(batch,F,0,L,y0+7.72,y0+21.1,-1.72,dark.clone().multiplyScalar(.76));
  panel(batch,F,0,L,y0+20.1,y1,.012,sandstone);
  panel(batch,F,0,L,y0+20.1,y0+21.1,.15,grey);
  panel(batch,F,0,L,y1-1.83,y1,.20,light.clone().multiplyScalar(.91));
  if(L<2.8)continue;
  const n=Math.max(1,Math.round(L/(F.n[0]<-.5?2.42:2.58))),w=L/n;
  const primary=F.n[0]<-.41||F.n[2]>.52;
  for(let k=0;k<n;k++){
   const x=(k+.5)*w;
   if(primary&&k%4===1)relief(batch,F,x,y0+.1,1.03,20.5,2.22,sandstone,-.58);
   if(primary&&k%7===2&&i<5){
    const bw=Math.min(4.65,w*2.18);
    relief(batch,F,x,y0+10.35,bw,9.07,2.64,sandstone,-.34);
    for(let j=-1;j<=1;j++){
     const p=x+j*bw*.27;
     panel(batch,F,p-.43,p+.43,y0+13.94,y0+18.13,2.304,dark);
     panel(batch,F,p-.50,p+.49,y0+13.76,y0+13.92,2.336,light);
    }
   }
   if((k%2===0||primary)&&L>3){
    const sill=y0+2.23;
    panel(batch,F,x-w*.33,x+w*.33,sill,sill+3.21,-2.635,dark);
    panel(batch,F,x-w*.31,x+w*.31,sill+.12,sill+2.98,-2.622,C(0x626563));
   }
   for(let j=0;j<3;j++){
    const q=y0+21.31+j*4.19;
    const A=x-w*.31,B=x+w*.31;
    panel(batch,F,A,B,q+.55,q+3.41,.027,dark.clone().lerp(C(0x677578),hash(i+k*7,j)*.53));
    panel(batch,F,A,B,q+.50,q+.64,.06,grey);
    panel(batch,F,A,B,q+2.49,q+2.56,.066,grey);
    relief(batch,F,k*w+.07,q+.37,.181,3.75,.63,sandstone,.04);
    const p=F.f(x,q+.15,.47);
    addBox(batch,...p,w*.82,.151,.687,grey,F.yaw);
   }
  }
 }
 for(const [i,h] of geo.entries()){
  const high=i===0?Math.min(y1+7.42,h.base+h.height):y1+2.41;
  const shape=h.rings;
  for(const F of segments(shape))panel(batch,F,0,F.l,y1-.02,high,.01,sand.clone().multiplyScalar(.87));
  polygon(batch,shape,high,C(0x817b69),.14);
 }
}
const FED_TOWERS=[
 [[-46.62,-231.75],[-27.88,-181.37],[-11.22,-187.03],[-30.26,-237.89]],
 [[-30.72,-256.65],[-11.88,-205.84],[4.48,-211.97],[-14.17,-262.75]]
];
function jfkBuilding(batch,profile,r){
 const z=GOV_REF_GATE-profile.gate,grey=C(0xa69d8f),mullion=C(0xc2baac),dark=C(0x50575a),stone=C(0x847f76);
 const base=r.base,lowTop=base+20.60;
 polygon(batch,r.rings,lowTop,C(0xaaa797),.16);
 for(const F of segments(r.rings)){
  panel(batch,F,0,F.l,base-.30,lowTop,0,grey);
  if(F.l<2)continue;
  const bays=Math.max(1,Math.round(F.l/2.85)),w=F.l/bays;
  for(let k=0;k<bays;k++){
   const x=(k+.5)*w;
   for(let j=0;j<4;j++){
    const y=base+.96+j*4.28;
    panel(batch,F,x-w*.34,x+w*.34,y,y+2.63,.025,dark.clone().multiplyScalar(.83+.21*hash(k,j)));
   }
  }
  for(const y of [3.88,8.12,12.49,16.89,19.81])panel(batch,F,0,F.l,base+y,base+y+.21,.096,mullion);
 }
 for(const [i,pts] of FED_TOWERS.entries()){
  const rings=[pts.map(([x,y])=>[x,y+z])],top=base+118;
  polygon(batch,rings,top,stone,.17);
  for(const [j,F] of segments(rings).entries()){
   panel(batch,F,0,F.l,base-.30,top,0,grey);
   panel(batch,F,0,F.l,base+112.1,top,.031,stone);
   const n=Math.max(4,Math.round(F.l/2.79)),w=F.l/n,space=4.09;
   for(let k=0;k<n;k++){
    const x=(k+.5)*w;
    if(k%2===0)panel(batch,F,x+w*.40,x+w*.45,base+21.3,base+112.2,.069,mullion);
    for(let f=4;f<26;f++){
     const y=base+5.9+f*space,fill=dark.clone().lerp(C(0x7b8684),.17+.25*hash(k*3+j,f*i+f));
     panel(batch,F,x-w*.369,x+w*.369,y+.42,y+3.48,.025,fill);
     panel(batch,F,x-w*.38,x+w*.38,y+.25,y+.42,.047,mullion.clone().multiplyScalar(.88));
     if((k+j+f)%13===0)panel(batch,F,x-w*.30,x+w*.28,y+2.14,y+3.10,.037,fill.clone().lerp(C(0xa5957a),.38));
    }
   }
   for(const h of [20.4,110.9,116.85])panel(batch,F,0,F.l,base+h,base+h+.48,.098,mullion);
  }
 }
}

// Completed 2022 plaza plan: open brick event court, offset green pockets,
// Cambridge Street terraces, the Plaza Circle, and the new Hanover Walk.
// Coordinates tie the plan to the 2025 MassGIS survey and station entrance.
const GOV_COURT=[[-35,-69.5],[-8,-69.5],[-5,-69.9],[6,-69.9],[8,-69.5],[54,-69.5],[79,-60.2],[83,-66],[87,-115],[98,-153],[133,-166],[146,-190],[142,-215],[115,-228],[76,-211],[43,-198],[22,-186],[4,-190],[-29,-183],[-47,-173],[-60,-154],[-47,-124],[-41,-96],[-37,-76]];
const GOV_BEDS=[
 [[-31,-79.5],[-26,-77.4],[-17,-87],[-16,-98],[-22,-106],[-33,-103],[-38,-91]],
 [[5.8,-77.8],[17,-76.8],[27,-80.9],[39,-90.8],[40,-99.2],[34,-108.7],[24,-107.7],[16,-92.5],[8,-88]],
 [[-36,-109],[-27,-113],[-23,-127],[-32,-138],[-43,-133],[-45,-120]],
 [[-19,-144],[-6,-146],[-9,-135],[-19,-132],[-28,-138]],
 [[38,-139],[48,-145],[57,-158],[74,-157],[72,-151],[66,-143],[63,-124],[56,-116],[48,-119]],
 [[78,-162],[89,-173],[107,-177],[121,-185],[130,-199],[123,-204],[112,-200],[97,-193],[83,-191],[71,-178]],
 [[-11,-178],[2,-181],[14,-175],[23,-172],[43,-178],[48,-188],[43,-192],[24,-185],[14,-184],[2,-190],[-11,-188]],
 [[50,-185],[64,-188],[85,-197],[99,-206],[93,-210],[74,-206],[64,-201],[51,-196]]
];
function plazaClayMaterial(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.012,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 m.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec2 plazaPosition;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n plazaPosition=position.xz;');
  sh.fragmentShader=`varying vec2 plazaPosition;
   float plazaHash(vec2 a){return fract(sin(dot(a,vec2(113.17,54.719)))*13531.641);}
  `+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 m=mat2(.975,-.222,.222,.975)*plazaPosition;
   vec2 p=m*vec2(4.47,9.43);
   p.x+=.5*mod(floor(p.y),2.);
   vec2 r=fract(p);
   vec2 dd=min(r,1.-r);
   vec2 aa=clamp(fwidth(p),vec2(.017),vec2(.48));
   float seams=(1.-smoothstep(.018,.038+aa.x,dd.x)*smoothstep(.029,.055+aa.y,dd.y))*
     (1.-smoothstep(.16,.43,max(aa.x,aa.y)));
   float bx=plazaHash(floor(p));
   float grains=plazaHash(floor(m*120.));
   float strip=smoothstep(.60,.92,abs(sin(m.x*.33+m.y*.072)));
   vec3 clay=diffuseColor.rgb*(.82+.31*bx)*(.966+.049*grains);
   clay=mix(clay,clay*vec3(.72,.74,.77),strip*.17);
   diffuseColor.rgb=mix(clay,vec3(.142,.101,.078),seams*.51);
  `);
 };
 m.customProgramCacheKey=()=>'gov-civic-brick-2022-v1';
 return m;
}
function plazaFog(m){
 const init=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m);
 m.onBeforeCompile=sh=>{
  init.call(m,sh);
  sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',`#ifdef USE_FOG
    #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*.28);
    #else
    float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
    #endif
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
   #endif`);
 };
 const ID=key();
 m.customProgramCacheKey=()=>ID+'-civic-exterior-depth';
 return m;
}

function cityHallPlaza(paving,trim,ground,profile,trees){
 const dz=GOV_REF_GATE-profile.gate;
 const at=p=>[p[0],p[1]+dz],path=r=>r.map(at);
 const pine=C(0x6f765b),granite=C(0xb5ad9a),edge=C(0x8d887b),wood=C(0x8b6b4d),steel=C(0x464843);
 const y=(x,z)=>ground(x,z);
 const terrace=(r,mat,delta=.049,target=trim)=>{
  groundPolygon(target,[path(r)],(x,z)=>y(x,z)+delta,mat,4.2,1);
 };
 terrace(GOV_COURT,solidClay,.067,paving);
 // Brick surrounds the station apron on the modern plan. Keep both side
 // triangles beyond the modeled walk/retaining-wall clearance; they only
 // connect to the event court, never cross its separate hall apron.
 const apronEdge=profile.room+3.20;
 terrace([[-35,-69.62],[-apronEdge,-69.62],[-apronEdge,-55.03],[-15,-56.31],[-28,-61.4],[-35,-65.7]],
  solidClay.clone().multiplyScalar(.91),.064,paving);
 terrace([[apronEdge,-69.62],[54,-69.62],[59,-66.89],[50,-62.21],[33,-56.61],[20,-55.81],[apronEdge,-54.41]],
  solidClay.clone().multiplyScalar(.98),.064,paving);
 const box=(x,z,h,w,ht,d,c,ang=0)=>addBox(trim,x,y(x,z+dz)+h,z+dz,w,ht,d,c,ang);
 const line=(a,b,w,h,d,c)=>{
  const [x,z]=midpoint(a,b),L=Math.hypot(b[0]-a[0],b[1]-a[1]);
  box(x,z,h,L+.03,d,w,c,Math.atan2(b[1]-a[1],b[0]-a[0]));
 };
 // Low light granite perimeter beds and organic lawns, each aligned to the
 // stepped footpaths on either side of the central civic space.
 for(const [j,r] of GOV_BEDS.entries()){
  terrace(r,pine.clone().multiplyScalar(.83+.24*hash(j,866)),.143);
  for(let i=0;i<r.length;i++)line(r[i],r[(i+1)%r.length],.25,.08,.21,granite);
  const b=boundsOf(r);
  for(let i=0;i<29;i++){
   const x=b[0]+(b[2]-b[0])*hash(i,j*7),z=b[1]+(b[3]-b[1])*hash(i*4,j*7+9);
   if(!pointIn(x,z,r))continue;
   const xz=at([x,z]),h=.20+.39*hash(j+243,i),Y=y(...xz)+.143,t=hash(i,j+76)*Math.PI*2;
   const g=C([0x677151,0x727e59,0x535946,0x77728e,0x7f7d67][(i+j*2)%5]);
   for(const d of [0,1.68,3.79]){
    const cs=Math.cos(t+d),sn=Math.sin(t+d),w=.24+hash(i,j)*.23;
    trim.face([x-cs*w,Y,xz[1]-sn*w],[x+cs*w,Y,xz[1]+sn*w],[x+cs*.22,Y+h,xz[1]+sn*.22],[sn,.7,-cs],
     [[0,0],[1,0],[.54,1]],g);
   }
  }
 }
 // Flat limestone Plaza Circle and its curved perimeter, off the axis.
 const ring=(x,z,r,n=48)=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*Math.PI*2)*r,z+Math.sin(i/n*Math.PI*2)*r]);
 const inner=ring(-2.1,-155.7,10.34),outer=ring(-2.1,-155.7,13.13);
 terrace(outer,C(0xa8a394),.108);
 terrace(inner,C(0xc0b6a3),.141);
 for(let i=1;i<outer.length;i++){
  if(i>34&&i<40)continue;
  line(outer[i-1],outer[i],.47,.071,.29,edge);
 }
 // Granite-based double-sided benches with wood slats and narrow metal
 // end frames. No fixtures enter the expansive center or cross the apron.
 for(const [x,z,ang,l] of [
  [-28,-84,-1.15,6.2],[-24,-107,-.89,5.4],[10.4,-83,.48,5.22],[28.4,-95,1.02,5.0],[37.5,-112,1.54,4.72],
  [51.3,-129,-1.21,7.0],[63.0,-145,1.20,6.33],[-5.7,-143,-.22,5.1],[-12.7,-157,1.33,4.82],
  [10.6,-162,1.03,5.48],[40,-181,.29,6.5],[58,-189,.16,5.8],[86,-180,.16,7.0]
 ]){
  const v=Math.sin(ang),u=Math.cos(ang);
  box(x,z,.068,l,.372,.80,edge,ang);
  for(const d of [-.23,0,.23])box(x-v*d,z+u*d,.423,l+.084,.055,.194,wood.clone().multiplyScalar(.91+.15*hash(x*32,d)),ang);
  for(const k of [-.44,.44]){
   const px=x+u*k*l,pz=z+v*k*l;
   box(px,pz,.35,.058,.442,.85,steel,ang);
  }
  box(x+v*.26,z-u*.26,.59,l,.177,.14,wood,ang);
 }
 for(const [x,z,h] of [[-23,-80,5.83],[-31,-106,6.02],[-27,-128,5.9],[-10,-149,6.1],
  [16,-89,5.7],[38,-104,5.96],[47,-127,5.91],[61,-155,6.28],[76,-168,6.0],[104,-192,6.3]]){
  box(x,z,.031,.34,.33,.32,edge);
  box(x,z,.30,.058,h-.3,.058,steel);
  box(x+.23,z,h-.193,.51,.073,.16,C(0x53564e));
  box(x+.37,z,h-.198,.18,.043,.087,C(0xc0b685));
 }
 // Survey canopy already supplies most of the recent planting. A few
 // matching young canopy markers complete the documented bed shapes.
 for(const [i,[x,raw,h,r]] of [[-27,-86,7.1,2.8],[-29,-101,7.4,2.91],[-19,-98,6.7,2.66],
  [13,-85,7.1,3.1],[22,-92,7.5,3.12],[29,-102,6.8,2.69],[35,-99,7.2,2.89],
  [-24,-128,6.4,2.76],[-39,-126,6.5,2.68],[-11,-143,5.51,2.43],[1,-169,6.0,2.56],
  [49,-137,6.7,2.6],[56,-148,7.9,3.52],[68,-146,5.68,2.4],[83,-177,6.87,2.82],
  [98,-188,7.1,2.87],[108,-195,6.3,2.71],[16,-177,6.1,2.4],[30,-183,7.7,3.1]].entries()){
  const z=raw+dz;
  if(trees.some(row=>Math.hypot(row[0]-x,row[1]-z)<3.25))continue;
  trees.push([x,z,h,927541+i*709,y(x,z)+.14,r,true]);
 }
}

// The green steel approach outside the Lechmere south headhouse uses the
// MBTA route geometry. Its continuous overhead deck can span the hall,
// but the entire superstructure clears the upper access envelope and piers stay out.
export function lechmereOutlookSpans(layout,profile,option){
 if(profile.id!=='lech'||!option?.path?.points)return [];
 const {frame,area,core}=layout,spans=[];
 let chain=0;
 for(let i=1;i<option.path.points.length;i++){
  const [a,b]=[option.path.points[i-1],option.path.points[i]].map(([lon,lat])=>{
   const p=project(lon,lat);return frame.toLocal(p.x,p.z);
  });
  const path=insideSegment(a,b,area);if(!path)continue;
  const [u,v]=path,len=Math.hypot(v[0]-u[0],v[1]-u[1]);
  if(len<.12)continue;
  const slices=Math.ceil(len/8.2);
  for(let j=0;j<slices;j++){
   const q=[u[0]+(v[0]-u[0])*j/slices,u[1]+(v[1]-u[1])*j/slices],
    r=[u[0]+(v[0]-u[0])*(j+1)/slices,u[1]+(v[1]-u[1])*(j+1)/slices],p=midpoint(q,r);
   if(Math.hypot(p[0],p[1]+profile.gate)>104)continue;
   const hull=expanded(boundsOf([q,r]),6.38),overCore=boxHit(hull,core);
   let clearance=-Infinity;
   if(overCore){
    const lo=Math.max(-core[3],-hull[3]),hi=Math.min(-core[1],-hull[1]);
    const sample=s=>profile.floor(s)+4.62;
    clearance=Math.max(sample(lo),sample(hi),...(profile.pieces??[]).filter(p=>p.s1>=lo&&p.s1<=hi).map(p=>sample(p.s1)));
   }
   const pier=(chain++%3)===1&&!boxHit([p[0]-5.15,p[1]-5.15,p[0]+5.15,p[1]+5.15],core);
   spans.push({a:q,b:r,pier,overCore,clearance});
  }
 }
 return spans.slice(0,32);
}
function approachSteel(batch,layout,profile,option,grade){
 const spans=lechmereOutlookSpans(layout,profile,option);
 const pale=C(0x9e9b82),dark=C(0x4a6357),steel=C(0x617968),web=C(0x536d60);
 const soffit=Math.max(profile.top+8.38-.049,...spans.map(s=>s.clearance-.049));
 for(const {a,b,pier} of spans){
  const [x,z]=midpoint(a,b),dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),yaw=Math.atan2(dz,dx);
  const nx=-dz/length,nz=dx/length;
  addBox(batch,x,soffit+.72,z,length+.044,.31,10.30,pale,yaw);
  for(const off of [-4.49,-2.75,-.93,.93,2.75,4.49]){
   const u=x+nx*off,v=z+nz*off;
   addBox(batch,u,soffit+.082,v,length+.044,.655,.165,web,yaw);
   addBox(batch,u,soffit+.049,v,length+.041,.116,.392,steel,yaw);
   if(layout.level>0)addBox(batch,u,soffit+.645,v,length+.043,.09,.355,dark,yaw);
  }
  if(!pier||layout.roads.some(o=>roadDist2(x,z,o.a,o.b)<(o.width*.53+1.8)**2))continue;
  if(layout.houses.some(o=>pointIn(x,z,o.ring)))continue;
  const bottom=grade(x,z),height=soffit-bottom;
  if(height<3.6)continue;
  addBox(batch,x,bottom-.03,z,2.12,height-.48,1.88,pale,yaw);
  addBox(batch,x,soffit-.64,z,2.24,.78,9.2,pale,yaw);
  addBox(batch,x,bottom-.04,z,2.48,.39,2.24,C(0x827c65),yaw);
 }
 return {count:spans.length,bottom:spans.length?soffit+.049:null};
}

/** Original backdrop materials, model and tree resources are visit-owned.
 * No city meshes, textures or lights are borrowed from the running ride.
 */
export function createFareOutlook({scene,profile,option,data,quality='medium',kit=null}={}){
 if(!scene?.add)return null;
 const layout=fareOutlookLayout({profile,option,data,quality});
 if(!layout)return null;
 const group=new T.Group();group.name='MassGIS neighborhood outside station threshold';
 const facade=new MeshBatch(),roofs=new MeshBatch(),terrain=new MeshBatch(),gov=option.entrance.id===GOV_SITE,paving=gov?new MeshBatch():null;
 const skin=[0xbb937c,0xad7d63,0xbcb29d,0x64818b,0xb0aea1,0x9b8b7f,0x8e7f6f,0x728482,
  0x839591,0x76868f,0x687888,0x9a9c98,0x9d9a95,0xa79b86,0xb4937f,0xa79b86,0x9a8278,0xb1afa6];
 const batches=new Proxy({trim:roofs,roof:roofs,towerlight:roofs,retail:roofs},{
  get:(o,k)=>{
   if(typeof k!=='string'||!/^f\d+$/.test(k))return o[k]??roofs;
   const tint=C(skin[Number(k.slice(1))]??skin[5]);
   return o[k]??={quad(a,b,c,d,n,uv,color){facade.quad(a,b,c,d,n,uv,color.clone().multiply(tint))}};
  }
 });
 const stats={polygons:layout.houses.length,trees:layout.trees.length,surveyTrees:layout.trees.filter(row=>!row[6]).length,
  roads:layout.roads.length,heading:layout.frame.method,drawBatches:0,orthoTiles:0};
 const ortho=terrainColors(data,layout,stats);
 const ground=fillGround(terrain,layout,profile,ortho);
 const orthoVertexCount=terrain.p.length/3;
 const hallRoof=gov?[31551,31552].map(id=>layout.houses.find(h=>h.id===id)).filter(Boolean):[];
 for(const h of layout.houses){
  if(gov&&h.id===GOV_JFK)jfkBuilding(roofs,profile,h);
  else if(gov&&h.id===GOV_HALL)hallBuilding(roofs,h,hallRoof);
  else if(gov&&GOV_HALL_PARTS.has(h.id))continue;
  else if(h.id===91005859&&option.entrance.id==='door-lech-obrien')lechmereBlock(roofs,h);
  else building(batches,h.rings,h.height,h.style,h.id,
   h.score<73&&layout.level?'near':h.score>175?'far':'mid',h.base,h.rise,false,false);
 }
 const lechmere=option.entrance.id==='door-lech-obrien';
 for(const road of layout.roads)drawRoad(terrain,road,ground,layout.level,lechmere);
 if(lechmere)roadsidePolish(roofs,ground,profile,option);
 if(gov)cityHallPlaza(paving,roofs,ground,profile,layout.trees);
 const bridge=approachSteel(roofs,layout,profile,option,ground);
 stats.viaductSpans=bridge.count;stats.viaductBottom=bridge.bottom;
 const curb=kit&&['welln','river'].includes(profile.id)?curbParking(layout,profile,option,ground):null;
 if(curb){
  curbDetails(kit,roofs,profile,curb,ground);
  layout.trees.push(...curb.trees);
  stats.parked=curb.cars.length;stats.layover=curb.buses.length;
 }
 const clock={value:0},sharedMats=[],geos=[],instanced=[];
 const solid=(b,material)=>{
  if(!b.size){material.dispose();return}
  const g=b.geometry();
  if(b===terrain&&ortho){
   const mask=new Float32Array(terrain.p.length/3);
   mask.fill(1,0,orthoVertexCount);
   g.setAttribute('fareOrthoMask',new T.BufferAttribute(mask,1));
  }
  const mesh=new T.Mesh(g,material);
  mesh.userData.noCollision=true;
  group.add(mesh);geos.push(g);sharedMats.push(material);
 };
 const roofMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
 const groundMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
 ortho?.material(groundMat);
 const facadeMat=steelFacade(clock);
 if(gov||curb){
  plazaFog(facadeMat);plazaFog(roofMat);plazaFog(groundMat);
  if(gov)solid(paving,plazaFog(plazaClayMaterial()));
 }
 solid(facade,facadeMat);solid(roofs,roofMat);solid(terrain,groundMat);
 let forest=null,ended=false;
 if(layout.trees.length&&typeof document!=='undefined'){
  forest=createTrees();
  forest.add(group,layout.trees.map(([x,z,h,s,y,r])=>[x,z,h,s,Math.min(y,ground(x,z)+.037),r]),'mid');
  for(const m of group.children)if(m.isInstancedMesh)instanced.push(m);
 }
 const neighborhood=createWoodlands(),plots=portalWoodlands(layout,option,profile,ground);
 const horizonTrees=neighborhood.add(group,plots);
 if(horizonTrees){
  geos.push(horizonTrees.geometry);
  plazaFog(horizonTrees.material);
 }
 stats.canopyCells=plots.length;
 const parked=curb&&parkedBatch(group,curb,quality);
 scene.add(group);
 stats.drawBatches=group.children.length;stats.trees=layout.trees.length;
 return {group,stats,
  update({night=0,wet=0,ordinal}={}){
   if(ended)return;
   clock.value=clamp(night,0,1);
   if(geos.length)groundMat.roughness=.92-.37*clamp(wet,0,1);
   forest?.update(ordinal);neighborhood.update(ordinal,night,wet);ortho?.update(ordinal,wet);parked?.update(night,wet);
  },
  dispose(){
   if(ended)return;
   ended=true;
   parked?.dispose();group.removeFromParent();group.clear();
   for(const m of instanced)m.dispose();
   for(const g of geos)g.dispose();
   for(const m of sharedMats)m.dispose();
   forest?.dispose();neighborhood.dispose();ortho?.dispose();
  }
 };
}
