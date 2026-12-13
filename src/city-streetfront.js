import {Color} from 'three';
import {addBox,groundPolygon,polygon,polygonArea,unpack} from './city-geometry.js';
import {hash} from './city-materials.js';

// MassGIS Brookline roofprints; the Pierce record joins adjoining structures.
// Measured in scene metres on the 2025 ortho; elevations/details are reconstructed.
const SITES=[
 ['-14,3',4607999,'pierce'],
 ['-14,3',4600253,'west'],
 ['-14,4',4603063,'south'],
 ['-14,4',4606567,'east'],
 ['-14,3',4605623,'cinema'],
];
export const STREETFRONT_IDS=SITES.map(([,id])=>id);
const col=n=>n?.isColor?n:new Color(n);
const ochre=0xc8b79e, mortar=0xbdb4a0, timber=0x463a32, plaster=0xd4c9ae, slate=0x747d89, bronze=0x605444;
const shift=(v,w,t)=>[v[0]+(w[0]-v[0])*t,v[1]+(w[1]-v[1])*t];
function facade(a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),u=dx/l,v=dz/l;
 return {a,b,u,v,l,n:[-v,0,u],yaw:Math.atan2(v,u),p:(x,y,depth=0)=>[a[0]+u*x-v*depth,y,a[1]+v*x+u*depth]};
}
function edges(ring){
 const a=polygonArea(ring)<0?ring:[...ring].reverse();
 return a.map((p,i)=>facade(p,a[(i+1)%a.length])).filter(f=>f.l>.10);
}
function plaque(b,F,x0,x1,y0,y1,offset,c,m='trim'){
 if(x1<=x0||y1<=y0)return;
 const a=F.p(x0,y0,offset),p=F.p(x1,y0,offset),q=F.p(x1,y1,offset),r=F.p(x0,y1,offset);
 b[m].quad(a,p,q,r,F.n,[[0,0],[(x1-x0)*.45,0],[(x1-x0)*.45,(y1-y0)*.54],[0,(y1-y0)*.54]],col(c));
}
function slat(b,F,x0,y0,x1,y1,w,depth,shade,m='trim'){
 const l=Math.hypot(x1-x0,y1-y0);if(l<.005)return;
 const u=(y1-y0)*w/2/l,v=(x1-x0)*w/2/l;
 b[m].quad(F.p(x0-u,y0+v,depth),F.p(x1-u,y1+v,depth),F.p(x1+u,y1-v,depth),F.p(x0+u,y0-v,depth),F.n,null,col(shade));
}
function relief(b,F,x,y,w,h,depth,shade){
 addBox(b.trim,...F.p(x,y-h*.5,depth*.36),w,h,depth,col(shade),F.yaw);
}
function surface(b,vertices,color,key='roof'){
 const p=vertices[0],q=vertices[1],r=vertices[2],u=q.map((v,i)=>v-p[i]),v=r.map((v,i)=>v-p[i]);
 const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 const length=Math.hypot(...n);if(length<1e-6)return;
 const normal=n.map(t=>t*(n[1]<0?-1:1)/length),uv=vertices.map(([x,y,z])=>[x*.61,(z+.5*y)*.58]);
 if(vertices.length===3)b[key].face(...vertices,normal,uv,col(color));
 else b[key].quad(...vertices,normal,uv,col(color));
}
function slab(b,F,x0,x1,y0,y1,d0,d1,c,m='trim'){
 plaque(b,F,x0,x1,y0,y1,d1,c,m);
 surface(b,[F.p(x0,y1,d0),F.p(x1,y1,d0),F.p(x1,y1,d1),F.p(x0,y1,d1)],c,m);
}
function sill(b,F,x,y,w,shade=mortar){
 slab(b,F,x-w/2-.09,x+w/2+.09,y-.085,y+.016,.008,.165,shade);
}
function masonry(b,F,y,h,c,seed,stone=false){
 plaque(b,F,0,F.l,y,y+h,0,c,stone?'bank':'trim');
 // Recessed-looking staggered pier joints and a few neighboring brick tones.
 // Broad colour variation remains at distance without a repetitive full-wall atlas.
 if(F.l<2)return;
 const rows=stone?5:7,spacing=h/rows;
 for(let j=0;j<rows;j++){
  const Y=y+j*spacing;
  if(stone)plaque(b,F,.02,F.l-.02,Y-.012,Y+.011,.005,0x7d7465);
  else if(j<2)plaque(b,F,.02,F.l-.02,Y,Y+.10,.005,0x655949);
  for(let i=0;i<Math.floor(F.l/(stone?1.95:1.13));i++){
   const z=(i+.32+(j%2)*.5)*(stone?1.95:1.13);
   if(z>F.l-.10)continue;
   const C=col(c).clone().multiplyScalar(.87+.23*hash(i+j*97,seed));
   if(stone&&hash(i*17,j+seed)>.49)plaque(b,F,z,z+.027,Y+.02,Y+spacing-.019,.006,C.clone().multiplyScalar(.81));
   else if(hash(i+j*113,seed+1)>.61)plaque(b,F,z,Math.min(z+.42,F.l),Y+.09,Y+.16,.003,C);
  }
 }
}
function window(b,F,x,y,w,h,{shade=0x44453f,lintel=mortar,variant=0,arch=false,glow=false,depth=.034}={}){
 const W=w*.5;
 plaque(b,F,x-W-.074,x+W+.074,y-.06,y+h+.08,depth,shade);
 const glaze=variant%5===0?0x819097:variant%5===1?0x4c6067:variant%5===2?0x59676b:variant%5===3?0x424d4e:0x68787a;
 const lower=glow?0xb29b75:col(glaze).clone().multiplyScalar(.58+.25*hash(variant,553));
 plaque(b,F,x-W+.03,x+W-.03,y+.065,y+h-.055,depth+.011,lower);
 plaque(b,F,x-W+.04,x+W-.035,y+h*.52,y+h-.055,depth+.016,glow?0x999281:glaze);
 if(glow)plaque(b,F,x-W+.09,x+W-.09,y+.106,y+h*.50,depth+.018,0xb38c5f,'towerlight');
 const blind=variant%7===3;
 if(blind){
  plaque(b,F,x-W+.07,x+W-.07,y+h*.57,y+h*.89,depth+.021,0x978b75);
  for(let i=0;i<5;i++)plaque(b,F,x-W+.07,x+W-.07,y+h*(.568+i*.067),y+h*(.574+i*.067),depth+.024,0x6f6759);
 }
 plaque(b,F,x-.028,x+.026,y+.03,y+h-.02,depth+.033,shade);
 plaque(b,F,x-W,x+W,y+h*.49,y+h*.53,depth+.028,shade);
 sill(b,F,x,y,w,lintel);
 if(arch){
  const rise=w*.21;
  for(let i=0;i<9;i++){
   const a=i/9,bx=(i+1)/9;
   const curve=t=>y+h+.08+rise*Math.sin(Math.PI*t);
   const l=x-W-.14+(w+.28)*a,r=x-W-.14+(w+.28)*bx;
   b.trim.quad(F.p(l,curve(a),depth+.025),F.p(r,curve(bx),depth+.025),
    F.p(r,curve(bx)+.132,depth+.025),F.p(l,curve(a)+.132,depth+.025),F.n,null,col(hash(i,variant)>.48?lintel:0x9e8974));
  }
 }else slab(b,F,x-W-.08,x+W+.08,y+h+.07,y+h+.146,0,depth+.12,lintel);
}
function storefront(b,F,x,y,w,style,index,awning=false,door=true){
 const W=w/2,frame=[0x3b4c44,0x3c3932,0x484036,0x594335,0x3b484d][style%5],
  bulkhead=[0x5e6b60,0x514944,0x645546,0x724e42,0x6d6a59][style%5],
  bg=[0x515656,0x434849,0x595348,0x5f4838,0x4d5355][style%5];
 plaque(b,F,x-W,x+W,y+.045,y+3.34,.033,frame);
 plaque(b,F,x-W+.095,x+W-.095,y+.55,y+2.94,.045,bg);
 plaque(b,F,x-W+.11,x+W-.11,y+2.40,y+2.91,.048,0x777e7c);
 plaque(b,F,x-W+.072,x+W-.072,y+.088,y+.53,.052,bulkhead);
 const widthPer=w*.32;
 for(let k=-1;k<=1;k++){
  const v=x+k*widthPer,span=widthPer*.455;
  const mass=hash(index,k+7);
  plaque(b,F,v-span,v+span,y+.61,y+2.38,.051,col(bg).clone().multiplyScalar(.63+mass*.55));
  if(style===1||style===2){
   for(let i=0;i<2;i++){
    const level=y+.81+i*.55;
    plaque(b,F,v-span+.12,v+span-.14,level,level+.073,.054,0x78604a);
    for(let j=0;j<3;j++){
     const u=v-span+.15+j*(2*span-.32)/3;
     if(hash(i*7+j,index)>.32)plaque(b,F,u,u+.05+hash(j,i)*.07,level+.07,level+.17+hash(i*17,j)*.18,.058,
      j%6===0?0xa99674:j%5===1?0x9e685d:j%4===2?0x6c7b75:0xa18d75);
    }
   }
  }else if(style===3&&k!==1){
   plaque(b,F,v-span+.07,v+span-.12,y+1.22,y+1.35,.054,0x9d8969);
   plaque(b,F,v-span+.11,v+span-.09,y+1.35,y+1.61,.056,k===0?0x8c7560:0x8a7a58);
  }
  if((index+k)%5===0){
   plaque(b,F,v-span+.04,v+span-.04,y+2.51,y+2.82,.059,0xb89460,'towerlight');
   if(k!==0)plaque(b,F,v-span+.12,v+span-.10,y+1.55,y+2.26,.061,0x4e4438,'towerlight');
  }
 }
 for(const f of [-.462,-.164,.164,.462])plaque(b,F,x+w*f-.027,x+w*f+.027,y+.49,y+2.96,.069,frame);
 plaque(b,F,x-W+.10,x+W-.10,y+2.40,y+2.45,.067,frame);
 if(door){
  const coord=x+(index%2===0?1:-1)*w*.344,dw=.40;
  plaque(b,F,coord-dw-.033,coord+dw+.033,y+.02,y+2.22,.078,frame);
  plaque(b,F,coord-dw+.037,coord+dw-.037,y+.20,y+2.17,.082,0x434e4c);
  plaque(b,F,coord-dw+.055,coord+dw-.055,y+.25,y+.48,.085,bulkhead);
  plaque(b,F,coord+dw-.12,coord+dw-.075,y+.89,y+1.16,.091,0xaaa297);
 }
 const sign=[0x465450,0x655043,0x3d494b,0x985941,0x5d5850][style%5];
 slab(b,F,x-W-.04,x+W+.04,y+2.98,y+3.33,.031,.134,sign);
 if(awning){
  const stripes=style===0||style===2;
  const N=stripes?Math.max(8,Math.floor(w/.167)):6;
  for(let i=0;i<N;i++){
   const a=x-W-.08+(w+.16)*i/N,z=x-W-.08+(w+.16)*(i+1)/N;
   const t=stripes&&i%2?sign:style===3?0x986046:stripes?0xa69d8a:0x666558;
   surface(b,[F.p(a,y+3.15,.13),F.p(z,y+3.15,.13),F.p(z,y+2.67,.93),F.p(a,y+2.67,.93)],t,'trim');
   plaque(b,F,a,z,y+2.58,y+2.68,.929,t);
  }
 }
}
const FONT={
 S:['22','02','01','21','20','00'], F:['00','02','22','02','01','21'], P:['00','02','22','21','01'], I:['10','12'], E:['20','00','02','22','02','01','21'], M:['00','02','11','22','20'],
 R:['00','02','22','21','01','20'], C:['22','02','00','20'], B:['00','02','22','21','01','21','20','00'],
 U:['02','00','20','22'], L:['02','00','20'], D:['00','02','12','22','20','00'], N:['00','02','20','22'],
 O:['00','02','22','20','00'], G:['22','02','00','20','21','11'], A:['00','11','12','21','20','21','01'],
 T:['02','22','12','10'], K:['00','02','01','22','01','20'], H:['02','00','01','21','20','22'], '.':['00','10']
};
function letters(b,F,words,x,y,h,d,c,m='trim'){
 const step=h*.675;
 for(const [i,letter] of [...words].entries()){
  const code=FONT[letter];if(!code)continue;
  const p=x+step*(i-(words.length-1)*.5)-h*.23;
  for(let k=1;k<code.length;k++){
   const [a,A]=[...code[k-1]].map(Number),[n,N]=[...code[k]].map(Number);
   slat(b,F,p+a*h*.23,y+A*h*.5,p+n*h*.23,y+N*h*.5,h*.10,d,c,m);
  }
 }
}
function roofPoly(ring,b,flat,y,shade){
 polygon(b.roof,[ring],y+flat,col(shade),.57);
}
function gable(b,F,s,ground,w,h,eaves,inset,depth,seed){
 const a=s-w*.5,bx=s+w*.5,base=ground+eaves,peak=base+h,o=.066;
 const darkRoof=col(slate).clone().multiplyScalar(.83+hash(seed,32)*.30);
 b.trim.face(F.p(a,base,o),F.p(bx,base,o),F.p(s,peak,o),F.n,[[0,0],[1,0],[.5,1]],col(plaster).clone().multiplyScalar(.91+hash(seed,5)*.18));
 for(const z of [a,bx]){
  surface(b,[F.p(z,base+.02,.23),F.p(z,base+.02,-depth),F.p(s,peak+.09,-inset),F.p(s,peak+.09,.23)],darkRoof);
  slat(b,F,z,base,s,peak,.236,.151,timber);
  slat(b,F,z,base+.066,s,peak+.066,.043,.195,0x837058);
 }
 slat(b,F,a,base+.10,bx,base+.10,.15,.11,timber);
 for(let i=-2;i<=2;i++){
  const x=s+i*w*.155,top=peak-Math.abs(x-s)/(w*.5)*h-.12;
  slat(b,F,x,base+.12,x,top,.139,.106,timber);
 }
 for(const d of [-1,1]){
  slat(b,F,s+d*w*.14,base+h*.45,s+d*w*.34,base+.13,.10,.111,timber);
  slat(b,F,s,base+h*.64,s+d*w*.16,base+h*.49,.098,.115,timber);
 }
 if(h>1.49){
  const glassW=Math.min(1.25,w*.28);
  for(let i=-1;i<=1;i++)window(b,F,s+i*glassW*.43,base+.24,glassW*.39,h*.37,{shade:timber,lintel:bronze,variant:seed+i,depth:.099});
 }
}
function longRoof(b,F,a,z,y,eave,ridge,depth,shade){
 const p=(s,Y,d)=>F.p(s,y+Y,d);
 surface(b,[p(a,eave,.12),p(z,eave,.12),p(z,ridge,-depth*.52),p(a,ridge,-depth*.52)],shade);
 surface(b,[p(a,ridge,-depth*.52),p(z,ridge,-depth*.52),p(z,eave,-depth),p(a,eave,-depth)],col(shade).clone().multiplyScalar(.84));
 for(const k of [a,z])b.trim.face(p(k,eave,0),p(k,ridge,-depth*.52),p(k,eave,-depth),[F.u*(k===a?-1:1),0,F.v*(k===a?-1:1)],[[0,0],[.5,1],[1,0]],col(0x7c6a5b));
 slab(b,F,a,z,y+eave-.124,y+eave+.03,.014,.165,0x51473a);
}
function eaveBrackets(b,F,y,sp=.40){
 for(let i=.23;i<F.l-.19;i+=sp){
  const h=.16+.1*hash(i*10,F.l*100);
  relief(b,F,i,y,.105,h,.28,0x51463a);
 }
}
function clockFace(b,F,x,y,R){
 const dx=F.l*.19;
 plaque(b,F,x-dx,x+dx,y-R-.31,y+R+.19,.083,0x473d31);
 b.trim.face(F.p(x-dx-.13,y+R+.18,.103),F.p(x+dx+.13,y+R+.18,.103),F.p(x,y+R+.95,.13),F.n,[[0,0],[1,0],[.5,1]],col(0x504337));
 for(let i=0;i<32;i++){
  const a=i/32*Math.PI*2,z=(i+1)/32*Math.PI*2;
  const ring=(f,t,d)=>F.p(x+R*f*Math.cos(t),y+R*f*Math.sin(t),d);
  b.trim.face(F.p(x,y,.142),ring(.91,a,.141),ring(.91,z,.141),F.n,[[.5,.5],[0,0],[1,0]],col(0xb9bdb1));
  b.trim.quad(ring(.91,a,.143),ring(1.05,a,.145),ring(1.05,z,.145),ring(.91,z,.143),F.n,null,col(0x544b3b));
 }
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,u=Math.cos(a),v=Math.sin(a);
  slat(b,F,x+R*.72*u,y+R*.72*v,x+R*.88*u,y+R*.88*v,.048,.157,0x55594e);
 }
 slat(b,F,x,y,x-R*.24,y+R*.46,.070,.164,0x34332f);
 slat(b,F,x,y,x+R*.57,y+R*.22,.041,.164,0x34332f);
}
function tower(b,y){
 // The preserved corner wall chord defines the turret rotation, not a cardinal grid.
 const P=[-5035.6,1512],Q=[-5031.2,1513.2],L=Math.hypot(Q[0]-P[0],Q[1]-P[1]),s0=Math.atan2(Q[1]-P[1],Q[0]-P[0]);
 const a=s0+Math.PI*.50,M=shift(P,Q,.5),r=L/(2*Math.sin(Math.PI/8)),cr=r*Math.cos(Math.PI/8);
 const cx=M[0]-Math.cos(a)*cr,cz=M[1]-Math.sin(a)*cr;
 const ring=(radius)=>Array.from({length:8},(_,i)=>{
  const t=a+Math.PI/8-i*Math.PI/4;
  return [cx+Math.cos(t)*radius,cz+Math.sin(t)*radius];
 });
 const R=ring(r),E=ring(r+.30);
 for(const [i,F] of edges(R).entries()){
  masonry(b,F,y,3.61,0xb7ad9c,i+12,true);
  plaque(b,F,0,F.l,y+3.58,y+14.73,0,col(plaster).clone().multiplyScalar(.90+hash(i,0)*.16));
  for(const [h,w,c,d] of [[.28,.17,0x8e8271,.10],[3.40,.20,0x5f584e,.12],[4.21,.16,0x5c5245,.17],[12.73,.108,0x514638,.103],[14.04,.16,0x82725e,.18],[14.51,.28,0x67523e,.21]])slab(b,F,0,F.l,y+h,y+h+w,0,d,c);
  // Opening with shallow segmented stone arch. Four exposed facets carry the historic skin.
  if(F.n[2]>.15||F.n[0]<-.58){
   storefront(b,F,F.l*.50,y+.18,F.l*.71,0,i,i!==0);
   letters(b,F,'S.S. PIERCE',F.l*.5,y+3.68,.235,.178,0xc8ad76);
   window(b,F,F.l*.5,y+4.52,1.49,2.68,{shade:0x4d4035,lintel:0x9b8c75,arch:true,variant:5+i});
   if(i===0||i===7)clockFace(b,F,F.l*.5,y+10.54,.79);
   else window(b,F,F.l*.5,y+9.10,1.02,1.78,{shade:timber,lintel:bronze,arch:true,variant:8+i});
  }
  eaveBrackets(b,F,y+14.36,.40);
 }
 const o=[cx,y+22.36,cz];
 for(let i=0;i<8;i++){
  const A=E[i],B=E[(i+1)%8],top=[A[0],y+14.82,A[1]],end=[B[0],y+14.82,B[1]];
  surface(b,[top,end,o],col(slate).clone().multiplyScalar(.82+.25*hash(i,833)));
  // Lap joints are original slate geometry, not a traced photo texture.
  const center=[(A[0]+B[0])*.5,(A[1]+B[1])*.5];
  const lx=(center[0]-cx)*.005,lz=(center[1]-cz)*.005;
  const lift=(p,t)=>[p[0]+(cx-p[0])*t+lx,y+14.82+7.54*t+.017,p[1]+(cz-p[1])*t+lz];
  for(let j=1;j<26;j++){
   const t=j/26+.003*(hash(j,i)-.5);
   surface(b,[lift(A,t),lift(B,t),lift(B,t+.0033),lift(A,t+.0033)],j%4===0?0x5e6570:0x666f7b);
  }
  surface(b,[lift(A,.003),lift(B,.003),lift(B,.017),lift(A,.017)],0x697264);
 }
 addBox(b.trim,cx,y+22.94,cz,.055,1.22,.055,col(0x353a33));
 addBox(b.trim,cx,y+23.24,cz,.875,.046,.05,col(0x45443a));
 addBox(b.trim,cx+.32,y+23.32,cz,.21,.095,.05,col(0x45443a));
 addBox(b.trim,cx,y+22.76,cz,.045,.049,.47,col(0x45443a));
}
function timberPanels(b,F,y,a,z,seed){
 if(z-a<1.55)return;
 plaque(b,F,a,z,y+3.44,y+8.30,.011,plaster);
 const N=Math.ceil((z-a)/2.68),w=(z-a)/N;
 for(let i=0;i<N;i++){
  const X=a+(i+.5)*w;
  slat(b,F,X-w*.50,y+3.46,X-w*.50,y+8.34,.166,.064,timber);
  slat(b,F,X+w*.46,y+3.57,X-w*.48,y+4.16,.099,.060,timber);
  slat(b,F,X-w*.46,y+3.57,X+w*.48,y+4.16,.099,.058,timber);
  const trefoil=hash(i,seed)>.71;
  if(!trefoil){
   for(const d of [-1,1])window(b,F,X+w*.24*d,y+4.44,.69,2.13,{shade:timber,lintel:bronze,variant:seed+i+d,depth:.057});
  }else{
   slat(b,F,X-w*.46,y+4.22,X+w*.48,y+7.89,.115,.049,timber);
   slat(b,F,X+w*.46,y+4.22,X-w*.48,y+7.89,.115,.047,timber);
  }
 }
 for(const dy of [3.48,4.17,6.71,8.17])slab(b,F,a,z,y+dy,y+dy+.116,.002,.105,timber);
}
function cornice(b,F,x,z,y,tone,depth=.17){
 for(const [h,d,shade] of [[-.28,depth*.56,tone],[-.12,depth*.81,col(tone).clone().multiplyScalar(.84)],[.02,depth,col(tone).clone().multiplyScalar(1.07)]])
  slab(b,F,x,z,y+h,y+h+.094,0,d,shade);
}
const corner=[-5033.4,1512.6];
function* pierce(b,ring,y){
 roofPoly(ring,b,8.29,y,0x656963);
 for(const [i,F] of edges(ring).entries()){
  const near=Math.min(Math.hypot(F.a[0]-corner[0],F.a[1]-corner[1]),Math.hypot(F.b[0]-corner[0],F.b[1]-corner[1]));
  const beacon=F.n[2]>.77&&F.l>56;
  const harvard=F.n[0]<-.47&&F.n[2]>.61&&F.l>50;
  const primary=beacon||harvard;
  if(near<2.8&&F.l<5.1)continue; // turret face owns the chamfer
  // Distinct building parts measured from the corner along Harvard and Beacon;
  // the overlaid gables face both streets, wrapping one continuous pedestrian corner.
  if(primary){
   yield;
   const nearB=Math.hypot(F.b[0]-corner[0],F.b[1]-corner[1])<Math.hypot(F.a[0]-corner[0],F.a[1]-corner[1]);
   const local=s=>nearB?F.l-s:s;
   const end=beacon?39.4:43.6,start=2.76;
   const [a,z]=[local(start),local(end)].sort((l,r)=>l-r);
   const foot=[local(0),local(start+.43)].sort((l,r)=>l-r);
   masonry(b,F,y-.38,3.87,0x887265,i+2);
   plaque(b,F,0,F.l,y+3.49,y+8.32,0,0x9d816e);
   plaque(b,F,...foot,y-.32,y+8.33,.006,0xc0b39a);
   timberPanels(b,F,y,a,z,i);
   yield;
   longRoof(b,F,a,z,y,8.36,13.24,13.05,slate);
   for(const [x,w,h,d] of (harvard?[[9.4,7.34,4.23,6.4],[19.5,6.3,3.8,4.0],[32.1,8.7,4.64,6.7],[39.9,4.25,2.45,3.32]]:[[10.2,8.05,4.56,5.76],[24.2,6.78,3.71,4.90],[34.89,5.16,2.72,4.8]]))
    gable(b,F,local(x),y,w,h,8.29,d,d,i*331+x);
   for(let along=4.2,j=0;along<F.l-.85;along+=4.30,j++){
    if(j%4===0)yield;
    const L=local(along),W=Math.min(3.62,(F.l-along)*1.72);
    if(W<.8)continue;
    const sourceStyle=beacon?[1,1,0,0,3,0,2,4]:[0,0,3,0,4,1,2,3];
    storefront(b,F,L,y+.09,W,sourceStyle[j%sourceStyle.length],i*43+j,along<end-1&&j%5!==3);
    if(along>end){
     for(const dy of [4.48,7.59])window(b,F,L,y+dy,1.70,1.93,{variant:i+j,depth:.051,shade:0x6a5b48,lintel:0xc5b095,arch:false});
     plaque(b,F,L-2.14,L+2.14,y+8.32,y+10.82,.017,0xb5a490);
    }
   }
   if(beacon){
    const x=local(45.2);
    letters(b,F,'BOOKS',x,y+3.078,.185,.142,0xd6c3a0);
   }
   const bounds=[local(end),local(F.l)].sort((l,r)=>l-r);
   cornice(b,F,...bounds,y+10.84,0xb8a58c,.23);
   const R=Array.from([F.p(bounds[0],0),F.p(bounds[1],0),F.p(bounds[1],0,-7.2),F.p(bounds[0],0,-7.2)],v=>[v[0],v[2]]);
   roofPoly(R,b,10.83,y,0x6d6d60);
  }else{
   if(i%6===0)yield;
   masonry(b,F,y-.44,8.73,0xa48b72,i+2);
   if(F.l>3.25){
    const n=Math.round(F.l/4),w=F.l/n;
    for(let j=0;j<n;j++){
     const x=w*(.5+j);
     if(j%3===1)storefront(b,F,x,y+.05,Math.min(w*.81,3.55),4,i+j*15,false,true);
     else window(b,F,x,y+.79,1.17,1.99,{variant:i+j,shade:timber,lintel:ochre});
     window(b,F,x,y+4.67,1.40,2.09,{variant:i+j+2,shade:timber,lintel:ochre});
    }
    cornice(b,F,0,F.l,y+8.29,0x9c8971,.135);
   }
  }
 }
 yield;
 tower(b,y);
}

