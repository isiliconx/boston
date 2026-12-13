// The Southwest Corridor shared a finish schedule, not a building shape.
// These are original, compressed interpretations of the paid-lobby sections
// (see docs/hall-southwest.md), not changes to the GTFS approach or fare line.
const themes={
 bbsta:{height:7.62,floor:'tanPaver',beam:'bench',wall:'brick',top:'ivory',base:'blackTile',stripe:'concrete'},
 rugg:{height:7.56,floor:'paver',beam:'blackSteel',wall:'step',top:'step',base:'soot',stripe:'fascia'},
 rcmnl:{height:5.51,floor:'brick',beam:'concrete',wall:'brick',top:'step',base:'slate',stripe:'concrete'},
 jaksn:{height:5.65,floor:'brick',beam:'metal',wall:'brick',top:'step',base:'slate',stripe:'ochre'},
 sbmnl:{height:3.73,floor:'brick',beam:'dull',wall:'brick',top:'brick',base:'concrete',stripe:'dull'},
 grnst:{height:4.56,floor:'tanPaver',beam:'metal',wall:'brick',top:'paint',base:'slate',stripe:'fascia'},
 forhl:{height:7.55,floor:'brick',beam:'pale',wall:'brick',top:'step',base:'slate',stripe:'fascia'}
};
export const southwestTheme=id=>Object.hasOwn(themes,id)?themes[id]:undefined;

const sides=[-1,1],TAU=Math.PI*2;
const lerp=(a,b,t)=>a+(b-a)*t;
// All side fittings measure from the wall plane, not the walking width.
function hall(k,p){
 const {m,box,wall,tube,beam,quad}=k,{top:t,room:w,hall:a,rear:b,roomHeight:h}=p;
 const L=b-a,C=(b+a)*.5;
 const side=(d,y,s,depth,height,len,mat,inset=0,shade=null)=>
  box(d*(w-inset-depth*.5),t+y,s,depth,height,len,mat,null,shade);
 const strip=(d,y,height,mat,depth=.047)=>side(d,y,C,depth,height,L,mat);
 const skin=(d,y0,y1,mat,tones=[.76,.76,1,1])=>wall(mat,d*w,a,b,t,t,y0,y1,tones);
 const facet=(material,x,y,u,v,from=a,to=b,tones=[1,1,1,1])=>
  // This winding faces the rider, keeping one-sided metal faces visible.
  quad(material,[[x,t+y,to],[u,t+v,to],[u,t+v,from],[x,t+y,from]],
   [[x,to],[u,to],[u,from],[x,from]],tones);
 const span=(x,y,u,v,s,thick,deep,mat)=>
  beam(x,t+y,s,u,t+v,s,thick,deep,mat);
 const acrossTube=(x,y,u,v,s,r,mat)=>tube(x,t+y,s,u,t+v,s,r,mat);
 const longitudinal=(x,y,lo,hi,r,mat)=>tube(x,t+y,lo,x,t+y,hi,r,mat);
 const bays=(pitch)=>{
  // The two end planes belong to the common station kit; keep beams inside.
  const count=Math.max(2,Math.round((L-.42)/pitch)),start=a+.22,end=b-.22,step=(end-start)/count;
  return {count,start,end,step,s:i=>start+i*step};
 };
 return {k,m,box,t,w,h,a,b,L,C,side,skin,strip,facet,span,acrossTube,longitudinal,bays};
}
function lamp(g,x,y,s,length,{cool=false,hangers=0,wide=.242}={}){
 const {m,t,k:{box,tube}}=g;
 const len=Math.max(.16,length);
 box(x,t+y,s,wide,.092,len+.034,m.lead);
 box(x,t+y-.047,s,wide-.022,.028,len,m.fascia);
 for(const d of sides){
  box(x+d*wide*.212,t+y-.072,s,wide*.285,.025,len-.047,cool?m.tubeCool:m.bulb);
  box(x,t+y-.023,s+d*(len*.5-.018),wide+.012,.092,.036,m.dull);
  if(hangers>0)tube(x,t+y+.035,s+d*len*.25,x,t+y+hangers,s+d*len*.25,.014,m.dull);
 }
}
function pendant(g,x,y,s,roof,{globe=false,r=.16,finish=g.m.pale}={}){
 const {m,t,k:{tube,dot}}=g;
 if(roof>y+.15)tube(x,t+y+.08,s,x,t+roof,s,.015,m.dull);
 if(globe){
  dot(x,t+y-.043,s,r,r*.91,r,m.bulb);
  tube(x,t+y+.031,s,x,t+y+.062,s,r*1.04,finish);
  tube(x,t+y+.062,s,x,t+y+.151,s,r*.51,finish);
 }else{
  tube(x,t+y+.064,s,x,t+y+.19,s,r*.62,finish);
  dot(x,t+y-.008,s,r*1.03,.096,r*1.03,finish);
  tube(x,t+y-.083,s,x,t+y-.064,s,r*.93,m.bulb);
  tube(x,t+y-.064,s,x,t+y-.047,s,r*1.05,m.silver);
 }
}
function spot(g,x,y,s,r=.095){
 const {m,t,k:{tube}}=g;
 tube(x,t+y-.016,s,x,t+y+.025,s,r*1.32,m.dull);
 tube(x,t+y-.028,s,x,t+y-.015,s,r*1.19,m.pale);
 tube(x,t+y-.033,s,x,t+y-.023,s,r,m.bulb);
}
function sidePane(g,d,lo,hi,y0,y1,{bars=0,split=0,inset=.032,frame=g.m.blackSteel,tone=.38}={}){
 const {m,side,t,w,k:{quad}}=g,S=(lo+hi)*.5,v=y1-y0,len=hi-lo;
 side(d,(y0+y1)*.5,S,.025,v,len,m.ink,inset);
 // Opaque-backed structural glazing. The graded light bands suggest
 // reflections and a shaded lower pane without a fake skyline texture.
 const n=Math.max(1,bars+1),X=d*(w-inset-.044);
 for(let j=0;j<n;j++){
  const A=lo+j*len/n+.028,B=lo+(j+1)*len/n-.028;
  const fade=tone*(.74+.27*Math.sin((A+B)*.945+d*.7)**2);
  const bands=[
   [y0+.040,y0+v*.25,fade*.26,fade*.45],
   [y0+v*.25,y0+v*.63,fade*.45,fade*.89],
   [y0+v*.63,y1-.041,fade*.89,fade*.75]
  ];
  for(const [y,z,bottom,top] of bands)
   quad(m.sidelight,[[X,t+y,A],[X,t+y,B],[X,t+z,B],[X,t+z,A]],
    [[0,0],[1,0],[1,1],[0,1]],[bottom*.9,bottom,top*.94,top]);
  side(d,y0+v*.047,(A+B)*.5,.012,v*.035,B-A,m.silver,inset+.049);
  // A sliver of reflected light whose ends break on each window seam.
  if(j%2)quad(m.chromeGlass,[[X-d*.011,t+y0+v*.68,A],[X-d*.011,t+y0+v*.92,B],
   [X-d*.011,t+y0+v*.969,B],[X-d*.011,t+y0+v*.719,A]],
   [[0,0],[1,0],[1,1],[0,1]]);
 }
 for(let j=0;j<=n;j++)side(d,(y0+y1)*.5,lo+j*len/n,.076,v+.044,.052,frame,inset+.012);
 for(const y of [y0,y1,...(split>0?[lerp(y0,y1,split)]:[])])
  side(d,y,S,.078,.046,len+.081,frame,inset);
}
function groutBlocks(g,d,lo,hi,y0,y1,rows,cols,frame=g.m.fascia){
 const {m,side}=g,dy=(y1-y0)/rows,ds=(hi-lo)/cols;
 side(d,(y0+y1)*.5,(hi+lo)*.5,.026,y1-y0+.047,hi-lo+.047,m.concrete,.034);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const s=lo+(i+.5)*ds,y=y0+(j+.5)*dy;
  const tone=.23+.13*Math.sin(i*2.32+j*8.9)**2;
  side(d,y,s,.020,dy-.012,ds-.013,frame,.060,tone+.29);
  side(d,y+dy*.135,s-.035*ds,.010,.6*dy,.84*ds,m.sidelight,.080,tone);
  side(d,y-dy*.283,s,.004,.008,.73*ds,m.silver,.089);
 }
}
function edgeTubeColumn(g,d,y,s,r,mat,base=0,inset=.176){
 const {k:{tube},t,w,m}=g,x=d*(w-inset);
 tube(x,t+base,s,x,t+y,s,r,mat);
 tube(x,t+base+.035,s,x,t+base+.122,s,r+.018,m.dull);
 tube(x,t+y-.19,s,x,t+y-.071,s,r+.031,m.fascia);
}
function railShallows(g,d,y,mat,start=g.a,stop=g.b){
 const {w,t,k:{tube,box},m}=g,x=d*(w-.13);
 tube(x,t+y,start,x,t+y,stop,.029,mat);
 for(let s=start+.43;s<stop-.18;s+=1.46){
  box(d*(w-.032),t+y-.094,s,.064,.134,.076,m.dull);
  tube(x,t+y-.017,s,d*(w-.046),t+y-.09,s,.016,mat);
 }
}
function slotGrille(g,x,y,s,w,len,mat=g.m.blackSteel){
 const {m,t,box}=g;
 box(x,t+y,s,w,.018,len,mat);
 for(let i=1;i<10;i++)box(x-w*.5+i*w*.1,t+y-.014,s,.009,.014,len-.038,m.dull);
}
function beamEnd(g,d,s,y,cap=m=>m.metal){
 const {m,side}=g;
 side(d,y,s,.182,.24,.266,cap(m));
 for(const ds of [-.087,.087])for(const dy of [-.072,.072])side(d,y+dy,s+ds,.022,.027,.029,m.dull,.182);
}

