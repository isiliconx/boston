// Distinctive paid mezzanine sections for the older downtown junctions.
// Public photo references and the abstraction boundary are in docs/hall-core.md.
const sides=[-1,1];
const themes={
 dwnxg:{height:3.35,room:5.81,sky:0xe2efff,light:0xecf4ff,skyGain:1.08,lightGain:.69,floor:'pewter',wall:'offWhite',top:'ivory',base:'charcoal',beam:'silver',stripe:'red',accent:'red'},
 sstat:{height:3.67,room:4.96,sky:0xfffaef,light:0xffefdc,skyGain:1.12,lightGain:.63,floor:'tanPaver',wall:'ivory',top:'paint',base:'redDark',beam:'pale',stripe:'redDark'},
 north:{height:4.19,room:6.26,sky:0xe4eeff,light:0xf5feff,skyGain:1.1,lightGain:.76,floor:'sand',wall:'porcelain',top:'paint',base:'charcoal',beam:'concrete',stripe:'slate'},
 haecl:{height:3.88,room:4.74,sky:0xecf3ff,light:0xf1f5ff,skyGain:1.05,lightGain:.73,floor:'pewter',wall:'biscuit',top:'paint',base:'charcoal',beam:'blackSteel',stripe:'sienna'},
 state:{height:3.44,room:3.74,sky:0xe2eaff,light:0xf8faff,skyGain:1.13,lightGain:.69,floor:'step',wall:'porcelain',top:'ivory',base:'charcoal',beam:'fascia',stripe:'porcelain'},
 tumnl:{height:5.48,room:5.21,sky:0xf4f4fb,light:0xf6f5e8,skyGain:1.11,lightGain:.72,floor:'brick',wall:'sienna',top:'soot',base:'brick',beam:'lead',stripe:'sienna'}
};

export const coreTheme=id=>Object.hasOwn(themes,id)?themes[id]:undefined;

const divide=(a,b,pitch)=>Math.max(1,Math.round((b-a)/pitch));
const hash=i=>.5+.5*Math.sin(i*2.317+1.47);
const point=(f,a,b)=>a+f*(b-a);
const room=p=>({a:p.hall,b:p.rear,t:p.top,w:p.room,h:p.roomHeight,L:p.rear-p.hall,
 mid:(p.hall+p.rear)*.5,y:p.top+p.roomHeight});
const flat=(k,r,mt)=>k.horizontal(mt,r.a,r.b,-r.w,r.w,r.y,r.y,[.77,.92,.9,.78]);

function skin(k,r,d,lo,hi,mat,{bend=()=>0,ac=1,st=1,sv=1,offset=0,step=2.2}={}){
 const {quad}=k,{a,b,t,w}=r,n=divide(a,b,step);
 for(let j=0;j<n;j++){
  const s=point(j/n,a,b),e=point((j+1)/n,a,b);
  const x=d*(w-bend(s)-offset),u=d*(w-bend(e)-offset);
  const tone=where=>ac*(.91+.055*Math.cos(where*.89)+.035*Math.sin(where*1.51));
  const v=tone(s),z=tone(e);
  quad(mat,[[x,t+lo,s],[u,t+lo,e],[u,t+hi,e],[x,t+hi,s]],
    [[(s-a)*st,lo*sv],[(e-a)*st,lo*sv],[(e-a)*st,hi*sv],[(s-a)*st,hi*sv]],[v*.84,z*.84,z,v]);
 }
}
function band(k,r,d,h,wid,depth,mat,bend=()=>0,a=r.a,b=r.b){
 const {quad,m}=k;
 const n=divide(a,b,1.05),h0=r.t+h-wid*.5,h1=h0+wid;
 for(let j=0;j<n;j++){
  const s=point(j/n,a,b),e=point((j+1)/n,a,b),x=d*(r.w-bend(s)-depth),u=d*(r.w-bend(e)-depth);
  // The band is a metre-UV ceramic or stone face with a shallow top lip.
  const pts=[[x,h0,s],[u,h0,e],[u,h1,e],[x,h1,s]],uv=[[s,h0],[e,h0],[e,h1],[s,h1]];
  if(mat.side===0&&d>0)quad(mat,pts.slice().reverse(),uv.slice().reverse(),[.93,.93,.77,.77]);
  else quad(mat,pts,uv,[.77,.77,.93,.93]);
  quad(m.paint,[[x,h1,s],[u,h1,e],[u+d*depth,h1,e],[x+d*depth,h1,s]],[[s,0],[e,0],[e,depth],[s,depth]],[.59,.58,.75,.78]);
 }
}

