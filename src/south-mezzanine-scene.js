import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {masonry,print,stateNoise} from './landmark-state-materials.js';
import {SOUTH_TERMINAL as S} from './south-terminal-motion.js';
import {SOUTH_LOBBY_POLYGONS as D,SOUTH_MEZZANINE as M,SOUTH_OUTMAIN as O,southPointIn,southUnpaid,southPaid,southToe} from './south-mezzanine-layout.js';
import {makeUnpaidCorridorSurfaces} from './south-terminal-unpaid-corridor.js';
import {southOutmainSidewalkY} from './south-mezzanine-motion.js';
import {makeSouthMainFareArt} from './south-main-fare-art.js';
import {makeSouthOutmainArt} from './south-outmain-art.js';

export function makeSouthMezzanineScene({quality='medium'}={}) {
 const k=landmarkKit('South Station · south fare mezzanine',quality),{group,box,rod,cyl,mat,slab}=k;
 const y=M.y,ceiling=y+2.60,st=O.frame,uv=1.75,rand=stateNoise(5813);
 const corridor=makeUnpaidCorridorSurfaces(),lobby=makeUnpaidCorridorSurfaces({flavor:'lobby'});
 const terra=lobby.floor,soft=mat(0xb6b1a4,.70),base=mat(0x673f39,.56,.07),skirt=mat(0x564c43,.62,.16);
 const steel=mat(0x83847b,.31,.74),warmSteel=mat(0x9d8c72,.43,.69),
 pale=mat(0xc7bfae,.67),stone=mat(0x918275,.76),black=mat(0x2c302b,.81),brick=mat(0x78594d,.82);
 const warning=mat(0xcf9924,.69,.08),rust=mat(0xa24934,.73,.12);
 const tread=masonry(T,{kind:'road',w:768,h:768,muted:true});
 tread.color.set(0x7e7971);tread.roughness=.78;tread.side=T.DoubleSide;
 const emit=new T.MeshStandardMaterial({color:0xe9e9d1,emissive:0xf8ecca,emissiveIntensity:1.40,roughness:.42});
 const chilled=new T.MeshStandardMaterial({color:0xd9e4dd,emissive:0xeef5e2,emissiveIntensity:1.35,roughness:.44});
 const opacity=new T.MeshPhysicalMaterial({color:0xb6ba9e,roughness:.34,metalness:.21,clearcoat:.66,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
 const benches=mat(0x604a3b,.65,.05);
 const hollow=(x,z)=>southUnpaid(x,z)||southPaid(x,z)||southToe(x,z)||Math.abs(x)<1.872&&z<35.4&&z>32.3;
 function wall(a,b,m,y0,y1,tex=uv){
  const dx=b[0]-a[0],dz=b[1]-a[1],span=Math.hypot(dx,dz);if(span<.003)return;
  const p=[...a,...b],pos=[p[0],y0,p[1],p[2],y0,p[3],p[0],y1,p[1],p[0],y1,p[1],p[2],y0,p[3],p[2],y1,p[3]];
  const coords=new T.BufferGeometry(),u=span/tex,v=(y1-y0)/tex;
  coords.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  coords.setAttribute('uv',new T.Float32BufferAttribute([0,0,u,0,0,v,0,v,u,0,u,v],2));
  coords.computeVertexNormals();const q=new T.Mesh(coords,m);q.receiveShadow=true;group.add(q);return q;
 }
 function bspan(a,b,m,h,d){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  box((a[0]+b[0])*.5,h,(a[1]+b[1])*.5,Math.hypot(dx,dz),d,.068,m,-Math.atan2(dz,dx));
 }
 // The historical room outline is based on a diagram. Shared boundaries
 // are carved by union sampling and rendered with real floor/ceiling planes.
 // Breaks are actual openings, not dark foreground blocks or camera gates.
 for(const [type,polys] of Object.entries(D)){
  for(const poly of type==='unpaid'||type==='paid'?polys:[polys]){
   slab(poly,y+(type==='link'||type==='stairToe'?.00135:0),type==='link'||type==='stairToe'?0:.054,terra);
   slab(poly,ceiling,.021,lobby.ceiling);
   for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
    if(d<.06)continue;
    const N=Math.max(1,Math.ceil(d/.098));let start=-1;
    const part=(t)=>[a[0]+dx*t,a[1]+dz*t],skip=j=>{
     const [x,z]=part((j+.5)/N),nx=-dz/d*.057,nz=dx/d*.057;
     return hollow(x+nx,z+nz)&&hollow(x-nx,z-nz) ||
       Math.abs(x)<1.874&&z<33.65||
       type==='stairToe'&&Math.abs(st.local(x,z)[1]-(O.foot-.12))<.09;
    };
    function finish(j){
     if(start<0||j<=start)return;
     const a=part(start/N),b=part(j/N);
     wall(a,b,lobby.wall,y+.493,ceiling+.017);
     bspan(a,b,base,y+.238,.491);
     bspan(a,b,skirt,y+.489,.033);
     bspan(a,b,soft,ceiling-.135,.104);
    }
    for(let j=0;j<N;j++)if(skip(j)){finish(j);start=-1;}else if(start<0)start=j;
    finish(N);
   }
  }
 }
 const lights=[];
 function strip(x,z,{turn=0,wide=1.22,energy=5.7,tint=0xffe9c9}={}){
  box(x,ceiling-.042,z,.126,.059,wide+.10,steel,turn);
  box(x,ceiling-.085,z,.085,.017,wide,lights.length%3===2?chilled:emit,turn);
  const q=new T.PointLight(tint,energy,8.8,1.90);q.position.set(x,ceiling-.16,z);group.add(q);lights.push(q);
 }
 function plaque(lines,w,h,x,z,theta,py=y+2.19) {
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),print(T,980,244,(g,W,H)=>{
   g.fillStyle='#e3dec9';g.fillRect(0,0,W,H);g.lineWidth=9;g.strokeStyle='#4f5146';g.strokeRect(4,4,W-8,H-8);
   for(const [i,[label,col]]of lines.entries()){
    const yy=11+i*(H-22)/lines.length;g.fillStyle=col;g.fillRect(12,yy,W-24,(H-32)/lines.length);
    g.fillStyle='#f5f0de';g.textAlign='left';g.textBaseline='middle';g.font='bold '+(lines.length>2?47:64)+'px Arial';
    g.fillText(label,35,yy+(H-32)/lines.length*.51,W-67);
   }
  }));plane.material.side=T.FrontSide;
  box(x,py,z,w+.025,h+.021,.040,black,theta);
  plane.position.set(x+Math.sin(theta)*.026,py,z+Math.cos(theta)*.026);plane.rotation.y=theta;group.add(plane);
 }
 function pier(x,z){
  cyl(x,y+.17,z,.282,.286,.33,base,20);
  cyl(x,y+1.33,z,.226,.250,2.22,pale,24);
  cyl(x,ceiling-.15,z,.405,.221,.261,soft,24);
  cyl(x,ceiling-.036,z,.417,.404,.064,pale,24);
  for(let j=1;j<=7;j++)cyl(x,y+.301+j*.260,z,.228+(7-j)*.0029,.228+(7-j)*.0029,.006,soft,20);
 }
 for(const [x,z]of [[-1.10,38.15],[1.88,40.50],[-4.25,44.25],[-8.74,48.40],[-12.39,51.50],[-14.94,54.0],[-6.90,59.47],[-.87,62.92]])if(hollow(x,z))pier(x,z);
 for(const [x,z,turn,n] of [[.03,34.44,.01,5.6],[.12,37.86,1.53,7.8],[3.88,38.41,1.56,6.2],[-.43,41.02,.39,6.4],[-3.32,45.34,.72,7.3],
                             [-7.63,49.37,.87,7.54],[-12.2,52.96,1.44,5.3],[-8.67,55.36,2.21,7.9],[-6.72,57.34,.73,6.8],
                             [-4.07,60.32,.68,6.2],[-.88,62.94,.77,6.3],[.23,65.51,.83,5.3],[6.12,38.90,1.50,6.38],
                             [8.31,38.02,.34,4.81]])strip(x,z,{turn,energy:n,tint:n>7?0xffe3b4:0xf0e8cc});
 // White tile pinstripe, polished wine-colored base caps, and column trim
 // are visible in the dated subway lobby, not carried over from an outdoor theme.
 for(const [a,b] of [[[-16.83,51.0],[-16.83,54.85]],[[-11.97,48.60],[-8.40,46.02]],[[2.7,43.18],[6.61,42.58]]]){
  bspan(a,b,pale,y+.523,.049);bspan(a,b,skirt,y+.496,.016);
 }
 const machineMap=print(T,370,600,(g,w,h)=>{
  g.fillStyle='#434644';g.fillRect(0,0,w,h);g.fillStyle='#c7d0c2';g.fillRect(44,48,w-88,243);
  g.fillStyle='#253439';g.fillRect(64,69,w-128,167);g.fillStyle='#a9c7b4';g.fillRect(82,91,w-164,39);
  g.fillStyle='#546d69';for(let i=0;i<3;i++)g.fillRect(83,154+i*17,w-163,5);
  g.fillStyle='#d4d0bb';g.font='bold 20px Arial';g.fillText('FARES / TICKETS',86,274);
  g.fillStyle='#252820';g.fillRect(82,346,227,51);g.fillStyle='#859180';g.fillRect(85,438,221,50);
 });
 for(const z of [51.62,52.61]){
  box(-16.60,y+.941,z,.501,1.873,.847,black);
  box(-16.31,y+1.01,z,.099,1.630,.798,steel);
  const o=new T.Mesh(new T.PlaneGeometry(.697,1.362),machineMap);
  o.position.set(-16.251,y+1.047,z);o.rotation.y=Math.PI*.5;group.add(o);
 }
 const gates=makeSouthMainFareArt({quality,width:M.width,lanes:M.lanes,observers:{signY:2.195,stanchions:false}});
 gates.root.position.set(M.gate.origin[0],y,M.gate.origin[1]);gates.root.rotation.y=M.gate.yaw;group.add(gates.root);
 // Highlight actual pedestrian decision points without artificial arrows
 // floating in the walking lane. These panels are original text art.
 plaque([['← ATLANTIC AVE / SUMMER ST','#414c43'],['SOUTH STATION · RED / SILVER  →','#873837']],2.36,.30,.82,38.62,Math.PI);
 plaque([['← SOUTH STATION / AMTRAK','#68473b'],['EXIT  /  ATLANTIC AVE','#414c43']],2.40,.33,5.02,38.77,Math.PI*.50);
 plaque([['EXIT  /  SUMMER STREET','#414c43'],['RED / SILVER  →','#873837']],2.40,.33,4.956,38.77,Math.PI*1.50);
 const post=(x,z,baseY=y)=>(cyl(x,baseY+.04,z,.105,.113,.075,steel,14),rod([x,baseY+.07,z],[x,baseY+.91,z],.023,warmSteel,12));
 // Small vitrified tile edge band and random contact darkening. No baked
 // photographs. Terrazzo lane thresholds are geometrically inlaid.
 for(const [a,b,n] of [[[-16.64,52.35],[-13.32,53.14],6],[[.78,62.73],[2.12,61.77],4]]){
  for(let i=0;i<=n;i++){
   const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];post(...p);
   if(i)rod([p[0]-(b[0]-a[0])/n,y+.889,p[1]-(b[1]-a[1])/n],[p[0],y+.889,p[1]],.018,warmSteel,10);
  }
 }
 for(const [{x,line},s] of [[{x:-3.76,line:7.94},-1],[{x:4.12,line:8.84},1]]){
  const q=M.gate.world(x,line);
  box(q[0],y+.473,q[1],1.87,.087,.374,benches,M.gate.yaw+Math.PI*.5);
  for(const n of [-.68,.68]){
   const r=M.gate.world(x,line+n);
   box(r[0],y+.220,r[1],.305,.430,.093,steel,M.gate.yaw);
  }
  const v=M.gate.world(x+s*.216,line);
  box(v[0],y+.753,v[1],.063,.386,1.89,benches,M.gate.yaw);
 }
 // This preview stops in a visible built temporary railing, with the
 // circulation foreground left open. No fake door where new platforms,
 // contemporary lifts, and trim continue beyond available verification.
 const barrierZ=12.58,sgn=M.gate.world(0,barrierZ-.045);
 for(let j=-18;j<=18;j++){
  const q=M.gate.world(j*.193,barrierZ);
  if(Math.abs(j)%4===0)post(...q);
  rod([q[0],y+.091,q[1]],[q[0],y+1.039,q[1]],.013,steel,8);
 }
 for(const yy of [.093,1.04]){
  const a=M.gate.world(-3.49,barrierZ),b=M.gate.world(3.49,barrierZ);
  rod([a[0],y+yy,a[1]],[b[0],y+yy,b[1]],.029,steel,10);
 }
 plaque([['STATION STUDY LIMIT · PLATFORMS NOT CONNECTED','#704033']],2.33,.23,sgn[0],sgn[1],M.gate.yaw+Math.PI,y+1.06);
 // Echo the observed warm glazing and service niches, set back behind the
 // handrails. Frames and their glass are distinct and show pocket depth.
 for(const side of [-1,1]){
  const x=side>0?4.80:-4.44;
  for(let j=0;j<4;j++){
   const a=M.gate.world(x,5.14+j*1.204),b=M.gate.world(x,6.25+j*1.204);
   bspan(a,b,black,y+1.31,.98);const i=[a[0]-.011*side,a[1]],q=[b[0]-.011*side,b[1]];
   wall(i,q,opacity,y+.833,y+1.793);
   for(const h of [.797,1.827])bspan(a,b,steel,y+h,.045);
   rod([a[0],y+.806,a[1]],[a[0],y+1.829,a[1]],.027,steel,8);
  }
 }
 function stairBox(wx,wy,wz,w,h,d,m){
  const [x,z]=st.world(wx,wz);box(x,O.y+wy,z,w,h,d,m,st.yaw);
 }
 const canopy=makeSouthOutmainArt({quality,clearWidth:O.width,stairStart:O.head,stairRun:O.foot-O.head,
  drop:O.H,gradeY:O.smoothGrade,middleLanding:O.middle});
 canopy.root.position.set(O.street[0],O.y,O.street[1]);canopy.root.rotation.y=st.yaw;group.add(canopy.root);
 const stairSet=[0,...O.stepAt,O.middle[0],O.middle[1],O.foot].sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>.002);
 for(let i=1;i<stairSet.length;i++){
  const a=stairSet[i-1],b=stairSet[i],d=b-a,c=O.treadGrade((a+b)*.5);
  stairBox(0,c-.118,(a+b)*.5,O.width+.105,.234,d+.004,tread);
  if(i>=2&&a!==O.middle[0])stairBox(0,c+.005,b-.040,O.width-.032,.011,.073,warning);
  if(i>1)stairBox(0,c+.010,b-.060,O.width-.031,.003,.009,black);
 }
 // Physical side returns mate the old steel canopy shaft to the plaster
 // lobby without blue sky leaking below the exterior ground or behind it.
 for(const sign of [-1,1]){
  const a=st.world(sign*(O.width*.5+.031),O.foot-.065),b=st.world(sign*(O.width*.5+.22),O.foot+.225);
  wall(a,b,lobby.wall,y-.15,y+2.57);
  const c=st.world(sign*(O.width*.5+.251),O.foot+.29);
  wall(b,c,lobby.wall,y-.15,y+2.57);
 }
 stairBox(0,-O.H-.087,O.foot+.21,O.width+.28,.17,.52,terra);
 const paving=masonry(T,{kind:'pave',w:512,h:512,muted:true});
 paving.color.set(0xb2a394);paving.side=T.DoubleSide;paving.polygonOffset=true;paving.polygonOffsetFactor=-1;paving.polygonOffsetUnits=-1;
 const lightp=mat(0x9e8877,.79),darkp=mat(0x655a51,.88),coal=mat(0x464340,.93),sealer=mat(0x7a7267,.94);
 // Building footprint and stairwell hole occupy near-side curb space;
 // the sidewalk remains solid on either side, not across the steps.
 const outsideV=[],outsideUv=[],cell=.195;
 const pavingTop=(x,z)=>southOutmainSidewalkY(x,z)-.004;
 function groundCell(a,b,c,d,skipHole){
  const n=Math.max(1,Math.ceil((b-a)/cell)),m=Math.max(1,Math.ceil((d-c)/cell));
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
   const xa=a+(b-a)*i/n,xb=a+(b-a)*(i+1)/n,za=c+(d-c)*j/m,zb=c+(d-c)*(j+1)/m;
   const [u,v]=st.local((xa+xb)*.5,(za+zb)*.5);
   if(skipHole&&Math.abs(u)<1.13&&v>.025&&v<9.44)continue;
   for(const [x,z]of [[xa,za],[xa,zb],[xb,za],[xb,za],[xa,zb],[xb,zb]]){
    const [a,b]=st.local(x,z);outsideV.push(x,pavingTop(x,z),z);outsideUv.push(a*.84,b*.84);
   }
  }
 }
 groundCell(8.27,24.40,S.streetEntry-.66,39.67,true);
 const pgeo=new T.BufferGeometry();pgeo.setAttribute('position',new T.Float32BufferAttribute(outsideV,3));
 pgeo.setAttribute('uv',new T.Float32BufferAttribute(outsideUv,2));pgeo.computeVertexNormals();
 const pmesh=new T.Mesh(pgeo,paving);pmesh.receiveShadow=true;group.add(pmesh);
 for(let x=-3.25;x<5.33;x+=.57){
  if(Math.abs(x)<1.10)continue;
  for(let z=-3.37;z<7.55;z+=.64){
   if(rand()>.855)continue;
   const q=st.world(x,z);
   if(q[0]<8.4||q[1]<S.streetEntry-.55||q[1]>39.51)continue;
   box(q[0],pavingTop(...q)+.008,q[1],.048,.004,.62,Math.floor(x/.57)%3===0?darkp:lightp,st.yaw);
  }
 }
 for(let z=-4.28;z<-.24;z+=.66){
  const q=st.world(0,z);
  box(q[0],pavingTop(...q)+.008,q[1],2.38,.004,.028,lightp,st.yaw);
 }
 for(let j=0;j<160;j++){
  const x=8.49+rand()*15.54,z=S.streetEntry+.19+rand()*12.13,[a,b]=st.local(x,z);
  if(Math.abs(a)<1.25&&b>.001&&b<9.45)continue;
  const sz=.014+rand()*.084,h=pavingTop(x,z)+.004;
  box(x,h,z,sz,.001,+(.018+rand()*.076).toFixed(3),j%3===0?sealer:coal,rand()*1.8);
 }
 k.finish();
 function update(night,fare) {
  gates.update(fare);canopy.update(night);
 }
 return {root:group,update};
}
