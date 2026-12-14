// Civilian harbor-craft study, authored in metres from public vessel
// photos and published overall dimensions. No photographs are textures.
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const random=n=>{const f=Math.sin(n*127.013+9.11)*43758.55;return f-Math.floor(f)};

function colorTexture(T,own,w,h,draw,{srgb=true}={}){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 draw(c.getContext('2d'),w,h);
 const t=own(new T.CanvasTexture(c));if(srgb)t.colorSpace=T.SRGBColorSpace;
 t.anisotropy=8;return t;
}
function decalTexture(T,own,w,h,draw){
 const map=colorTexture(T,own,w,h,draw);
 return own(new T.MeshStandardMaterial({map,depthWrite:false,transparent:true,alphaTest:.075,
  roughness:.412,metalness:.025,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));
}
export function wharfBoatPalette(T,m,own){
 const p=(color,roughness=.51,metalness=0,more={})=>own(new T.MeshStandardMaterial({
  color,roughness,metalness,side:T.DoubleSide,...more
 }));
 const clear=(color,roughness=.36,map=null)=>own(new T.MeshPhysicalMaterial({
  color,roughness,metalness:.075,clearcoat:.65,clearcoatRoughness:.175,side:T.DoubleSide,map
 }));
 function yachtHull(ctx,w,h){
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#f4efe4');g.addColorStop(.31,'#ede8da');g.addColorStop(.54,'#e3dccb');
  g.addColorStop(.598,'#dcd4bd');g.addColorStop(.617,'#625a45');g.addColorStop(.637,'#33362f');
  g.addColorStop(.694,'#1b292b');g.addColorStop(1,'#252a26');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  for(let i=0;i<790;i++){
   const x=random(i+14)*w,y=(.525+.227*random(i+123))*h,l=2+random(i+70)*23;
   ctx.strokeStyle=i%4===0?'rgba(249,248,224,.080)':'rgba(64,58,44,.057)';
   ctx.lineWidth=.68+random(i+340)*1.21;ctx.beginPath();ctx.moveTo(x,y);
   ctx.lineTo(x+l,y+Math.sin(i)*.47);ctx.stroke();
  }
  for(let i=0;i<120;i++){
   const x=random(i+14)*w,s=3+random(i+114)*21,y=h*(.607+.040*random(i+31));
   const fade=ctx.createRadialGradient(x,y,0,x,y,s);
   fade.addColorStop(0,i%3===0?'#755e2824':'#fbf0c510');fade.addColorStop(1,'#85765700');
   ctx.fillStyle=fade;ctx.fillRect(x-s,y-s,2*s,2*s);
  }
 }
 function ferryHull(ctx,w,h){
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#50788e');g.addColorStop(.13,'#4fa0c8');g.addColorStop(.55,'#2775a4');
  g.addColorStop(.631,'#276d91');g.addColorStop(.654,'#264e5d');g.addColorStop(.685,'#323532');
  g.addColorStop(.717,'#222c2a');g.addColorStop(1,'#232922');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,h*.654);ctx.clip();
  ctx.strokeStyle='#f4efda';ctx.lineWidth=h*.075;
  ctx.beginPath();ctx.moveTo(-5,h*.58);ctx.bezierCurveTo(w*.32,h*.23,w*.50,h*.47,w*.68,h*.51);
  ctx.bezierCurveTo(w*.83,h*.54,w*.92,h*.43,w+6,h*.36);ctx.stroke();
  ctx.strokeStyle='#59ac46';ctx.lineWidth=h*.139;
  ctx.beginPath();ctx.moveTo(-6,h*.58);ctx.bezierCurveTo(w*.38,h*.78,w*.48,h*.63,w*.71,h*.33);
  ctx.bezierCurveTo(w*.84,h*.20,w*.92,h*.15,w+6,h*.21);ctx.stroke();ctx.restore();
  for(let i=0;i<610;i++){
   const x=w*random(i+57),y=h*(.40+.52*random(i+264));
   ctx.lineWidth=.8+random(i)*1.25;ctx.strokeStyle=i%4?'rgba(37,46,38,.058)':'rgba(245,234,201,.103)';
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2+random(i+4)*23,y+.3);ctx.stroke();
  }
 }
 const bump=colorTexture(T,own,256,96,(c,w,h)=>{
  c.fillStyle='#808080';c.fillRect(0,0,w,h);
  for(let j=0;j<611;j++){
   c.fillStyle=j%5===0?'#a4a4a4':'#767676';c.fillRect(w*random(j+1),h*random(j+73),
    1+6*random(j+72),.5+random(j+91));
  }
 },{srgb:false});
 const yachtMap=colorTexture(T,own,1024,256,yachtHull);
 const ferryMap=colorTexture(T,own,1024,256,ferryHull);
 const yacht=clear(0xf0eee4,.39,yachtMap),ferry=clear(0xf5f2e7,.431,ferryMap);
 yacht.name='Cream shuttle hull and boot stripe';yacht.bumpMap=bump;yacht.bumpScale=.0021;yacht.envMapIntensity=.91;
 ferry.name='Painted commuter catamaran hull';ferry.bumpMap=bump;ferry.bumpScale=.0029;ferry.envMapIntensity=.96;
 const glass=own(new T.MeshPhysicalMaterial({color:0x537483,roughness:.184,metalness:.17,
  clearcoat:.94,clearcoatRoughness:.121,envMapIntensity:1.48,opacity:.64,transparent:true,
  depthWrite:false,side:T.DoubleSide}));
 const smoke=own(new T.MeshPhysicalMaterial({color:0x28464f,roughness:.241,metalness:.19,
  clearcoat:.72,clearcoatRoughness:.181,envMapIntensity:1.19,opacity:.77,transparent:true,depthWrite:false,side:T.DoubleSide}));
 const yachtLetters=decalTexture(T,own,768,216,(c,w,h)=>{
  c.fillStyle='#252827';c.textAlign='center';c.textBaseline='middle';
  c.font='italic 89px Georgia';c.fillText('Encore',w*.5,h*.38,w*.92);
  c.font='500 27px Arial';c.letterSpacing='3px';c.fillText('BOSTON HARBOR',w*.50,h*.80);
 });
 const tMark=decalTexture(T,own,1024,225,(c,w,h)=>{
  c.strokeStyle='#246c9a';c.lineWidth=12;c.beginPath();c.arc(103,h*.5,82,0,Math.PI*2);c.stroke();
  c.fillStyle='#246c9a';c.fillRect(51,77,105,20);c.fillRect(91,91,21,66);
  c.font='bold 55px Arial';c.fillText('MASSACHUSETTS BAY',222,95,w-231);
  c.fillText('TRANSPORTATION AUTHORITY',222,153,w-231);
 });
 const nameplates=new Map();
 const name=(word,ink='#1c5d91')=>{
  const key=word+ink;
  if(!nameplates.has(key))nameplates.set(key,decalTexture(T,own,440,74,(c,w,h)=>{
   c.fillStyle=ink;c.textAlign='center';c.font='bold 50px Arial';c.fillText(word,w*.5,h*.77,w-10);
  }));
  return nameplates.get(key);
 };
 const flag=decalTexture(T,own,180,96,(c,w,h)=>{
  for(let i=0;i<13;i++){c.fillStyle=i&1?'#f1ede3':'#a24d4b';c.fillRect(0,h*i/13,w,h/13+.3);}
  c.fillStyle='#334c6b';c.fillRect(0,0,74,52);c.fillStyle='#f1eee1';
  for(let j=0;j<8;j++)for(let i=0;i<6;i++){
   const r=i%2===0?.82:.72;c.beginPath();c.arc(7+10*i+(j%2?3.1:0),4+6*j,r,0,Math.PI*2);c.fill();
  }
 });
 return {yacht,ferry,glass,smoke,yachtLetters,tMark,name,flag,white:clear(0xf0eee4,.38),
  marine:clear(0xd9ded9,.43),roof:p(0xebe5d7,.49,.048),steel:p(0x9ba5a6,.34,.64),
  aluminum:p(0xa5acaa,.47,.51),dark:p(0x243035,.59,.088),matte:p(0x212628,.754,.01),
  navGreen:p(0x49735e,.33,.19,{emissive:0x32775d,emissiveIntensity:.185}),
  navRed:p(0x913230,.34,.16,{emissive:0x8f3127,emissiveIntensity:.218}),
  cream:p(0xbebbb0,.773),teak:p(0x7f6c53,.742),waterDeck:p(0xb4b4a5,.74),
  navy:p(0x343e48,.705),orange:p(0xd1743c,.58),life:p(0xcf7954,.557),
  shipStripe:p(0x69ab4d,.48,.041),fadedBlue:p(0x3d82a3,.43,.063),line:m.rope,zinc:m.zinc};
}