// Fluorescent trough with its return lips, end screws and visible opaline face.
// Positioned by its bottom plane so the walk clearance is explicit.
function strip(k,x,y,s,length,{transverse=false,width=.21,cool=false,hung=0,frame=k.m.fascia}={}){
 const {box,m,tube,dot}=k;
 const span=(w,l)=>transverse?[l,w]:[w,l];
 const bar=(v,w,height,l,mat)=>{const [X,Z]=span(w,l);box(x,y+v,s,X,height,Z,mat);};
 bar(.068,width,.105,length,frame);
 bar(.016,width*.92,.036,length-.036,m.dull);
 bar(.006,width*.79,.033,length-.067,cool?m.tubeCool:m.bulb);
 for(const d of sides){
  const dx=transverse?d*(length*.5-.016):0,dz=transverse?0:d*(length*.5-.016);
  const [gw,gd]=span(width+.012,.033);
  box(x+dx,y+.035,s+dz,gw,.112,gd,frame);
  dot(x+dx,y-.022,s+dz,.009,.004,.009,m.dull);
  if(hung>0)tube(x+dx*.86,y+.11,s+dz*.86,x+dx*.86,y+hung,s+dz*.86,.014,m.lead);
 }
}
function downlight(k,x,y,s,radius=.117){
 const {tube,m}=k;
 tube(x,y-.027,s,x,y+.012,s,radius+.018,m.nosing);
 tube(x,y-.031,s,x,y-.021,s,radius,m.ink);
 tube(x,y-.036,s,x,y-.03,s,radius-.016,m.bulb);
}
function grille(k,x,y,s,width,depth){
 const {box,m}=k;
 box(x,y+.014,s,width+.031,.036,depth+.027,m.dull);
 box(x,y-.006,s,width,.019,depth,m.tar);
 for(let j=0,n=divide(0,depth,.048);j<n;j++){
  box(x,y-.019,s+((j+.5)/n-.5)*depth,width-.046,.017,.014,m.fascia);
 }
}
function serviceRun(k,x,y,a,b,radius,mat,ceiling,pitch=1.65){
 const {tube,box,m}=k;
 tube(x,y,a,x,y,b,radius,mat);
 const n=divide(a,b,pitch);
 for(let j=0;j<n;j++){
  const s=point((j+.69)/n,a,b);
  tube(x,y,s-.026,x,y,s+.032,radius+.011,m.dull);
  tube(x,y,s,x,ceiling,s,.011,m.dull);
  box(x,ceiling-.026,s,.089,.048,.069,m.lead);
 }
}
function bezel(k,r,d,s,h,wid,hei,finish){
 const {box,m,dot}=k;
 const x=d*r.w;
 box(x-d*.024,r.t+h,s,.068,hei+.068,wid+.068,m.tar);
 box(x-d*.066,r.t+h,s,.026,hei,wid,finish);
 for(const f of sides)for(const e of sides)dot(x-d*.085,r.t+h+f*(hei*.5-.023),s+e*(wid*.5-.023),.007,.012,.011,m.dull);
}
function steelPier(k,r,d,s,kind){
 const {m,box,tube}=k,{t,w,y,h}=r,x=d*(w-.173);
 if(kind==='round'){
  tube(x,t+.068,s,x,y-.062,s,.213,m.silver);
  tube(x,t+.003,s,x,t+.081,s,.222,m.sienna);
  tube(x,t+.088,s,x,t+.111,s,.216,m.dull);
  tube(x,y-.148,s,x,y-.042,s,.229,m.fascia);
  box(x-d*.212,t+h*.5,s-.002,.006,h-.315,.014,m.dull);
 }else{
  box(x,t+h*.5,s,.421,h-.031,.454,m.cladding);
  box(x,t+.067,s,.441,.134,.463,m.tar);
  box(x,y-.067,s,.451,.136,.473,m.fascia);
  for(const n of sides)box(x-d*.212,t+h*.5,s+n*.167,.007,h-.261,.012,m.dull);
  box(x-d*.215,t+1.842,s,.005,.008,.44,m.dull);
 }
}

