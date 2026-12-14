import * as T from 'three';
import {hash,rng} from './city-materials.js';

const UP=new T.Vector3(0,1,0);
const STEP=5.65;
const BUDGET={low:0,medium:166,high:265};

// One cell can hold a tuft, but a turf field is not a uniform grid. Vary
// density at different scales and avoid a line of evenly spaced stems.
export function* vergeSampleWork({ix,iz,size,quality,classify,roomAt,railNear,pavementNear,onLand,parkAt,heightAt}){
 const budget=BUDGET[quality]??BUDGET.medium;
 if(!budget)return [];
 const seeds=[];
 for(let j=0;j<Math.floor(size/STEP);j++){
  if(j&&j%8===0)yield;
  for(let i=0;i<Math.floor(size/STEP);i++){
   const u=ix*69+i,v=iz*69+j,chance=hash(u+919,v-67);
   if(chance>.46)continue;
   const x=(i+.13+.73*hash(u+412,v))*STEP,z=(j+.13+.73*hash(v+344,u))*STEP;
   const patch=hash(Math.floor((ix*size+x)/18),Math.floor((iz*size+z)/20));
   const cover=classify(x,z),park=parkAt(x,z),woods=cover.trees>.26;
   if(cover.paved!==null?cover.paved>.28:!park&&!woods)continue;
   const lush=park||woods;
   if(chance>(lush?.26+patch*.31:.12+patch*.24))continue;
   if(!onLand(x,z)||!roomAt(x,z,.89)||railNear(x,z,.75)||pavementNear(x,z,1.52))continue;
   // Check around the seed to avoid growing at the edge of a mapped hard surface.
   if([[.62,0],[-.62,0],[0,.62],[0,-.62]].some(([a,b])=>classify(x+a,z+b).paved>.63))continue;
   const y=heightAt(x,z)+(park?.022:.006);
   if(!Number.isFinite(y))continue;
   const seed=hash(u*73+827,v*91+201);
   seeds.push({x,y,z,seed,woods,park,choice:chance*(lush?.77:1)});
  }
 }
 return seeds.sort((a,b)=>a.choice-b.choice).slice(0,budget);
}

export function vergeSamples(options){
 const work=vergeSampleWork(options);
 let step;do{step=work.next()}while(!step.done);
 return step.value;
}

export function createVerges(){
 const positions=[],colors=[];
 const c0=new T.Color('#242a17'),c1=new T.Color('#999575'),c2=new T.Color('#a8a084');
 const geom=new T.BufferGeometry(),r=rng(8416465);
 for(let i=0;i<11;i++){
  const angle=(i+.63*r())*.571,ca=Math.cos(angle),sa=Math.sin(angle),width=.013+.010*r();
  const left=[-sa*width,0,ca*width],right=[sa*width,0,-ca*width];
  const h=.67+.48*r(),lean=.092+.19*r(),dist=.025+i*.011;
  const ox=ca*dist,oz=sa*dist;
  left[0]+=ox;left[2]+=oz;right[0]+=ox;right[2]+=oz;
  const mid=[ox+ca*lean*.41,h*.58,oz+sa*lean*.41];
  const tip=[ox+ca*lean,h,oz+sa*lean];
  const midL=[mid[0]-.53*sa*width,mid[1],mid[2]+.53*ca*width],midR=[mid[0]+.66*sa*width,mid[1],mid[2]-.66*ca*width];
  const harm=r()<.27?c2:c1;
  for(const [pt,col] of [[left,c0],[right,c0],[midL,harm],[midL,harm],[right,c0],[midR,harm],[midL,harm],[midR,harm],[tip,harm]]){
   positions.push(...pt);colors.push(col.r,col.g,col.b);
  }
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geom.computeVertexNormals();geom.computeBoundingSphere();
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide,envMapIntensity:.48});
 const calc=new T.Object3D(),palettes=['#869b62','#9da257','#abac70','#87904b','#95a469'].map(s=>new T.Color(s));
 return {add(g,rows){
  if(!rows.length)return 0;
  const mesh=new T.InstancedMesh(geom,material,rows.length);
  mesh.name='Short roadside grasses and woodland verge';mesh.userData.sharedGeometry=true;
  mesh.receiveShadow=true;
  rows.forEach((t,i)=>{
   const u=t.seed,w=t.woods?1.50:1.07;
   calc.position.set(t.x,t.y,t.z);
   calc.quaternion.setFromAxisAngle(UP,u*6.2831853);
   calc.scale.set((.53+u*.92)*w,(t.woods?.142:t.park?.079:.114)+u*(t.woods?.18:.102),(.64+u*.68)*w);
   calc.updateMatrix();mesh.setMatrixAt(i,calc.matrix);
   mesh.setColorAt(i,palettes[Math.floor(u*palettes.length)]);
  });
  mesh.computeBoundingSphere();
  g.add(mesh);return rows.length;
 },dispose(){geom.dispose();material.dispose()}};
}