function room(stations){
 // Piecewise lofting between close-set sections preserves the entrance
 // and stern instead of overshooting and sprouting a barb at the stem.
 return t=>{
  let i=1;while(i<stations.length-1&&stations[i][0]<t)i++;
  const a=stations[i-1],b=stations[i],f=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));
  return [lerp(a[1],b[1],f),lerp(a[2],b[2],f),lerp(a[3],b[3],f)];
 };
}

function loft({T,mesh,sub,hull},length,beam,sections,{z=0,bow=1.0,min=-.67,top=1.70,base=min,texMax=top,deck}={}){
 const form=room(sections),n=sub, rows=[base,lerp(base,top,.19),lerp(base,top,.33),
  lerp(base,top,.46),lerp(base,top,.61),lerp(base,top,.81),top];
 const shape=(t,h,side,extra=0)=>{
  const [w,sheer,offset]=form(t);
  const f=Math.max(0,Math.min(1,(h-min)/(top-min)));
  const skin= f<.33?lerp(.17,.846,Math.pow(f/.33,.77)):lerp(.846,1,(f-.33)/.67);
  const angle=Math.pow(t,6)*bow*(1-f)*.51;
  const heel=Math.pow(1-t,9)*bow*(1-f)*.318;
  return [(t-.5)*length-angle+heel,h+sheer*f,z+side*(skin*w*beam*.5+extra+offset*f)];
 };
 for(const side of [-1,1]){
  const p=[],tex=[],ix=[];
  for(let j=0;j<=n;j++){
   const t=j/n;
   for(let i=0;i<rows.length;i++){
    const v=rows[i];p.push(...shape(t,v,side));
    tex.push(t,(v-min)/(texMax-min));
    if(j===n||i===rows.length-1)continue;
    const A=j*rows.length+i,B=A+rows.length;
    if(side===1)ix.push(A,B,A+1,B,B+1,A+1);else ix.push(A,A+1,B,B,A+1,B+1);
   }
  }
  mesh(p,tex,ix,hull);
 }
 const join=(t,ma)=>{
  for(let i=0;i<rows.length-1;i++){
   const a=shape(t,rows[i],-1),b=shape(t,rows[i],1),c=shape(t,rows[i+1],1),d=shape(t,rows[i+1],-1);
   const pos=t===0?[a,b,c,d]:[a,d,c,b];
   mesh(pos.flat(),[0,i/(rows.length-1),.045,i/(rows.length-1),.045,(i+1)/(rows.length-1),0,(i+1)/(rows.length-1)],[0,1,2,0,2,3],ma);
  }
 };
 join(0,hull);join(1,hull);
 if(deck){
  const p=[],u=[],idx=[];
  for(let i=0;i<=n;i++){
   for(const s of [-1,1]){
    const a=shape(i/n,top,s,-.007);p.push(...a);u.push(i/n,s<0?0:1);
   }
   if(i<n){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}
  }
  mesh(p,u,idx,deck);
 }
 return shape;
}

