import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';
import {parkBeltProfile,parkBeltSpeed,parkBeltDistance,parkBeltPosition} from './park-exit6-profile.js';

const mat=(color,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const mix=(a,b,t)=>a+(b-a)*t, clamp=(p,a,b)=>Math.min(b,Math.max(a,p));
function textured(kind){
 const n=768,c=document.createElement('canvas'),b=document.createElement('canvas');c.width=c.height=b.width=b.height=n;
 const g=c.getContext('2d'),h=b.getContext('2d'),r=stateNoise(kind.length*587),a=g.createImageData(n,n),d=h.createImageData(n,n);
 const tile=kind==='tile',steel=kind==='steel',steps=kind==='step';
 const base=tile?[196,195,183]:steel?[155,154,151]:steps?[82,81,78]:[118,116,111];
 const strokes=Array.from({length:n},()=>r()-.5);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+y*n)*4,lines=steel?strokes[x]*.8+Math.sin(y*.06)*.11:steps?Math.cos(x*Math.PI/4)*.73:0;
  const spots=Math.sin(x*.019+y*.047)*1.8+Math.sin(x*.023-y*.059)*2.1+(r()-.5)*(steel?8:tile?7:36),v=steps?14:steel?11:3;
  for(let k=0;k<3;k++){a.data[i+k]=base[k]+spots+lines*v;d.data[i+k]=126+spots*.76+lines*(steps?50:8);}
  a.data[i+3]=d.data[i+3]=255;
 }
 g.putImageData(a,0,0);h.putImageData(d,0,0);
 if(tile){
  const sx=96,sy=128;
  for(let j=0;j<n;j+=sy){
   g.fillStyle='#a59e8c';g.fillRect(0,j,n,1.8);h.fillStyle='#777';h.fillRect(0,j,n,2.8);
   for(let i=0;i<n;i+=sx){
    const tone=r()>.49?'rgba(226,222,206,.100)':'rgba(91,84,69,.056)';
    g.fillStyle=tone;g.fillRect(i+1,j+2,sx-3,sy-4);
    g.fillStyle='#8f887a';g.fillRect(i,j,1.6,sy);h.fillStyle='#777';h.fillRect(i,j,2.3,sy);
    g.fillStyle='rgba(236,231,219,.36)';g.fillRect(i+1.5,j+2,sx-4,.76);
   }
  }
 }
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,b,{color:false}),
  bumpScale:steps?.009:steel?.0012:tile?.005:.027,roughness:steel?.34:steps?.66:tile?.36:.88,metalness:steel?.70:steps?.43:tile?.056:0,
  side:T.DoubleSide});
}
function strips(root,rows,mat){
 const pos=[],uv=[];
 const enter=(p,u,v)=>{pos.push(...p);uv.push(u,v);};
 for(let j=1;j<rows.length;j++){
  const d=rows[j],a=rows[j-1],v0=a[0],v1=d[0],left=a[1],right=d[1];
  for(let i=1;i<left.length;i++){
   for(const [p,u,v] of [[left[i-1],i-1,v0],[right[i-1],i-1,v1],[right[i],i,v1],[left[i-1],i-1,v0],[right[i],i,v1],[left[i],i,v0]])enter(p,u,v);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const o=new T.Mesh(g,mat);o.receiveShadow=true;root.add(o);return o;
}
function texWalls(root,S,P,x,h0,h1,m){
 const p=[],u=[];
 const V=(z,y,a,b)=>{p.push(x,y,z);u.push(a,b);};
 for(let i=1;i<S.length;i++){
  const a=S[i-1],b=S[i],y0=P(a),y1=P(b);
  V(a,y0+h0,a/1.37,h0/1.34);V(b,y1+h0,b/1.37,h0/1.34);V(b,y1+h1,b/1.37,h1/1.34);
  V(a,y0+h0,a/1.37,h0/1.34);V(b,y1+h1,b/1.37,h1/1.34);V(a,y0+h1,a/1.37,h1/1.34);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();
 const o=new T.Mesh(g,m);o.receiveShadow=true;root.add(o);
}

export function makeParkExit6EscalatorArt({length,rise,half=.53,quality='medium'}={}){
 if(!Number.isFinite(length)||length<3||!Number.isFinite(rise)||rise<.1||!(half>.30))throw new RangeError('Invalid Park 375 escalator geometry');
 const profile=s=>parkBeltProfile(length,rise,clamp(s,0,length));
 const speed=parkBeltSpeed(length,rise),arc=parkBeltDistance(length,rise,length);
 const arcAt=s=>parkBeltDistance(length,rise,s);
 const atArc=u=>parkBeltPosition(length,rise,clamp(u,0,arc));
 const low=quality==='low',k=landmarkKit('Park Street · escalator 375',quality),{group:root,box,rod,mat:cached,finish}=k;
 const steel=textured('steel'),tile=textured('tile'),steps=textured('step'),vault=textured('vault');
 const dt=.113,rows=Array.from({length:Math.ceil(length/dt)+1},(_,i)=>Math.min(length,dt*i)),W=half+.478;
 const enamel=cached(0x602e2f,.69,.09),pipe=cached(0x693939,.57,.12),pipeBand=cached(0x50332f,.52,.34),
  rubber=cached(0x232322,.55,.11),black=cached(0x2b2b29,.73,.09),edge=cached(0xa5a19a,.33,.58),ink=cached(0x4b4943,.74,.22),
  worn=cached(0x99844d,.75,.15),erg=cached(0x65696a,.37,.47),led=mat(0xfffff4,.40,.02);
 const stripe=enamel.clone();stripe.side=T.DoubleSide;
 led.emissive.setHex(0xf2f7f1);led.emissiveIntensity=1.79;
 const mbox=(group,m,x,y,z,w,h,d)=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;group.add(o);return o;
 };
 const face=(name,card,x,y,z,w,h,rot=0)=>{
  const m=print(T,640,230,(g,W,H)=>{
   g.fillStyle=card;g.fillRect(0,0,W,H);g.strokeStyle='#6c685b';g.lineWidth=11;g.strokeRect(7,9,W-14,H-18);
   g.fillStyle='#242522';g.font='bold 153px Arial';g.textAlign='center';g.fillText(name,W*.5,H*.735,W*.89);
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);mesh.position.set(x,y,z);mesh.rotation.y=rot;root.add(mesh);
 };
 for(const a of [-1,1]){
  texWalls(root,rows,profile,a*W,-.066,2.387,tile);
  strips(root,rows.map(s=>[s/1.72,[[a*W,profile(s)+2.387,s],[a*W,profile(s)+2.512,s]]]),stripe);
  strips(root,rows.map(s=>{
   const y=profile(s),f=Math.min(1,s/.65,(length-s)/.65),top=.62+Math.max(0,f)*.34;
   return [s/1.48,[[a*(half+.023),y-.023,s],[a*(half+.029),y+top-.11,s],
    [a*(half+.084),y+top-.061,s],[a*(half+.196),y+top-.095,s],[a*(half+.351),y+.40,s],[a*W,y+.306,s]]];
  }),steel);
  const rail=(s,off=0)=>{
   const y=profile(s),f=clamp(Math.min(s/.67,(length-s)/.67),0,1),u=f*f*(3-2*f);
   return [a*(half+.080+off),y+.663+.286*u,s];
  };
  const pN=Math.ceil(length/.24);
  for(let i=1;i<=pN;i++){
   const p=(i-1)*length/pN,q=i*length/pN;
   rod(rail(p),rail(q),.039,rubber,low?8:12);
   rod(rail(p,.030).map((v,i)=>i===1?v-.037:v),rail(q,.030).map((v,i)=>i===1?v-.037:v),.014,edge,8);
   rod([a*(half+.028),profile(p)+.065,p],[a*(half+.028),profile(q)+.065,q],.011,erg,8);
  }
  for(const s of [0,length]){
   const y=profile(s),sgn=s>0?-1:1;
   for(let i=0;i<11;i++){
    const theta=i/11*Math.PI*.5,h=(i+1)/11*Math.PI*.5,b=.302;
    rod([a*(half+.078),y+.36+b*Math.cos(theta),s+sgn*b*(1-Math.sin(theta))],
     [a*(half+.078),y+.36+b*Math.cos(h),s+sgn*b*(1-Math.sin(h))],.038,rubber,10);
   }
  }
  for(let s=.82;s<length-.82;s+=.95){
   box(a*(half+.288),profile(s)+.553,s,.037,.027,.036,edge);
   if(!low)box(a*(half+.14),profile(s)+.816,s,.022,.014,.018,ink);
  }
 }
 strips(root,rows.map(s=>{
  const r=profile(s);return [s/1.61,Array.from({length:11},(_,j)=>{
   const t=j*Math.PI/10;return [Math.cos(t)*W,r+2.509+.259*Math.sin(t),s];
  })];
 }),vault);
 // Left pipe and visible older conduit remain outside the usable belt.
 const N=Math.ceil(length/.30);
 for(let i=1;i<=N;i++){
  const p=(i-1)*length/N,q=i*length/N;
  for(const [x,y,r,m] of [[W-.117,2.404,.062,pipe],[W-.044,1.164,.021,erg],[W-.041,1.262,.023,ink]]){
   rod([x,profile(p)+y,p],[x,profile(q)+y,q],r,m,10);
  }
 }
 for(let s=.5;s<length-.26;s+=1.22){
  const y=profile(s);
  rod([W-.117,y+2.404,s-.036],[W-.117,y+2.404,s+.036],.071,pipeBand,12);
  rod([W-.122,y+2.45,s],[W-.13,y+2.54,s],.012,ink,8);
  rod([W-.025,y+1.16,s],[W-.051,y+1.258,s],.023,edge,7);
 }
 const slotZ=Math.min(2.18,length*.24),slotY=profile(slotZ)+1.32;
 box(-W+.009,slotY,slotZ,.031,.206,.169,ink);box(-W+.029,slotY,slotZ,.021,.174,.141,enamel);
 for(const y of [slotY-.052,slotY+.052])box(-W+.042,y,slotZ+.033,.013,.015,.025,edge);
 const brace=Math.min(4.3,length*.33);
 box(-W+.034,profile(brace)+1.43,brace,.067,2.17,.36,steel);
 // Dense single-lamp row following the grade. Fixtures are not portals;
 // this shell contains no end wall or black backing plate.
 for(let s=.71,index=0;s<length-.39;s+=.861,index++){
  const y=profile(s)+2.664,pitch=Math.atan2(profile(s+.04)-profile(s-.04),.08);
  mbox(root,steel,0,y,s,.345,.076,.79).rotation.x=-pitch;
  mbox(root,led,0,y-.042,s,.254,.015,.592).rotation.x=-pitch;
  if((index%4===0&&!low)||(index%6===0&&low)){
   const l=new T.PointLight(0xf7fcfa,4.8,3.48,2);l.position.set(0,y-.113,s);root.add(l);
  }
 }
 // Fixed landing combs terminate both ends; step instances are clipped
 // inside them, so the visible sill never swims with the moving belt.
 const landing=Math.min(.31,length*.06);
 for(const s of [0,length]){
  const y=profile(s),q=s===0?1:-1;
  box(0,y-.019,s+q*landing*.5,2*(half+.44),.035,landing,steel);
  box(0,y-.006,s+q*(landing-.033),2*half,.012,.055,worn);
  for(let i=0;i<62;i++){
   const x=(i-31+.5)*half/31;
   box(x,y+.001,s+q*(landing-.019),.0036,.007,.030,ink);
  }
 }
 face('375','#cbc5ad',-half-.221,profile(0)+.057,.012,.074,.027,Math.PI);
 const q=new T.Object3D(),pitch=.40,count=Math.ceil(arc/pitch)+3,lowerArc=arcAt(landing),upperArc=arcAt(length-landing);
 const tread=new T.InstancedMesh(new T.BoxGeometry(2*half-.043,1,1),steps,count);
 tread.name='Park 375 · moving combed step blocks';tread.frustumCulled=false;tread.receiveShadow=true;root.add(tread);
 finish();
 function update({time=0,running=true,night=0}={}){
  const p=running?((time*speed)%pitch+pitch)%pitch:0;
  for(let i=0;i<count;i++){
   const lo=-pitch+p+i*pitch,hi=lo+pitch,from=atArc(Math.max(lowerArc,lo)),to=atArc(Math.min(upperArc,hi));
   if(to<=from+.0001){q.position.set(0,-100,0);q.scale.set(.0001,.0001,.0001);}
   else{
    const y=profile(atArc(clamp(hi-.016,lowerArc,upperArc))),
     h=.048+Math.max(.0,y-profile(atArc(lo+.013))),d=Math.max(.0001,to-from-.009);
    q.position.set(0,y-h*.5,(from+to)*.5);q.scale.set(1,h,d);
   }
   q.updateMatrix();tread.setMatrixAt(i,q.matrix);
  }
  tread.instanceMatrix.needsUpdate=true;led.emissiveIntensity=1.74+.17*night;
 }
 update();
 return {root,update,profile};
}
