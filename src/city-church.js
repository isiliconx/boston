import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from './city-materials.js';
export const missionChurchIds=[118371,118460,118461,118463,118465,118466,118468,118469,118567];
const tau=Math.PI*2;
function masonry(){
 const tile=document.createElement('canvas');tile.width=tile.height=384;
 const ctx=tile.getContext('2d'),r=rng(8554346);
 ctx.fillStyle='#66605a';ctx.fillRect(0,0,384,384);
 for(let j=0;j<14;j++)for(let i=-1;i<7;i++){
  const w=384/7,h=384/14,x=(i+(j%2)*.5)*w,y=j*h,v=110+Math.round(r()*25);
  ctx.fillStyle=`rgb(${v+7},${v+1},${v-6})`;
  ctx.beginPath();ctx.moveTo(x+1,y+4);ctx.lineTo(x+w*.32,y+2);ctx.lineTo(x+w*.71,y+2+r()*3);
  ctx.lineTo(x+w-1,y+4);ctx.lineTo(x+w-1,y+h-2);ctx.lineTo(x+w*.27,y+h-1-r()*2);ctx.lineTo(x+2,y+h-1);ctx.fill();
  ctx.fillStyle='rgba(35,28,25,.20)';ctx.fillRect(x+1,y+h-3,w-2,1);
  ctx.fillStyle='rgba(202,194,176,.18)';ctx.fillRect(x+2,y+2,w-4,1);
  for(let k=0;k<18;k++){
   const rr=1+r()*(i%3===0?6:4),a=x+4+r()*(w-8),b=y+4+r()*(h-8);
   ctx.fillStyle=r()<.5?'rgba(32,29,26,.21)':'rgba(212,205,193,.21)';
   ctx.beginPath();ctx.ellipse(a,b,rr,rr*.62,r()*tau,0,tau);ctx.fill();
  }
 }
 const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=5;
 return map;
}
function stainedGlass(){
 const tile=document.createElement('canvas');tile.width=tile.height=160;
 const ctx=tile.getContext('2d'),r=rng(22918),c=['#5b5d55','#373e4a','#434a3c','#745842','#624948','#373b39','#69695a'];
 ctx.fillStyle='#252623';ctx.fillRect(0,0,160,160);
 for(let j=-1;j<=9;j++)for(let i=-1;i<=9;i++){
  const x=(i+(j%2)*.5)*24,y=j*18;
  ctx.fillStyle=c[Math.floor(r()*c.length)];ctx.beginPath();
  ctx.moveTo(x+1,y+16);ctx.lineTo(x+12,y+2);ctx.lineTo(x+23,y+16);ctx.lineTo(x+12,y+29);ctx.fill();
 }
 ctx.fillStyle='rgba(207,162,105,.36)';
 for(let i=0;i<10;i++)ctx.fillRect(2+r()*156,6+r()*152,1+r()*2,2+r()*4);
 const t=new T.CanvasTexture(tile);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
function box(w,h,d,scale=.19){
 const g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv;
 for(let j=0;j<uv.count;j++){
  const side=Math.floor(j/4),s=side<2?d:w,t=side>=2&&side<4?d:h;
  uv.setXY(j,uv.getX(j)*s*scale,uv.getY(j)*t*scale);
 }
 return g;
}
export function addMissionChurch(scene,project,terrain){
 const group=new T.Group();group.name='Mission Church · Roxbury';
 const {x,z}=project(-71.10018234,42.33280721);
 group.position.set(x,terrain(x,z),z);group.rotation.y=-.425;
 scene.add(group);
 const stone=masonry(),stained=stainedGlass();
 const physical=(color,p={})=>new T.MeshStandardMaterial({color,roughness:.88,...p});
 const rocks=physical(0xcdbea9,{map:stone,bumpMap:stone,bumpScale:.206}),
 granite=physical(0x958779),light=physical(0xa39a8a),roof=physical(0x4f5654,{roughness:.78}),
 copper=physical(0x55645d,{roughness:.62,metalness:.26}),door=physical(0x4f3728),
 coal=physical(0x2d302d),glass=physical(0x796f62,{map:stained,emissiveMap:stained,emissive:0xb4a18c,emissiveIntensity:0}),
 gold=physical(0x9d7d49,{metalness:.41,roughness:.50});
 const groups=new Map();
 function geo(g,m,x,y,z,ry=0,rx=0,rz=0){
  g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
  if(!groups.has(m))groups.set(m,[]);
  groups.get(m).push(g);
 }
 const block=(m,x,y,z,w,h,d,rot=0)=>geo(box(w,h,d),m,x,y,z,rot);
 const cylinder=(m,x,y,z,rt,rb,h,n=8,rot=0)=>geo(new T.CylinderGeometry(rt,rb,h,n,1),m,x,y,z,rot);
 const plane=(m,x,y,z,vertices,ry=0)=>{
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(vertices.map((v,i)=>i%3===2?null:v*.16).filter(v=>v!==null),2));
  g.computeVertexNormals();geo(g,m,x,y,z,ry);
 };
 function face(m,x,y,z,w,h,angle=0){geo(new T.PlaneGeometry(w,h),m,x,y,z,angle);}
 function arch(x,y,z,w,h,angle=0,panel=glass,trim=.12){
  const R=w*.5,spring=Math.max(.14,h-R);
  const path=new T.Shape().moveTo(-R,0).lineTo(R,0).lineTo(R,spring);
  path.absarc(0,spring,R,0,Math.PI,false);path.lineTo(-R,0);
  geo(new T.ShapeGeometry(path,14),panel,x,y,z,angle);
  const yArc=y+spring;
  const g=new T.RingGeometry(R,R+trim,15,1,0,Math.PI);
  geo(g,light,x,yArc,z+.017*Math.cos(angle),angle);
  for(const d of [-1,1]){
   const q=d*(R+trim*.42);
   block(granite,x+q*Math.cos(angle),y+spring*.5,z-q*Math.sin(angle),trim,spring,.12,angle);
  }
 }
 function circle(x,y,z,r,angle=0,material=glass){
  geo(new T.CircleGeometry(r*.9,18),material,x,y,z,angle);
  geo(new T.RingGeometry(r*.9,r*1.065,18),light,x,y,z,angle);
  for(let j=0;j<8;j++){
   const a=j/8*tau,dx=Math.cos(a)*r*.60,dy=Math.sin(a)*r*.60;
   geo(new T.RingGeometry(r*.17,r*.20,10),granite,x+dx*Math.cos(angle),y+dy,z-dx*Math.sin(angle)+.025,angle);
  }
  geo(new T.RingGeometry(r*.225,r*.273,18),granite,x,y,z+.024*Math.cos(angle),angle);
 }
 function gable(m,x,y,z,w,h,depth){
  plane(rocks,x,y,z,[ -w*.5,0,0,w*.5,0,0,0,h,0]);
  plane(rocks,x,y,z-depth,[ w*.5,0,0,-w*.5,0,0,0,h,0]);
  const hw=w*.5;
  plane(m,x,y,z,[-hw,0,.25,0,h,.25,0,h,-depth-.38,-hw,0,.25,0,h,-depth-.38,-hw,0,-depth-.38]);
  plane(m,x,y,z,[0,h,.25,hw,0,.25,hw,0,-depth-.38,0,h,.25,hw,0,-depth-.38,0,h,-depth-.38]);
  for(const side of [-1,1]){
   const arc=Math.atan2(side*h,hw);
   geo(box(Math.hypot(hw,h),.26,.30),granite,x+side*hw*.5,y+h*.49,z+.13,0,0,-arc);
  }
 }
 // Cruciform mass on the city roofprint; separate clerestory and side aisles.
 block(rocks,0,5.45,-20,26.1,11.5,46);
 block(rocks,0,16.75,-23,13.6,22.5,53);
 block(granite,0,1.2,-21,26.4,1.4,47.1);
 gable(roof,0,27.8,3.6,14.8,4.9,54.5);
 block(rocks,0,10.8,-37,39.1,21.6,14.5);
 cylinder(rocks,0,11.4,-49.1,7.9,8.4,22.8,11);
 cylinder(roof,0,24.2,-49.1,3.1,8.2,3.4,11);
 for(const s of [-1,1]){
  block(roof,s*10.2,12.22,-21,7.1,.47,46.2,0);
  block(granite,s*12.96,10.98,-21,1.01,.27,44.7);
  for(let j=0;j<6;j++){
   const z=-5.5-j*5.45;
   block(rocks,s*13.13,5.65,z-2.48,.69,11.4,1.23);
   arch(s*13.16,4.31,z,1.94,3.5,s*Math.PI*.5,glass,.19);
   arch(s*6.86,19.86,z,1.54,4.2,s*Math.PI*.5,glass,.15);
   block(granite,s*6.77,18.52,z-2.15,.39,7.12,.66);
  }
 }
 cylinder(rocks,0,30.9,-40.5,6.47,7.05,8.95,8,Math.PI/8);
 for(let j=0;j<8;j++){
  const a=j/8*tau;
  arch(Math.sin(a)*6.32,29.44,-40.5+Math.cos(a)*6.32,1.68,4.93,a,glass,.12);
 }
 cylinder(copper,0,38.3,-40.5,2.1,6.7,7.5,8,Math.PI/8);
 cylinder(granite,0,43.3,-40.5,1.1,2.1,2.66,8);
 cylinder(roof,0,45.3,-40.5,.04,1.16,2.85,8);
 // Westwork towers sit on the two audited octagonal GIS tower pieces.
 for(const side of [-1,1]){
  const x=side*9.18,z=side*.08,H=side===-1?65.55:64.91;
  block(rocks,x,10.3,z,7.84,21.4,7.8);
  block(granite,x,20.8,z,8.25,.78,8.25);
  block(rocks,x,27.6,z,7.24,12.9,7.25);
  block(granite,x,34.37,z,7.99,1.17,8.03);
  block(granite,x,40.91,z,6.18,1.08,6.28);
  cylinder(rocks,x,37.68,z,3.22,3.78,5.96,8,Math.PI/8);
  cylinder(granite,x,42.1,z,2.84,3.17,1.85,8,Math.PI/8);
  cylinder(rocks,x,52.45,z,.78,2.96,20.76,8,Math.PI/8);
  cylinder(light,x,H-1.86,z,.07,.78,3.1,8,Math.PI/8);
  block(gold,x,H-1.3,z,.15,1.82,.175);block(gold,x,H-1.11,z,.86,.14,.18);
  for(let i=0;i<4;i++){
   const a=i/4*tau,nx=Math.sin(a),nz=Math.cos(a),ux=Math.cos(a),uz=-Math.sin(a);
   const at=(u,h,d)=>[x+nx*d+ux*u,h,z+nz*d+uz*u];
   const q=at(0,3.2,3.94);arch(...q,1.87,4.3,a,glass,.24);
   const s=at(0,11.23,3.98);arch(...s,3.48,7.22,a,coal,.28);
   for(const u of [-.76,.76]){const p=at(u,11.31,4.019);arch(...p,1.26,5.12,a,glass,.112);}
   const j=at(0,23.44,3.66);circle(...j,.76,a,coal);
   for(const u of [-.91,.91]){
    const w=at(u,26.1,3.67);arch(...w,1.55,6.82,a,coal,.19);
   }
   const t=at(2.85,34.28,2.85);
   cylinder(granite,t[0],37.45,t[2],.47,.62,6.29,5);
   cylinder(light,t[0],41.91,t[2],.02,.49,3.2,5);
  }
 }
 block(rocks,0,13.7,1.85,12.7,26.7,4.63);
 gable(roof,0,25.9,4.29,13.1,4.3,7.8);
 for(let j=0;j<7;j++)block(granite,0,.115*j,8.08-j*.375,18.8,.25,.66);
 for(const u of [-4.19,0,4.19])arch(u,1.14,4.42,u===0?3.15:2.52,u===0?6.15:4.65,0,door,.37);
 block(granite,0,9.13,4.24,12.68,.43,.38);
 circle(0,17.3,4.45,3.26);
 for(const u of [-1.14,0,1.14])arch(u,23.3,4.44,.52,2.05,0,glass,.12);
 for(const [m,geometries] of groups){
  const indexed=geometries.map(g=>g.index?g.toNonIndexed():g);
  const combine=mergeGeometries(indexed);
  if(combine){const mesh=new T.Mesh(combine,m);mesh.receiveShadow=true;group.add(mesh);}
  [...new Set([...geometries,...indexed])].forEach(g=>g.dispose());
 }
 return {
  update(night,eye){group.visible=!eye||eye.distanceToSquared(group.position)<1700**2;glass.emissiveIntensity=night*.18;},
  dispose(){group.traverse(p=>{if(p.isMesh)p.geometry.dispose()});groups.forEach((_,m)=>m.dispose());stone.dispose();stained.dispose();group.removeFromParent();group.clear();}
 };
}
