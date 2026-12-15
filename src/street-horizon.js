// Daylight at walking height and in the upper storeys of a city street.
// Build one survey from the *rendered solids*, not from a second street
// alignment. All distances are local east, up, south metres. This lets the
// station shaft rotate without rotating the shadow away from its building.
import * as T from 'three';

const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3();
const M=new T.Matrix4(),base=new T.Matrix4(),inv=new T.Matrix4(),batch=new T.Matrix4();
const lo=Math.min,hi=Math.max;
const regions={
 state:[0,0,448,1], common:[-48,-64,384,1.5],
 copley:[92,0,416,1.5], wharf:[149,-11,416,1.75], kendall:[41,9,240,.95]
};
export function roofSurvey(group,id,contact=null,opaqueRoofs=[]){
 const [cx,cz,n,step]=regions[id];
 const left=cx-step*n/2,back=cz-step*n/2;
 // Padding lets the hemispherical integrator read every staggered arc
 // without conditionals in its inner loop.
 const pad=Math.ceil(132/step)+2,row=n+pad*2;
 const roof=new Float32Array(row*row);
 let count=0;
 function raster(a,b,c){
  const top=hi(a.y,b.y,c.y);
  if(top<3.6)return;
  const ax=(a.x-left)/step-.5,az=(a.z-back)/step-.5;
  const bx=(b.x-left)/step-.5,bz=(b.z-back)/step-.5;
  const dx=(c.x-left)/step-.5,dz=(c.z-back)/step-.5;
  const ux=bx-ax,uz=bz-az,vx=dx-ax,vz=dz-az;
  const area=ux*vz-uz*vx;
  // World-space area keeps leaves, glass rails, flags, cables and eaves
  // from filling the entire footprint beneath them. Include sloped roofs.
  if(Math.abs(area)*step*step<1.65)return;
  const x0=hi(-pad,Math.ceil(lo(ax,bx,dx))),x1=lo(n+pad-1,Math.floor(hi(ax,bx,dx)));
  const z0=hi(-pad,Math.ceil(lo(az,bz,dz))),z1=lo(n+pad-1,Math.floor(hi(az,bz,dz)));
  if(x1<x0||z1<z0)return;
  count++;
  const fu=vz/area,fv=-uz/area,du=b.y-a.y,dv=c.y-a.y;
  for(let z=z0;z<=z1;z++){
   let u=(x0-ax)*fu-(z-az)*vx/area,v=(x0-ax)*fv+(z-az)*ux/area;
   let k=(z+pad)*row+pad+x0;
   for(let x=x0;x<=x1;x++,k++,u+=fu,v+=fv){
    if(u>=-.00001&&v>=-.00001&&u+v<=1.00001){
     const y=a.y+u*du+v*dv;
     if(y>roof[k])roof[k]=y;
    }
   }
  }
 }
 function projected(g,m){
  const p=g.attributes.position,index=g.index,limit=index?index.count:p.count;
  if(!p||limit<3)return;
  const ix=index?.array;
  for(let j=0;j<limit;j+=3){
   v0.fromBufferAttribute(p,ix?ix[j]:j).applyMatrix4(m);
   v1.fromBufferAttribute(p,ix?ix[j+1]:j+1).applyMatrix4(m);
   v2.fromBufferAttribute(p,ix?ix[j+2]:j+2).applyMatrix4(m);
   contact?.face(v0,v1,v2);
   raster(v0,v1,v2);
  }
 }
 group.updateWorldMatrix(true,true);inv.copy(group.matrixWorld).invert();
 group.traverseVisible(o=>{
  if(!o.isMesh||o.isSkinnedMesh||!o.geometry?.attributes?.position)return;
  const g=o.geometry,m=o.material;
  if(!m?.isMeshStandardMaterial||m.alphaTest||m.transparent||m.opacity<.85||m.wireframe)return;
  base.multiplyMatrices(inv,o.matrixWorld);
  if(!o.isInstancedMesh){projected(g,base);return}
  if(contact&&g.type==='CylinderGeometry'){
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,batch);M.multiplyMatrices(base,batch);contact.post(M);
   }
   return;
  }
  if(g.type!=='BoxGeometry')return;
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,batch);M.multiplyMatrices(base,batch);
   const e=M.elements;
   const bottom=e[13]-Math.abs(e[5])*.5;
   const groundCheck=contact&&Math.abs(e[5])>.11&&bottom<(id==='common'?18:.5);
   if(!groundCheck&&(e[13]+Math.abs(e[5])*.5<3.6||Math.abs(e[0]*e[10]-e[2]*e[8])<2))continue;
   projected(g,M);
  }
 });
 // City tiles stream asynchronously and some roofs live under a separate
 // scene root. Use their published footprints, not temporary proxy meshes.
 for(const {rings,top} of opaqueRoofs){
  const [outer,...holes]=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)));
  if(!outer||outer.length<3)continue;
  const triangles=T.ShapeUtils.triangulateShape(outer,holes);
  const points=outer.concat(...holes).map(({x,y})=>new T.Vector3(x,top,y));
  for(const [i,j,k] of triangles)raster(points[i],points[j],points[k]);
 }
 return {roof,n,row,pad,step,left,back,count};
}

