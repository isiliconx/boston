import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {mapped,stateNoise} from './landmark-state-materials.js';
import {southMapToFlight} from './south-terminal-motion.js';
import {southNode} from './south-pathways.js';
import {SOUTH_DEWEY_CROSSING_LAYOUT as D} from './south-dewey-crossing-layout.js';

// Local metre registration: normalized patch matching of the two MassGIS
// aerial mosaics scored .98–.99. The lawn-mosaic origin is −1 px east and
// −769 px south relative to the crossing controls. This is not a survey.
const main=southNode('door-sstat-main').geo,M=2**28;
function ortho(x,y){
 const lon=360*(317322*256+x-1)/M-180,lat=Math.atan(Math.sinh(Math.PI*(1-2*(387861*256+y-769)/M)))*180/Math.PI;
 return southMapToFlight((lon-main[0])*82200,(main[1]-lat)*111100);
}
const freeze=Object.freeze,conv=rows=>freeze(rows.map(([x,z])=>{const q=ortho(x,z);return freeze([q.x,q.z]);}));
const lawn=conv([[784,835],[829,850],[875,823],[992,741],[1104,666],[1207,603],[1237,573],[1217,548],[1173,515],[1126,491],[1089,494],
 [1046,509],[987,550],[928,601],[864,647],[825,693],[807,756]]);
const path=conv([[530,760],[625,717],[739,646],[829,580],[920,519],[1027,438],[1137,366],[1250,524],
 [1212,574],[1095,491],[964,564],[858,649],[793,739],[758,843],[638,813],[540,782]]);
const entrance=D.sidewalks.greenway.map(p=>[p.x,p.z]);
const approach=D.park.approachPavers.map(p=>[p.x,p.z]);
const pits=conv([[509,815],[553,815],[592,842],[592,806],[641,831],[648,789],[688,815],[705,765],[744,793],
 [874,812],[943,755],[992,717],[1053,675],[1094,638]]);
const backBed=conv([[615,719],[737,640],[850,563],[981,475],[1081,397],[1109,418],[990,512],[864,590],[744,672],[620,751]]);
const facade=conv([[1130,349],[1268,511]]);
const range=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const lerp=(a,b,t)=>a+(b-a)*t;
const avg=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
const benchPoints=conv([[615,782],[680,745],[731,721]]);
const groveLook=conv([[551,844]])[0];
const fixtures=freeze({wall:facade,youngTrees:pits,publicBenches:benchPoints});
export const SOUTH_DEWEY_PARK_ART=freeze({fixtures,groveLook,source:D.attribution.park,wallSource:D.attribution.wall,
 treeSource:'https://www.rosekennedygreenway.org/dewey-square-tree-canopy-improvements',muralReproduced:false,treeSizesSurveyed:false});

function mark(shape,X,Y){
 let inPoly=false;
 for(let i=0,j=shape.length-1;i<shape.length;j=i++){
  const a=shape[i],b=shape[j];
  if((a[1]>Y)!==(b[1]>Y)&&X<((b[0]-a[0])*(Y-a[1]))/(b[1]-a[1])+a[0])inPoly=!inPoly;
 }return inPoly;
}
function material(tone,kind){
 const n=768,c=document.createElement('canvas'),b=document.createElement('canvas');c.width=c.height=b.width=b.height=n;
 const g=c.getContext('2d'),h=b.getContext('2d'),r=stateNoise(tone[0]+kind*1788);
 const data=g.createImageData(n,n),bump=h.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+y*n)*4,w=3*Math.sin(x*.099+y*.061)+2*Math.sin(x*.037-y*.091);
  const a=(r()-.5)*(kind===2?49:20)+w;
  for(let k=0;k<3;k++){data.data[i+k]=tone[k]+a;bump.data[i+k]=121+a*.85;}
  data.data[i+3]=bump.data[i+3]=255;
 }
 g.putImageData(data,0,0);h.putImageData(bump,0,0);
 if(kind===1){
  const size=n/12;
  for(let j=0;j<12;j++){
   const y=j*size,fx=(j%2)*size*.5;
   g.fillStyle='rgba(53,48,39,.35)';g.fillRect(0,y,n,1.6);
   h.fillStyle='#707070';h.fillRect(0,y,n,1.6);
   for(let i=-1;i<12;i++){
    const x=i*size+fx;
    g.fillStyle='rgba(51,48,43,.35)';g.fillRect(x,y,1.2,size);
    h.fillStyle='#777';h.fillRect(x,y,1.3,size);
    g.fillStyle=r()>.5?'rgba(236,221,196,.038)':'rgba(54,45,40,.044)';g.fillRect(x+2,y+2,size-3,size-3);
   }
  }
 }else if(kind===2){
  for(let i=0;i<27500;i++){
   g.fillStyle=i%3?'rgba(32,64,24,.19)':'rgba(150,167,76,.26)';
   g.fillRect(r()*n,r()*n,1+r()*1.6,1+r()*4);
  }
 }
 const map=mapped(T,c),bumpMap=mapped(T,b,{color:false});
 return new T.MeshStandardMaterial({map,bumpMap,color:0xffffff,bumpScale:kind===2?.023:.012,roughness:kind===2?.96:.77});
}
function groundMesh(root,poly,y,m,tile,optionalRibs=0){
 const points=poly.map(q=>new T.Vector2(...q)),idx=T.ShapeUtils.triangulateShape(points,[]),positions=[],uv=[];
 const into=([x,z])=>{positions.push(x,y(x,z),z);uv.push(x/tile,z/tile);};
 function tri(a,b,c,d=0){
  if(d<6&&Math.max(range(a,b),range(b,c),range(c,a))>5.4){
   const s=avg(a,b),t=avg(b,c),u=avg(c,a);
   tri(a,s,u,d+1);tri(s,b,t,d+1);tri(u,t,c,d+1);tri(s,t,u,d+1);return;
  }
  const n=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  if(n>0){into(a);into(c);into(b);}else{into(a);into(b);into(c);}
 }
 for(const [a,b,c] of idx)tri(poly[a],poly[b],poly[c]);
 const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(positions,3));q.setAttribute('uv',new T.Float32BufferAttribute(uv,2));q.computeVertexNormals();
 const o=new T.Mesh(q,m);o.receiveShadow=true;root.add(o);return o;
}
const fSafe=(x,z)=>.26+.00375*Math.max(0,Math.min(92,z-86))+.0017*Math.max(0,Math.min(60,x+3));

