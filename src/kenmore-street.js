import {KENMORE_WEST_EXTENT,KENMORE_WEST_REFUGE,KENMORE_WEST_NORTH_CROSS,KENMORE_WEST_SOUTH_CROSS} from './kenmore-west-plan.js';
import * as T from 'three';
import {BEACON_HEADING,BEACON_RED_PAVERS,BEACON_CONCRETE,BEACON_CURB,BEACON_NORTH_CROSSING,BEACON_REFUGE,BEACON_FRONT} from './kenmore-beacon-plan.js';
import {kenmorePavedMaterial,kenmorePavingUV} from './kenmore-street-finish.js';
import {kenmoreSurfaceRegion} from './kenmore-street-grade.js';
import {gradedGeometry} from './kenmore-graded-mesh.js';
import {surface} from './station-materials.js';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {KENMORE_STREET,KENMORE_SOUTH_CURB,KENMORE_SOUTH_RED,KENMORE_SOUTH_GREY,KENMORE_CENTRE,KENMORE_GRASS} from './kenmore-street-plan.js';
export {KENMORE_STREET};
const f=KENMORE_STREET,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),lerp=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
export function makeKenmoreSurface({quality='medium',grade=null}={}){
 const k=landmarkKit('Kenmore Square',quality),{slab,box,rod,cyl,mat,tree,lamp,bench}=k;
 k.group.name='Kenmore Square • surface geometry';
 const elevation=(x,z,region)=>grade?grade(x,z,region):0, H=.172,angle=(BEACON_HEADING-90)*Math.PI/180,ps=(role,col,opts={})=>typeof document==='undefined'?mat(col,opts.roughness??.84):
   surface(role,col,0,{name:'Kenmore streets · '+role,side:T.DoubleSide,...opts}),
  road=ps('tar',0x626466,{roughness:.93}),brick=kenmorePavedMaterial('brick',angle)||ps('brick',0x9f6a5e,{roughness:.90}),
  apron=kenmorePavedMaterial('concrete',angle)||ps('deckcast',0xaba89f,{roughness:.91}),edge=ps('graniteEdge',0x9c998d),
  land=ps('deckcast',0x557249,{roughness:.98}),waiting=ps('concrete',0xb1ada1,{roughness:.84}),paint=ps('concrete',0xe0dcca,{roughness:.94}),chip=ps('tar',0x716f6c,{roughness:.93}),
  guard=mat(0xabb4b0,.51,.39),bolt=mat(0x707674,.43,.63),tar=mat(0x2a2927,.94,0);
 function strip(a,b,h,y,m){
  const [u,v]=b.map((n,i)=>(n-a[i])/Math.max(.002,dist(a,b))),offset=[-v*h,u*h];
  slab([a.map((n,i)=>n+offset[i]),b.map((n,i)=>n+offset[i]),b.map((n,i)=>n-offset[i]),a.map((n,i)=>n-offset[i])],y,.015,m);
 }
 function curb(points,height=H,closed=false){
  const n=points.length;
  for(let i=0;i<n-(closed?0:1);i++){
   const a=points[i],b=points[(i+1)%n],count=Math.ceil(dist(a,b)/1.83);
   for(let j=0;j<count;j++)strip(lerp(a,b,(j+.002)/count),lerp(a,b,(j+.992)/count),.115,height,edge);
  }
 }
 const [southRoad,northRoad]=f.roads;
 const center=KENMORE_CENTRE;
 slab(center,H-.012,.16,waiting);
 const greenery=KENMORE_GRASS;
 slab(greenery,H+.055,.12,land);
 slab(f.separator,H,.16,brick);
 const inset=f.separator.map(([x,z])=>[28.1+(x-28.1)*.56,-8.6+(z+8.6)*.72]);
 slab(inset,H+.043,.12,land);
 curb(f.islandNorth);curb(f.islandSouth);curb(f.separator,H,true);curb(inset,H+.10,true);
 // Give the asphalt a real curb boundary. A full uncut road plane can
 // sit above the differently surveyed sidewalk at an open edge and erase its
 // brick/concrete material even when both meshes visually belong there.
 const atHeight=(x,z,region)=>grade?elevation(x,z,region):0;
 const shape=points=>points.map(([x,z])=>new T.Vector2(x,z));
 const asphaltOuter=shape([...BEACON_CURB,...[...KENMORE_SOUTH_CURB].reverse()]);
 const clean=p=>p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1]?p.slice(0,-1):p;
 const islands=[center,f.separator,BEACON_REFUGE,KENMORE_WEST_REFUGE].map(p=>shape(clean(p)));
 const triangles=T.ShapeUtils.triangulateShape(asphaltOuter,islands);
 const vertices=[...asphaltOuter,...islands.flat()],positions=[],uv=[];
 for(const ids of triangles){
  const [a,b,c]=ids.map(i=>vertices[i]);
  const positive=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y)>0;
  for(const v of positive?[a,c,b]:[a,b,c]){positions.push(v.x,0,v.y);uv.push(v.x,v.y);}
 }
 const roadGeom=new T.BufferGeometry();
 roadGeom.setAttribute('position',new T.Float32BufferAttribute(positions,3));roadGeom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 roadGeom.computeVertexNormals();
 const roadMesh=new T.Mesh(roadGeom,road);roadMesh.name='Asphalt ending at curb & traffic islands';roadMesh.receiveShadow=true;k.group.add(roadMesh);
 // Thin foundation behind the actual frontage keeps the transition closed
 // when the base city tiles are clipped before their roads are replaced.
 const undersoil=ps('deckcast',0x6c685c,{name:'Kenmore · retained surface behind buildings'});
 slab([...BEACON_FRONT,[78.2,-79.2],[KENMORE_WEST_EXTENT.minX,-79.2]],-.054,0,undersoil);
 slab(BEACON_RED_PAVERS,H-.015,.155,brick);
 slab(BEACON_CONCRETE,H-.013,.170,apron);
 slab(BEACON_REFUGE,H+.006,.149,brick);
 slab(KENMORE_WEST_REFUGE,H+.006,.149,brick);
 curb(KENMORE_WEST_REFUGE,H+.017,true);
 curb(BEACON_CURB,H-.023);
 curb(BEACON_REFUGE,H+.017,true);
 slab(KENMORE_SOUTH_RED,H+.02,.182,brick);
 slab(KENMORE_SOUTH_GREY,H+.022,.178,apron);
 curb(KENMORE_SOUTH_CURB,H+.023);
 for(const line of [southRoad,northRoad]){
  for(let i=0;i<line.length-1;i++){
   const a=line[i],b=line[i+1],n=Math.ceil(dist(a,b)/4.9);
   for(const d of [0,3.09])
    for(let j=0;j<n;j++){
     const p=lerp(a,b,j/n),q=lerp(a,b,Math.min(1,(j+.63)/n));
     strip([p[0],p[1]+d],[q[0],q[1]+d],.047,.014,paint);
    }
  }
 }
 for(const [a,b] of [BEACON_NORTH_CROSSING,...f.crossings]){
  const n=Math.ceil(dist(a,b)/1.76);
  for(let i=0;i<n;i++){
   const p=lerp(a,b,(i+.30)/n);
   strip([p[0]-1.62,p[1]],[p[0]+1.65,p[1]],.31,.021,paint);
  }
 }
 for(const [a,b] of [KENMORE_WEST_NORTH_CROSS,KENMORE_WEST_SOUTH_CROSS])for(const offset of [-1.53,1.53])
  strip([a[0]+offset,a[1]],[b[0]+offset,b[1]],.101,.019,paint);
 // Preserve pavement expansion seams, actual west stop line, and curb-side
 // tactile panels. Do not paint a fictitious connection through the bus lane.
 const tactile=ps('tactile',0xb18c2b,{roughness:.77,name:'Kenmore west crossing detectable warnings'});
 for(const [x,z] of [[-117.42,-13.44],[-117.46,3.14],[-117.52,9.02],[-117.74,15.81]]){
  strip([x-1.12,z],[x+1.12,z],.31,.019,tactile);
 }
 strip([-113.78,-12.68],[-113.81,2.88],.075,.020,paint);
 const edgeLines=f.islandSouth;
 for(let i=0;i<edgeLines.length-1;i++){
  const a=edgeLines[i],b=edgeLines[i+1],n=Math.ceil(dist(a,b)/2.39);
  for(let j=0;j<n;j++){
   const p=lerp(a,b,j/n),q=lerp(a,b,Math.min(1,(j+1)/n));
   box(p[0],elevation(p[0],p[1],'median')+(grade?.23:H+.23),p[1]+.076,.065,.50,.071,bolt);
   rod([p[0],elevation(p[0],p[1],'median')+(grade?.49:H+.49),p[1]+.078],[q[0],elevation(q[0],q[1],'median')+(grade?.49:H+.49),q[1]+.078],.063,guard,7);
   rod([p[0],elevation(p[0],p[1],'median')+(grade?.393:H+.393),p[1]+.079],[q[0],elevation(q[0],q[1],'median')+(grade?.393:H+.393),q[1]+.079],.032,bolt,6);
  }
 }
 for(const [i,[x,z]] of [[-57,-10],[-38,-9],[-25,-15],[-17,-15],[-5,-19],[10,-19],[17,-18],[30,-7],[-30,25],[6,25]].entries()){
  tree(x,grade?elevation(x,z):H,z,7.7+Math.sin(i*1.7)*1.42,141+i*3.39);
  if(i<7&&i%2===0)lamp(x+1.54,grade?elevation(x+1.54,z+1.7):H,z+1.7,5.01);
 }
 for(const [x,z] of [[-19.6,-2.00],[-8.4,-4.1],[2.25,-4.9]])bench(x,grade?elevation(x,z):H,z,0);
 for(const [x,z,w,d,a] of [[-20,8.5,7.5,.95,.02],[20,11,6.2,2.05,-.019],[-40,15,8.0,1.22,.011],[38,-20,7.05,2.07,.08],[-32,-27.6,10.55,1.66,-.05]]){
  const pts=[[-.53,-.45],[.34,-.45],[.55,-.35],[.51,.26],[.41,.54],[-.49,.49]].map(([u,v])=>[x+w*u*Math.cos(a)-d*v*Math.sin(a),z+d*v*Math.cos(a)+w*u*Math.sin(a)]);
  slab(pts,.009,0,chip);
 }
 for(const [x,z] of [[-21,8.5],[7.4,-31.5],[30.4,13.0]]){
  cyl(x,elevation(x,z,'road')+.011,z,.31,.31,.019,tar,18);
  for(let i=0;i<6;i++)box(x,elevation(x,z,'road')+.027,z-.17+i*.058,.38,.012,.018,bolt);
 }
 k.finish();
 for(const child of k.group.children){
  if(child.isInstancedMesh)continue;
  const material=child.material;
  if(![road,waiting,brick,edge,land,paint,apron,chip,undersoil,tactile].includes(material))continue;
  if(grade){
   const h=(x,z,y)=>{
    if(material===road||material===paint||material===chip)return atHeight(x,z,'road')+y;
    if(material===tactile)return elevation(x,z,kenmoreSurfaceRegion(x,z))+y;
    if(material===undersoil)return elevation(x,z,'beacon')+y;
    if(material===waiting)return elevation(x,z,'median')+y-(H-.012)+.003;
    if(material===land)return elevation(x,z,z< -8?'grass':'separator')+(z< -8?.008:.09)+y-(H+.055);
    if(material===edge){
     const type=kenmoreSurfaceRegion(x,z),high=type==='road'?elevation(x,z,'road')+.08:elevation(x,z,type)+.026;
     return high+y-H;
    }
    const actual=kenmoreSurfaceRegion(x,z),fallback=z>15?'south':z< -23?'beacon':'separator';
    return elevation(x,z,actual==='road'?fallback:actual)+y-(H-.005)+.007;
   };
   const g=gradedGeometry(child.geometry,h,material===road?1.65:2);
   child.geometry.dispose();child.geometry=g;
  }
  const factor=(material===road||material===chip)?.56:material===brick?1.38:material===waiting?.61:material===apron?.48:material===land?.69:.85;
  kenmorePavingUV(child,factor,material===brick?angle:0);
 }
 return {root:k.group,update(e){k.update(e);const wet=e.rain??0;
  road.roughness=.91-wet*.46;road.metalness=.017+wet*.073;
  for(const m of [brick,apron])if(m.userData.damp)m.userData.damp.value=wet;
 },dispose(){
 const owned=new Set([brick,apron].filter(m=>m.userData.kenmoreUv));
 for(const m of owned){m.map?.dispose();m.dispose();}
 const shared=new Set([road,waiting,brick,edge,land,paint,apron,chip,undersoil,tactile]);for(const child of k.group.children)if(shared.has(child.material))child.material=null;
  disposeDistrict(k.group);
 }};
}