function backBay(g){
 const {m,k:{box,beam,tube},w,h,t,a,b,L,C,bays,facet,span,skin,strip,side}=g;
 const spring=3.30,steps=28;
 const arch=i=>{
  const u=2*i/steps-1;
  return [w*u,spring+(h-spring)*Math.sqrt(Math.max(0,1-u*u))];
 };
 const r=bays(3.15);
 // Glulam springs low against the supports, but the roof bears higher.
 // In that wedge above the spring line, both clerestories remain visible.
 const eave=h-1.17;
 const deck=x=>eave+(h-eave+.074)*(1-(x/w)**2);
 for(let i=0;i<steps;i++){
  const [x,y]=arch(i),[u,v]=arch(i+1),Y=deck(x),V=deck(u);
  facet(m.soot,x,Y,u,V,a,b,[.56,.69,.85,.77]);
  box(x,t+Y-.043,C,.045,.094,L,m.wood);
  box(lerp(x,u,.51),t+lerp(Y,V,.51)-.041,C,.030,.07,L,m.bench,null,.69);
  for(let j=0;j<=r.count;j++){
   const s=r.s(j);
   // Deep bent glulam: split-color lower face and the repeating lamination seam.
   span(x,y-.178,u,v-.178,s,.385,.258,m.bench);
   span(x,y-.354,u,v-.354,s,.031,.267,m.wood);
   for(const ds of [-.135,.135])
    span(x,y-.235,u,v-.235,s+ds,.022,.009,m.wood);
   if(i%5===0)span(x,y-.189,u,v-.189,s,.023,.274,m.metal);
   if(i%3===1&&Y>y+.27)beam(x,t+y-.015,s,x,t+Y-.051,s,.052,.066,m.dull);
  }
 }
 for(const d of sides){
  skin(d,-.10,spring+.04,m.brick,[.36,.49,.91,.82]);
  skin(d,spring,eave,m.ivory,[.48,.48,.68,.63]);
  strip(d,.16,.34,m.blackTile);
  strip(d,2.5,.255,m.concrete,.248);
  strip(d,2.62,.043,m.steam,.266);
  strip(d,3.11,.154,m.concrete,.145);
  for(let j=0;j<=r.count;j++){
   const s=r.s(j);
   side(d,1.44,s,.284,2.25,.49,m.brick);
   side(d,.50,s,.297,.18,.512,m.slate);
   side(d,2.79,s,.289,.412,.516,m.sand);
   side(d,3.39,s,.34,1.06,.478,m.bench);
   side(d,3.05,s,.367,.177,.484,m.dull);
   side(d,3.10,s,.382,.027,.471,m.silver);
   if(j===r.count)continue;
   const left=s+.27,right=s+r.step-.27,mid=(left+right)*.5;
   // The ticket-hall wall has dark arched recesses below the horizontal stone.
   side(d,1.295,mid,.013,1.915,right-left,m.soot,.034);
   const run=(right-left)*.423,y0=2.64;
   const A=d*(w-.071),B=d*(w-.091);
   for(let i=0;i<24;i++){
    const q=i*Math.PI/24,v=(i+1)*Math.PI/24;
    const S=mid-run*Math.cos(q),E=mid-run*Math.cos(v),Y=.475*Math.sin(q),Z=.475*Math.sin(v);
    g.k.quad(m.soot,[[A,t+y0,S],[A,t+y0,E],[A,t+y0+Z,E],[A,t+y0+Y,S]],
     [[S,0],[E,0],[E,Z],[S,Y]],[.44,.46,.72,.68]);
    const U=mid-(run+.047)*Math.cos(q),F=mid-(run+.047)*Math.cos(v),K=.527*Math.sin(q),H=.527*Math.sin(v);
    const edges=[[B,t+y0+Y,S],[B,t+y0+K,U],[B,t+y0+H,F],[B,t+y0+Z,E]];
    if(d<0)edges.reverse();
    g.k.quad(m.concrete,edges,[[0,0],[0,1],[1,1],[1,0]]);
   }
   groutBlocks(g,d,left+.025,right-.025,3.745,eave-.22,12,Math.max(8,Math.round((right-left)/.197)),m.pale);
   for(const y of [3.69,eave-.181])side(d,y,mid,.157,.12,right-left+.074,m.concrete);
   side(d,(3.69+eave)*.5,s,.172,eave-3.63,.185,m.sand);
  }
 }
 for(let j=0;j<r.count;j++){
  const s=r.s(j)+r.step*.51;
  const y=h-2.30;
  tube(0,t+y+.1,s,0,t+h-.22,s,.022,m.dull);
  tube(-w*.71,t+y+.13,s,w*.71,t+y+.13,s,.029,m.dull);
  for(const d of [-.49,-.22,.05,.32,.59])pendant(g,w*d,y,s,y+.19,{globe:true,r:.205,finish:m.fascia});
 }
}

