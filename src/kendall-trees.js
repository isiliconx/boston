// Tree morphology is reconstructed from the municipal inventory, not a survey
// of individual limbs. Never substitute background forest LOD for a street tree.
import * as T from 'three';
import {forestLayer} from './forest-appearance.js';
import {rng} from './city-materials.js';
const V=(x,y,z)=>new T.Vector3(x,y,z), UP=V(0,1,0), E=V(1,0,0);
const GOLD=2.399963229728653;
const canopy={
 honeylocust:{limbs:7,spread:1.06,arch:.09,clear:.34,fork:.35,mug:0x8b8276,leaf:0},
 elm:{limbs:6,spread:.95,arch:.17,clear:.36,fork:.47,mug:0x827c74,leaf:1},
 pear:{limbs:7,spread:.81,arch:.05,clear:.30,fork:.40,mug:0x7b7569,leaf:2},
 linden:{limbs:7,spread:.86,arch:.08,clear:.29,fork:.43,mug:0x817a6e,leaf:2}
};
const woodColor=new T.Color(),leafColor=new T.Color();
const summer=[0x5c7138,0x667938,0x536b3f,0x627443,0x728145,0x495d37];
const autumn=[0xb48e38,0x9c702a,0xc2a94c,0xa08344,0xcba050,0x876b34];
const bank=()=>({xyz:[],uv:[],rgb:[],idx:[]});
function limb(mesh,points,start,end,sides,color,phase){
 const first=mesh.xyz.length/3;let distance=0;
 for(let i=0;i<points.length;i++){
  const point=points[i],t=i/(points.length-1),r=T.MathUtils.lerp(start,end,t);
  if(i)distance+=point.distanceTo(points[i-1]);
  const axis=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
  const ref=Math.abs(axis.x)<.83?E:UP;
  const u=axis.clone().cross(ref).normalize(),v=axis.clone().cross(u);
  for(let j=0;j<=sides;j++){
   const a=(j%sides)*Math.PI*2/sides;
   const p=point.clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a));
   mesh.xyz.push(p.x,p.y,p.z);mesh.uv.push(j/sides+phase,distance*.79+phase);
   const q=.87+.10*Math.cos(a+phase)+.05*t;
   mesh.rgb.push(color.r*q,color.g*q,color.b*q);
  }
  if(i)for(let j=0;j<sides;j++){
   const n=first+(i-1)*(sides+1)+j,m=n+sides+1;
   mesh.idx.push(n,n+1,m,m,n+1,m+1);
  }
 }
}
const pathPoint=(list,t)=>{const p=t*(list.length-1),i=Math.min(list.length-2,Math.floor(p));return list[i].clone().lerp(list[i+1],p-i);};
const polar=(at,a,d,h)=>V(at.x+d*Math.cos(a),at.y+h,at.z+d*Math.sin(a));
function plant(tree,mesh,leaves,quality){
 const {id,x,y,z,height:h,radius,genus,dbh}=tree,kind=canopy[genus];
 const outer=radius*kind.spread,base=(dbh??(genus==='pear'?.13:.16))*.5;
 const r=rng(Number(id)+84559),value=()=>r()-.5;
 const shade=(new T.Color(kind.mug)).multiplyScalar(.86+r()*.19);
 const phase=r(),a0=r()*Math.PI*2,detail=quality!=='low'&&Math.abs(z)<30&&x<71;
 const taper=[base*1.18,base*1.14,base,base*.58,.0043];
 const first=V(x,y-.02,z), leanX=value()*.36,leanZ=value()*.31;
 const center=(t)=>V(x+leanX*t*t,y+h*t,z+leanZ*t*t);
 const spine=[first,V(x,y+.10,z),V(x,y+1.372,z),center(.58),center(1)];
 // Separate spans preserve a measured diameter at the inventory's 4.5 ft.
 for(let i=1;i<spine.length;i++)limb(mesh,[spine[i-1],spine[i]],taper[i-1],taper[i],detail?8:6,shade,phase);
 const shoot=(at,a,tipLen,tilt,serial)=>{
  const tip=polar(at,a,tipLen,tilt),middle=polar(at,a+value()*.23,tipLen*.53,tilt*.41+.015);
  limb(mesh,[at,middle,tip],.0035+r()*.0012,.0009,3,shade,phase+.17);
  // Pairwise pinnae on honeylocust; alternate single blades on the others.
  // These are curved leaf meshes with their own orientation, not crown cards.
  const clusters=genus==='honeylocust'?(detail?4:3):(detail?7:4);
  for(let k=0;k<clusters;k++){
   const root=pathPoint([at,middle,tip],.22+k*(.75/clusters)),turn=a+(k%2?1:-1)*(.61+r()*.54);
   if(genus==='honeylocust'){
    const stem=.15+r()*.12,rise=value()*.19;
    const axis=polar(root,turn,stem,rise);
    // Rachis measures below a pixel for this pedestrian view; leaflet attachment still follows it.
    const pairs=detail?4:3;
    for(let j=0;j<pairs;j++){
     const p=root.clone().lerp(axis,.21+.77*j/pairs);
     for(const side of [-1,1])leaves.push([p.toArray(),turn+side*(1.00+value()*.3),.031+r()*.030,(j+serial+k)%6,r(),value()*.9]);
    }
   }else leaves.push([root.toArray(),turn,.071+r()*.056,(k+serial)%6,r(),value()*.92]);
  }
 };
 for(let i=0;i<kind.limbs;i++){
  const a=a0+i*GOLD+value()*.51,s=i/(kind.limbs-1);
  const from=kind.clear+s*.51+value()*.048, start=center(from);
  const nearTop=i>=kind.limbs-2;
  const outward=outer*(.62+r()*.24)*(nearTop?.51+s*.06:1);
  const up=h*(.16+kind.fork*.32+value()*.088)*(nearTop?.54:1);
  const main=[
   start,
   polar(start,a+value()*.16,outward*.22,up*kind.fork),
   polar(start,a+value()*.26,outward*.66,up*(.77+kind.arch)),
   polar(start,a+value()*.24,outward,up*(1.00+value()*.10))
  ];
  if(genus==='elm')main[3].y-=h*.027;
  limb(mesh,main,base*(.49-s*.28),.0042,detail?6:5,shade,phase+i*.11);
  for(let j=0;j<(detail?5:4);j++){
   const t=.30+j*(detail?.144:.17)+value()*.049;
   const knot=pathPoint(main,t),turn=a+(j%2?1:-1)*(.68+r()*.63);
   const reach=outer*(.22+r()*.18)*(1-t*.42),rise=h*(.05+r()*.063)*(nearTop?.71:1);
   const end=polar(knot,turn+value()*.32,reach,rise);
   const sec=[knot,polar(knot,turn,reach*.44,rise*.39),end];
   limb(mesh,sec,.006+(1-t)*base*.17,.00165,4,shade,phase+j*.13);
   for(let k=0;k<(detail?5:4);k++){
    const pct=.25+k*(detail?.172:.22)+value()*.083, pos=pathPoint(sec,pct);
    const az=turn+(k%2?1:-1)*(.50+r()*1.40);
    const length=outer*(.095+r()*.11)*(1-pct*.45);
    shoot(pos,az,length,.055+r()*.23,k+i);
   }
  }
 }
}
function woodGeometry(b){
 const g=new T.BufferGeometry();
 for(const [name,array,s] of [['position',b.xyz,3],['uv',b.uv,2],['color',b.rgb,3]])g.setAttribute(name,new T.Float32BufferAttribute(array,s));
 g.setIndex(b.idx);g.computeVertexNormals();return g;
}
function bladeGeometry(style){
 // UVs sample *inside* a scan, never carry a scanned cluster silhouette.
 // Narrow honeylocust leaflets, asymmetric pointed elm, broader pear/linden.
 const g=new T.BufferGeometry(),a=style===0?.23:style===1?.30:.36;
 const right=style===1?.88:1;
 g.setAttribute('position',new T.Float32BufferAttribute([
 0,0,0, -a,.35,.013, a*right,.43,-.025, -a*.65,.72,.037, a*.59,.75,.018, 0,1,.114,0,.47,.096
 ],3));
 g.setAttribute('uv',new T.Float32BufferAttribute([
 .188,.797, .181,.791, .193,.790, .184,.789, .192,.787,.188,.786, .187,.791
 ],2));
 g.setIndex(style===0?[0,2,6,0,6,1,1,6,5,6,2,5]:[0,2,6,0,6,1,1,6,3,6,2,4,3,6,5,6,4,5]);g.computeVertexNormals();
 return g;
}
export function municipalSeason(ordinal){
 const day=Number.isFinite(ordinal)?ordinal:181,s=T.MathUtils.smoothstep;
 return {coverage:s(day,108,141)*(1-s(day,277,316)),autumn:s(day,246,286)};
}
export function createKendallTrees(group,slots,quality){
 const wood=forestLayer('bark'),norm=forestLayer('bark_normal',{color:false}),foliage=forestLayer('broadleaf');
 const materials=[
 new T.MeshStandardMaterial({map:wood,normalMap:norm,normalScale:new T.Vector2(.36,.36),color:wood?0xdbd6ce:0xffffff,vertexColors:true,roughness:.94}),
 new T.MeshStandardMaterial({map:foliage,color:foliage?0xe7f0d9:0xffffff,side:T.DoubleSide,roughness:.77,emissive:0x22300f,emissiveIntensity:.14})
 ];
 // Treat the leaf texture as reflectance detail, not the leaf's color. The
 // species palette sets albedo; a narrow inside-leaf UV maps the scan's veins.
 if(foliage)materials[1].onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
   `#ifdef USE_MAP
   vec3 leafScan=texture2D(map,vMapUv).rgb;
   diffuseColor.rgb*=mix(vec3(.68),vec3(1.22),clamp(2.9*dot(leafScan,vec3(.30,.59,.11)),0.,1.));
   #endif`);
 };
 const geometrics=[],meshes=[];
 const o=new T.Object3D(),to=new T.Vector3(),across=new T.Vector3(),top=new T.Vector3(),mat=new T.Matrix4();
 // Four compact blocks let the view frustum cull unused street blocks.
 const districts=[[],[],[],[]];
 for(const t of slots)districts[t.x<1?0:t.z<-13?1:t.x<39?2:3].push(t);
 for(const district of districts){
 const treeBanks=bank(),leafBanks=[[],[],[]];
 for(const t of district)plant(t,treeBanks,leafBanks[canopy[t.genus].leaf],quality);
 if(!district.length)continue;
 const stem=new T.Mesh(woodGeometry(treeBanks),materials[0]);
 stem.name='Kendall · tapered survey-tree scaffolds and twigs';
 stem.castShadow=true;group.add(stem);geometrics.push(stem.geometry);
 for(let s=0;s<leafBanks.length;s++){
  const rows=leafBanks[s];if(!rows.length)continue;
  const geo=bladeGeometry(s),mesh=new T.InstancedMesh(geo,materials[1],rows.length);
  mesh.name='Kendall · individual leaf blades '+s;mesh.castShadow=false;
  geometrics.push(geo);meshes.push([mesh,rows]);rows.sort((a,b)=>a[4]-b[4]);
  rows.forEach(([point,a,len,paint,key,tilt],i)=>{
   o.position.fromArray(point);
   to.set(Math.cos(a),tilt,Math.sin(a)).normalize();
   top.copy(UP).addScaledVector(to,-UP.dot(to)).normalize();
   across.crossVectors(to,top).normalize();
   // Mix up which side of each leaf faces the viewer without facing camera.
   top.applyAxisAngle(to,tilt*1.53+a*.106);
   across.crossVectors(to,top).normalize(); mat.makeBasis(across,to,top);
   o.quaternion.setFromRotationMatrix(mat);
   o.scale.setScalar(len);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,leafColor.set(summer[paint]));
  });
  mesh.computeBoundingSphere();group.add(mesh);
 }
 }
 let previous='',previousTint=-1;
 function update(day){
  const {coverage,autumn:shade}=municipalSeason(day);
  const tint=Math.round(shade*32);
  const key=meshes.map(([,rows])=>Math.floor(rows.length*coverage)).join(',');
  if(previous===key&&previousTint===tint)return;
  previous=key;
  for(const [mesh,rows] of meshes){
   mesh.count=Math.floor(rows.length*coverage);mesh.visible=mesh.count>0;
   if(previousTint!==tint){
    for(let i=0;i<rows.length;i++){
     const paint=rows[i][3];
     leafColor.set(summer[paint]).lerp(woodColor.set(autumn[paint]),tint/32);
     mesh.setColorAt(i,leafColor);
    }
    mesh.instanceColor.needsUpdate=true;
   }
  }
  previousTint=tint;
 }
 update(181);
 return {update,dispose(){
  for(const g of geometrics)g.dispose();
  for(const m of materials)m.dispose();wood?.dispose();norm?.dispose();foliage?.dispose();
 }};
}
