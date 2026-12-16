import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';

// Evidence distances: the painted surface is a segment of the paid connector,
// while 243/244 describe the separate ADA ramp. Section profiles are reconstructions.
const RAINBOW_RUN=70.104,RAMP_RUN=52.4256;
const finishAt=13.4,curve=.0238,tangent=curve*finishAt;
const arc=z=>.5*(z*Math.hypot(1,curve*z)+Math.asinh(curve*z)/curve);
const endArc=arc(finishAt);
function gradeY(u){
 if(u<5.1)return 0;
 if(u<20.2)return (u-5.1)*.042;
 if(u<22.24)return .6342;
 if(u<46.8)return .6342+(u-22.24)*.071;
 return 2.37796;
}
export const STATE_TRANSFER_SECTIONS=Object.freeze({
 rainbow:Object.freeze({length:RAINBOW_RUN,width:2.93,rise:0,evidence:'current paint, 230 ft segment; no historical timed lights'}),
 ramp:Object.freeze({length:RAMP_RUN,width:2.45,rise:gradeY(RAMP_RUN),evidence:'GTFS 243/244 route length; independent graded walk, not lift 967'})
});
const profileY=[0,.134,.68,1.32,1.94,2.30,2.50,2.75];
const shellD=[0,-.06,-.14,-.16,-.12,.005,.14,.27];
const colors=[0x913930,0x3b5272,0xcaa449,0x355173,0xbf9e4b,0xa14836,0x407354,0x9c4436,0x2f465e,0x3e6954,0xa34737,0x2d5070,0x987c3c,0x463c57];
const spans=[3.56,2.87,2.12,2.58,1.87,1.90,1.99,1.83,1.63,2.18,1.74,1.51,2.03,1.78];
const bandEnd=spans.reduce((a,b)=>a+b,0);
const rem=(u,v)=>(u%v+v)%v;
function band(u){
 let p=rem(u,bandEnd);
 for(let i=0;i<spans.length;i++){if(p<spans[i])return i;p-=spans[i];}
 return 0;
}
export function stateTransferCrossSection(kind,u,x=0){
 const v=STATE_TRANSFER_SECTIONS[kind];if(!v||u<0||u>v.length||Math.abs(x)>v.width*.5+.30)return null;
 let dist=u,d=0,derivative=0;
 if(kind==='rainbow'){
  const target=Math.min(endArc,u);let t=Math.min(finishAt,u);
  for(let i=0;i<4;i++)t-=(arc(t)-target)/Math.hypot(1,curve*t);
  const extra=Math.max(0,u-endArc)/Math.hypot(1,tangent);
  d=.5*curve*t*t+tangent*extra;dist=t+extra;derivative=curve*t;
 }else{
  for(const [a,b,g] of [[5.1,20.2,.042],[22.24,46.8,.071]])
   dist-=Math.max(0,Math.min(u,b)-a)*(1-Math.sqrt(1-g*g));
 }
 const n=Math.hypot(1,derivative);
 return {x:d+x/n,y:kind==='ramp'?gradeY(u):0,z:-dist+x*derivative/n,width:v.width,paint:kind==='rainbow'?band(u):null};
}
function surface(color,{repeat=[1,1],type='stone',roughness=.78}={}){
 const p=new T.MeshStandardMaterial({color,vertexColors:true,roughness,side:T.DoubleSide});
 p.customProgramCacheKey=()=> 'state cross section '+type+':'+repeat.join('/');
 p.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 staUV;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n staUV=uv;');
  const a=type==='brick'?1:0,b=type==='paint'?1:0,c=type==='metalgrid'?1:0,d=type==='tile'?1:0;
  s.fragmentShader='varying vec2 staUV;\n float snh(vec2 p){return fract(sin(dot(mod(p,223.),vec2(41.37,105.97)))*14732.14);}\n'+
   s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 S=staUV*vec2(${repeat[0].toFixed(4)},${repeat[1].toFixed(4)});
   const float brick=${a}.0,coat=${b}.0,grid=${c}.0,tile=${d}.0;
   S.x+=brick*mod(floor(S.y),2.)*.5;
   vec2 px=fract(S),w=max(fwidth(S),vec2(.004));
   float ex=min(px.x,1.-px.x),ey=min(px.y,1.-px.y);
   float e=smoothstep(.016-w.x,.035+w.x,ex)*smoothstep(.022-w.y,.062+w.y,ey);
   float rnd=snh(floor(S)),rnd2=snh(floor(S)+vec2(21.37,3.91));
   vec2 ng=staUV*vec2(6.3,9.4),v=fract(ng);
   v=v*v*(3.-2.*v);
   vec2 k=floor(ng);
   float p0=mix(mix(snh(k),snh(k+vec2(1,0)),v.x),mix(snh(k+vec2(0,1)),snh(k+vec2(1,1)),v.x),v.y)-.51;
   float grit=snh(floor(staUV*42.))-.5,quiet=1.-smoothstep(.21,.68,max(fwidth(staUV.x),fwidth(staUV.y))*42.);
   vec3 chip=vec3(1)+vec3(.47,.25,.02)*(rnd2-.58)*brick;
   float line=mix(.57,1.,e);
   if(coat>.5||brick+grid+tile<.5)line=1.;
   if(grid>.5)line=mix(.33,1.,e);
   diffuseColor.rgb*=chip*line*(1.+(.17*brick+.062*tile+.035)*(rnd-.5)+(.078+.13*coat)*p0+.12*grit*quiet);
   `);
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor+(snh(floor(staUV*10.))-.7)*.12+brick*(1.-e)*.23,0.19,.97);`);
 };
 return p;
}
class Skin{
 constructor(m){this.m=m;this.p=[];this.uv=[];this.c=[];}
 quad(p,uv,c){
  for(const i of [0,1,2,0,2,3]){
   this.p.push(...p[i]);this.uv.push(...uv[i]);const v=c[i%4];this.c.push(v.r,v.g,v.b);
  }
 }
 push(root){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeVertexNormals();
  const m=new T.Mesh(g,this.m);m.receiveShadow=true;root.add(m);
 }
}
export function makeStateTransferStudy(kind,{quality='high'}={}){
 const spec=STATE_TRANSFER_SECTIONS[kind];if(!spec)throw RangeError('Unknown State transfer section');
 const rainbow=kind==='rainbow',w=spec.width,half=w*.5;
 const k=landmarkKit('State rare transfer section: '+kind,quality),{group,box,rod,mat}=k;
 const f=new Skin(surface(rainbow?0x79776d:0x7c756c,{repeat:rainbow?[4.55,12.5]:[.622,.715],type:rainbow?'brick':'stone',roughness:rainbow?.43:.79}));
 const lhs=new Skin(surface(rainbow?0xffffff:0xc9cac9,{repeat:rainbow?[.48,.42]:[4.6,4.6],type:rainbow?'paint':'tile',roughness:rainbow?.59:.43}));
 const rhs=rainbow?new Skin(surface(0xc8b58e,{repeat:[9.22,10.34],type:'tile',roughness:.64})):lhs;
 const treadColor=new Skin(surface(0x9f5428,{repeat:[9.22,10.34],type:'tile',roughness:.69}));
 const gird=new Skin(surface(rainbow?0x343a3d:0xc3c2b7,{repeat:rainbow?[2.5,2.5]:[90.1,90.1],type:rainbow?'stone':'metalgrid',roughness:.86}));
 const channel=new Skin(surface(0x666464,{repeat:[.55,.31],type:'stone',roughness:.9}));
 const rubber=mat(0x282724),steel=mat(0x989892,.4,.53),satin=mat(0xbbbbb5,.29,.53),sill=mat(0x393837,.75),gray=mat(0x70706c),wire=mat(0x31302b);
 const lampBase=mat(0x706d61,.37,.41),beamStrong=mat(0x285083,.66,.13),beamWeak=mat(0x988029,.67,.13);
 const lamp=new T.MeshStandardMaterial({color:0xfbfaed,emissive:0xfcf8ed,emissiveIntensity:2.9,roughness:.29});
 const matrix=new Map(),tone=val=>matrix.get(val)??(matrix.set(val,new T.Color(val)),matrix.get(val));
 const lampSpacing=rainbow?2.42:2.13,wireSpacing=rainbow?2.94:2.04,lampStart=rainbow?1.125:.91,roof=rainbow?2.71:2.34;
 const point=(u,x,y)=>{const q=stateTransferCrossSection(kind,Math.max(0,Math.min(spec.length,u)),x);if(!q)throw Error('section outside mesh profile: '+u+'/'+x);return [q.x,q.y+y,q.z]};
 const yaw=u=>{const a=point(Math.max(0,u-.05),0,0),b=point(Math.min(spec.length,u+.05),0,0);return -Math.atan2(b[0]-a[0],Math.abs(b[2]-a[2]));};
 const blk=(u,x,y,hx,hy,hz,m)=>box(...point(u,x,y),hx,hy,hz,m,yaw(u));
 const color=(u,x,y,which,t,no=0)=>{
  const s=rem(u-lampStart+lampSpacing*.5,lampSpacing)-lampSpacing*.5;
  const b=Math.max(0,Math.abs(s));
  let diffuse=1;
  if(which==='floor'){
   const stripe=Math.exp(-x*x*(rainbow?1.6:1.3)),gloss=Math.exp(-b*b*4.);
   diffuse=(rainbow?.61:.65)+(rainbow?.33:.31)*stripe+(rainbow?.25:.17)*stripe*gloss;
  }else if(which==='wall'){
   const lampWash=(rainbow&&x<0)?.86*Math.exp(-b*b*1.43)*Math.exp(-Math.pow((2.25-y)*1.07,2)):.25*Math.exp(-b*b*.94)*Math.exp(-Math.pow((roof-y-.98)*.82,2));
   diffuse=.59+.41*Math.pow(Math.max(0,y)/roof,.61)+lampWash;
  }else diffuse=rainbow?.73+.19*Math.exp(-b*b/.78):1.45+.32*Math.exp(-b*b/.83);
  const longitudinal=.94+.073*Math.exp(-u*.06)+.022*Math.cos(u*.23+no);
  return tone(t).clone().multiplyScalar(diffuse*longitudinal);
 };
 const strip=(o,u,v,x0,x1,y0,y1,kind,m,bandx=false)=>{
  const p=[point(u,x0,y0),point(v,x0,y0),point(v,x1,y1),point(u,x1,y1)];
  const s=bandx?y0:x0,z=bandx?y1:x1;
  const uv=bandx?[[u,s],[v,s],[v,z],[u,z]]:[[s,u],[s,v],[z,v],[z,u]];
  o.quad(p,uv,[color(u,x0,y0,kind,m),color(v,x0,y0,kind,m),color(v,x1,y1,kind,m),color(u,x1,y1,kind,m)]);
 };
 const samples=new Set([0,spec.length]);
 const grainStep=rainbow?.237:.29;
 for(let u=grainStep;u<spec.length;u+=grainStep)samples.add(u);
 if(rainbow){
  for(let base=0;base<spec.length;base+=bandEnd){let u=base;for(const width of spans){u+=width;if(u<spec.length)samples.add(u);}}
  samples.add(endArc);
 }else for(const u of [5.1,20.2,22.24,46.8])samples.add(u);
 const L=Array.from(samples).sort((a,b)=>a-b);
 for(let i=1;i<L.length;i++){
  const a=L[i-1],b=L[i];if(b-a<.00001)continue;
  for(let j=0;j<10;j++)strip(f,a,b,(j/10-.5)*w,((j+1)/10-.5)*w,0,0,'floor',0xffffff);
  for(let j=1;j<profileY.length&&rainbow;j++)
   strip(lhs,a,b,-half+shellD[j-1],-half+shellD[j],profileY[j-1],profileY[j],'wall',colors[band((a+b)*.5)],true);
  if(rainbow){
   strip(treadColor,a,b,half,half,.053,.194,'wall',0xffffff,true);
   strip(rhs,a,b,half,half,.194,2.21,'wall',0xffffff,true);
   strip(channel,a,b,half,half,2.218,roof,'wall',0xffffff,true);
  }else{
   strip(lhs,a,b,-half,-half,.054,roof,'wall',0xffffff,true);
   strip(rhs,a,b,half,half,.054,roof,'wall',0xffffff,true);
  }
  for(let j=0;j<4;j++)strip(gird,a,b,(j/4-.5)*w,((j+1)/4-.5)*w,roof,roof,'ceiling',0xffffff);
  for(const sign of [-1,1]){
   rod(point(a,sign*(half-.014),.022),point(b,sign*(half-.014),.022),.026,rubber,5);
   if(rainbow&&sign===1){
    rod(point(a,half-.017,2.235),point(b,half-.017,2.235),.019,sill,6);
    for(const [x,y,th] of [[-.030,2.327,.016],[-.085,2.395,.028],[-.114,2.465,.018],[-.126,2.519,.021]])
     rod(point(a,half+x,y),point(b,half+x,y),th,wire,6);
   }
   if(!rainbow)for(const h of [.685,1.003])
    rod(point(a,sign*(half-.112),h),point(b,sign*(half-.112),h),.025,satin,9);
  }
 }
 for(const o of new Set([f,lhs,rhs,treadColor,gird,channel]))if(o.p.length)o.push(group);
 for(let u=lampStart;u<spec.length-1.2;u+=lampSpacing){
  const y=roof-(rainbow?.15:.076),x=rainbow?-.18:0;
  if(rainbow){
   blk(u-.60,0,roof-.102,w+.071,.182,.187,band(u)<4?beamStrong:band(u)%3===0?beamWeak:beamStrong);
   blk(u+.798,0,roof-.085,w+.055,.141,.148,band(u)%4===2?beamWeak:beamStrong);
   const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeRotationY(yaw(u)).multiply(new T.Matrix4().makeRotationZ(.68)));
   const [x1,y1,z1]=point(u,-half+.057,2.36),[x2,y2,z2]=point(u,-half+.131,2.316);
   box(x1,y1,z1,.157,.21,.44,lampBase,q);box(x2,y2,z2,.038,.17,.382,lamp,q);
   blk(u+.08,-half+.071,2.48,.073,.053,.089,gray);
  }
  blk(u,x,y+.033,.273,.087,rainbow?1.29:1.147,lampBase);
  blk(u,x,y-.010,.214,.032,rainbow?1.217:1.078,lamp);
 }
 for(let u=.58;u<spec.length-.25;u+=wireSpacing){
  if(rainbow){
   blk(u,half-.093,2.398,.115,.195,.051,gray);
   if(u>6&&u<10.4){
    blk(u,half-.043,1.44,.056,.19,.108,sill);
    blk(u,half-.072,1.411,.014,.084,.056,mat(0x784032));
   }
  }else for(const s of [-1,1]){
   for(const h of [.685,1.003])rod(point(u,s*(half-.103),h-.008),point(u,s*(half-.012),h-.075),.016,steel,7);
   blk(u,s*(half-.022),.68,.039,.125,.058,gray);
  }
 }
 if(!rainbow){
  for(const u of [7.23,13.95,27.33,39.05])for(const s of [-1,1]){
   blk(u,s*(half-.009),1.18,.020,2.235,.044,sill);
   if(s===-1){
    const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),.63);
    const [x1,y1,z1]=point(u,-half+.060,2.13),[x2,y2,z2]=point(u,-half+.107,2.108);
    box(x1,y1,z1,.123,.13,.34,lampBase,q);
    box(x2,y2,z2,.027,.10,.290,lamp,q);
   }
  }
  blk(2.33,half-.125,roof-.154,.322,.304,.68,gray);
  blk(2.39,half-.297,roof-.156,.015,.245,.55,wire);
  for(const u of [.29,5.05,11.99,20.2,22.24,31.89,41.55,46.8])blk(u,0,.001,w-.021,.004,.013,sill);
 }
 // No back wall: a real corridor can join either end of these study meshes.
 k.finish();
 return {root:group,length:spec.length,section:spec,dispose(){disposeDistrict(group);}};
}