function ruggles(g){
 const {m,k:{box,beam,tube},w,t,h,a,b,L,C,facet,bays,span,acrossTube,side,skin,strip}=g;
 const radius=w*.688,rise=2.63,spring=h-rise,steps=24;
 const r=bays(2.94);
 const section=(i,offset=0)=>{
  const u=2*i/steps-1;
  return [radius*u,spring+rise*Math.sqrt(Math.max(0,1-u*u))-offset];
 };
 for(let i=0;i<steps;i++){
  const [x,y]=section(i),[u,v]=section(i+1);
  facet(m.ceiling,x,y,u,v,a,b,[.62,.74,.9,.76]);
  for(let j=0;j<4;j++){
   const f=(j+.5)/4;
   box(lerp(x,u,f),t+lerp(y,v,f)-.014,C,.013,.024,L,j===0?m.metal:m.dull);
  }
  for(let j=0;j<=r.count;j++){
   const s=r.s(j);
   acrossTube(x,y-.077,u,v-.077,s,.053,m.blackSteel);
   acrossTube(x,y-.477,u,v-.477,s,.037,m.blackSteel);
   acrossTube(x,y-(i%2?.467:.08),u,v-(i%2?.084:.469),s,.020,m.blackSteel);
   if(i%3===0)acrossTube(x,y-.089,x,y-.46,s,.016,m.dull);
  }
 }
 for(const d of sides){
  const xs=d*radius,xe=d*w,edge=spring-.46;
  const slopes=d<0?[xe,edge,xs,spring]:[xs,spring,xe,edge];
  facet(m.sidelight,...slopes,a,b);
  for(let j=0;j<=r.count*3;j++){
   const s=lerp(r.start,r.end,j/(r.count*3));
   span(xs,spring-.073,xe,edge-.084,s,.082,.047,m.dull);
   if(j%3===0){
    span(xs,spring-.369,xe,spring-.456,s,.081,.108,m.fascia);
    span(xs,spring-.362,xe,edge-.033,s+.052,.053,.045,m.blackSteel);
   }
  }
  for(let i=0;i<5;i++)box(lerp(xs,xe,i/4),t+lerp(spring,edge,i/4)-.035,C,.045,.107,L,m.blackSteel);
  skin(d,-.12,3.06,m.step);
  skin(d,3.06,h,m.soot);
  strip(d,3.24,.36,m.fascia,.283);
  strip(d,3.04,.08,m.blackSteel,.301);
  for(let j=0;j<=r.count;j++){
   const s=r.s(j);
   edgeTubeColumn(g,d,edge,s,.173,m.lead,0,.18);
   if(j===r.count)continue;
   sidePane(g,d,s+.33,s+r.step-.33,.78,2.91,{bars:2,split:.6,tone:.32,frame:m.dull});
   side(d,.669,s+r.step*.5,.280,.116,r.step-.16,m.silver);
  }
 }
 for(let i=0;i<r.count;i++){
  const s=r.s(i)+r.step*.48;
  pendant(g,-.25,h-1.68,s,h-.11,{r:.197,finish:m.pale});
  for(const d of sides)lamp(g,d*(w-1.12),spring-.81,s,r.step-.67,{cool:true,hangers:.36});
 }
 // Ruggles' artwork hangs in the ribs instead of standing on the floor.
 // This original cluster uses small asymmetric aluminum shapes, suspended
 // on fine rods, and is not a facsimile of the actual sculpture.
 for(let i=0;i<7;i++){
  const x=(i-3)*.73,S=a+L*.63+(i%3)*.46,y=5.61+.63*Math.sin(i*1.19)**2;
  const finish=[m.ochre,m.green,m.pale,m.vermilion,m.blue,m.wood,m.green][i];
  const dx=.42*Math.sin(i*2.31),ds=.49*Math.cos(i*2.15),tip=.22*Math.sin(i*1.32);
  tube(x,t+y+.091,S,x,t+h-.41,S,.009,m.dull);
  beam(x-.18,t+y-.17,S-.13,x+.31+dx,t+y+.19+tip,S+ds,.046,.085,finish);
  beam(x-.14,t+y-.177,S-.071,x+.19,t+y-.279,S+ds*.39,.063,.075,finish);
  box(x,t+y-.085,S,.062,.148,.075,m.fascia);
 }

 // A radial steel blind marks the arch end even when the rear entrance
 // itself is opaque and remains the common farehall model.
 for(const s of [a+.36,b-.36]){
  for(let i=0;i<steps;i++){
   const [x,y]=section(i,.13),[u,v]=section(i+1,.13);
   if(s>a+.6){
    const sh=.19+.16*Math.sin(i*.287)**2;
    g.k.quad(m.sidelight,[[x,t+y,s+.083],[u,t+v,s+.083],[0,t+spring-.19,s+.083],[0,t+spring-.193,s+.083]],
     [[0,0],[1,0],[1,1],[0,1]],[sh,sh*.92,sh*.59,sh*.59]);
   }
   if(i%2===0)acrossTube(0,spring-.21,x,y,s,.031,m.fascia);
   for(const f of [.32,.59,.81]){
    acrossTube(x*f,lerp(spring,y,f),u*f,lerp(spring,v,f),s,.037,m.dull);
   }
  }
 }
}

