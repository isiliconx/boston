import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {mapped,masonry,print,stateNoise} from './landmark-state-materials.js';
import {SOUTH_DEWEY_CROSSING_LAYOUT as D} from './south-dewey-crossing-layout.js';
import {SOUTH_DEWEY_SIDEWALKS as S,SOUTH_DEWEY_FINANCIAL_CURB_JOIN as J,southDeweyGrade as G,nearestSouthCross,southDeweySurface} from './south-dewey-walk.js';
import {southPointIn} from './south-mezzanine-layout.js';
import {makeSouthOutmainArt} from './south-outmain-art.js';

const mix=(a,b,t)=>a+(b-a)*t,divide=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)],xy=o=>[o.x,o.z];
const f=Object.freeze;
function roadTexture(){
 const N=768,c=document.createElement('canvas'),h=document.createElement('canvas');c.width=c.height=h.width=h.height=N;
 const g=c.getContext('2d'),b=h.getContext('2d'),d=g.createImageData(N,N),e=b.createImageData(N,N),rr=stateNoise(28916);
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){
  const i=(x+z*N)*4,noise=rr(),n=Math.sin(x*.073+Math.sin(z*.021)*3)*Math.cos(z*.106+Math.cos(x*.033))*3+Math.sin(z*.04-x*.033)*1.79;
  const q=78+n+15*(noise-.49)+(rr()>.976?15:0);
  d.data[i]=q+1;d.data[i+1]=q;d.data[i+2]=q-2;d.data[i+3]=255;e.data[i]=e.data[i+1]=e.data[i+2]=132+n*1.58+noise*22;e.data[i+3]=255;
 }
 g.putImageData(d,0,0);b.putImageData(e,0,0);
 for(let i=0;i<190;i++){
  const x=rr()*N,z=rr()*N,w=12+rr()*110,stretch=3+rr()*24;
  for(const u of [-N,0,N])for(const v of [-N,0,N]){
   g.save();g.translate(x+u,z+v);g.scale(w,stretch);const grad=g.createRadialGradient(0,0,0,0,0,1);
   grad.addColorStop(0,i%4?'rgba(38,39,37,.08)':'rgba(162,155,140,.085)');grad.addColorStop(1,'rgba(40,39,36,0)');g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
  }
 }
 const m=new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,h,{color:false}),bumpScale:.011,color:0xcfcfcf,roughness:.828});
 m.side=T.DoubleSide;return m;
}
function grassMaterial(kind) {
 const W=768,c=document.createElement('canvas');c.width=c.height=W;const b=c.getContext('2d'),d=b.createImageData(W,W),rng=stateNoise(kind===1?3187:99247);
 for(let y=0;y<W;y++)for(let x=0;x<W;x++){
  const i=(x+y*W)*4,a=rng(),brown=Math.pow((1+Math.sin(x*.012+Math.sin(y*.093)))*(1+Math.cos(y*.031-x*.022))*.249,2),n=(a-.42)*37;
  const g=kind===1?74:91;d.data[i]=(kind===1?70:63)+n+brown*34;d.data[i+1]=g+n+brown*12;d.data[i+2]=(kind===1?39:31)+n*.65+brown*9;d.data[i+3]=255;
 }
 b.putImageData(d,0,0);
 for(let j=0;j<9800;j++){
  const a=rng()*W,k=rng()*W,span=.4+rng()*2.7; b.lineWidth=.38+rng()*.5;
  b.strokeStyle=j%3===0?'rgba(173,161,81,.19)':j%2?'rgba(32,45,17,.14)':'rgba(120,121,56,.14)';
  b.beginPath();b.moveTo(a,k);b.lineTo(a+(rng()-.4)*2.6,k+span);b.stroke();
 }
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,c,{color:false}),bumpScale:.008,color:0xb8b5a4,roughness:.96,side:T.DoubleSide});
}
const nearest=(x,z,list)=>list.slice(1).reduce((best,b,i)=>{
 const a=list[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
 return Math.min(best,Math.hypot(x-a.x-dx*t,z-a.z-dz*t));
},Infinity);
const area=((a,b,c)=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*.5);
export function makeSouthDeweyStreetArt({quality='medium'}={}){
 const k=landmarkKit('South Station · Summer / Atlantic',quality),{group,box,rod,cyl,mat,slab,finish,tree}=k;
 const rand=stateNoise(59414),asphalt=roadTexture(),oldTar=asphalt.clone(),crossMat=asphalt.clone(),red=asphalt.clone(),mark=asphalt.clone();
 oldTar.color.set(0x999996);crossMat.color.set(0xe0ddd1);red.color.set(0xb07d72);mark.color.set(0xb9b09e);
 const pavers=masonry(T,{kind:'pave',w:768,h:768,muted:true}),paler=pavers.clone(),refuge=pavers.clone();
 pavers.color.set(0xcbb9a6);paler.color.set(0xe2d1b2);refuge.color.set(0xd8c197);pavers.side=paler.side=refuge.side=T.DoubleSide;
 const curbstone=masonry(T,{kind:'granite',w:768,h:768,muted:true});curbstone.bumpScale=.006;curbstone.color.set(0xaca799);curbstone.side=T.DoubleSide;
 const paint=mat(0xc5bead,.92),dullPaint=mat(0xa99f86,.94),tactile=mat(0x9a7247,.83);
 const pole=mat(0x4c5150,.46,.61),cap=mat(0x242b2c,.74,.29),al=mat(0x6e7775,.58,.61),clamp=mat(0x7f7970,.48,.48);
 const seams=mat(0x4a4c49,.88),iron=mat(0x373f3e,.72,.51);
 const grass=grassMaterial(0),dry=grassMaterial(1);
 const skylineOnly=[];
 // The actual two additional corner kiosks are visible exterior landmarks.
 // Interior routes remain out of scope; close the physical leaf with
 // original glass rather than leave an invisible walk-through wall.
 for(const [id,turn,scale]of [['reserveDoor',-1.03,.97],['deweyDoor',2.18,.87]]){
  const a=D.anchors[id],y=G(a.x,a.z),model=makeSouthOutmainArt({quality:'low'});
  model.root.position.set(a.x,y,a.z);model.root.rotation.y=turn;model.root.scale.set(scale,scale,scale);
  group.add(model.root);skylineOnly.push(model);
  const c=Math.cos(turn),t=Math.sin(turn),part=(u,v)=>[a.x+(c*u+t*v)*scale,a.z+(-t*u+c*v)*scale];
  const panel=new T.MeshPhysicalMaterial({color:0x778b8d,roughness:.29,metalness:.30,clearcoat:.55,transparent:false});
  const front=part(0,-.071);box(front[0],y+1.060*scale,front[1],1.55*scale,2.11*scale,.078,panel,turn);
  for(const z of [-.75,0,.75]) {
   const p=part(z,-.105);box(p[0],y+1.05*scale,p[1],.041,2.13*scale,.055,al,turn);
  }
  for(const h of [.09,.965,2.06])box(front[0],y+h*scale,front[1],1.60*scale,.059,.079,al,turn);
  const points=[[-1.1,-.18],[1.1,-.18],[1.1,5.84],[-1.1,5.84]].map(x=>part(...x));
  slab(points,y-.057,.058,iron);
 }

 const lampFace=new T.MeshStandardMaterial({color:0xe1d7b4,emissive:0xf1ca75,emissiveIntensity:.12,roughness:.40});
 const lamps=[];
 const floors=new Map();
 function vertex(m,a,offset=0,uv=2.15,h=G){
  if(!floors.has(m))floors.set(m,{p:[],u:[]});const q=floors.get(m),[x,z]=a;
  q.p.push(x,h(x,z)+offset,z);q.u.push(x/uv,z/uv);
 }
 function tri(m,a,b,c,offset,uv,h){
  vertex(m,c,offset,uv,h);vertex(m,b,offset,uv,h);vertex(m,a,offset,uv,h);
 }
 function facet(m,a,b,c,offset,uv,h,depth=0){
  if(depth>=5||area(a,b,c)<1.62){tri(m,a,b,c,offset,uv,h);return;}
  const p=divide(a,b,.5),q=divide(b,c,.5),r=divide(c,a,.5);
  facet(m,a,p,r,offset,uv,h,depth+1);facet(m,p,b,q,offset,uv,h,depth+1);
  facet(m,r,q,c,offset,uv,h,depth+1);facet(m,p,q,r,offset,uv,h,depth+1);
 }
 function poly(m,points,offset=0,uv=2.15,h=G){
  const p=points.map(v=>new T.Vector2(...v));if(T.ShapeUtils.isClockWise(p))p.reverse();
  for(const [i,j,k]of T.ShapeUtils.triangulateShape(p,[]))facet(m,p[i].toArray(),p[j].toArray(),p[k].toArray(),offset,uv,h);
 }
 function ribbon(m,a,b,w,offset=.011,uv=2.15,h=G){
  const v=[b[0]-a[0],b[1]-a[1]],d=Math.hypot(...v),nx=-v[1]*w*.5/d,nz=v[0]*w*.5/d;
  if(d<.001)return;
  const n=Math.max(1,Math.ceil(d/.96));
  for(let i=0;i<n;i++){
   const p=divide(a,b,i/n),q=divide(a,b,(i+1)/n);
   const [A,B,C,D]=[[p[0]-nx,p[1]-nz],[q[0]-nx,q[1]-nz],[p[0]+nx,p[1]+nz],[q[0]+nx,q[1]+nz]];
   tri(m,A,B,C,offset,uv,h);tri(m,C,B,D,offset,uv,h);
  }
 }
 const darkroad=(x,z)=>G(x,z)-(southDeweySurface(x,z)==='crosswalk'?.009:.101);
 // Continuous terrain outside the precise walking slice. Height and
 // material change at the mapped road-edge bands rather than ending at
 // an open WebGL horizon. Top is below detailed pavement and clear of
 // the actually modeled pyramid stair aperture.
 const terrain=asphalt.clone();terrain.color.set(0x8c8b83);terrain.bumpScale=.017;
 poly(terrain,[[-168,38],[-109,27],[-58,22],[-20,32],[29,33],[64,10],[139,4],[186,58],[194,173],
   [164,210],[22,231],[-154,218],[-167,139]],-.024,4.27,(x,z)=>Math.min(G(x,z)-.21,-.142));
 const outerWalk=pavers.clone();outerWalk.color.set(0xaba18e);
 for(const polyline of [
  [[-43,44],[-20,40],[-16.4,31.8],[-12,32.2],[-10,44],[-21,52.4],[-33,60.4],[-47,55.8]],
  [[24.8,37.1],[36.8,30.8],[48.1,18.7],[52.0,21.5],[46.8,29.8],[39.3,35.2],[23.5,41.62],[16.8,43.9]],
  [[32.1,74.4],[48.2,82.5],[68.6,90.1],[83.4,81.1],[83.3,63.8],[64.0,55.9],[41.8,56.8],[35.2,65.7]],
  [[-56,104],[-44,101.7],[-43,95.65],[-33.1,87.9],[-27,76.1],[-32.8,73.7],[-40.2,78.2],[-55.7,89.8],[-58.1,98.1]],
  [[8.4,39.57],[24.41,39.57],[22.6,41.98],[15.2,43.0],[7.9,45.52],[7.1,43.63]]
 ])poly(outerWalk,polyline,-.062,1.7,G);
 function roadAt(x,z){return Math.min(nearest(x,z,D.roads.atlanticAxis),nearest(x,z,D.roads.summerAxis));}
 // The existing two streets are different corridors. Use their real
 // crossing polygons and lane approaches through the middle rather than
 // a wide perpendicular placeholder pavement underneath the player.
 const roadBoundary=[[-42.4,52.3],[-35.5,44.1],[-28.0,39.1],[-17.6,48.2],[-3.3,52.0],[7.3,47.3],[26.0,39.3],
  [45.3,21.8],[60.7,12.2],[69.4,19.7],[62.2,30.5],[44.1,45.4],[32.2,55.8],[22.7,63.7],
  [20.8,71.7],[31.9,77.4],[64.4,91.1],[83.4,92.8],[83.1,105.7],[68.7,108.3],[48.5,102.3],
  [20.6,91.2],[6.3,84.0],[-16.0,91.4],[-32.12,104.4],[-48.1,116.9],[-58.2,108.6],[-51.8,97.0],
  [-37.3,87.2],[-27.6,74.7],[-28.6,63.7]];
 poly(asphalt,roadBoundary,-.063,2.95,darkroad);
 for(const [id,p]of Object.entries(S)){
  // The near terminal floor up to z=39.63 is already sloped with the
  // headhouse. Just cover the new apron rather than overlaying that tile.
  if(id==='terminal'){
   const clip=[];
   for(let i=0;i<p.length;i++){
    const a=p[(i+p.length-1)%p.length],b=p[i],inA=a[1]>=39.58,inB=b[1]>=39.58;
    if(inA!==inB)clip.push(divide(a,b,(39.58-a[1])/(b[1]-a[1])));if(inB)clip.push(b);
   }
   if(clip.length>=3)poly(pavers,clip,0,1.41,G);
  }else poly(id==='dewey'?pavers:paler,p,0,1.54,G);
 }
 poly(paler,J,.005,1.54,G);
 for(const [k,c]of Object.entries(D.crossings)){
  const line=c.center.map(xy);
  // Actual painted stripes are accurate along their measured extents.
  // The ends flare into the separate turn of each curb cut.
  for(let i=1;i<line.length;i++){
   const p=line[i-1],q=line[i];
   ribbon(crossMat,p,q,k==='summerEast'?4.37:4.05,.002,2.66,G);
   if(i!==line.length-1)poly(crossMat,[[q[0]-1.1,q[1]-1.10],[q[0]+1.10,q[1]-1.10],[q[0]+1.10,q[1]+1.10],[q[0]-1.10,q[1]+1.10]],.001,2.66,G);
  }
  for(const m of c.edges)ribbon(paint,xy(m[0]),xy(m[1]),.126,.018,1.85,G);
  for(const [p,q]of [[line[0],line[1]],[line.at(-1),line.at(-2)]]){
   const dx=q[0]-p[0],dz=q[1]-p[1],d=Math.hypot(dx,dz),ux=dx/d,uz=dz/d,vx=-uz,vz=ux;
   const a=[p[0]-ux*.44,p[1]-uz*.44],b=[p[0]+ux*.58,p[1]+uz*.58];
   ribbon(refuge,a,b,2.88,.008,1.60,G);
   for(let i=-8;i<=8;i++){
    const x=a[0]+ux*.363+vx*i*.102,z=a[1]+uz*.363+vz*i*.102;
    for(let j=0;j<4;j++)cyl(x+ux*j*.083,G(x,z)+.012,z+uz*j*.083,.017,.022,.009,tactile,6);
   }
  }
 }
 const C=D.crossings.summerEast;
 poly(refuge,C.islandCut.map(xy),.005,1.7,G);
 poly(paler,C.islandOutline.map(xy),.074,1.48,G);
 function curb(list){
  for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i],pa=xy(a),pb=xy(b),d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.38);
   for(let j=0;j<n;j++){
    const p=divide(pa,pb,j/n),q=divide(pa,pb,(j+1)/n),mid=divide(p,q,.5),near=nearestSouthCross(...mid);
    const ramp=near?.d<near.width+.11;
    const y=G(...mid),theta=-Math.atan2(b.z-a.z,b.x-a.x);
    if(ramp){ribbon(curbstone,p,q,.181,.003,1.28,G);continue;}
    box(mid[0],y-.048,mid[1],d/n+.002,.176,.201,curbstone,theta);
    ribbon(curbstone,p,q,.188,.035,1.35,G);
   }
  }
 }
 for(const cs of [D.roads.terminalEastCurb,D.roads.reserveSouthCurb,D.roads.deweySouthCurb,D.roads.financialCornerCurb])curb(cs);
 const island=C.islandOutline;curb([...island,island[0]]);
 const approach=D.roads.summerReserveRedApproach.map(xy);
 for(let i=1;i<approach.length;i++)ribbon(red,approach[i-1],approach[i],2.55,.019,2.61,darkroad);
 function broken(a,b,l=2.96,dashStep=7.58,w=.09){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<l*1.1)return;
  for(let d=1.26;d<len-l;d+=dashStep)ribbon(dullPaint,divide(a,b,d/len),divide(a,b,(d+l)/len),w,.023,1.2,darkroad);
 }
 for(const [a,b]of [[[-35.7,49.5],[-11.3,58.3]],[[13.8,83.6],[38.4,92.0]],[[27.2,49.6],[55.8,25.5]],[[-18.5,86.1],[-45.5,105.6]],
                    [[-47.3,113.1],[-23.4,91.6]],[[-26.94,54.0],[-7.4,64.0]],[[21.68,55.2],[45.1,37.6]]])broken(a,b);
 for(const [x,z,turn] of [[6.88,53.05,-.50],[-7.64,63.52,.96],[13.18,69.16,-.51],[19.32,63.22,-.26],[-22.4,72.52,.63]]){
  cyl(x,darkroad(x,z)+.014,z,.297,.295,.024,iron,22);cyl(x,darkroad(x,z)+.028,z,.277,.277,.012,al,22);
  for(let j=0;j<8;j++)for(let i=-2;i<=2;i++)if(i*i<7&&i*i+(j-4)**2<=15)
   box(x+i*.083,darkroad(x,z)+.033,z+(j-4)*.057,.051,.006,.021,iron,turn);
 }
 for(let i=0;i<180;i++){
  const x=-30+rand()*79,z=43+rand()*52;
  if(roadAt(x,z)>8.5||southDeweySurface(x,z))continue;
  const h=darkroad(x,z)+.006,o=.13+rand()*.55;
  box(x,h,z,o,.001,.029+rand()*.11,seams,rand()*2.7);
 }
 for(let j=0;j<3;j++)for(let i=0;i<12;i++){
  const x=-9.4+i*1.28,z=90.9+j*4.25+Math.sin(i*.44)*.31;
  if(southDeweySurface(x,z)!=='dewey')continue;
  ribbon(curbstone,[x-.56,z],[x+.51,z+.61],.059,.004,1.47,G);
 }
 // Separate planter/island, trees, a curb drainage strip and signals.
 // The icon state is a local illustrative static state, not real signal data.
 const signalFront=print(T,128,128,(g,w,h)=>{
  g.fillStyle='#181d1e';g.fillRect(0,0,w,h);g.fillStyle='#db945d';
  g.fillRect(46,48,41,40);for(let i=0;i<4;i++)g.fillRect(39+i*12,35-i*2,8,37);
 });
 function signal(x,z,turn,small=false){
  const y=G(x,z),h=small?3.63:4.65;
  cyl(x,y+.112,z,.126,.172,.216,pole,13);
  cyl(x,y+h*.5+.17,z,.061,.096,h,pole,13);
  cyl(x,y+h+.22,z,.040,.063,.138,clamp,10);
  for(const j of [.38,.91,2.24])cyl(x,y+j,z,.075,.075,.021,al,12);
  const Q=(u,v)=>[x+u*Math.cos(turn)+v*Math.sin(turn),z-u*Math.sin(turn)+v*Math.cos(turn)];
  const [a,b]=Q(.167,0);box(a,y+2.38,b,.304,.339,.193,cap,turn);
  const q=Q(.167,.104),m=new T.Mesh(new T.PlaneGeometry(.251,.271),signalFront);
  m.position.set(q[0],y+2.385,q[1]);m.rotation.y=turn;group.add(m);
  box(a,y+2.559,b,.341,.062,.238,iron,turn);
  if(!small){
   const [nx,nz]=Q(1.75,.049);
   rod([x,y+h-.19,z],[nx,y+h-.11,nz],.057,al,12);
   rod([nx,y+h-.11,nz],[nx,y+h-.39,nz],.043,pole,10);
   box(nx,y+h-.549,nz,.258,.515,.236,cap,turn);
   const [c,d]=Q(1.75,.194);
   for(let i=0;i<3;i++){
    const m=mat([0x6f342a,0x78613b,0x3a6754][i],.45,.20);
    box(c,y+h-.385-i*.144,d,.111,.093,.032,m,turn);
   }
  }
 }
 for(const [i,p] of D.signalBaseCandidates.entries())signal(p.x,p.z,i===0?2.24:.79,i===2);
 function streetLamp(x,z,theta,h=5.8){
  const y=G(x,z),a=[x+.57*Math.cos(theta),z-.57*Math.sin(theta)];k.lamp(x,y,z,h*.78);
  rod([x,y+h*.79,z],[a[0],y+h*.79,a[1]],.038,pole,8);
  cyl(a[0],y+h*.76,a[1],.148,.222,.081,cap,12);cyl(a[0],y+h*.716,a[1],.113,.175,.152,lampFace,12);
  const l=new T.PointLight(0xffd6a1,0,14,1.9);l.position.set(a[0],y+h*.69,a[1]);group.add(l);lamps.push(l);
 }
 for(const [x,z,angle] of [[9.51,42.36,2.22],[16.47,41.22,2.23],[23.72,65.72,-1.51],[24.52,74.18,-1.32],[-5.12,88.72,1.31],[-18.9,98.0,1.43],[-25.0,65.04,2.93]])streetLamp(x,z,angle);
 // Only a modest fixed budget; keep the near curb and the tree entrance
 // out of the dark void without inventing moving traffic or signal states.
 // Genuine bounded green massing sits away from the crossing. Exact
 // park shape and plantings are contributed in a separate private module.
 const misc=[[[33.8,75.8],[42.7,79.9],[47.1,78.0],[42.9,72.9],[37.1,71.3]],[[45.0,47.7],[55.5,38.9],[62.2,40.5],[58.5,46.1],[49.0,49.9]]];
 for(const [i,a]of misc.entries()){
  poly(i?dry:grass,a,.08,2.99,G);for(const t of [0,1,2]) {
   const p=divide(a[t],a[t+1],.60);tree(...[p[0],G(...p)+.077,p[1],4.9+rand()*2.6,51+i*7+t]);
  }
 }
 for(const [m,{p,u}]of floors){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();
  const q=new T.Mesh(g,m);q.receiveShadow=true;group.add(q);
 }
 finish();
 function update({night=0,ordinal=213,time=0}={}){
  for(const m of skylineOnly)m.update(night);
  k.update({night,ordinal,time});lampFace.emissiveIntensity=.12+night*2.26;
  const strengths=[31.2,28.7,18.3,15.9,22.5,17.1,20.2];
  for(const [i,l]of lamps.entries())l.intensity=night*strengths[i];
 }
 update();
 return {root:group,update};
}
