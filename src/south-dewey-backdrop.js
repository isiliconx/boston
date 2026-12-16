import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import context from '../data/south-dewey-context.json' with {type:'json'};
import {mapped,stateNoise} from './landmark-state-materials.js';
import {makeSouthCityBuildingShells,SOUTH_CITY_REPLACED} from './south-city-building-shells.js';

// Keep small landscape props and the more distant mapped context separate
// from the six georeferenced office shells. Neither affects navigation.
const mix=(a,b,z)=>a+(b-a)*z;
function originalSurface(base,kind){
 const N=512,c=document.createElement('canvas'),h=document.createElement('canvas');c.width=c.height=h.width=h.height=N;
 const ctx=c.getContext('2d'),b=h.getContext('2d'),r=stateNoise(kind*17956),im=ctx.createImageData(N,N),bp=b.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=(x+y*N)*4,grain=(r()-.5)*(kind===4?51:kind===2?4:32)
   +Math.sin(x*.094+y*.031)*1.2+Math.sin(x*.037-y*.057)*1.35+Math.sin(x*.058+y*.051)*1.9;
  for(let j=0;j<3;j++){im.data[i+j]=base[j]+grain;bp.data[i+j]=127+grain*.6;}
  im.data[i+3]=bp.data[i+3]=255;
 }
 ctx.putImageData(im,0,0);b.putImageData(bp,0,0);
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,h,{color:false}),bumpScale:kind===4?.027:.032,roughness:kind===2?.67:.9,metalness:kind===2?.17:0});
}
const yawSide=([x,z],[u,v])=>Math.atan2(z-v,u-x);
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const signedArea=p=>p.reduce((a,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return a+x*v-z*u},0);
const exterior=p=>signedArea(p)>0?Array.from(p).reverse():p;
const centroid=p=>p.reduce((a,[x,z])=>[a[0]+x/p.length,a[1]+z/p.length],[0,0]);
function getFace(p,i,box){
 const a=p[i],b=p[(i+1)%p.length],w=length(a,b),nx=(a[1]-b[1])/w,nz=(b[0]-a[0])/w,theta=yawSide(a,b);
 return {w,at:(u,t)=>[mix(a[0],b[0],u/w)+nx*t,mix(a[1],b[1],u/w)+nz*t],add(u,y,t,dx,h,d,m){
  const [x,z]=this.at(u,t);box(x,y,z,dx,h,d,m,theta);
 }};
}
function officeGlass(){
 const W=256,H=256,c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d'),rand=stateNoise(1634),frames=[];
 for(let i=0;i<14;i++){
  const grad=ctx.createLinearGradient(0,0,0,H);
  const dark=i%5===0,hs=192+i%6*3,st=dark?18:25;
  grad.addColorStop(0,`hsl(${hs} ${st}% ${dark?31:48+i%4*4}%)`);
  grad.addColorStop(.55,`hsl(${hs-1} ${st+8}% ${dark?19:32+i%3*3}%)`);
  grad.addColorStop(1,`hsl(${hs-4} ${st+13}% ${dark?14:23}%)`);
  ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(181,190,176,.055)';
  for(let q=0;q<11;q++)ctx.fillRect(q*26.7,0,1+rand()*4,H);
  if(i%4===1){ctx.fillStyle='rgba(210,215,213,.16)';ctx.fillRect(5,7,W-10,2);ctx.fillRect(W*.14,H*.22,W*.57,1.6);}
  if(i%9===3){ctx.fillStyle='rgba(239,185,102,.24)';ctx.fillRect(31,11,114,4);}
  const t=new T.CanvasTexture(ctx.getImageData(0,0,W,H));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  const m=new T.MeshStandardMaterial({map:t,color:0xaeb5b2,roughness:.26,metalness:.38,envMapIntensity:.88});
  if(i%4===1||i===9){m.emissiveMap=t;m.emissive.set(i===9?0xe9bb86:0xcecb95);m.emissiveIntensity=.04;}
  frames.push(m);
 }
 return frames;
}
export function makeSouthDeweyBackdrop({quality='medium',parkBackdrop=true}={}){
 const kit=landmarkKit('Dewey Square · mapped skyline edges and planting',quality);
 const {group:root,box,cyl,slab,rod,mat,tree,finish}=kit;
 const r=stateNoise(7302);
 const granite=originalSurface([169,159,148],1), limestone=originalSurface([200,176,158],3), plant=originalSurface([74,105,46],4);
 const concrete=originalSurface([160,166,164],2),gray=mat(0x7c8480,.62,.09),aluminum=mat(0xa4a8a6,.39,.52),
  offWhite=mat(0xcccac0,.73),terra=mat(0x685546,.85),trim=mat(0xaaa296,.59,.18),slate=mat(0x756b67,.90);
 const windows=officeGlass(),side=(p,i)=>getFace(p,i,box);
 const city=makeSouthCityBuildingShells({quality});root.add(city.root);
 function shell(p,h,from,m){for(let i=0;i<p.length;i++){const f=side(p,i);f.add(f.w*.5,(h+from)*.5,-.435,f.w+.49,h-from,.86,m);}slab(p,h,.67,m);}
 const plaza=exterior([[62.2,23.6],[72.66,16.88],[96.53,44.10],[90.95,59.28],[63.24,52.51],[51.13,39.96]]);
 slab(plaza,-.071,.22,concrete);
 const lawn=[[57.03,38.52],[66.94,34.82],[76.06,48.19],[63.85,48.68]];
 slab(lawn,.096,.23,plant);
 for(const e of [[57.03,38.52,66.94,34.82],[66.94,34.82,76.06,48.19],[76.06,48.19,63.85,48.68],[63.85,48.68,57.03,38.52]]){
  const [a,b,c,d]=e;rod([a,.119,b],[c,.119,d],.121,granite,8);
 }
 for(const [i,[x,z,h]] of [[62.64,40.13,7.6],[67.67,44.48,6.4],[64.72,46.19,6.9],[60.61,40.42,5.2]].entries()){
  cyl(x,.102,z,1.26,1.3,.037,terra,14);tree(x,.122,z,h,i*16+4);
 }
 function trough(x,z,w,d,turn){
  box(x,.248,z,w,.51,d,granite,turn);box(x,.508,z,w-.24,.022,d-.24,terra,turn);
  const colors=[0x643a63,0x7f4f76,0x89527c,0x9d6789,0x526447,0x495d40];
  for(let j=0;j<94;j++){
   const dx=(r()-.5)*(w-.30),dz=(r()-.5)*(d-.25),a=Math.cos(turn),b=Math.sin(turn);
   const q=.022+r()*.082;
   cyl(x+dx*a+dz*b,.57+r()*.20,z+dz*a-dx*b,q*.78,q,.075+r()*.10,colors[Math.floor(r()*colors.length)],5);
  }
 }
 trough(60.1,43.40,3.96,1.27,.61);
 trough(64.04,47.04,3.72,1.24,.77);
 const fogStroke=mat(0x7b8586,.54,.14),tone=[limestone,concrete,offWhite,granite,slate,offWhite];
 for(const [id,h,style,outline] of context.range){
  if(SOUTH_CITY_REPLACED.has(id))continue;
  const p=exterior(outline),[x,z]=centroid(p),R=Math.hypot(x,z-63);
  if(R<65||h<6.)continue;
  const H=h,near=R<157,shellMaterial=tone[(id+style*3)%tone.length];
  shell(p,H,-.32,shellMaterial);
  if(quality==='low'&&R>174)continue;
  const frame=windows[6+(id%7)],frames=style===3?windows[8+id%4]:windows[3+id%5];
  for(const [i,a] of p.entries()){
   const f=side(p,i);if(f.w<(near?3.6:8.1))continue;
   const dy=3.25+(id%4)*.29,cols=Math.max(2,Math.round(f.w/(near?2.33:3.95))),dx=f.w/cols;
   for(let y=(near?2.66:4.11);y<H-1.07;y+=dy){
    if(style===3||R>205){
     f.add(f.w*.5,y,.045,f.w-(R>205?.34:.18),dy*.63,.079,frame);
     if(near||Math.round(y/dy)%3===0)f.add(f.w*.5,y-dy*.32,.091,f.w+.024,.086+(id%3)*.015,.077,fogStroke);
    }else for(let j=0;j<cols;j++){
     const x=(j+.50)*dx,w=dx*(near?.66:.82);
     f.add(x,y,.068,w,dy*.53,.104,frames);
     if(near)f.add(x,y-dy*.27,.095,w+.158,.051,.086,trim);
    }
   }
   if(style===3)for(let j=1;j<cols;j++)f.add(j*dx,H*.5,.095,.059,H*.97,.071,fogStroke);
   if(id===26613){
    for(let q=2.1;q<f.w;q+=2.83)f.add(q,1.92,.15,1.92,2.74,.168,windows[id%7+2]);
   }
  }
 }
 // Shared Greenway ground beyond the playground remains a backdrop,
 // not a collision limit or a guessed walkable street connection.
 slab([[-155,45],[-66,40],[-65,76],[58.9,76],[83,56],[141,66],[147,184],[-155,196]],-.31,.25,gray);
 if(parkBackdrop){
 slab([[-13,84],[8,76],[35,86],[21,119],[-1,114]],-.212,.09,plant);
 for(const [i,[x,z,h]] of [[-4,88,8.8],[4,87,7.4],[20,89,8.3],[24,93,7.4],[17,107,8.9],[7,113,8.3],[-2,103,6.9],[-34,86,7.7]] .entries())tree(x,-.209,z,h,103+i*7);
 }
 for(let i=0;i<6;i++){
  const x=53.6+i*1.56, z=38.4+i*.69;
  box(x,.312,z,.214,.773,.187,concrete);
 }
 finish();
 function update({night=0,rain=0,ordinal=213,time=0}={}){
  kit.update({night,rain,ordinal,time});city.update({night,rain,ordinal,time});
  for(const w of windows){w.envMapIntensity=.88-night*.58;if(w.emissiveMap)w.emissiveIntensity=.04+night*.49;}
 }
 update();
 return {root,update};
}
