import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';

// Kenmore east/south local metres. Curb trace reads the 2025 MassGIS ortho;
// street walls follow the cropped city-world MassGIS footprint records.
export const KENMORE_BEACON_STREET=Object.freeze({
 curb:[[-60.2,-22.9],[-39.13,-29.60],[-27.12,-32.58],[-17.75,-35.55],[-8.0,-38.07],[-3.75,-39.51],[1.54,-41.72],[8.27,-43.92],[14.2,-46.1],[23.6,-49.8],[31.6,-53.0],[37.6,-55.3]],
 line:[[-66.5,-23.9],[-39.3,-33.3],[-28.9,-37.1],[-19.3,-40.5],[-9.9,-43.9],[10.9,-51.5],[17.3,-59.7],[25.9,-62.9],[34.1,-65.9]],
 publishedIds:[7820,7821,7822,7823,7824,7825,7833],
 artOnly:true
});
const hash=(x,y)=>{const a=Math.sin(x*117.31+y*73.193)*23072.226;return a-Math.floor(a)};
const lerp=(a,b,t)=>a+(b-a)*t;
const at=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
function shade(mat,key,fragment){
 mat.customProgramCacheKey=()=>key;
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 finishBeacon;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  vec4 pBeacon=vec4(transformed,1.);
  #ifdef USE_INSTANCING
   pBeacon=instanceMatrix*pBeacon;
  #endif
  finishBeacon=(modelMatrix*pBeacon).xyz;`);
  s.fragmentShader='varying vec3 finishBeacon;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  vec3 p=finishBeacon;
  float l=p.x*.94-p.z*.34;
  ${fragment}`);
 };
 return mat;
}
/** Art only; station owns slab opening, physical entrance, walkable bounds and curb collisions. */
export function makeKenmoreBeaconStreet({quality='medium',grade=.81,drawCurb=false}={}){
 const k=landmarkKit('Kenmore Beacon Street · modern infill and historic streetwall',quality);
 const {group,box,slab,rod,cyl,lamp,tree,mat}=k;
 const stone=shade(mat(0xb2a793,.84,0),'Beacon stone wash',`
 float q=.5+.5*sin(l*8.12+sin(p.y*1.7))*sin(p.y*3.41+l*.28);
 float drips=pow(max(.0,sin(l*1.88+sin(l*.71))),5.)*(.5+.45*cos(p.y*.7));
 float speck=sin(l*90.75+sin(p.y*47.8))*sin(p.y*87.1+l*4.7);
 diffuseColor.rgb*=(.88+.19*q+.017*speck)*(1.-drips*.145);
 `);
 const pale=shade(mat(0xc2bfb1,.71,.08),'Beacon precast panel',`
 float panelJoint=abs(fract(l*1.17+.24)-.5);
 float trace=pow(max(0.,sin(l*3.37)),4.)*(.5+.5*sin(p.y*.72));
 diffuseColor.rgb*=mix(.87,1.03,(1.-smoothstep(.453,.496,panelJoint)))*(1.-trace*.083);
 `);
 const brick=shade(mat(0x875245,.89,0),'Beacon bonded brick',`
 float row=floor(p.y/.070);
 float u=fract(l/.217+mod(row,2.)*.5),v=fract(p.y/.070);
 float mortar=min(smoothstep(.02,.052,min(u,1.-u)),smoothstep(.020,.069,min(v,1.-v)));
 float grain=fract(sin(dot(vec2(floor(l/.217+mod(row,2.)*.5),row),vec2(23.17,6.742)))*4358.54);
 diffuseColor.rgb*=mix(vec3(1.49,1.52,1.42),vec3(.72+grain*.52,.77+grain*.46,.77+grain*.43),mortar);
 `);
 const metal=mat(0x47494b,.46,.43),bronze=mat(0x584e43,.45,.36),basalt=mat(0x44474b,.86,0),roof=mat(0x494d50,.83,0),recess=mat(0x34383b,.86,0);
 const glass=shade(mat(0x748a92,.19,.35),'Beacon view dependent glazed panes',`
  vec3 v=normalize(cameraPosition-p);
  vec3 sky=vec3(.185,.255,.315),low=vec3(.035,.050,.060);
  float f=.26+.55*pow(1.-abs(v.z),1.8);
  float horizon=smoothstep(.12,.51,.23+p.y*.043-v.y*.52);
  float softCloud=sin(l*.21+p.y*.34+v.x*3.)*sin(p.y*.66-l*.19);
  float ghost=smoothstep(.17,.63,sin(l*.37+v.x*2.0))*(1.-smoothstep(.21,.47,v.y+p.y*.047));
  diffuseColor.rgb=mix(diffuseColor.rgb*.32,mix(low,sky,horizon)+vec3(.22*max(.0,softCloud)*horizon),f+ghost*.18);
 `);
 glass.emissive.setHex(0x5d5444);glass.emissiveIntensity=.095;
 const shadeGlass=shade(mat(0x58646b,.25,.24),'Beacon ground window reflections',`
  vec3 v=normalize(cameraPosition-p);
  float edge=.23+.71*pow(1.-abs(v.z),2.);
  float cuts=.5+.5*sin(l*.78+v.x*1.4)*sin(p.y*1.5+l*.26);
  diffuseColor.rgb=mix(diffuseColor.rgb*.44,vec3(.14,.19,.22)*(cuts*.42+.66),edge);
 `);
 shadeGlass.emissive.setHex(0x847050);shadeGlass.emissiveIntensity=.065;
 function wall(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),vx=dx/L,vz=dz/L,yaw=Math.atan2(-vz,vx);
  const point=(u,d)=>[a[0]+u*vx-d*vz,a[1]+u*vz+d*vx];
  function block(u,y,d,w,h,t,col){const [x,z]=point(u,d);box(x,grade+y,z,w,h,t,col,yaw);}
  function rail(u,y,d,w,h,r,col){const [x,z]=point(u,d),[X,Z]=point(w,h);rod([x,y+grade,z],[X,r+grade,Z],.035,col,6);}
  function line(y,d,w,h,t,col){block(L*.50,y,d,L+w,h,t,col);}
  function mass(h,d,m){line(h*.5,-d*.5,0,h,d,m);}
  function pane(u,y,d,w,h,m=glass,{mull=0,cap=false}={}){
   block(u,y,d,w+.10,h+.13,.063,metal);
   block(u,y,d+.043,w,h,.021,m);
   if(mull)block(u,y,d+.056,.046,h,.056,mull===2?bronze:metal);
   if(cap){block(u,y+.28,d+.059,w,.048,.058,metal);block(u,y-h*.53,d+.097,w+.12,.092,.26,stone);}
  }
  return {L,point,block,line,mass,rail,pane};
 }
 function kiosk(w,u,y,wid=3,m=shadeGlass,doors=false){
  const {block,pane}=w;
  block(u,2.04,.075,wid+.32,4.15,.25,recess);
  pane(u,y,.251,wid,3.10,m,{mull:doors?1:0});
  // Some lower panes reveal shallow warm and cool shapes, rather than
  // a faceted black wall: no fictitious logos or illuminated ad copy.
  for(let i=0;i<4;i++){
   const x=u+(i-1.5)*wid*.205,q=hash(x,y),co=q>.54?0x63747b:q>.27?0x79684f:0x9b8d77;
   if(q>.20)block(x,1.22+q*.22,.276,wid*.16,.33+q*.21,.015,co);
   if(q>.76)block(x,2.61,.277,wid*.13,.045,.017,0xb5a488);
  }
  const m2=doors?bronze:metal;
  for(const t of [-.49,-.25,.25,.49])block(u+wid*t,y,.309,.055,3.24,.08,m2);
  block(u,y+.74,.306,wid,.055,.082,m2);
  if(doors)for(const t of [-.13,.13])block(u+wid*t,1.15,.368,.045,.39,.051,bronze);
 }
 function contemporary(a,b,height,depth,greenRainscreen=false){
  const w=wall(a,b),{L,line,block,pane,mass}=w, count=Math.round(L/3.07),unit=L/count;
  mass(height-.58,depth,metal);
  line(3.20,.14,.10,6.40,.375,recess);
  const n=Math.max(2,Math.round(L/6.12));
  for(let i=0;i<n;i++){
   const x=(i+.5)*L/n;kiosk(w,x,2.30,L/n-.43,shadeGlass,i===Math.floor(n/2));
   for(let q=0;q<3;q++)block(x+(q-1)*L/n*.19,4.97,.22,L/n*.182,1.45,.077,glass);
   block(i*L/n,3.14,.22,.31,6.29,.66,pale);
  }
  line(3.68,.31,.05,.2,.18,metal);
  line(5.98,.56,.03,.24,1.10,metal);
  line(6.54,.43,.08,.78,.95,pale);
  const first=7.32,rooms=4,pitch=(height-first-2.8)/rooms;
  for(let floor=0;floor<rooms;floor++){
   const y=first+(floor+.50)*pitch;
   line(y-pitch*.5,.26,.04,.50,.56,pale);
   for(let j=0;j<count;j++){
    const u=(j+.50)*unit;
    pane(u,y,.23,unit*.84,pitch-.48,glass,{mull:j%3===1&&unit>2.1?1:0});
    block(j*unit,y,.28,.26,pitch-.16,.58,greenRainscreen?metal:pale);
    if(floor===0&&hash(j,floor)>.52)block(u,y-.62,.248,unit*.46,.20,.016,0x959c96);
   }
  }
  line(height-2.80,.22,.04,.62,.70,pale);
  line(height-.51,.29,.11,.42,1.18,roof);
  line(height-1.49,-.51,-1.4,.065,.06,metal);
 }
 function peerless(a,b,height,variant=0){
  const w=wall(a,b),{L,line,pane,block,mass}=w, n=variant===1?4:Math.max(2,Math.round(L/4)),u=L/n;
  mass(height-1.1,29,brick);
  line(2.11,.07,.06,4.23,.26,variant===2?basalt:stone);
  for(let i=-.11;i<4.19;i+=.47)line(i,.209,.07,.025,.044,recess);
  for(let i=0;i<=n;i++){
   block(i*u,2.15,.191,.57,4.34,.27,variant===2?basalt:stone);
   for(let y=.42;y<3.89;y+=.49)block(i*u,y,.34,.57,.025,.042,recess);
  }
  for(let i=0;i<n;i++)kiosk(w,(i+.5)*u*.99,2.16,Math.min(u*.80,4.4),shadeGlass,i%2===0);
  const stories=4,floorH=(height-7.13)/stories;
  for(let e=0;e<=n;e++){
   const v=e*u;
   block(v,4.82,.29,.74,1.05,.51,stone);
   block(v,(height+6.0)*.5,.32,.59,height-6.3,.63,stone);
   block(v,height-2.0,.55,.57,.63,.28,stone);
   for(let j=0;j<3;j++)block(v,height-2.29+j*.26,.62,.27,.16,.16,stone);
  }
  for(let f=0;f<stories;f++){
   const y=5.77+(f+.5)*floorH;
   line(y-floorH*.50,.24,.045,.205,.61,stone);
   for(let i=0;i<n;i++){
    const x=(i+.50)*u;
    const tall=f===stories-1;
    pane(x,y-.12,.20,u*.78,floorH*.77,glass,{mull:1,cap:true});
    if(tall){
     for(let v=0;v<11;v++){
      const q=(v+.5)/11*2-1;
      const ridge=y+floorH*.31+.53*Math.sqrt(Math.max(0,1-q*q));
      block(x+q*u*.393,ridge,.281,u*.077,.175,.27,stone);
     }
    }else block(x,y-floorH*.45,.240,u*.62,.27,.123,0x9d9280);
   }
  }
  // Ornament at the limestone capital is concentrated in the top bay.
  for(let i=.44;i<L;i+=u){
   for(const j of [-.16,.11])block(i+j,height-2.63,.63,.075,.41,.097,stone);
  }
  for(const y of [height-1.45,height-1.13,height-.88,height-.65])line(y,.52,.11,.21,.84,stone);
  for(let i=.43;i<L;i+=.62)block(i,height-1.37,.73,.164,.18,.22,stone);
 }
 const F=KENMORE_BEACON_STREET.line;
 contemporary(F[0],F[1],26.2,27,true);
 peerless(F[1],F[2],23.6);
 peerless(F[2],F[3],24.7);
 contemporary(F[3],F[4],24.9,29);
 // At the portal itself, the modern block at west meets the heavily
 // articulated pale next parcel, as in the owner photo from the island.
 peerless(F[4],F[5],24.2,2);
 peerless(F[6],F[7],20.8,1);
 peerless(F[7],F[8],20.8,1);
 // Additional true east streetwall ends the gaze beyond the
 // station. Near corners use the 7818–7812 roof group envelope; the
 // deep university mass uses 8252. Keep roadway gaps, not a scenery wall.
 function brownstone(a,b,h,seed){
  const w=wall(a,b),{L,line,block,pane,mass}=w;
  mass(h-1.1,15.4,brick);line(1.23,.058,0,2.46,.25,stone);
  for(const f of [1,2,3,4]){
   const y=2.39+(f-.5)*((h-4.1)/4);
   for(const u of [L*.19,L*.49,L*.79]){
    pane(u,y,.206,L*.173,Math.min(1.79,h/7.8),glass,{cap:true});
    block(u,y+1,.11,L*.206,.144,.30,stone);
   }
  }
  line(h-1.4,.22,0,.248,.50,stone);
  line(h-.76,.21,.06,.23,.48,roof);
  for(let u=.25;u<L;u+=.54)block(u,h-.96,.254,.14,.23,.21,stone);
  if(seed%2===0){
    const u=L*.52;
    block(u,h-1.26,-.412,L*.39,2.4,1.43,basalt);
    pane(u,h-.35,.006,.99,1.17,glass,{cap:true});
  }
 }
 brownstone([56.7,-43.9],[73.9,-42.8],15.4,7818);
 brownstone([74.5,-42.5],[80.9,-42.7],16.1,7817);
 brownstone([80.9,-42.7],[86.3,-42.9],15.2,7816);
 brownstone([86.3,-42.9],[94.7,-43.3],16.0,7812);
 peerless([61.9,-69.7],[102.4,-84.6],26.7,1);

 // Landscaped furniture is kept near the frontage, away from stair exit.
 for(const [x,z,seed] of [[-24.2,-34.2,117.3],[-14.2,-37.1,231.2],[9.85,-46.6,935.4],[20.5,-55.6,578.7]]){
  tree(x,grade,z,5.5+hash(x,z)*1.4,seed);
 }
 for(const [x,z] of [[-30.6,-33.9],[-10.8,-38.9],[9.9,-46.0],[31.4,-54.9]]){
  lamp(x,grade,z,5.10);
 }
 // Street furniture recurring in the as-built photo: narrow rack rails,
 // two payment/info kiosks, and interrupted reflective glazing.
 const rb=wall([-9.8,-41.9],[-4.64,-43.81]);
 for(let i=0;i<7;i++){
  const [x,z]=rb.point(i*.71,.07);
  const m=i%2?0xb7b3a7:0x7e8586;
  for(const a of [-.17,.17])rod([x+a,grade+.04,z],[x+a,grade+.82,z],.022,m,7);
  rod([x-.17,grade+.82,z],[x+.17,grade+.82,z],.023,m,7);
 }
 const [kx,kz]=rb.point(2.63,-.61);
 box(kx,grade+.79,kz,.45,1.57,.39,0x565c5b,.34);
 box(kx,grade+1.32,kz+.183,.291,.33,.062,0xa1b5b2,.34);
 if(drawCurb){
  const points=KENMORE_BEACON_STREET.curb;
  const grit=mat(0x99938a,.88,0);
  for(let i=0;i<points.length-1;i++){
   const a=points[i],b=points[i+1],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.08);
   for(let j=0;j<n;j++){
    const w=wall(at(a,b,j/n),at(a,b,(j+.986)/n));w.line(-.058,.009,0,.116,.178,grit);
   }
  }
 }
 k.finish();
 return {root:group,update({night=0,calendar,...e}={}){
  glass.emissiveIntensity=.092+night*.17;
  shadeGlass.emissiveIntensity=.071+night*.42;
  k.update({night,calendar,...e});
 },dispose(){disposeDistrict(group)}};
}