function winterStreet(k,p,o){
 const {m,box,beam,tube}=k,r=room(p),{a,b,w,y,t,h}=r;
 const id=o?.entrance?.id,summer=id==='door-dwnxg-chauncy'||id==='door-dwnxg-summer';
 const franklin=id==='door-dwnxg-franklin',joint=p.gate+.72,cableWidth=1.91;
 flat(k,r,m.soot);
 // The ceiling strips run lengthwise through the gate bank, then the
 // perimeter spins around the rounded sidewall rather than reading as a box.
 const n=divide(-w,w,.147);
 for(let i=0;i<n;i++){
  const x=point((i+.5)/n,-w,w),tone=.88+.088*hash(i)+.065*hash(i+8);
  const end=summer&&Math.abs(x)<cableWidth?joint:b;
  box(x,y-.075,(a+end)*.5,2*w/n-.018,.123,end-a,m.fascia,null,tone);
  if(i>0)box(x-w/n,y-.137,(a+end)*.5,.015,.007,end-a,m.tar);
 }
 for(const d of sides){
  const bend=d>0?s=>.014+.318*Math.exp(-(((s-(a+2.43))*.528)**2)):()=>.021;
  skin(k,r,d,-.15,.216,m.charcoal,{bend,ac:.72});
  const brick=franklin&&d<0;
  skin(k,r,d,.216,h,brick?m.brick:m.offWhite,{bend,st:brick?.92:1.32,step:.66});
  if(!brick)band(k,r,d,.589,.070,.012,m.vermilion,bend);
  band(k,r,d,.211,.023,.011,m.dull,bend);
  band(k,r,d,2.48,.054,.025,m.metal,bend);
  if(d<0)for(const v of [.72,4.53,9.61])steelPier(k,r,d,a+v,'round');
  const x=d*(w-.294);
  serviceRun(k,x,y-.314,a,b,.033,m.dull,y-.165,1.39);
  serviceRun(k,d*(w-.435),y-.278,a,b,.018,m.cable,y-.172,2.2);
  for(const s of [b-3.39,a+2.36]){
   box(x,y-.25,s,.211,.111,.384,m.lead);
   for(const e of sides)tube(x,y-.25,s+e*.14,x,y-.25,s+e*.29,.027,m.dull);
  }
  for(let j=0;j<6;j++){
   const s=a+.88+j*2.79+(d>0?.77:0),x=d*w*(j%2?.39:.61);
   strip(k,x,y-.215,s,1.92,{width:.159,cool:true});
  }
 }
 if(summer){
  // The public Summer Street link also has stretches of exposed red fire
  // pipe and bundled services. Show the change of ceiling after the gate,
  // while the slatted fare approach remains easy to read from the platform.
  for(const d of sides){
   const q=d*(cableWidth-.234);
   serviceRun(k,q,y-.283,joint,b,.071,d>0?m.pipe:m.cladding,y-.018,1.38);
   for(let j=0;j<5;j++)serviceRun(k,d*(.176+j*.132),y-.247-(j%2)*.041,joint,b,.026,m.dull,y-.033,1.86);
  }
  for(let s=joint+.4;s<b-.25;s+=1.94){
   box(0,y-.118,s,cableWidth*2,.219,.211,m.paint);
   for(const x of [-.91,.93])strip(k,x,y-.379,s+.523,.841,{cool:true,width:.176});
  }
  for(let i=0;i<4;i++){
   const s=joint+.76+i*1.056,x=w-.046;
   box(x,t+1.317,s,.103,2.099,1.024,m.cladding);
   box(x-.061,t+1.545,s,.023,1.29,.917,m.glass);
   box(x-.065,t+.741,s,.027,.259,.917,m.green);
  }
 }
 // Low transition to the branch of the Winter Street Concourse.
 for(const s of [a+.13,p.gate+.96,b-.091]){
  box(0,y-.211,s,2*w,.152,.229,m.fascia);
  box(0,y-.287,s,2*w-.07,.024,.232,m.blackSteel);
 }
 for(const d of sides){
  const x=d*(w-.081);
  bezel(k,r,d,a+3.4,1.46,1.32,1.01,m.charcoal);
  for(let i=0;i<8;i++)beam(x,t+.43+i*.071,a+3.93,x,t+.43+i*.071,a+4.52,.017,.020,m.dull);
 }
}

