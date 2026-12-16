import * as T from 'three';
import {parkPhotonEnabled,parkDeckFinish} from './park-photon.js';
import {landmarkKit} from './landmark-kit.js';
import {masonry,mapped,print,stateNoise} from './landmark-state-materials.js';
import {PARK_GREEN as P,PARK_GREEN_RAIL as R,parkGreenDeck,parkGreenCorner,parkGreenUnit} from './park-green-layout.js';
import {makeParkGreenCeramics,makeParkGreenUnderpassArt} from './park-green-underpass-art.js';
import {makeParkGreenOpeningArt} from './park-green-opening-art.js';

const {Vector2,Vector3}=T,rng=stateNoise,rayFloor=-3.115;
const lt=-47,rt=34,modelL=-84,modelR=71;
const level=p=>[p[0],0,p[1]],dir=(a,b)=>parkGreenUnit(a,b),yaw=d=>Math.atan2(d[0],d[1]);
const jump=(a,d,t)=>[a[0]+d[0]*t,a[1]+d[1]*t];
const fstep=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
function poly(root,{name,xy,holes=[],y,m,scale=1.0,offset=.0,invert=false}){
 const a=xy.map(p=>new Vector2(...p)),b=holes.map(ps=>ps.map(p=>new Vector2(...p)));
 const tri=T.ShapeUtils.triangulateShape(a,b),p=[],uv=[],all=[...a,...b.flat()];
 for(const row of tri)for(const i of invert?row:[row[0],row[2],row[1]]){
  const v=all[i];p.push(v.x,y,v.y);uv.push((v.x+offset)/scale,v.y/scale);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const mm=new T.Mesh(g,m);mm.name=name;mm.receiveShadow=true;root.add(mm);return mm;
}
const centered=(x,y,z,w,d)=>[[x-w*.5,z-d*.5],[x+w*.5,z-d*.5],[x+w*.5,z+d*.5],[x-w*.5,z+d*.5]].map(a=>[a[0],a[1]]);
function upright(root,m,A,B,C,D,scale=1.0){
 const p=[],uv=[],g=new T.BufferGeometry(),ps=[A,B,C,D];
 const h=Math.hypot(A[0]-B[0],A[2]-B[2]);
 for(const i of [0,1,2,0,2,3,2,1,0,3,2,0]){p.push(...ps[i]);uv.push((i===1||i===2?h:0)/scale,ps[i][1]/scale);}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const o=new T.Mesh(g,m);o.receiveShadow=true;root.add(o);return o;
}
function uprightRun(root,mat,path,base,top,scale=1.2){
 for(let i=1;i<path.length;i++){
  const [a,b]=[path[i-1],path[i]],pa=typeof base==='function'?base(a):base,pb=typeof base==='function'?base(b):base;
  upright(root,mat,[a[0],pa,a[1]],[b[0],pb,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],scale);
 }
}
function ballastTex(T){
 const c=document.createElement('canvas'),b=document.createElement('canvas'),N=512;
 c.width=c.height=b.width=b.height=N;
 const p=c.getContext('2d'),h=b.getContext('2d'),rand=rng(76814);
 p.fillStyle='#252824';p.fillRect(0,0,N,N);h.fillStyle='#5e5e5e';h.fillRect(0,0,N,N);
 const pal=['#60635c','#4e534e','#6e6c60','#474a44','#747468','#595b51','#808175','#4f5354','#565357'];
 for(let u=0;u<3860;u++){
  const x=rand()*N,y=rand()*N,r=2+rand()*9,bN=5+Math.floor(rand()*3),w=.65+rand()*.58,angle=rand()*6.2832;
  const v=pal[Math.floor(rand()*pal.length)],f=(a,b,x,y,r)=>{p.beginPath();h.beginPath();for(let i=0;i<bN;i++){
   const d=i*6.2832/bN+angle,a=x+Math.cos(d)*r*(.69+rand()*.30),b=y+Math.sin(d)*r*w;
   if(i){p.lineTo(a,b);h.lineTo(a,b);}else{p.moveTo(a,b);h.moveTo(a,b);}
  }p.closePath();h.closePath();p.fillStyle=v;p.fill();h.fillStyle=y%3?'#b7b7b7':'#989898';h.fill();
   p.strokeStyle='#2529238c';p.lineWidth=.85;p.stroke();};
  f(p,h,x,y,r);
 }
 const m=new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,b,{color:false}),bumpScale:.023,roughness:.97,side:T.DoubleSide});
 return m;
}
const gbox=(k,m,a,b,width,y,h)=>{
 const d=dir(a,b),L=Math.hypot(b[0]-a[0],b[1]-a[1]);
 if(L>.002)k.box((a[0]+b[0])*.5,y,(a[1]+b[1])*.5,width,h,L+.016,m,yaw(d));
};
function plaque(world,material,p,angle,w,h){
 if(typeof document==='undefined')return;
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
 mesh.position.set(...p);mesh.rotation.y=angle;world.add(mesh);return mesh;
}
export function makeParkGreenStationArt({quality='medium',game=false}={}){
 const k=landmarkKit('Park Street · single-frame Green platforms and paid crossing',quality),{group:root,mat,box,cyl,rod}=k,low=quality==='low';
 const photon=game&&parkPhotonEnabled();
 const floor=masonry(T,{kind:'pave',w:768,h:768,muted:true});floor.color.setHex(0x9b8976);floor.bumpScale=.016;floor.side=T.DoubleSide;
 const tunnel=masonry(T,{kind:'granite',w:768,h:768,muted:true});tunnel.color.setHex(0x746f61);tunnel.bumpScale=.021;tunnel.side=T.DoubleSide;
 const plaster=masonry(T,{kind:'pave',w:512,h:512,muted:true});plaster.color.setHex(0xb9b5a7);plaster.side=T.DoubleSide;plaster.bumpScale=.021;
 const stairWall=makeParkGreenCeramics('wall'),thread=makeParkGreenCeramics('tread'),subfloor=makeParkGreenCeramics('floor');
 if(photon){
  parkDeckFinish(floor,.47); parkDeckFinish(plaster,.66); parkDeckFinish(stairWall,.40);
  parkDeckFinish(thread,.63); parkDeckFinish(subfloor,.59);
 }
 const yellow=mat(0xad933f,.83,.06),warm=mat(0xd2aa4d,.76),dark=mat(0x292b27,.84,.18),beam=mat(0x475047,.58,.39),
 steel=mat(0x849089,.43,.58),iron=mat(0x554b40,.72,.40),rail=mat(0xa09c8b,.32,.78),timber=mat(0x3d3329,.92,.08),
 boll=mat(0x615c4b,.74,.20),stone=mat(0x505650,.83,.17),copper=mat(0x6d503e,.62,.55),blank=mat(0xb8b7a6,.63,.15);
 const shade=new T.MeshStandardMaterial({color:0xdce5d5,emissive:0xeef8e8,emissiveIntensity:2.42,roughness:.43});
 const bulb=shade.clone();bulb.color.setHex(0xffecd9);bulb.emissive.setHex(0xffedd3);bulb.emissiveIntensity=1.18;
 const ballast=ballastTex(T),bounds=fstep(lt,rt,64),head=game?-.34:R.head,bedY=R.ballast+head-R.head;
 const midline=(id,z,d=0)=>[R.x(id,z)+d,z];
 for(const key of ['west','middle','east']){
  const range=key==='middle'?bounds.filter(z=>z<25.1):bounds;
  const side=u=>range.map(z=>[parkGreenDeck(key,z)[u],z]),A=side(0),B=side(1),xy=[...A,...B.slice().reverse()];
  const l=key==='middle'?null:P[key];
  const hole=l?[l.at(-l.width*.5-.033,.13),l.at(-l.width*.5-.033,l.length+.05),l.at(l.width*.5+.033,l.length+.05),l.at(l.width*.5+.033,.13)]:null;
  poly(root,{name:key+' continuous slab'+(hole?' with true opening':''),xy,y:0,holes:hole?[hole]:[],m:floor,scale:3.13});
  for(const i of key==='east'?[0]:[0,1]){
   const v=i?B:A,step=i?-1:1,w=.442;
   const outer=v,inner=v.map(([x,z])=>[x+w*step,z]);
   poly(root,{name:key+' warning edge '+i,xy:[...outer,...inner.reverse()],y:.011,m:yellow});
   uprightRun(root,stone,v,-.28,.0,.95);
   for(let z=lt+.073;z<range.at(-1)-.048;z+=low?.118:.083){
    const p=parkGreenDeck(key,z)[i];
    for(let u=0;u<(low?4:5);u++)cyl(p+step*(.043+u*.081),.0165,z+(u%2)*.013,.012,.015,.010,u===0?warm:yellow,6);
   }
  }
  if(!l)continue;
  const fixture=makeParkGreenOpeningArt({kind:key,quality,width:l.width,length:l.length,rise:-P.hall.y,groundAt:l.slope});
  fixture.root.position.set(...level(l.top));fixture.root.rotation.y=yaw(l.unit);root.add(fixture.root);
  for(let i=0;i<l.count;i++){
   const a=l.start+i*l.run,b=l.start+(i+1)*l.run,y=P.hall.y*(i+1)/l.count,old=P.hall.y*i/l.count;
   const w=l.width*.5+.022,xy=[l.at(-w,a-.002),l.at(w,a-.002),l.at(w,b+.002),l.at(-w,b+.002)];
   poly(root,{name:key+' stone tread '+(i+1),xy,y,m:thread,scale:1.22});
   const left=l.at(-w,a),right=l.at(w,a);
   upright(root,thread,[left[0],y,left[1]],[right[0],y,right[1]],[right[0],old,right[1]],[left[0],old,left[1]],1.22);
   const lip=l.at(-w+.018,a+.026),lipB=l.at(w-.018,a+.026);
   rod([lip[0],y+.008,lip[1]],[lipB[0],y+.008,lipB[1]],.009,i===0||i===l.count-1?warm:steel,7);
   if(i%3!==0){
    const D=l.at(-w+.043,a+.041),E=l.at(w-.043,a+.041);
    rod([D[0],y+.006,D[1]],[E[0],y+.006,E[1]],.0041,dark,6);
   }
  }
  const w=l.width*.5+.026;
  for(const [a,b,y,m,name] of [[.145,l.start+.003,0,floor,'Upper stair throat'],[l.finish-.002,l.length+1.42,P.hall.y,subfloor,'Lower stair landing']]){
   poly(root,{name:key+' '+name,xy:[l.at(-w,a),l.at(w,a),l.at(w,b),l.at(-w,b)],y,m,scale:1.22});
  }
  // Fit finish around the end of each actual stair. Both side liners stop
  // short of the passage throat; the lower landing opening is not a door.
  for(const u of [-1,1]){
   const positions=fstep(.14,l.length+.13,24).map(s=>l.at(u*(l.width*.5+.024),s));
   uprightRun(root,stairWall,positions,p=>l.slope(l.transform(p)[1])-.026,0.004);
  }
  const c=parkGreenCorner(l),w2=P.hall.width*.5,around=[c.point(-w2,-1.69),c.point(w2,-1.69),c.point(w2,.015),c.point(-w2,.015)];
  poly(root,{name:key+' turning floor',xy:around,y:rayFloor-.001,m:subfloor,scale:1.23});
  const cap=[[...around[0]],[...around[1]],[...around[2]],[...around[3]]],un=2.36+rayFloor;
  poly(root,{name:key+' landing underside',xy:cap,y:un,m:plaster,scale:1.48,invert:true});
  // Wrap only the faces that are outside the stair footprint. Test each
  // segment midpoint, instead of putting a black slab through the turn.
  for(const [a,b] of [[around[0],around[1]],[around[1],around[2]],[around[3],around[0]]]){
   for(let j=0;j<16;j++){
    const q=[a[0]+(b[0]-a[0])*j/16,a[1]+(b[1]-a[1])*j/16],p=[a[0]+(b[0]-a[0])*(j+1)/16,a[1]+(b[1]-a[1])*(j+1)/16];
    const [U,V]=l.transform([(q[0]+p[0])*.5,(q[1]+p[1])*.5]);
    if(Math.abs(U)<w+.055&&V>l.length-.45&&V<l.length+1.56)continue;
    uprightRun(root,stairWall,[q,p],rayFloor,un,1.22);
   }
  }
  const little=new T.PointLight(0xeaf7e8,5.9,5.0,1.73);little.position.set(l.landing[0],rayFloor+1.99,l.landing[1]);root.add(little);
 }
 const under=makeParkGreenUnderpassArt({from:[P.hall.start[0],P.hall.y,P.hall.start[1]],to:[P.hall.end[0],P.hall.y,P.hall.end[1]],width:P.hall.width,quality,photon});
 root.add(under.root);
 for(const id of [1,2,3,4]){
  const raw=R.rails[id],a=game?lt:Math.max(modelL,id===3?-41:modelL,raw.first),b=game?rt:Math.min(modelR,id===3?61:modelR,raw.last);
  const p=fstep(a,b,102),bed0=p.map(t=>midline(id,t,-1.515)),bed1=p.map(t=>midline(id,t,1.515));
  poly(root,{name:'Track '+id+' ballast trough',xy:[...bed0,...bed1.reverse()],y:bedY,m:ballast,scale:1.63});
  for(let j=1;j<p.length;j++){
   const [a,b]=[p[j-1],p[j]],d=dir(midline(id,a),midline(id,b)),offs=R.gauge*.5;
   for(const s of [-1,1]){
    const U=midline(id,a,s*offs),V=midline(id,b,s*offs);
    gbox(k,iron,U,V,.125,head-.063,.079);
    gbox(k,rail,U,V,.069,head-.021,.045);
   }
   gbox(k,copper,midline(id,a),midline(id,b),.018,3.313,.026);
   if(j%13===3){
    const c=midline(id,(a+b)*.5);
    rod([c[0]-.79,3.63,c[1]],[c[0]+.79,3.63,c[1]],.021,iron,7);
    rod([c[0],3.315,c[1]],[c[0],3.696,c[1]],.015,copper,6);
   }
  }
  for(let z=a+.1;z<b;z+=.599){
   const x=R.x(id,z),d=dir(midline(id,z-.027),midline(id,z+.027));
   box(x,head-.143,z,2.45,.136,.209,timber,yaw(d));
   for(const s of [-1,1]){
    box(x+s*R.gauge*.5,head-.068,z,.244,.049,.247,stone,yaw(d));
    if(!low)for(const o of [-.088,.089])box(x+s*R.gauge*.5+o,head-.034,z,.036,.037,.083,iron,yaw(d));
   }
  }
 }
 // Single chamber, exposed steel ribs, no projectors on approach planes.
 const westOuter=s=>R.x(1,s)-2.125,eastOuter=s=>parkGreenDeck('east',s)[1];
 const westWall=bounds.map(s=>[westOuter(s),s]),eastWall=bounds.map(s=>[eastOuter(s),s]);
 uprightRun(root,stairWall,westWall,.0,3.94,1.22);
 uprightRun(root,stairWall,eastWall,.0,3.94,1.22);
 uprightRun(root,tunnel,westWall,-.49,.015,1.83);
 poly(root,{name:'Continuous shallow station roof',xy:[...westWall,...eastWall.slice().reverse()],y:3.96,m:plaster,scale:2.08,invert:true});
 for(let z=lt+1.08;z<rt;z+=4.04){
  const A=[westOuter(z),z],B=[eastOuter(z),z],length=B[0]-A[0],x=(A[0]+B[0])*.5;
  gbox(k,beam,A,B,.176,3.73,.41);
  gbox(k,dark,A,B,.325,3.531,.057);
  gbox(k,beam,A,B,.287,3.945,.045);
  for(const p of [A,B])box(p[0],3.427,z,.155,.338,.382,stone);
  const occupancy=[];
  for(const key of ['west','middle']){
   for(const side of [0,1]){
    if(key==='middle'&&z>24)continue;
    const a=parkGreenDeck(key,z)[side],cx=a+(side?-.58:.63);
    const l=key==='west'?P.west:null,q=l?.transform([cx,z]);
    if(q&&q[1]>-.35&&q[1]<l.length+.55&&Math.abs(q[0])<l.width*.5+1.05)continue;
    if(occupancy.some(u=>Math.abs(u-cx)<.18))continue;
    occupancy.push(cx);
    box(cx,1.75,z,.274,3.51,.242,beam);
    box(cx,.073,z,.4,.149,.401,iron);
    box(cx,3.43,z,.366,.16,.345,stone);
    if((z+lt)%2<1.7||key==='west'&&side===0&&Math.floor(z/4)%2===0){
     box(cx,.75,z,.298,1.43,.275,steel);
     box(cx,1.477,z,.313,.05,.30,dark);
    }
   }
  }
  for(const key of ['west','east','middle']){
   if(key==='middle'&&z>24)continue;
   const [a,b]=parkGreenDeck(key,z),middle=key==='east'?a+(b-a)*.53:(a+b)*.5;
   box(middle,3.454,z,.253,.11,3.32,dark);
   box(middle,3.389,z,.212,.022,3.24,blank);
   for(const delta of [-.063,.059])box(middle+delta,3.365,z,.037,.039,3.17,shade);
   for(const delta of [-1.36,1.32])rod([middle,3.95,z+delta],[middle,3.487,z+delta],.015,steel,7);
   if(!low||Math.floor(z/4)%2===0){
    const l=new T.PointLight(0xeffaeb,photon?(key==='east'?22:20):key==='east'?14.8:12.3,7.30,1.8);l.position.set(middle,3.16,z);root.add(l);
   }
  }
 }
 // Recessed dark approach tails extend beyond the playable deck. They
 // finish behind curves/receding walls; no planar picture of the trains.
 if(!game)for(const [a,b] of [[modelL,lt],[rt,modelR]]){
  const M=fstep(a,b,17),uw=M.map(s=>[westOuter(s),s]),ew=M.map(s=>[eastOuter(s),s]);
  uprightRun(root,tunnel,uw,-.60,4.02,1.29);uprightRun(root,tunnel,ew,-.60,4.02,1.29);
  poly(root,{name:'Railway continuation roof',xy:[...uw,...ew.reverse()],y:3.96,m:tunnel,scale:1.73,invert:true});
 }
 function signs(text,sub){
  return print(T,960,245,(ctx,w,h)=>{
   ctx.fillStyle='#c6c3b5';ctx.fillRect(0,0,w,h);ctx.fillStyle='#294936';ctx.fillRect(4,4,w-8,h*.55);
   ctx.textBaseline='middle';ctx.fillStyle='#ede9dd';ctx.font='bold 83px Arial';ctx.fillText(text,34,66,w-68);
   ctx.fillStyle='#2e3430';ctx.font='600 45px Arial';ctx.fillText(sub,36,186,w-72);
  });
 }
 for(const [k,d,z,label,sub] of [['east',1,-15,'PARK STREET','TRACK 4 · GOVERNMENT CENTER & NORTH'],
  ['west',-1,-10,'COPLEY & WEST','TRACK 1 · C / E     TRACK 2 · B / D'],
  ['west',1,10,'PARK STREET','GREEN LINE · COPLEY & WEST']]){
  const [A,B]=parkGreenDeck(k,z),u=(A+B)*.5;
  box(u,2.615,z,2.26,.526,.093,dark);plaque(root,signs(label,sub),[u,2.615,z+d*.050],d<0?Math.PI:0,2.24,.514);
  for(const x of [u-.99,u+1.01])rod([x,2.89,z],[x,3.53,z],.018,iron,7);
 }
 for(const s of [-31,-21,-11,10,19,29]){
  const x=eastOuter(s)-.037;
  const m=print(T,578,210,(ctx,w,h)=>{
   ctx.fillStyle='#d7d3c5';ctx.fillRect(0,0,w,h);ctx.fillStyle='#2d4b38';ctx.fillRect(10,10,w-20,h-20);
   ctx.fillStyle='#eeeee0';ctx.font='bold 62px Arial';ctx.fillText('PARK STREET',26,h*.565,w-52);
   ctx.font='27px Arial';ctx.fillText('GREEN LINE',33,h*.838);
  });
  plaque(root,m,[x,1.925,s],-Math.PI/2,1.20,.382);
  box(x,1.92,s,.091,.399,1.213,stone);
 }
 if(!low){
  const rand=rng(271977);
  for(let i=0;i<770;i++){
   const id=1+Math.floor(rand()*4),s=lt+(rt-lt)*rand(),x=R.x(id,s)+(rand()-.5)*2.95,Y=bedY+.009+rand()*.015;
   const t=.014+rand()*.043;
   box(x,Y,s,t,t*.79,t*.78,i%7===0?steel:i%4===0?stone:boll,rand()*6);
  }
 }
 k.finish();
 function lighting(p){
  const isLower=p.zone==='lower';
  root.userData.lower=isLower;
 }
 return {root,lighting,clearance:under.clearance,tracks:[1,2,3,4],platformFloor:0,registeredArtwork:false,continuousWorld:true};
}