// Green Street, Jackson Square and Stony Brook all use linear metal
// ceilings, but their sections and fixtures below are visibly different.
function slats(g,x,y,u,v,lo,hi,pitch,face,detail=g.m.dull){
 const {m,facet,t,box}=g,n=Math.max(1,Math.ceil((u-x)/pitch));
 facet(m.blackSteel,x,y,u,v,lo,hi);
 for(let j=0;j<n;j++){
  const f=(j+.5)/n,X=lerp(x,u,f),Y=lerp(y,v,f),s=(lo+hi)*.5;
  const shade=.78+.24*Math.sin(j*.823+lo*.364)**2;
  box(X,t+Y-.015,s,(u-x)/n*.779,.035,hi-lo-.008,face,null,shade);
  if(j%3===0)box(X-.015,t+Y-.040,s,.018,.015,hi-lo-.055,detail,null,.83);
 }
}

// A reimagined community-banner rhythm. The photograph is not used as a
// texture; none of these stitched geometric designs are copies of the work.
function roxBanner(k,index){
 const palette=[
  ['#754b36','#d2a567','#836157','#d4c09a','#4c6e6c','#a0492c'],
  ['#775855','#a2b09a','#a04835','#d8bf82','#655e70','#ddd0b0'],
  ['#3d6359','#ad794b','#d0ba9c','#a05846','#76958c','#dfc57b'],
  ['#7f594b','#d6c499','#a87945','#8e443d','#6b8a8b','#d9b687']
 ][index%4];
 return k.decal('sw-rox-banner-'+index,432,304,({ctx,w,h,fill})=>{
  const [back,gold,earth,paper,green,red]=palette;
  fill(back,0,0,w,h);fill(gold,12,12,w-24,h-24);fill(back,18,18,w-36,h-36);
  const cols=8,rows=5,dx=(w-50)/cols,dy=(h-50)/rows;
  const poly=(col,coords)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(...coords[0]);for(const p of coords.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fill()};
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const x=25+i*dx,y=25+j*dy,a=x+dx,b=y+dy,mid=[x+dx*.5,y+dy*.5];
   const n=(i*17+j*73+index*3)%17,colors=[gold,earth,paper,green,red];
   fill(colors[n%5],x,y,dx+.15,dy+.15);
   if((j+i+index)%3===0)poly(colors[(n+2)%5],[[x+dx*.5,y],[a,y+dy*.5],[x+dx*.5,b],[x,y+dy*.5]]);
   else if((i+index)%2)poly(colors[(n+3)%5],[[x,y],[a,b],[x,b]]);
   else poly(colors[(n+4)%5],[[x,b],[a,y],[a,b]]);
   poly(colors[(n+1)%5],[mid,[x+dx*.22,y+dy*.60],[x+dx*.76,y+dy*.74]]);
   ctx.strokeStyle='#382c2749';ctx.lineWidth=1.25;ctx.strokeRect(x+1,y+1,dx-2,dy-2);
  }
  for(let i=0;i<888;i++){
   const x=(i*67.323)%w,y=(i*119.19)%h;
   fill(i%2?'#ffffdf10':'#180c1622',x,y,1+i%4,1);
  }
 });
}
function roxbury(g){
 const {m,k:{box,plate,tube,tilt,beam},w,h,t,a,b,L,C,facet,span,skin,strip,side,bays}=g;
 const clerestory=-w*.49,ledge=h-1.15,r=bays(2.48);
 // An offset lean-to, broad sloping ceiling and a glazed raised edge.
 slats(g,-w,ledge+.30,clerestory,ledge,a,b,.122,m.fascia);
 slats(g,clerestory,h,w,3.75,a,b,.109,m.cladding);
 g.k.wall(m.sidelight,clerestory,a,b,t,t,ledge+.016,h-.022);
 g.k.wall(m.sidelight,clerestory+.008,a,b,t,t,ledge+.016,h-.022);
 box(clerestory,t+ledge,C,.20,.18,L,m.concrete);
 box(clerestory,t+h-.06,C,.14,.21,L,m.concrete);
 for(let j=0;j<=r.count;j++){
  const s=r.s(j);
  span(-w,ledge+.24,clerestory,ledge-.048,s,.136,.145,m.fascia);
  span(clerestory,h-.066,w,3.69,s,.276,.284,m.concrete);
  box(clerestory,t+(h+ledge)*.5,s,.093,h-ledge,.06,m.blackSteel);
  if(j<r.count){
   box(clerestory,t+lerp(ledge,h,.44),s+r.step*.5,.078,.049,r.step,m.blackSteel);
   if(j%3===0)beam(clerestory,t+ledge+.03,s,clerestory,t+h-.081,s+r.step,.053,.048,m.blackSteel);
  }
  for(const d of sides){
   const cap=d<0?ledge+.08:3.5;
   side(d,cap*.5,s,.219,cap,.412,m.concrete);
   side(d,cap-.052,s,.259,.159,.458,m.fascia);
   beamEnd(g,d,s,cap-.21);
  }
  if(j===r.count)continue;
  lamp(g,-w*.78,ledge-.316,s+r.step*.5,r.step-.36,{cool:true,hangers:.31});
  lamp(g,w*.60,4.08,s+r.step*.5,r.step-.52,{cool:true,hangers:.29});
 }
 for(const d of sides){
  skin(d,-.09,h,d<0?m.soot:m.step,[.64,.59,.77,.88]);
  strip(d,.20,.394,m.slate,.048);
  strip(d,1.23,.135,m.concrete,.15);
  strip(d,2.98,.32,m.concrete,.242);
  for(let j=0;j<r.count;j++){
   const lo=r.s(j)+.23,hi=r.s(j+1)-.23;
   if(d<0||j%3!==1)sidePane(g,d,lo,hi,1.34,2.811,{bars:1,split:.65,tone:d<0?.45:.27,frame:m.ink});
   else for(let k0=0;k0<2;k0++){
    const s0=lo+(hi-lo)*(k0+.5)*.5;
    side(d,2.01,s0,.025,1.53,(hi-lo)*.5-.012,k0?m.step:m.sand);
    for(const y of [1.43,2.55])for(const f of [-.20,.20])
     side(d,y,s0+f*(hi-lo),.008,.022,.028,m.dull,.024);
   }
   for(const yl of [1.24,2.868])side(d,yl,(lo+hi)*.5,.188,.157,hi-lo+.148,m.concrete);
  }
 }
 const spanS=(L*.79)/5,x=-w*.58;
 for(let i=0;i<5;i++){
  const s=a+L*.106+spanS*(i+.5),y=3.67+(i%2)*.08,len=Math.min(spanS*.90,1.96),tall=1.16;
  const mat=roxBanner(g.k,i),X=x-.12*Math.sin(i*1.37);
  box(X,t+y,s,.029,tall+.021,len+.044,m.wood);
  plate(X+.017,t+y,s,len,tall,mat,tilt(0,Math.PI*.5,0));
  plate(X-.017,t+y,s,len,tall,mat,tilt(0,-Math.PI*.5,0));
  for(const d of sides){
   tube(X,t+y+tall*.5,s+d*(len*.46),X,t+h-.09,s+d*(len*.46),.011,m.dull);
   box(X,t+y+d*(tall*.5+.011),s,.061,.039,len+.073,m.wood);
  }
 }
}

