import * as T from 'three';
import {createParkPhoton,parkLightUV} from './park-photon.js';
import {landmarkKit} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';

const mat=(color,roughness=.7,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
/** Original ceramic atlas for the dated Park Street Green-only passage. */
export function makeParkGreenCeramics(kind='wall'){
 const n=768,col=12,row=12,w=n/col,h=n/row,canvas=document.createElement('canvas'),bumps=document.createElement('canvas'),roughs=document.createElement('canvas');
 canvas.width=canvas.height=bumps.width=bumps.height=roughs.width=roughs.height=n;
 const g=canvas.getContext('2d'),b=bumps.getContext('2d'),rr=roughs.getContext('2d'),r=stateNoise(103402+kind.length*7);
 const floor=kind==='floor',tread=kind==='tread',wall=!floor&&!tread;
 const tile=Array.from({length:col*row},()=>{
  const mix=r(),mask=r()>.89,shade=r()*13-6;
  return floor?[83+shade,86+shade,82+shade]:tread?[67+shade,65+shade,59+shade]:
   mix>.91?[49+shade,42+shade,34+shade]:mix>.46?[38+shade,44+shade,35+shade]:mask?[48+shade,53+shade,42+shade]:[37+shade,39+shade,34+shade];
 });
 const im=g.createImageData(n,n),hp=b.createImageData(n,n),rg=rr.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+y*n)*4,u=x%w,v=y%h,colAt=Math.floor(x/w),rowAt=Math.floor(y/h);
  const margin=Math.min(u,v,w-u,h-v),grout=wall?2.6:2.05,on=clamp((margin-grout)*.56);
  const wave=Math.sin(x*.179+y*.22)*1.6+Math.sin(x*.407-y*.19)*1.35+Math.sin(x*.038+y*.025)*2.3;
  const disorder=(r()-.5)*(wall?9.2:13.8),sink=.012*((u-w*.5)**2+(v-h*.5)**2)/w;
  const damp=Math.sin(x*.049+y*.036)*1.55+1.58*Math.sin(x*.031-y*.071);
  const body=tile[colAt+rowAt*col],gap=floor?[103,103,90]:[91,90,82];
  const rounded=margin<4.8?Math.sin(margin*.68)*2.0:0;
  for(let j=0;j<3;j++){
   im.data[i+j]=gap[j]*(1-on)+on*(body[j]+wave+disorder+rounded-3.2*sink)+damp;
   hp.data[i+j]=(1-on)*90+on*(149+wave*1.15+disorder*1.97-sink*2.1)+damp;
   rg.data[i+j]=(1-on)*211+on*(floor?169:tread?183:89)+(disorder+damp)*4.6;
  }
  im.data[i+3]=hp.data[i+3]=rg.data[i+3]=255;
 }
 g.putImageData(im,0,0);b.putImageData(hp,0,0);rr.putImageData(rg,0,0);
 for(let i=0;i<(wall?440:730);i++){
  const x=r()*n,y=r()*n,rad=.27+r()*2;
  g.fillStyle=i%3?'rgba(145,142,111,.071)':'rgba(168,145,105,.105)';
  g.fillRect(x,y,rad,rad*.61);
 }
 const config={map:mapped(T,canvas),bumpMap:mapped(T,bumps,{color:false}),roughnessMap:mapped(T,roughs,{color:false}),
  bumpScale:wall?.0094:.0051,roughness:wall?.76:1,metalness:wall?.025:.01,side:T.DoubleSide};
 return wall?new T.MeshPhysicalMaterial({...config,clearcoat:.48,clearcoatRoughness:.26}):new T.MeshStandardMaterial(config);
}
function oldConcrete(photon=false){
 const n=512,c=document.createElement('canvas');c.width=c.height=n;
 const g=c.getContext('2d'),r=stateNoise(197476),a=g.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+y*n)*4,
   v=162+3.7*Math.cos(x*.087-y*.021)+2.4*Math.cos(x*.121+y*.013)+(r()-.5)*13;
  a.data[i]=v;a.data[i+1]=v-1;a.data[i+2]=v-3;a.data[i+3]=255;
 }
 g.putImageData(a,0,0);
 for(let i=0;i<84;i++){
  const x=r()*n,y=r()*n,w=4+r()*27,h=3+r()*16,f=g.createRadialGradient(x,y,0,x,y,w*.82);
  f.addColorStop(0,i%3?'rgba(105,86,56,.23)':'rgba(60,68,62,.11)');f.addColorStop(1,'rgba(100,94,79,0)');
  g.fillStyle=f;g.fillRect(x-w,y-h,w*2,h*2);
 }
 if(photon){
  for(let i=0;i<10;i++){
   let x=r()*n,y=r()*n;const a=r()*6.2832,t=Math.sin(a),u=Math.cos(a);
   g.beginPath();g.moveTo(x,y);g.strokeStyle=i%3?'rgba(73,69,60,.24)':'rgba(70,65,59,.35)';g.lineWidth=.52+r()*.61;
   for(let j=0;j<6;j++){const d=2+r()*10;x+=t*d+(r()-.5)*8;y+=u*d+(r()-.5)*8;g.lineTo(x,y);}g.stroke();
  }
 }
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,c,{color:false}),bumpScale:.008,roughness:.91,side:T.DoubleSide});
}
const bracketSign=(label,desc)=>{
 return print(T,784,280,(g,w,h)=>{
  g.fillStyle='#d7d7cc';g.fillRect(0,0,w,h);
  g.fillStyle='#235737';g.fillRect(0,0,w,h*.45);
  g.fillStyle='#e8e9d9';g.font='bold 68px Arial';g.fillText(label,w*.041,h*.33,w*.89);
  g.fillStyle='#38372f';g.fillRect(0,h*.702,w,1.3);
  g.font='bold 47px Arial';g.fillText(desc,w*.042,h*.642,w*.90);
  g.font='28px Arial';g.fillText('PARK STREET',w*.042,h*.887,w*.90);
 });
};
/**
 * World endpoints are the centerline at floor heights, metres. Local z
 * increases from from to to. The full clear width excludes walls and
 * sidewalk fixtures; floor and ceiling meet the adjacent scene exactly
 * at their open planes. Usable clearance to lowest beam is 2.115 m.
 * Surface palette is code-native; wet shine is a non-mirror approximation.
 */
