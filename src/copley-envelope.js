// Build the boundary of the union of physical passage volumes. Tessellated
// occupancy only locates the boundary; floor/motion and individual risers
// stay on the unquantized station plan.
import {copleyFloor} from './copley-layout.js';
const SEG=.115,LEVEL=.103;
const floorHeight=(p,x,z)=>copleyFloor(p,x,z);
const roofHeight=p=>p.kind==='stairs'||p.kind==='escalator'?2.57:2.69;
const wallCrown=(p,y)=>p.id==='bpl-2'?Math.min(y,1.03):p.door?Math.min(y,1.71):y;

export function passageEnvelope(plan,regions){
 const edge=[];let roofFaces=0;
 for(const side of new Set(regions.map(p=>p.side))){
  const group=regions.filter(p=>p.side===side&&p.kind!=='lift');
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of group){
   const h=p.width*.52;
   for(const [x,z] of [p.a,p.b])for(const sign of [-1,1]){
    const v=[x-p.v*h*sign,Math.min(p.h0,p.h1)-.08,z+p.u*h*sign];
    min.forEach((n,i)=>min[i]=Math.min(v[i],n));
    v[1]=wallCrown(p,Math.max(p.h0,p.h1)+roofHeight(p))+.09;
    max.forEach((n,i)=>max[i]=Math.max(v[i],n));
   }
  }
  const [ox,oy,oz]=min.map((v,i)=>Math.floor(v/(i===1?LEVEL:SEG))*(i===1?LEVEL:SEG)-.15);
  const nx=Math.ceil((max[0]-ox)/SEG)+2,ny=Math.ceil((max[1]-oy)/LEVEL)+2,nz=Math.ceil((max[2]-oz)/SEG)+2;
  const columns=Array.from({length:nx*nz},()=>null);
  const mask=new Uint8Array(nx*nz*ny),material=new Uint8Array(mask.length);
  const idx=(x,z,y)=>(z*nx+x)*ny+y;
  const read=(x,z,y)=>x>=0&&x<nx&&z>=0&&z<nz&&y>=0&&y<ny?mask[idx(x,z,y)]:0;
  const fit=(x,z,y)=>{
    if(group.some(p=>p.kind==='deck'&&p.along(x,z)<.24&&Math.abs(p.lateral(x,z))<p.width*.50&&plan.support(p,x,z,.22)))return false;
    return true;
  };
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
   const X=ox+(x+.5)*SEG,Z=oz+(z+.5)*SEG;
   const support=group.filter(p=>plan.support(p,X,Z,.032));
   if(!support.length)continue;
   columns[z*nx+x]=support;
   for(const p of support){
    const y0=floorHeight(p,X,Z);
    const y1=wallCrown(p,y0+roofHeight(p));
    const start=Math.max(0,Math.ceil((y0-oy-.18)/LEVEL-.5)),end=Math.min(ny,Math.ceil((y1-oy)/LEVEL-.5));
    for(let y=start;y<end;y++){
      const i=idx(x,z,y),Y=oy+(y+.5)*LEVEL;
      if(!mask[i]||Y-y0<.16)material[i]=Y-y0<.12?2:p.id==='bpl-2'&&p.lateral(X,Z)<0?3:1;
      mask[i]=1;
    }
   }
  }
  const openAt=(x,z,y)=>read(x,z,y)?columns[z*nx+x]:null;
  function corner(x,z,y){
   const X=ox+x*SEG,Z=oz+z*SEG,Y=oy+y*LEVEL;
   let q=0;
   for(const [dx,dz,dy] of [[0,0,0],[-1,0,0],[0,-1,0],[-1,-1,0],[0,0,-1],[-1,0,-1],[0,-1,-1],[-1,-1,-1]])
    if(openAt(x+dx,z+dz,y+dy))q++;
   // Project one-step stair-stepped diagonals back to the nearest physical
   // wall plane. Shared full-grid vertices are cached so no seams are left.
   if(q===0||q===8)return [X,Y,Z];
   let best=SEG*.81,correct=null;
   for(const p of group){
    if(!plan.support(p,X,Z,SEG*1.05))continue;
    const base=floorHeight(p,X,Z),height=wallCrown(p,base+roofHeight(p));
    const lateral=p.lateral(X,Z),along=p.along(X,Z);
    let type,dist;
    const wall=Math.abs(lateral)-p.width*.5-.032;
    if(Y>=base-.12&&Y<height+.04&&along>=-.04&&along<=p.dn+.04&&Math.abs(wall)<best){
     type='wall';dist=wall;best=Math.abs(wall);
    }
    const cap=along<p.dn*.5?along+.032:along-p.dn-.032;
    if(Y>=base-.12&&Y<height+.04&&Math.abs(lateral)<p.width*.53&&Math.abs(cap)<best){
     type='cap';dist=cap;best=Math.abs(cap);
    }
    if(Math.abs(Y-height)<best){type='roof';dist=Y-height;best=Math.abs(dist)}
    if(type==='wall')correct=[X+p.v*dist*Math.sign(lateral),Y,Z-p.u*dist*Math.sign(lateral)];
    if(type==='cap')correct=[X-p.u*dist,Y,Z-p.v*dist];
    if(type==='roof')correct=[X,Y-dist,Z];
   }
   return correct??[X,Y,Z];
  }
  const cache=new Map();
  const p=(x,z,y)=>{const k=(z*(nx+1)+x)*(ny+1)+y;let v=cache.get(k);if(!v){v=corner(x,z,y);cache.set(k,v)}return v};
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
   const support=columns[z*nx+x];
   if(!support)continue;
   const X=ox+(x+.5)*SEG,Z=oz+(z+.5)*SEG;
   for(let y=1;y<ny-1;y++)if(read(x,z,y)){
    const Y=oy+(y+.5)*LEVEL,m=material[idx(x,z,y)];
    if(!read(x-1,z,y)&&fit(X-SEG*.5,Z,Y))edge.push({kind:m,vertices:[p(x,z,y),p(x,z+1,y),p(x,z+1,y+1),p(x,z,y+1)]});
    if(!read(x+1,z,y)&&fit(X+SEG*.5,Z,Y))edge.push({kind:m,vertices:[p(x+1,z+1,y),p(x+1,z,y),p(x+1,z,y+1),p(x+1,z+1,y+1)]});
    if(!read(x,z-1,y)&&fit(X,Z-SEG*.5,Y))edge.push({kind:m,vertices:[p(x+1,z,y),p(x,z,y),p(x,z,y+1),p(x+1,z,y+1)]});
    if(!read(x,z+1,y)&&fit(X,Z+SEG*.5,Y))edge.push({kind:m,vertices:[p(x,z+1,y),p(x+1,z+1,y),p(x+1,z+1,y+1),p(x,z+1,y+1)]});
    if(!read(x,z,y+1)&&fit(X,Z,Y+LEVEL*.5)){
     if(support.some(q=>q.door&&floorHeight(q,X,Z)>plan.streetY(X,Z)-2.60))continue;
     edge.push({kind:0,vertices:[p(x,z,y+1),p(x+1,z,y+1),p(x+1,z+1,y+1),p(x,z+1,y+1)]});roofFaces++;
    }
   }
  }
 }
 return {edge,roofFaces};
}