function stripedColumn(g,d,s,top,index){
 const {m,t,w,k:{tube,quad,decal}}=g,x=d*(w-.211),r=.195;
 edgeTubeColumn(g,d,top,s,r,m.step,0,.211);
 tube(x,t+.135,s,x,t+2.43,s,r+.007,m.ink);
 // Wrap a locally drawn design; dozens of thin strips replace hundreds
 // of per-column solids without changing its actual clearance envelope.
 const key=index%3;
 const paint=decal('sw-jackson-column-'+key,320,480,({ctx,w,h,fill})=>{
  fill('#202323',0,0,w,h);
  for(let j=0;j<7;j++){
   ctx.beginPath();ctx.lineWidth=10+(j%2)*7;
   ctx.strokeStyle=(j+key)%4===3?'#ad6951':'#c9c0a5';
   for(let i=0;i<=80;i++){
    const u=i/80,y=40+j*64+19*Math.sin(u*TAU*(j%2+1)+key+j*.8);
    if(i===0)ctx.moveTo(u*w,y);else ctx.lineTo(u*w,y);
   }
   ctx.stroke();
  }
  for(let i=0;i<408;i++)fill(i%2?'#faeab31b':'#0e181c2c',(i*87.7)%w,(i*170.13)%h,2,i%4+1);
 });
 const seg=36;
 for(let i=0;i<seg;i++){
  const A=i*TAU/seg,B=(i+1)*TAU/seg,R=r+.01;
  const X=x+Math.cos(A)*R,S=s+Math.sin(A)*R,U=x+Math.cos(B)*R,V=s+Math.sin(B)*R;
  quad(paint,[[X,t+.137,S],[U,t+.137,V],[U,t+2.425,V],[X,t+2.425,S]],
   [[i/seg,0],[(i+1)/seg,0],[(i+1)/seg,1],[i/seg,1]]);
 }
}
function jackson(g){
 const {m,k:{box,beam,tube},w,h,t,a,b,L,C,facet,span,skin,strip,side,bays}=g;
 const x0=-w*.77,x1=-w*.53,x2=w*.43,yLow=3.46,yCenter=4.24;
 const r=bays(3.57);
 slats(g,-w,yLow,x0,yLow+.09,a,b,.101,m.dull);
 slats(g,x0,h,x1,h-.12,a,b,.103,m.cladding);
 slats(g,x1,h-.12,x2,yCenter,a,b,.105,m.cladding);
 slats(g,x2,yCenter,w,yCenter-.17,a,b,.108,m.fascia);
 g.k.wall(m.sidelight,x0,a,b,t,t,yLow+.1,h-.08);
 g.k.wall(m.sidelight,x0+.008,a,b,t,t,yLow+.1,h-.08);
 box(x0,t+h-.079,C,.138,.153,L,m.fascia);
 box(x0,t+yLow+.105,C,.213,.197,L,m.concrete);
 box(x1,t+h-.117,C,.137,.117,L,m.fascia);
 box(x2,t+yCenter-.033,C,.823,.255,L,m.slate);
 for(let j=0;j<=r.count;j++){
  const s=r.s(j);
  span(x0,h-.16,x1,h-.18,s,.117,.16,m.fascia);
  span(x1,h-.193,x2,yCenter-.102,s,.249,.195,m.concrete);
  span(x2,yCenter-.132,w,yCenter-.27,s,.184,.158,m.concrete);
  box(x0,t+(h+yLow)*.5,s,.095,h-yLow,.109,m.blackSteel);
  for(const f of [.34,.68])box(x0,t+(h*(1-f)+yLow*f),s,.085,.032,.157,m.dull);
  if(j===r.count)continue;
  const q=s+r.step*.5;
  // Long diffuser tray under the lowest fold, with a distinct olive cast.
  lamp(g,x2,yCenter-.32,q,r.step-.104,{wide:.344});
  box(x2-.203,t+yCenter-.387,q,.032,.026,r.step-.195,m.littleLED);
  box(x2+.200,t+yCenter-.387,q,.045,.023,r.step-.193,m.pale);
  if(j%2===1)pendant(g,-w*.27,h-1.29,q,h-.52,{r:.14,finish:m.fascia});
 }
 for(const d of sides){
  skin(d,-.10,h,m.brick,[.53,.47,.77,.82]);
  strip(d,.139,.28,m.slate);
  strip(d,3.06,.215,m.concrete,.232);
  strip(d,2.76,.18,m.ochre,.129);
  strip(d,2.866,.031,m.silver,.137);
  for(let i=0;i<=r.count;i++){
   const s=r.s(i);
   stripedColumn(g,d,s,d<0?3.66:4.07,i);
   if(i===r.count)continue;
   const q=s+r.step*.5;
   if(d<0||i%3!==2)sidePane(g,d,s+.26,s+r.step-.26,.43,2.59,{bars:2,split:.69,tone:d<0?.39:.22,frame:m.blackSteel});
   lamp(g,d*(w-.38),d<0?3.29:3.923,q,r.step-.463,{cool:true,hangers:.16});
  }
 }
}

