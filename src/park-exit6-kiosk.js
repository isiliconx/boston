import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';

// Southbound-only Tremont Street kiosk as photographed in March 2015,
// corroborated by the nearly head-on September 2008 photo (uploaded 2024). These are visual
// reconstructions, not surveyed dimensions. Local +z is out to street;
// local y=0 is sill. Approach, rail, stair and escalator belong to caller.
const clearance=Object.freeze({half:.63,width:1.26,height:2.15,fromZ:-4.80,toZ:.25,sillY:0,
 jambHalf:.697,openAt:1,doorBlocksWhenShut:true});
const U=(x)=>T.MathUtils.clamp(x,0,1);
function materialSurfaces(){
 const granite=new T.MeshStandardMaterial({color:0x8e8b80,roughness:.79,bumpScale:.027});
 const blocks=new T.MeshPhysicalMaterial({color:0x738f82,roughness:.26,metalness:.10,clearcoat:.69,
  clearcoatRoughness:.29,transparent:true,opacity:.76,side:T.DoubleSide,depthWrite:false,normalScale:new T.Vector2(.63,.63)});
 const lights=new T.MeshStandardMaterial({color:0xe3dcc3,roughness:.65,emissive:0xffe4ab,emissiveIntensity:.34});
 if(typeof document==='undefined')return {granite,blocks,lights};
 const N=512,D=256,r=stateNoise(70137);
 const cn=(s)=>{let c=document.createElement('canvas');c.width=c.height=s;return c};
 const al=cn(N),bg=cn(N),alb=al.getContext('2d'),bum=bg.getContext('2d');
 const ai=alb.createImageData(N,N),bi=bum.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=(x+y*N)*4,a=r(),b=r(),flow=2.8*Math.cos(x*.019+y*.014)+3.2*Math.sin(y*.051-x*.027);
  const grain=(a-.50)*53+(b>.88?24:b<.07?-26:0)+flow;
  const tint=b>.84?[208,202,188]:[208,205,198];
  for(let j=0;j<3;j++){ai.data[i+j]=tint[j]+grain;bi.data[i+j]=135+grain*.60;}
  ai.data[i+3]=bi.data[i+3]=255;
 }
 alb.putImageData(ai,0,0);bum.putImageData(bi,0,0);granite.map=mapped(T,al);granite.bumpMap=mapped(T,bg,{color:false});
 // A stamped block's swirled highlight + tangent-space normals. Both
 // maps are original deterministic procedural artwork, not image edits.
 const glas=cn(D),norm=cn(D),g=glas.getContext('2d'),n=norm.getContext('2d');
 const rgba=g.createImageData(D,D),normal=n.createImageData(D,D);
 const press=(x,y)=>{
  const a=2*x-1,b=2*y-1,d=Math.max(Math.abs(a),Math.abs(b));
  const rim=Math.exp(-(((d-.83)/.067)**2))*.043;
  const swirl=.017*Math.cos(15*(a+.075*Math.sin(4*b))+.87*Math.sin(4*b))+
   .021*Math.sin(11*(b+.125*Math.sin(4*a))+.86*Math.cos(5*a));
  return rim+swirl*Math.max(0,1-d)**.45+.011*Math.sin(7*a+5*b);
 };
 for(let y=0;y<D;y++)for(let x=0;x<D;x++){
  const i=(x+y*D)*4,a=(x+.5)/D,b=(y+.5)/D,d=Math.max(Math.abs(2*a-1),Math.abs(2*b-1)),f=press(a,b);
  const glow=Math.exp(-(((d-.86)/.075)**2))*35+9*Math.sin(3.14159*b)+f*290;
  const sm=d>.959?(1-d)*700-22:0;
  rgba.data[i]=173+glow+sm;rgba.data[i+1]=191+glow+sm;rgba.data[i+2]=180+glow+sm;rgba.data[i+3]=255;
  const dx=(f-press(a+.004,b))*58,dy=(press(a,b+.004)-f)*58,len=Math.hypot(dx,dy,1);
  normal.data[i]=128+127*dx/len;normal.data[i+1]=128+127*dy/len;normal.data[i+2]=128+127/len;normal.data[i+3]=255;
 }
 g.putImageData(rgba,0,0);n.putImageData(normal,0,0);blocks.map=mapped(T,glas,{tile:false});blocks.normalMap=mapped(T,norm,{tile:false,color:false});
 return {granite,blocks,lights};
}

