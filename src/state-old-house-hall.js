import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {OLD_HOUSE_GATES,OLD_HOUSE_PORTALS,STATE_OLD_HOUSE_CELLS,STATE_OLD_HOUSE_LEVEL} from './state-old-house-plan.js';

// Color and age only. Meshes and face patterns are reconstructed; the
// reference photograph is never an application asset.
function floorTile(tone,{sizeX=.24,sizeZ=.133,stone=false}={}){
 const m=new T.MeshStandardMaterial({color:tone,roughness:stone?.83:.89});
 m.customProgramCacheKey=()=> 'State terracotta '+sizeX+'/'+sizeZ;
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 stPoint;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   vec4 XState=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    XState=instanceMatrix*XState;
   #endif
   stPoint=(modelMatrix*XState).xyz;
  `);
  s.fragmentShader='varying vec3 stPoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 v=normalize(cross(dFdx(stPoint),dFdy(stPoint)));
   vec2 P=vec2(abs(v.z)>.75?stPoint.x:stPoint.z,stPoint.y);
   if(abs(v.y)>.75)P=stPoint.xz;
   P.y/=${sizeZ.toFixed(5)};
   float row=floor(P.y); P.x/=${sizeX.toFixed(5)};
   P.x+=mod(row,2.)*.5;
   vec2 j=fract(P),fw=max(fwidth(P),vec2(.005));
   float edge=min(smoothstep(.025-fw.x,.055+fw.x,min(j.x,1.-j.x)),smoothstep(.025-fw.y,.068+fw.y,min(j.y,1.-j.y)));
   float d=fract(sin(dot(floor(P),vec2(11.274,43.107)))*41742.32),b=sin(stPoint.x*4.87)*cos(stPoint.z*5.7);
   vec3 raw=mix(vec3(.53,.59,.64),vec3(1.4,1.16,.83),d*.75+.12);
   diffuseColor.rgb*=mix(vec3(.73,.77,.77),raw*(.95+.058*b),edge);
  `);
 };
 return m;
}

