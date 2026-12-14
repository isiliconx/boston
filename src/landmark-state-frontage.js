
import {print,stateNoise} from './landmark-state-materials.js';

// Public face of Twenty Eight State Street (2022 owner reference). Only
// the entrance visible across the street is modeled, not the tenant floors.
export function stateFrontage(k){
 const {THREE:T,group,mat,box,cyl,rod}=k;
 const t=Math.atan2(3.2,29.6),c=Math.cos(t),s=Math.sin(t);
 const px=-9.29,pz=-33.86;
 const P=(u,y,v)=>[px+c*u+s*v,y,pz-s*u+c*v];
 const rand=stateNoise(1891);
 const granite=mat(0x5f5e5f,.87),fin=mat(0x31383b,.66,.16),dark=mat(0x292c2e,.77),
  aluminum=mat(0x979d9a,.43,.43),floor=mat(0x88827a,.84),plaster=mat(0xc3b8a5,.88),white=mat(0xc7beb0,.85),
  grey=mat(0x8f928e,.72),brass=mat(0xa69269,.55,.32),planter=mat(0x38383a,.75),
  leafs=[0x496041,0x506c43,0x647648,0x929763].map(v=>mat(v,.94)),earth=mat(0x3b3b2e,.96),
  market=mat(0x4f6661,.90);
 const blue=new T.MeshStandardMaterial({color:0x5186a5,roughness:.4,emissive:0x56b8ff,emissiveIntensity:.78});
 const lit=new T.MeshStandardMaterial({color:0xd1bfa6,roughness:.69,emissive:0xffd9ad,emissiveIntensity:.20});
 // Thin display glazing: its warm interior remains visible at a distance.
 // Reflections are supplied by the scene environment, no giant offscreen pass.
 const glaze=new T.MeshPhysicalMaterial({color:0x96afb9,roughness:.20,metalness:.1,
  opacity:.26,transparent:true,depthWrite:false,clearcoat:.56,clearcoatRoughness:.17,envMapIntensity:.79});
 const b=(u,y,v,w,h,d,m,a=0)=>box(...P(u,y,v),w,h,d,m,t+a);
 const yrod=(a,b0,r,m,n=8)=>rod(P(...a),P(...b0),r,m,n);
 const cyl0=(u,y,v,a,b0,h,m,n=12)=>cyl(...P(u,y,v),a,b0,h,m,n);
 const block=mat(0x7a7671,.89),warmBack=new T.MeshStandardMaterial({color:0xb6ad9f,roughness:.82,
  emissive:0xc3baa5,emissiveIntensity:.17}),desk=mat(0x696157,.80),sofa=mat(0x766052,.94);
 const photoSign=(u,y,v,w,h,label,color='#e6e8e2')=>{
  const m=print(T,Math.ceil(w*165),Math.ceil(h*165),(g,w,h)=>{
   g.font='600 '+Math.round(h*.71)+'px system-ui';g.fillStyle=color;
   g.textAlign='center';g.textBaseline='middle';g.fillText(label,w*.5,h*.48,w*.973);
  });
  const o=new T.Mesh(new T.PlaneGeometry(w,h),m);
  o.position.set(...P(u,y,v));o.rotation.y=t;group.add(o);
 };
 // Floor plane, two glass floors and suspended canopy.
 b(0,.50,1.48,28.89,.25,3.99,floor);
 b(0,8.44,.32,28.93,1.91,.56,fin);
 for(let u=-14;u<=14;u+=1.18)b(u,8.38,.621,.017,1.8,.016,granite);
 b(0,8.1,-2.4,28.22,.22,4.90,lit);
 b(0,3.8,-2.39,28.29,7.63,.28,warmBack);
 b(-1.14,1.03,-1.50,4.80,.92,.61,desk);
 b(-1.14,1.526,-1.50,4.89,.082,.69,white);
 b(-1.56,1.65,-1.63,.31,.25,.075,dark,-.12);
 b(3.96,1.67,-2.219,1.62,.904,.053,fin);
 b(3.97,1.67,-2.189,1.45,.743,.021,lit);
 b(9.57,.844,-1.67,2.94,.54,.51,sofa);
 b(9.57,1.09,-1.90,2.94,.542,.15,sofa);
 b(9.57,.89,-.73,1.28,.055,.52,desk);
 for(const u of [-.47,.47])b(9.57+u,.752,-.73,.052,.25,.35,fin);
 for(const u of [-11.16,12.05]){
  b(u,2.47,-1.91,1.43,2.82,.08,white);
  for(let j=0;j<5;j++)b(u,2.40+j*.241,-1.856,1.23,.043,.029,lit);
 }
 b(0,6.62,-1.90,28.4,.118,.7,lit);
 b(0,3.46,1.08,28.99,.206,2.38,fin);
 b(0,3.34,1.21,28.97,.049,2.33,aluminum);
 for(let u=-14;u<14;u+=1.72){
  cyl0(u,3.31,1.58,.069,.069,.011,lit,9);
  cyl0(u-.23,8.0,-.17,.064,.064,.012,lit,9);
 }
 b(0,3.18,-1.7,27.8,.097,.229,white);
 for(const u of [-14.1,-9.5,-4.75,0,4.75,9.5,14.15]){
  b(u,5.47,.03,.34,4.1,.59,granite);
  b(u,1.81,.12,.43,2.71,.61,granite);
  b(u,.59,.12,.54,.127,.75,fin);
 }
 for(let j=0;j<12;j++){
  const u=-13.0+j*2.37,v=.08;
  b(u,5.47,v,2.22,3.82,.033,glaze);
  b(u+.98,5.47,v+.033,.034,3.92,.046,fin);
 }
 for(const u of [-11.30,-8.46,-5.74,-2.63,2.63,5.74,8.46,11.3]){
  b(u,1.85,.05,2.46,2.60,.039,glaze);
  b(u+.98,1.85,.071,.045,2.63,.059,fin);
  b(u,2.55,.102,2.43,.060,.067,fin);
  b(u,.657,.101,2.44,.083,.072,aluminum);
 }
 for(const u of [-3.58,3.58]){
  cyl0(u,1.81,.48,.84,.84,2.29,glaze,20);
  cyl0(u,2.953,.48,.86,.87,.055,fin,20);
  for(let j=0;j<4;j++){
   const w=j*Math.PI/2+.26;
   yrod([u+.83*Math.cos(w),.68,.48+.83*Math.sin(w)],[u+.83*Math.cos(w),2.94,.48+.83*Math.sin(w)],.032,aluminum);
  }
 }
 b(0,1.83,.14,1.98,2.55,.048,glaze);
 b(0,1.86,.23,.061,2.55,.055,fin);
 for(const u of [-.79,.79])b(u,1.47,.224,.045,.40,.09,aluminum);
 // Blue-specked hanging artwork as seen from the south approach. Random
 // sub-centimetre variations keep the light wave from looking like a sign.
 for(let col=0;col<24;col++)for(let row=0;row<5;row++){
  const u=col*.836-9.626,v=-2.32+row*.42;
  const drop=.73+.52*Math.sin(u*.378+row*.21)+row*.069+rand()*.052;
  const y=7.76-drop;
  cyl0(u,y,v,.043,.044,.046,blue,8);
  if((col+row)%5===0)yrod([u,y+.02,v],[u,7.88,v],.004,fin,5);
 }
 photoSign(0,8.39,.655,4.65,.53,'28 State Street');
 photoSign(-11.18,2.76,.133,3.40,.19,'ENTRY  •  STATE STREET');
 for(let j=0;j<4;j++){
  const y=.14*(4-j),z=2.88+j*.365;
  b(0,y-.073,z,27.9,.147,.382,block);
  b(0,y+.001,z+.153,27.9,.006,.027,aluminum);
 }
 for(const u of [-11.5,-5.60,-1.28,2.10,7.1,11.83]){
  for(const [y,z] of [[.48,2.23],[.445,3.93]]){
   yrod([u,y,z],[u,y+.87,z],.027,aluminum,9);
  }
  yrod([u,1.363,2.05],[u,1.227,4.23],.029,aluminum,11);
 }
 function hold(u,v,r,scale){
  cyl0(u,.45*scale,v,r,r*.74,.90*scale,planter,18);
  cyl0(u,.902*scale,v,r*1.018,r*1.018,.031,granite,18);
  cyl0(u,.923*scale,v,r*.88,r*.88,.017,earth,17);
  for(let i=0;i<19;i++){
   const a=rand()*6.28,l=(.18+rand()*.66)*scale,ux=Math.cos(a)*r*.66,vz=Math.sin(a)*r*.66;
   yrod([u,.91*scale,v],[u+ux,l+.84*scale,v+vz],.012,leafs[i%4],5);
   const yy=1.12*scale+l*.66;
   cyl0(u+ux,yy,v+vz,.017,.041,.185*scale,leafs[i%4],6);
  }
 }
 for(const u of [-11.17,-4.96,4.96,11.17])hold(u,2.01,.49,.91);
 // Small untethered details on the unwalkable block opposite the landmark.
 // The sky-facing facades remain visible between these low objects.
 for(const [u,v] of [[-13.6,12.6],[10.06,11.2],[15.8,9.76]])hold(u,v,.52,.84);
 const darkStrip=mat(0x504f49,.86);
 for(const [u,v] of [[9.00,12.06],[13.6,11.60]]){
  const [x,y,z]=P(u,0,v);
  k.bench(x,.004,z,t);
 }
 // Newspaper/free publication box, bicycle hoops, and a concrete civic
 // information post. These are context, not current business listings.
 const kiosk=[15.10,11.95];
 b(kiosk[0],1.28,kiosk[1],.55,2.20,.23,market,.14);
 b(kiosk[0],.165,kiosk[1],.80,.32,.48,dark,.14);
 photoSign(kiosk[0],1.85,kiosk[1]+.13,.49,.18,'BOSTON');
 photoSign(kiosk[0],1.53,kiosk[1]+.14,.48,.15,'CITY WALK');
 photoSign(kiosk[0],1.29,kiosk[1]+.146,.46,.14,'STATE STREET');
 for(let i=0;i<4;i++){
  const u=-13.7+i*1.14,v=13.1+(i%2)*.12;
  const q=[[u-.31,.01,v],[u-.31,.70,v],[u-.23,.84,v],[u+.21,.84,v],[u+.31,.73,v],[u+.31,.01,v]];
  for(let j=1;j<q.length;j++)yrod(q[j-1],q[j],.024,aluminum,6);
 }
 for(const [u,v] of [[13.1,13.8],[17.91,15.9],[-4.25,14.3]]){
  cyl0(u,.355,v,.095,.126,.71,darkStrip,11);
  cyl0(u,.704,v,.071,.092,.052,aluminum,11);
 }
 for(const [u,v] of [[16.25,10.62],[-12.77,8.1]]){
  cyl0(u,.415,v,.27,.20,.83,market,14);
  cyl0(u,.84,v,.23,.306,.098,dark,15);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   yrod([u+.228*Math.cos(a),.050,v+.228*Math.sin(a)],[u+.257*Math.cos(a),.789,v+.257*Math.sin(a)],.012,granite,5);
  }
 }
 return {update({night=0}={}){
  lit.emissiveIntensity=.18+night*.71;
  blue.emissiveIntensity=.91+night*2.19;
  warmBack.emissiveIntensity=.16+night*.38;
  glaze.opacity=.31-.10*night;
 }};
}