// Integrate the projected solid angle subtended by Boston's roof line over
// the upper hemisphere. For a Lambertian horizontal surface the lost sky
// in a sector up to elevation e is sin²(e), not e/(π/2). Three height
// slices prevent the street-level darkness from travelling up a tower.
export function skyAccess(survey){
 const {roof,n,row,pad,step}=survey;
 const pixel=new Uint8Array(n*n*4),radii=[2.17,4.54,7.6,12.6,20.4,32.1,50,78,125],dirs=14;
 const offsets=new Int32Array(radii.length*dirs),weights=new Float32Array(offsets.length);
 for(let i=0;i<dirs;i++)for(let j=0;j<radii.length;j++){
  const index=i*radii.length+j,phi=Math.PI*2*(i+(j%2)*.38)/dirs;
  const x=Math.round(Math.cos(phi)*radii[j]/step),z=Math.round(Math.sin(phi)*radii[j]/step);
  offsets[index]=x+z*row;weights[index]=1/Math.sqrt(step*step*(x*x+z*z));
 }
 // A pair of interleaved probes per 2 × 2 cell is plenty for skylight;
 // interpolate through the footprint rather than darkening actual walls.
 for(let z=0;z<n;z+=2)for(let x=0;x<n;x+=2){
  const k=(z+pad)*row+x+pad;
  let p0=0,p1=0,p2=0,j=0;
  for(let d=0;d<dirs;d++){
   let a=0,b=0,c=0;
   for(let r=0;r<radii.length;r++,j++){
    const y=roof[k+offsets[j]];
    if(y<=1.4)continue;
    const inv=weights[j];
    a=hi(a,(y-1.4)*inv);b=hi(b,(y-16)*inv);c=hi(c,(y-55)*inv);
   }
   p0+=1/(1+a*a);p1+=1/(1+b*b);p2+=1/(1+c*c);
  }
  const k4=(z*n+x)*4;
  pixel[k4]=Math.round(255*p0/dirs);
  pixel[k4+1]=Math.round(255*p1/dirs);
  pixel[k4+2]=Math.round(255*p2/dirs);
 }
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const i=(z*n+x)*4;
  if((x|z)&1){
   const a=((z&~1)*n+(x&~1))*4;
   const dx=x<n-1?(x&1)*8:0,dz=z<n-1?(z&1)*8*n:0;
   for(let c=0;c<3;c++)pixel[i+c]=(pixel[a+c]+pixel[a+dx+c]+pixel[a+dz+c]+pixel[a+dz+dx+c]+2)>>2;
  }
  pixel[i+3]=lo(255,Math.round(roof[(z+pad)*row+x+pad]));
 }
 return pixel;
}

// Sweep a moving sun through the same survey. The result is a height,
// not a baked dark spot: a roof can shade the sidewalk while the upper
// floors still see sun. This only backs up the detail map outside its
// bounds and on battery-quality devices where dynamic shadows are off.
export function solarShelter(survey,sun,target){
 const {n,row,pad,step,roof}=survey;
 if(sun.y<=0){target.fill(0);return}
 const alongX=Math.abs(sun.x)>Math.abs(sun.z);
 const a=alongX?sun.x:sun.z,b=alongX?sun.z:sun.x;
 const major=hi(.00001,Math.abs(a)),drop=step*sun.y/major,sign=a>0?-1:1;
 const previous=new Float32Array(row+2);
 for(let i=0;i<row;i++){
  const u=sign===1?i:row-i-1;
  const ofs=Math.round(-i*b/major)-Math.round((1-i)*b/major);
  let j=ofs<0?0:row-1,dj=ofs<0?1:-1;
  for(let k=0;k<row;k++,j+=dj){
   const x=alongX?u:j,z=alongX?j:u;
   // Sample in the order opposite to propagation through this scanline.
   const h=hi(0,previous[1+j-ofs]-drop);
   previous[j+1]=hi(roof[z*row+x],h);
   if(x>=pad&&z>=pad&&x<n+pad&&z<n+pad)target[(z-pad)*n+x-pad]=lo(255,Math.round(h));
  }
 }
}
