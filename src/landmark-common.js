import {streetBand,streetRect} from './street-navigation.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from './city-materials.js';
import {churchVestibule,bronzePatina,shawFigures,groundWeathering} from './landmark-common-craft.js';
import {forestLayer} from './forest-appearance.js';
import {basemap} from './landmark-common-data.js';
const [buildings,roads,dem]=basemap;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const route=[[0,0],[-1,-5],[4,-10],[13,-12],[21,-9],[13,-16],[11,-24],[-1,-39],[-14,-56],[-30,-76],[-46,-97],[-56,-109],[-80,-119.1],[-88,-115],[-100,-110]];
const stopAt=(i,look,name,note,pitch=0)=>({at:route[i],look,name,note,pitch});
const floor=(x,z)=>{
 const u=clamp((x+450)/15,0,59.999),v=clamp((z+450)/15,0,59.999);
 const i=Math.floor(u),j=Math.floor(v);
 return smooth(6,18,Math.hypot(x,z))*mix(mix(dem[j][i],dem[j][i+1],u-i),mix(dem[j+1][i],dem[j+1][i+1],u-i),v-j);
};
 const sidewalk=[[-33,55],[-4,34],[12,15],[27,-7],[12,-28],[-1,-44],[-18,-66],[-36,-88],[-54,-111],[-71,-130]];
 const beacon=[[-226,-69],[-175,-87],[-162,-92],[-92,-120],[-60,-137],[-15,-161],[61,-195],[124,-183],[200,-158]];
 const parkSide=[[45,-2],[-38,-107],[-60,-137]];
 const tremont=[[-94,174],[-31,95],[-.35,54.44],[21.65,25.84],[45.25,-2.36],[58.45,-19.16],[103.45,-75.96],[177,-159]];
 function soften(pts,trim,closed=false){
  return pts.flatMap((p,i)=>{
   if(!closed&&(i===0||i===pts.length-1))return[p];
   const a=pts[(i-1+pts.length)%pts.length],b=pts[(i+1)%pts.length];
   const slide=q=>{const f=Math.min(.34,trim/Math.hypot(p[0]-q[0],p[1]-q[1]));return p.map((v,j)=>mix(v,q[j],f))};
   const u=slide(a),v=slide(b);
   return Array.from({length:8},(_,j)=>{
    const t=j/7;
    return p.map((_,k)=>mix(mix(u[k],p[k],t),mix(p[k],v[k],t),t));
   });
  });
 }
 const plaza=soften([[-2,23],[9,20],[22,5],[30,-7],[22,-17],[15,-26],[5,-24],[-4,-19],[-10,-12],[-12,1],[-6,12],[-10,18]],4.1,true);

