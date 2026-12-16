import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mapped,stateNoise} from './landmark-state-materials.js';

const cap=(v,a,b)=>Math.min(b,Math.max(a,v));
function canvas(w,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];
}
function grit(g,w,h,rand,strength,tint=0){
 const q=g.getImageData(0,0,w,h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=(i+j*w)*4;
  const n=(rand()-.5)*strength+Math.sin(i*.045+j*.038)*tint+Math.sin(i*.018-j*.016)*tint*.66;
  for(let l=0;l<3;l++)q.data[k+l]+=n;
 }
 g.putImageData(q,0,0);
}
function tile({floor=false}={}){
 const N=768,[c,g]=canvas(N),[b,h]=canvas(N),rng=stateNoise(floor?732:522);
 const row=8,col=8,dx=N/col,dy=N/row;
 g.fillStyle=floor?'#6e6852':'#b9b6a4';g.fillRect(0,0,N,N);
 h.fillStyle='#7a7a7a';h.fillRect(0,0,N,N);
 for(let j=0;j<row;j++)for(let i=0;i<col;i++){
  const x=i*dx,y=j*dy,k=floor?1.55:1.08;
  const q=Math.round((floor?172:205)+(rng()-.49)*(floor?14:9));
  const tone=d=>`rgb(${q+d},${q+d-(floor?4:3)},${q+d-(floor?22:13)})`;
  const grad=g.createLinearGradient(x,y,x+dx*.55,y+dy);
  grad.addColorStop(0,tone(4));grad.addColorStop(.32,tone(0));grad.addColorStop(1,tone(-3));
  g.fillStyle=grad;g.fillRect(x+k,y+k,dx-2*k,dy-2*k);
  h.fillStyle='#a1a1a1';h.fillRect(x+k,y+k,dx-2*k,dy-2*k);
  h.fillStyle='#ababab';h.fillRect(x+k+.8,y+k+.6,dx-2*k-1.6,dy-2*k-1.2);
  if(floor&&rng()>.81){
   g.strokeStyle='rgba(72,61,42,.14)';g.lineWidth=.88;
   g.beginPath();g.moveTo(x+10,y+20);g.quadraticCurveTo(x+dx*.44,y+dy*.53,x+dx*.72,y+dy*.50);g.stroke();
  }
 }
 grit(g,N,N,rng,floor?10:4.3,floor?2.4:1.4);
 const ctex=mapped(T,c),htex=mapped(T,b,{color:false});
 return new T.MeshStandardMaterial({map:ctex,bumpMap:htex,bumpScale:floor?.006:.0038,roughness:floor?.67:.45,color:0xe4dfcc});
}
function ceilingTexture(){
 const N=768,[c,g]=canvas(N),rng=stateNoise(7028);
 g.fillStyle='#bcb7a1';g.fillRect(0,0,N,N);
 for(let i=0;i<270;i++){
  const x=rng()*N,y=rng()*N,r=5+rng()*57;
  for(const xx of [-N,0,N])for(const yy of [-N,0,N]){
   if(x+xx+r<0||x+xx-r>N||y+yy+r<0||y+yy-r>N)continue;
   const gg=g.createRadialGradient(x+xx,y+yy,0,x+xx,y+yy,r);
   gg.addColorStop(0,i%4?'rgba(80,66,50,.11)':'rgba(248,239,215,.13)');gg.addColorStop(1,'rgba(84,75,64,0)');
   g.fillStyle=gg;g.fillRect(x+xx-r,y+yy-r,r*2,r*2);
  }
 }
 grit(g,N,N,rng,27,1.7);
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,c,{color:false}),bumpScale:.0105,roughness:.91});
}
function mural(){
 // Original diagram, drawn for the tile wall rather than sampling a
 // photograph. Loose route-inspired curves are not directional signage.
 const W=1536,H=768,[c,g]=canvas(W,H),[b,h]=canvas(W,H),rand=stateNoise(1727);
 g.fillStyle='#171b1b';g.fillRect(0,0,W,H);
 h.fillStyle='#8a8a8a';h.fillRect(0,0,W,H);
 for(let i=0;i<W;i+=128)for(let j=0;j<H;j+=128){
  const shade=26+Math.round(rand()*5),bump=139+Math.round(rand()*6);
  g.fillStyle=`rgb(${shade-4},${shade},${shade-1})`;g.fillRect(i+1,j+1,126,126);
  h.fillStyle=`rgb(${bump},${bump},${bump})`;h.fillRect(i+1,j+1,126,126);
 }
 grit(g,W,H,rand,7,2);grit(h,W,H,rand,30,10);
 const routes=[
 ['#b65438',7,'M 0 480 H 565 Q 660 480 660 380 V -60'],
 ['#765488',6,'M -10 57 H 1055 Q 1155 57 1198 89 L 1536 194'],
 ['#5d8059',7,'M 822 783 V 385 Q 822 320 892 320 H 1320 Q 1401 320 1427 347'],
 ['#3e5e8e',5,'M -20 285 H 188 Q 256 285 256 346 V 396 Q 256 463 335 463 H 409'],
 ['#755386',7,'M -20 583 H 132 C 185 583 180 547 251 547 H 314 C 416 547 371 697 458 709 C 549 721 517 636 545 610 C 577 579 647 606 696 564 H 778 Q 864 564 912 513 H 1045'],
 ['#a36b3f',5,'M 1133 -20 V 464 Q 1133 531 1185 531 H 1540']
 ];
 g.lineCap='round';g.lineJoin='round';
 for(const [color,n,path] of routes){g.strokeStyle=color;g.lineWidth=n;g.stroke(new Path2D(path));}
 for(const [x,y,rx,ry,color] of [[1134,65,12,36,'#a36b3f'],[1431,347,13,29,'#566747'],[408,463,11,14,'#3e5e8e']]){
  g.strokeStyle=color;g.lineWidth=4;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.stroke();
 }
 grit(g,W,H,rand,2,0);
 return new T.MeshPhysicalMaterial({map:mapped(T,c,{tile:false}),bumpMap:mapped(T,b,{tile:false,color:false}),bumpScale:.017,
  roughness:.25,metalness:.08,clearcoat:.73,clearcoatRoughness:.23});
}
const std=(color,roughness=.76,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function box(g,m,x,y,z,w,h,d){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);o.receiveShadow=true;return o;
}
function rod(g,m,start,end,r,sides=10){
 const a=new T.Vector3(...start),b=new T.Vector3(...end),v=b.clone().sub(a);
 const o=new T.Mesh(new T.CylinderGeometry(r,r,v.length(),sides),m);o.position.copy(a).lerp(b,.5);
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());g.add(o);return o;
}
function side(g,m,a,b,y0,y1,tileSpan=0,u0=0,u1=1){
 const [,z0]=a,[,z1]=b,dist=Math.hypot(b[0]-a[0],z1-z0),geo=new T.PlaneGeometry(dist,y1-y0);
 if(tileSpan){
  const uv=geo.attributes.uv;
  for(let i=0;i<4;i++)uv.setXY(i,uvw(uv.getX(i),u0,u1),uv.getY(i));
 }else{
  const uv=geo.attributes.uv;
  for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)*dist/2.32+u0,uv.getY(i)*(y1-y0)/2.32);
 }
 const o=new T.Mesh(geo,m);o.position.set((a[0]+b[0])*.5,(y0+y1)*.5,(z0+z1)*.5);
 o.rotation.y=-Math.atan2(z1-z0,b[0]-a[0]);o.receiveShadow=true;g.add(o);return o;
}
const uvw=(u,a,b)=>a+(b-a)*u;
function horizontal(g,m,x,z,width,length,y,up){
 const geo=new T.PlaneGeometry(width,length),uv=geo.attributes.uv;
 for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)*width/(up?1.68:3.4),uv.getY(i)*length/(up?1.68:3.4));
 const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.x=(up?-1:1)*Math.PI*.5;o.receiveShadow=true;g.add(o);return o;
}
function lit(g,color,energy,x,y,z,distance){
 const l=new T.PointLight(color,energy,distance,2);l.position.set(x,y,z);g.add(l);return l;
}
export function makeUnpaidCorridorSurfaces({flavor='transition'}={}){
 const wall=tile(),floor=tile({floor:true}),ceiling=ceilingTexture();
 wall.side=floor.side=ceiling.side=T.DoubleSide;
 if(flavor==='lobby'){wall.color.set(0xdfd6cb);floor.color.set(0xbb8a73);}
 return {wall,floor,ceiling};
}
export function makeSouthTerminalUnpaidCorridor({quality='medium',length=30,width=3.75}={}){
 if(!Number.isFinite(length)||length<=0||!Number.isFinite(width)||width<=0)throw new RangeError('Corridor requires positive finite dimensions');
 const root=new T.Group();root.name='South Station · Unpaid terminal to subway corridor';
 const H=2.44,half=width*.5,clear=Math.min(2.69,width-.20),frameX=clear*.5+.069,brass=std(0x676753,.43,.63),
  brushed=std(0x909990,.44,.65),rubber=std(0x383a31,.90),red=std(0x73322b,.71,.12),seam=std(0x756d56,.91),
  shaft=std(0xa6a08c,.62,.23),tileWall=tile(),floor=tile({floor:true}),paint=ceilingTexture(),diagram=mural();
 const liner=new T.MeshPhysicalMaterial({color:0xd0c6a8,transparent:true,opacity:.21,roughness:.19,metalness:.03,
  depthWrite:false,side:T.DoubleSide,reflectivity:.56});
 const emit=new T.MeshStandardMaterial({color:0xf0ead5,emissive:0xf6edc7,emissiveIntensity:1.65,roughness:.41});
 tileWall.side=T.DoubleSide;diagram.side=T.DoubleSide;
 horizontal(root,floor,0,length*.5,width,length,0,true);
 horizontal(root,paint,0,length*.5,width,length,H,false);
 box(root,seam,.06,H-.009,length*.54,.0085,.015,length*.918);
 box(root,shaft,0,.026,.078,clear+.075,.035,.104);
 // Solid painted door pockets sit outside the opening. The thin frames
 // hold actual sidelights; the middle remains open onto the terminal.
 box(root,red,0,2.291,.027,clear+.205,.235,.132);
 box(root,brushed,0,2.132,.061,clear+.204,.095,.116);
 box(root,rubber,0,2.088,.117,clear+.126,.019,.034);
 for(const a of [-1,1]){
  const sx=a*frameX,left=Math.max(.055,half-frameX-.029),xPanel=a*(frameX+.013+left*.5);
  box(root,red,sx,1.055,.038,.137,2.11,.224);
  box(root,brushed,sx-a*.044,1.060,.132,.037,2.100,.029);
  box(root,brushed,xPanel,.945,.083,left,.041,.058);
  box(root,brushed,xPanel,2.063,.083,left,.041,.058);
  box(root,brushed,xPanel,.102,.083,left,.057,.058);
  box(root,liner,xPanel,1.095,.081,left,1.936,.029);
  box(root,shaft,xPanel,.217,.084,left,.227,.036);
  // Inner glazed returns read at an oblique angle, rather than being
  // hidden completely behind the tile shoulder from the corridor.
  const q=a*(frameX-.061),w=.041;
  box(root,brushed,q,.999,.166,w,1.982,.041);
  box(root,liner,q+a*.069,1.123,.192,.142,1.870,.018);
  box(root,brushed,q+a*.081,.968,.205,.159,.033,.034);
 }
 // The near cheeks narrow first, then ease outward to the long tiled
 // shaft. The black tile follows the existing left-hand return.
 const z1=Math.min(1.15,length*.18),z2=Math.min(2.05,length*.29),
  turn=Math.min(3.30,length*.44),mEnd=Math.min(7.10,length*.75);
 for(const a of [-1,1]){
  const w0=Math.min(half,frameX+.12),shoulder=Math.min(half,w0+(a<0?.13:.07));
  const path=[[a*w0,0],[a*w0,z1],[a*shoulder,z2],[a*half,turn],[a*half,mEnd],[a*half,length]];
  for(let i=0;i<path.length-1;i++){
   const p=path[i],q=path[i+1];
   const isArt=a<0&&i>=2&&i<=3;
   if(isArt){
    const f=(p[1]-z2)/(mEnd-z2),t=(q[1]-z2)/(mEnd-z2);
    // Higher Z reads first in the photograph looking back to the hall.
    side(root,diagram,p,q,.028,H,1,1-f,1-t);
   }else side(root,tileWall,p,q,0,H,0,p[1]/2.32);
   rod(root,rubber,[p[0]-a*.011,.030,p[1]],[q[0]-a*.011,.030,q[1]],.019,6);
  }
  const rails=path.map(([x,z],i)=>[x-a*.077,i===1?z+.10:z]).slice(1);
  if(rails.length)rails.at(-1)[1]-=.35;
  for(const yy of [.523,.895]){
   for(let i=0;i<rails.length-1;i++){
    const [xa,za]=rails[i],[xb,zb]=rails[i+1],ha=yy+(i===0?.065:0),hb=yy+(i===0?.021:0);
    rod(root,brass,[xa,ha,za],[xb,hb,zb],.0226,12);
    const len=zb-za;
    for(let d=.32;d<len-.04;d+=1.08){
     const x=uvw(d/len,xa,xb),z=za+d,y=uvw(d/len,ha,hb);
     rod(root,brushed,[x+a*.061,y-.092,z],[x+a*.065,y-.060,z],.032,10);
     rod(root,brass,[x+a*.064,y-.075,z],[x,y-.013,z],.0122,8);
    }
   }
   if(rails.length>1){
    const [x,z]=rails[0];
    rod(root,brass,[x,yy+.065,z],[x+a*.073,yy+.087,z-.087],.021,8);
   }
  }
 }
 // Rear concrete cap, metal access plates, and the warm reflected light
 // of the terminal beyond the glazing. There is no gate here.
 const step=Math.min(3.35,length*.215),n=Math.max(1,Math.floor(length/step));
 for(let i=0;i<n;i++){
  const z=Math.min(length-.18,.55+i*step),cold=i%3===2;
  const x=i===0?.02:i%2?-.35:-half+.28;
  const w=i===0?1.01:i%2===0?.26:.63,d=i===0?.54:i%2===0?1.04:.42;
  box(root,shaft,x,H-.045,z,w+.05,.093,d+.055);
  box(root,emit,x,H-.092,z,w,.017,d);
  for(const j of [-1,1])box(root,shaft,x+j*w*.498,H-.103,z,.017,.026,d+.009);
  if(i===0||quality!=='low'||i%2===0)lit(root,cold?0xf0fff2:0xfff1cb,i===0?7.8:5.3,x,H-.163,z,4.3);
 }
 for(let i=0;i<5;i++){
  const z=length*(.13+i*.155),o=box(root,shaft,.19,H-.012,z,.55,.032,.227);
  box(root,seam,.19,H-.022,z,.525,.012,.205);o.rotation.y=.014*Math.sin(i*4);
 }
 const xf=half-.026,zf=Math.min(length*.45,5.0);
 box(root,shaft,xf,1.18,zf,.056,.208,.145);
 box(root,red,xf-.040,1.178,zf,.043,.165,.098);
 box(root,shaft,xf-.063,1.235,zf,.006,.038,.082);
 lit(root,0xffc491,3.7,.025,2.08,.30,2.45);
 // Instancing is not necessary for this corridor. Batch static solids
 // so tiny brackets, clips and fixture eaves do not each add draws.
 const batches=new Map();
 for(const m of root.children){
  if(!m.isMesh||m.material.transparent)continue;
  const key=m.material.id+':'+m.receiveShadow;if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(m);
 }
 for(const ms of batches.values()){
  if(ms.length<2)continue;
  const indexed=ms.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});
  const out=mergeGeometries(indexed);indexed.forEach(g=>g.dispose());if(!out)continue;
  const mesh=new T.Mesh(out,ms[0].material);mesh.receiveShadow=ms[0].receiveShadow;root.add(mesh);
  ms.forEach(m=>{root.remove(m);m.geometry.dispose();});
 }
 return {root,clearOpening:clear,ceilingHeight:H};
}
