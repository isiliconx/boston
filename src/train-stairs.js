import {carSideX,insideFloor,sideDoors} from './trainSpec.js';

// Shared analytic support geometry; all coordinates are in the modeled car
// section's local metres before articulation. x bounds are positive outboard
// distances; signed extents are obtained by multiplying by side.
const exterior={
 type7:{tops:[.500,.660,.818],run:.190,lip:.133},
 pcc:{tops:[.455,.663],run:.215,lip:.140},
 type8:{tops:[.505,.672],run:.200,lip:.074},
};
export function trainStair(p,z,side=1){
 const cfg=exterior[p?.id],floor=p&&insideFloor(p,z);
 if(!cfg||!Number.isFinite(z)||p.id==='type8'&&floor<p.floor+.15)return null;
 const s=side<0?-1:1;
 if(!sideDoors(p,s).some(at=>Math.abs(at-z)<1e-5))return null;
 const low=cfg.tops[0]-.030;
 const outer=Math.min(p.width*.5+.016,carSideX(p,low)+cfg.lip);
 const inner=outer-cfg.run*cfg.tops.length;
 const width=p.doorW-.075;
 const treads=cfg.tops.map((y,i)=>({
  minX:outer-(i+1)*cfg.run,maxX:outer-i*cfg.run,z,width,y,
 }));
 return {side:s,z,width,minZ:z-width*.5,maxZ:z+width*.5,outer,inner,
  low,floor,sillY:cfg.tops[0],plane:carSideX(p,p.windowBottom-.04)+(p.heritage?-.043:.024),
  top:Math.min(p.shoulder-.12,floor+p.doorH),treads};
}

export function stairSurfaceY(stair,x,z,epsilon=0){
 if(!stair||x>stair.outer+epsilon||z<stair.minZ-epsilon||z>stair.maxZ+epsilon)return null;
 if(x<stair.inner)return stair.floor;
 for(let i=stair.treads.length-1;i>=0;i--){
  const r=stair.treads[i];
  if(x>=r.minX-epsilon&&x<=r.maxX+epsilon)return r.y;
 }
 return null;
}

// Internal passenger deck transitions are longitudinal, not additional
// exterior boarding doors. These dimensions follow sectionBody.
export function trainAisleStair(p,end=1){
 if(p?.id!=='type8'&&p?.id!=='type9')return null;
 const s=end<0?-1:1;
 if(p.id==='type9')return {end:s,lower:p.floor,upper:p.floor+.28,lowerEnd:6.62,upperStart:6.62,treads:[]};
 return {end:s,lower:p.floor,upper:p.floor+.44,lowerEnd:6.00,upperStart:6.25,
  treads:[{minZ:6.00,maxZ:6.25,y:p.floor+.23}]};
}
