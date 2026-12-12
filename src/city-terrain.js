// Terrain is the MassGIS bare-earth DEM, sampled in the simulator's local plane.
// Sample centers, not raster-cell corners. Water is the fixed scene reference.
const decoded=new WeakMap();
export function getTerrain(data,x,z){
 const terrain=data?.terrain??data;
 if(!terrain?.heights || !terrain.bounds || !terrain.w)return -.7;
 let values=decoded.get(terrain);
 if(!values){
  const bin=atob(terrain.heights),buffer=new ArrayBuffer(bin.length),view=new Uint8Array(buffer);
  for(let i=0;i<view.length;i++)view[i]=bin.charCodeAt(i);
  values=new DataView(buffer);decoded.set(terrain,values);
 }
 const [x0,z0,x1,z1]=terrain.bounds,w=terrain.w,h=terrain.h;
 if(x<x0||x>x1||z<z0||z>z1)return -.7;
 const u=Math.min(w-1,Math.max(0,(x-x0)/(x1-x0)*w-.5));
 const v=Math.min(h-1,Math.max(0,(z-z0)/(z1-z0)*h-.5));
 const c=Math.floor(u),r=Math.floor(v),c1=Math.min(w-1,c+1),r1=Math.min(h-1,r+1),a=u-c,b=v-r;
 const at=(c,r)=>values.getInt16((r*w+c)*2,true)*terrain.factor;
 return ((1-a)*at(c,r)+a*at(c1,r))*(1-b)+((1-a)*at(c,r1)+a*at(c1,r1))*b+terrain.referenceWaterY;
}
