// Track-local irradiance evaluated once into station vertices. Light sources
// are the modeled diffusers, not a sinusoidal band repeated along the floor.
// No pass, point light, light-map texture, or runtime per-pixel loop.
const clamp=(q,a,b)=>Math.min(b,Math.max(a,q));
const squaredExp=q=>Math.exp(-(q*q));
const SIZE=6.4,RANGE=13.4;
const lift={aquarium:1.18,kendall:1.16,atrium:1.12,park:1.13,historic:1.04,north:1.065,south:1.05};
// Area lights near a moving viewer must be selected from fixed modeled
// fixtures. Keep buffer slots fixed, never drag an invisible light with the rider.
export function stationPracticalSet(grid,eye,count){
 const from=Math.floor((eye-28)/SIZE),to=Math.floor((eye+28)/SIZE);
 const picked=[];
 for(let k=from;k<=to;k++)for(const p of grid.get(k)??[]){
  const distance=Math.abs(p.d-eye);
  if(distance>28||p.wallSide)continue;
  picked.push({p,weight:distance+.24/Math.max(.1,p.flux)});
 }
 picked.sort((a,b)=>a.weight-b.weight||a.p.d-b.p.d||a.p.x-b.p.x);
 return picked.slice(0,count).map(({p})=>p);
}

export function stationIrradiance(kind,{reflectance=.47}={}){
  const grid=new Map();
  const practical=(x,y,d,w,length,{warm=false,axis='long',wallSide=0,power=1}={})=>{
    const k=Math.floor(d/SIZE),points=grid.get(k)??[];
    const width=Math.max(.035,w),long=Math.max(.08,length);
    if(![x,y,d,width,long,power].every(Number.isFinite)||power<=0)return;
    points.push({x,y,d,width,length,axis,power,dx:(axis==='cross'?long:width)*.455,dz:(axis==='cross'?width:long)*.448,
      flux:Math.sqrt(width*long)*2.15*power,wallSide,warm});
    grid.set(k,points);
  };
  const active=(x,y,d,{role='floor',side=0}={})=>{
    const start=Math.floor((d-RANGE)/SIZE),end=Math.floor((d+RANGE)/SIZE);
    let direct=0,ambient=0,bounce=0,warm=0,cool=0;
    for(let k=start;k<=end;k++)for(const q of grid.get(k)??[]){
      const dx=q.x-x,dz=q.d-d,dy=q.y-y,xr=Math.abs(dx),zr=Math.abs(dz);
      if(xr>9.8||zr>=RANGE)continue;
      // Rectangular emitter footprint. Soften the endpoints of the tube,
      // not the whole field, so paired tubes do not dissolve into each other.
      const xx=Math.max(0,xr-q.dx),zz=Math.max(0,zr-q.dz),h=Math.max(.26,Math.abs(dy));
      const oriented=role==='wall'?(side?Math.max(.02,-side*dx):xr):role==='roof'?
        Math.max(.06,-dy):Math.max(.02,dy);
      const beam=role==='roof'?.145:q.wallSide?Math.max(.02,-q.wallSide*dx):Math.max(.023,dy);
      const q2=.67+xx*xx+zz*zz+h*h;
      // Taper to zero at the sample neighbourhood, even if the next 6.4 m
      // bucket begins right at the light. This prevents streaming seams.
      const edge=clamp((RANGE-zr)/2.6,0,1);
      const tail=edge*edge*(3-2*edge);
      const gain=q.flux*beam*oriented/(q2*q2)*tail;
      direct+=gain;
      if(q.warm)warm+=gain;else cool+=gain;
      // Broad interreflection spends less energy against the ceramic if
      // this side of the fixture is occluded, but keeps corners readable.
      const backwave=q.flux/(4.45+xx*xx+zz*zz+h*h)*.044*tail;
      ambient+=backwave*(role==='roof'?.64:1);
      // First diffuse reflection travels from each fixed source through a
      // broad floor/wall footprint. Successive bounces rapidly decay with
      // enclosure reflectance; this is analytic, not a Cycles station bake.
      const r=clamp(reflectance,.2,.72),multi=r/(1-.42*r);
      const wallVisibility=role==='wall'?clamp(oriented/.72,.08,1.):1.;
      bounce+=q.flux*multi*wallVisibility*tail*(role==='roof'?.128:role==='wall'?.084:.055)/
       (5.35+.82*xx*xx+.31*zz*zz+.34*h*h);
    }
    const bake=role==='floor'?.442:role==='wall'?.486:.485;
    const localClean=.962+.024*Math.sin(d*.093+x*.55)+.026*Math.sin(d*.317+x*.869+.55*Math.cos(d*.024));
    const core=direct/(.32+direct);
    const shade=localClean*(bake+(lift[kind]??1.06)*(.82*Math.sqrt(direct)+.141*core+1.1*ambient+bounce));
    const temperature=.095*warm/(.45+warm)-.024*cool/(.61+cool);
    return [
      clamp(shade*(1+temperature*1.02),.335,1.64),
      clamp(shade*(1-.072*temperature),.335,1.58),
      clamp(shade*(1-temperature*1.37),.334,1.57)
    ];
  };
  return {practical,active,nearby:(eye,count)=>stationPracticalSet(grid,eye,count)};
}
export function bakeContact(rgb,ratio){
  return rgb.map((v,i)=>v*ratio*(i===2?.963+.037*ratio:1));
}
export function wallFoot(y,d,railFloor){
  const h=Math.max(0,y-railFloor),grain=.96+.028*Math.sin(d*.628+Math.sin(d*.17));
  const contact=.52+.32*(1-squaredExp(h/.23))+.16*(1-squaredExp(h/.77));
  return Math.min(1,contact*grain);
}

// The top of both platform edges shares the light that falls on the walking
// deck. The vertical underside is screened by the overhanging slab.
export function deckEdgeShade(active,floor,face=0){
  return (x,y,d)=>{
    const a=active(x,Math.max(floor,y),d,{role:'floor'});
    if(!face)return bakeContact(a,.86);
    const below=Math.max(0,floor-y),occlusion=.48+.18*squaredExp(below/.18);
    const seams=.973+.022*Math.cos(d*2.23+.75*Math.cos(d*.38));
    return bakeContact(a,occlusion*seams);
  };
}