function brookTiles(k){
 return k.decal('sw-brook-tiles',768,240,({ctx,w,h,fill})=>{
  // Original relief impression of the brook, organized into ceramic tiles.
  // Avoid the photographed mural's figures, layout and individual imagery.
  const rows=15,cols=52,dx=w/cols,dy=h/rows;
  const palettes=[
   ['#cab584','#c6bc91','#cabc97','#b4ae86'],
   ['#577778','#52777a','#6b9091','#7b9e99'],
   ['#697a51','#8a8e5a','#687a5d','#9c9a6d'],
   ['#a27657','#c29b72','#ae8a5b','#a16b55']
  ];
  fill('#c5aa87',0,0,w,h);
  for(let i=0;i<cols;i++){
   const crest=5.8+1.5*Math.sin(i*.22)+1.31*Math.sin(i*.507),brook=10+.94*Math.cos(i*.234);
   for(let j=0;j<rows;j++){
    const n=Math.floor(i*74.785+j*112.39)%4,p=j>brook?1:j>crest+1?2:j>crest?3:0;
    const x=i*dx,y=j*dy;
    fill(palettes[p][n],x+.8,y+.8,dx-1.6,dy-1.6);
    fill('#fff3bd3a',x+1.1,y+1.1,dx-2.3,.75);
    fill('#48362a38',x+1.1,y+dy-1.79,dx-2.3,.77);
   }
  }
  ctx.globalAlpha=.67;
  for(let i=0;i<29;i++){
   const x=w*(i*83.332%100)/100;
   const y=h*(.72+(i%5)*.009);
   fill(i%3?'#a6aaa2':'#d9cda3',x,y,6+i%8,.45);
  }
  ctx.globalAlpha=1;
 });
}
function stony(g){
 const {m,k:{box,quad},w,h,t,a,b,L,C,facet,span,skin,strip,side,bays}=g;
 const xRoof=w-.6,r=bays(2.42);
 slats(g,-w,h,w,h,a,b,.102,m.dull,m.fascia);
 facet(m.sidelight,xRoof,h-.022,w,h-.462,a,b,[.78,.76,.49,.57]);
 box(xRoof,t+h-.074,C,.105,.14,L,m.blackSteel);
 for(let j=0;j<=r.count*3;j++){
  const s=lerp(r.start,r.end,j/(r.count*3));
  span(xRoof,h-.048,w,h-.498,s,.059,.065,m.ink);
 }
 for(const d of sides){
  skin(d,-.098,h,m.brick,[.57,.62,.85,.71]);
  strip(d,.103,.206,m.concrete,.039);
  strip(d,1.043,.224,m.fascia,.127);
  strip(d,1.163,.026,m.metal,.147);
  for(let j=0;j<r.count;j++){
   const s=r.s(j),q=s+r.step*.515;
   if(d>0){
    groutBlocks(g,d,s+.025,s+r.step-.023,.218,.932,4,Math.round(r.step/.162));
    sidePane(g,d,s+.041,s+r.step-.042,1.158,h-.49,{bars:2,tone:.36,frame:m.blackSteel});
   }else if(j%3===2){
    // Small wraparound brick piers; at the corner the fairing remains
    // exactly within the wall-side furnishings strip.
    const center=w-.128;
    edgeTubeColumn(g,d,h-.018,s,.172,m.sienna,0,.153);
    side(d,2.68,q,.093,.277,r.step-.257,m.soot);
    for(let j2=0;j2<12;j2++)side(d,2.576+j2*.019,q,.111,.008,r.step-.291,m.dull);
    box(-center,t+3.18,q,.116,.112,.252,m.concrete);
   }
   for(const x of [d*w*.24,d*w*.72]){
    if((j+Math.round(x))%2!==0)spot(g,x,h-.046,q,.105);
    else if(x<0)slotGrille(g,x,h-.056,q,.237,.409,m.ink);
   }
  }
 }
 // One long mosaic inset on a shallow curved wall, not repeated per bay.
 const start=lerp(a,b,.23),end=lerp(a,b,.62),n=24;
 const art=brookTiles(g.k),y0=.93,y1=2.26;
 for(let i=0;i<n;i++){
  const f=i/n,F=(i+1)/n,S=lerp(start,end,f),Z=lerp(start,end,F);
  const x=-w+.112+.084*Math.sin(f*Math.PI),u=-w+.112+.084*Math.sin(F*Math.PI);
  quad(art,[[x,t+y0,S],[u,t+y0,Z],[u,t+y1,Z],[x,t+y1,S]],[[f,0],[F,0],[F,1],[f,1]]);
  for(const y of [y0-.035,y1+.035])box((x+u)*.5-.042,t+y,(S+Z)*.5,.098,.065,Z-S+.007,m.pale);
 }

}