export function makeOldStateHouseHall({quality='medium',origin=null,lights=true}={}){
 const k=landmarkKit('Old State House fare room · independent physical fixture',quality),{group,box,mat,slab,rod,cyl}=k;
 if(origin)group.position.set(origin.x,origin.y??0,origin.z);
 const tile=floorTile(0x9c8a75),brick=floorTile(0x634d3d,{sizeX:.191,sizeZ:.059}),asphalt=floorTile(0x666862,{sizeX:.271,sizeZ:.149,stone:true});
 const ceiling=mat(0x868881,.93),soot=mat(0x585750,.95),gray=mat(0x9f9e88,.82),dark=mat(0x384040,.62);
 const roughMetal=mat(0x9ca6a4,.38,.43),brightMetal=mat(0xb7bcb9,.34,.54),trim=mat(0x383430,.63,.19);
 const doorGlass=new T.MeshPhysicalMaterial({color:0x8c9e90,metalness:.15,roughness:.18,opacity:.32,transparent:true,depthWrite:false});
 const bright=new T.MeshStandardMaterial({color:0xdadfd3,emissive:0xe2f2de,emissiveIntensity:2.82,roughness:.36});
 const green=new T.MeshStandardMaterial({color:0x91b780,emissive:0x66c95f,emissiveIntensity:1.11});
 const orange=mat(0x93583b,.84),blue=mat(0x2f4b78,.63),signWhite=mat(0xc7ccbf,.67);

 const seen=new Set(),eps=.017;
 const xf=(c,u,d=0)=>[c.a[0]+c.u*u-c.v*d,c.a[1]+c.v*u+c.u*d];
 const dims=c=>({...c,u:(c.b[0]-c.a[0])/Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1]),v:(c.b[1]-c.a[1])/Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1]),L:Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1])});
 function walk(c0){
  const c=dims(c0),angle=-Math.atan2(c.v,c.u);
  const B=(u,y,d,w,h,dep,m)=>{const a=xf(c,u,d);box(a[0],y,a[1],w,h,dep,m,angle)};
  const sideJunction=c.id==='unpaid-concourse'||c.id==='paid-hub'||c.id==='oak-branch'||c.id==='wonderland-branch';
  const roofY=Math.max(c.y0,c.y1)+2.48;
  let minSide=.08,maxSide=c.L-.06;
  if(c.door){minSide=c.L-.605;maxSide=c.L-.128;}
  if(sideJunction){minSide=.42;maxSide=c.L-.49;}
  if(c.id==='paid-hub'){minSide=.47;maxSide=Math.min(c.L-.74,1.50);}
  if(c.stairs){
   const u=c.L/c.stairs,r=(c.y1-c.y0)/c.stairs;
   for(let i=0;i<c.stairs;i++){
    const y=c.y0+(i+1)*r;
    B((i+.50)*u,y-.09,0,u+.001,.179,c.width,tile);
    B((i+.92)*u,y+.005,0,.036,.014,c.width-.05,roughMetal);
    for(let j=0;j<3;j++)B((i+.8+.04*j)*u,y+.012,0,.005,.006,c.width-.091,soot);
   }
   for(const side of [-1,1]){
    const d=side*(c.width*.5-.085),a=xf(c,.051,d),b=xf(c,c.L-.02,d);
    rod([a[0],c.y0+.913,a[1]],[b[0],c.y1+.913,b[1]],.024,brightMetal,8);
    for(let i=.28;i<c.L;i+=1.04){
     const a=xf(c,i,d),y=c.y0+(c.y1-c.y0)*i/c.L;
     rod([a[0],y+.34,a[1]],[a[0],y+.889,a[1]],.018,roughMetal,6);
    }
   }
  }else if(!c.door&&c.id!=='unpaid-concourse'){
   B(c.L*.5,c.y0-.057+(sideJunction?-.003:0),0,c.L+.052,.112,c.width+eps,tile);
  }
  B(c.L*.5,roofY+.19,0,c.L+.112,.30,c.width+.11,ceiling);
  for(const side of [-1,1]){
   // Keep the shared fare hall open across both doors. Its main brick
   // partitions are built separately rather than overlapping at junctions.
   if(sideJunction||!c.door&&c.id.includes('to-'))continue;
   const d=side*(c.width*.5+.104);
   if(c.stairs){
    for(let i=0;i<6;i++){
     const u=(i+.5)*c.L/6,y=c.y0+(c.y1-c.y0)*(i/6),h=roofY-y;
     B(u,y+h/2-.04,d,c.L/6+.01,h+.12,.204,brick);
    }
   }else if(maxSide>minSide){
    B((maxSide+minSide)*.5,c.y0+1.229,d,maxSide-minSide,2.54,.214,brick);
    B((maxSide+minSide)*.5,c.y0+.16,d-side*.044,maxSide-minSide,.247,.035,soot);
   }
  }
  if(c.door){
   const d=c.width*.5;
   for(const side of [-1,1])B(c.L-.093,c.y0+1.17,side*d,.173,2.39,.107,trim);
   B(c.L-.092,c.y0+2.362,0,.162,.20,c.width+.091,trim);
   B(c.L-.13,c.y0+.011,0,.173,.021,c.width-.028,roughMetal);
   if(c.door==='north'){
    const e=d-.106;
    B(c.L-.56,c.y0+1.18,e,.84,2.28,.076,dark);
    B(c.L-.62,c.y0+.148,e-.062,.72,.219,.049,orange);
    B(c.L-.53,c.y0+1.349,e-.055,.274,1.08,.011,doorGlass);
   }
  }
  for(let u=.62;u<c.L-.37;u+=2.54){
   const h=c.stairs?Math.min(roofY-.261,c.y0+(c.y1-c.y0)*u/c.L+2.18):roofY-.151;
   B(u,h,0,1.56,.052,.162,bright);
   B(u,h+.057,0,1.645,.093,.23,trim);
   if(lights&&((c.id==='north-entry'&&u>.61&&u<3)||c.id==='unpaid-concourse'||c.id==='paid-hub')&&!seen.has(c.id)){
    seen.add(c.id);
    const p=xf(c,u,0),l=new T.PointLight(0xf3faea,12.1,4.50,1.78);
    l.position.set(p[0],h-.092,p[1]);group.add(l);
   }
  }
 }
 for(const c of STATE_OLD_HOUSE_CELLS)walk(c);
 const room=[[-3.68,1.02],[-.83,.62],[-.77,0],[.77,0],[.91,.65],[1.68,1.22],[2.13,6.19],[2.49,10.33],[2.39,10.999],
  [-.245,10.999],[-.42,10.36],[-.89,8.27],[-2.57,7.41],[-3.7,6.60]];
 slab(room,-.005,.13,tile);
 // The gallery is open off both exterior cuts; the exact gate rotation
 // and its line of sight are still provisional until floor registration.
 for(const [i,a] of room.entries()){
  const b=room[(i+1)%room.length],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
  if(i===2||i===9||i===14)continue;
  box((a[0]+b[0])*.5,1.234,(a[1]+b[1])*.5,d+.088,2.478,.24,brick,-Math.atan2(dz,dx));
 }
 box(-.15,2.503,2.26,3.69,.19,3.22,ceiling);
 box(.49,2.543,7.53,3.68,.22,5.86,ceiling);
 box(-3.79,1.21,1.69,.24,2.44,1.69,brick);
 box(-3.78,1.21,6.13,.24,2.44,1.39,brick);
 box(-7.71,1.271,4.49,.20,2.50,1.24,soot);

 // Full-height zinc ceiling boxes, utility ducts and older painted brick.
 box(-1.45,2.475,4.24,4.32,.19,3.14,ceiling);
 box(-1.50,2.307,3.89,4.33,.21,.232,gray);
 box(-1.61,2.376,4.799,4.58,.14,.27,soot);
 box(-.49,2.36,3.67,.289,.14,5.83,gray);
 for(const v of [-.42,-.54,-.72]){
  rod([-3.62,2.221,4.8+v],[.35,2.221,4.8+v],.030,roughMetal,8);
  for(const x of [-3.2,-2.46,-1.71,-.93,-.16])box(x,2.327,4.8+v,.060,.218,.089,roughMetal);
 }
 for(const x of [-2.31,-.53]){
  cyl(x,1.215,4.82,.047,.049,2.42,roughMetal,10);
  cyl(x,.082,4.82,.072,.095,.165,soot,10);
 }
 // Reference-shaped gate hardware; the path graph does not give its survey line.
 // The first bay angles toward the north opening as seen in the photograph.
 const gX=OLD_HOUSE_GATES.x,gZ=OLD_HOUSE_GATES.centerZ;
 const goal=OLD_HOUSE_GATES.width;
 function button(a,y,z,col){cyl(a,y,z,.043,.043,.014,col,14);}
 for(const [j,z] of [gZ-goal*.5,gZ-.46,gZ+.44,gZ+goal*.5].entries()){
  box(gX,.472,z,1.069,.909,.231,roughMetal);
  box(gX-.38,.951,z,.24,.14,.241,brightMetal);
  box(gX+.359,.945,z,.35,.113,.244,brightMetal);
  box(gX+.401,.772,z,.060,.202,.102,dark);
  box(gX-.406,.772,z,.060,.202,.100,dark);
  box(gX+.439,.987,z,.251,.069,.206,dark);
  button(gX+.449,1.027,z,green);button(gX-.401,1.018,z,green);
  box(gX+.438,1.124,z,.061,.176,.188,blue);
  for(let i=0;i<3;i++)box(gX+.402,1.074+i*.036,z,.016,.012,.143-i*.021,signWhite);
  if(j<3)box(gX-.107,.638,z+.268,.058,.516,.323,doorGlass);
 }
 for(const side of [-1,1]){
  box(gX,.704,gZ+side*1.80,.098,1.31,.776,doorGlass);
  for(const z of [1.45,2.13])cyl(gX,.698,gZ+z*side,.046,.048,1.384,roughMetal,8);
 }
 for(const c of Object.values(OLD_HOUSE_PORTALS)){
  const [x,z]=c.position,side=c===OLD_HOUSE_PORTALS.north?-1:1;
  slab([[x-c.width*.55,z],[x+c.width*.55,z],[x+c.width*.64,z+side*1.52],[x-c.width*.54,z+side*1.52]],STATE_OLD_HOUSE_LEVEL.street-.004,.12,asphalt);
 }
 k.finish();
 return {root:group,indoors:lights,update(e){k.update(e)},dispose(){
  disposeDistrict(group);
 }};
}
