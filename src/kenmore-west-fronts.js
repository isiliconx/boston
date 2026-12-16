import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {gradedGeometry} from './kenmore-graded-mesh.js';

// West faces registered to the 0.15 m 2025 MassGIS orthophoto. Dimensions
// describe the near-field building envelopes; no surveyed elevations implied.
export const KENMORE_WEST_MODELED_BUILDINGS=Object.freeze([7828,7829,7836,7837,1373]);
export const WHOOP_BASE=Object.freeze([
 [-134.4,-49.7],[-87.64,-59.90],[-73.53,-23.67],[-81.13,-23.97],[-82.45,-23.08],[-90.65,-23.00],
 [-91.85,-21.99],[-100.91,-22.13],[-101.14,-21.39],[-106.89,-21.25],[-115.66,-19.56],
 [-121.31,-20.40],[-125.88,-22.25],[-129.28,-25.97],[-131.14,-31.94],[-132.61,-41.78]
].map(Object.freeze));
const whoopTerrace=[
 [-130.42,-47.33],[-88.08,-57.8],[-80.37,-27.92],[-89.13,-25.98],[-97.91,-24.66],[-107.08,-24.31],
 [-115.64,-23.73],[-120.24,-24.95],[-123.46,-28.32],[-125.55,-33.67]
];
const whoopPenthouse=[
 [-122.0,-46.5],[-98.6,-52.5],[-94.65,-35.50],[-113.9,-30.57],[-117.86,-32.57]
];
const buck=[
 [-209.1,51.9],[-178.1,35.45],[-161.68,30.33],[-157.42,30.09],[-153.23,31.18],[-150.48,33.96],
 [-148.67,37.62],[-148.3,42.0],[-149.7,45.67],[-157.72,55.14],[-166.95,66.84],[-179.12,79.42],
 [-182.31,84.82],[-184.0,88.11],[-191.96,86.50],[-201.87,62.0],[-204.91,63.0]
];
const seed=(a,b=0)=>{const n=Math.sin(a*113.64+b*191.23)*45318.7;return n-Math.floor(n)};
const size=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const compose=(P,src,body)=>{P.customProgramCacheKey=()=>src;P.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 wpWest;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
 vec4 localWest=vec4(transformed,1.);
 #ifdef USE_INSTANCING
   localWest=instanceMatrix*localWest;
 #endif
 wpWest=(modelMatrix*localWest).xyz;`);
 s.fragmentShader='varying vec3 wpWest;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 q=wpWest;
 vec3 normalWest=normalize(cross(dFdx(q),dFdy(q)));
 // Derivatives choose a fixed projection axis, not a weighted world
 // position. Multiplying large world x by per-pixel derivative noise
 // scrambled the storefront reflection and created grain on the glass.
 float c0=abs(normalWest.z)>abs(normalWest.x)?q.x:q.z;
 float c=c0;
 
 ${body}`);};return P;};