function green(g){
 const {m,k:{box,tube,beam},w,h,t,a,b,L,C,facet,span,skin,strip,side,bays}=g;
 const r=bays(3.3),left=-w*.72,right=w*.44,floorCeiling=3.51;
 for(let j=0;j<r.count;j++){
  const s=r.s(j),e=r.s(j+1),q=(s+e)*.5;
  slats(g,-w,floorCeiling,left,floorCeiling+.09,s,e,.103,m.pale,m.dull);
  const roofLight=j%2===1;
  if(roofLight){
   const lo=s+r.step*.37,hi=s+r.step*.65;
   slats(g,left,floorCeiling+.09,right,floorCeiling+.035,s,lo,.123,m.pale,m.dull);
   slats(g,left,floorCeiling+.09,right,floorCeiling+.035,hi,e,.123,m.pale,m.dull);
   facet(m.sidelight,left,floorCeiling+.43,right,floorCeiling+.69,lo,hi,[.51,.42,.67,.59]);
   for(const z of [lo-.008,hi+.008])
    span(left,floorCeiling+.023,right,floorCeiling+.278,z,.104,.135,m.fascia);
   for(let i=0;i<=8;i++){
    const f=i/8,x=lerp(left,right,f),y=floorCeiling+.435+f*.257;
    box(x,t+y,(lo+hi)*.5,.051,.077,hi-lo+.123,m.dull);
   }
  }else slats(g,left,floorCeiling+.09,right,floorCeiling+.035,s,e,.123,m.pale,m.dull);
  slats(g,right,h,w,h-.164,s,e,.107,m.paint,m.fascia);
  g.k.wall(m.sidelight,right,s,e,t,t,floorCeiling+.077,h-.071);
  g.k.wall(m.sidelight,right+.008,s,e,t,t,floorCeiling+.077,h-.071);
  for(let i=0;i<4;i++){
   const z=s+(r.step*i*.25);
   box(right,t+(floorCeiling+h)*.5,z,.078,h-floorCeiling,.058,m.dull);
  }
  for(const d of sides){
   const X=d<0?left:right,len=r.step-.17;
   lamp(g,X,floorCeiling-.25,q,len,{wide:.273,cool:d>0,hangers:.19});
   box(X,t+floorCeiling-.118,q,.374,.138,r.step+.016,m.cladding);
   box(X,t+floorCeiling-.175,q,.384,.052,r.step+.018,m.dull);
  }
  // Twin horizontal beams carry the narrow raised clerestory; the angular
  // folded steel closes it at each bay, like the lobby photographs.
  span(-w+.013,floorCeiling-.137,right,floorCeiling-.167,s,.209,.187,m.dull);
  span(right,h-.147,w,h-.355,s,.155,.182,m.fascia);
  span(right,floorCeiling+.068,right,h-.127,s,.076,.143,m.fascia);
  tube(-.36,t+floorCeiling-.16,s,-.36,t+floorCeiling-.095,e,.016,m.blackSteel);
  if(j%2){
   slotGrille(g,-w*.32,floorCeiling-.003,q,.284,.369,m.ink);
   spot(g,w*.75,h-.122,q,.103);
  }
 }
 for(const d of sides){
  skin(d,-.10,h,m.brick,[.54,.62,.82,.75]);
  strip(d,.16,.302,m.slate);
  strip(d,2.57,.191,m.fascia,.157);
  strip(d,2.662,.042,m.dull,.167);
  for(let j=0;j<r.count;j++){
   const s=r.s(j),next=r.s(j+1),q=(s+next)*.5;
   side(d,1.31,s,.367,2.63,.298,m.sienna);
   side(d,2.88,s,.328,.28,.323,m.concrete);
    if(d<0&&j!==r.count-1){
    sidePane(g,d,s+.19,next-.16,.496,2.427,{bars:2,split:.71,tone:.27,frame:m.dull});
    if(j%2===0)for(let i=0;i<3;i++){
     const z=s+r.step*(i+1)*.24,y=1.77+(i%2)*.22,x=d*(w-.287);
     const fill=[m.green,m.ochre,m.blue][(i+j)%3];
     tube(x,t+y+.049,z,x,t+2.53,z,.008,m.dull);
     beam(x,t+y-.09,z-.085,x,t+y+.087,z+.12,.052,.142,fill);
     beam(x,t+y-.085,z+.091,x,t+y+.108,z-.058,.052,.028,m.metal);
    }
   }else if(d>0&&j%3!==2){
    side(d,1.47,q,.139,1.864,r.step-.33,m.soot);
    side(d,1.50,q,.067,1.285,r.step-.45,m.porcelain,.137,.74);
    for(let x=1;x<5;x++){
     const dx=r.step*x/5-r.step/2;
     side(d,1.48+.045*(x%2),q+dx,.054,.48,.318,m.pale,.219);
     side(d,1.49+.045*(x%2),q+dx,.019,.418,.268,[m.leaf,m.sienna,m.pewter,m.slate][x-1],.269);
     side(d,1.071,q+dx,.019,.018,.194,m.concrete,.267);
    }
    for(const y of [.54,2.41])side(d,y,q,.344,.05,r.step-.29,m.fascia);
   }
  }
 }
 railShallows(g,-1,.932,m.dull,a+.84,b-.51);
}