function southStation(k,p){
 const {m,box,tube,beam}=k,r=room(p),{a,b,w,y,t,h,L}=r;
 flat(k,r,m.paint);
 box(0,y-.083,r.mid,2*w,.142,L,m.pale);
 for(const x of [-w*.39,w*.39])box(x,y-.155,r.mid,.009,.005,L,m.dull);
 for(let j=0,n=divide(a,b,3.37);j<=n;j++)box(0,y-.154,point(j/n,a,b),2*w,.004,.007,m.dull);
 for(const d of sides){
  const bend=s=>.018+.23*(.5-.5*Math.cos(Math.PI*(s-a)/L));
  skin(k,r,d,-.14,.802,m.redDark,{bend,ac:.74,st:.63,sv:.54});
  skin(k,r,d,.802,h,m.ivory,{bend,st:.71,sv:.52,ac:1.02});
  band(k,r,d,.810,.029,.013,m.dull,bend);
  const x=d*(w-.34);
  box(d*(w-.43),y-.265,r.mid,.88,.514,L,m.paint);
  for(const s of [a+.28,a+4.84,a+8.3]){
   box(d*(w-.159),t+h*.5,s,.268,h+.05,.41,m.biscuit);
   box(d*(w-.159),t+.39,s,.33,.795,.457,m.redDark);
   box(d*(w-.167),y-.323,s,.358,.355,.515,m.pale);
   // A trim strip makes the tile returns read as masonry rather than a painted box.
   box(d*(w-.329),t+1.754,s-.18,.013,2.14,.017,m.nosing);
  }
  for(let j=0,n=divide(a,b,2.12);j<n;j++)
   downlight(k,x-d*.49,y-.527,point((j+.405)/n,a,b),.109);
  for(let j=0,n=divide(a,b,2.91);j<n;j++)
   downlight(k,d*w*.28,y-.156,point((j+.32)/n,a,b),.123);
  const edgeClose=a+5.86;
  for(const v of [.73,.95]){
   const ss=[a+.36,a+3.03,edgeClose];
   for(let j=1;j<ss.length;j++)
    tube(d*(w-bend(ss[j-1])-.148),t+v,ss[j-1],d*(w-bend(ss[j])-.148),t+v,ss[j],.021,m.dull);
   for(const s of [a+.46,a+1.94,a+3.63,a+5.32])
    tube(d*(w-bend(s)-.025),t+v-.033,s,d*(w-bend(s)-.148),t+v,s,.016,m.dull);
  }
 }
 // Cream soffits divide the low adjoining corridors. The black glazed
 // panel carries a few original route-like traces, not a copy of the artwork.
 for(const s of [a+2.41,a+7.8,p.gate+2.61]){
  box(0,y-.178,s,2*w,.348,.87,m.paint);
  box(0,y-.342,s+w*.029,2*w-.15,.024,.023,m.dull);
  for(const d of sides)downlight(k,d*w*.685,y-.366,s,.087);
 }
 const x=w-.07,lo=a+.11,hi=a+5.6;
 box(x-.036,t+1.838,(lo+hi)/2,.103,1.803,hi-lo,m.blackTile);
 for(const [i,mat] of [m.red,m.green,m.silver].entries()){
  const z=lo+.35+i*.51,j=hi-.55-i*.23,v=t+1.568+i*.439;
  const xs=x-.095;
  const nodes=[[v,z],[v,j-1.02],[v+.098,j-.912],[v+.301,j-.816],[v+.414,j-.695],[v+.414,j]];
  for(let k=1;k<nodes.length;k++){
   const [v0,s0]=nodes[k-1],[v1,s1]=nodes[k];
   beam(xs,v0,s0,xs,v1,s1,.024,.022,mat);
  }
 }
 for(const s of [a+4.01,b-3.1])grille(k,0,y-.034,s,.473,.5);
}