export function makeParkGreenUnderpassArt({from,to,width=2.45,quality='medium',photon=false}={}){
 if(!Array.isArray(from)||!Array.isArray(to)||![...from,...to].every(Number.isFinite)||from.length!==3||to.length!==3||!(width>1.3))throw new RangeError('Invalid Park Street transfer span');
 const [ax,ay,az]=from,[bx,by,bz]=to,dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);
 if(L<1.25)throw new RangeError('Park transfer span too short');
 const H=2.36,beamUnder=2.115,F=s=>ay+(by-ay)*s/L-ay;
 const k=landmarkKit('Park Street · lower Green Line crossing',quality);
 const {group:root,box,cyl,rod,mat:cached,finish}=k;
 const wall=makeParkGreenCeramics(),floor=makeParkGreenCeramics('floor'),concrete=oldConcrete(photon);
 const transport=photon?createParkPhoton(root,{width,length:L}):null;
 if(photon){
  wall.bumpScale=.015;wall.clearcoat=.71;wall.clearcoatRoughness=.21;
  floor.color.setHex(0xfffbef);floor.bumpScale=.0078;
  concrete.color.setHex(0xece9e1);
 }
 const mappedSurface=[floor,wall,wall,concrete].map((m,i)=>transport?.illuminated(m,i,quality)??m);
 const steel=cached(0x858986,.56,.41),bare=cached(0xa09e95,.69,.16),ink=cached(0x34372f,.72,.16),brown=cached(0x544c3e,.80,.11),
  red=cached(0x74352b,.73,.18),warning=cached(0x9c8053,.72,.06),cab=cached(0x51534a,.67,.27),oil=cached(0x464838,.81);
 const lamp=mat(0xf3f4e9,.42);lamp.emissive.setHex(0xe9f2dd);lamp.emissiveIntensity=1.90;
 const lampWarm=lamp.clone();lampWarm.emissive.setHex(0xffead1);
 const b=width*.5,r0=L*.49,r1=L*.67,recess=Math.min(.20,L*.035),low=quality==='low';
 function surface(m,vertices,texture,strip){
  const pos=[],uv=[],light=[];for(const i of [0,1,2,0,2,3]){
   pos.push(...vertices[i]);uv.push(...texture[i]);
   if(photon)light.push(...parkLightUV(vertices[i],strip,width,L,H));
  }
  if(photon)m=mappedSurface[strip];
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  if(photon)g.setAttribute('uv1',new T.Float32BufferAttribute(light,2));
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;root.add(transport?.bind(mesh)??mesh);
 }
 const xi=t=>-b-t;
 function flank(x0,x1,s0,s1){
  const gap=Math.hypot(x0-x1,s1-s0),tileM=1.22;
  if(gap<.00001)return;
  surface(wall,[[x0,F(s0),s0],[x1,F(s1),s1],[x1,F(s1)+2.24,s1],[x0,F(s0)+2.24,s0]],
   [[s0/tileM,0],[(s0+gap)/tileM,0],[(s0+gap)/tileM,2.24/tileM],[s0/tileM,2.24/tileM]],x0+x1<0?1:2);
  rod([x0,F(s0)+.057,s0],[x1,F(s1)+.057,s1],.019,brown,8);
 }
 flank(b,b,0,L);flank(-b,-b,0,r0);flank(-b,xi(recess),r0,r0);flank(xi(recess),xi(recess),r0,r1);flank(xi(recess),-b,r1,r1);flank(-b,-b,r1,L);
 const tileM=1.23;
 surface(floor,[[-b,F(0),0],[-b,F(L),L],[b,F(L),L],[b,F(0),0]],[[0,0],[0,L/tileM],[width/tileM,L/tileM],[width/tileM,0]],0);
 surface(floor,[[-b,F(r0),r0],[-b,F(r1),r1],[-b-recess,F(r1),r1],[-b-recess,F(r0),r0]],
  [[0,r0/tileM],[0,r1/tileM],[-recess/tileM,r1/tileM],[-recess/tileM,r0/tileM]],0);
 surface(concrete,[[-b-.18,F(0)+H,0],[b+.18,F(0)+H,0],[b+.18,F(L)+H,L],[-b-.18,F(L)+H,L]],
  [[0,0],[width/2.15,0],[width/2.15,L/2.15],[0,L/2.15]],3);
 const beams=Math.max(1,Math.round(L/2.45));
 const coat=photon?concrete.clone():concrete;
 if(photon){
  coat.emissive.setHex(0xd9d5c9);coat.emissiveMap=coat.map;coat.emissiveIntensity=.45;
 }
 for(let i=0;i<beams;i++){
  const z=L*(i+.46)/beams,d=i%2?.31:.24;
  box(0,F(z)+(H+beamUnder)*.5,z,width+.35,H-beamUnder,d,coat);
  if(i%3===1){
   box(0,F(z)+beamUnder+.023,z+.184,width*.85,.036,.134,ink);
   box(b-.11,F(z)+2.29,z+.218,.101,.065,.31,oil);
  }
 }
 if(photon){
  // Reconstructed mechanical finishes visible in the corridor photograph;
  // retain open turning planes, clearance and all existing collision.
  const conduit=cached(0x93948e,.48,.40),nickel=cached(0xb1b2a8,.40,.38);
  const seal=cached(0x594a38,.86,.02),dome=cached(0x373b39,.26,.51);
  const near=2.64, far=near+.58;
  rod([b-.146,2.285,near],[.62,2.285,near],.011,conduit,10);
  rod([.62,2.285,near],[.47,2.285,far],.011,conduit,10);
  rod([.47,2.285,far],[-.24,2.285,far],.011,conduit,10);
  cyl(-.25,2.275,far,.063,.063,.02,nickel,16);
  cyl(-.25,2.254,far,.047,.027,.029,dome,18);
  for(const s of [1.05,2.62,7.20,14.93,18.19,23.63,25.14]){
   const w=.13+.10*Math.sin(s*1.73)**2;
   box(b-.225,2.282,s,w,.011,.079,seal);
   box(-b+.217,2.279,s+.11,w*.71,.014,.045,seal);
  }
 }
 const pitch=Math.atan2(by-ay,L),slopeBox=(x,z,y,w,h,d,m)=>{
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,F(z)+y,z);mesh.rotation.x=-pitch;mesh.receiveShadow=true;root.add(mesh);
 };
 for(const a of [-1,1]){
  const n=Math.max(1,Math.floor(L/1.28)),d=L/n;
  for(let i=0;i<n;i++){
   const s=(i+.50)*d,x=a*(b+.034),y=2.045, warm=i%5===3;
   slopeBox(x,s,y+.049,.184,.076,d-.05,cab);
   slopeBox(x+.017*-a,s,y,.117,.040,d-.123,warm?lampWarm:lamp);
   for(const z of [s-.26*d,s+.26*d])box(x,F(z)+2.128,z,.186,.092,.027,ink);
   if(i%2===0&&(!low||photon&&i%4===0)){
    const l=new T.PointLight(warm?0xffedd7:0xe9f5ec,photon?1.30:2.28,2.65,2);l.position.set(a*(b-.207),F(s)+1.992,s);root.add(l);
   }
  }
 }
 for(const [i,x] of [b-.061,b-.118,b-.019,-b+.017].entries()){
  const y=2.156+i*.029;
  for(let s=0;s<L-.00001;s+=1.16){
   const e=Math.min(s+1.16,L);
   rod([x,F(s)+y,s],[x,F(e)+y,e],.012-i*.0012,i===1?ink:steel,9);
   if(s>.1)box(x,F(s)+y+.004,s,.037,.061,.039,ink);
  }
 }
 const lead=Math.min(.95,L*.16);
 for(let i=0;i<3;i++){
  const x=b-.054-i*.032,z=lead+i*.026;
  rod([x,F(z)+2.17,z],[x,F(z)+2.233,z-.078],.012,steel,8);
  rod([x,F(z)+2.233,z-.078],[x-.15,F(z)+2.274,z-.148],.011,ink,8);
 }
 box(b-.147,F(lead)+2.260,lead-.17,.200,.046,.128,cab);
 const j=L*.314;
 box(b-.009,F(j)+1.72,j,.029,.175,.129,cab);box(b-.027,F(j)+1.748,j,.022,.070,.048,red);
 rod([b-.035,F(j)+1.80,j],[b-.035,F(j)+2.18,j],.012,steel,8);
 const plate=(m,x,z,y,w,h,angle)=>{
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);mesh.position.set(x,F(z)+y,z);mesh.rotation.y=angle;root.add(mesh);
 };
 plate(bracketSign('GREEN LINE','PLATFORMS'),b-.007,L*.19,1.46,.680,.27,-Math.PI*.5);
 plate(bracketSign('GREEN LINE','CROSS PASSAGE'),-b+.007,L*.79,1.42,.694,.265,Math.PI*.5);
 const c=L*.82;
 box(-b+.02,F(c)+1.826,c,.036,.084,.192,cab);box(-b+.041,F(c)+1.821,c,.012,.033,.137,warning);
 const drain=L*.31;
 box(-.39,F(drain)+.002,drain,.183,.007,.279,steel);
 for(let j=-4;j<=4;j++)box(-.39+j*.017,F(drain)+.006,drain,.007,.0018,.239,ink);
 finish();
 root.rotation.y=Math.atan2(dx,dz);root.position.set(ax,ay,az);
 return {root,length:L,width,ceilingHeight:H,clearance:beamUnder,palette:{wall,floor,concrete}};
}