export function makeKenmoreWestFronts({quality='medium',grade=()=>2.02}={}){
 const k=landmarkKit('Western Kenmore · Commonwealth and Buckminster',quality),{group,box,slab,rod,cyl,mat,tree,lamp}=k;
 const ground=1.975;
 const mortar=compose(mat(0x98564a,.92),'Kenmore Commonwealth strip brick',`
  float row=floor(q.y/.061),x=c/.211+mod(row,2.)*.5;
  float u=fract(x),v=fract(q.y/.061),grain=fract(sin(dot(vec2(floor(x),row),vec2(94.027,24.986)))*7283.3);
  float aa=max(.017,fwidth(x));
  float joints=min(smoothstep(.019-aa,.068+aa,min(u,1.-u)),smoothstep(.031-fwidth(v),.091+fwidth(v),min(v,1.-v)));
  float weather=.965+.052*sin(c*.57+cos(q.y*.31))*cos(q.y*.69+c*.024);
  diffuseColor.rgb*=mix(vec3(1.25,1.26,1.20),vec3(.78+grain*.25,.73+grain*.23,.68+grain*.26),joints)*weather;
 `);
 const roman=compose(mat(0x704130,.94),'Buckminster Roman brick narrow course',`
  float row=floor(q.y/.043),x=c/.238+mod(row,2.)*.5;
  vec2 f=fract(vec2(x,q.y/.043));
  float joint=smoothstep(.025,.07,min(f.x,1.-f.x))*smoothstep(.035,.092,min(f.y,1.-f.y));
  float dirt=.95+.077*sin(c*3.31+q.y*.169)*sin(c*.16-q.y*.63);
  diffuseColor.rgb*=mix(vec3(1.23,1.23,1.14),vec3(.79,.91,.96)*dirt,joint);
 `);
 const cutstone=compose(mat(0xb4a796,.87),'Buckminster porous limestone',`
  float abrasion=sin(c*37.5+sin(q.y*41.0))*sin(q.y*45.09);
  float flow=pow(max(.0,sin(c*1.8+sin(c*.51))),5.)*(.42+.39*cos(q.y*.70));
  diffuseColor.rgb*=.985+abrasion*.019-flow*.133;
 `);
 const trim=mat(0xb1ac98,.83),granite=mat(0x676b65,.84),metal=mat(0x343d3e,.47,.34),warm=mat(0x958268,.70,.04);
 const under=mat(0x223036,.79),rooftop=mat(0x969693,.92),cap=mat(0x3f494d,.74),blind=mat(0x414744,.91);
 const curtain=compose(mat(0x5d7480,.24,.36),'Commonwealth sky and reflected street',`
  vec3 sight=normalize(cameraPosition-q);
  vec3 r=reflect(-sight,normalWest);
  float fr=.42+.44*pow(1.-abs(dot(sight,normalWest)),2.);
  vec3 horizon=mix(vec3(.072,.087,.088),vec3(.209,.316,.408),smoothstep(-.11,.68,r.y));
  float reflectedBay=1.-smoothstep(.04,.17,abs(fract(c*.31+r.x*1.46+r.z*1.15)-.55));
  float upperEdge=smoothstep(-.26,.11,r.y+.17*c*.016);
  vec3 urban=vec3(.098,.073,.054)*reflectedBay*upperEdge;
  float cloud=smoothstep(.38,.95,sin(c*.071-r.x*2.4)*sin(q.y*.148+r.y*6.1));
  float tiny=fract(sin(floor(c/.82)*19.71)*7493.10);
  diffuseColor.rgb=mix(diffuseColor.rgb*(.33+.25*tiny),horizon+urban+vec3(.092)*cloud,fr);
 `);
 const historicGlass=compose(mat(0x6f7c80,.31,.17),'Buckminster reflected old sash',`
  vec3 sight=normalize(cameraPosition-q);float fr=.18+.64*pow(1.-abs(dot(sight,normalWest)),2.);
  vec3 r=reflect(-sight,normalWest);
  vec3 sky=mix(vec3(.060,.072,.067),vec3(.222,.287,.326),smoothstep(-.16,.53,r.y));
  float shade=.59+.20*sin(floor(c*.64)*91.78+floor(q.y*.29));
  diffuseColor.rgb=mix(diffuseColor.rgb*shade,sky,fr);
 `);
 const shop=compose(mat(0x657579,.29,.16),'Commonwealth recessed shop glazing',`
  vec3 v=normalize(cameraPosition-q);vec3 r=reflect(-v,normalWest);
  float f=.13+.74*pow(1.-abs(dot(v,normalWest)),2.1);
  float street=pow(max(0.,sin(c*.96+r.x*2.9+r.z*2.1)),2.)*smoothstep(-.38,.21,r.y);
  float u=fract(c*.181+.27),y=q.y-2.0;
  float practical=.26*smoothstep(.51,.9,sin(c*.714+2.8))*exp(-17.*pow(y-2.89,2.));
  float frameGhost=1.-smoothstep(.014,.052,abs(fract((c+.18*r.x)*.87)-.48));
  float poster=(1.-smoothstep(.072,.17,abs(u-.44)))*smoothstep(.40,.92,sin(c*.84))*smoothstep(.47,.72,y)*(1.-smoothstep(1.62,1.91,y));
  float shelf=(1.-smoothstep(.04,.14,abs(fract(y/.58+c*.012)-.53)))*smoothstep(.22,.61,u)*(1.-smoothstep(.72,.94,u));
  float doorDark=1.-smoothstep(.08,.29,abs(u-.12));
  vec3 room=mix(vec3(.035,.039,.038),vec3(.115,.104,.080),smoothstep(.42,2.87,y))*(1.-doorDark*.58);
  room+=vec3(.165,.109,.053)*(practical+poster*.46+shelf*.39);
  vec3 glare=vec3(.079,.109,.115)+vec3(.097,.081,.058)*street+vec3(.021)*frameGhost;
  diffuseColor.rgb=mix(room,glare,f);
 
 `);
 const hardware=mat(0x687372,.41,.57),bronze=mat(0x464340,.51,.39),wood=mat(0x7d6547,.89);
 const shopLight=new T.MeshStandardMaterial({color:0xc7b48f,emissive:0xc5a36c,emissiveIntensity:.14,roughness:.55});
 const P=K=>{
  const center=K.reduce(([a,b],[x,z])=>[a+x/K.length,b+z/K.length],[0,0]);
  return K.map((a,i)=>{
   const b=K[(i+1)%K.length],L=size(a,b),vx=(b[0]-a[0])/L,vz=(b[1]-a[1])/L;
   // The polygon sequences differ in direction. Pick the outward half plane
   // relative to the center, and use it for the reveals and cornice.
   const dx=(a[0]+b[0])*.5-center[0],dz=(a[1]+b[1])*.5-center[1],sign=(-vz*dx+vx*dz)>0?1:-1;
   const n=[-vz*sign,vx*sign],yaw=Math.atan2(-vz,vx);
   const pos=(u,d)=>[a[0]+vx*u+n[0]*d,a[1]+vz*u+n[1]*d];
   const b1=(u,y,d,w,h,t,m)=>{const [x,z]=pos(u,d);box(x,ground+y,z,w,h,t,m,yaw);};
   const line=(y,d,h,t,m,w=L+.019)=>b1(L*.5,y,d,w,h,t,m);
   return {L,a,end:b,n,yaw,pos,b:b1,line};
  });
 };
 function glaze(w,u,y,d,span,h,material,panes=1,frame=metal){
  w.b(u,y,d,span+.086,h+.114,.088,frame);
  w.b(u,y,d+.050,span,h,.017,material);
  for(let i=1;i<panes;i++)w.b(u-span*.5+span*i/panes,y,d+.077,.025,h,.034,frame);
  if(material===historicGlass)w.b(u,y-.095,d+.079,span,.033,.043,frame);
 }
 // Street level glass can be inspected from the refuge, so keep it in a shadowed,
 // layered reveal, not a cyan/black billboard. All glints are procedural.
 slab(WHOOP_BASE,4.10+ground,4.10,under);
 slab(WHOOP_BASE,23.98+ground,19.91,mortar);
 slab(WHOOP_BASE,24.15+ground,.16,cap);
 const sides=P(WHOOP_BASE),faceHeights=[6.17,9.99,13.79,17.57,21.22];
 for(const [i,s] of sides.entries()){
  const {L,b,line}=s,n=Math.max(1,Math.round(L/4.57)),unit=L/n;
  line(.206,.014,.406,.156,granite);line(3.89,.204,.132,.387,metal);line(4.17,.134,.169,.274,mortar);
  line(23.79,.146,.236,.29,mortar);
  for(let j=0;j<n;j++){
   const u=(j+.5)*unit,span=Math.max(.52,unit-.50);
   b(u,2.05,.027,span,3.52,.067,under);
   glaze(s,u,2.055,.073,span-.15,3.39,shop,Math.max(2,Math.round(span/.93)),bronze);
   b(u,2.76,.16,span-.15,.043,.069,bronze);
   if(seed(i,j)>.35){
    b(u-.28,1.06,.149,.040,.42,.035,hardware);b(u+.28,1.07,.150,.040,.42,.035,hardware);
    b(u,3.04,.108,span*.61,.091,.019,shopLight);
   }
   for(let f=0;f<faceHeights.length;f++){
    const span2=Math.max(.60,unit-(i>1&&i<13?.97:.64));
    const h=f===4?2.62:2.93,y=faceHeights[f];
    b(u,y,.007,span2+.092,h+.135,.071,mortar);
    glaze(s,u,y,.048,span2,h,curtain,Math.max(2,Math.round(span2/.79)));
    b(u,y-h*.5-.031,.119,span2+.071,.052,.176,cap);
    if(seed(i+j,f)<.17)b(u+span2*.357,y+.32,.072,span2*.24,h*.66,.005,blind);
   }
  }
 }
 function enclosure(points,h0,h1,wide=false){
  const walls=P(points);slab(points,ground+h1,h1-h0,under);slab(points,ground+h1+.13,.168,cap);
  for(const s of walls){
   const n=Math.max(1,Math.round(s.L/(wide?1.46:1.12))),unit=s.L/n;
   for(let j=0;j<n;j++)glaze(s,unit*(j+.5),(h0+h1)*.5,.069,unit-.049,h1-h0-.19,curtain,1);
   s.line(h0+.155,.14,.093,.238,metal);
   s.line(h1-.11,.145,.108,.289,metal);
  }
  return walls;
 }
 enclosure(whoopTerrace,24.10,27.52,true);
 enclosure(whoopPenthouse,27.52,31.15,true);
 for(const [x,z,l,d] of [[-113,-46,4.2,3.1],[-108,-43,2.1,4.1],[-104,-39,2.3,1.7],[-104,-47,4.1,1.6]]){
  box(x,ground+31.67,z,l,1.04,d,rooftop,.24);
  box(x,ground+32.13,z,l+.32,.16,d+.32,cap,.24);
 }
 // Rooftop lettering recreated with freestanding strokes atop the owner-photo
 // terrace; not the relocated (and separately unmeasured) CITGO structure.
 const letters=[
  [[[0,1],[.18,0],[.43,.71],[.65,0],[.84,1]],.87],
  [[[0,0],[0,1]],[[.64,0],[.64,1]],[[0,.53],[.64,.53]],.70],
  [Array.from({length:23},(_,i)=>[.40+.40*Math.cos(i*Math.PI/11),.51+.49*Math.sin(i*Math.PI/11)]),.85],
  [Array.from({length:23},(_,i)=>[.40+.40*Math.cos(i*Math.PI/11),.51+.49*Math.sin(i*Math.PI/11)]),.85],
  [[[0,0],[0,1],[.43,1],[.60,.93],[.67,.78],[.63,.64],[.51,.57],[0,.57]],.75]
 ];
 const markA=[-123.72,-26.47],markB=[-109.78,-25.39],U=[(markB[0]-markA[0])/12,(markB[1]-markA[1])/12],white=mat(0xe7e4d8,.62,.11);
 let ax=0;
 for(const l of letters){
  const w=l.at(-1);
  for(const a of l.slice(0,-1))for(let i=1;i<a.length;i++){
   const p=(uv)=>[markA[0]+U[0]*(ax+uv[0]*2.36),ground+27.58+uv[1]*2.48,markA[1]+U[1]*(ax+uv[0]*2.36)];
   rod(p(a[i-1]),p(a[i]),.066,white,5);
  }
  ax+=(w+.12)*2.36;
 }

 // Boston Landmarks Commission, Hotel Buckminster, figures 3–7. Conspicuous
 // red wall, limestone arches, rounded bow, carved cornice and boarded lobby.
 slab(buck,ground+.86,1.84,granite);
 slab(buck,ground+5.73,5.72,cutstone);slab(buck,ground+21.67,15.94,roman);slab(buck,ground+21.72,.13,cap);
 const shell=P(buck),histFrame=mat(0xaea99a,.68,.17);
 for(const [i,w] of shell.entries()){
  const {L,b,line}=w;
  line(.39,.071,.78,.26,granite);
  for(let y=1.03;y<5.7;y+=.41)line(y,.099,.397,.253,cutstone);
  for(const [y,h,d] of [[.80,.12,.36],[3.65,.18,.36],[5.82,.24,.43],[17.57,.15,.31],[20.25,.18,.42],[21.01,.26,.61],[21.43,.23,.74],[21.73,.21,.58]])
   line(y,d*.37,h,d,cutstone);
  const n=Math.max(1,Math.round(L/2.89)),base=L/n;
  for(let j=0;j<n;j++){
   const u=(j+.5)*base,span=Math.min(1.43,base*.58);
   const archY=4.32,archW=span*1.18,archH=1.17;
   // Heavier arch voussoirs and an inset curved head, no square top slice.
   for(let s=0;s<13;s++){
    const f=(s+.5)/13,top=archY+.58*Math.sqrt(Math.max(0,1-(2*f-1)**2)),m=seed(i,s)>.34?cutstone:trim;
    b(u+(f-.5)*archW,(top+archY-archH*.52)*.5,.242,archW/13+.003,top-(archY-archH*.52),.056,historicGlass);
    b(u+(f-.5)*archW,top+.07,.269,archW/13+.010,.161,.173,m);
   }
   b(u,archY-.31,.287,.050,1.22,.09,histFrame);
   const boarded=i>1&&i<7&&j===Math.round(n*.45);
   glaze(w,u,1.64,.266,span*.86,1.62,boarded?wood:historicGlass,2,histFrame);
   b(u,2.49,.267,span*1.02,.14,.188,cutstone);
   for(let f=0;f<4;f++){
    const yy=7.44+f*3.13,h=f===3?1.44:1.95,span1=span*(f===3?.88:1);
    b(u,yy,.098,span1+.278,h+.239,.258,cutstone);
    glaze(w,u,yy,.268,span1,h,historicGlass,f===0?3:2,histFrame);
    b(u,yy-h*.54-.012,.334,span1+.31,.126,.32,cutstone);
    b(u,yy+h*.55,.31,span1+.28,.12,.224,cutstone);
    if(f===0){
     b(u,yy+h*.60,.31,span1+.44,.112,.29,cutstone);
     for(const v of [-1,1])b(u+v*(span1*.5+.20),yy,.294,.119,h,.165,cutstone);
    }
   }
  }
  for(let u=.19;u<L-.14;u+=.36)b(u,20.83,.53,.132,.22,.25,cutstone);
 }
 // Small closed lobby canopy. The public pavement runs past the building;
 // no hotel interiors or doors are offered as a destination in this pass.
 const doorway=shell[0],dw=Math.min(4.10,doorway.L*.67);
 const dox=doorway.L*.77;
 doorway.b(dox,1.42,.322,dw,2.88,.14,wood);
 doorway.b(dox,2.78,1.03,dw+.34,.31,1.64,bronze);
 doorway.b(dox,2.825,1.83,dw+.34,.204,.11,trim);
 for(const a of [-1,1]){
  const [x,z]=doorway.pos(dox+a*(dw*.5-.10),1.61);
  cyl(x,ground+1.40,z,.05,.063,2.80,bronze,8);
 }
 // Hardscape beyond the western end of the walkable tour. These layers
 // stitch nearby streets to the measured deck; no collision route is added.
 const asphalt=compose(mat(0x656560,.96),'Kenmore west asphalt aggregate',`
  float grit=fract(sin(dot(floor(q.xz*87.3),vec2(23.321,51.789)))*15398.4);
  float base=.98+.054*sin(q.x*.67)*sin(q.z*.55)+.066*cos(q.x*.23+sin(q.z*.41));
  diffuseColor.rgb*=base+(.065*grit-.032)*(1.-smoothstep(.05,1.05,fwidth(c)));
 `),paver=compose(mat(0x8a7563,.95),'Kenmore west muted pavers',`
  vec2 w=mat2(.96,-.27,.27,.96)*q.xz;float row=floor(w.y/.134);
  vec2 f=fract(vec2(w.x/.23+mod(row,2.)*.5,w.y/.134));
  float grid=min(smoothstep(.022,.066,min(f.x,1.-f.x)),smoothstep(.026,.075,min(f.y,1.-f.y)));
  diffuseColor.rgb*=mix(.74,.93+sin(floor(w.x/.23)*19.13+row*83.93)*.09,grid);
 `),lawn=compose(mat(0x5e6248,.96),'Kenmore west winter median',`
  float a=sin(q.x*2.05+q.z*.77)*cos(q.z*.95-q.x*.18);
  float b=sin(q.x*.43)*sin(q.z*.54+q.x*.13);
  diffuseColor.rgb*=.93+a*.13+b*.18;
 `),seamLine=mat(0xc6c2ad,.95,0);
 const apron=[[-169,-14],[-152,-9],[-136,-7],[-130.34,-11],[-130.34,38],[-109,38],[-109,50],[-121,55],[-132,58],[-143,60],[-167,78],[-180,83],[-188,56],[-206,47],[-193,19]];
 slab(apron,0,0,asphalt);
 const park=[[-205,-2],[-183,.95],[-161,7.55],[-155,8.85],[-163,11.96],[-178,12.7],[-190,9.57],[-204,7.68]];
 slab(park,.072,0,lawn);
 const nearHotel=[[-209.1,51.92],[-177.6,32.6],[-162.88,25.45],[-156.67,26.7],[-150.83,29.56],[-146.97,35.58],[-144.68,40.86],
  [-146.43,47.30],[-153.74,55.54],[-168.3,72.34],[-181.71,86.8],[-190.47,91.1],[-200.28,88.4]];
 slab(nearHotel,.104,0,paver);
 const corner=[[-140.69,53.35],[-136.4,45.23],[-133.0,38.9],[-128.99,33.5],[-125.73,25.12],[-130.33,22.37],
  [-130.33,15.746],[-134.41,19.21],[-137.60,22.14],[-140.01,31.40],[-143.94,42.49],[-147.2,49.4]];
 slab(corner,.099,0,paver);
 const desc=(a,b,w)=>{const n=size(a,b),u=[-(b[1]-a[1])*w/n,(b[0]-a[0])*w/n];slab([
  [a[0]+u[0],a[1]+u[1]],[b[0]+u[0],b[1]+u[1]],[b[0]-u[0],b[1]-u[1]],[a[0]-u[0],a[1]-u[1]]],.013,0,seamLine);};
 for(const z of [31.18,35.35])desc([-147.12,z],[-136.75,z+1.86],.081);
 for(const [x,z] of [[-173,6.4],[-181,6.18],[-196,4.72],[-153.15,26.33]]){
  tree(x,ground+.17,z,5.6+seed(x,z)*3.66,731+x*4.71);
 }
 // Near-field geometry is authored separately from foot traffic: refuge trees
 // and road poles are staged on actual hardscape, out of the crossing path.
 for(const [x,z,h,s] of [[-111.5,-16.72,5.05,37],[-104.0,-16.30,5.92,247],[-94.2,-16.18,5.60,643],[-79.7,-18.12,6.31,113],[-106.2,6.9,4.7,889],[-90.57,5.02,5.1,656]]){
  tree(x,grade(x,z),z,h,s);
 }
 // Tall signal hardware, separate from ornamental pedestrian lamps.
 const pole=mat(0x747a75,.47,.50),housing=mat(0x232a28,.55,.20);
 const faces=[
  new T.MeshStandardMaterial({color:0x6c2d23,emissive:0xe03921,emissiveIntensity:1.44,roughness:.37}),
  new T.MeshStandardMaterial({color:0x4c402a,emissive:0xeab647,emissiveIntensity:.055,roughness:.37}),
  new T.MeshStandardMaterial({color:0x234939,emissive:0x4adb91,emissiveIntensity:.05,roughness:.37})
 ];
 for(const [x,z,d,sgn] of [[-119.10,-14.38,8.7,1],[-114.92,10.55,6.7,-1],[-125.9,2.8,5.4,1]]){
  const Y=grade(x,z),H=5.18;
  cyl(x,Y+.115,z,.157,.224,.23,pole,12);cyl(x,Y+H*.496,z,.089,.120,H,pole,12);
  rod([x,Y+H-.60,z],[x+sgn*d,Y+H-.27,z],.063,pole,9);
  rod([x,Y+H-.167,z],[x+sgn*d*.44,Y+H-.27,z],.018,pole,7);
  for(const a of [.59,.94]){
   const X=x+sgn*d*a,V=Y+H-.351-(a-.59)*.28,Z=z+.09;
   box(X,V-.28,Z,.34,.825,.226,housing);
   for(let i=0;i<3;i++){
    const y=V-(i+.28)*.239;
    box(X,y+.065,Z+.15,.257,.149,.188,housing);
    box(X,y+.014,Z+.122,.16,.139,.032,faces[i]);
   }
  }
  const p=sgn<0?1:-1;
  box(x,Y+2.37,z+p*.113,.247,.284,.16,housing);
  box(x,Y+2.39,z+p*.205,.163,.145,.025,faces[0]);
  lamp(x-.55,Y,z-.80,4.36);
 }
 k.finish();
 for(const m of group.children){
  if(m.isInstancedMesh||![asphalt,paver,lawn,seamLine].includes(m.material))continue;
  const old=m.geometry;m.geometry=gradedGeometry(old,(x,z,y)=>{
   const blend=T.MathUtils.smoothstep(-x,127,155),h=grade(-130.34,z,'road');
   return h+(1.96+.0125*Math.max(0,Math.min(75,z+9))-h)*blend+y;
  },2.1);old.dispose();
 }
 return {root:group,update(e={}){
  k.update(e);
  const night=e.night??0;shopLight.emissiveIntensity=.14+night*1.74;
  curtain.emissive.setHex(0x285570);curtain.emissiveIntensity=.034+night*.18;
  historicGlass.emissive.setHex(0x574120);historicGlass.emissiveIntensity=.02+night*.15;
  const phase=(e.time??0)%52;
  faces[0].emissiveIntensity=phase>=32?1.32-night*.25:.049;
  faces[1].emissiveIntensity=phase>=29&&phase<32?.86:.039;
  faces[2].emissiveIntensity=phase<29?1.04-night*.22:.056;
 },dispose(){disposeDistrict(group)}};
}