function northStation(k,p){
 const {m,box,tube,horizontal}=k,r=room(p),{a,b,w,y,t,h,L,mid}=r;
 flat(k,r,m.soot);
 // Long cast beams are the visible volumes, not a nominal flat ceiling.
 // Wood form ties, a sanitary stainless pier skin and dense rolled baffles
 // distinguish the subway concourse from the commuter-rail headhouse.
 const railX=w*.58;
 function cast(x,width,depth){
  const lo=x-width*.5,hi=x+width*.5;
  horizontal(m.paint,a,b,lo,hi,y-depth,y-depth,[.87,.85,.91,.94]);
  for(const d of sides){
   const z=x+d*width*.5;
   k.wall(m.paint,z,a,b,t,t,h-depth,h,[.84,.76,1,1]);
   for(let j=0,n=divide(a,b,1.16);j<n;j++){
    const s=point((j+.6)/n,a,b);
    box(z+d*.007,y-depth*.55,s,.014,depth*.81,.008,m.dull);
    k.dot(z+d*.009,y-depth*.55,s+.21,.007,.020,.021,m.dull);
    if(j%2===0)k.dot(z+d*.009,y-depth*.272,s+.32,.007,.015,.016,m.dull);
   }
  }
 }
 for(const d of sides){
  const x=d*railX;
  cast(x,.638,.91);
  box(x,y-.174,mid,.641,.114,L,m.concrete);
  skin(k,r,d,-.13,.248,m.charcoal,{ac:.82});
  skin(k,r,d,.248,2.564,m.porcelain,{st:.41,ac:.92});
  skin(k,r,d,2.564,h,m.paint,{ac:.83});
  band(k,r,d,1.397,.10,.007,m.slate);
  tube(d*(w-.103),t+.914,a+.42,d*(w-.103),t+.914,a+4.93,.022,m.metal);
  for(const s of [a+1.37,a+6.18,a+10.52,b-1.74]){
   steelPier(k,r,d,s,'square');
   // Return of the cast volume to the wall on the pier lines.
   const free=w-railX-.31;
   box(d*(w-free*.5),y-.561,s,free,.718,.45,m.paint);
   box(d*(w-free*.5),y-.903,s,free,.031,.446,m.dull);
  }
 }
 // Closely set transverse fins run between the longitudinal headers.
 // Leaving black space between them gives a deep dark reveal in oblique views.
 const n=divide(a,b,.185);
 for(let j=0;j<n;j++){
  const s=point((j+.5)/n,a,b);
  box(0,y-.729,s,railX*2-.578,.111,.084,m.fascia,null,.82+hash(j)*.13);
  for(const d of sides)box(d*(w+railX+.32)*.5,y-.735,s,w-railX-.331,.105,.083,m.fascia);
 }
 // Wide double diffusers of uneven installed length between baffle bays.
 for(const s of [a+1.08,a+4.55,a+7.91,p.gate+.62,b-3.12,b-1.1]){
  strip(k,0,y-.934,s,railX*2-.42,{transverse:true,width:.563,cool:true});
  for(const d of sides)strip(k,d*(w+railX+.28)*.5,y-.927,s+.432,w-railX-.684,{transverse:true,width:.34});
 }
 for(const d of sides)for(let j=0;j<5;j++){
  const start=a+.31+j*3.31,end=Math.min(start+2.96,b-.045),x=d*(railX-.35);
  box(x,y-.314,(start+end)*.5,.095,.105,end-start,m.dull);
  box(x-d*.049,y-.286,(start+end)*.5,.021,.077,end-start-.027,m.bulb);
 }
}

function openGrid(k,p){
 const {m,tube,box,beam}=k,r=room(p),{a,b,w,y,t,h,mid,L}=r;
 flat(k,r,m.soot);
 for(const d of sides){
  skin(k,r,d,-.14,.141,m.charcoal,{ac:.82});
  skin(k,r,d,.141,2.73,m.biscuit,{st:.56});
  skin(k,r,d,2.73,h,m.paint);
  for(const v of [.625,1.416,2.284,2.681])
   band(k,r,d,v,v<.7?.097:.071,.008,v===1.416?m.sienna:m.ivory);
  for(const s of [a+.45,a+4.72,a+9.1,a+13.49]){
   box(d*(w-.152),t+h*.46,s,.286,h*.92,.5,m.sienna);
   box(d*(w-.168),t+.197,s,.327,.389,.531,m.charcoal);
   for(const z of [1.416,2.284])box(d*(w-.163),t+z,s,.31,.076,.512,m.biscuit);
  }
  const x=d*(w-.512);
  serviceRun(k,x,y-.516,a,b,.112,m.dull,y-.222,1.72);
  serviceRun(k,x-d*.2,y-.425,a,b,.037,m.lead,y-.142,2.11);
  // Cable tray backing and folded side lips. Small openings are geometry,
  // not baked black rectangles across a ceiling texture.
  const q=d*(w*.61);
  for(const e of sides)box(q+e*.205,y-.448,mid,.037,.118,L-.14,m.fascia);
  for(let j=0,n=divide(a,b,.183);j<n;j++)box(q,y-.496,point((j+.5)/n,a,b),.405,.023,.029,m.dull);
 }
 const ns=divide(a,b,.945),nx=divide(-w,w,1.276);
 for(let j=0;j<=ns;j++){
  const s=point(j/ns,a,b);
  box(0,y-.264,s,2*w,.164,.052,m.blackSteel);
  box(0,y-.352,s,2*w,.035,.075,m.lead);
 }
 for(let j=0;j<=nx;j++){
  const x=point(j/nx,-w,w);
  box(x,y-.302,mid,.045,.135,L,m.blackSteel);
  if(j%2===1)box(x,y-.386,mid,.064,.034,L,m.dull);
  if(j===0||j===nx)continue;
  for(let i=0;i<8;i++){
   const s=point((i+.42+(j%2)*.115)/8,a,b);
   if((j*4+i*3)%7>1)continue;
   const fixtureY=y-.64-.145*hash(j+2*i),angle=(hash(i*5+j)-.5)*.12,q=k.tilt(angle,angle*.455,0);
   box(x,fixtureY+.03,s,.65,.126,.632,m.dull,q);
   box(x,fixtureY-.031,s,.579,.037,.559,m.bulb,q);
   for(const d of sides)tube(x+d*.216,fixtureY+.071,s,x+d*.233,y-.27,s,.013,m.metal);
  }
 }
 for(const j of [1,4,7]){
  const x=point(j/8,-w,w),s=a+3.27+j*1.119;
  box(x,y-.29,s,.99,.327,.831,m.cladding);
  grille(k,x,y-.461,s,.833,.692);
  beam(x,y-.22,s-.412,x+.889,y-.215,s-.412,.092,.104,m.dull);
 }
}

