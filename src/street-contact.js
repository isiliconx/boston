// Body contact is mobile (people-shadow.js). This small, static light field
// instead traces where stone walls, bollards, tree trunks, benches etc. meet
// the ground. It survives an occluder going off screen and shares the actual
// district grade, including Beacon Hill. No shadow decal meshes or readback.
const bounds={
 common:[-174,-180,1152,1152,.214],
 copley:[-40,-96,1280,896,.211],
 state:[-54,-42,896,736,.127],
 wharf:[-42,-95,1824,944,.208],
 kendall:[-44,-52,768,560,.25]
};
const max=Math.max,min=Math.min;
function filter(src,dst,w,h,step,radius){
 const x=step===1?w:h,y=step===1?h:w,stride=step===1?w:1;
 const scale=1/(radius*2+1);
 for(let c=0;c<y;c++){
  let p=c*stride,total=src[p]*radius;
  for(let i=0;i<=radius;i++)total+=src[p+i*step];
  let lead=p+radius*step,back=p;
  for(let i=0;i<x;i++){
   dst[p]=(total*scale+.5)|0;
   if(i<x-radius-1)lead+=step;
   total+=src[lead]-src[back];
   if(i>=radius)back+=step;
   p+=step;
  }
 }
}
export function streetContact(id,height){
 const [x0,z0,w,h,s]=bounds[id],mask=new Uint8Array(w*h),floor=new Uint8Array(w*h);
 const hill=(id==='common'||id==='kendall')&&height;
 if(hill){
  // Sample the authored hill every four texels and interpolate before
  // the shader receives it. Keep the same floor level as the walker.
  for(let j=0;j<h;j+=4)for(let i=0;i<w;i+=4){
   const y=height(x0+i*s,z0+j*s);
   floor[j*w+i]=min(255,max(0,Math.round((y+4)*8)));
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const ii=i&~3,jj=j&~3,dx=i-ii,dz=j-jj;
   const a=jj*w+ii,b=jj*w+min(ii+4,w-4),c=min(jj+4,h-4)*w+ii,d=min(jj+4,h-4)*w+min(ii+4,w-4);
   floor[j*w+i]=((floor[a]*(4-dx)+floor[b]*dx)*(4-dz)+(floor[c]*(4-dx)+floor[d]*dx)*dz+8)>>4;
  }
 }else floor.fill(32);
 const plane=(x,z)=>{
  const i=Math.round((x-x0)/s),j=Math.round((z-z0)/s);
  if(i<0||j<0||i>=w||j>=h)return NaN;
  return floor[j*w+i]*.125-4;
 };
 let strokes=0;
 function stroke(x,z,u,v,y,top,span=.066){
  const ground=plane((x+u)*.5,(z+v)*.5);
  if(!(ground===ground)||y>ground+.48||top<ground+.096||top-y<.118)return;
  if(top-ground>16&&y<ground-4)return;
  const width=span+(top-ground>2.8?.177:.094);
  const ax=(x-x0)/s,az=(z-z0)/s,ex=(u-x0)/s,ez=(v-z0)/s;
  const dx=ex-ax,dz=ez-az,l2=dx*dx+dz*dz,rr=width/s,r=rr+.70;
  if(l2>(306/s)**2)return;
  const loX=max(0,Math.floor(min(ax,ex)-r)),hiX=min(w-1,Math.ceil(max(ax,ex)+r));
  const loZ=max(0,Math.floor(min(az,ez)-r)),hiZ=min(h-1,Math.ceil(max(az,ez)+r));
  const ink=255*min(1,.58+max(0,top-ground)*.17)*max(.22,1-max(0,y-ground)*1.32);
  strokes++;
  for(let j=loZ;j<=hiZ;j++){
   const a=j*w,offset=j-az;
   for(let i=loX;i<=hiX;i++){
    const v=i-ax,t=l2>.0001?min(1,max(0,(v*dx+offset*dz)/l2)):0;
    const x=v-dx*t,z=offset-dz*t;
    const coverage=min(1,r-Math.sqrt(x*x+z*z));
    if(coverage>0)mask[a+i]=max(mask[a+i],ink*coverage);
   }
  }
 }
 return {
  // o is the full transform of a Y-up Three.js unit cylinder.
  post(o){
   const e=o.elements,w=Math.hypot(e[0],e[2]),d=Math.hypot(e[8],e[10]),r=(w+d)*.5;
   const y=e[13],top=Math.abs(e[5])*.5;
   if(r>.025&&r<2.6&&top>.052)stroke(e[12],e[14],e[12],e[14],y-top,y+top,r*.72);
  },
  face(a,b,c){
   // Longest segment across a solid's bottom, ignoring vertical upper
   // surfaces and all ground triangles. Mask writes are a max operation:
   // coincident wall triangles do not leave an artificially black line.
   const y=min(a.y,b.y,c.y),top=max(a.y,b.y,c.y);
   if(top-y<.115||y>(hill?24:.54))return;
   if(a.y<top-.07&&b.y<top-.07)stroke(a.x,a.z,b.x,b.z,y,top);
   if(a.y<top-.07&&c.y<top-.07)stroke(a.x,a.z,c.x,c.z,y,top);
   if(b.y<top-.07&&c.y<top-.07)stroke(b.x,b.z,c.x,c.z,y,top);
  },
  finish(){
   const scratch=new Uint8Array(mask.length),broad=new Uint8Array(mask.length);
   const r=Math.ceil(.53/s);
   filter(mask,scratch,w,h,1,r);filter(scratch,broad,w,h,w,r);
   filter(broad,scratch,w,h,1,r);filter(scratch,broad,w,h,w,r);
   const data=new Uint8Array(mask.length*2);
   for(let i=0;i<mask.length;i++){
    data[i*2]=min(255,mask[i]*.71+broad[i]*.69);
    data[i*2+1]=floor[i];
   }
   return {w,h,left:x0,back:z0,step:s,strokes,data};
  }
 };
}