function romanClock(k){
 return k.decal('sw-forest-clock',384,384,({ctx,w,h})=>{
  const x=w*.5,y=h*.5,r=w*.465;
  const circle=(R,c)=>{
   ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,R,0,TAU);ctx.fill();
  };
  const shade=ctx.createRadialGradient(x-43,y-65,16,x,y,r);
  shade.addColorStop(0,'#f4f1e4');shade.addColorStop(.75,'#ddd8cb');shade.addColorStop(1,'#b5b4ae');
  circle(r,'#1d2021');circle(r*.961,'#d8d8ce');circle(r*.941,'#1c2022');
  circle(r*.901,shade);
  ctx.textAlign='center';ctx.textBaseline='middle';
  const nums=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  for(let i=0;i<60;i++){
   const a=i*TAU/60;
   const dr=i%5===0?.819:.879;
   ctx.strokeStyle='#212627';ctx.lineWidth=i%5===0?3:1.3;
   ctx.beginPath();
   ctx.moveTo(x+r*.906*Math.sin(a),y-r*.906*Math.cos(a));
   ctx.lineTo(x+r*dr*Math.sin(a),y-r*dr*Math.cos(a));
   ctx.stroke();
   if(i%5===0){
    ctx.font='25px Georgia,serif';ctx.fillStyle='#252826';
    ctx.fillText(nums[i/5],x+r*.72*Math.sin(a),y-r*.72*Math.cos(a));
   }
  }
  function hand(a,length,back,width,dark,hi){
   const s=Math.sin(a),c=Math.cos(a),xx=x+s*length,yy=y-c*length;
   ctx.beginPath();ctx.moveTo(x-s*back+c*width,y+c*back+s*width);
   ctx.lineTo(xx+c*width*.23,yy+s*width*.23);
   ctx.lineTo(xx,yy);
   ctx.lineTo(xx-c*width*.23,yy-s*width*.23);
   ctx.lineTo(x-s*back-c*width,y+c*back-s*width);ctx.closePath();
   ctx.fillStyle=dark;ctx.fill();
   ctx.lineWidth=1.9;ctx.strokeStyle=hi;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();
  }
  hand(9.52*TAU/12,r*.53,r*.075,9,'#75231b','#ba674c');
  hand(56*TAU/60,r*.823,r*.124,7,'#8d2b22','#c67860');
  circle(r*.039,'#a35d3f');
 });
}
function forest(g){
 const {m,k:{box,plate,tube,tilt,beam},w,h,t,a,b,L,C,facet,span,skin,strip,side,bays}=g;
 const shape=[[-w,3.85],[-w*.64,5.67],[-w*.46,5.08],[0,h],[w*.46,5.08],[w*.64,5.67],[w,3.85]];
 const r=bays(2.78);
 for(let i=0;i<shape.length-1;i++){
  const [x,y]=shape[i],[u,v]=shape[i+1];
  for(let j=0;j<r.count*3;j++){
   const lo=lerp(a,b,j/(r.count*3)),hi=lerp(a,b,(j+1)/(r.count*3));
   for(let n=0;n<4;n++){
    const f=n/4,F=(n+1)/4;
    const tone=.26+Math.sin(i*2.971+j*.211+n*.428)**2*.22;
    facet(m.sidelight,lerp(x,u,f),lerp(y,v,f),lerp(x,u,F),lerp(y,v,F),lo,hi,[tone*.95,tone,tone*.91,tone*.79]);
   }
  }
  for(let j=0;j<=r.count*3;j++){
   const s=lerp(a+.055,b-.055,j/(r.count*3));
   span(x,y-.039,u,v-.039,s,j%3===0?.139:.063,j%3===0?.098:.048,m.pale);
   if(j%3===0){
    span(x,y-.099,u,v-.099,s,.072,.151,m.fascia);
    span(x,y-.153,u,v-.153,s,.045,.046,m.dull);
   }
  }
  for(let j=0;j<4;j++){
   const f=j*.25;
   box(lerp(x,u,f),t+lerp(y,v,f)-.042,C,j===0?.093:.052,j===0?.158:.082,L,m.fascia);
  }
 }
 for(const d of sides){
  skin(d,-.12,3.46,m.brick,[.55,.63,.83,.89]);
  skin(d,3.46,h,m.step);
  strip(d,.154,.313,m.slate);
  strip(d,3.33,.42,m.fascia,.273);
  strip(d,3.163,.06,m.pale,.326);
  strip(d,3.563,.11,m.dull,.337);
  for(let j=0;j<=r.count;j++){
   const s=r.s(j),x=d*(w-.2);
   edgeTubeColumn(g,d,3.17,s,.201,m.pale,0,.2);
   for(let i=0;i<24;i++){
    const ang=TAU*i/24,X=x+Math.cos(ang)*.208,S=s+Math.sin(ang)*.208;
    tube(X,t+.089,S,X,t+3.12,S,.013,i%4===0?m.fascia:m.steam);
   }
   side(d,3.705,s,.43,.258,.786,m.fascia);
   beamEnd(g,d,s,3.08,m=>m.fascia);
   if(j===r.count)continue;
   const q=s+r.step*.5;
   sidePane(g,d,s+.29,s+r.step-.29,.53,2.99,{bars:2,split:.62,tone:.37,frame:m.pale});
   pendant(g,d*w*.50,3.61,q,5.14,{r:.134,finish:m.pale});
  }
 }
 const s=a+L*.475,Y=5.01;
 // The central Forest Hills four-faced clock: circular bezels, side
 // wings, a shadowed hub, square hanging stalk, and metal mounting yoke.
 const dial=romanClock(g.k);
 for(const d of sides){
  tube(0,t+Y,s+d*.09,0,t+Y,s+d*.23,.757,m.fascia);
  tube(0,t+Y,s+d*.22,0,t+Y,s+d*.25,.682,m.blackSteel);
  tube(0,t+Y,s+d*.25,0,t+Y,s+d*.263,.651,m.silver);
  plate(0,t+Y,s+d*.268,1.398,1.398,dial,tilt(0,d>0?Math.PI:0,0));
  tube(d*.60,t+Y,s,d*.794,t+Y,s,.513,m.fascia);
  tube(d*.788,t+Y,s,d*.814,t+Y,s,.463,m.blackSteel);
  plate(d*.819,t+Y,s,.969,.969,dial,tilt(0,d*Math.PI*.5,0));
  for(const ds of sides){
   tube(d*.60,t+Y+.052,s+ds*.135,d*.60,t+Y+.052,s+ds*.304,.067,m.metal);
   beam(d*.60,t+Y+.09,s+ds*.25,d*.44,t+Y+1.163,s+ds*.25,.09,.11,m.fascia);
  }
  beam(d*.47,t+Y+.607,s,d*.93,t+h-.092,s,.113,.126,m.fascia);
 }
 box(0,t+Y-.879,s,.233,.827,.234,m.fascia);
 box(0,t+Y-.712,s,.347,.211,.354,m.concrete);
 box(0,t+Y+.89,s,.241,.574,.251,m.fascia);
}

const sections={bbsta:backBay,rugg:ruggles,rcmnl:roxbury,jaksn:jackson,sbmnl:stony,grnst:green,forhl:forest};
export function southwestRoom(k,p,c,o){
 if(!southwestTheme(p.id))return false;
 // The decoupled panes have no live outlook. Per-vertex diffusion instead
 // gives individual roof panes a dusk falloff; live sky tint still comes
 // from the common farehall update, just like the original sidelight.
 k.m.sidelight.vertexColors=true;
 sections[p.id](hall(k,p));
 return true;
}