export function makeParkExit6Kiosk({quality='medium'}={}){
 const k=landmarkKit('Park Street · Exit 6 · Tremont',quality),{group,mat,box,cyl,rod}=k;
 const {granite,blocks,lights}=materialSurfaces();
 const graphite=mat(0x35403e,.61,.52),paint=mat(0x47524f,.63,.51),raised=mat(0x59655e,.54,.41),edge=mat(0x737c70,.54,.54),
  gasket=mat(0x35413b,.89,.13),cement=mat(0x666b60,.84,.07),seal=mat(0x86847b,.92),lightCover=mat(0x888b84,.65,.20),
  signFrame=mat(0x323933,.58,.56),steel=mat(0x8e9290,.38,.61),gun=mat(0x575a54,.54,.49);
 const doorGlass=new T.MeshPhysicalMaterial({color:0x718b80,metalness:.08,roughness:.21,clearcoat:.61,
  side:T.DoubleSide,opacity:.39,transparent:true,depthWrite:false});
 const skylight=new T.MeshPhysicalMaterial({color:0xa8b6b2,roughness:.47,metalness:.19,clearcoat:.40,side:T.DoubleSide});
 const arrays=new Map();
 function quad(m,A,B,C,D,{uv=[[0,0],[1,0],[0,1],[1,1]],back=false}={}){
  let m0=arrays.get(m);if(!m0)arrays.set(m,m0={p:[],uv:[]});
  const p=[A,B,C,D],emit=i=>{m0.p.push(...p[i]);m0.uv.push(...uv[i]);};
  for(const i of [0,1,2,2,1,3])emit(i);
  if(back&&m.side!==T.DoubleSide)for(const i of [2,1,0,3,1,2])emit(i);
 }
 // Granite base and dressed corner caps. Separate shallow facets cast
 // real shadows into the horizontal ruled courses in hard daylight.
 function course(x,z,w,l,wide=false){
  const scale=wide?1:.91;
  const options=[[-.015,.105,1.0],[.108,.223,.99],[.226,.250,.975],[.253,.411,.91],
   [.419,.427,.902],[.429,.579,.912],[.585,.593,.904],[.596,.736,.913],[.736,.815,.95],[.815,.823,.96]];
  for(const [y,Y,a] of options){
   const j=Y-y;
   box(x,(y+Y)*.5,z,w*a*scale,j,l*a*scale, j<.012?seal:granite);
  }
 }
 const gX=1.143,rear=-4.692,banks=[[rear+.128,-3.295],[-3.172,-1.836],[-1.712,-.392],[-.314,-.115]];
 for(const s of [-1,1]){
  const x=s*1.173;
  course(x,-2.302,.469,4.594,true);
  for(const z of [-4.525,-3.234,-1.773,-.355,-.018]){
   course(s*1.087,z,.544,.537,true);
   box(s*gX,1.927,z,.103,2.29,.133,graphite);
   box(s*(gX+.064),1.946,z,.028,2.26,.094,raised);
   for(const y of [.858,2.964]){box(s*gX,y,z,.152,.104,.165,paint);cyl(s*(gX+.082),y+.063,z,.032,.032,.009,steel,8);}
  }
 }
 for(const x of [-.98,.98])course(x,rear+.145,.525,.250,true);
 const blockSize=.139,courseHeight=.15;
 function bank(direction,plane,a,b,y= .835,rows=13){
  const width=b-a,n=Math.max(1,Math.round(width/blockSize)),dx=width/n;
  const Y=y+rows*courseHeight;
  if(direction==='side'){
   box(plane,Y+.007,(a+b)/2,.123,.052,b-a+.068,graphite);
   box(plane,y-.006,(a+b)/2,.122,.043,b-a+.02,edge);
  }else{
   box((a+b)/2,Y+.007,plane,b-a+.049,.051,.108,graphite);
   box((a+b)/2,y-.006,plane,b-a+.039,.031,.111,edge);
  }
  const X=(u,v,off=0)=>direction==='side'?[plane+off,v,u]:[u,v,plane+off];
  for(let i=0;i<=n;i++){
   rod(X(a+i*dx,y),X(a+i*dx,Y),i===0||i===n?.014:.006,gasket,6);
  }
  for(let j=0;j<=rows;j++){
   rod(X(a,y+j*courseHeight),X(b,y+j*courseHeight),j===0||j===rows?.012:.006,cement,6);
  }
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
   const w=dx*.465,h=courseHeight*.465,u=a+(i+.5)*dx,v=y+(j+.5)*courseHeight;
   const uv=(i*3+j*7)%2?[[0,0],[1,0],[0,1],[1,1]]:[[1,1],[0,1],[1,0],[0,0]];
   quad(blocks,X(u-w,v-h),X(u+w,v-h),X(u-w,v+h),X(u+w,v+h),{uv});
   const side=direction==='side'?Math.sign(plane):-1;
   if((i+j)%4===0){
    rod(X(u-w,v-h+0.011,side*.017),X(u+w,v-h+.011,side*.017),.003,edge,5);
    rod(X(u+w,v-h,side*.053),X(u+w,v+h,side*.053),.003,raised,5);
   }
  }
 }
 for(const s of [-1,1]){
  for(const [a,b] of banks)bank('side',s*gX,a,b,.835,13);
  // Single-block return between the outer steel post and door jamb.
  const a=s>0?.894:-1.164,b=s>0?1.164:-.894;
  bank('end',-.066,a,b,.838,13);
 }
 for(const [a,b] of [[-1.138,-.72],[.72,1.138]])bank('end',rear+.06,a,b,.836,13);
 bank('end',rear+.06,-.68,.68,2.20,4);
 const jamb=.716;
 for(const s of [-1,1]){
  box(s*jamb,1.12,-.051,.039,2.24,.134,graphite);
  box(s*(jamb+.081),1.13,-.053,.128,2.26,.164,paint);
  box(s*(jamb+.06),2.185,-.125,.132,.177,.125,graphite);
  for(const h of [.61,1.81])box(s*jamb,h,.007,.042,.089,.034,steel);
  // Straight iron curb guard aligned outside the walking gap.
  rod([s*1.272,.831,-.092],[s*1.272,.649,.043],.024,edge,7);
 }
 box(0,2.201,-.057,jamb*2+.124,.097,.156,graphite);
 box(0,2.282,-.115,jamb*2+.31,.130,.194,paint);
 // Horizontal painted steel fascia and low hipped translucent skylight,
 // witnessed on the head-on historical photograph. Dark joins and flashings.
 for(const s of [-1,1])for(const [y,W,h]of [[2.859,.119,.148],[3.024,.14,.141],[3.149,.218,.099]]){
  box(s*gX,y,-2.327,W,h,4.702, y>3.1?raised:paint);
  box(0,y,s>0?-.062:rear+.015,2.30+W,h,.148,y>3.1?raised:paint);
 }
 const eave=3.214,crest=3.540,wide=1.265,p1=-.841,p2=-3.919,za=.084,zb=-4.759;
 for(const s of [-1,1]){
  const Q=z=>[s*wide,eave,z],R=z=>[0,crest,z];
  quad(skylight,Q(za),Q(zb),R(p1),R(p2));
  quad(skylight,[s*wide,eave,za],[0,eave,za],R(p1),R(p1));
  quad(skylight,[0,eave,zb],Q(zb),R(p2),R(p2));
  rod(Q(za),Q(zb),.036,edge,8);rod(Q(za),R(p1),.024,paint,8);rod(Q(zb),R(p2),.024,paint,8);
  for(let i=1;i<6;i++){
   const u=i/6;
   rod(Q(za+(zb-za)*u),R(p1+(p2-p1)*u),.018,graphite,7);
  }
 }
 rod([0,crest,p1],[0,crest,p2],.037,edge,8);
 for(const z of [za,zb])rod([-wide,eave,z],[wide,eave,z],.033,graphite,8);
 for(let z=-4.49;z<-.29;z+=1.05){
  box(0,3.176,z,2.20,.064,.051,graphite);
  box(0,2.946,z,.80,.029,.128,lightCover);box(0,2.924,z,.71,.014,.081,lights);
 }
 // Separate outbound swing control; in this local frame the
 // observed camera looks along -z, so photo-right is local -x. The leaf
 // pivots toward +z exterior from that left world jamb; no stealth door.
 const swing=new T.Group();swing.name='Exit 6 outward swing';swing.position.set(-.733,0,-.021);group.add(swing);
 const leaf=.760;
 function leafBox(m,x,y,z,w,h,l){
  const q=new T.Mesh(new T.BoxGeometry(w,h,l),m);q.position.set(x,y,z);q.castShadow=!m.transparent;q.receiveShadow=true;swing.add(q);
 }
 for(const x of [.023,leaf-.026])leafBox(graphite,x,1.067,0,.046,2.102,.057);
 for(const [y,h] of [[.032,.064],[.485,.12],[1.148,.214],[2.071,.077]])leafBox(graphite,leaf*.5,y,0,leaf-.05,h,.063);
 leafBox(doorGlass,leaf*.5,.258,.002,leaf-.10,.374,.021);
 leafBox(doorGlass,leaf*.5,.781,.002,leaf-.10,.427,.021);
 leafBox(doorGlass,leaf*.5,1.632,.002,leaf-.10,.738,.022);
 leafBox(gun,leaf*.5,1.104,-.035,leaf-.09,.041,.072);
 leafBox(steel,leaf*.5,1.120,-.077,leaf-.095,.035,.028);
 leafBox(steel,leaf-.097,1.00,.045,.023,.162,.065);
 leafBox(graphite,.045,1.963,.041,.142,.066,.082);
 // Over-door sign is an original type layout of the wayfinding, no photo.
 box(0,2.524,-.044,1.793,.437,.119,signFrame);
 box(0,2.524,.026,1.705,.390,.022,lightCover);
 if(typeof document!=='undefined'){
  const logo=(g,x,y)=>{
   g.strokeStyle='#394247';g.lineWidth=4;g.strokeRect(x-24,y-22,48,44);
   g.beginPath();g.arc(x-3,y-11,3.8,0,6.283);g.stroke();
   g.lineWidth=3;g.beginPath();g.moveTo(x-2,y-5);g.lineTo(x+.3,y+8);g.lineTo(x+10,y+8);g.lineTo(x+14,y+14);g.stroke();
   g.beginPath();g.arc(x-4,y+8,9,.02,Math.PI*1.45);g.stroke();
   g.lineWidth=4;g.beginPath();g.arc(x+66,y,22,0,6.283);g.stroke();
   g.beginPath();g.moveTo(x+66,y+11);g.lineTo(x+66,y-9);g.moveTo(x+56,y+0);g.lineTo(x+66,y-9);g.lineTo(x+75,y+0);g.stroke();
  };
  const sign=print(T,920,230,(g,w,h)=>{
   g.fillStyle='#deded3';g.fillRect(0,0,w,h);
   g.fillStyle='#e4e4dc';g.fillRect(10,9,w-20,h-18);
   g.fillStyle='#38414b';g.textAlign='center';g.textBaseline='middle';g.font='71px Arial';g.fillText('NOT AN ENTRANCE',w*.50,67,w*.94);
   g.fillStyle='#747e78';g.fillRect(20,113,w-40,2);
   g.textAlign='right';g.font='31px Arial';g.fillText('ELEVATOR AT WINTER STREET',635,150);
   g.fillText('USE STAIRS AT NEXT ENTRANCE',635,190);
   logo(g,721,166);
   g.strokeStyle='#87918b';g.lineWidth=2;g.strokeRect(2,2,w-4,h-4);
  });
  const p=new T.Mesh(new T.PlaneGeometry(1.680,.371),sign);p.position.set(0,2.524,.044);group.add(p);
  const forward=print(T,688,146,(g,w,h)=>{
   g.fillStyle='#c7c9bd';g.fillRect(0,0,w,h);g.fillStyle='#29332c';g.textAlign='center';g.textBaseline='middle';g.font='bold 49px Arial';g.fillText('EXIT  ·  TREMONT STREET',w/2,h/2,w*.94);
  });
  const inner=new T.Mesh(new T.PlaneGeometry(1.12,.175),forward);inner.position.set(0,2.346,-.220);inner.rotation.y=Math.PI;group.add(inner);
 }
 for(const [m,data]of arrays){
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(data.p,3));geom.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
  geom.computeVertexNormals();
  const a=new T.Mesh(geom,m);a.castShadow=!m.transparent;a.receiveShadow=true;
  if(m===blocks)a.renderOrder=1;
  group.add(a);
 }
 // Vertical course boxes use no entrance floor. To test walk clearance
 // in another integration, the artwork deliberately leaves the central rear
 // approach wide open below the overhead return.
 k.finish();
 function update(night=0,doorAmount=1){
  const n=U(Number.isFinite(night)?night:0),a=U(Number.isFinite(doorAmount)?doorAmount:1);
  lights.emissiveIntensity=.34+n*.78;
  swing.rotation.y=a===0?0:-Math.PI/2*a;
 }
 update();
 return {root:group,update,doorClearance:clearance};
}