const skip=new Set([32923,31558,32155,33423,33404,33387,33454,32638]);
const bev=[[-220,-74],[-192,-84],[-169,-93],[-144,-101],[-127,-107],[-112,-112]];
const spurFence=[[25.36,-18.0],[18.15,-27.2],[8.17,-39.8],[-2.8,-53.6],[-13.11,-66.7],[-25.54,-82.5],[-39.3,-99.8]];
const lateSpurFence=[[-43.15,-104.9],[-58.8,-126.30]];
const publicPaths=[
 [[7,9],[2,21],[-8,35],[-17,54],[-26,66]],
 [[4,-10],[-3,-18],[-14,-27],[-27,-39],[-45,-54],[-60,-73],[-76,-89],[-96,-102],[-111,-110]],
 [[-100,-110],[-117,-103],[-133,-97],[-154,-88],[-177,-78]],
 [[-30,-76],[-50,-68],[-68,-60],[-86,-51],[-110,-38],[-134,-24]],
 [[-14,-56],[-30,-47],[-47,-36],[-62,-28],[-82,-13],[-97,1]]
];
const walkways=(points,w)=>[
 ...points.slice(1).map((b,i)=>streetBand(points[i],b,w)),
 // The rendered ribbon joins successive slabs. A pair of freestanding
 // rectangles leaves wedge-shaped holes at every bend.
 ...points.map(([x,z])=>Array.from({length:12},(_,i)=>[x+w*Math.cos(i*Math.PI/6),z+w*Math.sin(i*Math.PI/6)]))
];
const churchBlock=streetRect(-13.9,-16.9,13.9,17.9).map(([u,v])=>[48+.8*u+.6*v,-29-.6*u+.8*v]);
const lawnEdge=[[-220,111],[-174,-87],[-114,-115],[-87,-107],[-61,-106],[-2,-29],[-9,15],[-15,58],[-51,111]];
const nearBuildings=()=>buildings.flatMap(([raw,kind,style,id,rings])=>{
 const p=rings[0],n=p.length,x=p.reduce((s,q)=>s+q[0]/n,0),z=p.reduce((s,q)=>s+q[1]/n,0);
 return skip.has(id)||Math.hypot(x,z)<18||x<15&&z>0&&raw*.10<6?[]:[p];
});
export const district={
 id:'common',out:[-.22,-.975],route,width:1.66,floor,
 navigation:()=>({
  surfaces:[plaza,lawnEdge,...walkways(soften(sidewalk,3.2),2.9),
   ...walkways(beacon.slice(0,5),7.1),...walkways(parkSide,6.2),
   ...walkways(tremont.slice(2,6),6.3),...publicPaths.flatMap(g=>walkways(g,3.05)),
   ...walkways(soften(route.slice(5),2.25),2.3),streetBand([11,-24],[7,-29],2.3),
   streetBand([-4,2],[2,-7],2.2),streetBand([-71,-123],[-100,-110],3.85),
   streetBand([39,-5],[46,-12],3.4),streetBand([-96,-111],[-104,-129],4.44)],
  solids:[churchBlock,...nearBuildings()],
  barriers:[bev,spurFence,lateSpurFence,
   [[14,-64],[4,-76],[-9,-86],[-18,-99]],
   [[33,-69],[56,-49],[71,-64],[88,-95],[89,-130],[50,-124],[30,-89]],
   [[-147,-132],[-119,-142],[-108,-146]],[[-89,-152],[-68,-160],[-51,-167]]]
 }),
 paths:[{points:[[0,0],[7,9],[2,21],[-8,35],[-17,54],[-26,66]],width:1.8},
 {points:[[4,-10],[-3,-18],[-14,-27],[-27,-39],[-45,-54],[-60,-73],[-76,-89],[-96,-102],[-111,-110]],width:2.5},
 {points:[[-100,-110],[-117,-103],[-133,-97],[-154,-88],[-177,-78]],width:2.1},
 {points:[[-30,-76],[-50,-68],[-68,-60],[-86,-51],[-110,-38],[-134,-24]],width:2.15},
 {points:[[-14,-56],[-30,-47],[-47,-36],[-62,-28],[-82,-13],[-97,1]],width:1.9}],
 stops:[stopAt(4,[48,-29],'Park Street Church','The 1809 church rises above the Tremont and Park Street corner.',.545),
 stopAt(12,[-79.5,-111.5],'Shaw & 54th Memorial','Augustus Saint-Gaudens commemorated the 54th Massachusetts here.',.123),
 stopAt(14,[-94,-183],'Massachusetts State House','Bulfinch’s 1798 State House stands across Beacon Street on the hill.',.195)]
};
function material(seed,palette,kind,repeat){
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d'),r=rng(seed);
 g.fillStyle=palette[0];g.fillRect(0,0,512,512);
 if(kind==='stone'||kind==='brick'){
  const nr=kind==='brick'?32:8,nc=kind==='brick'?12:5,h=512/nr,w=512/nc;
  for(let j=0;j<nr;j++)for(let i=-1;i<nc;i++){
   const x=w*(i+(j%2)*.5),y=j*h;
   g.fillStyle=palette[1+Math.floor(r()*(palette.length-1))];
   g.fillRect(x+.72,y+.65,w-1.55,h-1.35);
   g.fillStyle='rgba(22,15,10,.19)';g.fillRect(x+.72,y+h-2,w-1.55,1.35);
   g.fillStyle='rgba(241,221,197,.16)';g.fillRect(x+.72,y+1,w-1.55,1);
  }
 }
 for(let j=0;j<12500;j++){
  g.fillStyle=r()>.47?'rgba(19,15,11,.095)':'rgba(242,230,213,.077)';
  let x=r()*512,y=r()*512;
  if(kind==='grass'){g.fillStyle=palette[1+Math.floor(r()*(palette.length-1))];g.globalAlpha=.26+r()*.57}
  g.fillRect(x,y,.7+r()*(kind==='grass'?3.4:4.5),.7+r()*(kind==='grass'?7.5:2));
 }
 g.globalAlpha=1;
 if(kind==='pave'){
  g.strokeStyle='#787368';g.lineWidth=1;g.beginPath();
  for(let i=0;i<4;i++){g.moveTo(i*128,0);g.lineTo(i*128,512);g.moveTo(0,i*128);g.lineTo(512,i*128)}
  g.stroke();
  for(let i=0;i<15;i++){let x=r()*512,y=r()*512;g.fillStyle='rgba(82,67,47,.16)';g.fillRect(x,y,.9+r()*3,1+r()*2)}
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(repeat,repeat);tex.anisotropy=8;
 return tex;
}
function bw(poly){
 return poly.reduce((v,p,i)=>v+p[0]*poly[(i+1)%poly.length][1]-p[1]*poly[(i+1)%poly.length][0],0)>0?poly:[...poly].reverse();
}
export function buildDistrict(k){
 const {box,cyl,rod,group,mat,tree,bench,lamp}=k;
 const r=rng(991549),parts=new Map(),materials=[],textures=[],flags=[],floods=[];
 const sm=(color,roughness=.86,metalness=0)=>{let m=new T.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m};
 function textured(seed,palette,kind,period,bump=.04){
  const tex=material(seed,palette,kind,period);textures.push(tex);
  const m=sm(0xffffff,.88);m.map=tex;m.bumpMap=tex;m.bumpScale=bump;return m;
 }
 const sodMap=forestLayer('sod',{repeat:1/1.4}),sodNormal=forestLayer('sod_normal',{color:false,repeat:1/1.4});
 const grass=sodMap?sm(0xf1f1e6,.91):textured(14,['#627744','#647e42','#57713f','#74834d','#8d9155','#496635'],'grass',.96,.028);
 if(sodMap){
  textures.push(sodMap);grass.map=sodMap;
  if(sodNormal){textures.push(sodNormal);grass.normalMap=sodNormal;grass.normalScale.set(.49,.49)}
 }
 grass.vertexColors=true;
 groundWeathering(grass,'sod');

 const background=sm(0x555e48,.98),windowFrame=sm(0xa99b85,.64),windowGasket=sm(0x373939,.88),ledge=sm(0xab9f8c);
 const asphalt=groundWeathering(textured(561,['#5e5a56'],'plain',.56,.045),'road');
 const pave=groundWeathering(textured(991,['#ac9f8f'],'pave',.38,.032),'path');
 const brick=textured(444,['#827565','#8b503d','#804338','#975845','#85483d','#8f4d3f','#945944','#895642'],'brick',.38,.039);
 const trim=sm(0xeee3ce),soot=sm(0x343132,.83),iron=sm(0x242b2a,.5,.38),white=groundWeathering(sm(0xc2bca9,.86),'paint'),yellow=groundWeathering(sm(0xbab17c,.83),'paint');
 const granite=textured(421,['#8c8477','#aca291','#9c9589','#a39b8f','#958a78'],'stone',.3,.038);
 const roof=textured(16,['#485052','#515758','#3d4749','#474b48'],'brick',.47,.024);
 const drySand=groundWeathering(textured(112,['#b0a08d'],'plain',.43,.042),'path');
 const tank=sm(0x51594f),clear=sm(0x475660,.26,.20),door=sm(0x3b3531),gilt=sm(0xc7a05d,.31,.61),glass=sm(0x647970,.19,.39);
 const brass=sm(0xa1894d,.48,.48),bronze=sm(0x534a37,.62,.34);
 const reliefBase=bronzePatina(textured(757,['#657361'],'plain',2.0,.035),2);
 const reliefBody=bronzePatina(textured(756,['#738078'],'plain',2.3,.061),0);
 const reliefRim=bronzePatina(textured(755,['#848071'],'plain',2.9,.028),1);
 const terracotta=[sm(0x8c4736),sm(0x986251),sm(0xa76852),sm(0xb77560),sm(0x884935),sm(0x905240)];
 function geom(m,p,u,idx,c){
  let g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
  if(c)g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  if(idx)g.setIndex(idx);
  g.computeVertexNormals();let a=parts.get(m);
  if(!a){a=[];parts.set(m,a)}a.push(g.index?g.toNonIndexed():g);
  if(g.index)g.dispose();
 }
 function q(m,a,b,c,d,w=null,h=null){
  const dx=(q,p)=>Math.hypot(q[0]-p[0],q[2]-p[2]), dw=w??dx(b,a),dh=h??Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2]);
  geom(m,[...a,...b,...c,...d],[0,0,dw,0,dw,dh,0,dh],[0,1,2,0,2,3]);
 }
 function groundQuad(m,a,b,c,d,lift,offset=0){
  const put=([x,z])=>[x,floor(x,z)+lift,z];
  const p=[a,b,c,d];
  if(bw(p)[0]!==p[0])p.reverse();
  geom(m,p.flatMap(put),p.flatMap(([x,z])=>[x+offset,z]),[0,2,1,0,3,2]);
 }
 function planeGrid(m,x0,x1,z0,z1,step,lift){
  let p=[],u=[],ix=[],c=[],nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step);
  const shade=new T.Color();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const x=mix(x0,x1,i/nx),z=mix(z0,z1,j/nz);
   p.push(x,floor(x,z)+lift,z);u.push(x,z);
   if(m.vertexColors){
    const s=.84+Math.sin(x*.067-z*.018)*.072+Math.sin(x*.14+z*.14)*.05+r()*.12;
    shade.setRGB(s,s,s*.947);c.push(shade.r,shade.g,shade.b);
   }
   if(i>0&&j>0){let o=j*(nx+1)+i;ix.push(o-nx-2,o-1,o-nx-1,o-nx-1,o-1,o)}
  }
  geom(m,p,u,ix,c.length?c:null)
 }
 function ribbon(m,points,width,lift,join=true){
  const n=points.length,edges=[];
  for(let i=0;i<n;i++){
   const [x,z]=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(n-1,i+1)];
   let dx=next[0]-prev[0],dz=next[1]-prev[1],l=Math.hypot(dx,dz)||1;
   if(!join&&n===2)l=Math.hypot(dx,dz);
   edges.push([[x-dz/l*width/2,z+dx/l*width/2],[x+dz/l*width/2,z-dx/l*width/2]]);
  }
  for(let i=1;i<n;i++)groundQuad(m,edges[i-1][0],edges[i-1][1],edges[i][1],edges[i][0],lift);
 }
 function dense(pts,step=2){
  return pts.flatMap((a,i)=>{if(!i)return[a];let b=pts[i-1],n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/step));return Array.from({length:n},(_,k)=>[mix(b[0],a[0],(k+1)/n),mix(b[1],a[1],(k+1)/n)])});
 }
 // Fine triangulation at the station and hill; lower resolution behind city blocks.
 planeGrid(grass,-235,195,-282,124,3.38,-.074);
 for(const p of [[-460,-235,-450,440],[195,460,-450,440],[-235,195,-450,-282],[-235,195,124,440]])planeGrid(grass,...p,9.5,-.077);
 // Outer city ground closes the camera horizon, but stops well short of
 // the close lawn. The denser middle area uses real DEM rather than a sky card.
 for(const p of [[-890,-460,-900,910],[460,910,-900,910],[-460,460,-900,-450],[-460,460,440,910]])planeGrid(background,...p,24,-.083);

 for(const [width,points] of roads)if(width>0){
  ribbon(pave,dense(points,2.8),width+4.4,.018);
  ribbon(asphalt,dense(points,2.8),width,-.018);
 }
 // Procedural blend footprints keep shrubs, stone plinths and kerbs in
 // contact under any sun direction, including bright overcast.
 function grimeRamp(dark,spread){
  const c=document.createElement('canvas');c.width=c.height=192;
  const g=c.getContext('2d'),r=rng(6374),hf=96;
  const blur=g.createRadialGradient(hf,hf,2,hf,hf,94);
  blur.addColorStop(0,'rgba(52,42,27,'+dark+')');
  blur.addColorStop(.4,'rgba(63,53,34,'+(dark*.47)+')');blur.addColorStop(.78,'rgba(60,47,27,'+(dark*.18)+')');
  blur.addColorStop(1,'rgba(58,47,31,0)');g.fillStyle=blur;g.fillRect(0,0,192,192);
  for(let i=0;i<3700;i++){
   const x=r()*192,y=r()*192,v=Math.max(0,1-Math.hypot(x-hf,y-hf)/spread);
   g.fillStyle='rgba(63,48,27,'+(v*(.035+r()*.16))+')';g.fillRect(x,y,.55+r()*3,.38+r()*2.8);
  }
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;textures.push(tx);
  const m=new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.25,toneMapped:false});
  materials.push(m);return m;
 }
 const contactSoft=grimeRamp(.52,70),contactDeep=grimeRamp(.68,87);
 function stain(m,x,z,rx,rz,y_offset,angle=0){
  const X=(a,b)=>[x+a*Math.cos(angle)+b*Math.sin(angle),z-a*Math.sin(angle)+b*Math.cos(angle)];
  const W=4,P=[],U=[],I=[];
  for(let j=0;j<=W;j++)for(let i=0;i<=W;i++){
   const a=i/W,b=j/W,[u,v]=X(rx*(2*a-1),rz*(1-2*b));
   P.push(u,floor(u,v)+y_offset,v);U.push(a,b);
   if(j&&i){const k=j*(W+1)+i;I.push(k-W-2,k-W-1,k-1,k-1,k-W-1,k)}
  }
  geom(m,P,U,I);
 }
 const roadPatch=groundWeathering(textured(554,['#66625a'],'plain',.85,.028),'road'),seal=groundWeathering(textured(554,['#3a3834'],'plain',.85,.03),'road');
 // Continuous owner-built boulevards close the seams between the GIS segments.
 for(const [points,width] of [[beacon,10.2],[parkSide,8.0],[tremont,11]]){
  ribbon(pave,dense(points,2),width+6,.024);
  ribbon(asphalt,dense(points,2),width,.035);
  const road=dense(points,3.62);
  for(let j=1;j<road.length;j++){
   const [x0,z0]=road[j-1],[x1,z1]=road[j],dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);
   for(const side of [-1,1]){
    const [ax,az]=[x0-side*dz/len*(width/2+.21),z0+side*dx/len*(width/2+.21)],
     [bx,bz]=[x1-side*dz/len*(width/2+.21),z1+side*dx/len*(width/2+.21)];
    block(granite,len-.021,.159,.22,(ax+bx)/2,(floor(ax,az)+floor(bx,bz))*.5+.064,(az+bz)/2,-Math.atan2(dz,dx));
    const ux=bx-ax,uz=bz-az,x=(ax+bx)/2,z=(az+bz)/2;
    if(points===beacon&&Math.hypot(x+98,z+125)<56){
     stain(contactSoft,x+side*dz/len*.20,z-side*dx/len*.20,len*.52,.212,.045,-Math.atan2(uz,ux));
     if(j%5===3){
      const r0=[x+side*dz/len*.30,z-side*dx/len*.30],yaw=-Math.atan2(dz,dx),y=floor(...r0)+.060;
      box(r0[0],y,r0[1],.71,.030,.36,iron,yaw);
      for(let n=-4;n<=4;n++){
       const sign=n*.069;box(r0[0]+dx/len*sign,y+.019,r0[1]+dz/len*sign,.033,.020,.316,granite,yaw);
      }
     }
    }
   }
   if(j%7===3){
    const shift=(r()-.5)*width*.61,tx=-dz/len*shift,tz=dx/len*shift;
    ribbon(roadPatch,[[x0+tx,z0+tz],[mix(x0,x1,.48)+tx,mix(z0,z1,.48)+tz]],.41+r()*1.62,.038);
   }
  }
 }
 // Current-condition geometry: a wide concrete apron, inset repair bays,
 // rounded lawn noses, and a single inlaid trail beside the street fence.
 const walk=soften(sidewalk,3.2);
 ribbon(pave,dense(walk,1.1),5.8,.071);
 function pavetile(m,a,b,c,h){
  const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  if(Math.max(len(a,b),len(a,c),len(b,c))>1.45){
   const half=(u,v)=>[(u[0]+v[0])*.5,(u[1]+v[1])*.5],ab=half(a,b),bc=half(b,c),ac=half(a,c);
   pavetile(m,a,ab,ac,h);pavetile(m,ab,b,bc,h);pavetile(m,ac,bc,c,h);pavetile(m,ab,bc,ac,h);
  }else groundQuad(m,a,b,c,a,h);
 }
 const fillPaving=(m,polygon,h)=>{
  const idx=T.ShapeUtils.triangulateShape(polygon.map(v=>new T.Vector2(...v)),[]);
  for(const [a,b,c] of idx)pavetile(m,polygon[a],polygon[b],polygon[c],h);
 };
 fillPaving(pave,plaza,.081);
 const repairs=[groundWeathering(pave.clone(),'path'),groundWeathering(pave.clone(),'path'),brick.clone()];
 for(const [i,color] of [0xdfdbd2,0xc8c7c0,0xae9585].entries()){
  repairs[i].color.setHex(color);materials.push(repairs[i]);
 }
 for(const [x,z,w,d,o,m] of [[-.8,-7.1,6.8,4.1,-.70,0],[9.5,2,3.7,7.2,-.68,1],[3,-15,5.4,5.8,-.68,1],[14,-8.6,3,2.15,-.7,2],[6.4,11.3,2.6,4.2,-.7,2],[-4.56,-2.57,3.2,1.3,-.7,2],[5.1,-7.2,1.15,1.55,-.7,2],[20.5,-4.8,5.6,6.1,-.7,0]]){
  const f=(a,b)=>[x+a*Math.cos(o)-b*Math.sin(o),z+a*Math.sin(o)+b*Math.cos(o)];
  fillPaving(repairs[m],[f(-w/2,-d/2),f(w/2,-d/2),f(w/2,d/2),f(-w/2,d/2)],.119);
 }
 const trimSoil=groundWeathering(textured(2813,['#797259'],'plain',.6,.029),'path');
 // A shallow, earth-colored reveal instead of severed upright turf.
 for(let i=0;i<plaza.length;i++){
  const a=plaza[i],b=plaza[(i+1)%plaza.length];
  if(a[0]>13&&a[1]>-16)continue;
  let dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  const [x,z]=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const outside=inPlaza(x+dz/l*.3,z-dx/l*.3)?-1:1;
  ribbon(trimSoil,[[a[0]+outside*dz/l*.18,a[1]-outside*dx/l*.18],[b[0]+outside*dz/l*.18,b[1]-outside*dx/l*.18]],.41,-.023);
 }
 const gardenPaths=district.paths.map(path=>soften(path.points,2.15));
 for(const [i,path] of district.paths.entries())ribbon(i===0?pave:drySand,dense(gardenPaths[i],1.02),path.width*2+.66,.035);
 ribbon(drySand,dense(soften(route.slice(5),2.25),1),4.6,.045);
 // Staggered running bond by cumulative stationing; the two brick courses
 // stay paired through corners without the old per-segment end gaps.
 function redLine(points){
  const p=dense(soften(points,.95),.26),station=[0];
  for(let i=1;i<p.length;i++)station.push(station[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  const len=station.at(-1),tangentAt=(d)=>{
   d=clamp(d,0,len);let lo=0,hi=station.length-1;
   while(hi-lo>1){const m=(hi+lo)>>1;if(station[m]<d)lo=m;else hi=m}
   return p[lo].map((v,j)=>mix(v,p[hi][j],(d-station[lo])/(station[hi]-station[lo])));
  };
  const probe=(d,v)=>{
   const a=tangentAt(d-.11),b=tangentAt(d+.11),c=tangentAt(d),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
   return [c[0]-dz*v/l,c[1]+dx*v/l];
  };
  ribbon(ledge,p,.250,.113);
  for(let i=0;i<=Math.ceil(len/.219);i++)for(let lane=0;lane<2;lane++){
   const at=Math.max(0,(i-.5*lane)*.219),end=Math.min(len,(i+1-.5*lane)*.219-.0035),s=lane*.111-.111;
   if(end-at>.008)groundQuad(terracotta[Math.floor(r()*6)],probe(at,s),probe(end,s),probe(end,s+.109),probe(at,s+.109),.116);
  }
 }
 redLine([[21,3.56],[27.55,-4.6],[25.70,-8.2],[18.83,-17.75],[11.52,-27.8],[-.6,-43.45],[-17.48,-65.42],[-35.5,-87.45],[-53.42,-110.42],[-63.9,-122.0],[-72,-124.0],[-81,-119.45],[-89,-115.6],[-100,-110.6]]);
 const rd=document.createElement('canvas');rd.width=rd.height=512;
 const dc=rd.getContext('2d');dc.fillStyle='#98866a';dc.fillRect(0,0,512,512);
 dc.translate(256,256);dc.fillStyle='#77624b';dc.beginPath();dc.arc(0,0,234,0,Math.PI*2);dc.fill();
 dc.strokeStyle='#d0b994';dc.lineWidth=7;dc.beginPath();dc.arc(0,0,215,0,Math.PI*2);dc.stroke();
 dc.font='bold 39px Georgia';dc.textAlign='center';dc.fillStyle='#dbc6a0';
 dc.fillText('THE FREEDOM TRAIL',0,-83);dc.fillText('BOSTON',0,111);
 dc.fillRect(-166,18,332,14);dc.fillRect(-144,40,288,8);
 for(let j=-2;j<=2;j++)dc.fillRect(j*51-9,-35,18,53);
 const dTex=new T.CanvasTexture(rd);dTex.colorSpace=T.SRGBColorSpace;textures.push(dTex);
 const dMat=sm(0xcbb290,.57,.14);dMat.map=dTex;
 const med=[2.42,-10.38],dg=new T.CircleGeometry(.318,36).rotateX(-Math.PI/2).translate(med[0],floor(...med)+.110,med[1]);fix(dg,dMat);
 // Road markings mark the intersection without inviting the player into traffic.
 function strip(a,b,w,m){ribbon(m,[a,b],w,.043)}
 for(let i=0;i<7;i++){
  const dx=i*.69;
  strip([36+dx,-6.7+dx*.60],[44+dx,-10.2+dx*.6],.39,white);
 }
 for(let i=0;i<8;i++){
  const x=-98+i*.86,z=-115-i*.43;strip([x,z],[x-3,z-9],.31,white);
 }
 for(let j=0;j<16;j++){const x=-181+j*7.5,z=-85-.399*(x+181);strip([x,z],[x+3,z-1.2],.106,yellow)}
 for(let j=0;j<12;j++){const x=30-j*4.7,z=-21-j*5.9;strip([x,z],[x-2.3,z-2.87],.105,yellow)}
 // Continuous Beacon Street repairs and iron service covers, with width
 // changes and broken edges rather than a repeating road decal.
 const roadCovers=[[-100.23,-123.86,.351],[-105.98,-119.56,.283],[-85.7,-127.8,.267],[-115.15,-114.84,.296]];
 for(const [x,z,rad] of roadCovers){
  stain(contactDeep,x,z,rad*1.76,rad*1.66,.043,.02);
  const y=floor(x,z)+.059;cyl(x,y,z,rad,rad+.02,.029,iron,24);
  cyl(x,y+.02,z,rad*.91,rad*.91,.009,soot,24);
  for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
   if(Math.hypot(i,j)>4.22)continue;
   const u=x+i*rad*.162,w=z+j*rad*.16;
   box(u,y+.03,w,rad*.090,.007,rad*.106,(i+j)%3===0?granite:iron,.4);
  }
  for(const p of [-1,1])box(x+rad*.18*p,y+.031,z,rad*.045,.005,rad*.38,soot,.45);
 }
 for(const [x,z,l,a] of [[-97,-121.6,6.27,-.08],[-106,-115.3,8.12,-.46],[-94.9,-124.1,7.2,-.39],[-85.5,-130.0,7.103,-.39],[-115,-116.2,4.33,-.47]]){
  const line=[[x,z]];for(let j=1;j<=22;j++){let u=j*l/22;line.push([x+u*Math.cos(a)+(r()-.5)*.16,z+u*Math.sin(a)+(r()-.5)*.15]);}
  ribbon(seal,line,.026,.047);
  for(let j=3;j<19;j+=5){
   const [x,z]=line[j],m=(r()-.5)*.52;
   ribbon(seal,[[x,z],[x+.19,z+m*.81],[x+.36,z+m*1.42]],.015,.047);
  }
 }
 // Slightly varied paving plates, repair seams and drain grilles at the subway plaza.
 for(let i=0;i<34;i++){
  const x=-7+r()*28,z=-18+r()*32,a=r()*.9+.1;
  strip([x,z],[x+a,z+a*.41],.013,i%2?granite:asphalt);
 }
 for(const [x,z] of [[20,-4],[10,9],[-15,-43],[-48,-105]]){
  const y=floor(x,z)+.08;
  box(x,y,z,.63,.035,.52,granite,-.46);
  for(let i=-4;i<=4;i++)box(x+i*.052,y+.024,z,.018,.009,.44,iron,-.46)
 }
 function fix(o,m){
  let a=parts.get(m);
  if(!a){a=[];parts.set(m,a)}
  a.push(o.index?o.toNonIndexed():o);
  if(o.index)o.dispose();
 }
 function block(m,w,h,d,x,y,z,yaw=0){
  if(m===brick||m===roof||m===granite||m===pave){
   const o=new T.BoxGeometry(w,h,d),u=o.attributes.uv;
   for(let i=0;i<u.count;i++){
    const f=(i/4)|0;u.setXY(i,u.getX(i)*(f<2?d:w),u.getY(i)*(f===2||f===3?d:h))
   }
   o.rotateY(yaw).translate(x,y,z);fix(o,m);
  }else box(x,y,z,w,h,d,m,yaw);
 }
 function form(x,z,y,yaw,fn){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const P=(a,b,d)=>[x+c*a+s*d,y+b,z-s*a+c*d];
  const B=(a,b,d,w,h,l,m,v=0)=>block(m,w,h,l,...P(a,b,d),yaw+v);
  const C=(a,b,d,rt,rb,h,m,ns=16)=>cyl(...P(a,b,d),rt,rb,h,m,ns);
  const R=(a,b,r,m,ns=6)=>rod(P(...a),P(...b),r,m,ns);
  const Q=(m,a,b,c,d,w,h)=>q(m,P(...a),P(...b),P(...c),P(...d),w,h);
  return fn({B,C,R,Q,P});
 }
 function arch(B,Q,face,mid,y,w,h,m=clear,frame=trim){
  B(mid,y+h*.43,face,w,h*.86,.095,m);
  for(let i=0;i<5;i++){
   const a=i*Math.PI/5,b=(i+1)*Math.PI/5,r=w/2;
   Q(m,[mid,y+h*.85,face+.059],[mid+r*Math.cos(a),y+h*.85+r*Math.sin(a),face+.06],[mid+r*Math.cos(b),y+h*.85+r*Math.sin(b),face+.06],[mid,y+h*.85,face+.059]);
   const a0=[mid+(r+.07)*Math.cos(a),y+h*.85+(r+.07)*Math.sin(a),face+.075],a1=[mid+(r+.07)*Math.cos(b),y+h*.85+(r+.07)*Math.sin(b),face+.075];
   const b0=[mid+(r-.05)*Math.cos(a),y+h*.85+(r-.05)*Math.sin(a),face+.075],b1=[mid+(r-.05)*Math.cos(b),y+h*.85+(r-.05)*Math.sin(b),face+.075];
   Q(frame,b0,a0,a1,b1);
  }
  for(const a of [-w/2,w/2])B(mid+a,y+h*.43,face+.061,.092,h*.87,.112,frame);
  B(mid,y-.066,face+.096,w+.31,.127,.2,frame);
  for(const a of [-.31,0,.31])B(mid+a*w,y+h*.42,face+.067,.045,h*.875,.06,frame);
  for(let i=1;i<7;i++)B(mid,y+h*.119*i,face+.067,w,.045,.06,frame);
 }
 function gable(Q,w,h,z,y,m,th=0.4){
  Q(m,[-w/2,y,z],[w/2,y,z],[0,y+h,z],[0,y+h,z]);
  Q(m,[-w/2,y,z],[0,y+h,z],[0,y+h,z-th],[-w/2,y,z-th]);
  Q(m,[0,y+h,z],[w/2,y,z],[w/2,y,z-th],[0,y+h,z-th]);
 }
 // Most of the actual nave is northwest of the tower. Its side and its entrance see different streets.
 const churchBase=floor(48,-29)+.18;
 form(48,-29,churchBase,.665,({B,C,R,Q})=>{
  // The connector stays behind the steeple's masonry plane and the west sash.
  B(0,6,-4,8.36,12.75,8.2,brick);
  B(0,8.3,-21,19.2,16.1,35.4,brick);
  B(0,1.03,-21,19.4,2.06,35.8,granite);
  B(0,16.65,-20.9,19.65,.33,36.3,trim);
  B(0,16.86,-20.9,20.25,.19,36.6,iron);
  B(0,11.18,-20.8,19.35,.135,35.8,granite);
  B(0,10.7,0,8.5,21.4,8.2,brick);
  B(0,21.63,0,9.32,.46,9.03,trim);
  B(0,21.97,0,9.54,.21,9.14,trim);
  B(0,21.39,0,9.12,.17,8.88,granite);
  for(let j=-4;j<=4;j++)for(const side of [-1,1]){
   B(j*.96,21.35,side*4.42,.29,.22,.14,trim);
   B(side*4.44,21.35,j*.96,.14,.22,.29,trim)
  }
  const naveBack=-39.2,naveFront=-3.1;
  Q(roof,[-10.21,16.9,naveFront],[0,20.1,naveFront],[0,20.1,naveBack],[-10.21,16.9,naveBack]);
  Q(roof,[0,20.1,naveFront],[10.21,16.9,naveFront],[10.21,16.9,naveBack],[0,20.1,naveBack]);
  Q(brick,[-9.7,16.88,naveFront],[9.7,16.88,naveFront],[0,20.03,naveFront],[0,20.03,naveFront]);
  for(const side of [-1,1]){
   for(let j=0;j<7;j++){
    const z=-8.1-j*4.47;
    // Rotate the arch furniture into the long side.
    const transform=(a,b,d)=>[side*d,b,z-side*a];
    const ob=(a,b,d,w,h,l,m)=>{const [x,y,z]=transform(a,b,d);B(x,y,z,w,h,l,m,side*Math.PI/2)};
    const oq=(m,a,b,c,d)=>Q(m,...[a,b,c,d].map(v=>transform(...v)));
    arch(ob,oq,9.635,0,6.0,1.95,7.7);
    ob(0,3.3,9.63,1.5,2.26,.065,clear);
    for(const u of [-.73,-.24,.24,.73])ob(u,3.3,9.685,.051,2.26,.069,trim);
    for(let i=-2;i<=2;i++)ob(0,3.3+i*.40,9.685,1.54,.046,.066,trim);
   }
  }
  arch(B,Q,4.15,0,6.1,2.46,9.28);
  B(0,2.38,4.14,2.44,4.66,.235,clear);
  B(0,.77,4.55,3.6,.33,1.57,granite);
  B(0,.42,4.81,3.89,.31,1.66,granite);
  B(0,.12,5.07,4.19,.31,1.79,granite);
  B(0,4.91,4.39,3.0,.17,.57,trim);
  for(const a of [-1.21,1.21])B(a,2.44,4.36,.186,4.87,.426,trim);
  gable(Q,3.22,.59,4.63,5.03,trim);
  const clock=document.createElement('canvas');clock.width=clock.height=512;
  const cx=clock.getContext('2d'),S=256;
  cx.fillStyle='#262722';cx.fillRect(0,0,512,512);
  cx.translate(S,S);cx.font='bold 46px Georgia';cx.textAlign='center';cx.textBaseline='middle';
  for(let i=0;i<60;i++){cx.save();cx.rotate(i*Math.PI/30);
   cx.fillStyle=i%5?'#cec098':'#e1cf9f';cx.fillRect(-2,-218,i%5?4:7,i%5?6:16);cx.restore()}
  for(let i=0;i<12;i++){
   let angle=i*Math.PI/6;cx.fillText(['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'][i],Math.sin(angle)*169,-Math.cos(angle)*169)
  }
  cx.strokeStyle='#e3d4a0';cx.lineCap='round';
  for(const [a,len,w] of [[-1.02,116,13],[1.03,151,8]]){
   cx.lineWidth=w;cx.beginPath();cx.moveTo(-12*Math.sin(a),12*Math.cos(a));cx.lineTo(len*Math.sin(a),-len*Math.cos(a));cx.stroke();
  }
  const tex=new T.CanvasTexture(clock);tex.colorSpace=T.SRGBColorSpace; textures.push(tex);
  const m=sm(0xe8ddc0);m.map=tex;
  for(let j=0;j<4;j++){
   const circ=(rm,depth,ct)=>{const a=j*Math.PI/2;
    const p=[Math.sin(a)*depth,18.84,Math.cos(a)*depth];
    const geo=new T.CircleGeometry(rm,40).rotateY(a).translate(...p);
    const yaw=.665,c=Math.cos(yaw),s=Math.sin(yaw);
    geo.rotateY(yaw).translate(48,churchBase,-29);fix(geo,ct);
   };
   circ(1.49,4.286,trim);circ(1.195,4.312,m);
   for(let n=0;n<4;n++){
    const a=j*Math.PI/2,X=Math.cos(n*Math.PI/2)*1.43,Y=Math.sin(n*Math.PI/2)*1.43;
    B(X*Math.cos(a)+Math.sin(a)*4.29,18.84+Y,-X*Math.sin(a)+Math.cos(a)*4.29,.51,.44,.16,trim,a);
   }
  }
  {
   const transpose=(a,b,d)=>[-d,b,a];
   const oB=(a,b,d,w,h,l,m)=>B(...transpose(a,b,d),w,h,l,m,-Math.PI/2);
   const oQ=(m,a,b,c,d)=>Q(m,...[a,b,c,d].map(v=>transpose(...v)));
   arch(oB,oQ,4.26,0,10.66,1.97,5.26,clear,trim);
   oB(0,3.44,4.29,1.86,3.07,.14,door);
   oB(0,4.93,4.33,2.42,.22,.36,trim);
  }
  const louver=sm(0x5d5547,.92);
  function belfry(w,foot,h,depth,columns){
   B(0,foot+h/2,0,w,h,w,trim);
   B(0,foot+.26,0,w+.39,.43,w+.39,trim);
   B(0,foot+h-.22,0,w+.47,.34,w+.47,trim);
   B(0,foot+h-.02,0,w+.74,.16,w+.74,trim);
   for(let d=0;d<4;d++){
    const a=d*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    const xf=(x,y,z)=>[c*x+s*z,y,-s*x+c*z];
    const col=(x,y,z,A,b,C,m)=>B(...xf(x,y,z),A,b,C,m,a);
    const qp=(m,a,b,c,d)=>Q(m,...[a,b,c,d].map(v=>xf(...v)));
    const w0=w*.46,ay=foot+.83,ht=h-.82;
    arch(col,qp,w/2+.032,0,ay,w0,ht*.79,louver,trim);
    for(let n=0;n<Math.floor(ht*6);n++)col(0,ay+n*.157,w/2+.115,w0-.12,.035,.074,soot);
    for(const side of [-1,1]){
     col(side*w*.37,foot+h*.49,w/2+.103,.325,h*.84,.28,trim);
     if(columns){C(...xf(side*w*.37,foot+h*.49,w/2+.21),.144,.193,h*.74,trim,12);}
     for(const y of [foot+.34,foot+h-.52])col(side*w*.37,y,w/2+.21,.51,.155,.36,trim);
    }
    if(depth)gable(qp,w+.63,depth,w/2+.47,foot+h+.06,trim);
   }
  }
  belfry(7.06,22.13,7.39,1.10,true);
  belfry(5.37,29.86,5.17,0,true);
  belfry(4.0,35.23,4.41,0,false);
  C(0,40.7,0,1.28,1.66,2.46,trim,8);
  C(0,42.32,0,1.12,1.32,.82,trim,8);
  // Tall, two-slope painted spire with visible horizontal weathering bands.
  C(0,46.44,0,.54,1.14,7.62,trim,8);
  C(0,54.28,0,.13,.54,8.17,trim,8);
  C(0,58.3,0,.18,.18,.42,gilt,12);
  C(0,58.8,0,.045,.071,1.2,iron,8);
  R([-1.0,59.22,0],[1.1,59.22,0],.039,gilt);
  B(.68,59.33,0,.58,.24,.064,gilt);
  churchVestibule({B,C,Q},{brick,granite,trim,roof,glass:clear,dark:door});
 });

 // Bulfinch front and the two flanking wings. Individual stone sills and
 // pilasters carry the scale; the barrel, gilded ribs and lantern are meshes.
 const stateY=floor(-94.75,-185.7)-.18;
 const portico=sm(0xeee3ce,.74);portico.emissive.set(0xffb972);portico.emissiveIntensity=0;
 const lantern=sm(0xdbc190,.43);lantern.emissive.set(0xffd391);lantern.emissiveIntensity=0;
 const nightWindow=sm(0x87928b,.34,.12);nightWindow.emissive.set(0xaa8b55);nightWindow.emissiveIntensity=0;
 form(-94.75,-185.7,stateY,.195,({B,C,R,Q,P})=>{
  B(0,7.12,-10,53,14.6,35,brick);
  B(0,1.41,12.0,53.9,2.82,2.45,granite);
  B(0,8.84,11.42,55.0,.39,4.0,granite);
  B(0,14.82,9.8,55,.87,7.65,trim);
  for(const side of [-1,1]){
   B(side*42.0,8.04,-3.55,30.5,16.5,34.4,brick);
   B(side*42.0,1.79,13.95,30.65,3.65,.63,granite);
   B(side*42.0,16.19,13.72,30.73,1.01,.84,trim);
   B(side*42.0,17.06,13.92,31.3,.30,1.16,trim);
   B(side*42.0,17.51,13.9,31.18,.59,.5,granite);
   for(let j=0;j<40;j++)B(side*42.0+(j-19.5)*.77,16.6,14.23,.24,.23,.30,trim);
   for(let i=-3;i<=3;i++){
    const a=side*42.0+i*3.97;
    B(a,4.46,13.74,1.47,2.6,.14,clear);
    B(a,3.16,13.91,1.78,.18,.35,trim);
    arch(B,Q,13.74,a,8.24,1.83,4.42,clear,trim);
    B(a,14.71,13.74,1.64,1.76,.14,clear);
    B(a,13.84,13.87,1.96,.19,.28,trim);
    for(const j of [-.36,0,.36])for(const y of [4.46,14.71])B(a+j,y,13.85,.047,y>10?1.73:2.56,.073,trim);
   }
  }
  // White marble flanking additions are visible behind the original
  // Bulfinch brick. Recessed sash and stairs read through the front garden.
  const marble=textured(194,['#deddd4','#d6d3c6','#c7c3b6','#e2e0d7'],'stone',.267,.017);
  for(const side of [-1,1]){
   const X=side*56.1,Y=14.86;
   B(X,Y*.61,-15.46,17.4,24.3,31.11,marble);
   B(X,24.6,-15.46,18,.65,31.8,trim);
   B(side*56.2,23.93,.279,17.95,.25,.76,granite);
   B(X,17.93,.171,17.42,.16,.444,marble);
   for(let j=-2;j<=2;j++){
    const x=X+j*2.74;
    for(let i=0;i<5;i++){
     const h=3.12+i*4.24,wall=.23+(i%2)*.02;
     B(x,h,wall,1.61,2.73,.18,granite);
     B(x,h+.037,wall+.094,1.46,2.60,.13,i===3&&j%2?nightWindow:clear);
     B(x,h-1.35,wall+.18,1.83,.147,.38,trim);
     B(x,h+1.403,wall+.155,1.95,.151,.28,trim);
     for(const u of [-.53,-.177,.177,.53])B(x+u,h+.037,wall+.175,.045,2.62,.07,windowFrame);
     for(let i2=0;i2<6;i2++)B(x,h-1.06+i2*.445,wall+.172,1.45,.038,.058,windowFrame);
    }
   }
   for(const y of [7.55,12.6,17.64,22.65]){
    B(X,y,.319,17.67,.144,.598,marble);
   }
  }
  // The main brick front projects toward the Common behind the white columns.
  B(0,11.15,12.25,35.59,15.25,4.85,brick);
  B(0,17.88,15.53,36.9,.55,8.47,trim);
  B(0,18.38,15.47,37.8,.45,9.15,trim);
  B(0,18.81,19.92,38.5,.37,.66,trim);
  gable(Q,29.40,5.39,17.75,19.0,brick,.48);
  for(const d of [-1,1]){
   for(const off of [0,.23,.46])R([d*14.88,19.05+off,17.84],[0,24.5+off,17.84],.113,trim,8);
  }
  B(0,19.13,17.82,29.65,.204,.35,trim);
  B(0,19.42,17.82,29.1,.138,.23,trim);
  for(let u=-3;u<=3;u++)if(u){
   B(u*2.20,20.41,17.79,.62,1.23,.063,clear);
   B(u*2.20,19.79,17.94,.79,.110,.29,trim);
  }
  for(let j=-3;j<=3;j++){
   arch(B,Q,14.69,j*4.45,2.46,1.96,5.10,door,granite);
   arch(B,Q,14.69,j*4.45,9.74,1.75,5.81,j%2?nightWindow:clear,portico);
  }
  for(const side of [-1,1])for(const x of [14.4,10.28,6.17,2.06]){
   const a=side*x;
   B(a,8.59,19.14,1.52,.33,1.44,portico);
   C(a,13.03,19.14,.47,.56,8.42,portico,30);
   C(a,8.94,19.14,.71,.72,.37,portico,30);
   C(a,17.18,19.14,.62,.46,.37,portico,30);
   B(a,17.52,19.14,1.14,.21,1.15,portico);
   C(a,17.30,19.14,.50,.44,.25,portico,20);
   for(let n=0;n<12;n++){
    const u=n*Math.PI/6,dx=Math.sin(u),dz=Math.cos(u);
    R([a+dx*.445,17.141,19.14+dz*.445],[a+dx*.542,17.466,19.14+dz*.542],.067,portico,7);
   }
   for(let i=0;i<22;i++){
    const a0=i*Math.PI*2/22,dx=Math.sin(a0),dz=Math.cos(a0);
    R([a+dx*.552,9.16,19.14+dz*.552],[a+dx*.467,17.0,19.14+dz*.467],.014,granite,4);
   }
  }
  for(let j=-4;j<=4;j++){
   const a=j*4.66;
   B(a,4.7,16.62,2.36,1.4,.18,clear);
   B(a,4.00,16.88,2.54,.16,.68,trim);
   B(a-1.29,4.6,16.75,.27,2.0,.45,granite);
   B(a+1.29,4.6,16.75,.27,2.0,.45,granite);
   B(a,6.03,16.65,2.72,.53,.29,granite);
  }
  B(0,6.79,17.31,43.75,.49,1.68,trim); B(0,7.29,17.83,40.68,.60,2.77,granite);
  B(0,7.71,17.65,34.6,.31,4.65,granite);
  B(0,8.25,18.56,31.89,.78,3.91,trim);
  B(0,8.65,18.62,32.22,.14,4.12,trim);
  for(let j=0;j<29;j++){
   const a=(j-14)*1.05;
   B(a,8.75,20.68,.126,.186,.21,trim);
  }
  // Raised terrace with paired flights leaves the rusticated arcade
  // under the porch readable rather than burying it behind a blank ramp.
  for(let j=-3;j<=3;j++){
   const x=j*4.23;
   arch(B,Q,20.71,x,1.71,1.94,3.58,door,granite);
   B(x,1.48,20.831,2.38,.17,.43,granite);
   B(x+.95,3.10,20.784,.116,2.69,.148,trim);
   B(x-.95,3.10,20.784,.116,2.69,.148,trim);
   B(x,5.434,20.818,.287,.261,.109,trim);
   if(j<3)B(x+2.11,3.481,20.795,.697,.121,.193,granite);
  }
  B(0,4.23,18.23,31.13,3.15,4.84,brick);
  for(const side of [-1,1]){
   const x=side*17.49;
   for(let j=0;j<23;j++){
    const near=20.7+j*.39,sy=5.74-j*.22;
    B(x,sy-.94,near,5.06,1.98,.409,granite);
    B(x,sy+.073,near,5.08,.068,.431,granite);
    for(const d of [-1,1])B(x+d*2.68,sy+.44,near,.437,.89,.415,granite);
   }
   for(const d of [-1,1]){
    R([x+d*2.66,6.51,20.72],[x+d*2.66,1.67,29.24],.034,iron,8);
    for(let i=0;i<22;i++)R([x+d*2.66,6.51-i*.22,20.72+i*.39],[x+d*2.66,5.83-i*.22,20.72+i*.39],.020,iron,6);
   }
  }
  B(0,.40,30.38,35.3,.80,2.22,granite);
  B(0,.83,31.36,33.8,.10,.77,trim);
  for(const side of [-1,1]){
   B(side*15.87,1.26,29.24,2.01,2.12,1.97,granite);
   B(side*15.87,2.35,29.24,2.13,.18,2.13,trim);
  }
  // Floor-mounted washes at the foot of the portico leave the roof and
  // dome darker than the lit columns, as the real night frontage does.
  for(const x of [-12.0,0,12.0]){
   const wash=new T.SpotLight(0xffd29b,0,41,.73,.64,2);
   wash.position.set(...P(x,8.81,20.45));
   wash.target.position.set(...P(x*.98,15.6,15.86));
   group.add(wash,wash.target);floods.push(wash);
  }
  // Standing-seam cupola with rather than a perfect hemisphere: skirt,
  // increasingly steep shoulder, narrow neck and painted white lantern.
  const steps=[[0,7.75],[.24,7.96],[.48,8.31],[.72,8.35],[.94,8.30],[1.45,8.18],[2.09,8.02],[2.77,7.80],[3.48,7.48],[4.19,7.07],[4.99,6.62],[5.75,6.00],[6.47,5.33],[7.13,4.56],[7.79,3.67],[8.20,2.91],[8.51,2.18],[8.65,1.58]];
  const crown=1.09;
  const [x,y,z]=P(0,24.64+crown,-.9);
  C(0,21.97,-.9,8.24,8.24,6.58,brick,48);
  C(0,24.26+crown,-.9,8.55,8.55,.28,trim,48);
  C(0,24.57+crown,-.9,8.45,8.63,.31,trim,48);
  const domeMat=sm(0xcf9f35,.33,.39);
  const dome=new T.LatheGeometry(steps.map(([a,b])=>new T.Vector2(b,a)),96).translate(x,y,z);
  fix(dome,domeMat);
  for(let j=0;j<32;j++){
   const a=j*Math.PI/16,s=Math.sin(a),c=Math.cos(a);
   for(let i=2;i<steps.length-1;i++){
    const [h,v]=steps[i], [h2,v2]=steps[i+1];
    R([s*(v+.012),24.64+crown+h,c*(v+.012)-.9],[s*(v2+.010),24.64+crown+h2,c*(v2+.010)-.9],.023,j%4===0?gilt:domeMat,4)
   }
  }
  C(0,33.36+crown,-.9,1.67,1.83,.24,gilt,32);
  C(0,33.62+crown,-.9,1.5,1.67,.26,trim,24);
  C(0,35+crown,-.9,1.32,1.32,2.11,lantern,12);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   C(Math.sin(a)*1.27,35+crown,Math.cos(a)*1.27-.9,.18,.19,2.24,trim,12)
  }
  C(0,36.24+crown,-.9,1.5,1.5,.34,trim,32);
  C(0,36.77+crown,-.9,.72,1.49,.72,gilt,32);
  C(0,37.28+crown,-.9,.36,.66,.4,gilt,24);
  C(0,37.65+crown,-.9,.24,.23,.43,gilt,24);
  C(0,38.01+crown,-.9,.023,.246,.31,gilt,16);
  const flagMaterial=(american)=>{
   const flag=document.createElement('canvas');flag.width=570;flag.height=300;
   const f=flag.getContext('2d');
   function star(x,y,r,color){
    f.fillStyle=color;f.beginPath();
    for(let i=0;i<10;i++){
     const a=i*Math.PI/5-Math.PI/2,rad=(i%2?.386:1)*r;
     i?f.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad):f.moveTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);
    }f.closePath();f.fill();
   }
   if(american){
    for(let j=0;j<13;j++){f.fillStyle=j%2?'#f0e8df':'#a93538';f.fillRect(0,j*300/13,570,Math.ceil(300/13))}
    f.fillStyle='#253656';f.fillRect(0,0,228,300*7/13);
    for(let r=0;r<9;r++)for(let j=0;j<(r%2?5:6);j++)star(19+j*38+(r%2?19:0),10+r*17.6,5.7,'#f6eae1');
   }else{
    f.fillStyle='#efebe2';f.fillRect(0,0,570,300);
    // Small modeled emblem inspired by the Commonwealth's existing flag:
    // blue shield, yellow figure and ribbon, white star, arm and sword above.
    f.translate(285,150); f.fillStyle='#38557b'; f.beginPath();f.moveTo(-43,-30);f.lineTo(43,-30);
    f.lineTo(36,36);f.quadraticCurveTo(5,70,0,68);f.quadraticCurveTo(-22,58,-36,35);f.closePath();f.fill();
    star(-23,-9,8,'#f1eddf');
    f.fillStyle='#c99c45';f.beginPath();f.ellipse(5,-12,8,7,0,0,Math.PI*2);f.fill();
    f.beginPath();f.moveTo(-1,-6);f.lineTo(13,-6);f.lineTo(15,22);f.lineTo(8,31);f.lineTo(3,23);f.lineTo(-4,30);f.lineTo(-6,12);f.closePath();f.fill();
    f.lineWidth=4;f.strokeStyle='#c99c45';f.beginPath();f.moveTo(-3,20);f.lineTo(-10,45);f.moveTo(11,20);f.lineTo(19,45);f.moveTo(13,3);f.lineTo(24,7);f.stroke();
    f.strokeStyle='#315679';f.lineWidth=11;f.beginPath();f.moveTo(-58,42);f.quadraticCurveTo(0,89,58,43);f.stroke();
    f.strokeStyle='#d4a853';f.lineWidth=10;f.beginPath();f.moveTo(-1,-37);f.lineTo(-24,-55);f.lineTo(-4,-72);f.stroke();
    f.strokeStyle='#b0aaa0';f.lineWidth=3.6;f.beginPath();f.moveTo(-4,-72);f.lineTo(34,-91);f.stroke();
   }
   const t=new T.CanvasTexture(flag); t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;textures.push(t);
   const m=sm(0xffffff,.86,0);m.map=t;m.side=T.DoubleSide;
   return m;
  };
  for(const side of [-1,1]){
   const loc=side*13.6;
   R([loc,.2,36.1],[loc,10.4,36.1],.072,trim,10);
   C(loc,10.43,36.1,.083,.083,.175,gilt,12);
   const [x,y,z]=P(loc,9.2,36.11),g=new T.PlaneGeometry(3.25,1.72,24,10);g.translate(1.625,0,0);
   const m=new T.Mesh(g,flagMaterial(side===-1));m.receiveShadow=true;m.position.set(x,y,z);m.rotation.y=.195;group.add(m);
   flags.push({g,seed:side*.97});
  }
  for(let j=0;j<16;j++){
   const a=j*Math.PI/8;
   C(Math.sin(a)*8.23,22.2,Math.cos(a)*8.23-.9,.12,.18,4.0,trim,8);
   if(j%2===1)B(Math.sin(a)*8.15,22.1,Math.cos(a)*8.15-.9,1.21,2.39,.28,clear,a);
  }
 });
 // Paved forecourt, granite retainers and Beacon Street frontage pickets.
 const stateFront=[[-123,-143],[-74,-154]];
 ribbon(pave,dense(stateFront,1.7),9.0,.059);
 ribbon(granite,dense([[-141,-134],[-123,-141],[-110,-145]],1.5),1.13,.105);
 ribbon(granite,dense([[-89,-151],[-70,-158],[-48,-168]],1.5),1.18,.105);
 // Context from the mapped footprint and survey roof heights; no floating
 // image billboards. Frontage material repeats use the true edge length.
 const contextTex=[];
 function windowGrid(c1,c2,historic){
  const c=document.createElement('canvas');c.width=256;c.height=320;
  const g=c.getContext('2d'),random=rng(historic?44:26);
  g.fillStyle=c1;g.fillRect(0,0,256,320);
  for(let i=0;i<7000;i++){g.fillStyle=i%2?'rgba(45,36,29,.068)':'rgba(250,237,206,.068)';g.fillRect(random()*256,random()*320,random()*2+1,random()*3+1)}
  if(historic){
   for(let y=0;y<39;y++){g.fillStyle='#817264';g.fillRect(0,y*8,256,.53);for(let x=-1;x<10;x++)g.fillRect(x*30+(y%2)*15,y*8,.59,7.8);}
   for(const [x,w] of [[38,52],[162,49]]){
    g.fillStyle='#786a58';g.fillRect(x-4,48,w+8,203);g.fillStyle='#242d2b';g.fillRect(x,53,w,192);
    g.fillStyle=c2;g.fillRect(x+4,57,w-8,184);g.fillStyle='#b0a58e';g.fillRect(x+w*.46,54,3,186);
    for(let j=1;j<5;j++)g.fillRect(x+3,55+j*36,w-6,2);
    g.fillStyle='#b9ac96';g.fillRect(x-7,243,w+14,6);g.fillStyle='#4b463d';g.fillRect(x-6,250,w+14,5);
    g.fillStyle='rgba(195,181,151,.21)';g.fillRect(x+5,57,w*.27,84);
   }
  }else{
   for(let i=0;i<4;i++){
    const x=7+i*64;
    for(let j=0;j<2;j++){
     const y=12+j*160;
     g.fillStyle='#253a3f';g.fillRect(x,y,54,132);
     let f=g.createLinearGradient(x,y,x+52,y+130);f.addColorStop(0,c2);f.addColorStop(.86,'#3d474a');f.addColorStop(1,'#5f6a68');
     g.fillStyle=f;g.fillRect(x+3,y+4,48,122);g.fillStyle='rgba(225,218,186,.18)';g.fillRect(x+4,y+8,45,28);
     g.fillStyle='#435457';g.fillRect(x+26,y+3,3,123);
    }
   }
  }
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(.19,.25);t.anisotropy=8;
  textures.push(t);const m=sm(0xffffff);m.map=t;
  return m;
 }
 contextTex.push(
  windowGrid('#a08267','#778384',true),windowGrid('#96735e','#657377',true),windowGrid('#895f4e','#66716e',true),
  windowGrid('#aca18c','#879397',true),windowGrid('#97968e','#7f929a',false),windowGrid('#727d7e','#849fa6',false),
  windowGrid('#806f65','#74878b',false)
 );
 const storefronts=[];

 // One profile per mapped block, not one shop kit repeated up the hill.
 // 32166 is the Amory–Ticknor corner. The other small buildings match
 // the frontage rhythm of the Park Street historic district, not a cadastral
 // survey of every surviving door and sash.
 const parkFront=new Map([
  [32926,'granite'],[32927,'brownstone'],[32928,'brickPier'],[32924,'carriage'],
  [32168,'federal'],[33598,'terrace'],[32166,'ticknor'],[32167,'brownstone']
 ]);
 const clay=brick.clone(),dullBrick=brick.clone(),warmStone=granite.clone();
 clay.color.setHex(0xffb7a1);dullBrick.color.setHex(0xc1aba4);warmStone.color.setHex(0xd0b8a2);
 materials.push(clay,dullBrick,warmStone);
 const darkGlass=sm(0x384852,.28,.12),shadowGlass=sm(0x46514e,.38,.05);
 darkGlass.userData.cityGlazing=true;shadowGlass.userData.cityGlazing=true;
 const blackFrame=sm(0x2a302b,.54,.19),puttyFrame=sm(0x9c9185,.69);
 const beaconClad=sm(0x66564c,.96),beaconReveal=sm(0x574a42,.84),beaconPane=sm(0x333c45,.53,.18);
 const beaconWarm=sm(0x515251,.58,.06);
 const frontage={
  // wall, lintel, frame, floors to roof, bay spacing, sash aspect, opening style
  granite:[granite,ledge,puttyFrame,3,4.05,1.58,'arch'],
  brownstone:[warmStone,warmStone,blackFrame,4,2.94,1.21,'bay'],
  brickPier:[dullBrick,ledge,blackFrame,4,2.90,1.06,'pier'],
  carriage:[brick,granite,blackFrame,2,3.64,1.04,'arch'],
  federal:[clay,granite,puttyFrame,3,2.63,1.15,'sash'],
  terrace:[brick,ledge,blackFrame,4,2.73,1.20,'band'],
  ticknor:[clay,warmStone,blackFrame,3,2.68,1.20,'balcony']
 };
 function skylineRoof(poly,top,rise,m){
  const x=poly.reduce((a,b)=>a+b[0],0)/poly.length,z=poly.reduce((a,b)=>a+b[1],0)/poly.length;
  const ring=poly.map(([u,v])=>[mix(u,x,.29),mix(v,z,.29)]);
  for(let i=0;i<poly.length;i++){
   const j=(i+1)%poly.length,[a,b]=poly[i],[c,d]=poly[j],[e,f]=ring[i],[g,h]=ring[j];
   q(m,[c,top,d],[a,top,b],[e,top+rise,f],[g,top+rise,h]);
  }
  cap(ring,top+rise,m);
 }
 function cap(poly,y,m){
  const p=poly.map(v=>new T.Vector2(...v)),idx=T.ShapeUtils.triangulateShape(p,[]).flat();
  // ShapeUtils produces counterclockwise x,z, which needs up-facing winding.
  for(let j=0;j<idx.length;j+=3)[idx[j+1],idx[j+2]]=[idx[j+2],idx[j+1]];
  geom(m,poly.flatMap(([x,z])=>[x,y,z]),poly.flat(),idx)
 }
 for(const [raw,kind,style,id,rings] of buildings){
  const poly=bw(rings[0]);let x=0,z=0;for(const p of poly){x+=p[0]/poly.length;z+=p[1]/poly.length}
  if(skip.has(id)||Math.hypot(x,z)<18)continue;
  // The area mesh underestimates One Beacon Street by half. Correct the
  // registered parcel's roof to the CVU 154.5 m / 36-story record.
  const oneBeacon=id===4571;
  const h=oneBeacon?154.5:clamp(raw*.10,2.7,160),pf=parkFront.get(id),profile=frontage[pf];
  if(x<15&&z>0&&h<6)continue; // single modeled underground entry; do not duplicate stair structures
  const base=Math.min(...poly.map(([x,z])=>floor(x,z)))-.2,top=base+h;
  for(let i=0;i<poly.length;i++){
   const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length];
   const steel=h>28;
   const m=contextTex[(steel?4:0)+(id%(steel?3:4))];
   const gY=Math.max(base,floor((a+c)/2,(b+d)/2))+.04;
   const p0=(a+c)*.5,p1=(b+d)*.5,dist=Math.hypot(p0-7,p1+36);
   const leng=Math.hypot(c-a,d-b),ux=(c-a)/leng,uz=(d-b)/leng,rot=-Math.atan2(uz,ux);
   const outward=[uz,-ux],facing=(7-p0)*outward[0]+(-26-p1)*outward[1]>.4;
   const mid=(u,offs)=>[p0+ux*u+outward[0]*offs,p1+uz*u+outward[1]*offs];
   const zbox=(u,py,offs,w,height,depth,K)=>{
    const [X,Z]=mid(u,offs);block(K,w,height,depth,X,py,Z,rot);
   };
   const fl=(u,y,off)=>{const [X,Z]=mid(u,off);return [X,y,Z]};
   if(oneBeacon){
    // SOM's deep precast-concrete grid is not an all-glass curtainwall.
    const grid=Math.round(leng/5.1),dx=leng/grid,storey=3.98,start=base+7.0;
    q(beaconReveal,[c,base,d],[a,base,b],[a,top,b],[c,top,d]);
    for(let j=0;j<=grid;j++)zbox((j-grid*.5)*dx,(base+top)*.5,.24,.66,h,.82,beaconClad);
    for(let j=0;j<36;j++){
     const Y=start+j*storey;
     if(Y+2.72>top-1.6)break;
     zbox(0,Y,.214,leng,.66,.82,beaconClad);
     zbox(0,Y+2.77,.15,leng,.36,.65,beaconReveal);
     for(let k=0;k<grid;k++){
      const u=(k+.5-grid*.5)*dx,w=dx-.85,K=(k*13+j*19+i*7)%31<2?beaconWarm:beaconPane;
      q(K,fl(u+w*.5,Y+.43,.068),fl(u-w*.5,Y+.43,.068),fl(u-w*.5,Y+2.44,.068),fl(u+w*.5,Y+2.44,.068));
      zbox(u,Y+1.38,.098,.064,2.11,.044,beaconReveal);
     }
    }
    zbox(0,top-1.03,.24,leng,2.06,.84,beaconClad);
   }else if(profile&&leng>2.1){
    const [wall,cut,frame,stories,spacing,aspect,design]=profile;
    const parkFace=facing||p1<-117&&outward[1]<-.40;
    const foot=gY+(design==='balcony'?2.86:design==='arch'?3.04:2.49);
    q(wall,[c,base,d],[a,base,b],[a,top,b],[c,top,d]);
    if(parkFace){
     const bays=Math.max(1,Math.round(leng/spacing)),step=leng/bays,bayW=Math.min(step*.63,aspect);
     const storyH=(top-foot-.40)/Math.max(1,stories-1);
     const ark=(u,y,w,mat,off)=>{
      for(let j=0;j<10;j++){
       const th=Math.PI*j/10,tn=Math.PI*(j+1)/10,R=w*.5;
       q(darkGlass,fl(u,y,off-.015),fl(u+Math.cos(tn)*R,y+Math.sin(tn)*R,off-.015),
        fl(u+Math.cos(th)*R,y+Math.sin(th)*R,off-.015),fl(u,y,off-.015));
       q(mat,fl(u+Math.cos(th)*R,y+Math.sin(th)*R,off),
        fl(u+Math.cos(tn)*R,y+Math.sin(tn)*R,off),
        fl(u+Math.cos(tn)*(R+.13),y+Math.sin(tn)*(R+.13),off),
        fl(u+Math.cos(th)*(R+.13),y+Math.sin(th)*(R+.13),off));
      }
     };
     const cornice=(height,w,dep)=>{
      zbox(0,height,dep*.28,leng,w,dep,cut);
      zbox(0,height+w*.69,dep*.34,leng,w*.38,dep*.97,cut);
     };
     if(design==='arch'||design==='bay')cornice(foot-.235,.18,.26);
     if(design==='sash')zbox(0,gY+.24,.12,leng,.47,.25,granite);
     if(design==='band')for(let j=0;j<stories;j++)zbox(0,foot-.10+j*storyH,.075,leng,.113,.16,cut);
     if(design==='pier')for(let j=0;j<=bays;j++)zbox((j-bays*.5)*step,(gY+top)*.5,.115,.29,top-gY,.265,wall);
     for(let j=0;j<bays;j++){
      const U=(j+.5-bays*.5)*step;
      for(let k=0;k<stories;k++){
       const lo=k===0?gY:foot+(k-1)*storyH,hi=k===0?foot:lo+storyH;
       const entry=k===0&&(j===Math.floor(bays*.5)||design==='arch'&&bays===1);
       const W=entry?Math.min(1.62,step-.50):bayW*(k===0?1.07:k===stories-1?.92:1);
       const H=Math.min(hi-lo-.26,entry?2.43:k===0?1.49:k===stories-1?1.28:1.81);
       if(H<.64)continue;
       const Y=entry?lo+H*.5+.08:(lo+hi)*.5,oriel=design==='bay'&&k>0&&(j===0||j===bays-1),v=oriel?.29:.025;
       const arched=(design==='arch'||design==='bay'&&k===1)&&(entry||k===1);
       if(oriel){
        zbox(U,Y,.16,W+.24,H+.33,.37,cut);
        for(const side of [-1,1])zbox(U+side*(W/2+.053),Y,.246,.085,H,.25,blackFrame);
       }
       zbox(U,Y,v+.035,W+.16,H+.16,.068,cut);
       zbox(U,Y,v+.075,W+.040,H+.057,.045,windowGasket);
       zbox(U,Y,v+.099,W,H,.023,entry?door:(id+j*23+k*13)%4===0?shadowGlass:darkGlass);
       if(arched)ark(U,Y+H/2-.03,W,cut,v+.094);
       else zbox(U,Y+H*.5+.095,v+.071,W+.235,.132,.148,cut);
       zbox(U,Y-H*.5-.053,v+.144,W+.35,.111,.179,cut);
       if(!entry){
        zbox(U,Y,v+.118,.043,H,.022,frame);
        for(const b of [-.22,.22])zbox(U,Y+H*b,v+.122,W,.040,.021,frame);
       }else{
        for(const side of [-1,1])zbox(U+side*(W/2+.063),Y,v+.139,.14,H+.26,.17,cut);
        zbox(U,Y+.575,v+.13,W-.22,.54,.072,shadowGlass);
        zbox(U+.29,Y-.12,v+.168,.052,.125,.050,brass);
        zbox(U,lo+.086,.26,W+.39,.17,.52,granite);
       }
      }
     }
     if(design==='balcony'){
      for(const h of [foot+.03,foot+storyH-.035]){
       zbox(0,h,.43,leng-.22,.118,.88,blackFrame);
       zbox(0,h+.857,.835,leng-.18,.042,.04,iron);
       const n=Math.ceil(leng/.166);
       for(let j=1;j<n;j++){
        const u=leng*(j/n-.5);
        zbox(u,h+.46,.835,.023,.823,.027,iron);
        if(j%7===0)zbox(u,h-.16,.50,.062,.34,.77,iron);
       }
      }
     }else if(design==='bay'||pf==='granite'){
      cornice(top-.18,.21,.34);
      for(let j=0;j<Math.round(leng/.57);j++)zbox((j+.5)*leng/Math.round(leng/.57)-leng/2,top-.37,.127,.092,.196,.19,cut);
     }else if(design==='sash'||design==='band')cornice(top-.24,.134,.24);
     else if(design==='arch')cornice(top-.34,.24,.28);
     if((design==='balcony'||design==='sash')&&leng>4.0){
      const n=design==='balcony'?Math.min(2,Math.ceil(leng/9)):1;
      for(let j=0;j<n;j++){
       const u=(j-(n-1)/2)*leng/n*.64,W=Math.min(leng/n*.82,design==='balcony'?5.86:2.78),H=design==='balcony'?3.2:1.61,low=top-.006;
       q(wall,fl(u+W/2,low,.022),fl(u-W/2,low,.022),fl(u,low+H,.022),fl(u+W/2,low,.022));
       q(roof,fl(u-W/2,low,-2.25),fl(u,low+H+.10,-2.25),fl(u,low+H+.10,.13),fl(u-W/2,low,.13));
       q(roof,fl(u+W/2,low,.13),fl(u,low+H+.10,.13),fl(u,low+H+.10,-2.25),fl(u+W/2,low,-2.25));
       zbox(u,low+.78,.068,W*.25,.99,.088,blackFrame);
       zbox(u,low+.78,.128,W*.21,.89,.044,darkGlass);
       ark(u,low+1.25,W*.22,cut,.123);
      }
     }
    }
   }else if(h>6&&leng>3&&facing&&dist<128&&!steel){
    const foot=Math.min(gY+3.45,top-.75);
    const variant=id%4,K=[brick,warmStone,clay,granite][variant];
    q(K,[c,gY,d],[a,gY,b],[a,foot,b],[c,foot,d]);
    q(K,[c,foot,d],[a,foot,b],[a,top,b],[c,top,d]);
    const nb=Math.max(1,Math.min(12,Math.round(leng/(2.5+variant*.36))));
    // Mixed older Tremont commercial fronts; uphill Park Street is not a
    // shopping arcade. Leave more wall than glass on side façades.
    const shop=p0>39&&p1>-42||p0<38&&p1>8;
    const panels=Math.max(1,Math.round(leng/(shop?4.55:4.02)));
    if(shop||variant===3)zbox(0,gY+3.40,.077,leng,.22,.19,ledge);
    for(let jj=0;jj<nb;jj++){
     const u=(jj+.5)*leng/nb-leng/2,w=Math.min(variant===3?1.57:1.19,leng/nb*.55);
     for(let H=gY+4.16;H<top-1.33;H+=2.87+variant*.18){
      zbox(u,H,.042,w+.16,1.73,.13,windowGasket);
      zbox(u,H,.102,w,1.59,.049,(id+jj)%3===0?shadowGlass:darkGlass);
      zbox(u,H-.86,.152,w+.31,.101,.25,ledge);
      zbox(u,H+.882,.083,w+.26,.129,.17,variant===0?warmStone:granite);
      zbox(u,H,.138,.048,1.61,.039,windowFrame);
      for(const d of [-.26,.26])zbox(u,H+d,.143,w,.033,.042,windowFrame);
     }
    }
    for(let jj=0;jj<panels;jj++){
     const space=leng/panels,u=(jj+.5)*space-leng/2,w=shop?space-.37:Math.min(1.76,space-.37);
     if(w<.98||!shop&&jj%3===1)continue;
     zbox(u,gY+1.59,.061,w,2.79,.093,granite);
     zbox(u,gY+1.505,.134,w-.22,2.64,.052,shop?darkGlass:door);
     zbox(u,gY+.41,.209,w-.22,.46,.079,shop?windowGasket:granite);
     for(const d of [-.43,-.16,.13,.415])zbox(u+d*w,gY+1.55,.226,.045,2.51,.063,windowGasket);
     zbox(u,gY+2.34,.226,w-.18,.064,.074,windowGasket);
     if(shop&&(jj%3||panels===1)){
      const key=(id+jj)%5;
      storefronts.push({p:mid(u,.23),y:gY+3.019,ux,uz,nx:outward[0],nz:outward[1],w:Math.min(w,3.7),key});
     }
    }
   }else if(h>5&&Math.hypot(x,z)<170){
    const foot=Math.min(gY+2.65,top-.35);
    q(contextTex[(id+3)%4],[c,gY,d],[a,gY,b],[a,foot,b],[c,foot,d]);
    q(m,[c,foot,d],[a,foot,b],[a,top,b],[c,top,d]);
   }else q(m,[c,base,d],[a,base,b],[a,top,b],[c,top,d]);
   if(!profile&&h<24&&Math.hypot(x,z)<185&&id%4!==1){
    const l=Math.hypot(c-a,d-b);
    if(l>1.3)box((a+c)/2,top-.12-id%4*.06,(b+d)/2,l,.23,.24,id%3===0?granite:ledge,Math.atan2(b-d,c-a));
   }
  }
  cap(poly,top,roof);
  if(oneBeacon){
   box(x-6,top+1.39,z+1,10.1,2.77,8.8,beaconClad);
   cyl(x-6,top+8.03,z+1,.13,.58,12.6,granite,8);
   cyl(x-6,top+17.34,z+1,.059,.132,6.02,granite,8);
   for(const j of [4.4,7.6,10.9,13.3,16.7,19.1]){
    rod([x-7.15,top+j,z+1],[x-4.85,top+j,z+1],.063,beaconReveal,6);
   }
  }
  if(pf==='ticknor'||pf==='federal'||pf==='carriage')skylineRoof(poly,top,pf==='ticknor'?2.96:pf==='federal'?1.18:1.61,roof);
  if(profile&&pf!=='granite'&&pf!=='brickPier'){
   const ch=pf==='ticknor'?3.75:pf==='federal'?1.93:1.15;
   box(x,top+ch*.5,z,.86,ch,1.12,brick);
   box(x,top+ch+.071,z,1.04,.142,1.27,ledge);
   if(ch>1.75)for(const b of [-.21,.21])cyl(x+b,top+ch+.21,z,.117,.14,.244,terracotta[1],12);
  }
  if(h>33&&Math.hypot(x,z)<186&&x>35){
   // Low parapet-integrated setbacks on the surveyed east-side massing.
   skylineRoof(poly,top,.76,m);
   if(id%2===0){
    box(x,top+1.21,z,5.2,2.42,4.48,m);
    box(x,top+2.47,z,5.39,.16,4.59,ledge);
   }
  }
 }
 // Granary Burying Ground fence and weathered slate grave markers behind the church.

 function fence(points,seed=2,h=1.12,step=.177){
  for(let j=1;j<points.length;j++){
   const [x,z]=points[j-1],[x2,z2]=points[j],len=Math.hypot(x2-x,z2-z),N=Math.max(1,Math.ceil(len/step)),p=i=>[mix(x,x2,i/N),mix(z,z2,i/N)];
   let last=null;
   for(let i=0;i<=N;i++){
    const [u,v]=p(i),y=floor(u,v),big=i%19===0,s=big?.036:.018;
    box(u,y+h*.50,v,2*s,h,2*s,iron);
    cyl(u,y+h+.06,v,.002,big?.039:.029,big?.15:.10,iron,4);
    if(big&&last!==null){
     for(const H of [.18,h*.78])rod([last[0],last[1]+H,last[2]],[u,y+H,v],.023,iron,6);
    }
    if(big)last=[u,y,v];
    if(i===N&&last&&i%19!==0)for(const H of [.18,h*.78])rod([last[0],last[1]+H,last[2]],[u,y+H,v],.023,iron,6);
   }
  }
 }
 fence([[14,-64],[4,-76],[-9,-86],[-18,-99]],2,1.3,.185);
 fence([[33,-69],[56,-49],[71,-64],[88,-95],[89,-130],[50,-124],[30,-89]],2,1.3,.185);
 for(let i=0;i<48;i++){
  const x=40+r()*37,z=-105+r()*33,y=floor(x,z),h=.45+r()*.58,a=(r()-.5)*.5;
  box(x,y+h*.54,z,.17,h,.53,granite,a);
  box(x+.018,y+h+.06,z,.16,.16,.31,granite,a);
 }
 // Shaw memorial: raised granite frame and an original simplified bronze
 // relief; figure shapes are carved from geometry, not a photographic print.
 ribbon(brick,dense([[-87,-117],[-80,-118.1],[-70.5,-120]],.9),6,.072);
  form(-79.6,-111.8,floor(-79.6,-111.8),Math.PI+.21,({B,C,R,Q})=>{
  B(0,.18,0,8.48,.37,2.8,granite);
  B(0,.41,0,7.28,.33,2.37,granite);
  B(0,.69,-.11,6.78,.23,1.82,granite);
  B(0,2.58,-.52,6.01,3.62,.89,granite);
  shawFigures({R,Q},{dark:reliefBase,bronze:reliefBody,rim:reliefRim},fix,floor(-79.6,-111.8));
  // Elliptical pediment and the dark relieved panel rise together.
  const curve=x=>4.61+.40*Math.sqrt(Math.max(0,1-(x/3.05)**2));
  {
   const g=new T.Shape();
   g.moveTo(-3.04,4.26);g.lineTo(3.04,4.26);
   for(let i=0;i<=32;i++){const x=3.04-6.08*i/32;g.lineTo(x,curve(x)-.015);}
   const geo=new T.ExtrudeGeometry(g,{depth:1.11,bevelEnabled:false,curveSegments:1}).translate(0,0,-1.03).rotateY(Math.PI+.21).translate(-79.6,floor(-79.6,-111.8),-111.8);
   fix(geo,granite);
  }
  for(let i=0;i<23;i++){
   const a=-3.2+i*.278,b=a+.278;
   for(const z of [.09,-.89]){
    for(const [off,rad,m] of [[.055,.085,granite],[.13,.067,trim],[-.04,.041,trim]])R([a,curve(a)+off,z],[b,curve(b)+off,z],rad,m,6);
   }
  }
  for(const side of [-1,1]){
   for(let j=0;j<4;j++){
    const a=side*(3.42+j*.96);
    B(a,.16,-.18,1.00,.32,.62,granite);
    B(a,1.24,-.18,.99,.182,.61,trim);
    B(a,.74,-.18,.15,1.02,.61,granite);
    for(const d of [-1,1])R([a-.405,.36+(d===1?.67:0),-.06],[a+.41,.36+(d===1?0:.67),-.06],.033,granite,6);
    C(a,.74,-.042,.088,.09,.075,trim,8);
   }
   B(side*7.07,.80,-.18,.56,1.46,.72,granite);
   C(side*7.07,1.57,-.18,.28,.20,.26,trim,12);
   C(side*7.07,1.83,-.18,.18,.29,.25,granite,12);
   B(side*3.95,.33,.94,.41,.68,.34,granite);
   B(side*3.95,.68,1.00,.53,.078,.46,trim,.12);
  }
  for(const x of [-2.74,2.74]){
   B(x,2.57,.06,.51,3.46,.39,granite);B(x,1.10,.12,.69,.29,.56,trim);
   B(x,4.14,.12,.68,.23,.55,trim);B(x,4.26,.16,.77,.14,.66,granite);
  }
 });
 // Granite posts and close-set pickets, broken at the walkways.
 fence(bev,1,1.0,.194);
 fence(spurFence,3,.97,.203);
 fence(lateSpurFence,3,.97,.203);
 for(const p of [spurFence,lateSpurFence]){
  ribbon(granite,dense(p,.8),.277,.071);
  let idx=0;for(const [x,z] of dense(p,2.6)){
   if(idx++%2===0)stain(contactSoft,x,z,1.12,.21,.119,-.91);
  }
 }
 fence([[-147,-132],[-119,-142],[-108,-146]],1,1.76,.162);
 fence([[-89,-152],[-68,-160],[-51,-167]],1,1.76,.162);
 for(const [x,z] of [[-109,-145],[-89,-152],[-148,-132],[-50,-168]]){
  const y=floor(x,z);
  for(const a of [[.26,.52,.56],[1.16,1.38,.48],[1.98,.26,.66]]){
   box(x,y+a[0],z,a[2],a[1],a[2],granite);
  }
 }
 const walkways=[route,...district.paths.map(p=>p.points),sidewalk,beacon];
 // Grounded guard-base and irregular planted borders along Beacon Street;
 // leave the street-side sidewalk and the stair-mouth clear.
 const petals=[sm(0xad3838,.74),sm(0xc86155,.82),sm(0xd3a56d,.87),sm(0xd1bdb0,.85)];
 const stems=sm(0x3f532b,.89),bedMat=textured(462,['#67503d'],'plain',.98,.038);
 for(const [lb,ub] of [[[-143,-136],[-111,-148]],[[-88,-154],[-53,-169]]]){
  ribbon(bedMat,dense([lb,ub],.68),1.44,.047);
  const X=ub[0]-lb[0],Z=ub[1]-lb[1],L=Math.hypot(X,Z);
  for(let i=0;i<94;i++){
   const t=(i+r()*.75)/94,u=(r()-.5)*1.16;
   const x=lb[0]+X*t-Z/L*u,z=lb[1]+Z*t+X/L*u,y=floor(x,z)+.06,ht=.26+r()*.28;
   const di=r()*Math.PI*2,x2=x+Math.sin(di)*.084,z2=z+Math.cos(di)*.084;
   rod([x,y,z],[x2,y+ht,z2],.013,stems,4);
   const M=petals[Math.floor(r()*4)];
   for(let j=0;j<5;j++){
    const a=j*6.283/5,px=x2+Math.cos(a)*.041,pz=z2+Math.sin(a)*.041;
    cyl(px,y+ht,pz,.041,.020,.025,M,5);
   }
  }
 }
 // Pedestrian signals on purpose-built corner poles, with cast hoods,
 // hand/button plates and an alternating walk/hold face.
 const pedestrianFaces=[];
 const face=(walk)=>{
  const ca=document.createElement('canvas');ca.width=ca.height=128;
  const c=ca.getContext('2d');c.fillStyle='#141617';c.fillRect(0,0,128,128);
  c.translate(64,64);c.lineWidth=8;c.lineCap='round';c.strokeStyle=walk?'#fff6d0':'#f68b4a';
  if(walk){
   c.beginPath();c.arc(3,-32,4,0,6.283);c.stroke();c.beginPath();
   c.moveTo(2,-19);c.lineTo(-3,5);c.lineTo(-19,33);
   c.moveTo(-3,5);c.lineTo(14,33);c.moveTo(-1,-16);c.lineTo(8,-2);c.lineTo(22,3);
   c.moveTo(0,-17);c.lineTo(-16,-2);c.stroke();
  }else{
   c.beginPath();c.moveTo(-15,21);c.lineTo(-21,-4);c.lineTo(-30,-13);c.lineTo(-24,-21);c.lineTo(-16,-17);c.lineTo(-13,-6);
   for(const X of [-12,-4,5,13]){c.lineTo(X,-31+(Math.abs(X)-2)*.36);c.lineTo(X+3,-31+(Math.abs(X)-2)*.36);c.lineTo(X+3,-6)}
   c.lineTo(18,18);c.lineTo(12,32);c.lineTo(-12,32);
   c.closePath();c.fillStyle='#f68d54';c.fill();
  }
  const t=new T.CanvasTexture(ca);t.colorSpace=T.SRGBColorSpace;textures.push(t);return t
 };
 const hands=[face(true),face(false)],signalMetal=sm(0x66593a,.61,.30);
 for(const [x,z,yaw] of [[28.72,-15.52,-.57],[50.95,-17.32,1.96],[-98.53,-111.8,.19],[-94.18,-135.9,3.32]]){
  if(nearPath(x,z,1.83))continue;
  const y=floor(x,z);
  form(x,z,y,yaw,({B,C,Q})=>{
   C(0,.124,0,.177,.20,.277,granite,10);
   C(0,1.665,0,.077,.101,3.23,signalMetal,12);
   B(0,2.712,.087,.31,.31,.285,soot);
   B(0,2.88,.222,.34,.046,.38,soot);
   B(-.144,2.724,.222,.031,.30,.19,soot);B(.144,2.724,.222,.031,.30,.19,soot);
   B(0,1.12,.095,.163,.111,.043,yellow);
   B(0,1.12,.121,.043,.044,.047,iron);
   const m=sm(0xf2d9b3,.66);m.map=hands[1];m.emissiveMap=hands[1];m.emissive.set(0xffe7bc);m.emissiveIntensity=.61;
   pedestrianFaces.push(m);
   Q(m,[-.124,2.595,.232],[.124,2.595,.232],[.124,2.847,.232],[-.124,2.847,.232],1,1);
  });
 }
 // Smudges at post feet, a few rain darkened repair seams and
 // wheel-scrub from maintenance carts. Never large patterned decals.
 for(const [x,z,rx,rz,o] of [[-3,-3.37,1.7,.23,.69],[1.9,-5.28,2.36,.47,.71],[6.05,-14.6,1.85,.58,.48],[18.48,-5.7,1.56,.34,.99],[-10.33,1.3,1.26,.51,.44],[13.7,.5,.95,.64,.37]]){
  stain(contactSoft,x,z,rx,rz,.137,o);
 }
 const visitorNight=sm(0x776746);
 // Visitor center to the southwest (only the public exterior is reconstructed).
 form(-14,58,floor(-14,58),.69,({B,Q,C})=>{
  B(0,1.93,0,11.7,4.1,7.9,brick);B(0,1.95,-3.99,11.7,4.1,.16,brick);
  B(0,.53,3.95,11.91,1.05,.22,granite);
  Q(roof,[-6.2,4,-4.4],[-6.2,4,4.4],[0,6.0,4.4],[0,6.0,-4.4]);
  Q(roof,[0,6,-4.4],[0,6,4.4],[6.2,4,4.4],[6.2,4,-4.4]);
  B(0,2.17,4.02,3.25,3.45,.145,clear);
  for(const x of [-4.13,4.13])arch(B,Q,4.015,x,1.07,1.80,2.5);
  for(const x of [-6.04,0,6.04])B(x,4.15,0,.27,.27,8.9,trim);
  B(0,3.57,4.03,2.73,.36,.13,visitorNight);
 });
 const litterMap=forestLayer('floor_litter',{repeat:.65});
 const fernMaterial=sm(0x47603a,.93),mulch=litterMap?sm(0xc1aa86,.92):textured(467,['#625346'],'plain',1.6,.017);
 if(litterMap){textures.push(litterMap);mulch.map=litterMap;}
 const fallen=[sm(0x885947,.93),sm(0x6c5633,.94),sm(0xba995f,.90),sm(0x8a8260,.94)];
 // Terrain-conforming irregular soil and leaf beds give the mature trees weight.
 const spots=[
  [-14,13,11],[-18,-12,16],[-32,-12,12],[-26,9,13],[-49,-8,16],[-72,-4,14],[-104,-2,15],
  [-28,-30,17],[-48,-29,11],[-65,-25,14],[-83,-25,16],[-119,-20,14],[-146,-19,15],[-156,-32,19],
  [-40,-48,16],[-56,-50,13],[-70,-49,14],[-82,-46,15],[-99,-51,17],[-137,-46,14],[-176,-49,16],
  [-61,-81,12],[-91,-78,15],[-105,-77,13],[-125,-80,13],[-136,-67,17],[-144,-85,14],[-158,-76,16],
  [-71,-112,11],[-86,-114,13],[-73.85,-110.0,12],[-118,-103,14],[-122,-130,17],[-156,-99,13],[-178,-79,15],[-188,-64,13],[-182,-94,16],[-198,-85,15],
  [-4,35,13],[-28,43,15],[-47,55,16],[-64,58,18],[-73,44,14],[-103,48,14],
  [-21,72,14],[-35,76,16],[-56,86,15],[-74,79,13],[-96,86,15],[-138,54,14],[-208,15,17],[-224,18,13],[-238,6,17],[-253,-29,14],[-220,-45,17],[-213,-70,12],[-246,-78,12],[-223,-109,17],[-211,-126,16],[-198,-118,16],[-234,37,16],[-221,63,13],[-199,74,12],
  [69,-69,14],[73,-84,17],[84,-102,16],[78,-115,13],[47,-99,13],[47,-84,11],[-4,-139,15],
  [-49,-156,16],[-62,-166,15],[-150,-158,17],[-171,-153,13],[-176,-128,15],[-151,-109,14]
 ];
 function nearPath(x,z,distance){
  return walkways.some(pts=>pts.some((a,i)=>{
   if(!i)return false;
   const b=pts[i-1],dx=a[0]-b[0],dz=a[1]-b[1],t=clamp(((x-b[0])*dx+(z-b[1])*dz)/(dx*dx+dz*dz),0,1);
   return Math.hypot(x-b[0]-t*dx,z-b[1]-t*dz)<distance;
  }));
 }
 for(const [i,[x,z,h]] of spots.entries())if(!nearPath(x,z,2.9)){
  tree(x,floor(x,z)-.06,z,h,147+i*75);
  if(i%2===0&&z<0){
   const ring=Array.from({length:12},(_,j)=>{
    const a=j*Math.PI/6,r0=1.17+r()*.92;
    return [x+Math.sin(a)*r0,z+Math.cos(a)*r0];
   });
   for(let j=0;j<ring.length;j++)groundQuad(mulch,[x,z],ring[j],ring[(j+1)%ring.length],[x,z],-.063);
   const leafR=rng(713951+i*127);
   for(let j=0;j<46;j++){
    const a=leafR()*Math.PI*2,l=.42+leafR()*2.12,px=x+Math.sin(a)*l,pz=z+Math.cos(a)*l*.765;
    if(nearPath(px,pz,2.84))continue;
    const a1=leafR()*Math.PI*2,w=.022+leafR()*.044,h=.029+leafR()*.049;
    const dx=w*Math.cos(a1),dz=w*Math.sin(a1),X=h*Math.sin(a1),Z=-h*Math.cos(a1);
    const yy=floor(px,pz)-.059;
    const m=fallen[(i+j)%4];
    const pts=[px-X,yy,pz-Z,px+dx,yy+.003,pz+dz,px+X,yy+.004,pz+Z,px-dx,yy+.002,pz-dz,px,yy+.011,pz];
    geom(m,pts,[0,0,0,1,1,1,1,0,.5,.5],[0,1,4,1,2,4,2,3,4,3,0,4]);
   }
   for(let j=0;j<32;j++){
    const a=r()*Math.PI*2,d=.53+r()*1.15,t0=x+Math.cos(a)*d,t1=z+Math.sin(a)*d,Y=floor(t0,t1)-.04;
    const dy=.024+r()*.101;
    geom(fernMaterial,[t0-.028,Y,t1-.011,t0+.021,Y+.033,t1+.017,t0+.032,Y+dy,t1+.094],[0,0,1,0,.5,1],[0,1,2,2,1,0])
   }
  }
 }
 for(const [x,z] of [[-112,-108],[-149,-101],[-170,-94],[-180,-91],[-39,-150]]){
  if(!nearPath(x,z,2.3))for(let i=0;i<8;i++){
   const U=x+(r()-.5)*3,V=z+(r()-.5)*1.0;
   tree(U,floor(U,V)-.14,V,1.05+r()*.48,207+i*257);
  }
 }
 const tufts=[sm(0x607940),sm(0x6d814f),sm(0x73834d),sm(0x5a703b),sm(0x7d8750)];tufts.forEach(m=>m.side=T.DoubleSide);
 // Low multi-blade fringes where the front of the lawn meets the plazas.
 // No isolated upright flecks: dense fine shapes are anchored below the
 // sampled terrain skin and thin out naturally towards the far ellipses.
 const srandom=rng(747581),blades=tufts.map(()=>({p:[],uv:[]}));
 const lawnSites=[[-5,8,16,13,2860],[-6,-7,16,14,2710],[-27,-12,15,17,1600],[-84,-111.6,17,5.0,2740],[-92,-101,18,15,1400],[-56,-84,10,15,685],[-31,21,16,13,760],[-110,-86,12,12,505]];
 function inPlaza(x,z){
  let hit=false;
  for(let i=0,j=plaza.length-1;i<plaza.length;j=i++){
   const a=plaza[i],b=plaza[j];
   if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
 }
 function edgeDistance(x,z,points,closed=false){
  let best=Infinity;
  for(let i=closed?0:1;i<points.length;i++){
   const a=points[(i+points.length-1)%points.length],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1];
   const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
   best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));
  }
  return best;
 }
 for(const [cx,cz,rx,rz,N]of lawnSites)for(let i=0;i<N;i++){
  const a=srandom()*Math.PI*2,d=Math.sqrt(srandom()),x=cx+Math.cos(a)*rx*d,z=cz+Math.sin(a)*rz*d;
  const kx=(x+80)*.112,kz=(z+116.9)*.36;
  const beforeMemorial=Math.abs(kx)<1.05&&Math.abs(kz+.21*kx)<1.10;
  if(Math.hypot(x,z)<1.31||inPlaza(x,z)||Math.abs(x+80)<8.2&&Math.abs(z+111.56)<2.37)continue;
  const shoulder=Math.min(edgeDistance(x,z,plaza,true),edgeDistance(x,z,walk)-2.93,
   ...gardenPaths.map((line,k)=>edgeDistance(x,z,line)-district.paths[k].width-.36),
   beforeMemorial?99:edgeDistance(x,z,route.slice(5))-2.34);
  const taper=smooth(.04,.66,shoulder+.065*Math.sin(x*14.2-z*7.1));
  if(taper<srandom())continue;
  // The memorial's brick extension north of the apron and all street
  // surfaces still reject grass blades.
  if(z<-115.4&&x<-70 || x>30&&z<2 || x>20&&z>-2)continue;
  const y=floor(x,z)-.085,h=(.027+srandom()*.073)*(.84+.16*taper);
  for(let j=0;j<3;j++){
   const angle=srandom()*Math.PI*2+wangle(x,z),qx=Math.cos(angle),qz=Math.sin(angle),w=.003+srandom()*.012;
   const le=(srandom()-.09)*.040;
   const px=x+qx*j*.022,pz=z+qz*j*.022;
   const pts=[px-w*qz,y,pz+w*qx,px+w*qz,y,pz-w*qx,px+le*qx,y+h*(.75+srandom()*.432),pz+le*qz];
   const b=blades[Math.floor(srandom()*tufts.length)];b.p.push(...pts);b.uv.push(0,0,1,0,.5,1);
  }
 }
 blades.forEach((b,i)=>{if(b.p.length)geom(tufts[i],b.p,b.uv,null)});
 function wangle(x,z){return Math.sin(x*.21+z*.15)*.36}
 for(const [x,z,rx,rz,y,a] of [[-79.8,-113.22,5.6,1.15,-.057,-.28],[-79.6,-112.74,4.4,1.95,-.058,-.19],[-7,-12,4.1,2.8,.074,0],[-98,-142.2,6.91,1.62,.069,.4],[-94,-160,14.1,1.45,.074,.195],[-131,-149,5.7,1.13,.077,.41],[-11,-28,3.2,1.16,.051,.35]]){
  stain(contactDeep,x,z,rx,rz,y,a);
 }
 for(const [x,z,a] of [[-8,-13,2.61],[-19,-38,.48],[-38,-66,.41],[-56,-100,.54],[-101,-105,.39],[-25,34,-.66],[-6,38,-.71],[-92,-87,1.2],[-110,-37,1.42]]){
  if(!nearPath(x,z,1.8))bench(x,floor(x,z)+.075,z,a)
 }
 for(const [x,z] of [[-5,-15],[14,-20],[28,-10],[-5,-49],[-23,-70],[-45,-94],[-60,-117],[-105,-114],[-125,-102],[-155,-91],[11,15],[-4,41],[-22,67],[-47,-33],[-94,-49]])lamp(x,floor(x,z)+.07,z,3.90);
 for(const [x,z] of [[9,-8],[-21,-57],[-67,-114],[-132,-104],[-10,34]]){
  const y=floor(x,z);cyl(x,y+.43,z,.25,.31,.80,tank);cyl(x,y+.841,z,.30,.28,.08,iron);
  for(let j=0;j<16;j++){const a=j*Math.PI/8,dx=Math.cos(a)*.26,dz=Math.sin(a)*.26;rod([x+dx,y+.18,z+dz],[x+dx*.95,y+.79,z+dz*.95],.012,iron,4)}
 }
 // Nearby interpretive markers and street blades use original lettering.
 function lettering(lines,bg,fg,seed,size=68){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,256);g.fillStyle=fg;
  g.textAlign='center';g.textBaseline='middle';
  g.font='bold '+size+'px Georgia';g.fillText(lines[0],256,94,483);
  g.font='bold '+Math.round(size*.59)+'px sans-serif';g.fillText(lines[1]||'',256,168,477);
  g.strokeStyle=fg;g.lineWidth=2.4;g.strokeRect(13,13,486,230);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.push(t);let m=sm(0xffffff,.66);m.map=t;return m;
 }
 const fascia=[['COFFEE','ESPRESSO · PASTRY','#473324'],['BOOKS','BOSTON','#323d40'],['BAKERY','BREAD & PASTRIES','#5c3834'],['MARKET','FOOD & DRINK','#455040'],['FLOWERS','FRESH CUT','#3d3835']].map((a,i)=>lettering(a,a[2],'#e8d2a9',100+i,77));
 for(const {p:[x,z],y,ux,uz,nx,nz,w,key} of storefronts){
  const mp=(u,h,t)=>[x+ux*u+nx*t,y+h,z+uz*u+nz*t];
  q(fascia[key],mp(w/2,-.20,0),mp(-w/2,-.20,0),mp(-w/2,.20,0),mp(w/2,.20,0),1,1);
  if(key===0||key===2){
   const mc=key===0?door:terracotta[0];
   q(mc,mp(w/2,-.24,.017),mp(-w/2,-.24,.017),mp(-w/2,-.61,.97),mp(w/2,-.61,.97));
   q(mc,mp(w/2,-.63,.97),mp(-w/2,-.63,.97),mp(-w/2,-.81,.97),mp(w/2,-.81,.97));
  }
 }
 const nameplate=lettering(['Boston Common','FREEDOM TRAIL'], '#354b3a','#e5d9b4',1,56);
 const street1=lettering(['Park St','CITY OF BOSTON'],'#355a42','#faf2d5',2,84);
 const street2=lettering(['Beacon St','CITY OF BOSTON'],'#355a42','#faf2d5',3,84);
 const stateSign=lettering(['Massachusetts State House','BULFINCH ENTRANCE'],'#28312a','#c1a466',5,54);
 // Engraving is an authored grayscale texture with an inset bright lip;
 // this follows the historic front inscription rather than duplicating a photo.
 const ins=document.createElement('canvas');ins.width=1024;ins.height=224;
 const ig=ins.getContext('2d'),ir=rng(57);ig.fillStyle='#898576';ig.fillRect(0,0,1024,224);
 for(let j=0;j<9000;j++){
  ig.fillStyle=j%2?'rgba(50,45,35,.16)':'rgba(226,220,190,.13)';
  ig.fillRect(ir()*1024,ir()*224,ir()*5+.3,ir()*3+.5);
 }
 ig.textAlign='center';
 const lines=['ROBERT GOULD SHAW','COLONEL OF THE FIFTY FOURTH REGIMENT OF MASSACHUSETTS','INFANTRY · BORN IN BOSTON OCTOBER X MDCCCXXXVII','KILLED WHILE LEADING THE ASSAULT ON FORT WAGNER','SOUTH CAROLINA JULY XVIII MDCCCLXIII'];
 for(let j=0;j<lines.length;j++){
  ig.font=(j===0?'bold 44':'bold 29')+'px Georgia';
  ig.fillStyle='#b8ae97';ig.fillText(lines[j],513,54+j*34,978);
  ig.fillStyle='#514d41';ig.fillText(lines[j],512,52+j*34,978);
 }
 const it=new T.CanvasTexture(ins);it.colorSpace=T.SRGBColorSpace;it.anisotropy=8;textures.push(it);
 const im=sm(0xffffff,.87);im.map=it;
 form(-79.6,-111.8,floor(-79.6,-111.8),Math.PI+.21,({Q,B})=>{
  B(0,1.239,.068,4.47,.492,.123,granite);
  Q(im,[-2.17,.994,.138],[2.17,.994,.138],[2.17,1.484,.138],[-2.17,1.484,.138],1,1);
 });
 const houseGateX=-99.45,houseGateZ=-142.05,houseGateY=floor(houseGateX,houseGateZ)-.07;
 form(houseGateX,houseGateZ,houseGateY,.40,({B,C,R,Q})=>{
  for(let j=0;j<5;j++)B(0,j*.172-.048,1.48-j*.35,11.76-j*.27,.188,1.89,granite);
  for(const x of [-5.42,-2.78,2.78,5.42]){
   const tall=Math.abs(x)>4, h=tall?2.62:1.89;
   B(x,.52,0,.91,.46,.87,granite);
   B(x,h*.52+.38,0,tall?.83:.68,h*.89,.78,granite);
   B(x,h+.38,0,tall?1.10:.87,.13,.96,trim);
   B(x,h+.55,0,tall?.89:.71,.19,.82,granite);
   B(x,h+.66,0,tall?.75:.56,.11,.67,trim);
  }
  for(let j=-27;j<=27;j++){
   const x=j*.19;
   if(Math.abs(Math.abs(x)-2.78)<.33)continue;
   B(x,1.29,.039,.034,1.66,.054,iron);
   C(x,2.15,.039,.002,.036,.107,iron,4);
   if(j%4===0){
    for(const d of [-1,1]){
     R([x-.32,.70+(d===1?.26:0),.053],[x+.32,.70+(d===1?0:.26),.053],.013,iron,4);
     R([x-.32,.82,.059],[x+.32,.82,.059],.015,brass,4);
    }
   }
  }
  for(const y of [.62,1.05,1.93])B(0,y,.038,10.82,.054,.083,iron);
  const arc=x=>2.62+1.68*Math.sqrt(Math.max(0,1-(x/2.82)**2));
  for(let j=0;j<18;j++){
   const x=-2.8+5.6*j/18,a=x+5.6/18;
   for(let v=0;v<=1;v++)R([x,arc(x)-v*.174,0],[a,arc(a)-v*.174,0],.033,iron,6);
   R([x,arc(x),.012],[a,arc(a)-.174,.012],.013,iron,6);
  }
  Q(stateSign,[-2.34,2.93,.052],[2.34,2.93,.052],[2.34,3.36,.052],[-2.34,3.36,.052],1,1);
  C(0,4.26,0,.045,.13,.43,iron,8);
  C(0,3.91,0,.147,.145,.39,trim,6);
  C(0,3.674,0,.158,.035,.118,iron,8);
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,x=Math.sin(a)*.147,z=Math.cos(a)*.147;
   R([x,3.737,z],[x,4.11,z],.014,iron,6);
  }
 });
  for(const [x,z,yaw,W,H,m] of [[9,-17,.42,1.55,.76,nameplate],[34,-13,.72,1.07,.49,street1],[-68,-122,-.43,1.11,.45,street2]]){
  const y=floor(x,z),eye=m===nameplate?1.64:2.62;
  form(x,z,y,yaw,({B,Q})=>{
   B(0,(eye+.12)/2,0,.076,eye+.11,.076,iron);
   B(0,eye,0,W+.046,H+.042,.065,iron);
   Q(m,[-W/2,eye-H/2,.043],[W/2,eye-H/2,.043],[W/2,eye+H/2,.043],[-W/2,eye+H/2,.043],1,1);
  });
 }
 for(const [m,gs] of parts){
  if(!gs.length)continue;
  const g=mergeGeometries(gs);
  gs.forEach(o=>o.dispose());
  if(!g)throw Error('Park Street geometry attributes did not match');
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.castShadow=m!==grass&&m!==asphalt&&m!==pave&&m!==drySand&&!terracotta.includes(m)&&!tufts.includes(m)&&m!==contactSoft&&m!==contactDeep&&!fallen.includes(m)&&m!==mulch&&m!==roadPatch&&m!==fernMaterial;
  group.add(mesh)
 }
 function update({time=0,night=0,rain=0}){
  const lit=smooth(.12,.72,night);
  for(const [i,m]of pedestrianFaces.entries()){
   const active=hands[((Math.floor(time+i*6)%32+32)%32>11)?1:0];
   m.map=active;m.emissiveMap=active;m.emissiveIntensity=.44+lit*.78;
  }
  portico.emissiveIntensity=.26*lit;lantern.emissiveIntensity=1.16*lit;nightWindow.emissiveIntensity=.18*lit;
  for(const wash of floods){wash.visible=lit>.002;wash.intensity=441*lit;}
  asphalt.roughness=.88-.35*rain;pave.roughness=.88-.24*rain;
  for(const {g,seed} of flags){
  const p=g.getAttribute('position'),uv=g.getAttribute('uv');
  for(let i=0;i<p.count;i++){
   const x=uv.getX(i),y=uv.getY(i),w=Math.sin(x*12.4-time*3.97+y*1.4+seed),q=Math.sin(x*22.1-time*6.16+seed*.6);
   p.setXYZ(i,x*3.25+(x*.032)*(q+w),(y-.5)*1.72-.15*x*x+.067*x*w,x*(.178*w+.051*q));
  }
  p.needsUpdate=true;g.computeVertexNormals();
 }}
 return {update,dispose(){textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());flags.forEach(f=>f.g.dispose())}};
}
