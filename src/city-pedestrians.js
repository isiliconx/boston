import * as T from 'three';
import {clamp,hash} from './city-materials.js';

const up=new T.Vector3(0,1,0),wing=new T.Vector3(),segmentMid=new T.Vector3(),rot=new T.Quaternion();
const neutral=[0x495356,0x605b52,0x6a4844,0x4a5266,0x647269,0x6c6a4f,0x7c6250,0xa29a88,0x30383f,0x6f5844,0x9d9983].map(c=>new T.Color(c));
const trouser=[0x3a444e,0x4b4c46,0x5c5d58,0x8d816c,0x383d46].map(c=>new T.Color(c));
const skin=[0xab7c61,0xc28e72,0xe0b592,0x92634c,0x654837,0xa17c66].map(c=>new T.Color(c));
const shoes=[0x35352e,0x2b2d2f,0x716857,0x605649].map(c=>new T.Color(c));
const hair=[0x3d3028,0x4f4537,0x252321,0x362323,0x6c5a43,0x706b61].map(c=>new T.Color(c));
const shadow=new T.Color(0x292e30);
const part=(list,t)=>list[Math.floor(t*list.length)%list.length];
const tau=Math.PI*2;
const range=(seed,tag)=>hash(seed,tag*389113+2541);
const modeSlots=14,maxParts=modeSlots*22;
export function streetWalk(a,b,width,side,yAt,clear,seed,crowd){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),u=dx/l,v=dz/l;
 if(l<25)return [];
 const phase=hash(seed,482),pad=Math.min(11,l*.20),pavement=width*.5+1.15+phase*.27;
 const enter=pad,leave=l-pad;
 const okay=t=>clear(a[0]+u*t-v*side*pavement,a[1]+v*t+u*side*pavement);
 // Split on blocked pavement, rail clearances, junctions and door zones.
 const route=[];let start=null,last=null;
 for(let t=enter;t<leave;t+=3.8){
  if(okay(t)){if(start===null)start=t;last=t;}
  else if(start!==null){route.push([start,last]);start=null;}
 }
 if(start!==null)route.push([start,last]);
 return route.filter(([a,b])=>b-a>=15.2).map(([t0,t1],i)=>{
  const x=a[0]+u*t0-v*side*pavement,z=a[1]+v*t0+u*side*pavement,x1=x+(t1-t0)*u,z1=z+(t1-t0)*v;
  const k=seed+i*317;
  return {x,z,x1,z1,y0:yAt(x,z),y1:yAt(x1,z1),u,v,l:t1-t0,
   speed:1.04+.52*range(k,1),seed:k,crowd:Math.min(crowd,t1-t0>49?2:1),forward:range(k,3)<.54};
 });
}
export function createPedestrians(world){
 const model=new T.SphereGeometry(1,8,5);
 const fabric=new T.MeshStandardMaterial({color:0xffffff,roughness:.96,metalness:0});
 const mesh=new T.InstancedMesh(model,fabric,maxParts);
 mesh.name='Limited street pedestrian ambience';
 mesh.receiveShadow=true;mesh.visible=false;mesh.frustumCulled=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(mesh);
 const O=new T.Object3D(),a=[],b=[];
 let lastTime=NaN,lastEdition=-1,lastEye=new T.Vector3(Infinity,0,0),visiblePeople=0;
 function update(eye,time,tiles,night,wet,quality,edition){
  if(quality==='low'||eye.y>65){mesh.visible=false;visiblePeople=0;return;}
  if(Math.abs(time-lastTime)<.041&&lastEye.distanceToSquared(eye)<1.7&&edition===lastEdition)return;
  lastTime=time;lastEye.copy(eye);lastEdition=edition;
  const radius=night>.88?72:quality==='high'?130:103,candidates=[];
  for(const tile of tiles){
   if(!tile.walkers?.length)continue;
   const ox=tile.g.position.x,oz=tile.g.position.z;
   for(const p of tile.walkers){
    const ux=p.x+ox,uz=p.z+oz;
    if(Math.hypot(ux-eye.x,uz-eye.z)>radius+p.l)continue;
    for(let j=0;j<p.crowd;j++){
     const seed=p.seed+j*798601,step=p.speed*(.91+.16*range(seed,21));
     const sign=(p.forward?1:-1)*(j%2?-1:1),phase=range(seed,4);
     const cycle=p.l+8+range(seed,30)*8;
     const offset=((time*step+phase*cycle)%cycle+cycle)%cycle;
     if(offset<1.6||offset>p.l-1.6)continue;
     if(night>.77&&range(seed,27)<.55||wet>.62&&range(seed,30)<.46)continue;
     const d=sign===1?offset:p.l-offset,u=ux+p.u*d,v=uz+p.v*d;
     const distance=Math.hypot(u-eye.x,v-eye.z);
     if(distance<2.45||distance>radius)continue;
     candidates.push({d:distance,u,v,y:p.y0+(p.y1-p.y0)*d/p.l,p,seed,sign,traveled:offset});
    }
   }
  }
  candidates.sort((a,b)=>a.d-b.d);
  let cursor=0;visiblePeople=0;
  for(const person of candidates.slice(0,quality==='high'?modeSlots:10)){
   if(cursor+22>maxParts)break;
   visiblePeople++;
   const {u,v,y,p,seed,sign,traveled}=person;
   const height=1.55+range(seed,6)*.33,ratio=height/1.70,hip=.86*ratio,shoulder=1.385*ratio;
   const st=traveled/(.64+range(seed,18)*.13)*Math.PI+range(seed,22)*tau;
   const step=.255+range(seed,7)*.083,bob=Math.cos(st*2.)*.021;
   const ux=p.u*sign,uz=p.v*sign,rx=uz,rz=-ux;
   rot.setFromAxisAngle(up,Math.atan2(ux,uz));
   const coat=part(neutral,range(seed,11)),pants=part(trouser,range(seed,12)),complexion=part(skin,range(seed,13)),boots=part(shoes,range(seed,14)),hairColor=part(hair,range(seed,15));
   const torso=.167*ratio*(.89+range(seed,26)*.27);
   const world=(out,x,h,z)=>{out[0]=u+rx*x+ux*z;out[1]=y+h;out[2]=v+rz*x+uz*z;return out;};
   function save(c){
    O.updateMatrix();mesh.setMatrixAt(cursor,O.matrix);mesh.setColorAt(cursor,c);cursor++;
   }
   function ell(x,h,z,w,k,l,c){
    world(a,x,h,z);O.position.set(...a);O.scale.set(w,k,l);O.quaternion.copy(rot);save(c);
   }
   function limb(x,h,z,x1,h1,z1,width,depth,c){
    world(a,x,h,z);world(b,x1,h1,z1);
    wing.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=wing.length();
    segmentMid.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    O.position.copy(segmentMid);O.quaternion.setFromUnitVectors(up,wing.multiplyScalar(1/Math.max(.0001,len)));
    O.scale.set(width,len*.55+width*.22,depth);save(c);
   }
   ell(0,.025,0,.19,.012,.255,shadow);
   ell(0,hip+bob+.01,.0,torso*.91,.14*ratio,.103*ratio,pants);
   ell(0,hip+bob+.31*ratio,-.006,torso,.31*ratio,.126*ratio,coat);
   ell(0,shoulder+bob+.040*ratio,.015,.054*ratio,.087*ratio,.059*ratio,complexion);
   ell(0,height-.106*ratio+bob,.023,.085*ratio,.113*ratio,.083*ratio,complexion);
   ell(0,height-.070*ratio+bob,.003,.087*ratio,.088*ratio,.081*ratio,hairColor);
   for(const side of [-1,1]){
    const phase=st+(side===1?Math.PI:0),drive=Math.sin(phase),lift=Math.max(0,Math.cos(phase))*.092;
    const foot=.061+lift,toe=drive*step,knee=.421*ratio+lift*.39,kneez=toe*.56+.079;
    const px=side*.085*ratio;
    limb(px,hip+bob*.7,.002,px,knee,kneez,.078*ratio,.075*ratio,pants);
    limb(px,knee,kneez,px,foot+.052,toe,.058*ratio,.061*ratio,pants);
    ell(px,foot*.57,toe+.052,.061*ratio,.040*ratio,.116*ratio,boots);
    const ax=side*torso*.96,ay=shoulder+bob-.064,z0=0,ey=1.101*ratio+bob,ez=-drive*.105;
    const hx=ax+side*.034*ratio,hy=.931*ratio+bob,hz=-drive*.173+.042;
    limb(ax,ay,z0,hx,ey,ez,.063*ratio,.072*ratio,coat);
    limb(hx,ey,ez,hx,hy,hz,.048*ratio,.052*ratio,coat);
    ell(hx,hy-.024,hz,.038*ratio,.058*ratio,.039*ratio,complexion);
   }
   if(range(seed,33)>.75){
    const bag=part(neutral,range(seed,36));
    ell(-.034,1.188*ratio+bob,-.127,.137*ratio,.201*ratio,.081*ratio,bag);
    limb(.070,1.354*ratio+bob,.035,.105,.995*ratio+bob,.079,.015,.018,bag);
   }
  }
  mesh.count=cursor;mesh.visible=cursor>0;
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
 return {update,stats(){return visiblePeople},dispose(){mesh.removeFromParent();mesh.dispose();model.dispose();fabric.dispose()}};
}