export function makeSouthDeweyParkArt({quality='medium',ground=fSafe}={}){
 const kit=landmarkKit('Dewey Greenway · plaza, trees and northern wall',quality);
 const {group:root,box,rod,cyl,tree,mat,finish}=kit,low=quality==='low',r=stateNoise(26721);
 const G=(x,z)=>{const v=ground(x,z);return Number.isFinite(v)?v:fSafe(x,z);};
 const earth=(x,z)=>Math.max(G(x,z),.01);
 const warmPave=material([141,135,122],1),tile=material([151,148,138],1),wideBand=material([174,169,154],0),turf=material([83,112,52],2),
  soil=material([84,74,51],2),wallM=material([165,156,145],0),wallL=material([158,162,159],0);
 const dark=mat(0x675f54,.87),stone=mat(0xa69d8b,.86),trim=mat(0x94938c,.64,.18),grating=mat(0x383a34,.72,.21),
  brown=mat(0x625442,.88),wood=mat(0x855f40,.81,.09),seat=mat(0x60666a,.78,.16),green=mat(0x505b39,.91),
  leaf=mat(0x657044,.87),reddish=mat(0x706f3d,.87),bright=mat(0x72764a,.92);
 groundMesh(root,entrance,(x,z)=>G(x,z)+.018,warmPave,2.40);
 groundMesh(root,approach,(x,z)=>earth(x,z)+.023,tile,2.52);
 groundMesh(root,path,(x,z)=>earth(x,z)+.026,tile,2.52);
 groundMesh(root,backBed,(x,z)=>earth(x,z)+.048,soil,3.7);
 groundMesh(root,lawn,(x,z)=>earth(x,z)+.073,turf,4.6);
 // Pale joints fan across the paved southern corner, determined from
 // actual aerial seams. Clip every seam to the public footprint.
 const batchBand=(a,b,w,m)=>{
  const d=range(a,b),vx=(b[0]-a[0])/d,vz=(b[1]-a[1])/d;
  let active=null,prev=null;
  for(let s=0;s<=d+.035;s+=.255){
   const q=[a[0]+vx*Math.min(s,d),a[1]+vz*Math.min(s,d)],inside=mark(entrance,...q);
   if(inside&&active===null)active=q;
   if(active&&(!inside||s+.255>d+.035)){
    if(range(active,prev??q)>.23){
     const v=prev??q,y=[vz*w*.5,-vx*w*.5];
     groundMesh(root,[[active[0]-y[0],active[1]-y[1]],[active[0]+y[0],active[1]+y[1]],[v[0]+y[0],v[1]+y[1]],[v[0]-y[0],v[1]-y[1]]],(x,z)=>G(x,z)+.025,m,4.5);
    }active=inside?q:null;
   }prev=q;
  }
 };
 for(const pair of [[[86,281],[363,41]],[[154,307],[426,64]],[[222,337],[491,88]],[[292,368],[544,118]],[[357,393],[589,140]],[[419,412],[615,174]]]){
  const q=pair.map(([x,z])=>ortho(x+1,z+769)).map(o=>[o.x,o.z]);
  batchBand(...q,.34,wideBand);
 }
 // Small replacement trees on square permeable pits. Keep the side
 // path open; the lawn centre never becomes a wall of foliage.
 for(const [i,[x,z]] of pits.entries()){
  const y=earth(x,z)+.045;
  box(x,y-.018,z,1.025,.052,1.06,stone);
  box(x,y+.024,z,.895,.034,.924,brown);
  tree(x,y+.024,z,3.32+r()*.98,161+i*19);
  if(!low){
   for(let k=0;k<2;k++){
    const px=x+(k?1:-1)*.355;rod([px,y,z-.10],[px,y+1.12,z-.10],.018,brown,7);
   }
   rod([x-.35,y+.848,z-.10],[x+.35,y+.848,z-.10],.013,grating,7);
  }
 }
 const shrubs=[green,leaf,reddish,bright];
 const minX=Math.min(...backBed.map(p=>p[0])),maxX=Math.max(...backBed.map(p=>p[0])),minZ=Math.min(...backBed.map(p=>p[1])),maxZ=Math.max(...backBed.map(p=>p[1]));
 for(let i=0;i<(low?560:1600);i++){
  const x=lerp(minX,maxX,r()),z=lerp(minZ,maxZ,r());
  if(!mark(backBed,x,z))continue;
  const h=.08+r()*.29,ra=.07+r()*.14;
  cyl(x,earth(x,z)+h*.5+.059,z,ra*.51,ra,h,shrubs[i%shrubs.length],5);
 }
 // Low fixed seating in the scheme's seating band. No temporary
 // festival props or branded installation are present.
 for(const [x,z] of benchPoints)kit.bench(x,earth(x,z)+.031,z,.75);
 for(const [x,z] of conv([[491,875],[562,911],[735,859],[1018,754]])){
  const y=earth(x,z)+.031;
  box(x,y,z,.45,.031,.44,trim);
  for(let i=-2;i<=2;i++)box(x+i*.071,y+.017,z,.019,.009,.378,grating);
 }
 // Original, unpainted geometry of the landmark utility wall: modest
 // pink-grey stone panel widths, both square wings, and a separate
 // pale metallic curved crown. Official RFQ p.10 provides dimensions;
 // no mural image, lettering or commissioned artwork is synthesized.
 const A=facade[1],B=facade[0],vx=(B[0]-A[0])/range(A,B),vz=(B[1]-A[1])/range(A,B),
  nx=vz,nz=-vx,yg=earth(A[0],A[1]),ww=D.park.wallMetrics.width,angle=Math.atan2(-vz,vx);
 const basis=(u,h,t=0)=>[A[0]+vx*u+nx*t,yg+h,A[1]+vz*u+nz*t];
 const wallFace=(u,h,t,w,x,d,m)=>box(...basis(u,h,t),w,x,d,m,angle);
 const hm=D.park.wallMetrics,wingA=ww-hm.rightWidth,wingB=hm.rightWidth;
 wallFace(wingA*.5,hm.leftStoneHeight*.5,0,wingA,hm.leftStoneHeight,.38,wallM);
 wallFace(wingA+wingB*.5,hm.rightStoneHeight*.5,0,wingB,hm.rightStoneHeight,.38,wallM);
 const cover=9.2,rad=hm.crownRadius,cx=.63+rad,hub=hm.maxHeight-rad;
 const steps=46,span=52;
 for(let j=0;j<steps;j++){
  const x0=cx-rad+j*(2*rad/steps),x1=x0+2*rad/steps,u=(x0+x1)*.5,
   roof=hub+Math.sqrt(Math.max(0,rad*rad-(u-cx)**2)),start=u>cover?3.55:hm.leftStoneHeight;
  if(roof<=start)continue;
  wallFace(u,(start+roof)*.5,-.116,x1-x0+.015,roof-start,.43,wallL);
  if(j%5===0)wallFace(u,(start+roof)*.5,-.354,.014,roof-start,.016,trim);
 }
 for(let k=0;k<span;k++){
  const y=3.64+k*.374;
  if(y>hm.maxHeight-.07)break;
  const w2=y<hub?rad:Math.sqrt(Math.max(0,rad*rad-(y-hub)**2));
  const a=Math.max(y<hm.leftStoneHeight?cover:0,cx-w2+.019),b=cx+w2-.019;
  if(a<b)wallFace((a+b)*.5,y,-.341,b-a,.014,.012,trim);
 }
 for(const [x0,w,h] of [[0,wingA,hm.leftStoneHeight],[wingA,wingB,hm.rightStoneHeight]]){
  for(let x=x0+.95;x<x0+w-.12;x+=1.36)wallFace(x,h*.5,-.199,.016,h,.017,dark);
  for(let y=1.1;y<h-.14;y+=1.20)wallFace(x0+w*.5,y,-.200,w-.018,.012,.013,dark);
 }
 for(const u of [1.87,ww-2.31]){
  wallFace(u,1.11,-.23,1.32,2.20,.13,wallL);
  wallFace(u+.43,1.06,-.318,.063,.109,.019,grating);
 }
 const rect=[basis(0,0,-.16),basis(ww,0,-.16),basis(ww,0,4.84),basis(0,0,4.84)].map(p=>[p[0],p[2]]);
 kit.slab(rect,yg+13.01,.217,wallL);
 finish();
 function update({night=0,rain=0,ordinal=211,time=0}={}){kit.update({night,rain,ordinal,time});warmPave.roughness=.80-rain*.24;tile.roughness=.76-rain*.24;}
 update();
 return {root,update};
}