function build({T,k,p,put,box,rod,kind,name,scale=1}){
 const low=k.quality==='low',high=k.quality==='high',sub=low?24:high?43:34;
 const mesh=(ps,uv,ix,mat)=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();put(g,mat,0,0,0);
 };
 const quad=(a,b,c,d,mat,uv=[0,0,1,0,1,1,0,1])=>mesh([...a,...b,...c,...d],uv,[0,1,2,0,2,3],mat);
 // The mirrored skin is single-sided and must keep outward winding on both sides.
 function face(a,b,c,d,mat,axis,sign){
  const i=(axis+1)%3,j=(axis+2)%3;
  const signed=(b[i]-a[i])*(c[j]-a[j])-(b[j]-a[j])*(c[i]-a[i]);
  if(signed*sign<0)quad(a,d,c,b,mat);
  else quad(a,b,c,d,mat);
 }
 const sideFace=(a,b,c,d,mat,sign)=>face(a,b,c,d,mat,2,sign);
 function wrapDecal(mark,L,R,lo,hi,edge,s){
  for(let j=0;j<8;j++){
   const a=lerp(L,R,j/8),b=lerp(L,R,(j+1)/8);
   const l=j/8,r=(j+1)/8;
   if(s===1)quad(edge(a,lo,s),edge(b,lo,s),edge(b,hi,s),edge(a,hi,s),mark,[l,0,r,0,r,1,l,1]);
   else quad(edge(a,hi,s),edge(b,hi,s),edge(b,lo,s),edge(a,lo,s),mark,[1-l,1,1-r,1,1-r,0,1-l,0]);
  }
 }
 const rods=(pts,r,mat,seg=5)=>{
  for(let i=1;i<pts.length;i++)if(Math.hypot(...pts[i].map((v,j)=>v-pts[i-1][j]))>.0004)rod(pts[i-1],pts[i],r,mat,seg);
 };
 function curve(points,r,mat){
  if(low||points.length<3)return rods(points,r,mat,low?5:7);
  const path=new T.CatmullRomCurve3(points.map(x=>new T.Vector3(...x)));
  const geom=new T.TubeGeometry(path,(points.length-1)*4,r,7,false);
  put(geom,mat,0,0,0);
 }
 const cuboid=(center,w,h,d,mat,r=.0)=>box(center[0],center[1],center[2],w,h,d,mat,0,0,r);
 const pole=(a,b,r,metal=p.steel)=>rod(a,b,r,metal,low?5:8);
 const block=(x,y,z,w,h,d,color)=>box(x,y,z,w,h,d,color);
 const deckObject=(at,w,h,d,color)=>cuboid(at,w,h,d,color);
 function cleat(x,y,z){
  box(x,y,z,.28,.036,.087,p.aluminum);
  for(const f of [-1,1])pole([x+f*.091,y,z],[x+f*.109,y+.079,z],.029);
  pole([x-.175,y+.075,z],[x+.175,y+.075,z],.026);
 }
 function decal(mat,x,y,z,w,h,normal=1){
  const f=normal===1?1:-1;
  quad([x-f*w*.5,y-h*.5,z],[x+f*w*.5,y-h*.5,z],[x+f*w*.5,y+h*.5,z],[x-f*w*.5,y+h*.5,z],mat);
 }
 function flag(x,y,z,w=.52,h=.35){
  if(low)return;
  const a=new T.PlaneGeometry(w,h,13,7);
  const v=a.attributes.position;
  for(let i=0;i<v.count;i++){
   const u=(v.getX(i)+w*.5)/w;
   v.setZ(i,Math.sin(u*7.1+v.getY(i)*1.5)*.048*u);
   v.setY(i,v.getY(i)-.056*u*u);
  }
  a.computeVertexNormals();put(a,p.flag,x+w*.5,y,z,0,.38,0);
 }
 function seats(x,y,z,direction=1,style='navy'){
  block(x,y+.139,z,.51,.278,.355,p.matte);
  block(x+.04*direction,y+.303,z,.49,.079,.367,p[style]);
  block(x-.225*direction,y+.504,z,.095,.438,.345,p[style]);
  if(high)block(x-.19*direction,y+.68,z,.076,.113,.239,p[style]);
 }
 if(kind===2){
  // The published 41-foot Boston-built water shuttle is low and lightly
  // flared. It isn't a workboat: the cockpit is truly open below the roof.
  const L=12.50,B=3.68,top=1.493;
  const s=loft({T,mesh,sub,hull:p.yacht},L,B,[
   [0,.847,-.14,0],[.053,.919,-.11,0],[.132,.982,-.052,0],[.264,1.0,-.007,0],
   [.50,.98,.015,0],[.68,.89,.058,0],[.775,.749,.13,0],[.863,.56,.21,0],
   [.926,.378,.252,0],[.975,.167,.284,0],[1,0,.22,0]],{min:-.691,top,bow:1.19,deck:p.white});
  const edge=(x,y,i)=>s(x/L+.5,y,i,.013);
  // Dark sheer strake and softer black boot line. Small scuppers interrupt
  // the brushed rubbing strip rather than floating along the painted side.
  for(const side of [-1,1]){
   const pts=Array.from({length:13},(_,i)=>s(.009+.981*i/12,top-.022,side,.014));
   curve(pts,.021,p.aluminum);
   curve(pts.map(([x,y,z])=>[x,y-.039,z+side*.006]),.010,p.dark);
   wrapDecal(p.yachtLetters,-2.65,-.15,.42,1.002,edge,side);
   const slot=[[.606,1.191],[.841,1.171],[.814,.970],[.63,.971]];
   const array=slot.map(([t,h])=>s(t,h,side,.014));
   sideFace(...array,p.dark,side);
   for(const [a,b] of [[.677,.673],[.741,.735]])pole(s(a,1.158,side,.018),s(b,.991,side,.019),.012,p.aluminum);
   for(let i=0;i<5;i++){
    const x=-4.5+i*.351;
    const a=edge(x,.321+random(i)*.065,side);
    pole(a,[a[0],a[1],a[2]+side*.019],.025,p.matte);
   }
   if(high)for(const u of [.44,.49,.55]){
    const a=s(u,1.34,side,.008);
    pole(a,[a[0],a[1],a[2]+side*.013],.012,p.dark);
   }
  }
  function bowCap(){
   const w0=1.031,w1=.825,w2=.507;
   const ribs=[[.88,top+.038,w0],[2.67,top+.147,w1],[4.09,top+.066,w2],[4.92,top+.141,.21]];
   for(let i=0;i<ribs.length-1;i++){
    const [a,h,w]=ribs[i],[b,j,u]=ribs[i+1];
    quad([a,h,-w],[a,h,w],[b,j,u],[b,j,-u],p.white);
    for(const q of [-1,1]){
     sideFace([a,h,w*q],[b,j,u*q],[b,j-.13,u*q],[a,h-.10,w*q],p.white,q);
    }
   }
   cuboid([2.96,top+.16,0],.76,.043,.47,p.marine);
   cuboid([3.02,top+.188,0],.61,.021,.34,p.smoke);
   for(const a of [-1,1]){
    pole([3.85,top+.259,a*.36],[5.47,top+.289,a*.17],.022);
    for(const x of [4.04,4.9])pole([x,top+.151,a*(x>4.5?.239:.41)],[x,top+.28,a*(x>4.5?.239:.41)],.016);
   }
   cleat(5.42,top+.29,0);
  }
  bowCap();
  const base=1.37,cWind=2.08,roof=2.878,sideW=1.40,fin=-5.72,frm=.89;
  // The aft two metres are an uncovered side opening under a shallow
  // molded roof, rather than a box with more tinted panes.
  const wallZ=(side,at,t)=>side*(sideW-(at>0?at*.095:0)-(t>.5?.036:0));
  const wind=(x,y,z)=>[x+(cWind-x)*(1-Math.max(0,Math.min(1,(y-1.76)/1.025))),y,z];
  const rings=[
   [fin,roof-.062,1.49],[fin+.12,roof+.008,1.537],[-4.95,roof+.051,1.563],
   [-3.8,roof+.071,1.562],[-1.11,roof+.094,1.527],[.40,roof+.075,1.437],[1.22,roof+.035,1.29]];
  for(let i=1;i<rings.length;i++){
   const [x,y,w]=rings[i-1],[X,Y,W]=rings[i];
   quad([x,y,-w],[x,y,w],[X,Y,W],[X,Y,-W],p.roof);
   for(const a of [-1,1]){
    sideFace([x,y,a*w],[X,Y,a*W],[X,Y-.073,a*(W-.038)],[x,y-.068,a*(w-.040)],p.white,a);
    face([x,y-.068,a*(w-.040)],[X,Y-.073,a*(W-.038)],[X,Y-.076,0],[x,y-.071,0],p.cream,1,-1);
   }
  }
  for(const [x,y,w]of [rings[0],rings.at(-1)])
   face([x,y,-w],[x,y,w],[x,y-.068,w-.041],[x,y-.068,-w+.041],p.white,0,x<0?-1:1);
  // Slanted wheelhouse glass, rounded mullions and a second open saloon.
  for(const side of [-1,1]){
   const f0=wind(frm,1.73,side*1.391),f1=wind(frm,2.79,side*1.25);
   const z1=wallZ(side,-.5,1);
   quad([-1.92,1.719,side*1.406],f0,f1,[-1.92,2.80,z1],p.glass);
   rods([[-1.93,1.72,side*1.414],f0,f1,[-1.94,2.798,z1],[-1.93,1.72,side*1.414]],.047,p.white,6);
   rods([[-.88,1.70,side*1.414],[-.88,2.79,z1]],.027,p.white,6);
   sideFace([-2.12,1.36,side*1.411],wind(frm+.07,1.36,side*1.41),f0,[-2.12,1.719,side*1.411],p.white,side);
   for(const x of [-1.95,-3.17,-4.56,fin+.043]){
    const z=side*(1.402+(x<-5?.047:0));
    pole([x,1.332,z],[x,roof-.054,z*.985],x<-5?.041:.034,p.white);
   }
   const frames=[[-5.62,1.682,side*1.431],[-1.94,1.682,side*1.402]];
   pole(frames[0],frames[1],.050,p.white);
   for(const j of [-5.16,-3.66,-2.33]){
    cleat(j,base+.060,side*1.53);
    const y=1.21;pole([j,y,side*1.573],[j-.07,y+.086,side*1.656],.021,p.aluminum);
   }
   if(!low)for(const j of [-4.65,-3.28]){
    const z=side*1.608;
    pole([j,1.32,z],[j-.19,.809,z+side*.114],.015,p.line);
    poseFender(j-.19,.812,z+side*.114,.12,.43,p.matte);
   }
  }
  const a=wind(frm,1.74,-1.383),b=wind(frm,1.74,1.383),c=wind(frm,2.792,1.24),d=wind(frm,2.792,-1.24);
  quad(a,b,c,d,p.glass);
  curve([a,b,c,d,a],.047,p.white);
  for(const z of [-.486,.486]){
   pole(wind(frm-.003,1.743,z),wind(frm,2.793,z*.858),.026,p.white);
  }
  for(const q of [-1,1]){
   const x=.614,z=q*.53;
   pole([x,2.095,z],[x-.20,2.486,z-q*.16],.011,p.dark);
   pole([x-.20,2.486,z-q*.16],[x-.21,2.535,z-q*.295],.009,p.dark);
  }
  // Helm electronics and light interior details seen through real panes.
  block(.511,1.798,.52,.61,.218,.681,p.dark);box(.55,1.94,.54,.295,.074,.433,p.matte,0,0,-.19);
  pole([.381,1.878,.54],[.246,1.954,.54],.019,p.steel);
  const wheel=new T.TorusGeometry(.126,.011,7,18);put(wheel,p.dark,.227,1.986,.54,0,Math.PI*.5,.23);
  for(const x of [-.12,-1.27,-2.59,-3.59,-4.60])for(const q of [-1,1])
   if(!low||x<-.72)seats(x,1.276,q*.952,x===-.12?1:-1,x===-3.59?'cream':'navy');
  block(-5.966,1.22,0,.374,.087,2.83,p.teak);
  block(-5.931,1.487,0,.082,.394,2.71,p.white);
  pole([-5.969,1.676,-1.34],[-5.969,1.676,1.34],.020,p.steel);
  pole([-5.888,1.788,1.20],[-5.96,2.475,1.20],.022,p.steel);
  flag(-6.03,2.30,1.21,.58,.363);
  block(.611,2.987,0,.518,.117,.339,p.white);
  block(.484,3.067,0,.708,.048,.126,p.marine);
  for(const [x,z,h] of [[.81,.68,3.295],[.72,-.73,3.378]])pole([x,2.932,z],[x+.02,h,z],.013);
  block(1.39,2.756,.96,.216,.032,.081,p.navGreen);
  block(1.39,2.756,-.96,.216,.032,.081,p.navRed);
  return;
 }

 function poseFender(x,y,z,r,h,mat){
  put(new T.CylinderGeometry(r*.89,r,h,low?6:10),mat,x,y,z,0,0,.09);
 }
 const L=27*scale,B=8.5*scale,top=1.544*scale;
 const mainShape=[
  [0,.88,-.022,0],[.05,.94,-.04,0],[.13,.98,-.065,0],[.32,1.0,-.064,0],[.64,.958,-.022,0],
  [.77,.88,.027,0],[.89,.736,.138,0],[.956,.63,.21,0],[1,.428,.39,0]];
 const s=loft({T,mesh,sub,hull:p.ferry},L,B,mainShape,{min:-.61,top,base:.57*scale,bow:2.16,deck:p.waterDeck});
 // Two narrow immersed hulls, not a painted line on a single rectangular
 // footprint. They are open to the water at the overhanging bow.
 for(const a of [-1,1]){
  loft({T,mesh,sub:low?17:23,hull:p.ferry},L,1.99*scale,[
   [0,.68,0,0],[.13,.97,0,0],[.29,1,0,0],[.62,.98,.1,0],[.83,.80,.13,0],[.95,.434,.22,0],[1,0,.41,0]],
   {z:a*B*.391,min:-.61,top:.746*scale,texMax:top,bow:1.68});
  for(const v of [.08,.37,.64,.933])cleat(...s(v,top+.009,a,-.19));
 }
 const yy=v=>v*scale,xx=v=>v*scale,zz=v=>v*scale;
 const coords=(x,y,z)=>[xx(x),yy(y),zz(z)];
 const patch=(a,b,c,d,m)=>quad(coords(...a),coords(...b),coords(...c),coords(...d),m);
 const sideScaled=(a,b,c,d,m,side)=>sideFace(coords(...a),coords(...b),coords(...c),coords(...d),m,side);
 const rr=(a,b,r,mat=p.steel)=>pole(coords(...a),coords(...b),r,mat);
 const LZ=(u,y,side)=>side*(3.638-Math.max(0,u-5.51)*.184-Math.max(0,-u-7)*.089-Math.max(y-3.75,0)*.147);
 const boundary=(x,y,a,bias=0)=>coords(x,y,LZ(x,y,a)+a*bias);
 const sidePatch=(l,r,b,t,side,mat,off=0)=>sideFace(boundary(l,b,side,off),boundary(r,b,side,off),
  boundary(r,t,side,off),boundary(l,t,side,off),mat,side);
 // Lower passenger saloon with a continuous dark window ribbon.
 for(const a of [-1,1]){
  sidePatch(-8.61,8.72,1.57,2.531,a,p.white);
  sidePatch(-8.67,8.74,3.65,4.30,a,p.white);
  sidePatch(-8.75,-7.62,2.53,3.66,a,p.white);
  const u0=-7.63,end=8.62,span=(end-u0)/9;
  for(let i=0;i<9;i++){
   const l=u0+i*span,r=l+span;
   sidePatch(l,r,2.535,2.658,a,p.dark,.023);
   sidePatch(l,r,3.553,3.649,a,p.dark,.023);
   sidePatch(l,l+.094,2.657,3.555,a,p.dark,.026);
   sidePatch(r-.096,r,2.657,3.555,a,p.dark,.026);
   sidePatch(l+.091,r-.093,2.657,3.555,a,i%4===1?p.glass:p.smoke,.04);
   const brush=i===3?p.aluminum:p.steel;
   const a0=boundary(l+.066,2.639,a,.055),a1=boundary(r-.075,2.639,a,.055),
     a2=boundary(r-.075,3.578,a,.055),a3=boundary(l+.066,3.578,a,.055);
   rods([a0,a1,a2,a3,a0],.025,brush,5);
   if(!low)block(xx((l+r)/2),yy(2.10),zz(a*2.96),xx(.70),yy(.23),zz(.41),p.cream);
  }
  // Glazing and recessed access door behind the stairs to the sun deck.
  sidePatch(-10.74,-8.47,1.72,2.42,a,p.white);
  sidePatch(-10.63,-8.53,3.56,4.08,a,p.white);
  sidePatch(-10.52,-8.91,2.40,3.58,a,p.smoke,.026);
  for(const x of [-10.57,-9.82,-8.94])pole(boundary(x,2.391,a,.053),boundary(x,3.587,a,.053),.036,p.white);
  const q=a;
  // The green stripe continues from paint onto the cladding, not a
  // rectangular stripe box hovering near the rails.
  for(let i=0;i<18;i++){
   const l=lerp(-3.9,8.72,i/18),r=lerp(-3.9,8.72,(i+1)/18);
   const sweep=x=>1.622+.62*smooth(Math.min(1,Math.max(0,(x+3.9)/12.63)));
   sideFace(boundary(l,sweep(l),a,.012),boundary(r,sweep(r),a,.012),
    boundary(r,sweep(r)+.103,a,.012),boundary(l,sweep(l)+.103,a,.012),p.shipStripe,a);
  }
  if(p.tMark&&name!=='HARBOR EXPRESS'){
   wrapDecal(p.tMark,xx(-4.08),xx(4.73),yy(3.711),yy(4.271),
    (x,y,a)=>boundary(x/scale,y/scale,a,.022),a);
  }
  const mark=p.name(name,a===1?'#2c6293':'#24678e');
  block(xx(10.92),yy(2.106),zz(a*2.902),xx(2.153),yy(.58),.038,p.white);
  decal(mark,xx(10.92),yy(2.106),zz(a*2.927),xx(1.925),yy(.51),q);
  // Diagonal enclosed stair casing carries the prominent aft vehicle door.
  sideScaled([-11.86,1.72,a*3.58],[-8.48,1.72,a*3.638],[-6.75,3.98,a*3.621],[-8.42,3.98,a*3.637],p.white,a);
  for(let j=0;j<6;j++){
   const x=-10.7+j*.43,y=2.076+j*.28,z=a*2.75;
   deckObject(coords(x,y,z),xx(.463),yy(.056),zz(.991),p.waterDeck);
  }
  rr([-10.7,2.89,a*3.11],[-8.41,4.25,a*3.11],.029);
  for(const x of [-6.44,4.75,10.53]){
   const y=1.50,z=a*(x>8?3.01:3.89);
   if(!low)poseFender(xx(x),yy(y-.461),zz(z),.132,yy(.675),p.matte);
   cleat(...coords(x,y+.21,z*.84));
  }
  // Open cargo foredeck under its strongly sloping white top rail.
  const z=a*2.97;
  sideScaled([7.88,3.80,z],[13.15,2.35,a*1.99],[13.18,2.19,a*1.96],[7.86,3.42,z],p.white,a);
  for(let j=0;j<6;j++){
   const x=8.66+j*.731,t=j/5,z=a*lerp(3.001,2.061,t),y=lerp(3.443,2.153,t);
   rr([x,1.60,z],[x,y,z],.040,p.marine);
  }
  rr([8.73,2.350,a*3.00],[12.29,2.350,a*2.10],.028);
  rr([9.0,1.849,a*3.01],[12.56,1.849,a*2.09],.022);
  const start=-12.74,last=-1.76;
  for(let i=0;i<=10;i++){
   const u=i/10,x=lerp(start,last,u),z=a*lerp(3.26,3.67,smooth(u));
   rr([x,4.207,z],[x,5.092,z],.034,p.aluminum);
   if(i>0){
    const v=(i-1)/10,l=lerp(start,last,v),z0=a*lerp(3.26,3.67,smooth(v));
    for(const y of [4.454,4.707,4.947,5.051])rr([l,y,z0],[x,y,z],y>5?.031:.019);
   }
  }
 }
 // Main saloon floor, connecting roof, and the accessible aft upper deck.
 for(const [c,w,h,d,ma] of [
   [[-1.62,1.723,0],20.52,.137,6.97,p.marine],
   [[-2.33,4.278,0],21.1,.242,7.155,p.marine],
   [[-9.83,4.156,0],5.5,.103,7.28,p.waterDeck],
   [[-5.23,5.971,0],8.54,.147,7.06,p.roof],
   [[-5.21,5.885,0],8.55,.076,7.05,p.cream]])deckObject(coords(...c),xx(w),yy(h),zz(d),ma);
 for(const f of [-1,1])for(const x of [-9.19,-6.96,-4.74,-2.93])rr([x,4.297,f*3.274],[x+.062,5.921,f*3.247],.042,p.aluminum);
 // Side walls of the raised pilot cabin rise from the tapered arch
 // behind the wheelhouse; its windshield projects a little forward.
 for(const side of [-1,1]){
  const z=side*2.55;
  sideScaled([-2.0,4.32,z],[7.32,4.32,z],[7.26,5.04,z],[.19,5.05,z],p.white,side);
  sideScaled([-2.0,4.32,z],[.15,5.06,z],[1.6,5.92,z],[-1.05,5.95,z],p.white,side);
  sideScaled([-1.05,5.945,z],[1.60,5.94,z],[7.55,5.943,z],[7.61,6.081,z],p.white,side);
  patch([.32,5.05,z],[7.25,5.04,z],[7.57,5.941,z],[1.55,5.941,z],p.glass);
  const polys=[[[.32,5.05,z],[7.25,5.04,z],[7.57,5.941,z],[1.55,5.941,z],[.32,5.05,z]]];
  for(const a of polys)rods(a.map(q=>coords(...q)),.052,p.white);
  for(const x of [1.64,2.91,4.29,5.78])rr([x,5.046,z],[x+.28,5.953,z],.031);
 }
 patch([7.28,5.044,-2.55],[7.28,5.044,2.55],[7.57,5.947,2.55],[7.57,5.947,-2.55],p.glass);
 for(const y of [5.044,5.943]){
  const x=y<5.6?7.28:7.57;
  rr([x,y,-2.55],[x,y,2.55],.047,p.white);
 }
 for(const z of [-2.55,-1.25,0,1.25,2.55])rr([7.278,5.044,z],[7.57,5.95,z],.041,p.white);
 deckObject(coords(3.95,6.019,0),xx(7.56),yy(.135),zz(5.29),p.roof);
 deckObject(coords(6.63,4.793,0),xx(.877),yy(.474),zz(4.05),p.dark);
 for(const a of [-1,1]){
  seats(xx(5.29),yy(4.15),zz(a*1.38),1);
  for(let j=0;j<4;j++){
   const x=-11.76+j*1.36;
   if(!low)seats(xx(x),yy(4.306),zz(a*2.08),1,'cream');
  }
  for(const x of [-11.48,-9.89,-7.91]){
   if(low&&x!==-9.89)continue;
   put(new T.CylinderGeometry(.148,.148,xx(1.146),low?8:11),p.white,xx(x),yy(4.806),zz(a*2.92),0,0,Math.PI*.5);
   for(const dx of [-.389,.349])put(new T.CylinderGeometry(.153,.153,.045,low?8:11),p.matte,xx(x+dx),yy(4.806),zz(a*2.92),0,0,Math.PI*.5);
  }
  const ring=new T.TorusGeometry(.197,.041,6,14);
  put(ring,p.life,xx(8.83),yy(2.29),zz(a*3.019));
 }
 // Slanted mast and two radar bars, domed antenna, navigation lights.
 const q=(x,y,z)=>coords(x,y,z);
 pole(q(2.2,6.018,0),q(1.032,7.788,0),.094,p.aluminum);
 pole(q(2.33,6.192,.219),q(1.34,7.416,.219),.029,p.steel);
 for(const [x,y]of [[1.85,6.64],[1.53,7.153]]){
   deckObject(q(x,y,0),xx(.63),yy(.091),zz(.241),p.marine);
   deckObject(q(x+.14,y+.10,0),xx(.127),yy(.059),zz(1.361),p.white);
 }
 put(new T.SphereGeometry(.238,12,8),p.marine,xx(-.07),yy(6.24),0);
 for(const s of [-1,1]){
   pole(q(6.68,6.07,s*.91),q(6.61,6.914,s*.94),.019,p.steel);
   deckObject(q(6.92,6.033,s*2.263),xx(.33),yy(.123),zz(.194),s<0?p.navRed:p.navGreen);
 }
 deckObject(q(7.41,6.057,.951),xx(.28),yy(.148),zz(.194),p.dark);
 flag(xx(-12.691),yy(5.544),zz(2.66),.85,.51);
}
export function sculptHarborCraft(args){
 build(args);
}