function haymarket(k,p,o){
 if(o?.entrance?.id==='door-haecl-busway')return openGrid(k,p);
 const {m,box,tube}=k,r=room(p),{a,b,w,y,t,h}=r;
 flat(k,r,m.paint);
 for(const d of sides){
  skin(k,r,d,-.132,.209,m.brick,{ac:.79});
  skin(k,r,d,.209,2.659,m.ivory,{st:.51,sv:.52,ac:1.054});
  skin(k,r,d,2.659,h,m.paint,{ac:.89});
  band(k,r,d,2.451,.138,.028,m.sienna);
  band(k,r,d,2.619,.063,.034,m.fascia);
  for(const s of [a+.74,a+4.27,a+8.43,a+12.61]){
   box(d*(w-.119),t+(h-.52)*.5,s,.237,h-.519,.526,m.brick);
   box(d*(w-.126),y-.644,s,.253,.183,.566,m.pale);
   box(d*(w-.133),t+.124,s,.265,.249,.55,m.soot);
  }
  // Narrow runs mounted in the re-entrant edges of the pale beam soffit.
  serviceRun(k,d*(w-.193),y-.443,a,b,.034,m.dull,y-.082,1.74);
  for(const s of [a+1.573,a+4.945,b-3.203]){
   bezel(k,r,d,s,2.227,1.18,.251,m.cladding);
   for(let i=0;i<5;i++)box(d*(w-.086),t+2.134+i*.036,s,.012,.011,1.084,m.ink);
  }
 }
 const n=divide(a,b,1.18);
 for(let j=0;j<n;j++){
  const s=point((j+.48)/n,a,b);
  box(0,y-.216,s,w*2,.403,.319,m.pale,null,.89+.075*hash(j));
  box(0,y-.421,s,w*2-.483,.016,.281,m.paint);
  for(const x of [-w*.72,-w*.285,w*.25,w*.684]){
   if((j+Math.round(x))%4===0)continue;
   const u=s+.325,v=y-.401-.056*hash(j+x),rad=.100+.022*hash(j-x);
   tube(x,v+.032,u,x,y-.017,u,.013,m.dull);
   tube(x,v+.039,u,x,v+.24,u,rad,m.blackSteel);
   tube(x,v+.017,u,x,v+.041,u,rad+.004,m.fascia);
   tube(x,v+.009,u,x,v+.022,u,rad-.014,m.tubeCool);
  }
 }
}