function* rowhouse(b,ring,y,kind,seed){
 // Keep the submitted roofprint and only specialize front-facing shop bays.
 // Small bays are windows, not invented gaps through the source footprint.
 const h=kind==='west'?9.35:kind==='south'?8.88:6.25;
 const body=kind==='west'?0xb4a386:kind==='south'?0xc3b9a7:0xb6a281;
 const cap=kind==='west'?0x6f6656:kind==='south'?0x777466:0x746c60;
 for(const [i,F] of edges(ring).entries()){
  if(i%6===0)yield;
  const faceBeacon=F.n[2]>.64&&kind==='west'||F.n[2]<-.64&&kind!=='west';
  const faceHarvard=F.n[0]>.75&&kind!=='east'||F.n[0]<-.80&&kind==='east';
  const storefronts=F.l>7.5&&(faceBeacon||faceHarvard);
  const variation=col(body).clone().multiplyScalar(.91+.13*hash(i+23,seed));
  masonry(b,F,y-.44,h+.44,variation,i+2,true);
  if(F.l<2.6)continue;
  const count=Math.max(1,Math.floor(F.l/(storefronts?4.75:3.26))),step=F.l/count;
  for(let k=0;k<count;k++){
   if(k%5===0&&F.l>12)yield;
   const x=step*(k+.50),v=Math.min(step*.68,storefronts?3.56:1.45),j=i*17+k;
   if(storefronts){
    storefront(b,F,x,y+.14,v,kind==='west'?(k+1)%5:kind==='east'?3:(k+2)%5,j,kind!=='east'&&k%3!==1);
    const storefrontFloor=k%4===0&&kind==='west';
    if(storefrontFloor)letters(b,F,'BOOKS',x,y+3.128,.171,.145,0xe6c9a1);
    else if(k%5===2)letters(b,F,'CAFE',x,y+3.108,.189,.145,0xd0bf9d);
    relief(b,F,x+step*.435,y+1.94,Math.min(.33,step*.095),3.89,.239,cap);
   }else if(k%5!==2)window(b,F,x,y+.71,v,1.82,{shade:0x534d40,variant:j,arch:false});
   for(let t=0;t<(kind==='east'?1:2);t++){
    const width=Math.min(1.18,step*.246),s=y+4.03+t*2.62;
    if(storefronts&&kind!=='east'){
     for(const u of [-1,1])window(b,F,x+u*width*.59,s,width*.89,1.70,{variant:j+3*t+u,shade:0x595546,lintel:ochre,arch:kind==='west'});
    }else window(b,F,x,s,width*1.28,1.42,{variant:j+t*11,shade:0x594a3b,lintel:ochre,arch:kind==='east'});
   }
   if(storefronts&&k%3===2&&kind!=='east'){
    slab(b,F,x-step*.39,x+step*.38,y+h-.05,y+h+.49,0,.125,variation);
    slab(b,F,x-step*.42,x+step*.42,y+h+.42,y+h+.52,0,.225,ochre);
   }
  }
  if(faceBeacon&&kind==='south'){
   // The South frontage is the classical Brookline Trust corner: deeper
   // plinth and tall vertical divisions, without modern bank advertising.
   for(let s=1.55;s<F.l-.54;s+=3.49){
    relief(b,F,s,y+4.83,.41,6.70,.33,0xc7bda5);
    relief(b,F,s,y+8.10,.59,.22,.32,0xcbc2ad);
    relief(b,F,s,y+1.52,.66,.32,.36,0xa9a192);
   }
  }
  cornice(b,F,0,F.l,y+h,cap,.24);
  cornice(b,F,0,F.l,y+3.55,kind==='west'?0xa99578:0xbab09e,.155);
 }
 roofPoly(ring,b,h,y,cap);
}
function coolidgeCinema(b,ring,y){
 const height=9.53,cream=0xc3b49e,veneer=0xa59c87,oxblood=0x65383c;
 roofPoly(ring,b,height,y,0x6b6b64);
 for(const [i,F] of edges(ring).entries()){
  const face=F.n[2]<-.72;
  masonry(b,F,y-.47,height+.47,face?0xbaa994:0xb2a48c,i+58,true);
  cornice(b,F,0,F.l,y+height,0xb5a590);
  if(!face)continue;
  for(let j=0;j<11;j++){
   const x=F.l*(j+.50)/11;
   window(b,F,x,y+5.37,1.18,2.31,{variant:i+j,shade:0x635c50,lintel:cream});
   const lean=F.l*j/11;
   relief(b,F,lean+.29,y+6.16,.186,5.39,.17,veneer);
   storefront(b,F,x,y+.14,Math.min(2.77,F.l/11-.29),j===4||j===5?4:(j+2)%5,i+j*15,false);
  }
  const x=F.l*.44,v=.86,yl=y+4.46,yr=y+10.59;
  // Stepped Art Deco blade/neon, a radiating upper fin and the original
  // low wraparound marquee. Timetables and current films are not simulated.
  slab(b,F,x-v*.54,x+v*.54,yl,yr,0,1.29,oxblood);
  for(const i of [-1,1]){
   const j=x+i*v*.5;
   plaque(b,F,j-.031,j+.031,yl+.16,yr-.02,1.306,0xb44c58);
   plaque(b,F,j-.023,j+.023,yl+.18,yr-.04,1.315,0xe52653,'towerlight');
  }
  for(const [i,c] of [...'COOLIDGE'].entries()){
   letters(b,F,c,x,yr-.69-i*.61,.39,1.326,0xbec6bd);
   letters(b,F,c,x,yr-.69-i*.61,.39,1.334,0xa4bbc0,'towerlight');
  }
  const top=(x,y,d)=>F.p(x,y,d);
  for(const k of [1,2,3]){
   const width=v*.6+k*.146,H=k*.33, D=1.26+k*.101;
   b.trim.quad(top(x-width,yr+.01,D),top(x+width,yr+.01,D),top(x+width*1.24,yr+H+.28,D-.39),top(x-width*1.24,yr+H+.28,D-.39),F.n,null,col(0x493b45));
   const tint=k===2?0x4877b2:0x4372ac;
   slat(b,F,x-width,yr+.032,x-width*1.24,yr+H+.294,.058,D+.014,tint,'towerlight');
   slat(b,F,x+width,yr+.032,x+width*1.24,yr+H+.294,.058,D+.014,tint,'towerlight');
   slat(b,F,x-width*1.24,yr+H+.29,x+width*1.24,yr+H+.29,.057,D-.374,tint,'towerlight');
  }
  const c=x+.02,left=c-4.17,right=c+4.32;
  slab(b,F,left,right,y+3.04,y+4.34,0,1.52,0x674535);
  plaque(b,F,left+.043,right-.045,y+3.28,y+4.11,1.523,cream);
  plaque(b,F,left+.08,right-.08,y+3.29,y+4.09,1.531,0xa89d78,'towerlight');
  plaque(b,F,left,right,y+4.15,y+4.23,1.537,0xba5040);
  plaque(b,F,left,right,y+4.25,y+4.31,1.541,0xc23428,'towerlight');
  for(let k=0;k<3;k++)plaque(b,F,left+.098,right-.098,y+3.32+k*.272,y+3.36+k*.272,1.556,0x6e695c);
  letters(b,F,'COOLIDGE',c,y+3.85,.158,1.562,0x403932);
  letters(b,F,'CLASSICS',c,y+3.58,.131,1.562,0x443c32);
  letters(b,F,'MIDNITES',c,y+3.35,.130,1.562,0x433d3a);
 }
}
export function streetfrontRecords(data){
 const records=[];
 for(const [key,id,kind] of SITES){
  const raw=data.tiles[key]?.b?.find(r=>r[3]===id);
  if(!raw)continue;
  const [ox,oz]=key.split(',').map(t=>Number(t)*data.tileSize);
  const rings=unpack(raw[4],data.scale).map(r=>r.map(([x,z])=>[x+ox,z+oz]));
  if(rings[0]?.length>2)records.push({id,kind,rings});
 }
 return records;
}
const siteById=new Map(SITES.map(([key,id,kind])=>[id,{key,kind}]));
// World coordinates place the ornament; the ordinary city tile still owns the
// terrain and lifetime. Shift each vertex exactly once, and yield within
// the hero blocks so tile construction stays cooperative with rendering.
function localBatch(batch,ox,oz){
 const v=p=>[p[0]-ox,p[1],p[2]-oz];
 return {
  quad(a,b,c,d,n,uv,color){batch.quad(v(a),v(b),v(c),v(d),n,uv,color)},
  face(a,b,c,n,uv,color){batch.face(v(a),v(b),v(c),n,uv,color)}
 };
}
export function* renderStreetfrontTile(b,id,rings,ox,oz,base,ground){
 const site=siteById.get(id);
 if(!site||site.key!==Math.floor(ox/384)+','+Math.floor(oz/384)||!rings[0]?.length)return false;
 const w=rings[0].map(([x,z])=>[x+ox,z+oz]);
 const target=Object.fromEntries(['roof','trim','bank','towerlight'].map(k=>[k,localBatch(b[k],ox,oz)]));
 const foundation=site.kind==='pierce'?ground(-5031-ox,1506.5-oz)-.105:base;
 if(site.kind==='pierce')yield* pierce(target,w,foundation);
 else if(site.kind==='cinema'){yield;coolidgeCinema(target,w,foundation);}
 else yield* rowhouse(target,w,foundation,site.kind,id);
 return true;
}

