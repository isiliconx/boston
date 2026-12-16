import * as T from 'three';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const clip=(polygon,axis,value,sgn)=>{
 const out=[];
 for(let j=0,n=polygon.length;j<n;j++){
  const a=polygon[(j+n-1)%n],b=polygon[j],u=(a[axis]-value)*sgn,v=(b[axis]-value)*sgn;
  if((u< -1e-8)!==(v< -1e-8)){
   const t=u/(u-v);
   out.push(a.map((r,i)=>r+(b[i]-r)*t));
  }
  if(v>=-1e-8)out.push(b);
 }
 return out;
};
/** Height-field patch. Axis-aligned cuts put road sample boundaries into both
 * sides of a shared mesh edge. Non-coplanar side faces are only split along
 * their horizontal long edge; no resampling from a different 3D scene. */
export function gradedGeometry(geometry,height,span=2.0){
 const p=geometry.attributes.position,uv=geometry.attributes.uv;
 const cols=geometry.attributes.color,out=[],tex=[],rgb=[];
 const tmp=[0,0,0];
 const area=(a,b,c)=>{
  const [x,y,z]=b.map((r,i)=>r-a[i]),[u,v,w]=c.map((r,i)=>r-a[i]);
  return (y*w-z*v)**2+(x*w-z*u)**2+(x*v-y*u)**2;
 };
 const tri=(a,b,c)=>{
  if(area(a,b,c)<1e-15)return;
  for(const d of [a,b,c]){
   tmp[0]=d[0];tmp[1]=height(d[0],d[2],d[1]);tmp[2]=d[2];out.push(...tmp);tex.push(d[3],d[4]);
   if(cols)rgb.push(d[5],d[6],d[7]);
  }
 };
 const subdiv=(a,b,c)=>{
  const ds=[distance(a,b),distance(b,c),distance(c,a)],i=ds.indexOf(Math.max(...ds));
  if(ds[i]<=span*1.15){tri(a,b,c);return;}
  const q=[a,b,c],s=q[i],t=q[(i+1)%3],v=q[(i+2)%3],m=s.map((r,k)=>(r+t[k])/2);
  subdiv(s,m,v);subdiv(m,t,v);
 };
 const read=i=>[p.getX(i),p.getY(i),p.getZ(i),uv.getX(i),uv.getY(i),...(cols?[cols.getX(i),cols.getY(i),cols.getZ(i)]:[])];
 for(let i=0;i<p.count;i+=3){
  const v=[read(i),read(i+1),read(i+2)];
  if(Math.abs(v[0][1]-v[1][1])>.0001||Math.abs(v[1][1]-v[2][1])>.0001){subdiv(...v);continue;}
  const xs=v.map(x=>x[0]),zs=v.map(x=>x[2]),lo=Math.floor(Math.min(...xs)/span),hi=Math.floor(Math.max(...xs)/span),a=Math.floor(Math.min(...zs)/span),b=Math.floor(Math.max(...zs)/span);
  if(hi===lo&&a===b){tri(...v);continue;}
  for(let u=lo;u<=hi;u++){
   const col=clip(clip(v,0,u*span,1),0,(u+1)*span,-1);if(col.length<3)continue;
   for(let z=a;z<=b;z++){
    const row=clip(clip(col,2,z*span,1),2,(z+1)*span,-1);
    for(let j=2;j<row.length;j++)tri(row[0],row[j-1],row[j]);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(out,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
 if(cols)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
