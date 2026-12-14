import * as T from 'three';
import {carSideX,sideDoors} from './trainSpec.js';
import {trainStair} from './train-stairs.js';
import {mix,silk} from './trainGeo.js';

// Pullman-Standard saloon only. These finish parameters, step trims and seat
// envelopes do not replace the exterior or operator's compartment materials.
const lampX=.78,pitch=.814,lampOrigin=-3.810;
const curveX=1.182,curveY=3.146;
const crown=(x)=>curveY-.386*Math.pow(Math.min(1,Math.abs(x)/curveX),2.65);
const floorUV=(x,y,z)=>[x*.84,z*.84];
const frag=`
varying vec3 vPcc;
varying vec3 vPccDir;
varying vec3 vPccNormal;
uniform vec3 pccFinish;
float pccWave(float z){return abs(fract((z+3.810)/.814+.5)-.5)*.814;}
float pccFleck(vec2 u){
 vec3 f=fract(u.xyx*vec3(.1031,.1172,.1373));
 f+=dot(f,f.yzx+17.17);return fract((f.x+f.y)*f.z);
}
`;
const finish=`
 vec3 P=vPcc,N=normalize(vPccNormal),V=normalize(vPccDir);
 if(dot(N,V)<0.)N=-N;
 vec3 R=reflect(-V,N);
 float K=pccFinish.x, rough=pccFinish.y, shine=pccFinish.z;
 float h=2.985-P.y,nearWall=smoothstep(.54,1.08,abs(P.x));
 float diffuseWarm=0.,glint=0.,ribbon=0.,above=0.;
 for(int side=0;side<2;++side){
  float LX=side==0?-.78:.78;
  float nearest=(floor((P.z+3.810)/.814+.5)*.814-3.810);
  vec3 D=vec3(LX-P.x,h,nearest-P.z);
  float d2=dot(D,D)+.025;
  diffuseWarm+=(.13+.77*max(0.,dot(N,D)*inversesqrt(d2)))*inversesqrt(.69+d2);
  float t=h/((R.y<0.?-1.:1.)*max(.012,abs(R.y)));
  vec3 at=P+R*t;
  float off=abs(at.x-LX), zDist=pccWave(at.z);
  float nearBulb=smoothstep(-4.19,-3.97,at.z)*(1.-smoothstep(5.44,5.81,at.z))*step(0.,t);
  float softness=.062+rough*.13+abs(t)*(.026+rough*.045);
  float f=length(vec2(off,zDist*.88))/softness;
  glint+=nearBulb/(1.+pow(f,4.2));
  ribbon+=nearBulb/(1.+pow(off/(.036+rough*.12+abs(t)*.029),2.8));
  above+=exp(-.48*d2);
 }
 float wear=pccFleck(floor(P.xz*226.+P.y*121.));
 float face=pow(1.-clamp(dot(N,V),0.,1.),2.6);
 vec3 tungsten=vec3(1.,.690,.337);
 vec3 diffuseBounce=diffuseColor.rgb*(vec3(.125,.104,.076)+tungsten*(.12+.45*diffuseWarm));
 vec3 lustre=tungsten*(glint*.69+ribbon*.029)*shine;
 if(K>.5&&K<1.5){ // Waxed cream enamel over pressed sheet.
  float sheen=(.92+.18*wear)*(1.-nearWall*.094);
  outgoingLight=(outgoingLight*.57+diffuseBounce*.81+lustre*1.22)*sheen;
 }else if(K>1.5&&K<2.5){ // Nearly black green moulded shells.
  outgoingLight=(outgoingLight*.71+diffuseBounce*.56+lustre*(.88+face*.66))*(.95+.096*wear);
  outgoingLight+=vec3(.030,.065,.061)*face*(.17+ribbon*.58);
 }else if(K>2.5&&K<3.5){ // Warm reflected bulbs and chrome outline.
  outgoingLight=outgoingLight*.84+diffuseBounce*.19+lustre*1.65+tungsten*(.029+.057*face+ribbon*.075);
 }else if(K>4.5){ // Amber-painted crown between contrasting rows of opal domes.
  float crest=smoothstep(.19,.82,abs(P.x));
  float heat=pow(max(0.,above*.62),1.5);
  float brush=.96+.078*wear;
  outgoingLight=(outgoingLight*(.37+.26*crest)+diffuseBounce*.57+lustre*1.58
   +tungsten*(.034+.062*crest)*heat)*brush;
 }else{ // Fluted rubber runner, directional grain; no extra geometric grooves.
  float ridges=.84+.16*cos(P.x*1332.);
  float alias=1.-smoothstep(.2,.78,fwidth(P.x)*114.);
  float broad=1.-smoothstep(.14,.88,abs(P.x));
  float spotted=.915+.125*pccFleck(floor(P.xz*54.));
  outgoingLight=(outgoingLight*.9+diffuseBounce*.63+vec3(.018,.012,.007))
   *mix(1.,ridges,alias)*(.86+.18*wear)*spotted+lustre*.30*(.45+broad*.55);
 }
 #include <opaque_fragment>
`;
function response(material,K,rough,shine){
 const u={value:new T.Vector3(K,rough,shine)};
 material.customProgramCacheKey=()=>'pcc-saloon-physical-v1';
 material.onBeforeCompile=s=>{
  s.uniforms.pccFinish=u;
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   varying vec3 vPcc;varying vec3 vPccDir;varying vec3 vPccNormal;`)
   .replace('#include <project_vertex>',`#include <project_vertex>
    vPcc=position;vPccNormal=normal;vPccDir=transpose(mat3(modelViewMatrix))*(-mvPosition.xyz);`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+frag)
   .replace('#include <opaque_fragment>',finish);
 };
 return material;
}
export function tulipPccMaterials(){
 const physical=(name,color,roughness,metalness,clearcoat,K,shine)=>response(
  new T.MeshPhysicalMaterial({name,color,roughness,metalness,clearcoat,clearcoatRoughness:roughness*.59,envMapIntensity:1.03,side:T.DoubleSide}),K,roughness,shine);
 return {
  pccEnamel:physical('PCC honey-cream baked enamel',0xb4a187,.241,.15,.76,1,.64),
  pccCove:physical('PCC amber wagon-roof lining',0x9b8167,.303,.13,.77,5,.74),
  pccCasing:physical('PCC satin-painted saloon cases',0x948873,.493,.23,.43,1,.25),
  pccFiberglass:physical('PCC dark bottle-green fiberglass',0x0c211d,.189,.094,.91,2,.48),
  pccInsert:physical('PCC graphite-green seat cushion',0x13201f,.268,.05,.68,2,.25),
  pccChrome:physical('PCC saloon polished ring and rail chrome',0xd9d6cc,.132,.87,.59,3,.77),
  pccRunner:physical('PCC fluted charcoal and brown rubber',0x201f1e,.650,.018,.11,4,.11),
  pccTungsten:new T.MeshStandardMaterial({name:'PCC warm opal globe',color:0xffedcb,emissive:0xffca89,emissiveIntensity:2.86,roughness:.28}),
 };
}
function curvedRoof(b,m,a,z,detail){
 const x=[],vertices=[],uv=[],indices=[],n=detail?28:18;
 for(let i=0;i<=n;i++)x.push(curveX*(i/n*2-1));
 for(const [i,X]of x.entries()){
  const y=crown(X);vertices.push(X,y,a,X,y,z);uv.push(i/n,0,i/n,1);
  if(i){const k=i*2;indices.push(k-2,k-1,k,k,k-1,k+1);}
 }
 const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 q.setAttribute('uv',new T.Float32BufferAttribute(uv,2));q.setIndex(indices);q.computeVertexNormals();b.add(q,m.pccCove);
}
function lamp(b,m,x,z,detail,single=false){
 const y=crown(x),r=single?.129:.108,a=detail?16:12;
 b.rod(m.pccCasing,[x,y-.016,z],[x,y+.015,z],r*1.19,a,r*1.24);
 b.rod(m.pccChrome,[x,y-.044,z],[x,y-.018,z],r*1.02,a,r*1.10);
 const globe=new T.SphereGeometry(1,a,detail?7:5,0,Math.PI*2,Math.PI*.39,Math.PI*.61);
 b.add(globe.scale(r,.065,r*.95).translate(x,y-.031,z),m.pccTungsten);
}
function seat(b,m,p,x,z,facing,width,detail){
 const F=p.floor,s=facing,W=width*.5;
 // Preserve the original center, facing, cushion surface height and usable
 // footprint, including the narrow inside half of the left-side pairs.
 const A=-W+.024,B=W-.024,back=z+s*.211;
 b.round(m.pccInsert,x,F+.406,z,width-.013,.081,.423,.034,-s*.027);
 b.round(m.pccFiberglass,x,F+.353,z+s*.013,width,.082,.440,.029);
 const shape=[[-W+.014,.445],[-W+.019,.666],[-W+.039,.812],[-W+.074,.849],[W-.074,.849],[W-.040,.812],[W-.019,.665],[W-.014,.446]];
 const face=(q,y)=>[x+q,F+y,back+s*(.061*(y-.445)/.404+.019*Math.pow(q/W,2))];
 for(const k of [-1,1])b.shape(m.pccFiberglass,shape,[],(a,y)=>{const [X,Y,Z]=face(a,y);return [X,Y,Z+k*.018];});
 if(detail){
  const inset=shape.map(([a,y])=>[a*.89,.465+(y-.445)*.914]);
  b.shape(m.pccInsert,inset,[],(a,y)=>{const [X,Y,Z]=face(a,y);return [X,Y,Z-s*.024];});
 }
 const side=(a,y)=>face(a,y);
 const hoop=[side(A,.449),side(A,.791),side(A+.043,.873),side(A+.079,.904),side(B-.079,.904),
  side(B-.043,.873),side(B,.790),side(B,.451)];
 b.add(new T.TubeGeometry(new T.CatmullRomCurve3(hoop.map(v=>new T.Vector3(...v))),
  detail?16:12,.0165,detail?7:5,false),m.pccChrome);
 for(const k of [-1,1]){
  const X=x+k*width*.265;
  b.rod(m.pccChrome,[X,F+.014,z-s*.138],[X,F+.337,z-s*.094],.016,7);
  b.rod(m.pccCasing,[X,F+.024,z+s*.151],[X,F+.343,z+s*.152],.020,7);
 }
}
function fullRail(b,m,p,s,z,detail){
 const F=p.floor,x=s*.592,h=crown(s*.78)-.056;
 b.rod(m.pccCasing,[x,F+.002,z],[x,F+.024,z],.041,detail?10:7);
 b.rod(m.pccChrome,[x,F+.009,z],[x,F+1.216,z],.019,10);
 b.tube(m.pccChrome,[[x,F+1.11,z],[x,F+1.347,z],[s*.62,F+1.63,z],
  [s*.710,h-.142,z],[s*.759,h-.045,z],[s*.773,h,z]],.0185,detail?8:6);
 if(detail)b.rod(m.pccChrome,[s*.768,h,z],[s*.792,h,z],.026,8);
}
function doorPocket(b,m,p,g,detail){
 const {side:s,z,width,inner,minZ,maxZ}=g,F=p.floor;
 const y=F+.006;
 b.box(m.threshold,s*(inner-.044),y,z,.074,.005,width-.019);
 for(const k of [-1,1]){
  const q=k>0?maxZ+.021:minZ-.021,x=s*.997;
  b.box(m.threshold,s*(inner-.178),y,q,.210,.005,.030);
  const zRail=q+k*.089;
  b.round(m.pccCasing,s*.952,F+.405,zRail,.342,.75,.060,.018);
  b.rod(m.pccChrome,[s*.784,F+.782,zRail],[s*1.126,F+.782,zRail],.021,9);
  b.tube(m.pccChrome,[[x,F+.865,zRail],[x-s*.045,F+.95,zRail+k*.081],
   [x-s*.061,F+1.16,zRail+k*.081],[x-s*.042,F+1.31,zRail]],.020,detail?8:6);
 }
}
function wall(b,m,p,a,z,s,detail){
 const F=p.floor,WB=p.windowBottom,WT=p.windowTop,x=s*(p.width*.5-.107);
 const mid=(a+z)*.5,L=z-a;
 if(L<.08)return;
 const pc=(y)=>s*(carSideX(p,y)-.107);
 const field=(mat,lo,hi)=>b.quad(mat,[pc(lo),lo,a],[pc(lo),lo,z],[pc(hi),hi,z],[pc(hi),hi,a]);
 field(m.pccCasing,F+.043,F+.397);
 field(m.pccEnamel,F+.396,WB-.024);
 field(m.pccEnamel,WT+.009,2.979);
 b.box(m.pccEnamel,x-s*.027,WB-.016,mid,.092,.046,L);
 b.rod(m.pccChrome,[x-s*.068,WB-.044,a],[x-s*.068,WB-.044,z],.010,7);
 b.rod(m.pccChrome,[x-s*.069,WT+.045,a],[x-s*.069,WT+.045,z],.009,7);
 if(detail){
  for(let i=0;i<Math.floor(L/1.04);i++){
   const P=a+(i+.5)*1.04;
   for(const y of [F+.111,WT+.17]){
    b.rod(m.pccChrome,[x-s*.014,y,P],[x-s*.019,y,P],.006,5);
   }
  }
 }
}
export function pccSaloon({b,m,p,atlas,start,end,detail=true}){
 const F=p.floor,L=end-start,mid=(start+end)*.5;
 curvedRoof(b,m,start,end,detail);
 b.box(m.pccRunner,0,F+.0004,mid,1.047,.006,L,0,0,0,floorUV);
 for(const s of [-1,1]){
  b.box(m.pccCasing,s*.522,F+.002,mid,.014,.008,L-.033);
  b.rod(m.pccChrome,[s*.767,crown(.77)-.061,start+.03],[s*.767,crown(.77)-.061,end-.04],.014,8);
  b.rod(m.pccCasing,[s*1.175,crown(1.175)-.013,start+.01],[s*1.175,crown(1.175)-.013,end-.012],.019,8);
  for(let k=-3;k<23;k++){
   const z=lampOrigin+k*pitch;
   if(z>start+.20&&z<end-.15)lamp(b,m,s*lampX,z,detail);
  }
  let fieldStart=start;
  for(const z of sideDoors(p,s)){
   if(z+p.doorW*.5<=start||z-p.doorW*.5>=end)continue;
   const stair=trainStair(p,z,s),x=clampZ(z-p.doorW*.5,start,end);
   if(x>fieldStart+.004)wall(b,m,p,fieldStart,x,s,detail);
   if(stair&&stair.minZ>start-.012&&stair.maxZ<end+.012)doorPocket(b,m,p,stair,detail);
   fieldStart=Math.max(fieldStart,z+p.doorW*.5);
  }
  if(fieldStart<end-.02)wall(b,m,p,fieldStart,end,s,detail);
  let zlast=start;
  const gaps=[];
  for(const z of sideDoors(p,s)){
   if(z-p.doorW*.5>zlast)gaps.push([zlast,z-p.doorW*.5-.10]);
   zlast=Math.max(zlast,z+p.doorW*.5+.1);
  }
  if(end>=zlast)gaps.push([zlast,end]);
  for(const [a,e]of gaps){
   const len=e-a;if(len<.48)continue;
   const n=Math.floor((len+.14)/.90);
   const at=j=>mix(a,e,(j+.55)/n);
   // Posts rise between the seat bays, never through a cushion or an
   // assigned passenger's back, even on the asymmetrical double rows.
   if(n>=2){
    fullRail(b,m,p,s,a+.168,detail);
    for(let j=2;j<n-1;j+=3)fullRail(b,m,p,s,(at(j-1)+at(j))*.5,detail);
    if(n>=4&&e-at(n-1)>.34)fullRail(b,m,p,s,e-.102,detail);
   }
   for(let i=0;i<n;i++){
    const z=mix(a,e,(i+.55)/n),sgn=Math.abs(z)>1?Math.sign(z):-1;
    seat(b,m,p,s*(p.width*.5-.45),z,sgn,.64,detail);
    if(s<0)seat(b,m,p,s*(p.width*.5-.86),z,-1,.39,detail);
   }
   if(detail&&len>2.05){
    const cnt=Math.min(3,Math.floor(len/2.1));
    for(let i=0;i<cnt;i++){
     const z=mix(a,e,(i+.42)/cnt),x=s*1.102,y=2.762;
     b.round(m.pccCasing,x,y,z,.036,.169,.598,.011,0,0,s*.129);
     silk(b,atlas,(i+s)%2?'harbor':'music',[x-s*.023,y,z],.554,.135,[0,0,s],[-s*.129,.992,0]);
    }
   }
  }
 }
 // Central service housings are staggered among the twin opal-globe rows.
 for(const z of [start+1.73,start+4.76,start+7.79]){
  if(z>end-.38)continue;
  const roofY=crown(0);
  b.round(m.pccCasing,0,roofY-.019,z,.886,.064,.362,.026);
  b.round(m.rubber,0,roofY-.051,z,.804,.025,.292,.011);
  for(let i=-5;i<=5;i++)b.box(m.pccChrome,i*.059,roofY-.065,z,.010,.007,.234);
  for(const s of [-1,1])b.rod(m.pccChrome,[s*.414,roofY-.050,z-.128],[s*.414,roofY-.050,z+.128],.007,6);
 }
 for(const z of [start+.33,start+3.76,end-.47])if(z<end-.24)lamp(b,m,0,z,detail,true);
 // Visible cover straps follow the roof profile instead of chopping the dome
 // into a subway-like suspended ceiling. They read as curved enamel seams.
 if(detail)for(let z=start+1.18;z<end-.43;z+=2.44){
  const route=Array.from({length:11},(_,i)=>{const x=(i-5)*.231;return [x,crown(x)-.007,z];});
  b.tube(m.pccCasing,route,.008,5);
 }
 // Low return skirt at the tail, beneath the real PCC's paired rear windows.
 // It creates a continuous end bench beyond the original rows, without
 // replacing any rider's assigned seat or narrowing the passenger aisle.
 if(L>7.5){
  const z=end+.207;
  b.round(m.pccCasing,0,F+.19,z,1.61,.352,.442,.037);
  b.round(m.pccInsert,0,F+.393,z,1.636,.080,.455,.050);
  b.round(m.pccFiberglass,0,F+.650,z+.197,1.665,.446,.086,.032,-.11);
  b.rod(m.pccChrome,[-.791,F+.867,z+.218],[.791,F+.867,z+.218],.012,8);
 }
}
const clampZ=(a,lo,hi)=>Math.max(lo,Math.min(a,hi));