function stateStreet(k,p,o){
 const {m,box,tube,quad}=k,r=room(p),{a,b,w,y,t,h}=r;
 const terra=o?.entrance?.id==='door-state-devonshire';
 flat(k,r,terra?m.paint:m.soot);
 for(const d of sides){
  skin(k,r,d,-.12,.143,terra?m.redDark:m.charcoal,{ac:.65});
  skin(k,r,d,.143,h,terra?m.brick:m.porcelain,{st:terra?1.35:.59,sv:terra?.42:.58,ac:terra?1.08:1.027});
  if(terra){
   band(k,r,d,2.63,.06,.029,m.silver);
   serviceRun(k,d*(w-.129),y-.28,a,b,.022,m.dull,y-.088,1.62);
  }else{
   band(k,r,d,2.372,.077,.014,m.fascia);
   for(const s of [a+1.21,a+5.64,a+9.22,b-3.46]){
    box(d*(w-.035),t+1.912,s,.071,1.67,.499,m.cladding);
    box(d*(w-.076),t+2.376,s,.011,.067,.485,m.lead);
   }
   bezel(k,r,d,a+2.55,1.538,1.203,1.038,m.steam);
  }
 }
 const n=divide(a,b,2.07);
 for(let i=0;i<n;i++){
  const s=point((i+.5)/n,a,b),len=(b-a)/n-.118;
  if(terra){
   // 28 State: the photographed narrow room has pale illuminated ceiling
   // rectangles divided by brown battens. Stretch only across our room width.
   const e=s+len*.5;
   box(0,y-.064,s,2*w,.1,len,m.pale,null,.93+.055*hash(i));
   box(0,y-.152,e,2*w,.136,.121,m.sienna);
   for(const d of sides)strip(k,d*w*.476,y-.210,s,len-.199,{width:.157,cool:true});
  }else{
   // 53 and 60 State: the dark channel is open above isolated swept
   // stainless light trays. The lamp is behind the front lip.
   for(const d of sides){
    const x=d*w*.59,far=d*(w*.927),near=d*w*.238,outer=Math.abs(far-near);
    const l=s-len*.48,e=s+len*.48;
    box(x,y-.112,s,outer,.084,len,m.cladding);
    const arc=[[-.5,.11],[-.354,.287],[.146,.397],[.5,.295]];
    for(let j=0;j<arc.length-1;j++){
     const [edge,z]=arc[j],[ee,zz]=arc[j+1],u=x+d*edge*outer,v=x+d*ee*outer;
     quad(m.cladding,[[u,y-z,l],[v,y-zz,l],[v,y-zz,e],[u,y-z,e]],[[u,l],[v,l],[v,e],[u,e]], [.84,.88,.97,.96]);
     tube(u,y-z,l,u,y-z,e,.019,m.dull);
     for(const s0 of [l+.019,e-.019])
      box((u+v)*.5,y-(z+zz)*.5-.029,s0,Math.abs(u-v),.037,.051,m.metal);
    }
    strip(k,x,y-.464,s,len*.839,{width:.197,frame:m.fascia});
   }
   if(i%2===0)grille(k,0,y-.066,s,.73,.79);
  }
 }
 if(!terra){
  for(const d of sides)serviceRun(k,d*.548,y-.318,a,b,.038,m.lead,y-.09,1.79);
 }
}

