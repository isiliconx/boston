import {oldSouthChurch} from './landmark-copley-oldsouth.js';
import {southOfSquare} from './landmark-copley-dartmouth.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function copleyBuildings(h){
 const {K,put,circle,segment,mesh,flat,sheet,letter,mat,finish,tree,yaw,xy,rng,copleyInverse,quality}=h;
 const detailed=quality==='high',arched=detailed?22:14;
 const ashlar=finish(0xa58b72,'ashlar',4.45,{base:226,bump:.025});
 const gran=finish(0xc3b8a4,'stone',1.2,{base:238}),
  trim=finish(0xd0c1ab,'stone',.9,{base:230}),
  sill=finish(0xaa9c8a,'stone',1.1,{base:217}),
  gutter=finish(0x796f62,'stone',1.1,{base:216}),
  terra=finish(0x846547,'stone',.72,{base:211}),
  base=finish(0x96816b,'stone',1.05,{base:220}),
  olive=mat(0x494b3a,.65),
  bronze=mat(0x39312a,.62,.35),
  stone=[0x8f725e,0x957b66,0xa3856f,0xa38974,0xab9074,0x9e7f68,0xa08874,0x957b6e]
    .map((c,i)=>finish(c,'stone',.84,{base:234,seed:2011+i})),
  portal=finish(0xa47759,'stone',.75,{base:218}),
  pink=finish(0xc39f7f,'stone',.9,{base:227}),
  cream=finish(0xe1d5b9,'stone',.97,{base:231}),
  dark=mat(0x211814,.91), slate=mat(0x63594e,.87), tile=finish(0x7c4240,'brick',1.13,{base:218}),
  greenRoof=finish(0x5b604d,'brick',.84,{base:221}),
  copper=mat(0x5b6559,.7,.23),
  brick=finish(0xa26650,'brick',.76,{base:221}),
  darkbrick=finish(0x885040,'brick',.76,{base:219}),
  mortar=finish(0x967e6b,'stone',1.22,{base:229}),
  windowMat=mat(0x485957,.33,.34),
  windowGlow=mat(0x60544a,.45,.33),
  clear=mat(0x53636c,.41,.25),windowWood=mat(0x302b24,.69,.14),
  roof=mat(0x4c4843,.88), roofCap=mat(0x3e4140,.84);
 const foyer=mat(0x775e46,.88),nightLight=mat(0xf4cb93,.61),
  red=mat(0x942e34,.95),flagBlue=mat(0x233857,.88),flagWhite=mat(0xe4dad1,.94);
 nightLight.emissive.setHex(0xffc979); nightLight.emissiveIntensity=.22;
 const disposables=[],merge=new Map(), glosses=[],wind={value:0};
 const fc=document.createElement('canvas');fc.width=384;fc.height=512;
 const fx=fc.getContext('2d');const sh=512/13;
 for(let i=0;i<13;i++){fx.fillStyle=i%2?'#e5e1d2':'#a5313e';fx.fillRect(0,i*sh,384,sh+.5)}
 fx.fillStyle='#243550';fx.fillRect(0,0,154,7*sh);
 for(let row=0;row<9;row++)for(let i=0;i<6-row%2;i++){
  const cx=13+i*24.2+row%2*12.1,cy=17+row*29.52;fx.fillStyle='#e9e4d6';fx.beginPath();
  for(let j=0;j<10;j++){
   const a=j*Math.PI/5-Math.PI/2,r=j%2?1.91:4.3,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;
   if(!j)fx.moveTo(x,y);else fx.lineTo(x,y);
  }
  fx.fill();
 }
 const flagMap=new K.CanvasTexture(fc);flagMap.colorSpace=K.SRGBColorSpace;flagMap.anisotropy=8;
 disposables.push(flagMap);
 const flag=mat(0xffffff,.86);flag.map=flagMap;flag.side=K.DoubleSide;
 flag.onBeforeCompile=sh=>{
  sh.uniforms.copleyWind=wind;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float copleyWind;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    float pennant=uv.x;
    transformed.z+=(.15*sin(uv.y*7.2+uv.x*5.4+copleyWind*1.6)+.052*sin(uv.x*16.5-uv.y*4.-copleyWind*2.82))*pennant;
    transformed.y-=sqrt(uv.x)*.286*(1.-uv.y*.42);
   `);
 };
 flag.customProgramCacheKey=()=> 'mcKim-cloth';

 const yTransform=(angle,g,pos)=>{
  const [x,z]=xy(pos[0],pos[2]);g.rotateY(yaw+angle);g.translate(x,pos[1],z);
  return g;
 };
 function append(g,m,p,a){const list=merge.get(m)||[];if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}list.push(yTransform(a,g,p));merge.set(m,list)}
 // Frames are oriented along the observed façade, independently of the road.
 function facade(u,y,v,a){
  const p=(x,yy,z)=>[u+Math.cos(a)*x+Math.sin(a)*z,y+yy,v-Math.sin(a)*x+Math.cos(a)*z];
  const b=(x,yy,z,w,hh,d,m,angle=0)=>put(...p(x,yy,z),w,hh,d,m,a+angle);
  const cyl=(x,yy,z,top,bot,hh,m,side=13)=>circle(...p(x,yy,z),top,bot,hh,m,side);
  const r=(x1,x2,r,m,n)=>segment(p(...x1),p(...x2),r,m,n);
  const shape=(g,m,x,yy,z,angle=0)=>append(g,m,p(x,yy,z),a+angle);
  const text=(str,x,yy,z,w,hh,o)=>letter(str,...p(x,yy,z),w,hh,a,o);
  return{p,b,cyl,r,shape,text};
 }
 const PI=Math.PI;
 function ring(A,x,y,z,ri,ro,a,b,depth,m,N=3){
  const q=new K.Shape();
  for(let j=0;j<=N;j++){const t=a+(b-a)*j/N,xx=Math.cos(t)*ro,yy=Math.sin(t)*ro;if(!j)q.moveTo(xx,yy);else q.lineTo(xx,yy)}
  for(let j=N;j>=0;j--){const t=a+(b-a)*j/N;q.lineTo(Math.cos(t)*ri,Math.sin(t)*ri)}
  q.closePath();
  A.shape(new K.ExtrudeGeometry(q,{depth,steps:1,bevelEnabled:false,curveSegments:3}),m,x,y,z);
 }
 function arch(A,x,y,z,w,s,depth,m,pattern=false){
  const q=new K.Shape();
  q.moveTo(-w/2,0);q.lineTo(w/2,0);q.lineTo(w/2,s);
  for(let i=1;i<=arched;i++){const t=i/arched*PI;q.lineTo(Math.cos(t)*w/2,s+Math.sin(t)*w/2)}
  q.closePath();A.shape(new K.ExtrudeGeometry(q,{depth,steps:1,bevelEnabled:false}),m,x,y,z);
 }
 function jamb(A,x,y,z,w,s,t,d,m){
  A.b(x-w/2-t/2,y+s/2,z+d/2,t,s,d,m);A.b(x+w/2+t/2,y+s/2,z+d/2,t,s,d,m);
  ring(A,x,y+s,z,w/2,w/2+t,0,PI,d,m,arched);
 }
 function archWindow(A,x,y,z,w,s,m,depth=.23,flavor=0){
  const r=w*.5,bar=flavor===2?.075:.034;
  if(!detailed&&y>=21){
   arch(A,x,y-.063,z,w+.256,s+.092,.072,flavor===2?portal:trim);
   arch(A,x,y,z+.074,w,s,.029,m);
   A.b(x,y-.041,z+.122,w+.265,.092,.223,pink);
   A.b(x,y+s*.52,z+.11,.056,s,.054,windowWood);
   A.b(x,y+s*.68,z+.113,w-.11,.043,.051,windowWood);
   return;
  }
  arch(A,x,y,z-.037,w,s,.042,m);
  jamb(A,x,y,z,w,s,flavor===1?.18:.14,depth,flavor===2?portal:trim);
  jamb(A,x,y,z+.024,w-.13,s+.063,.065,depth+.074,flavor===2?pink:sill);
  A.b(x,y-.045,z+.17,w+.6,.19,.52,flavor===2?pink:trim);
  A.b(x,y+s*.5+.11,z+.068,bar*2,s+.22,bar*1.7,windowWood);
  for(const t of [1/3,2/3])A.b(x,y+s*t,z+.067,w-.064,bar,bar*1.4,windowWood);
  for(const d of [-1,1])A.b(x+d*w*.247,y+(s+r*.85)/2,z+.045,bar,s+r*.85,bar,windowWood);
  A.b(x,y+s,z+.069,w-.034,bar,bar,windowWood);
  for(const a of [0.4,PI/2,2.742])A.r([x,y+s,z+.05],[x+r*.96*Math.cos(a),y+s+r*.96*Math.sin(a),z+.05],bar/2,windowWood,5);
 }
 function materialBrick(A,from,to,bottom,top,z,list=stone,seed=13,course=.61){
  // Broad exterior masonry retains mapped mortar joints. Physical block
  // relief is reserved for the lower levels players can see at eye level.
  const near=Math.min(top,bottom===0?(detailed?4.45:2.77):bottom);
  if(top>near)A.b((from+to)/2,(near+top)/2,z+.030,to-from,top-near,.063,ashlar);
  const rand=rng(seed);
  for(let r=0,y=bottom;y<near;r++,y+=course){
   if(near-y<.05)break;
   const endH=Math.min(course,near-y);
   for(let x=from-(r%2?.44:0);x<to;){
    const w=.47+rand()*.72,lo=Math.max(from,x),hi=Math.min(to,x+w);
    if(hi-lo>.14){const zit=.045+rand()*.049,m=list[Math.floor(rand()*list.length)];
     A.b((lo+hi)/2,y+endH/2,z+zit*.35,hi-lo-.020,endH-.021,zit,m);}
    x+=w;
   }
  }
 }
 function roofShape(A,w,d,y,rise,material=tile,x=0,zz=0){
  const s=new K.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,rise);s.closePath();
  A.shape(new K.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,steps:1}),material,x,y,zz-d/2);
  for(const side of [-1,1]){
   A.r([x+side*w/2,y+.06,zz-d/2-.04],[x,y+rise+.06,zz-d/2-.04],.13,portal,6);
   A.r([x+side*w/2,y+.06,zz+d/2+.04],[x,y+rise+.06,zz+d/2+.04],.13,portal,6);
   A.r([x+side*w/2,y+.01,zz-d/2],[x+side*w/2,y+.01,zz+d/2],.15,gutter,6);
  }
  A.r([x,y+rise+.055,zz-d/2],[x,y+rise+.055,zz+d/2],.15,gutter,6);
 }
 function gableFace(A,x,y,z,w,H,m,d=.27){
  const s=new K.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,H);s.closePath();
  A.shape(new K.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}),m,x,y,z);
 }
 function medallion(A,x,y,z,r,m,center=bronze,n=12){
  ring(A,x,y,z,r*.73,r,0,PI*2,.14,m,24);
  const g=new K.CircleGeometry(r*.765,n);
  A.shape(g,center,x,y,z+.025);
  for(let i=0;i<n;i++){
   const a=i*PI*2/n;
   A.r([x,y,z+.17],[x+r*.73*Math.cos(a),y+r*.73*Math.sin(a),z+.17],r*.033,m,5);
  }
  A.shape(new K.SphereGeometry(r*.18,8,5),m,x,y,z+.148);
 }
 function massBand(A,x,y,z,w,d,a){A.b(x,y,z,w,a,d,trim);A.b(x,y-a*.48,z+.11,w+.18,.075,d+.193,sill)}
 // Oblique glazing reads the real direction of the sky, tree line and
 // stone across Dartmouth. Under clear noon light it is still a dark
 // glazed opening, rather than a bright saturated rectangle.
 const readingGlass=mat(0x33423f,.37,.16),readingNight={value:0},readingRain={value:0};
 readingGlass.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{copleyInverse,readingNight,readingRain});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 rgP;uniform mat4 copleyInverse;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nrgP=(copleyInverse*modelMatrix*vec4(position,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
   uniform mat4 copleyInverse;uniform float readingNight,readingRain;varying vec3 rgP;
   float rHash(vec2 x){vec2 p=fract(x*vec2(.1271,.1833));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
   `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec3 rgN=normalize(mat3(copleyInverse)*transpose(mat3(viewMatrix))*normal);
    vec3 rgEye=(copleyInverse*vec4(cameraPosition,1.)).xyz;
    vec3 rgV=normalize(rgEye-rgP);
    vec2 rgFrame=vec2(.394*rgP.x+.919*rgP.z,rgP.y);
    float rgId=rHash(floor(rgFrame*vec2(2.1,2.64)));
    vec3 rgR=reflect(-rgV,normalize(rgN+vec3((rgId-.5)*.009,.004*sin(rgFrame.y*2.72),0.)));
    float rgF=pow(clamp(1.-dot(rgN,rgV),0.,1.),3.4);
    float rgHoriz=smoothstep(-.21,.124,rgR.y),rgM=(sin(rgR.z*12.+rgR.x*14.)*.52+sin(rgR.z*28.-rgR.x*23.)*.48);
    vec3 rgHigh=mix(vec3(.036,.063,.092),vec3(.009,.029,.055),smoothstep(.05,.86,rgR.y));
    rgHigh+=vec3(.043,.054,.063)*smoothstep(.09,.75,rgM)*(.79-readingRain*.44);
    vec3 rgLow=mix(vec3(.016,.025,.021),vec3(.075,.061,.044),smoothstep(.148,.49,rgM));
    vec3 rgRefl=mix(rgLow,rgHigh,rgHoriz);
    totalEmissiveRadiance+=(.56+rgF*.61)*rgRefl*(1.-readingNight*.98);
    float rgWarm=smoothstep(.58,.99,rHash(floor(rgFrame/vec2(5.186,5.4))))*(.14+rgId*.55);
    totalEmissiveRadiance+=vec3(.122,.063,.022)*readingNight*rgWarm;
   `);
 };
 readingGlass.customProgramCacheKey=()=> 'mckim-aged-reading-glass';
 // McKim's surveyed wing is nearly square. Dartmouth grand elevation presents
 // thirteen round-headed upper windows; the central three lower doors sit
 // in deep openings, not printed on a flat wall.
 const L=facade(32.55,0,45.3,PI/2-.055),B=facade(-2.6,0,8.1,PI+.056);
 L.b(0,11.7,-35.58,70,23.4,67.54,gran);
 const bplDoorXs=[-5.54,0,5.54],doorSpring=3.35,doorBase=1.52,doorInner=1.69;
 // The masonry returns actually extend through the wall to the glass.
 // One profile per elevation preserves the mortar courses through the
 // jambs without filling the three entry volumes with solid backing.
 function libraryMasonry(y0,y1,depth,archCuts){
  const face=new K.Shape(),edges=[-35.1,35.1],z=depth;
  face.moveTo(edges[0],y0);face.lineTo(edges[1],y0);
  face.lineTo(edges[1],y1);face.lineTo(edges[0],y1);face.closePath();
  if(archCuts)for(const x of bplDoorXs){
   const a=new K.Path();a.moveTo(x-doorInner,doorBase);a.lineTo(x+doorInner,doorBase);
   a.lineTo(x+doorInner,doorBase+doorSpring);
   for(let j=1;j<=20;j++){const ang=j*Math.PI/20;a.lineTo(x+Math.cos(ang)*doorInner,doorBase+doorSpring+Math.sin(ang)*doorInner)}
   a.closePath();face.holes.push(a);
  }
  L.shape(new K.ExtrudeGeometry(face,{depth:1.76,bevelEnabled:false,steps:1}),gran,0,0,z);
 }
 libraryMasonry(.708,8.09,-1.877,true);
 L.b(0,15.71,-.991,70,15.29,1.747,gran);
 L.b(0,.58,-34.75,71.9,1.16,69.5,base);
 L.b(0,23.64,-35,71.05,1.04,69.25,trim);
 L.b(0,24.31,-35.0,70.1,.38,68.4,greenRoof);
 L.b(0,24.75,-36.5,59,.50,58.4,gran);
 for (const [A,id] of [[L,0],[B,1]]){
  for(let i=0;i<9;i++){
   const y=.77+i*.85;
   if(id)A.b(0,y,-.292,70.2,.812,.35,gran);
   const cut=(at,yy)=>!id&&yy>doorBase&&yy<doorBase+doorSpring+doorInner&&bplDoorXs.some(cx=>Math.abs(at-cx)<doorInner+.075);
   const step=3.3;
   for(let x=-34+i%2*1.64;x<34.4;x+=step)if(!cut(x,y))A.b(x,y,-.091,.023,.80,.012,gutter);
   if(id||y-.422<=doorBase||y-.422>=doorBase+doorSpring+doorInner)A.b(0,y-.422,-.088,70.2,.021,.013,sill);
   else for(let j=0;j<4;j++){
    const a=j===0?-35.05:bplDoorXs[j-1]+doorInner,b=j===3?35.05:bplDoorXs[j]-doorInner;
    A.b((a+b)/2,y-.422,-.088,b-a,.021,.013,sill);
   }
  }
  for(let i=0;i<4;i++)massBand(A,0,8.01+i*.232,-.159,70.65,.59+i*.08,.174);
  for(let i=0;i<6;i++)massBand(A,0,22.05+i*.243,-.192,71.11,.81+i*.18,.175);
  for(let i=0;i<72;i++)A.b(-34.4+i*.967,22.32,.314,.355,.237,.228,trim);
  for(let i=0;i<13;i++){
   const x=(i-6)*5.18;
   A.b(x,14.9,-.32,4.88,9.89,.692,gran);
   archWindow(A,x,10.2,.055,3.53,5.862,readingGlass,.205,1);
   const v=x+2.595;
   if(i!==12){A.b(v,14.65,.056,.419,8.78,.486,trim);A.b(v,10.011,.223,.58,.515,.618,sill);A.b(v,18.25,.263,.63,.314,.616,trim)}
   for(let j=0;j<3;j++)A.b(x+(j-1)*.266,18.66-Math.abs(j-1)*.25,.256,.10,.36,.15,sill);
   if(id||Math.abs(x)>5.3){
    A.b(x,3.96,.083,2.75,3.53,.155,trim);
    A.b(x,3.96,.174,2.16,2.89,.066,readingGlass);
    A.b(x,3.965,.218,.066,2.98,.046,windowWood);
    for(let j=1;j<5;j++)A.b(x,2.51+j*.58,.221,2.215,.058,.041,windowWood);
    A.b(x,2.432,.245,2.92,.32,.43,sill);
    A.b(x,5.59,.258,3.14,.245,.495,trim);
   }
  }
  for(let i=0;i<11;i++){
   const x=(i-5)*6.0;
   if(Math.abs(x)<12&&!id)continue;
   medallion(A,x,20.38,.018,.485,trim,terra,10);
  }
  A.b(0,21.26,.047,70.2,1.118,.45,gran);
  A.text(id?'THE COMMONWEALTH REQUIRES THE EDUCATION OF THE PEOPLE AS THE SAFEGUARD OF ORDER AND LIBERTY':'THE PUBLIC LIBRARY OF THE CITY OF BOSTON BUILT BY THE PEOPLE AND DEDICATED TO THE ADVANCEMENT OF LEARNING',0,21.263,.284,68.83,.895,
   {font:'bold 59px Georgia',w:4096,h:128,shadow:true,color:'#4f453b'});
 }
 L.text('FREE TO ALL',0,8.89,.127,4.47,.43,{font:'bold 81px Georgia',shadow:true});
 // Eight risers documented by BPL; broad central granite and the shallower
 // parallel bands at the sides are real volumes with eased highlights.
 const stairStone=finish(0xb6b3a6,'stone',1.38,{base:238,bump:.014}),
 stairRiser=finish(0x9e9b8d,'stone',1.19,{base:229,bump:.01}),
 wear=finish(0x9b8e7b,'stone',1.72,{base:223,bump:.016}),
 baseEdge=finish(0x9c8c78,'stone',1.45,{base:225});
 const Lstep=(j)=>6.69-j*.453,lsr=.19;
 for(let i=0;i<8;i++){
  const d=Lstep(i),y=lsr*(i+1),tEdge=(i%2)*1.86;
  L.b(0,y-lsr*.5,d*.5-.4,25.86,lsr,d+.234,stairRiser);
  L.b(0,y+.015,d*.5-.46,25.97,.040,d+.233,stairStone);
  L.b(0,y+.013,d-.395,26.03,.046,.114,trim);
  L.b(0,y-.044,d-.373,25.89,.023,.022,baseEdge);
  for(let j=-6;j<=7;j++){
   const xx=j*1.617+tEdge;
   if(Math.abs(xx)>12.75)continue;
   L.b(xx,y+.039,d-.65,.018,.007,.475,baseEdge);
  }
 }
 for(const d of [-1,1]){
  // Granite returns carry the landing into the plinth without one long box seam.
  L.b(d*14.78,.362,3.5,4.18,.754,7.41,stairRiser);
  L.b(d*14.78,.768,3.4,4.21,.145,7.34,stairStone);
  L.b(d*15.79,1.171,2.61,4.19,.725,5.47,stairRiser);
  L.b(d*15.73,1.538,2.54,4.34,.123,5.63,stairStone);
  for(let j=0;j<5;j++)L.b(d*15.89,1.592,1.55+j*.717,4.06,.012,.021,sill);
 }
 // Granite plinth continues along both street faces and supports the
 // late-nineteenth-century street fixtures, not one flat painted wall.
 for(const [A,l] of [[L,70.2],[B,70.25]]){
  A.b(0,.157,.283,l,.314,.56,wear);A.b(0,.434,.236,l+.11,.236,.468,stairStone);
  A.b(0,.61,.241,l+.23,.129,.493,trim);A.b(0,.695,.169,l+.14,.058,.372,baseEdge);
  for(let j=-13;j<=13;j++)A.b(j*2.51,.456,.477,.017,.223,.027,baseEdge);
 }
 const gateMat=mat(0x302c22,.57,.53);
 const rubbed=mat(0x534836,.49,.61);
 const gateGlass=mat(0x2e3d36,.27,.21);
 gateGlass.emissive.setHex(0xcf9e62);
 for(const x of bplDoorXs){
  const doorZ=-1.23;
  // Stone intrados, bronze grille with a transverse lattice, and glass behind it.
  jamb(L,x,1.52,-1.11,3.37,3.36,.095,1.49,stairStone);
  for(let i=0;i<4;i++){
   const xg=x+(i-1.5)*.821;
   L.b(xg,1.531,-.393,.815,.029,2.11,stairStone);
   L.b(xg-.411,1.547,-.387,.014,.006,2.069,gutter);
  }
  jamb(L,x,1.53,.267,3.47,3.36,.218,.495,sill);
  jamb(L,x,1.52,.495,3.35,3.36,.11,.356,trim);
  for(let i=0;i<15;i++)ring(L,x,4.879,.649,1.78,2.26,i*PI/15+.014,(i+1)*PI/15-.014,.42,i%3===0?sill:trim);
  arch(L,x,1.557,doorZ-.123,3.28,3.23,.10,gateGlass);
  for(const d of [-1,1]){
   L.b(x+d*.791,2.005,doorZ,1.498,.80,.063,olive);
   L.b(x+d*.793,3.45,doorZ,1.48,.073,.06,bronze);
   L.b(x+d*1.524,3.44,doorZ,.083,3.773,.065,bronze);
   L.b(x+d*.055,3.42,doorZ,.09,3.773,.075,bronze);
  }
  L.b(x,4.626,.245,3.31,.098,.082,gateMat);
  for(let i=-8;i<=8;i++){
   const dx=i*.195,zz=.28,p=4.877+Math.sqrt(1.642**2-dx**2);
   L.b(x+dx,1.613+(p-1.613)*.5,zz,.025,p-1.613,.039,gateMat);
  }
  for(const yy of [1.665,2.223,2.67,4.02,4.2,4.963,5.293]){
   const e=yy>4.87?Math.sqrt(1.642**2-(yy-4.877)**2):1.642;
   L.b(x,yy,.266,e*2,.032,.049,gateMat);
  }
  for(const d of [-1,1]){
   const cx=x+d*.086;
   L.b(cx,3.08,.333,.075,.214,.055,rubbed);
   L.r([cx,2.974,.388],[cx,3.222,.386],.021,rubbed,8);
   if(quality==='low')continue;
   for(const y of [4.308,4.557,5.14,5.53,5.92])for(let i=0;i<6;i++){
    const cx=x+d*(.12+i*.245),maxX=y>4.9?Math.sqrt(1.629**2-(y-4.879)**2):1.629;
    if(Math.abs(cx-x)>maxX-.12)continue;
    const v=[];
    for(let k=0;k<=9;k++){
     const t=k/9*Math.PI*1.65,r=.097*(1.-k/13);
     v.push([cx+d*r*Math.cos(t),y+.112*Math.sin(t),.325]);
    }
    for(let k=1;k<v.length;k++)L.r(v[k-1],v[k],.0125,gateMat,5);
   }
  }
  L.r([x,9.95,.13],[x,10.85,4.33],.052,bronze);
  // The draped cloth is transparent only at the edge and not a flat decal.
  const cloth=new K.PlaneGeometry(2.08,2.53,11,10);
  const place=L.p(x,9.12,2.87);
  mesh(cloth,flag,...place,PI/2-.383).castShadow=false;
 }
 // The doorway carvings reference the library, Massachusetts and Boston
 // seals. Their shields and wreaths are small bas-relief, not a seal bitmap.
 const seal=finish(0xbcad94,'stone',.43,{base:236,bump:.008});
 for(let i=-1;i<=1;i++){
  const x=5.54*i,y=7.69;
  ring(L,x,y,.195,.535,.657,0,2*PI,.247,seal,28);
  L.shape(new K.SphereGeometry(.523,16,9).scale(1,.96,.237),sill,x,y,.283);
  for(let j=0;j<22;j++){
   const a=j/22*2*PI;
   L.shape(new K.SphereGeometry(.098,8,4).scale(1,.77,.54),seal,x+.487*Math.cos(a),y+.487*Math.sin(a),.404);
  }
  if(i===0){
   L.b(x,y,.438,.74,.46,.084,trim);
   for(let j=-2;j<=2;j++)L.b(x,y+j*.062,.487,.621,.024,.02,sill);
   L.b(x,y,.493,.053,.5,.046,seal);
  }else{
   L.b(x,y+.095,.44,.356,.391,.121,trim);
   L.shape(new K.SphereGeometry(.19,10,6).scale(1,1.37,.32),trim,x,y-.097,.475);
   L.r([x-.247,y-.15,.498],[x+.257,y+.24,.498],.046,sill,7);
   for(const d of [-1,1])L.shape(new K.SphereGeometry(.089,9,5).scale(.77,2.15,.46),trim,x+d*.318,y+.038,.429);
  }
 }
 const fixture=mat(0x272824,.48,.49),grill=mat(0x515044,.39,.56),glassLamp=mat(0xffdfb3,.24,.10);
 glassLamp.emissive.setHex(0xffbc69);
 const scroll=(A,x,y,z,dir)=>{
  const ring=[];
  for(let j=0;j<=13;j++){
   const a=j/13*PI*1.73,r=.21*(1-j/17);
   ring.push([x+dir*r*Math.cos(a),y+r*Math.sin(a),z]);
  }
  for(let i=1;i<ring.length;i++)A.r(ring[i-1],ring[i],.023,fixture,7);
 };
 for(const x of [-10.21,-2.76,2.77,10.18]){
  const z=1.12;
  L.b(x,5.13,.273,.261,.81,.24,fixture);
  L.shape(new K.SphereGeometry(.168,10,7).scale(1,1.4,.52),grill,x,5.17,.409);
  L.r([x,5.34,.405],[x,5.60,1.12],.047,fixture,9);
  L.r([x,4.89,.405],[x,5.29,1.13],.039,fixture,9);
  for(const s of [-1,1]) scroll(L,x+s*.184,5.38,.817,s);
  L.cyl(x,5.51,z,.143,.082,.199,grill,10);
  L.cyl(x,5.34,z,.281,.108,.166,fixture,8);L.cyl(x,5.262,z,.281,.265,.061,grill,8);
  L.cyl(x,4.961,z,.236,.184,.524,glassLamp,8);
  L.cyl(x,4.693,z,.21,.223,.049,fixture,8);L.cyl(x,4.607,z,.207,.103,.121,fixture,8);
  L.cyl(x,4.51,z,.069,.053,.132,grill,8);L.shape(new K.SphereGeometry(.082,8,5),fixture,x,4.385,z);
  for(let i=0;i<8;i++){
   const a=i*PI/4+PI/8;
   L.r([x+.237*Math.cos(a),5.224,z+.237*Math.sin(a)],[x+.186*Math.cos(a),4.701,z+.186*Math.sin(a)],.022,fixture,7);
  }
 }
 for(const x of [-3.98,-1.56,1.56,3.98]){
  L.cyl(x,.763,7.03,.047,.061,1.361,fixture,9);
  L.cyl(x,.095,7.01,.100,.136,.158,fixture,12);
  L.shape(new K.SphereGeometry(.065,10,7),grill,x,1.49,7.03);
 }
 for(const x of [-1.15,1.15])L.r([x,.899,6.9],[x,2.277,3.379],.032,fixture,9);
 for(const x of [-1.15,1.15])for(let j=0;j<4;j++)L.r([x,.76+j*.36,6.88-j*.881],[x,.873+j*.384,6.88-j*.881],.022,fixture,7);
 const oldBronze=mat(0x44463b,.48,.49);
 oldBronze.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 bronzeP;').replace('#include <begin_vertex>','#include <begin_vertex>\nbronzeP=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 bronzeP;')
   .replace('#include <color_fragment>',`#include <color_fragment>
    float patina=max(.0,sin(bronzeP.x*13.+bronzeP.y*17.)*.52*sin(bronzeP.z*18.+bronzeP.y*13.5)+.42*sin(bronzeP.y*73.+bronzeP.z*43.));
    diffuseColor.rgb=mix(diffuseColor.rgb*1.14,vec3(.064,.103,.072),patina*.69);
   `);
 };
 oldBronze.customProgramCacheKey=()=> 'pratt-bronze';
 const sculptBase=finish(0xc4baaa,'stone',.84,{base:232,bump:.018});
 // The limestone chair and base, folded robes, palms and attributes are
 // independent shape studies of Bela Pratt's Art and Science, not people assets.
 function sculpture(at,science){
  const P=(xx,yy,zz)=>[at+xx,yy,8.59+zz];
  let sr=science?1:-1;
  const body=(x,y,z,w,H,d)=>{const m=new K.SphereGeometry(1,16,11);m.scale(w,H,d);L.shape(m,oldBronze,...P(x,y,z))};
  const Q=(x,y,z,w,H,d,m)=>L.b(...P(x,y,z),w,H,d,m);
  const rod=(a,b,r,m=oldBronze)=>L.r(P(...a),P(...b),r,m,9);
  const inscription=science?
   [['PASTEUR','CUVIER','HELMHOLTZ','HUMBOLDT'],['NEWTON','DARWIN','FRANKLIN','MORSE']]:
   [['PHIDIAS','PRAXITELES','MICHELANGELO','DONATELLO'],['RAPHAEL','TITIAN','REMBRANDT','VALASQUEZ']];
  Q(0,.181,0,3.54,.37,2.97,baseEdge);Q(0,.401,0,3.62,.09,3.05,sculptBase);
  Q(0,1.01,0,3.48,1.14,2.925,sculptBase);Q(0,1.61,-.13,3.52,.121,2.829,trim);
  Q(0,1.82,-.24,1.71,.431,1.72,baseEdge);
  for(const d of [-1,1]){
   Q(d*1.225,1.845,-.28,1.019,.32,1.83,sculptBase);
   Q(d*1.212,2.028,-.29,1.063,.109,1.855,trim);
   Q(d*1.22,1.13,.125,.843,.67,.819,sculptBase);
   for(let j=0;j<4;j++)L.text(inscription[d<0?0:1][j],at+d*1.108,1.306-j*.214,10.057,.846,.142,{font:'bold 78px Georgia',color:'#605747'});
  }
  L.text(science?'SCIENCE':'ART',at,.749,10.055,.845,.211,{font:'bold 80px Georgia',color:'#655949'});
  // Drapery rings with uneven vertical folds around hips, lap and knees.
  const rings=[
   [1.67,.61,.54,.45,-.07],
   [1.83,.67,.57,.53,-.11],
   [2.02,.63,.61,.47,.05],
   [2.255,.57,.58,.37,.09],
   [2.46,.48,.48,.31,.08],
   [2.61,.44,.29,.28,-.10],
   [2.79,.425,.275,.27,-.14],
   [3.03,.47,.257,.25,-.15],
   [3.206,.493,.245,.24,-.10],
   [3.342,.389,.205,.201,-.14],
   [3.404,.195,.179,.165,-.18]
  ];
  const N=32,pos=[],indices=[],u=[];
  for(let i=0;i<rings.length;i++){
   const [y,rx,rz,center,sx]=rings[i];
   for(let j=0;j<=N;j++){
    const a=j/N*Math.PI*2,sin=Math.sin(a),cos=Math.cos(a);
    const fold=(.05*Math.cos(a*11+i*.901)+.025*Math.sin(a*17-i*.652))*(.48+.54*cos*cos);
    pos.push((rx+fold)*cos+sr*sx,y,(rz+fold)*sin+center);
    u.push(j/N,i/(rings.length-1));
    if(i&&j){const k=i*(N+1)+j;indices.push(k-(N+2),k,k-(N+1),k-(N+2),k-1,k)}
   }
  }
  const g=new K.BufferGeometry();
  g.setAttribute('position',new K.Float32BufferAttribute(pos,3));g.setAttribute('uv',new K.Float32BufferAttribute(u,2));g.setIndex(indices);g.computeVertexNormals();L.shape(g,oldBronze,...P(0,0,0));
  body(sr*.15,1.766,.85,.23,.095,.365);body(-sr*.321,1.757,.86,.193,.098,.337);
  body(-sr*.185,3.421,.185,.138,.182,.128);body(-sr*.19,3.664,.168,.208,.28,.174);
  body(-sr*.19,3.801,.101,.207,.165,.157);body(-sr*.249,3.597,.285,.085,.176,.089);
  body(-sr*.197,3.726,.311,.089,.073,.082);
  body(-sr*.125,3.667,.309,.059,.029,.035);body(-sr*.271,3.667,.302,.055,.029,.034);
  for(const k of [-1,1])body(-sr*.185+k*.179,3.639,.139,.043,.088,.064);
  for(let j=0;j<13;j++){
   const a=.2+j*2.75/12;
   const x=-sr*.184+.204*Math.cos(a),z=.091+.153*Math.sin(a);
   rod([x,3.76,z],[x*.95,3.888,.121+.083*Math.sin(a)],.028);
  }
  body(-sr*.173,3.867,.027,.168,.118,.119);
  // A hand with fingers rests on the chair arm; the other supports the
  // astronomical globe or the painter's palette and brush.
  function sleeve(pts,radii){
   const N=14,V=[],uv=[],ind=[];
   const path=new K.CatmullRomCurve3(pts.map(p=>new K.Vector3(...p))),count=14;
   const F=path.computeFrenetFrames(count,false);
   for(let i=0;i<=count;i++){
    let t=i/count,n=(radii.length-1)*t,j=Math.floor(n),f=n-j;
    const r=radii[j]*(1-f)+(radii[j+1]??radii[j])*f,A=path.getPointAt(t),N0=F.normals[i],B0=F.binormals[i];
    for(let q=0;q<=N;q++){
     const theta=q/N*PI*2,s=r*(1+.04*sin(theta*7+t*14)+.033*sin(13*theta-19*t));
     const out=A.clone().addScaledVector(N0,Math.cos(theta)*s).addScaledVector(B0,Math.sin(theta)*s);
     V.push(...out.toArray());uv.push(q/N,t);
     if(i&&q){const k=i*(N+1)+q;ind.push(k-N-2,k-N-1,k,k-N-2,k,k-1)}
    }
   }
   const g=new K.BufferGeometry();g.setAttribute('position',new K.Float32BufferAttribute(V,3));g.setAttribute('uv',new K.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();
   L.shape(g,oldBronze,...P(0,0,0));
  }
  const sin=Math.sin;
  sleeve([[sr*.347,3.214,.275],[sr*.518,3.063,.251],[sr*.651,2.789,.355],[sr*.757,2.569,.627],[sr*.928,2.335,.904]],[.194,.168,.145,.113,.066]);
  body(sr*.956,2.319,.935,.104,.057,.128);
  for(let j=0;j<4;j++)rod([sr*(.907+j*.035),2.328,.938],[sr*(.902+j*.036),2.293,1.048-j*.017],.019);
  sleeve([[-sr*.357,3.216,.259],[-sr*.542,3.031,.263],[-sr*.711,2.734,.479],[-sr*.867,2.868,.669],[-sr*.938,3.019,.826]],[.194,.151,.148,.096,.06]);
  body(-sr*.959,3.03,.853,.108,.055,.10);
  for(let j=0;j<4;j++)rod([-sr*(.918+j*.032),3.03,.857],[-sr*(.929+j*.032),3.066,.934-j*.018],.017);
  if(science){
   body(-sr*.962,3.225,.872,.184,.184,.184);
   for(const a of [0,PI/5,-PI/5]){
    const arc=[];
    for(let i=0;i<=20;i++){const t=i*PI*2/20;arc.push([-sr*.962+.188*Math.cos(t),3.225+Math.sin(t)*.186*Math.sin(a),.872+Math.sin(t)*.188*Math.cos(a)])}
    for(let i=1;i<arc.length;i++)rod(arc[i-1],arc[i],.012,grill);
   }
  }else{
   body(-sr*.951,3.095,.896,.126,.034,.196);
   rod([-sr*.872,3.107,.817],[-sr*1.121,3.299,1.011],.026,grill);
   body(-sr*1.122,3.3,1.012,.04,.044,.038);
  }
 }
 sculpture(-13.38,true);sculpture(13.38,false);
 // Adjacent 1972 wing. Fine exterior stone fins and elevation depth distinguish it.
 const J=facade(-77,0,3.6,PI+.056);
 J.b(0,11.5,-34,73.4,23,68.1,gran);J.b(0,24.04,-33,72.7,1.9,67.6,trim);
 for(let bay=0;bay<9;bay++){
  const x=(bay-4)*7.63;
  J.b(x,10.4,-.41,6.72,18.8,.44,windowMat);
  for(let floor=0;floor<4;floor++){
   J.b(x,3.9+floor*4.23,.064,6.92,.44,.12,trim);
   for(let y=0;y<4;y++)J.b(x-2.7+y*1.79,2.74+floor*4.24,.018,.11,3.54,.09,windowWood);
  }
  J.b(x-3.6,10.5,.35,.67,19.56,1.47,gran);J.b(x,21.4,.365,7.71,1.37,1.48,gran);
 }
 J.b(0,1.78,.11,24.9,3.51,.137,windowGlow);
 J.b(0,4.38,.78,33.5,.255,2.33,copper);
 J.text('BOSTON PUBLIC LIBRARY',0,4.74,.45,25.9,.68,{font:'bold 67px Arial',color:'#4c3f31'});

 // Trinity: cruciform volume and pyramidal crossing tower. Sandstone blocks,
 // carved lintels, portal arches, clay roof shingles, and a dark west narthex.
 const T=facade(174.1,0,65.25,-PI/2-.048);
 const flatR=(x,yy,z,w,d,bottom,m)=>T.b(x,yy/2+bottom,z,w,yy,d,m);
 // Pull the structural core back from the public portico. Each recess
 // has an actual volume of 4 m between the stone face and the oak doors.
 flatR(0,14.6,-24.4,30,39.18,0,stone[2]);flatR(0,16.8,-24.3,24.05,38.37,0,stone[1]);
 T.b(0,11.4,-1.92,29.7,6.44,4.82,ashlar);
 flatR(-.44,16.8,-26.2,38.1,22.7,0,stone[4]);
 roofShape(T,28.6,38.68,15.8,6.08,tile,0,-22.64);
 const tran=facade(202.52,0,65.96,-.048);
 roofShape(tran,22.2,39.44,16.8,7.54,tile,0,.45);
 // The north arm is prominent from Boylston and the fountain. The
 // structural shell must not cover its stringcourses, windows or masonry
 // gable. Continue the same details around the west-facing short returns.
 const North=facade(201.12,0,46.61,PI-.051);
 const South=facade(199.58,0,85.35,-.051);
 const WestNorth=facade(188.33,0,48.72,-PI/2-.051);
 const WestSouth=facade(186.47,0,82.99,-PI/2-.051);
 const placeNorth=(A,wing)=>{
  A.b(0,8.37,-.088,22.86,16.72,.18,ashlar);
  materialBrick(A,-11.3,11.3,0,3.03,-.031,stone,210+(wing?3:0),.51);
  gableFace(A,0,16.64,-.008,22.85,7.31,ashlar,.18);
  for(const y of [.44,1.27,2.58,5.43,11.41,14.29,15.73,16.55]){
   const d=y===16.55?.684:y===11.41?.45:.265;
   A.b(0,y,.083,22.92,y===11.41?.292:.191,d,portal);
   A.b(0,y+.091,.117,22.97,.063,d+.11,pink);
  }
  for(const x of [-10.45,-6.45,6.45,10.45]){
   const ww=Math.abs(x)>8?.81:.58;
   A.b(x,4.32,.41,ww+.21,8.65,.874,ashlar);
   A.b(x,11.82,.365,ww,7.10,.766,ashlar);
   A.b(x,8.53,.47,ww+.249,.308,.944,portal);
   A.b(x,15.36,.443,ww+.19,.254,.893,pink);
   A.b(x,.73,.59,ww+.386,1.46,1.122,base);
  }
  for(let j=0;j<5;j++){
   const x=(j-2)*2.66;
   archWindow(A,x,6.29,.206,j===2?2.23:1.88,j===2?5.18:4.33,windowGlow,.382,2);
   if(j<4)A.cyl(x+1.31,9.035,.424,.089,.119,5.,pink,10);
  }
  for(const side of [-1,1]){
   archWindow(A,side*8.47,4.1,.218,1.02,2.71,windowMat,.278,2);
   archWindow(A,side*8.55,9.26,.216,1.07,2.42,windowGlow,.247,2);
   A.r([side*11.53,16.46,.287],[0,24.22,.287],.197,portal,8);
   A.r([side*11.21,16.48,.385],[0,24.02,.385],.075,pink,7);
   for(let j=1;j<=11;j++){
    const x=side*(11.1-j*.95),y=16.48+j*.654;
    A.b(x,y-.21,.301,.252,.345,.337,portal,side*.59);
   }
  }
  A.b(0,17.02,.238,21.89,.204,.37,portal);
  for(let i=0;i<31;i++)A.b((i-15)*.688,16.759,.294,.26,.33,.411,pink);
  medallion(A,0,19.37,.214,1.69,portal,windowGlow,12);
  medallion(A,-3.47,18.51,.221,.312,pink,stone[3],8);
  medallion(A,3.47,18.51,.221,.312,pink,stone[3],8);
  A.r([0,24.,.259],[0,25.3,.259],.088,bronze,7);
  A.r([-.402,24.74,.259],[.402,24.74,.259],.057,bronze,7);
 };
 placeNorth(North,true);placeNorth(South,false);
 for(const [n,A] of [[0,WestNorth],[1,WestSouth]]){
  A.b(0,8.25,.043,6.94,16.51,.176,ashlar);
  materialBrick(A,-3.43,3.43,0,3.14,.15,stone,220+n,.57);
  for(const y of [1.34,2.68,4.98,9.42,12.27,14.83,16.3]){
   A.b(0,y,.174,7.04,.183,.43,portal);
   A.b(0,y+.105,.204,7.11,.061,.49,pink);
  }
  archWindow(A,-1.43,5.32,.262,1.36,3.25,windowMat,.27,2);
  archWindow(A,1.06,5.32,.262,1.26,3.25,windowGlow,.27,2);
  for(let i=0;i<8;i++)archWindow(A,(i-3.5)*.77,12.4,.255,.43,1.21,windowMat,.12,2);
  for(let i=0;i<11;i++)A.b((i-5)*.58,16.06,.303,.192,.265,.417,portal);
 }
 flatR(0,18,-28.3,17.9,17.75,0,stone[2]);
 T.b(0,.285,-1.24,28.5,.48,7.24,base);
 for(const A of [facade(191.4,0,50.2,PI+.065),facade(192.5,0,81,.042)]){
  A.b(0,1.12,0,38.8,2.3,.29,base);A.b(0,12.67,0,38.7,11.65,.18,ashlar);
  for(let j=-3;j<=3;j++){
   const x=j*5.15;
   A.b(x,3.82,.221,4.78,6.64,.34,ashlar);
   for(const b of [-1,1]){
    A.b(x+b*1.95,4.21,.401,.326,8.34,.591,ashlar);
    A.b(x+b*1.95,7.57,.49,.39,.19,.66,portal);
    A.b(x+b*1.95,3.98,.465,.41,.19,.664,portal);
   }
   archWindow(A,x,3.85,.446,1.95,4.65,windowMat,.35,2);
   A.b(x,10.45,.19,4.98,.37,.33,portal);A.b(x,11.07,.24,4.92,.14,.39,pink);
   for(let p=-2;p<=2;p++)A.b(x+p*.804,13.86,.27,.149,2.67,.36,portal);
   for(let p=-2;p<=2;p++)archWindow(A,x+p*.81,13,.42,.55,.90,windowGlow,.18,2);
  }
  materialBrick(A,-19.05,19.05,0,3.75,.04,stone,555,.56);
  A.b(0,7.25,.215,39, .185,.24,portal);A.b(0,15.02,.21,39,.224,.3,portal);
  A.b(0,15.31,.258,39,.164,.567,pink);
  for(let i=0;i<79;i++)A.b((i-39)*.481,15.18,.494,.198,.181,.387,portal);
 }
 // In the August west elevation the two nave turrets rise well above
 // the sculpture on the porch. Their ashlar and long slate cones are
 // quite different from the wide, red crossing pyramid set back behind.
 const spireSlate=finish(0x715d50,'brick',.94,{base:219,bump:.024});
 const richRoof=finish(0x874d3c,'brick',.79,{base:224,bump:.019});
 const darkPink=finish(0x9c6b58,'ashlar',1.8,{base:224,bump:.019});
 for(const side of [-1,1]){
  const x=side*12.32,alt=side>0?-.12:.07;
  const Q=facade(...T.p(x,0,1.02),-PI/2-.048);
  Q.b(0,10.99,-1.19,4.98,21.98,5.32,ashlar);
  materialBrick(Q,-2.42,2.42,0,21.77,1.46,stone,36+side,.469);
  for(const yy of [2.06,5.74,9.64,13.74,18.73,21.58]){
   Q.b(0,yy,-1.19,5.23,.274,5.61,portal);
   Q.b(0,yy+.155,-1.14,5.34,.083,5.67,pink);
  }
  for(const yy of [10.74,16.05])archWindow(Q,0,yy,1.57,1.49,2.17,windowGlow,.24,2);
  for(const u of [-1.12,1.12])archWindow(Q,u,2.61,1.57,.665,1.48,windowMat,.18,2);
  for(let j=-2;j<=2;j++)archWindow(Q,j*.88,19.53,1.59,.595,1.36,windowMat,.22,2);
  Q.cyl(0,22.28,-1.19,2.44,2.79,1.15,ashlar,8);
  Q.cyl(0,26.45+alt*.5,-1.19,.046,2.48,7.92+alt,spireSlate,8);
  for(const k of [-1,1])Q.r([k*1.87,22.91,.54],[k*.06,30.54+alt,-1.16],.059,pink,6);
  Q.cyl(0,30.62+alt,-1.19,.082,.11,.58,bronze,9);
  Q.shape(new K.SphereGeometry(.132,10,6),bronze,0,30.95+alt,-1.19);
  for(let i=0;i<12;i++)Q.b(-2.40+i*.436,21.35,1.63,.20,.29,.34,portal);
 }
 // The raised nave gallery is a recessed, independent tier above the
 // nineteenth-century porch rather than a cornice pressed into its roof.
 const riseFront=facade(...T.p(0,0,.288),-PI/2-.048);
 riseFront.b(0,16.43,-.229,25.1,11.18,.876,ashlar);
 // Chevron-patterned shingles in the apron under the gallery lintel.
 for(let j=0;j<51;j++){
  const x=(j-25)*.458;
  for(let y=0;y<3;y++)riseFront.b(x+(y%2)*.223,21.782+y*.201,.379,.206,.194,.089,(j+y)%3?darkPink:pink);
 }
 for(const [y,W,HH,d] of [[11.11,24.97,.39,.51],[12.84,24.81,.192,.39],[14.41,24.82,.215,.46],[20.65,24.81,.268,.61],[21.0,24.86,.141,.64],[21.49,25.3,.38,.83],[21.84,25.44,.281,.91],[22.02,25.32,.145,.84]]){
  riseFront.b(0,y,.239,W,HH,d,y>21.3?portal:pink);
 }
 for(let n=-3;n<=3;n++){
  const x=n*3.32,w=Math.abs(n)===3?1.94:2.18;
  riseFront.b(x,16.57,.17,3.19,7.199,.243,darkPink);
  archWindow(riseFront,x,12.98,.329,w,5.028,Math.abs(n)%2?windowMat:windowGlow,.383,2);
  // Salmon sandstone, light quoins and dark voussoirs alternate around
  // the high openings. The stripe continues across the side of the jamb.
  for(let j=0;j<13;j++){
   const h=13.06+j*.379, q=j%4===1?trim:j%4===2?darkPink:portal;
   for(const m of [-1,1])riseFront.b(x+m*(w*.5+.199),h,.516,.259,.352,.367,q);
  }
  for(let i=0;i<15;i++){
   const a=i*PI/15,b=(i+1)*PI/15;
   ring(riseFront,x,18.008,.542,w*.5+.119,w*.5+.369,a+.012,b-.012,.213,i%3===0?trim:i%3===1?darkPink:portal,3);
  }

  for(const z of [-1,1]){
   riseFront.cyl(x+z*1.16,16.101,.567,.075,.121,5.65,pink,10);
   riseFront.b(x+z*1.18,18.985,.602,.288,.226,.416,pink);
  }
  const m=n%2?pink:portal;
  for(let q=0;q<5;q++)riseFront.b(x+(q-2)*.549,20.903,.603,.251,.36,.276,m);
 }
 for(let i=0;i<46;i++){
  const x=(i-22.5)*.53;riseFront.b(x,21.37,.589,.215,.315,.447,i%3?portal:pink);
 }
 // Short stone strips and little scroll panels break up the frieze
 // between the narthex roofs and the elevated arcade.
 const frieze=facade(...T.p(0,0,.594),-PI/2-.048);
 for(const [y,H,d,m] of [[10.82,.22,.289,portal],[11.17,.126,.263,trim],[11.43,.158,.279,portal],[11.84,.108,.244,pink],[12.08,.074,.21,sill]]){
  frieze.b(0,y,.343,23.8,H,d,m);
 }
 for(let j=0;j<18;j++){
  const x=(j-8.5)*1.234;
  frieze.b(x,11.57,.431,1.014,.54,.153,darkPink);
  frieze.b(x,11.57,.531,.876,.399,.105,ashlar);
  if(j%3===1)medallion(frieze,x,11.57,.598,.157,pink,portal,7);
 }
 // Shadowed round-headed walk just under the tall windows. The
 // openings read first as dark holes with individually raised masonry
 // arches and striped piers, then as stonework at closer range.
 const coffee=mat(0x251d18,.88),portStone=finish(0xa3735d,'ashlar',2.4,{base:229,bump:.012});
 const A0=facade(...T.p(0,0,.878),-PI/2-.048);
 A0.b(0,10.587,-.161,24.22,2.7,.277,portStone);
 A0.b(0,9.218,.199,24.235,.206,.594,sill);
 A0.b(0,11.982,.252,24.26,.187,.651,portal);
 A0.b(0,12.127,.233,24.29,.105,.557,pink);
 for(let i=0;i<14;i++){
  const x=(i-6.5)*1.583,w=1.161,y=9.335,h=1.373;
  arch(A0,x,y,-.005,w,h,.15,coffee);
  arch(A0,x,y+.10,.144,w*.7,h*.87,.092,dark);
  jamb(A0,x,y,.183,w,h,.096,.253,portal);
  for(let j=0;j<9;j++){
   const a=j*PI/9,b=(j+1)*PI/9;
   ring(A0,x,y+h,.294,w*.5+.092,w*.5+.256,a+.013,b-.013,.164,j%3===1?trim:j%3===2?portal:darkPink,2);
  }
  A0.cyl(x-.69,10.026,.442,.068,.102,1.47,pink,9);
  A0.cyl(x+.69,10.026,.442,.068,.102,1.47,pink,9);
  for(const m of [-1,1]){
   A0.b(x+m*.68,9.441,.39,.192,.233,.339,trim);
   A0.b(x+m*.681,10.822,.41,.224,.233,.342,trim);
   A0.b(x+m*.732,11.08,.38,.195,.127,.262,portal);
  }
 }
 // Porch: three distinct shallow gables, raised center and carved tympana.
 // The taller gallery remains visible behind the porch from the park.
 // Three real holes in the porch face rather than painted black arch
 // panels laid over a solid wall. Softer bounced stone and dark wood are
 // progressively visible as the player approaches an oblique angle.
 const Lpanel=finish(0x79634f,'ashlar',1.47,{base:218,bump:.014}),
  throat=finish(0x92765c,'ashlar',2.65,{base:223,bump:.022}),
  jambShade=finish(0x756456,'stone',1.12,{base:211,bump:.018}),
  innerOak=mat(0x45362a,.68,.08),innerPanel=mat(0x6a5037,.64,.12),
  bronzeTrim=mat(0x696253,.58,.52);
 const archDoors=[{x:-7.1,w:4.21,sp:3.43},{x:0,w:5.35,sp:4.02},{x:7.1,w:4.21,sp:3.43}];
 const spandrel=new K.Shape();
 spandrel.moveTo(-11.82,0);spandrel.lineTo(11.82,0);spandrel.lineTo(11.82,9.599);spandrel.lineTo(-11.82,9.599);spandrel.closePath();
 for(const {x,w,sp}of archDoors){
  const q=new K.Path(),r=w*.467;
  q.moveTo(x-r,.368);q.lineTo(x+r,.368);q.lineTo(x+r,.368+sp);
  for(let j=1;j<=24;j++){
   const a=j/24*PI;
   q.lineTo(x+r*Math.cos(a),.368+sp+r*Math.sin(a));
  }
  q.closePath();spandrel.holes.push(q);
 }
 T.shape(new K.ExtrudeGeometry(spandrel,{depth:.677,bevelEnabled:false,steps:1,curveSegments:12}),ashlar,0,0,-.17);
 const recessVoids=new K.Shape();
 recessVoids.moveTo(-12,0);recessVoids.lineTo(12,0);recessVoids.lineTo(12,8.09);recessVoids.lineTo(-12,8.09);recessVoids.closePath();
 for(const {x,w,sp}of archDoors){
  const r=w*.456,Q=new K.Path();
  Q.moveTo(x-r,.384);Q.lineTo(x+r,.384);Q.lineTo(x+r,.384+sp);
  for(let j=1;j<=24;j++){const a=j/24*PI;Q.lineTo(x+r*Math.cos(a),.384+sp+r*Math.sin(a))}
  Q.closePath();recessVoids.holes.push(Q);
 }
 T.shape(new K.ExtrudeGeometry(recessVoids,{depth:3.82,bevelEnabled:false,steps:1,curveSegments:12}),Lpanel,0,0,-3.872);
 const vestibuleDoor=(x,w,sp)=>{
  arch(T,x,.427,-4.051,w-.244,sp-.127,.123,throat);
  const half=w*.344,dw=half-.057;
  const yTop=Math.min(3.94,sp+.097);
  T.b(x,1.914,-3.942,half*2.18,3.01,.199,innerOak);
  for(const sign of [-1,1]){
   const xx=x+sign*half*.51;
   T.b(xx,.466+(yTop-.466)*.5,-3.821,dw,yTop-.466,.108,innerOak);
   for(const x0 of [-1,1])T.b(xx+x0*dw*.438,1.979,-3.735,.083,2.84,.089,innerPanel);
   for(let k=0;k<3;k++){
    const y=1.109+k*.861;
    T.b(xx,y,-3.772,dw-.238,.594,.077,innerPanel);
    T.b(xx,y,-3.716,dw-.302,.497,.063,innerOak);
    T.b(xx,y-.224,-3.75,dw-.23,.041,.081,bronzeTrim);
   }
   T.r([x+sign*.131,1.604,-3.678],[x+sign*.131,1.914,-3.678],.036,bronzeTrim,8);
  }
  // The Galilee porch stays open. Its visible iron is on the inner
  // oak doors, which sit under curved sandstone vault courses.
  for(const d of [-1,1]){
   const doorX=x+d*half*.51;
   for(const y of [.986,1.852,2.731]){
    T.b(doorX+d*dw*.046,y,-3.669,dw*.74,.034,.046,bronzeTrim);
    T.b(doorX-d*dw*.294,y,-3.635,.081,.15,.047,bronzeTrim);
   }
  }
  const r=(w-.31)*.5,spring=.377+sp;
  for(let i=0;i<5;i++){
   const z=-3.623+i*.67;
   ring(T,x,spring,z,r-.031,r+.097,0,PI,.092,i%2?portal:throat,19);
  }
  T.b(x,yTop+.053,-3.78,(w-.26)*.94,.108,.287,portal);
  for(const dx of [-1,1]){
   T.b(x+dx*w*.4635,.53,-2.0,.117,.163,3.7,jambShade);
   T.b(x+dx*w*.454,.613,-1.91,.083,.072,3.49,sill);
   for(let h=0;h<5;h++){
    const y=.979+h*.509;
    T.b(x+dx*w*.464,y,-1.95,.091,.026,3.62,jambShade);
   }
  }
  for(let i=0;i<8;i++){
   const z=.444-i*.526;
   T.b(x,.471,z,w*.873,.034,.523,i%2?throat:stairStone);
   for(let k=-2;k<=2;k++)T.b(x+k*w*.186,.492,z,.014,.007,.492,base);
  }
 };
 for(const x of [-7.1,0,7.1]){
  const center=x===0,w=center?5.35:4.21,r=w*.5,ys=.38,sp=center?4.02:3.43,peak=ys+sp+r;
  vestibuleDoor(x,w,sp);
  // Each portal has its own deep, progressively narrower stone reveal.
  // Walls inside run dark independently of the sun on the outer masonry.
  for(let j=0;j<4;j++){
   const z=.69+j*.418,w2=w-.481+j*.172,depth=.322,m=j===0?gutter:j===1?darkPink:j===2?portal:pink;
   jamb(T,x,ys+.019,z,w2,sp,.179,depth,m);
   for(const q of [-1,1])T.b(x+q*(w2*.5+.134),ys+.189,z+.141,.31,.351,.471,m);
  }
  const frameZ=1.431;
  for(let i=0;i<17;i++)ring(T,x,ys+sp,frameZ,r,r+.504,i*PI/17+.012,(i+1)*PI/17-.012,.58,stone[(i+6)%stone.length]);
  for(let r=0;r<3;r++)jamb(T,x,ys,frameZ+r*.158,w-.09+r*.125,sp+.005,.106,.56-r*.091,r%2?pink:portal);
  const d0=w*.505+.132;
  for(const j of [-1,1]){
   for(const tip of [0,.152])T.cyl(x+j*(d0+tip),ys+sp*.51,1.52+tip*.88,.088,.122,sp*.98,pink,10);
   T.b(x+j*d0,ys+.163,1.648,.46,.304,.57,portal);
   T.b(x+j*d0,ys+sp-.023,1.585,.507,.321,.642,pink);
  }
  const gy=peak+.15,gw=w+1.47,gh=center?2.295:1.661;
  gableFace(T,x,gy,.93,gw,gh,ashlar,.238);
  for(const dir of [-1,1]){
   T.r([x+dir*gw*.52,gy-.03,1.341],[x,gy+gh+.12,1.341],.137,portal,8);
   T.r([x+dir*gw*.503,gy+.09,1.444],[x,gy+gh+.025,1.444],.067,pink,7);
  }
  if(center)medallion(T,x,gy+.85,1.26,.733,pink,portal,11);
  else medallion(T,x,gy+.649,1.25,.393,trim,portal,8);
  for(let step=0;step<3;step++)T.b(x,.073+step*.133,2.88-step*.28,w+.62,.145,1.06,base);
 }
 for(const x of [-10.43,-3.56,3.56,10.43]){
  T.b(x,3.92,.404,.332,7.46,.78,portal);
  T.b(x,4.06,1.539,.354,.187,.465,pink);
  T.b(x,1.07,1.312,.411,1.075,.656,ashlar);
 }
 // The Galilee porch has freestanding columns, carved sandstone, and
 // small statuary above the capitals.
 const carve=finish(0xb79576,'stone',.51,{base:221,bump:.018});
 for(const x of [-10.47,-3.92,3.92,10.47]){
  T.b(x,.684,1.933,1.48,.35,.644,portal);
  T.b(x,.903,1.981,1.53,.102,.721,trim);
  for(const dx of [-.516,0,.516]){
   const xx=x+dx,z=2.038;
   T.cyl(xx,.984,z,.152,.2,.132,carve,10);
   T.cyl(xx,2.151,z,.136,.152,2.306,pink,14);
   T.cyl(xx,3.289,z,.203,.151,.199,carve,9);
   T.b(xx,3.443,z,.326,.134,.361,trim);
   for(const e of [-1,1])T.shape(new K.SphereGeometry(.072,7,4).scale(.86,1.46,.81),carve,xx+e*.118,3.351,z+.131);
  }
  T.b(x,3.56,2.022,1.59,.14,.528,carve);
  T.b(x,3.827,1.974,1.49,.395,.481,portal);
  for(let j=-4;j<=4;j++){
   const xx=x+j*.152,variation=(j%3+3)%3,sy=3.806+(variation-1)*.028;
   T.shape(new K.SphereGeometry(.1,7,5).scale(.48,1.47,.43),carve,xx,sy,2.242);
   T.shape(new K.SphereGeometry(.044,7,4).scale(.91,1.17,.69),trim,xx+.009,sy+.144,2.272);
  }
  T.b(x,4.064,2.026,1.575,.115,.507,trim);
  if(quality!=='low'){
   const xx=x+.253,z=2.11;
   T.b(xx,4.19,z,.402,.176,.34,carve);
   T.shape(new K.SphereGeometry(.42,11,7).scale(.43,1.20,.25),carve,xx,4.746,z);
   T.shape(new K.SphereGeometry(.11,11,7).scale(.86,1.19,.88),trim,xx-.012,5.282,z+.047);
   T.r([xx-.129,4.944,z+.061],[xx-.089,4.651,z+.141],.047,carve,7);
   T.r([xx+.138,4.929,z+.054],[xx+.034,4.801,z+.155],.051,carve,7);
   T.b(xx+.017,4.822,z+.169,.154,.176,.041,portal);
   for(let i=0;i<5;i++)T.r([xx+(i-2)*.045,4.341,z+.086],[xx+(i-2)*.042,4.834,z+.102],.015,trim,6);
  }
 }
 // True square crossing roof: a steep clay-tile pyramid starting on a
 // stone cornice. The west dormer and top of the arcade are visible
 // under the slope in the August compass-matched photograph.
 const C=facade(200.75,0,67.23,-PI/2-.049);
 C.b(0,19.78,0,19.53,39.56,19.13,ashlar);
 C.b(0,39.65,0,20.08,1.01,19.61,portal);
 const g=new K.CylinderGeometry(.038,13.87,13.69,4,1);g.rotateY(PI/4);C.shape(g,richRoof,0,47.0,0);
 for(const u of [-1,1])for(const v of [-1,1])C.r([u*9.833,40.135,v*9.83],[u*.042,53.86,v*.044],.135,spireSlate,8);
 C.cyl(0,53.94,0,.15,.426,.535,pink,10);
 C.r([0,54.12,0],[0,55.0,0],.071,bronze,8);C.r([-.342,54.64,0],[.342,54.64,0],.053,bronze,8);
 for(const a of [0,PI/2,PI,-PI/2]){
  const bearing=-PI/2-.049+a;
  const S=facade(200.75+Math.sin(bearing)*9.535,0,67.23+Math.cos(bearing)*9.535,bearing);
  materialBrick(S,-9.45,9.45,22.5,39.52,0,stone,58+a,.58);
  for(const y of [24.52,27.08,29.17,34.24,37.34,38.63,39.57]){
    S.b(0,y,.214,19.49,.228,.44,y===34.24?pink:portal);
    if(y>38)S.b(0,y+.14,.267,19.6,.083,.533,pink);
  }
  for(let n=-2;n<=2;n++){
   const x=n*3.1;
   archWindow(S,x,29.23,.272,1.77,3.419,windowMat,.245,2);
   archWindow(S,x,34.58,.301,1.69,2.23,windowGlow,.227,2);
   for(const j of [-1,1])S.cyl(x+j*1.107,32.89,.394,.101,.123,6.91,pink,10);
  }
  for(let i=0;i<24;i++)S.b((i-11.5)*.804,39.2,.29,.271,.39,.489,pink);
  const x0=200.75+Math.sin(bearing)*8.76,z0=67.23+Math.cos(bearing)*8.76;
  const D=facade(x0,0,z0,bearing);
  D.b(0,41.21,-.083,5.31,3.556,1.87,darkPink);
  gableFace(D,0,42.98,.776,5.59,4.168,portal,.391);
  gableFace(D,0,43.11,1.185,5.23,3.72,ashlar,.094);
  for(const m of [-1,1])D.r([m*2.81,42.98,1.41],[0,47.24,1.41],.119,spireSlate,7);
  for(const x of [-1.46,0,1.46])archWindow(D,x,42,.886,.823,1.64,windowMat,.123,2);
  medallion(D,0,45.303,1.36,.45,pink,portal,8);
 }
 for(const a of [-1,1])for(const b of [-1,1]){
  const x=a*9.11,z=b*9.14;
  C.cyl(x,36.02,z,1.17,1.27,8.94,portal,10);
  C.cyl(x,40.402,z,1.288,1.284,.386,pink,10);
  C.cyl(x,41.96,z,.046,1.32,2.828,spireSlate,10);
  for(const y of [32.02,33.01,38.51,39.02])C.cyl(x,y,z,1.36,1.36,.132,pink,10);
  C.cyl(x,43.54,z,.077,.12,.43,bronze,9);
 }
 // Parish house, apse and lawn-side portal.
 const East=facade(223.2,0,66.6,PI/2-.049);
 East.cyl(0,5.46,.083,7.08,7.08,10.91,stone[3],14);
 East.cyl(0,12.13,.08,.15,7.53,4.07,tile,14);
 for(let i=-2;i<=2;i++){const a=i*.445, u=223.2+Math.cos(a)*7.095,v=66.6+Math.sin(a)*7.095;
  const A=facade(u,0,v,PI/2-a);archWindow(A,0,4.3,.195,1.94,4,windowGlow,.22,2)}
 const Parish=facade(228.2,0,24.76,PI-.051);
 Parish.b(0,7.17,-8.85,20.51,14.35,17.70,ashlar);roofShape(Parish,21.26,18.44,14.28,4.9,tile,0,-8.85);
 for(const [u,v,width,heading,wid]of [[228.2,24.74,20.57,PI-.051,0],[237.99,34.2,17.53,PI/2-.051,1],[217.6,33.077,17.53,-PI/2-.051,1]]){
  const A=facade(u,0,v,heading);
  A.b(0,.44,0,wid===1?17.9:20.59,.89,.33,base);
  for(const z of [1.12,5.8,10.14,13.73,14.12]){
   A.b(0,z,.175,wid===1?17.9:20.6,.187,.463,portal);
   A.b(0,z+.12,.218,wid===1?17.9:20.6,.054,.481,pink);
  }
  materialBrick(A,-8.35,8.35,0,2.56,.219,stone,286+wid,.52);
  for(let j=-2;j<=2;j++){
   for(const y of [1.7,7.26])archWindow(A,j*3.57,y,.256,wid?1.63:1.94,2.18,windowGlow,.24,2);
   for(let l=0;l<4;l++)A.b(j*3.57+(l-1.5)*.694,13.708,.411,.188,.233,.397,portal);
  }
  if(!wid){gableFace(A,0,14.12,-.01,20.6,4.94,ashlar,.138);medallion(A,0,15.89,.239,.864,portal,windowMat,9)}
 }
 oldSouthChurch({K,facade,finish,mat,materialBrick,medallion,gableFace,ring,roofShape,quality});

 // 200 Clarendon: the municipal glass parallelogram with its deep incised
 // vertical slots, 244.4 m (800 ft). Angular reflections computed from view
 // direction and local building envelopes, not a photo or painted decal.
 const th={value:0},night={value:0},wet={value:0},towerSun={value:new K.Vector3(.34,.63,.46).normalize()};
 const verts=[[160.7,106.6],[172.2,107.2],[174.6,112.8],[178.6,107.5],[196.5,108.5],[231.4,189.5],[219.9,189],[217.4,183.6],[213.8,188.5],[195.6,187.7]];
 const heights=[.1,244.1];
 for(let i=0;i<verts.length;i++){
  const A=verts[i],B=verts[(i+1)%verts.length],dx=B[0]-A[0],dz=B[1]-A[1],W=Math.hypot(dx,dz);
  const localA=Math.atan2(-dz,dx),unit=[-dz/W,dx/W];
  const normal=[cfix(unit[0],unit[1])[0],cfix(unit[0],unit[1])[1]];
  const towerMat=new K.ShaderMaterial({side:K.DoubleSide,uniforms:{copleyDay:th,copleyNight:night,copleyRain:wet,copleyInverse,towerSun,W:{value:W},face:{value:i},nrm:{value:new K.Vector3(normal[0],0,normal[1])}},
   vertexShader:`varying vec2 vUv; varying vec3 wp; uniform mat4 copleyInverse;
    void main(){vUv=uv; vec4 world=modelMatrix*vec4(position,1.); wp=(copleyInverse*world).xyz; gl_Position=projectionMatrix*viewMatrix*world;}`,
   fragmentShader:`uniform float copleyDay,copleyNight,copleyRain,W; uniform mat4 copleyInverse; uniform int face; uniform vec3 nrm,towerSun; varying vec2 vUv; varying vec3 wp;
    float hash(vec2 f){return fract(sin(dot(f,vec2(12.9898,78.233)))*43758.5453);}
    float boxT(vec3 O,vec3 inv,vec3 lo,vec3 hi){
     vec3 a=(lo-O)*inv,b=(hi-O)*inv;
     vec3 I=min(a,b),J=max(a,b);float En=max(max(I.x,I.y),I.z),Ex=min(min(J.x,J.y),J.z);return Ex>=max(En,0.)&&En>0.?En:1e5;
    }
    // Ray hits carry both contour and local facade coordinates. The
    // building masses and envelope windows have independent depths, so
    // their apparent offsets change as the player's camera walks.
    void facadeHit(vec3 O,vec3 D,vec3 inv,vec3 lo,vec3 hi,int style,inout float dist,inout vec4 hit){
     float t=boxT(O,inv,lo,hi);
     if(t>=dist)return;
     vec3 Q=O+t*D;
     vec3 edge=min(abs(Q-lo),abs(Q-hi));
     hit=vec4(Q.x,Q.y,Q.z,float(style)+.21*float(edge.x<edge.z));
     dist=t;
    }
    float stoneWindow(vec2 uv,float width,float height,float rounding){
     vec2 f=fract(uv)-.5;vec2 d=abs(f);
     float h=abs(f.x)*rounding;
     float inside=(1.-smoothstep(width-.027,width+.021,d.x))
      *(1.-smoothstep(height-.024,height+.023,d.y+max(0.,f.y)*h*.573));
     float bar=(1.-smoothstep(.014,.034,d.x))*.44;
     return inside*(1.-bar)*(1.-.37*(1.-smoothstep(.011,.026,abs(.101-f.y))));
    }
    vec3 detailedReflection(vec4 h,float distance,vec3 fallback){
      int type=int(h.w);vec3 Q=h.xyz;float x=fract(h.w)>.1?Q.z:Q.x;
      float f=pow(clamp(1.-distance/465.,0.,1.),.67);
      vec3 stone,glass;vec2 uv;float width,height,rounding;
      if(type==1){
       stone=vec3(.263,.245,.209);glass=vec3(.035,.060,.073);
       uv=vec2(x/5.174,Q.y/7.26+.528);width=.339;height=.386;rounding=.573;
      }else if(type==2){
       stone=vec3(.229,.144,.108);glass=vec3(.044,.061,.076);
       uv=vec2(x/3.663,Q.y/4.82+.193);width=.299;height=.374;rounding=.818;
      }else if(type==3){
       stone=vec3(.224,.188,.157);glass=vec3(.040,.066,.089);
       uv=vec2(x/2.628,Q.y/3.941+.34);width=.311;height=.331;rounding=.129;
      }else if(type==4){
       stone=vec3(.226,.202,.164);glass=vec3(.028,.041,.057);
       uv=vec2(x/4.581,Q.y/4.052+.49);width=.248;height=.352;rounding=.36;
      }else{
       stone=vec3(.197,.165,.151);glass=vec3(.042,.060,.078);
       uv=vec2(x/3.326+.36,Q.y/3.81);width=.269;height=.292;rounding=.218;
      }
      float band=1.-smoothstep(.018,.037,abs(fract(uv.y)-.094));
      float bump=(hash(floor(vec2(x,Q.y)*.792))-.5)*.048;
      float win=stoneWindow(uv,width,height,rounding);
      float ao=.64+.36*smoothstep(0.,11.7,Q.y);
      vec3 masonry=(stone*(.94+.256*band)+bump)*ao;
      vec3 dark=glass*(1.-copleyNight*.89);
      float lamps=step(.94,hash(floor(uv)+vec2(14.4,33.2)))*copleyNight;
      dark=mix(dark,vec3(.74,.523,.31),lamps*.67);
      vec3 reflection=mix(masonry*(1.-.947*copleyNight),dark,win);
      return mix(fallback,reflection,.84+.149*f);
    }
    // Integrate the mullion bars over the projected pixel footprint.
    // This keeps the skinny diagonal edge mullions from sparkling into dots.
    float integral(float x,float w){float f=fract(x);return floor(x)*2.*w+min(f,w)+max(f-(1.-w),0.);}
    float coverage(float p,float width,float d){
     d=max(.002,d);
     return clamp((integral(p+d*.5,width)-integral(p-d*.5,width))/d,0.,1.);
    }
    void main(){
      vec2 coords=vec2(vUv.x*ceil(W/1.53),vUv.y*61.);
      vec2 id=floor(coords),grid=fract(coords),aa=fwidth(coords);
      float sx=coverage(coords.x,.035,aa.x),sy=coverage(coords.y,.021,aa.y);
      float seam=max(sx,sy);
      vec3 eye=(copleyInverse*vec4(cameraPosition,1.)).xyz; vec3 N=nrm*sign(dot(eye-wp,nrm));vec3 R=reflect(normalize(wp-eye),N);
      R.x+=(hash(id)-.5)*.007;R.y+=(hash(id+.74)-.5)*.004;
      float h=clamp(R.y*2.,0.,1.);
      vec3 color=mix(vec3(.154,.228,.288),vec3(.061,.129,.215),h);
      color=mix(color,vec3(.195,.221,.261),copleyRain*.82);color=mix(color,vec3(.014,.030,.045),copleyNight*.987);
      float cloud=smoothstep(.09,.51,sin(R.x*9.+R.y*22.+R.z*13.)+sin(R.x*23.-R.z*19.+R.y*28.)*.62);
      color+=cloud*vec3(.18,.196,.2)*(1.-copleyNight)*(1.-.66*copleyRain)*.57*smoothstep(-.035,.52,R.y);
      if(R.y<0.)color=mix(color,vec3(.088,.122,.119),min(1.,-2.31*R.y));
      const float CA=${Math.cos(23.2*Math.PI/180).toFixed(6)}, SA=${Math.sin(23.2*Math.PI/180).toFixed(6)};
      vec3 P=vec3(CA*wp.x-SA*wp.z,wp.y,SA*wp.x+CA*wp.z);
      vec3 D=vec3(CA*R.x-SA*R.z,R.y,SA*R.x+CA*R.z);
      vec4 block=vec4(0.);float rayDist=65535.;
      if(P.y<106.9||D.y<0.){
      vec3 inv=1./(D+vec3(1e-5));
      // East-face reading room and north wall of the McKim Building.
      facadeHit(P,D,inv,vec3(-39.8,.2,5.9),vec3(33.4,23.67,80.1),1,rayDist,block);
      // Richardson granite: nave, crossing tower and slightly staggered wing.
      facadeHit(P,D,inv,vec3(174.4,0.,49.7),vec3(222.1,21.9,82.4),2,rayDist,block);
      facadeHit(P,D,inv,vec3(190.9,21.9,57.9),vec3(210.5,39.9,77.2),2,rayDist,block);
      facadeHit(P,D,inv,vec3(217.3,0.,24.5),vec3(238.8,17.1,44.6),2,rayDist,block);
      // 500 Boylston tier set retains silhouette and reflected pilasters.
      facadeHit(P,D,inv,vec3(263.,0.,33.9),vec3(343.6,16.8,111.1),3,rayDist,block);
      facadeHit(P,D,inv,vec3(283.1,16.8,54.3),vec3(317.8,106.9,91.6),3,rayDist,block);
      facadeHit(P,D,inv,vec3(267.1,16.4,51.2),vec3(284.,83.3,95.1),3,rayDist,block);
      facadeHit(P,D,inv,vec3(319.7,16.4,51.2),vec3(339.1,81.1,96.1),3,rayDist,block);
      // Fairmont limestone, east Boylston shop row and western blocks.
      facadeHit(P,D,inv,vec3(73.1,.1,100.4),vec3(145.1,28.2,147.6),4,rayDist,block);
      facadeHit(P,D,inv,vec3(80.,.1,-51.),vec3(199.,29.,-20.7),5,rayDist,block);
      facadeHit(P,D,inv,vec3(198.2,.1,-49),vec3(243.6,47.,-18.1),5,rayDist,block);
      if(rayDist<900.)color=detailedReflection(block,rayDist,color);
      }
      // Pale directional hazing in the mirrored overcast sky remains in
      // the thin gaps between reflected buildings and the glass grid.
      float scuff=(hash(id*vec2(1.114,1.531))-.5)*.027;
      float film=exp(-pow((grid.y-.941)*19.,2.))*(.037+.057*hash(id+.87));
      float fresnel=pow(1.-max(dot(normalize(eye-wp),N),0.),5.);
      color=mix(color,color*.79+vec3(.020,.037,.051),.49*(1.-fresnel));
      color+=vec3(.043,.060,.069)*(film+scuff)*(1.-.86*copleyNight);
      // Glancing metallic and glass highlights. The deep slot still
      // reads black and upper windows never turn sky-white.
      float gleam=pow(max(dot(R,towerSun),0.),96.)*(1.-copleyNight)*(1.-copleyRain*.89);
      float horizon=exp(-abs(R.y-.08)*3.2)*(1.-copleyNight);
      color+=vec3(.229,.198,.157)*gleam*.52+vec3(.028,.039,.049)*horizon;
      float lm=hash(id+3.14);float lit=step(.977,lm)*smoothstep(0.,.75,copleyNight);
      color=mix(color,vec3(.969,.696,.371)*(0.62+lm*.35),lit*.81);
      color+=vec3(.012)*(hash(id)-.5)*max(0.,1.-dot(aa,aa)*61.);
      if(face==1||face==2||face==6||face==7||face==8) color*=.43;
      // The dark glass grid follows each panel, including both flanks.
      vec3 metalLine=vec3(.018,.044,.054)*(1.-copleyNight*.62);
      color=mix(color,metalLine,seam*.95);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  glosses.push(towerMat);
  const P=new K.PlaneGeometry(W,heights[1]);const o=mesh(P,towerMat,(A[0]+B[0])/2,heights[1]/2,(A[1]+B[1])/2,localA);
  o.castShadow=true;
 }
 function cfix(u,v){return xy(u,v)}
 flat(verts,244.12,.5,roofCap);
 const Hancock=facade(176.6,0,112.6,PI-.059);
 Hancock.b(0,3.78,0,19.95,7.55,1.22,windowMat);
 Hancock.b(0,.23,1.335,24.8,.45,3.79,stone[1]);
 for(let i=-3;i<=3;i++)Hancock.b(i*2.44,3.75,.69,.151,7.6,.291,bronze);
 Hancock.b(0,7.21,.94,20.04,.342,.45,copper);

 // The raised rose-granite and glass mass of 500 Boylston behind
 // Trinity is a strong fingerprint of the eastward plaza view. Its atlas
 // roof breaks describe the tall block and two separated wings.
 const P500=facade(300.58,0,72.77,-PI/2-.051);
 const roseGranite=finish(0xb9a291,'stone',1.13,{base:230,bump:.013});
 const roseCap=finish(0xc6b09c,'stone',1.53,{base:233,bump:.015});
 const glass500=mat(0x587380,.34,.37);
 P500.b(0,7.68,-1.89,76.2,15.38,88.62,roseGranite);
 P500.b(0,16.34,-3.1,71.6,1.97,86.3,roseCap);
 P500.b(0,59.7,-1.9,38.18,92.13,22.46,roseGranite);
 P500.b(0,104.8,-1.92,39.16,2.20,22.99,roseCap);
 P500.b(0,106.44,-1.92,38.33,1.22,22.4,roseGranite);
 P500.b(0,107.29,-1.92,36.66,.528,21.11,copper);
 for(const x of [-28.92,31.54]){
  P500.b(x,48.8,-3.18,18.3,62.43,61.79,roseGranite);
  P500.b(x,80.11,-3.05,19.2,1.94,62.17,roseCap);
 }
 for(const [a,w,d] of [[0,38.23,9.38],[PI,38.23,13.13],[PI/2,22.48,19.07],[-PI/2,22.48,19.07]]){
  const head=-PI/2-.051+a;
  const A=facade(...P500.p(Math.sin(a)*d,0,-1.91+Math.cos(a)*(a===0||a===PI?11.24:d)),head);
  const n=a===0||a===PI?10:6,span=(w-1.5)/n;
  for(let j=0;j<n;j++){
   const x=(j-(n-1)*.5)*span;
   // Pale pilasters and windows paired over two high stories.
   A.b(x,61.7,.116,span*.81,82.5,.185,roseCap);
   for(let f=0;f<12;f++){
    const y=24.7+f*6.48;
    A.b(x,y,.233,span*.721,5.45,.137,glass500);
    A.b(x,y,.31,span*.711,.114,.04,roseGranite);
    A.b(x,y,.303,.085,5.36,.045,windowWood);
    if(f%3===2)A.b(x,y-2.62,.431,span*.742,.215,.316,roseCap);
   }
   A.b(x,103.44,.233,span*.731,2.243,.157,glass500);
   A.b(x,103.49,.32,.071,2.123,.096,copper);
  }
  for(const y of [21.03,49.94,72.4,98.05,105.81]){
   A.b(0,y,.355,w+.13,.281,.544,roseCap);
   A.b(0,y-.11,.37,w+.12,.13,.529,roseGranite);
  }
 }
 for(const x of [-30.02,30.2]){
  const A=facade(...P500.p(x,0,28.03),-PI/2-.051);
  for(let j=-3;j<=3;j++)for(let f=0;f<15;f++){
   A.b(j*2.21,18.67+f*4.121,.258,1.49,3.301,.153,glass500);
  }
 }

 // Nearby Fairmont facade and the original Hancock weather beacon give
 // the player useful real landmarks rather than generic skyline cylinders.
 const F=facade(109.2,0,100.57,PI-.055);
 F.b(0,13.6,-24.2,71.7,27.2,47.4,gran);
 F.b(0,5.25,-.383,71.9,10.5,.766,base);
 F.b(0,27.7,-24.0,73.5,1.57,49.3,trim);
 F.b(0,30.17,-25,71.6,3.62,47.8,roof);
 // Three horizontal stone bands, rustication and recessed stone panels
 // distinguish the Fairmont return from the brick street to the south.
 for(const y of [1.33,6.82,7.18,8.47,11.98,16.09,20.14,24.29,26.27,26.78,27.07])
  F.b(0,y,.011,71.91,y<20?.114:.172,y<20?.331:.69,trim);
 for(let n=-7;n<=7;n++){
  const x=n*4.57;
  F.b(x,25.43,.07,1.81,1.02,.21,base);
  F.b(x,25.45,.168,1.52,.83,.11,trim);
  F.b(x+2.26,13.29,.02,.28,26.7,.181,sill);
  for(let j=0;j<9;j++)F.b(x,7.4+j*.453,.068,4.55,.026,.119,gutter);
  for(let j=0;j<7;j++)F.b(x-1.8+j*.61,26.54,.161,.198,.312,.28,trim);
  for(let j=0;j<4;j++){
   const y=10.44+j*4.04;
   F.b(x,y,0,2.41,2.8,.195,sill);F.b(x,y,.117,1.91,2.37,.045,windowMat);
   F.b(x,y-.1,.136,.069,2.25,.035,windowWood);F.b(x,y+.31,.136,1.94,.081,.035,windowWood);
   F.b(x,y-1.38,.196,2.49,.17,.28,trim);
  }
  archWindow(F,x,2.65,.15,2.21,3.66,windowGlow,.23,1);
  F.b(x,6.88,.3,2.8,.235,.35,trim);
 }
 F.b(0,4.15,.462,10.24,.38,5.38,bronze);F.b(0,4.49,3.04,10.26,.57,.239,copper);
 for(const x of [-5.04,5.04])F.cyl(x,2.12,2.97,.093,.103,4.28,bronze,11);
 F.text('FAIRMONT COPLEY PLAZA',0,4.51,3.18,10.14,.53,{font:'bold 60px Georgia',color:'#efdeb3'});
 // The old Hancock building is east of Clarendon. The previous mass
 // was a placeholder one block too close and its west face was unarticulated.
 // Municipal roof outlines 27682–86/27560 put the Deco tiers here.
 const ba=PI-.051,Beacon=facade(362.33,0,157.32,ba);
 const Hstone=finish(0xafaa99,'stone',1.44,{base:234,bump:.016});
 const Htile=finish(0x8d8a7d,'stone',1.29,{base:221,bump:.015});
 const Hed=finish(0xb7b39f,'stone',1.61,{base:238,bump:.013});
 const liteWindow=mat(0x4f6167,.36,.27),shadowWindow=mat(0x383e3b,.51,.18);
 Beacon.b(0,53.8,0,55.07,107.6,47.72,Hstone);
 Beacon.b(0,111.92,0,53.97,8.62,36.99,Hstone);
 Beacon.b(0,120.65,-1.17,31.26,8.87,25.5,Hed);
 Beacon.b(0,128.05,-1.31,21.46,6.07,17.02,Hstone);
 Beacon.b(0,132.91,-1.29,13.62,3.77,12.33,Htile);
 Beacon.b(0,135.02,-1.19,10.1,.562,10.66,Hed);
 const beaconM=mat(0x4386ca,.23,.25);beaconM.emissive.setHex(0x3899f1);
 Beacon.cyl(0,137.18,-1.1,4.41,4.81,3.9,beaconM,13);
 Beacon.cyl(0,139.37,-1.1,3.82,4.91,.508,copper,13);
 Beacon.cyl(0,144.688,-1.1,.104,.175,11.14,roofCap,10);
 Beacon.shape(new K.SphereGeometry(.173,10,6),beaconM,0,150.28,-1.1);
 for(const [side,Y,d,w,A] of [
  [0,107.5,23.92,54.9,ba],[PI,107.5,23.92,54.9,ba+PI],
  [PI/2,107.5,27.59,47.68,ba+PI/2],[-PI/2,107.5,27.59,47.68,ba-PI/2]
 ]){
   const B=facade(...Beacon.p(Math.sin(side)*d,0,Math.cos(side)*d),A);
   for(const ht of [2.97,5.43,10.31,22.27,35.88,52.81,69.2,86.62,105.7,107.3]){
    B.b(0,ht,.067,w+.047,ht===105.7?.367:.18,.184,Htile);
    if(ht===5.43||ht===105.7)B.b(0,ht+.177,.122,w+.158,.201,.317,Hed);
   }
   const n=Math.floor(w/2.41),dw=w/(n+1);
   for(let col=0;col<n;col++){
    const x=(col-(n-1)*.5)*dw;
    B.b(x,57.08,.127,1.167,95.86,.207,Htile);
    for(let f=0;f<25;f++){
     const y=9.21+f*3.96;
     B.b(x,y,.247,1.016,2.14,.029,(col*13+f*7)%19===4?windowGlow:liteWindow);
     if(f%5===1)B.b(x,y-1.056,.27,1.112,.142,.13,Hed);
    }
    if(col%3===0)B.b(x+dw*.49,57.69,.16,.217,97.72,.349,Hed);
   }
   for(const q of [-1,1])B.b(q*(w/2-.56),54.87,.118,.47,105.66,.35,Hed);
   if(side===PI/2||side===0){
    const tier=facade(...Beacon.p(Math.sin(side)*(d-5.1),0,Math.cos(side)*(d-5.1)),A);
    for(let j=-4;j<=4;j++){tier.b(j*1.61,120.55,.123,.998,3.53,.16,liteWindow);tier.b(j*1.612,117.14,.168,1.073,.216,.291,Hed)}
   }
 }

 // Back Bay masonry rows and shopfront cross-streets. End-of-block fades are
 // occluded by staggered surveyed setbacks, not an open plane to nowhere.
 const townWindows=[];
 for(const [i,color] of [0xbfb19d,0x9a6553,0x85554c].entries()){
  const wall=mat(color,.93),uNight={value:0};
  const pitch={value:new K.Vector2(i===1?3.21:3.032,i===2?3.72:3.91)};
  townWindows.push({wall,uNight});
  wall.onBeforeCompile=sh=>{
   sh.uniforms.copleyNight=uNight;sh.uniforms.copleyInverse=copleyInverse;sh.uniforms.copleyTownPitch=pitch;
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cp; uniform mat4 copleyInverse;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\ncp=(copleyInverse*modelMatrix*vec4(position,1.)).xyz;\n#ifdef USE_INSTANCING\ncp=(copleyInverse*modelMatrix*instanceMatrix*vec4(position,1.)).xyz;\n#endif');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 cp; uniform float copleyNight; uniform vec2 copleyTownPitch;\nfloat hashCP(vec2 rf){return fract(sin(dot(rf,vec2(127.1,311.7)))*43758.5453123);}')
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec3 dN=abs(normalize(cross(dFdx(cp),dFdy(cp))));
     if(dN.y<.66&&cp.y>3.9){
      float u=dN.x>dN.z?cp.z:cp.x;
      vec2 grid=vec2(u,cp.y-.36)/copleyTownPitch;
      float h=hashCP(floor(grid)),bx=abs(fract(grid.x)-.5),by=abs(fract(grid.y)-.53);
      float px=max(length(fwidth(grid)),.001);float ledge=1.-smoothstep(.024,.028+px,abs(fract(grid.y)-.31));
      if(bx<.291&&by<.304){
       float frame=max(smoothstep(.214,.224+px,bx),smoothstep(.244,.261+px,by));
       float mullion=max(1.-smoothstep(.006,.01+px,bx),1.-smoothstep(.007,.014+px,abs(fract(grid.y)-.525)));
       float s=clamp(fract(grid.y)-.30,0.,1.);
       vec3 glass=vec3(.036,.055,.059)+vec3(.025,.040,.039)*s+(h-.5)*.023;
       vec3 inside=vec3(.55,.323,.174)*(h*.14+.83);
       glass=mix(glass,inside,copleyNight*step(.875,h));
       diffuseColor.rgb=mix(mix(glass,vec3(.112,.094,.079),mullion*.72),diffuseColor.rgb*.71,frame);
      }else{
       float grain=hashCP(floor(vec2(u,cp.y)*43.0))-.5;
       diffuseColor.rgb *= .95+.08*grain+ledge*.052;
      }
     }
    `);
  };
  wall.customProgramCacheKey=()=> 'copley-town-v2';
 }
 const awnings=[0x6d3931,0x395751,0x7f6e4a,0x384456].map(c=>mat(c,.9)), canvasStripe=mat(0xc5b491,.905);
 const transom=mat(0x2b2824,.645,.21),oak=mat(0x69493b,.67);
 const shops=['CAFÉ','BOOKS','BAKERY','MARKET'];
 function block(u,v,w,d,floors,faceA,id){
  const A=facade(u,0,v,faceA),m=townWindows[id%3].wall,
   frame=id%3===0?sill:base,near=v<110&&v>-88&&u> -139&&u<267;
  const H=floors*3.91+1.3;
  A.b(0,H/2,-d/2,w,H,d,m);A.b(0,.594,-d/2,w+.18,1.188,d+.2,frame);
  A.b(0,H+.27,-d/2,w+.67,.67,d+.58,sill);A.b(0,H+.704,-d/2,w+.27,.205,d+.23,roof);
  A.b(0,H+1.31,-d*.65,w*.78,1.64,d*.38,roof);
  const columns=Math.max(2,Math.floor(w/3.35)),spacing=(w-.94)/columns;
  for(let j=0;j<columns;j++){
   const x=-w/2+.47+(j+.5)*spacing;
   // A glass window has a stained lower kick board, horizontal transom
   // and shaded reveal. The surrounding earth colors stay subdued.
   A.b(x,1.856,.101,spacing*.885,3.64,.224,windowWood);
   A.b(x,2.027,.231,spacing*.727,3.33,.101,j%2?clear:windowGlow);
   A.b(x,2.91,.295,spacing*.732,.073,.107,transom);
   A.b(x,3.77,.294,spacing*.763,.113,.147,frame);
   A.b(x,.443,.299,spacing*.749,.447,.143,oak);
   A.b(x-.06,1.86,.296,.091,3.78,.102,frame);
   if(near){
    const left=x-spacing*.48;
    A.b(left,1.824,.199,.226,3.66,.386,frame);
    A.b(left,.353,.29,.344,.116,.472,sill);
    A.b(left,3.489,.276,.403,.162,.50,trim);
    for(const q of [-1,1]){
     A.b(x+q*spacing*.155,1.815,.324,.063,2.52,.096,transom);
     A.b(x+q*spacing*.159,3.337,.326,.044,.798,.078,windowWood);
    }
    A.b(x,.49,.329,spacing*.766,.197,.095,sill);
    A.b(x,.279,.287,spacing*.831,.066,.166,frame);
    if(j===1&&id%3!==1){
     A.b(x,.76,.436,.732,1.244,.082,frame);A.b(x,.799,.484,.637,1.175,.034,roof);
     A.text(id%3===0?'HOURS':'SPECIALS',x,1.035,.506,.482,.173,{font:'bold 76px Arial',color:'#f0ddba'});
     for(let t=0;t<4;t++)A.b(x,.891-t*.151,.510,.412-t*.04,.012,.003,trim);
    }
   }
  }
  if(near){
   const d2=v<-20?2.13:1.67;
   for(let i=-w/2+.47;i<w/2;i+=d2){
    A.b(i,H+.086,.234,.275,.368,.351,frame);
    A.b(i,H+.053,.367,.145,.222,.224,sill);
   }
   A.b(0,3.91,.317,w,.147,.544,sill);
   A.b(0,4.322,.193,w,.539,.387,frame);
   A.b(0,4.63,.261,w,.108,.501,sill);
   if(v<-16&&u>=69&&u<247&&id%4===0){
    const u2=-w*.094,w2=Math.max(2.32,Math.min(w*.68,6.43)),aft=.188;
    const sgn=shops[Math.abs(id)%shops.length],cloth=awnings[Math.abs(id)%awnings.length];
    A.b(u2,4.293,aft+.206,w2,.35,.10,transom);
    A.text(sgn,u2,4.292,aft+.272,w2*.74,.309,{font:'bold 73px Georgia',color:'#efe3c9'});
    A.r([u2-w2/2,3.914,.471],[u2+w2/2,3.914,.471],.042,windowWood,7);
    A.r([u2-w2/2,3.337,1.67],[u2+w2/2,3.337,1.67],.053,windowWood,7);
    const g=new K.PlaneGeometry(w2,Math.hypot(1.218,.577),1,1);
    g.rotateX(-1.128);A.shape(g,cloth,u2,3.624,1.073);
    A.b(u2,3.279,1.669,w2,.153,.031,cloth);
    for(let k=0;k<11;k++){
     const q=u2-w2/2+(k+.5)*w2/11;
     if(k%2===0)A.b(q,3.272,1.692,.72*w2/11,.138,.017,canvasStripe);
    }
   }
  }else A.b(0,4.14,.253,w,.268,.4,sill);
 }
 const rows=[
  [-214,-35,18,19,5],[-194,-34,18,26,5],[-170,-33,26,27,6],[-140,-33,27,25,5],
  [-89,-34,48,31,13],[-61,-32,7,28,5],[-53,-31,7,23,5],[-44,-31,9,27,4],[-35,-30,9,29,5],[-24,-29,10,27,4],
  [81,-23,10,31,5],[92,-23,15,27,6],[110,-22,19,26,5],[131,-21,16,31,7],[150,-20,15,30,7],[170,-19.6,8,27,5],[179,-19.4,8,27,5],[187,-19.0,8,25,5],[196,-18.7,9,27,7],
  [209,-18.35,21,28,12],[232,-17.34,24.0,28,11],[271,-16,20,33,9],[302,-14,33,33,12],[340,-13,41,47,13],[398,-10,52,40,16],
 ];
 rows.forEach(([u,v,w,d,floors],i)=>block(u,v,w,d,floors,.05,i+11));
 [[365,25,38,58,9],[402,28,32,66,12]].forEach(([u,v,w,d,floors],i)=>block(u,v,w,d,floors,PI+.055,112+i));
 [[-208,1.5,29,57,6],[-174,1.1,31,65,8],[-138,1.5,34,59,9]].forEach(([u,v,w,d,floors],i)=>block(u,v,w,d,floors,PI+.055,81+i));
 [[254,161,20,36,7],[294,107,20,31,7],[318,114,27,52,14],[434,128,49,62,18],
 [-121,100,46,34,9],
 [319,211,49,57,16]
 ].forEach(([u,v,w,d,floors],i)=>block(u,v,w,d,floors,PI+.055,141+i));
 southOfSquare({mat,flat,put,facade,windows:townWindows,trim,roofCap,glass:clear,glassGlow:windowGlow,frame:windowWood,terra,copper,tree,light:glassLamp,clock:night,quality});
 // Map-backed roofs north of Old South. This is the Dartmouth–Newbury
 // view, not a filler tower or a wall placed across Dartmouth Street.
 // Rows are City of Boston roof-break ID, district bounds, mapped height.
 for(const [id,lo,hi,north,south,H] of [
  [26279,-4.4,4.3,-91.5,-62.1,19.0],[27057,10.4,18.1,-80.6,-72.2,18.2],
  [27054,17.8,25.3,-83.6,-71.8,18.6],[27052,24.8,33.7,-88.5,-69.7,16.2],
  [27051,32.2,49.5,-88.0,-59.7,16.4],[27050,44.0,49.9,-88.5,-79.5,18.0],
  [27624,78.3,118.6,-86.8,-56.1,25.6],[26345,82.1,103.3,-123.7,-114.3,16.6],
  [26354,105.7,114.5,-142.9,-114.0,25.4],[27178,112.8,136.5,-142.9,-113.2,31.2],
  [27626,83.0,97.2,-175.3,-148.4,21.0],[26834,95.8,103.7,-181.8,-148.8,18.4],
  [26447,32.5,61.1,-289.1,-254.8,15.8],[26477,40.6,62.6,-313.3,-291.9,18.4],[26478,31.0,63.6,-321.8,-312.1,17.6],
  [26523,40.9,65.7,-364.0,-349.7,17.6],[26524,41.3,65.2,-372.7,-358.2,17.8],[26525,42.2,66.7,-380.8,-370.3,18.0],
  [26557,57.4,68.9,-413.2,-383.9,25.6],[26562,57.9,64.1,-411.8,-402.3,25.0],[26556,43.2,58.1,-414.2,-384.5,26.0],
  [26510,130.9,139.9,-271.1,-249.7,18.0],[26511,138.9,147.8,-271.9,-249.3,17.8],
  [26507,107.6,116.5,-277.8,-250.9,20.6],[26498,89.0,108.9,-277.9,-251.6,19.6]
 ]){
  const F=facade((lo+hi)/2,0,(south+north)*.5,.048);
  const w=hi-lo,d=south-north,shade=townWindows[(id%7)%3].wall;
  F.b(0,H*.5,0,w,H,d,shade);
  F.b(0,H+.126,0,w+.29,.356,d+.25,sill);
  F.b(-w*.076,H+.438,-d*.17,w*.74,.426,d*.59,roofCap);
  const brickFront=facade((lo+hi)/2,0,south-.38,.048);
  for(const y of [1.01,3.81,7.36,11.17,H-.52])brickFront.b(0,y,.342,w+.14,.113,.239,y>3.82?portal:base);
  if(w<18&&H>15){
   for(let j=-1;j<=1;j++)brickFront.b(j*w*.295,H+.78,0,w*.098,.96,.52,brick);
  }
 }
 // No featureless proxy mass is visible from Dartmouth. The distant
 // towers use the same fenestration and cornice scale as closer blocks.
 const remote=(u,v,w,d,H,i=0)=>{
  put(u,H/2,v,w,H,d,townWindows[i].wall,-.055);
  put(u,H+.3,v,w+.4,.6,d+.4,gutter,-.055);put(u,H+1.62,v,w*.57,2.35,d*.66,roof,-.055);
 };
 remote(-455,124,42,50,226);put(-455,249.5,124,.54,47,.54,roofCap);
 remote(-411,228,46,43,163,1);circle(-411,166.84,228,16.45,21.51,7.69,roofCap,23);
 remote(-338,198,47,49,105,1);
 for(const [u,v,H] of [[-351,50,91],[258,237,101],[298,240,102],[450,-89,109],[305,-147,98],[133,-130,111]])remote(u,v,31,36,H);

 for(const [m,L] of merge){
  let comb=mergeGeometries(L,false);
  const o=mesh(comb,m,0,0,0);o.rotation.set(0,0,0);
  for(const g of L)g.dispose();
 }
 return {update({time=0,day=1,night:n=0,rain=0,sun}){
  th.value=day;night.value=n;wet.value=rain;wind.value=time;if(sun?.isVector3)towerSun.value.copy(sun).normalize();glassLamp.emissiveIntensity=.025+n*.94;for(const M of townWindows)M.uNight.value=n;
  windowGlow.emissive.setHex(0xffb979);windowGlow.emissiveIntensity=.031+n*.255;
  windowMat.roughness=.33+n*.1;readingNight.value=n;readingRain.value=rain;gateGlass.emissiveIntensity=.008+n*.12;
  nightLight.emissiveIntensity=.12+n*1.66;
  beaconM.emissiveIntensity=.3+n*1.2;
 },dispose(){for(const m of [...glosses,...disposables])m.dispose()}};
}