export const COOLIDGE_TREE_PITS=[
 // Approximate curb-side planting string, interrupted at Harvard Street.
 // x/z use the 2025 survey projection; the crown radii/species are reconstructions.
 [-5121.0,1554.5,6.6,2.21],[-5090.3,1542.8,5.9,1.85],[-5076.8,1537.1,6.0,1.98],
 [-5020.2,1511.9,6.8,2.36],[-5003.1,1504.7,7.2,2.62],[-4984.6,1497.6,6.4,2.11],[-4964.1,1488.9,6.9,2.39],
 [-5000.0,1549.3,6.4,2.06],[-4977.2,1539.2,6.9,2.19],
];
export function addCoolidgeStreetscape(b,trees,ground){
 const u=.925,v=-.38; // pits respect the approximate Beacon Street axis.
 for(const [i,[x,z,h,r]] of COOLIDGE_TREE_PITS.entries()){
  const V=(a,d)=>[x+u*a-v*d,z+v*a+u*d];
  const corners=[V(-.76,-.59),V(.76,-.59),V(.76,.59),V(-.76,.59)];
  groundPolygon(b.trim,[corners],(x,z)=>ground(x,z)+.171,col(0x625849),1.42);
  const y=ground(x,z)+.195;
  for(let j=-4;j<=4;j++){
   const [a,d]=V(0,j*.109);
   addBox(b.trim,a,y,d,1.33,.028,.029,col(j%2?0x494941:0x56534b),Math.atan2(v,u));
  }
  trees.push([x,z,h,27260+i*734,ground(x,z)+.15,r]);
 }
}
