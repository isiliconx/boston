import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const place=(group,g,m,x,y,z,ry=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=ry;group.add(o);return o};
const cuboid=(w,h,d)=>new T.BoxGeometry(w,h,d);
function diskLabel(ctx,size){
 const c=size/2;
 ctx.fillStyle='#c9baa2';ctx.fillRect(0,0,size,size);
 ctx.beginPath();ctx.arc(c,c,c*.925,0,Math.PI*2);ctx.fillStyle='#433d31';ctx.fill();
 ctx.beginPath();ctx.arc(c,c,c*.874,0,Math.PI*2);ctx.fillStyle='#e0cba1';ctx.fill();
 ctx.fillStyle='#2a2924';
 for(let i=0;i<60;i++){
  ctx.save();ctx.translate(c,c);ctx.rotate(i*Math.PI/30);ctx.fillRect(-1.2,-c*.84,2.4,i%5===0?17:6);ctx.restore()
 }
 ctx.font='bold 39px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
 for(let i=0;i<12;i++){
  const theta=(i+1)*Math.PI/6;
  ctx.fillText(String(i+1),c+Math.sin(theta)*c*.65,c-Math.cos(theta)*c*.65)
 }
 ctx.save();ctx.translate(c,c);ctx.rotate(10.3*Math.PI/6);ctx.fillRect(-4,-c*.39,8,c*.44);ctx.restore();
 ctx.save();ctx.translate(c,c);ctx.rotate(1.7*Math.PI/6);ctx.fillRect(-2,-c*.61,4,c*.66);ctx.restore();
 ctx.beginPath();ctx.arc(c,c,7,0,Math.PI*2);ctx.fill();
}
function signTexture(kind){
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d'),s=512;
 if(kind==='clock')diskLabel(ctx,s);
 else{
  ctx.fillStyle='#e8e4d9';ctx.fillRect(0,0,s,s);
  ctx.lineWidth=17;ctx.strokeStyle='#b7bfc0';ctx.strokeRect(9,9,s-18,s-18);
  ctx.beginPath();ctx.moveTo(256,53);ctx.lineTo(449,328);ctx.lineTo(63,328);ctx.closePath();
  const gradient=ctx.createLinearGradient(300,51,200,328);gradient.addColorStop(0,'#eb251d');gradient.addColorStop(1,'#bc2419');
  ctx.fillStyle=gradient;ctx.fill();
  ctx.lineWidth=21;ctx.strokeStyle='#ff3936';ctx.stroke();
  ctx.beginPath();ctx.moveTo(257,111);ctx.lineTo(409,308);ctx.lineTo(109,309);ctx.closePath();
  ctx.lineWidth=3.6;ctx.strokeStyle='#f57061';ctx.stroke();
  ctx.fillStyle='#283c6c';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 103px sans-serif';ctx.fillText('CITGO',256,409);
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
function geoGroup(world,project,lon,lat,name,angle=0){
 const {x,z}=project(lon,lat),g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;g.name=name;world.add(g);return g;
}
function beam(group,mat,a,b,w,d=w){
 const A=new T.Vector3(...a),B=new T.Vector3(...b),diff=B.clone().sub(A),len=diff.length(),p=A.clone().addScaledVector(diff,.5);
 const o=place(group,cuboid(w,len,d),mat,p.x,p.y,p.z);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),diff.normalize());return o;
}
function tube(group,mat,a,b,r,segments=5){
 const A=new T.Vector3(...a),B=new T.Vector3(...b),D=B.clone().sub(A),L=D.length(),P=A.addScaledVector(D,.5);
 const o=place(group,new T.CylinderGeometry(r,r,L,segments),mat,P.x,P.y,P.z);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),D.normalize());return o;
}
function merge(group){
 const meshes=group.children.filter(o=>o.isMesh),by=new Map;
 for(const mesh of meshes){
  if(!by.has(mesh.material))by.set(mesh.material,[]);
  mesh.updateMatrix();
  by.get(mesh.material).push(mesh.geometry.index?mesh.geometry.toNonIndexed().applyMatrix4(mesh.matrix):mesh.geometry.clone().applyMatrix4(mesh.matrix));
  mesh.geometry.dispose();mesh.removeFromParent();
 }
 for(const [mat,geos] of by){
  const g=mergeGeometries(geos);geos.forEach(g=>g.dispose());if(g)group.add(new T.Mesh(g,mat));
 }
}
export function landmarks(world,project,terrain){
 const groups=[],mats=[],textures=[];
 const slot=(...args)=>{const g=geoGroup(world,project,...args);g.position.y=args[2].startsWith('Leonard P.')?0:terrain(g.position.x,g.position.z);groups.push(g);return g};
 const M=props=>{const m=new T.MeshStandardMaterial(props);mats.push(m);return m};
 const concrete=M({color:0x969590,roughness:.88}),stone=M({color:0xc0b6a5,roughness:.82}),
 lightStone=M({color:0xc7bfad,roughness:.77}),metal=M({color:0x363f45,metalness:.45,roughness:.49}),
 bluePaint=M({color:0x436778,metalness:.42,roughness:.43}),
 frame=M({color:0x697278,roughness:.7,metalness:.33}),brick=M({color:0x704743,roughness:.9});
 const aviation=M({color:0xb32421,emissive:0xff1e0b,emissiveIntensity:.22}),
 icy=M({color:0x709db7,emissive:0x426fa1,emissiveIntensity:0}),
 skywalk=M({color:0xc7c3c0,emissive:0xb4a2df,emissiveIntensity:0,roughness:.46}),
 crownLight=M({color:0x8c8c85,emissive:0xc7bb9f,emissiveIntensity:0,roughness:.43}),
 crownGlass=M({color:0x65717c,metalness:.37,roughness:.29,emissive:0x918a7c,emissiveIntensity:0}),
 engineGold=M({color:0xcb932e,metalness:.53,roughness:.32,emissive:0x4b280a,emissiveIntensity:.07});
 const prud=slot(-71.08251886,42.34715752,'Prudential Tower crown',.346);
 place(prud,cuboid(36.4,3.4,45.8),crownGlass,0,226.15,0);
 for(let j=0;j<3;j++){
  const height=225.22+j*.98,w=38.5-j*.49,d=47.2-j*.41;
  // The Skywalk/Top of the Hub crown reads as narrow continuous lines, not a luminous slab.
  for(const side of [-1,1]){
   place(prud,cuboid(w,j===1?.63:.46,.31),skywalk,0,height,side*d*.5);
   place(prud,cuboid(.31,j===1?.63:.46,d),skywalk,side*w*.5,height,0);
  }
 }
 for(const side of [-1,1]){
  for(let n=0;n<15;n++){
   place(prud,cuboid(.19,2.98,.15),frame,-18.35+n*2.62,225.98,side*22.93);
   if(n<12)place(prud,cuboid(.15,2.98,.19),frame,side*18.25,225.98,-21.5+n*3.9);
  }
 }
 place(prud,cuboid(36.9,.43,46.1),concrete,0,227.83,0);
 place(prud,cuboid(39.1,1.7,40),frame,0,222.31,0);
 place(prud,cuboid(23.8,2.65,24),metal,0,229.3,0);
 place(prud,cuboid(6.8,7,7.3,4),metal,4,232.7,0);
 for(const [l,r] of [[236,251],[251,263],[263,275.8]]){
  place(prud,new T.CylinderGeometry((276-r)*.016+.18,(276-l)*.021+.16,r-l,7),frame,4,(l+r)*.5,0);
  for(let j=0;j<3;j++){
   const j1=j*Math.PI*2/3,x=Math.sin(j1)*1.1+4,z=Math.cos(j1)*1.1;
   tube(prud,metal,[x,l,z],[x,r,z],.105);
  }
 }
 for(const y of [239,253,267,275.88]){
  place(prud,new T.SphereGeometry(.42,6,4),aviation,4,y,0);
 }
 merge(prud);
 const hun=slot(-71.0815288,42.346466,'111 Huntington Avenue · open crown',.347);
 const ellipsePoint=(a,y,r)=>[Math.sin(a)*r,y,Math.cos(a)*r];
 for(let k=0;k<8;k++){
  const a=k*Math.PI*.25;
  let last=ellipsePoint(a,158.6,17.1);
  for(let j=1;j<=7;j++){
   const ang=j/7*Math.PI*.5,next=ellipsePoint(a,158.6+Math.sin(ang)*13.51,Math.cos(ang)*17.1+1.35*Math.sin(ang));
   beam(hun,lightStone,last,next,.68,.62);
   const h=next[1]-.21;
   if(j>2)tube(hun,crownLight,[last[0],last[1]-.11,last[2]],[next[0],h,next[2]],.103);
   last=next;
  }
 }
 for(const [radius,height] of [[15.4,161.7],[12.3,165.93],[8.9,169.80]]){
  const top=new T.TorusGeometry(radius,.156,6,32);top.rotateX(Math.PI/2);
  place(hun,top,frame,0,height,0);
 }
 place(hun,new T.SphereGeometry(.245,7,5),aviation,0,172.22,0);
 merge(hun);
 const treehouse=slot(-71.096905,42.336639,'MassArt Tree House · Huntington Avenue',-.435);
 const campusMetal=M({color:0xffffff,vertexColors:true,roughness:.52,metalness:.46,side:T.DoubleSide});
 const campusGlass=M({color:0x5b666d,roughness:.23,metalness:.51,emissive:0xddcc99,emissiveIntensity:0});
 const campusLit=M({color:0x5c6463,roughness:.25,metalness:.48,emissive:0xe7cc91,emissiveIntensity:0});
 const campusConcrete=M({color:0x8d877d,roughness:.91});
 const campusPanel=new T.BufferGeometry(),verts=[],normals=[],palette=[];
 const canopyColors=[0x51483c,0x6c5b46,0x9a815d,0xad9771,0xb1a082];
 const facades=[
  {len:38.5,dx:0,dz:1,x:7.45,z:-19.25,nx:1,nz:0,yaw:Math.PI*.5},
  {len:38.5,dx:0,dz:-1,x:-7.45,z:19.25,nx:-1,nz:0,yaw:-Math.PI*.5},
  {len:14.9,dx:1,dz:0,x:-7.45,z:19.25,nx:0,nz:1,yaw:0},
  {len:14.9,dx:-1,dz:0,x:7.45,z:-19.25,nx:0,nz:-1,yaw:Math.PI}
 ];
 const rand=n=>{const x=Math.sin(n*37.1738)*461217.321;return x-Math.floor(x);};
 function skin(f,u,v,a,b,k,col){
  for(const [x,y] of [[u,a],[v,a],[v,b],[u,a],[v,b],[u,b]]){
   verts.push(f.x+f.dx*x+f.nx*k,y,f.z+f.dz*x+f.nz*k);
   normals.push(f.nx,0,f.nz);palette.push(col.r,col.g,col.b);
  }
 }
 place(treehouse,cuboid(15.13,5.18,39.1),campusGlass,0,2.67,0);
 place(treehouse,cuboid(15.38,.31,39.41),campusConcrete,0,5.39,0);
 place(treehouse,cuboid(14.78,2.2,37.3),campusConcrete,0,83.91,0);
 for(const f of facades)for(let level=0;level<20;level++){
  const y=5.51+level*3.866;
  const row=canopyColors[Math.min(4,Math.floor(1+level*.18))];
  const n=Math.floor(f.len/1.03);
  for(let i=0;i<n;i++){
   const u=f.len*i/n,v=f.len*(i+1)/n;
   const r=rand(i*991+level*71+f.x*10),k=.014+.063*Math.floor(r*4);
   const col=new T.Color(row).lerp(new T.Color(canopyColors[Math.min(4,Math.floor(r*5))]),.32+.36*r);
   if((i+level*3)%5===1&&level<19){
    const mw=.22+.22*r,trim=.028;
    skin(f,u+trim,u+mw,y+.04,y+3.82,k,col);
    skin(f,u+mw,v-trim,y+.04,y+.75+r*.45,k,col);
    skin(f,u+mw,v-trim,y+2.81+r*.23,y+3.82,k,col);
    const y0=y+.75+r*.45,y1=y+2.81+r*.23,center=(u+mw+v-trim)*.5;
    const g=new T.PlaneGeometry(v-u-mw-trim,y1-y0);
    place(treehouse,g,r>.56?campusLit:campusGlass,f.x+f.dx*center+f.nx*k*.89,(y0+y1)*.5,f.z+f.dz*center+f.nz*k*.89,f.yaw);
    if(r>.83)skin(f,u+mw,v-trim,y+.03,y+.24,k+.022,new T.Color(0x737c54));
   }else skin(f,u+.011,v-.011,y+.018,y+3.848,k,col);
  }
 }
 campusPanel.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 campusPanel.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 campusPanel.setAttribute('color',new T.Float32BufferAttribute(palette,3));
 campusPanel.computeBoundingSphere();
 for(const f of facades){
  const trim=.19,fw=f.x+f.dx*f.len*.5,fz=f.z+f.dz*f.len*.5;
  place(treehouse,cuboid(f.len+.16,1.4,trim),campusConcrete,fw,84.62,fz,f.yaw);
 }
 merge(treehouse);
 const panels=new T.Mesh(campusPanel,campusMetal);panels.receiveShadow=true;panels.castShadow=true;treehouse.add(panels);
 const dome=slot(-71.063801,42.35877,'Massachusetts State House',-.096);
 const dm=11.1;
 place(dome,new T.CylinderGeometry(dm,dm,5.5,32),lightStone,0,19.5,0);
 for(let i=0;i<16;i++){
  const theta=i*Math.PI/8,x=Math.sin(theta)*dm,z=Math.cos(theta)*dm;
  place(dome,new T.CylinderGeometry(.22,.28,4.7,8),stone,x,19.42,z);
 }
 place(dome,new T.CylinderGeometry(dm+.36,dm+.3,1.15,40),stone,0,22.1,0);
 const domeGeo=new T.SphereGeometry(dm,42,22,0,Math.PI*2,0,Math.PI/2);
 const gold=place(dome,domeGeo,engineGold,0,22.75,0);gold.scale.y=.80;
 place(dome,new T.CylinderGeometry(1.85,2.06,.67,16),engineGold,0,31.52,0);
 place(dome,new T.CylinderGeometry(.89,1.03,3.05,12),stone,0,33.28,0);
 place(dome,new T.CylinderGeometry(.25,1.45,1.1,16),engineGold,0,35.13,0);
 place(dome,new T.SphereGeometry(.43,8,6),engineGold,0,35.82,0);
 place(dome,new T.CylinderGeometry(.045,.063,1.77,6),metal,0,36.88,0);
 place(dome,cuboid(20,2.0,4),stone,0,15.2,13.2);
 for(let i=0;i<8;i++){
  place(dome,new T.CylinderGeometry(.38,.52,7.3,8),stone,i*2.6-9.1,11.0,14.4);
 }
 merge(dome);
 const cH=slot(-71.05356265,42.3590441,'U.S. Custom House clock tower',.215);
 place(cH,cuboid(18.28,2.6,18.28),stone,0,118.85,0);
 place(cH,cuboid(17.55,14.55,17.55),lightStone,0,127.26,0);
 place(cH,cuboid(19.44,2.95,19.44),stone,0,134.82,0);
 place(cH,new T.CylinderGeometry(3.9,11.78,11.60,8,1,false,Math.PI/8),stone,0,141.8,0);
 place(cH,new T.CylinderGeometry(2.02,3.53,4.42,8,1,false,Math.PI/8),lightStone,0,149.10,0);
 place(cH,new T.CylinderGeometry(.09,1.19,2.86,8),metal,0,152.45,0);
 const clock=signTexture('clock');textures.push(clock);
 const cm=M({color:0xffffff,map:clock,emissiveMap:clock,emissive:0xffd1a0,emissiveIntensity:0,roughness:.67});
 for(let n=0;n<4;n++){
  const angle=Math.PI*n/2,x=Math.sin(angle),z=Math.cos(angle);
  place(cH,new T.CircleGeometry(4.24,36),cm,8.84*x,127.1,8.84*z,angle);
  const y=117;for(let i=-1;i<=1;i++){
   place(cH,cuboid(1.8,7.4,.9),metal,8.78*x+i*z*4.3,y,8.78*z-i*x*4.3,angle);
  }
 }
 merge(cH);
 const cit=slot(-71.095183,42.348713,'Kenmore Square landmark',.035);
 const ct=signTexture('citgo');textures.push(ct);
 const sm=M({color:0xece9df,map:ct,emissiveMap:ct,emissive:0xffead7,emissiveIntensity:0,side:T.FrontSide,roughness:.74});
 for(const s of [-1,1]){
  place(cit,new T.PlaneGeometry(18.29,18.29),sm,0,43.1,s*.43,s===1?0:Math.PI);
  for(const x of [-9.2,9.2])place(cit,cuboid(.17,19.0,.16),frame,x,43.15,s*.53);
  for(const y of [33.98,52.33])place(cit,cuboid(18.52,.19,.18),frame,0,y,s*.53);
  for(const x of [-7.4,0,7.4]){
   beam(cit,metal,[x,23.8,-4.8],[x,34.2,s*.32],.32);
   beam(cit,metal,[x,30.2,4.8],[x,35.3,s*.32],.24);
  }
 }
 merge(cit);
 const mit=slot(-71.092000,42.359700,'Maclaurin Building 10 · MIT Great Dome',-.43);
 place(mit,new T.CylinderGeometry(15.39,15.56,9.71,42),lightStone,0,27.38,0);
 place(mit,new T.CylinderGeometry(15.71,15.71,1.00,42),stone,0,31.77,0);
 const mitDome=place(mit,new T.SphereGeometry(15.24,44,18,0,Math.PI*2,0,Math.PI/2),concrete,0,32.19,0);
 mitDome.scale.y=.827;
 place(mit,new T.CylinderGeometry(2.97,3.65,.45,24),stone,0,44.51,0);
 place(mit,new T.CylinderGeometry(1.89,2.97,.54,20),bluePaint,0,44.94,0);
 place(mit,cuboid(31.2,1.1,16.7),lightStone,0,19.85,6.1);
 for(let i=0;i<12;i++){
  let a=i*Math.PI/6;
  place(mit,cuboid(.59,5.24,.64),stone,Math.sin(a)*15.37,28.25,Math.cos(a)*15.37,a);
 }
 merge(mit);
 const bh=slot(-71.06076825,42.37633978,'Bunker Hill Monument',.24);
 const granite=M({color:0xa7a298,roughness:.87});
 place(bh,cuboid(12.2,.72,12.2),stone,0,.18,0);
 place(bh,cuboid(10.56,.48,10.56),concrete,0,.72,0);
 place(bh,new T.CylinderGeometry(3.22,6.46,60.14,4,1,false,Math.PI/4),granite,0,31.07,0);
 place(bh,new T.CylinderGeometry(.039,3.22,6.43,4,1,false,Math.PI/4),granite,0,64.355,0);
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,x=Math.sin(a),z=Math.cos(a);
  place(bh,cuboid(.71,1.12,.19),metal,x*2.36,58.87,z*2.36,a);
 }
 merge(bh);
 const zak=slot(-71.06331,42.36884,'Leonard P. Zakim Bunker Hill Memorial Bridge',-.24);
 const deck=11.6,length=486;
 place(zak,cuboid(50.0,1.85,length),concrete,-3.4,deck-1.08,0);
 place(zak,cuboid(49.6,.16,length),metal,-3.4,deck,0);
 place(zak,cuboid(1.1,.78,length),concrete,20.7,deck+.15,0);
 place(zak,cuboid(.90,.78,length),concrete,-28.5,deck+.15,0);
 place(zak,cuboid(.95,.48,length),concrete,-2.6,deck+.2,0);
 for(const side of [-1,1]){
  const a=side*70.5;
  place(zak,cuboid(51,1.42,5.4),concrete,-2.51,deck-2.35,a);
  for(const lr of [-1,1]){
   beam(zak,concrete,[lr*23,-2,a],[lr*17,26.5,a],4.9,5.7);
   beam(zak,stone,[lr*17,26.5,a],[0,44.2,a],4.0,4.96);
   tube(zak,icy,[lr*16,29.7,a-.7],[lr*1,44.6,a-.7],.21);
   for(let k=0;k<12;k++){
    const rise=45.1+k*2.43;
    tube(zak,frame,[lr*.96,rise,a+.45],[lr*17.6,deck+.47,a-side*(8+k*5.8)],.175);
    tube(zak,frame,[lr*.94,rise,a-.45],[lr*17.8,deck+.48,a+side*(9+k*10.6)],.15);
   }
  }
  beam(zak,lightStone,[0,43.9,a],[0,80.32,a],3.8,4.32);
  place(zak,new T.CylinderGeometry(.69,3.07,4.5,4),stone,0,82.43,a,Math.PI/4);
  place(zak,cuboid(1.85,.69,2.55),icy,0,84.82,a);
 }
 const stripe=M({color:0xb3b2a3,roughness:.91});
 for(let i=0;i<10;i++){
  if(i===4||i===9)continue;
  const x=i*4.65-25;
  for(let z=-224;z<240;z+=11.6)place(zak,cuboid(.134,.008,4.0),stripe,x,deck+.085,z);
 }
 merge(zak);
 const boats=slot(-71.08325,42.35872,'Charles River sailing',0);boats.position.y=-1.87;
 const canvas=M({color:0xf8f5ed,roughness:.88,side:T.DoubleSide}),
  redCloth=M({color:0xda713f,roughness:.87,side:T.DoubleSide}),
  lightHull=M({color:0xece6d9,roughness:.35,metalness:.07}),
  rib=M({color:0x6b7669,roughness:.72});
 const dinghies=[],wakes=[];
 const washMaterial=new T.ShaderMaterial({
  uniforms:{clock:{value:0},soft:{value:1}},
  vertexShader:`varying vec2 ribbon;
    void main(){ribbon=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float clock,soft; varying vec2 ribbon;
    void main(){
     float d=ribbon.y, x=(ribbon.x-.5)*2.;
     float target=.08+.64*d;
     float branch=abs(abs(x)-target+sin(d*24.-clock*2.1)*.03);
     float beam=exp(-branch*branch/(.0053+.012*d));
     float scum=exp(-abs(x)*(.10+d*.27)*17.)*(1.-d)*.55;
     float fleck=.63+.23*sin(d*104.-clock*4.+x*17.)+.10*sin(d*211.+x*29.+clock);
     gl_FragColor=vec4(vec3(.59,.68,.70),(beam+scum)*fleck*soft*(1.-smoothstep(.08,1.,d))*.44*smoothstep(0.,.09,d));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  depthWrite:false,transparent:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1
 });
 mats.push(washMaterial);
 for(let k=0;k<7;k++){
  const p=new T.Group();boats.add(p);dinghies.push(p);
  const geo=new T.PlaneGeometry(11.8,20.6).rotateX(Math.PI*.5).translate(0,0,12.67);
  const wash=new T.Mesh(geo,washMaterial);wash.renderOrder=4;boats.add(wash);wakes.push(wash);
  const deckShape=new T.Shape();
  deckShape.moveTo(0,-2.57);deckShape.bezierCurveTo(.8,-1.4,1.0,.55,.73,2.0);
  deckShape.lineTo(-.73,2);deckShape.bezierCurveTo(-1,.55,-.8,-1.4,0,-2.57);
  const hull=new T.ExtrudeGeometry(deckShape,{depth:.32,bevelEnabled:true,bevelSize:.13,bevelThickness:.12,bevelSegments:2,curveSegments:6});
  const a=place(p,hull,k===4?bluePaint:lightHull,0,.14,0);a.rotation.x=Math.PI*.5;
  place(p,cuboid(.93,.06,2.11),rib,0,.15,.09);
  const height=5.5+(k%3)*.52;place(p,new T.CylinderGeometry(.036,.056,height+.46,7),metal,0,height*.5+.21,.59);
  for(const sail of [
   [[0,.65,.65],[0,height,.62],[.48,.91,-1.93]],
   [[.1,1.12,.79],[0,height*.75,.63],[.39,.58,2.48]]
  ]){
   const [a,b,c]=sail,q=[(a[0]+b[0]+c[0])/3+.39,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
   const mesh=new T.BufferGeometry();
   mesh.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...q],3));
   mesh.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,0,.3,.33],2));
   mesh.setIndex([0,1,3,1,2,3,2,0,3]);mesh.computeVertexNormals();
   place(p,mesh,k===2&&sail[2][2]<0?redCloth:canvas,0,0,0);
   tube(p,metal,[0,.67,.59],sail[2],.023,4);
  }
  merge(p);
 }
 return {setKenmoreStreet(enabled){cit.visible=!enabled;},update(t,night,wet=0,eye){
  boats.visible=night<.59&&wet<.57&&(!eye||Math.hypot(boats.position.x-eye.x,boats.position.z-eye.z)<3950);
  if(boats.visible){
   washMaterial.uniforms.clock.value=t%3701;
   washMaterial.uniforms.soft.value=(1-night*.89)*(1-wet*.83);
   dinghies.forEach((s,i)=>{
    const angle=t*(.0066+(i%2)*.00113)+i*.878,rx=154+(i%3)*65,rz=43+(i%4)*16;
    const dx=-Math.sin(angle)*rx,dz=Math.cos(angle)*rz,yaw=Math.atan2(-dx,-dz);
    s.position.set(Math.cos(angle)*rx+((i%3)-1)*38,Math.sin(t*.91+i*.81)*.049,Math.sin(angle)*rz+59+((i%2)-.5)*32);
    s.rotation.set(Math.sin(t*.62+i)*.021,yaw,Math.sin(t*.54+i*.4)*.027);
    wakes[i].position.set(s.position.x,-.099,s.position.z);wakes[i].rotation.y=yaw;
   });
  }

  cm.emissiveIntensity=night*.8;sm.emissiveIntensity=.105+.62*night;
  skywalk.emissiveIntensity=.015+night*8.69;crownLight.emissiveIntensity=night*1.83;crownGlass.emissiveIntensity=night*.74;
  campusLit.emissiveIntensity=night*.56;campusGlass.emissiveIntensity=night*.05;
  icy.emissiveIntensity=.08+night*1.07;aviation.emissiveIntensity=(.14+.95*night)*(.3+.7*Math.pow(Math.max(0,Math.cos(t*2.62)),4));
  engineGold.emissiveIntensity=.065+night*.28;
 },dispose(){
  for(const g of groups){g.traverse(o=>{if(o.isMesh)o.geometry.dispose()});g.removeFromParent();g.clear()}
  mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
 }};
}