// Ducts beside the Washington Street stair are folded around a shallow
// elliptical section so they keep their characteristic rolled ends without
// breaking the allowed 0.48 m projection from the abstracted hall wall.
function exhaust(k,r,s,height,offset){
 const {m,quad}=k,{w,t}=r,n=k.quality==='low'?22:34;
 const rings=[
  [1.661,.016,.043,.058],[1.704,.055,.102,.201],[1.782,.111,.148,.268],
  [1.908,.176,.185,.318],[2.127,.182,.201,.322],[2.461,.185,.208,.324],[2.708,.186,.212,.324],[2.966,.215,.234,.324],
  [height-.45,.217,.236,.324],[height-.234,.215,.225,.309],[height-.114,.208,.184,.24],
  [height-.032,.204,.103,.148],[height,.201,.008,.009]
 ];
 const get=(ring,j)=>{
  const [y,x,rx,rz]=ring,u=j*2*Math.PI/n;
  return [-w+x+rx*Math.cos(u),t+y,s+offset+rz*Math.sin(u)-.14*Math.max(0,2.22-y)];
 };
 for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
  const theta=2*Math.PI*(i+.5)/n,front=.397+.603*Math.max(0,Math.cos(theta));
  const v=.78+.211*front;
  const u=.031+.105*i/n,g=.031+.105*(i+1)/n,l=.025+.076*(j-1)/(rings.length-1),h=.025+.076*j/(rings.length-1);
  // Sample inside one ceramic tile: only the existing smooth orange glaze
  // is wanted here, not the printed grout field at metre scale.
  quad(m.ochre,[get(rings[j-1],i),get(rings[j-1],i+1),get(rings[j],i+1),get(rings[j],i)],
    [[u,l],[g,l],[g,h],[u,h]],[v*.88,v*.92,v,v]);
 }
}
function tufts(k,p,o){
 const {m,box,tube,quad}=k,r=room(p),{a,b,w,y,t,h}=r;
 flat(k,r,m.soot);
 const washington=o?.entrance?.id!=='door-tumnl-tremont';
 for(const d of sides){
  const vent=washington&&d<0;
  skin(k,r,d,-.13,.207,m.redDark,{ac:.66});
  skin(k,r,d,.207,2.83,m.sienna,{st:.88,ac:.88});
  skin(k,r,d,2.83,h,vent?m.soot:m.paint,{st:.31,ac:.86});
  band(k,r,d,2.831,.082,.045,m.blackSteel);
  for(const s of [a+2.73,a+6.12,a+12.43,b-1.36]){
   box(d*(w-.08),t+1.372,s,.155,2.744,.256,m.sienna);
   box(d*(w-.093),t+.105,s,.195,.209,.283,m.redDark);
   box(d*(w-.075),t+h*.5+1.42,s,.142,h-2.84,.057,m.lead);
  }
  if(vent){
   const start=a+8.25;
   // Dark sealed enamel behind the reddish-orange ducts. The original
   // higher opening does not create a false outdoor outlook in the game.
   const s0=start+2.14,s1=b-.127,panels=divide(s0,s1,1.15),tile=(s1-s0)/panels;
   for(let j=0;j<panels;j++){
    for(let z=0;z<2;z++){
     const s=s0+j*tile,v=t+2.877+z*1.33,x=-w+.023;
     quad(m.ochre,[[x,v,s],[x,v,s+tile-.022],[x,v+1.304,s+tile-.022],[x,v+1.304,s]],
      [[.035,.029],[.128,.029],[.128,.101],[.035,.101]],[.91,.94,.98,.97]);
    }
   }
   box(-w+.049,t+4.042,(s0+s1)*.5,.085,.916,s1-s0,m.slate);
   for(let i=0,n=divide(s0,s1,.69);i<=n;i++)
    box(-w+.098,t+4.042,point(i/n,s0,s1),.068,.963,.029,m.dull);
   for(let i=0;i<4;i++)exhaust(k,r,start+i*.777,4.391+i*.25,.026*hash(i));
   // One fluorescent rail crosses the duct bank in the source photo.
   box(-w+.434,t+2.796,start+1.165,.073,.159,3.468,m.tar);
   for(const s of [start+.169,start+1.918])
    strip(k,-w+.442,t+2.701,s,1.582,{width:.052,cool:true});
  }else for(const s of [a+1.655,a+5.688,b-2.233]){
   bezel(k,r,d,s,2.088,1.72,.305,m.cladding);
   for(let j=0;j<9;j++)box(d*(w-.087),t+1.998+j*.021,s,.01,.008,1.612,m.dull);
  }
  const x=d*(w-2.2);
  serviceRun(k,x+(.358*d),y-.388,a,b,.043,m.dull,y-.091,2.19);
  for(let i=0,n=divide(a,b,3.04);i<n;i++){
   const s=point((i+.421)/n,a,b);
   const st=y-.743;
   strip(k,x,st,s,2.49,{width:.34,cool:i%2===0,hung:.571,frame:m.lead});
   for(const j of sides)tube(x,st+.342,s+j*1.16,x,y-.07,s+j*1.16,.015,m.dull);
  }
 }
 // Transverse concrete and a dropped boxed canopy at the fare room. The
 // supports are confined to the sides, and the floor and route are unchanged.
 for(const s of [a+.118,a+4.189,a+8.271,p.gate+.874,p.gate+4.982]){
  box(0,y-.191,s,w*2,.379,.542,m.paint);
  box(0,y-.408,s,w*2-.071,.051,.342,m.lead);
 }
 const from=p.gate+1.61,to=b;
 k.horizontal(m.paint,from,to,-w,w,y-.59,y-.59,[.92,.92,.86,.86]);
 for(let i=0;i<7;i++)downlight(k,point((i+.5)/7,-w,w),y-.619,(from+to)*.5,.129);
}

const buildById={dwnxg:winterStreet,sstat:southStation,north:northStation,haecl:haymarket,state:stateStreet,tumnl:tufts};

export function coreRoom(k,p,_palette,o){
 if(!p.paid||!Object.hasOwn(buildById,p.id))return false;
 buildById[p.id](k,p,o);
 return true;
}
