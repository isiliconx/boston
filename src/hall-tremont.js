// Sealed Green Line fare-room studies. Geometry and finish references:
// docs/hall-tremont.md. Walkways, equipment and access remain host-owned.
const themes={
 boyls:{room:3.65,height:3.76,light:0xe4eeff,sky:0xf5f8ff,floor:'step',wall:'offWhite',base:'blackTile',top:'paint',stripe:'green',accent:'green',beam:'concrete',rail:'blackSteel'},
 armnl:{height:3.29,light:0xffefdf,sky:0xf7faff,floor:'paver',wall:'offWhite',base:'charcoal',top:'ivory',stripe:'green',accent:'green',beam:'pale'},
 coecl:{room:4.44,height:3.30,light:0xe8f0ff,sky:0xf5f8ff,lightGain:.88,floor:'step',wall:'offWhite',base:'porcelain',top:'offWhite',stripe:'green',accent:'green',beam:'pale'},
 hymnl:{height:3.34,light:0xf1f4ff,sky:0xf5f8ff,lightGain:.76,skyGain:1.10,floor:'step',wall:'brick',base:'brick',top:'brick',stripe:'brick',beam:'dull'},
 symcl:{room:4.4,height:3.92,light:0xe4eeff,sky:0xf5f8ff,floor:'step',wall:'offWhite',base:'blackTile',top:'paint',stripe:'greenTile',accent:'greenTile',beam:'pale',rail:'metal'},
 kencl:{height:3.43,light:0xf0f9ff,sky:0xf5f8ff,floor:'pewter',wall:'offWhite',base:'greenTile',top:'offWhite',stripe:'greenTile',accent:'green',beam:'pale'},
};

export const tremontTheme=id=>Object.hasOwn(themes,id)?themes[id]:undefined;
const sides=[-1,1];
const variation=(i,j=0)=>((Math.imul(i+17,73856093)^Math.imul(j+47,19349663))>>>8)%313/312;

function roomParts(k,p){
 const {box,wall,quad,m}=k,{top:t,hall:a,rear:b,room:w,roomHeight:h,gate}=p;
 const length=b-a,roof=t+h;
 const span=(pitch,fn)=>{
  const n=Math.ceil(length/pitch);
  for(let i=0;i<n;i++)fn(a+i*length/n,a+(i+1)*length/n,i);
 };
 const edge=(d,mat,lo,hi,s=a,z=b,inset=0,shade=[.78,.83,1,.96])=>
  wall(mat,d*(w-inset),s,z,t,t,lo,hi,shade);
 const band=(d,mat,y,ht,dpth=.055,s=a,z=b)=>
  box(d*(w-dpth*.50),t+y,(s+z)*.5,dpth,ht,z-s,mat);
 const sideFlat=(d,mat,x,lo,hi,s,z,uv,colors)=>{
  const pts=[[d*(w-x),t+lo,s],[d*(w-x),t+lo,z],[d*(w-x),t+hi,z],[d*(w-x),t+hi,s]];
  if(d>0)quad(mat,pts.reverse(),[...uv].reverse(),colors&&[...colors].reverse());
  else quad(mat,pts,uv,colors);
 };
 const skin=(d,base,body,head,split=2.47)=>{
  edge(d,base,-.055,.245);edge(d,body,.245,split);
  edge(d,head,split,h,a,b,0,[.83,.88,.68,.60]);
 };
 // The shared GTFS-driven station plate occupies this interval on
 // both walls. Keep architecture in front of the wall out of that strip.
 const blade=gate-3.90;
 const clear=(s,margin=1.38)=>Math.abs(s-blade)>=margin;
 const around=(s,z,fn)=>{
  const l=Math.min(z,blade-1.38),r=Math.max(s,blade+1.38);
  if(l-s>.26)fn(s,l);
  if(z-r>.26)fn(r,z);
 };
 return {k,m,a,b,w,h,t,gate,length,roof,span,edge,band,sideFlat,skin,clear,around};
}

function strip(k,x,y,s,l,{wide=.241,dual=false,hang=0,lens=k.m.tubeCool}={}){
 const {m,box,tube}=k;
 const n=dual?2:1;
 if(l<.13)return;
 box(x,y,s,wide,.058,l,m.lead);
 box(x,y-.031,s,wide-.025,.033,l-.02,m.steam);
 for(let i=0;i<n;i++)box(x+(i-(n-1)*.5)*wide*.41,y-.051,s,(wide-.044)/n-.007,.029,l-.06,lens);
 for(const d of sides){
  box(x,y-.016,s+d*(l-.017)*.5,wide+.006,.08,.024,m.fascia);
  if(hang>0)tube(x,y+.024,s+d*l*.38,x,y+hang,s+d*l*.38,.014,m.dull);
 }
}

function jar(k,x,y,s,ceiling,{cover=k.m.pale,optic=k.m.bulb}={}){
 const {m,tube,dot,box}=k;
 tube(x,y+.171,s,x,ceiling,s,.018,m.lead);
 box(x,ceiling-.044,s,.123,.088,.125,m.dull);
 tube(x,y+.122,s,x,y+.224,s,.062,m.dull);
 tube(x,y+.096,s,x,y+.143,s,.099,cover);
 tube(x,y+.012,s,x,y+.092,s,.153,cover);
 dot(x,y-.036,s,.151,.108,.151,optic);
 tube(x,y-.101,s,x,y-.091,s,.128,m.steam);
}

function iBeam(k,w,y,s,web,depth,mat){
 const {box,m,tube}=k;
 box(0,y-web*.5,s,w*2,web,depth*.38,mat);
 for(const e of [.015,web-.023])box(0,y-e,s,w*2,.041,depth,mat);
 for(let x=-w+.19;x<w;x+=.47){
  for(const d of sides)tube(x,y-web-.028,s+d*depth*.34,x,y-web-.004,s+d*depth*.34,.014,m.dull);
 }
}

function conduits(r,rows,hanger=1.49){
 const {k,a,b,w,roof}=r,{m,tube,box}=k;
 for(const [x,y,n,radius,mat] of rows){
  const q=x*w,v=roof-y;
  tube(q,v,a+.023,q,v,b-.022,radius,mat);
  for(let i=0,s=a+.29+n*.17;s<b-.06;s+=hanger,i++){
   tube(q,v,s-.031,q,v,s+.031,radius+.009,m.dull);
   if(i%2)tube(q,v,s,q,roof-.053,s,.009,m.lead);
   else box(q,roof-.107,s,.12,.052,.082,m.dull);
  }
 }
}

function post(r,d,s,{lower=r.m.green,upper=r.m.pale,cut=1.73,flange=false,inset=.185,w=.28}={}){
 const {k,t,w:hw,h,m}=r,{box,dot}=k,x=d*(hw-inset);
 box(x,t+cut*.5,s,w,cut,w,lower);
 if(cut<h)box(x,t+(h+cut)*.5,s,w,h-cut,w,upper);
 box(x,t+.071,s,w+.055,.141,w+.096,m.dull);
 if(flange){
  for(const v of [cut+.086,h-.325]){
   box(x,t+v,s,w+.09,.058,w+.12,upper);
   for(const j of sides)for(const f of sides)dot(x+j*w*.35,t+v+.034,s+f*w*.39,.012,.012,.012,m.dull);
  }
 }
}

function panel(r,d,s,y,w,h,body,trim,stripes=0){
 const {w:hw,t,k,m}=r,{box,dot}=k;
 const x=d*(hw-.06);
 box(x,t+y,s,.119,h+.047,w+.054,trim);
 box(x-d*.063,t+y,s,.014,h,w,body);
 for(const j of sides)for(const f of sides)
  dot(x-d*.074,t+y+j*(h*.5-.036),s+f*(w*.5-.036),.009,.009,.009,m.steam);
 for(let i=0;i<stripes;i++){
  const a=t+y+(i-(stripes-1)*.5)*.043;
  box(x-d*.073,a,s,.011,.015,w-.064,m.ink);
 }
}

function grating(r,d,s,z,lo,hi){
 const {m,t,w,k}=r,{box,tube}=k;
 const x=d*(w-.098),pitch=.144;
 for(const y of [lo,(lo+hi)*.5,hi])box(x,t+y,(s+z)*.5,.060,.043,z-s,m.blackSteel);
 for(let p=s+.042;p<z;p+=pitch)tube(x,t+lo,p,x,t+hi,p,.0095,m.blackSteel);
 for(const p of [s,z])box(x,t+(lo+hi)*.5,p,.060,hi-lo,.047,m.blackSteel);
}

function boylston(r){
 const {k,m,w,a,b,t,roof,span,edge,band,skin,clear,around}=r,{box,tube,horizontal}=k;
 horizontal(m.ceiling,a,b,-w,w,roof,roof,[.77,.85,.89,.86]);
 for(const s of sides){
  skin(s,m.blackTile,m.offWhite,m.paint,2.61);
  band(s,m.blackTile,.185,.18,.079);
  // Utility cages and steel closure plates stand in for the adjoining
  // platform edges without drawing a second playable place behind them.
  const from=a+(s<0?.32:4.54),to=Math.min(b-.83,from+(s<0?6.35:6.14));
  around(from,to,(u,v)=>{
   edge(s,m.soot,.285,2.74,u,v,.014,[.61,.67,.87,.75]);
   grating(r,s,u,v,.277,2.735);
   if(v-u>2.4)panel(r,s,u+1.39,1.23,1.72,1.42,m.lead,m.dull);
  });
  if(clear(from+2.62,1.60))panel(r,s,from+2.62,1.37,.398,.911,m.cladding,m.dull,7);
  band(s,m.steam,2.849,.083,.241);
  box(s*(w-.174),roof-.335,(a+b)*.5,.349,.388,b-a,m.concrete);
  box(s*(w-.196),roof-.543,(a+b)*.5,.386,.046,b-a,m.metal);
 }
 span(1.83,(s,z,i)=>{
  iBeam(k,w,roof-.035,s+.013,.299,.271,i%4===2?m.dull:m.concrete);
  if(i%2===0&&clear(s+.368,1.57))for(const d of sides)post(r,d,s+.368,{flange:true,cut:1.80,w:.28});
  if(i%3!==2)for(const d of sides){
   const x=d*w*(i%3===1?.53:.66);
   jar(k,x,roof-.671,s+(z-s)*.50,roof-.021,{cover:i%4===2?m.dull:m.steam});
  }
  if(i%2===0){
   box(0,roof-.396,z-.19,w*1.85,.046,.031,m.dull);
   tube(-w*.91,roof-.395,z-.18,w*.91,roof-.406,z-.18,.017,m.cable);
  }
 });
 conduits(r,[[-.91,.607,1,.072,m.pipe],[-.86,.298,2,.043,m.dull],[-.82,.309,3,.024,m.steam],
  [-.78,.454,4,.035,m.dull],[-.72,.472,5,.019,m.steam],[.81,.344,6,.033,m.steam],[.87,.377,7,.039,m.dull],
  [.91,.625,1,.044,m.lead],[-.22,.259,4,.021,m.lead],[.19,.22,5,.031,m.cable]]);
 for(let j=0;j<5;j++){
  const x=-w+.070+j*.045,s=a+.77+j*.119,y=t+1.83+j*.031;
  tube(x,y,s,x,roof-.636,s,.014,m.steam);
  tube(x,roof-.636,s,x+.111,roof-.461,s,.014,m.steam);
  tube(x+.111,roof-.461,s,x+.27,roof-.418,s,.014,m.steam);
  box(x,y,s,.086,.106,.068,m.lead);
 }
}

function arlington(r){
 const {k,m,t,h,w,a,b,roof,span,band,skin,sideFlat,clear}=r,{box,horizontal,quad}=k;
 horizontal(m.paint,a,b,-w,w,roof);
 const cove=m.bench;
 cove.color.setRGB(.76,.57,.38);cove.vertexColors=true;cove.roughness=.85;
 for(const d of sides){
  skin(d,m.charcoal,m.offWhite,m.ivory,2.48);
  band(d,m.steam,.238,.053,.042);
  band(d,m.green,2.055,.091,.033);
 }
 span(2.43,(s,z,i)=>{
  const cut=s+.039,l=z-s;
  box(0,roof-.197,cut,2*w,.399,.408,m.pale);
  box(0,roof-.410,cut,2*w,.046,.451,m.steam);
  // A narrow concealed lamp lights the warm stepped fascia over the crossbeam.
  for(const d of sides){
   const x=d*w*.49,v=s+l*.397,length=w*.87;
   box(x,roof-.306,v,length,.055,.16,m.steam);
   box(x,roof-.350,v,length-.026,.033,.09,m.bulb);
   for(let j=0;j<5;j++){
    const x0=x+length*(j*.20-.5),x1=x0+length*.20,u=cut+.221;
    const gain=i=>1.20-.41*Math.pow(Math.abs(i*.4-1),1.32);
    quad(cove,[[x0,roof-.086,u],[x1,roof-.086,u],[x1,roof-.351,u],[x0,roof-.351,u]],
      [[x0,.25],[x1,.25],[x1,0],[x0,0]],[gain(j),gain(j+1),.65,.65]);
   }
   if(i%2===0&&clear(v,1.54))post(r,d,v,{lower:m.green,upper:m.pale,cut:h-.412,w:.326});
  }
 });
 for(const d of sides){
  const s=a+(d>0?2.17:5.11),z=Math.min(b-.48,s+2.43);
  // Graphic mosaic edge uses a new regular pattern, never a historic plaque.
  const uv=[[0,0],[z-s,0],[z-s,.30],[0,.30]];
  sideFlat(d,m.porcelain,.011,1.87,2.17,s,z,uv,[.87,.91,1,1]);
  band(d,m.greenTile,2.175,.04,.042,s,z);
  band(d,m.blackTile,1.862,.043,.041,s,z);
  for(let j=0;j<12;j++){
   const q=s+(z-s)*(j+.5)/12;
   box(d*(w-.028),t+2.087,q,.032,.026,.048,j%2?m.greenTile:m.blackTile);
  }
 }
}

function copley(r){
 const {k,m,t,w,a,b,roof,h,gate,span,band,skin,clear}=r,{box,tube,dot,horizontal,quad}=k;
 horizontal(m.paint,a,b,-w,w,roof);
 for(const d of sides){
  skin(d,m.porcelain,m.offWhite,m.paint,2.62);
  band(d,m.pale,.183,.377,.044);
  for(const y of [1.07,1.17])band(d,m.slate,y,.038,.042);
 }
 span(2.74,(s,z,i)=>{
  const len=z-s,u=s+.5*len;
  box(0,roof-.083,s+.035,2*w,.165,.11,m.paint);
  if(i%2===0){
   box(-.30*w,roof-.193,s+.027,1.4*w,.386,.445,m.pale);
   if(clear(s+.129,1.49))post(r,-1,s+.129,{cut:1.61,w:.315,inset:.185});
   if(clear(z-.26,1.49))post(r,1,z-.26,{cut:h-.325,w:.278});
  }
  for(const x of [-.72,-.31,.32,.74])strip(k,x*w,roof-.235,u,len-.055,{wide:.181,hang:.225});
  if(i%2===0){
   const x=.49*w;
   tube(x,roof-.314,s+.40,x,roof-.07,s+.40,.026,m.dull);
   tube(x,roof-.362,s+.40,x,roof-.245,s+.40,.112,m.steam);
   dot(x,roof-.365,s+.4,.096,.021,.096,m.ink);
  }
  for(const d of sides)if(i%2===(d<0?0:1))
   panel(r,d,u,2.351,Math.min(.52,len*.45),.29,m.dull,m.lead,4);
 });
 // The smoothed information-booth return is set into the side wall; it is
 // non-navigable rather than an extra booth colliding with passenger paths.
 const s=gate-1.51,len=1.994,rad=.309,d=-1;
 const x=q=>d*(w-.066-rad*Math.cos(q));
 const z=q=>s+Math.sin(q)*len*.5;
 const rings=[ [.085,.115,m.blackSteel],[.115,1.037,m.pale],[1.037,1.109,m.steam],
  [1.109,1.984,m.glass],[1.984,2.258,m.pale],[2.258,2.311,m.steam] ];
 for(let j=0,n=20;j<n;j++){
  const q=(j/n-.5)*Math.PI,u=((j+1)/n-.5)*Math.PI;
  const q0=x(q),q1=x(u),s0=z(q),s1=z(u);
  for(const [lo,hi,mat]of rings){
   quad(mat,[[q0,t+lo,s0],[q1,t+lo,s1],[q1,t+hi,s1],[q0,t+hi,s0]],
    [[s0,lo],[s1,lo],[s1,hi],[s0,hi]],[.84,.92,1,.92]);
  }
  if(j%4===0)tube(q0+.006,t+1.107,s0,q0+.006,t+1.987,s0,.014,m.cladding);
  horizontal(m.pale,s0,s1,-w,q0,t+2.309);
 }
 conduits(r,[[-.48,.189,3,.015,m.dull],[-.44,.198,4,.021,m.dull],[.57,.234,5,.020,m.dull],[.61,.219,5,.015,m.steam]],2.11);
}

function hynes(r){
 const {k,m,t,w,a,b,roof,h,span,band,edge,clear}=r,{box,tube,horizontal}=k;
 const n=7;
 span(1.80,(s,z,i)=>{
  for(let j=0;j<n;j++){
   const x=-w+2*w*j/n,y=-w+2*w*(j+1)/n;
   horizontal(m.ceiling,s,z,x,y,roof,roof,
    [0,1,2,3].map(v=>.71+.29*variation(i+j,j*5+(v>1?i+1:i))));
   if(j%2===(i%2))box(y,roof-.012,(s+z)*.5,.021,.021,z-s,m.lead);
  }
  box(0,roof-.025,s+.035,2*w,.023,.025,m.lead);
  const len=z-s,u=s+len*.5;
  for(const d of sides){
   strip(k,d*w*.59,roof-.166,u,len-.033,{wide:.174,dual:true,hang:.157});
   if(i%3===0){
    const q=d*w*.18;
    box(q,roof-.063,u,.231,.125,.477,m.steam);
    box(q,roof-.127,u,.210,.025,.423,m.bulb);
   }
  }
 });
 for(const d of sides){
  edge(d,m.brick,-.055,h);
  band(d,m.sand,.112,.225,.051);
  band(d,m.concrete,h-.185,.31,.137);
  for(const q of [.164,.588,.849]){
   const s=a+(b-a)*(d===1?q:1-q),x=d*(w-.046),R=.327;
   if(!clear(s,1.71))continue;
   // Against the wall, a circular shell captures the stainless-clad columns
   // of the public reference without standing a full pier in the walkway.
   tube(x,t+.036,s,x,roof-.091,s,R,m.cladding);
   tube(x,t+.025,s,x,t+.112,s,R+.017,m.fascia);
   tube(x,roof-.132,s,x,roof-.064,s,R+.016,m.fascia);
   box(x-d*(R-.002),t+h*.5,s,.009,h-.237,.012,m.lead);
  }
  panel(r,d,a+(d<0?.519:.708)*(b-a),1.596,.57,.825,m.paint,m.dull,9);
 }
 conduits(r,[[-.52,.119,1,.018,m.steam],[-.46,.136,2,.015,m.lead],[.28,.209,1,.026,m.dull],[.52,.112,3,.016,m.steam]],1.81);
}

function glassBlocks(r,d,s,z,lo,hi){
 const {k,m,t,w,band}=r,{box}=k,n=Math.ceil((z-s)/.19),dx=(z-s)/n;
 const rows=Math.ceil((hi-lo)/.15),dy=(hi-lo)/rows;
 band(d,m.dull,(lo+hi)*.5,hi-lo+.077,.133,s-.040,z+.040);
 band(d,m.wood,(lo+hi)*.5,hi-lo,.139,s,z);
 for(let i=0;i<rows;i++)for(let j=0;j<n;j++){
  const y=t+lo+(i+.50)*dy,q=s+(j+.50)*dx,v=variation(i,j);
  box(d*(w-.142),y,q,.016,dy-.018,dx-.015,v>.92?m.sand:v>.67?m.biscuit:m.porcelain,0,.74+v*.25);
  box(d*(w-.153),y+.022,q,.008,.009,dx-.045,m.steam);
 }
}

function symphony(r){
 const {k,m,a,b,t,h,w,roof,span,band,edge,skin,clear}=r,{box,tube,horizontal}=k;
 horizontal(m.paint,a,b,-w,w,roof,roof,[.80,.84,.87,.88]);
 for(const d of sides){
  skin(d,m.blackTile,m.offWhite,m.paint,2.66);
  band(d,m.blackTile,.131,.288,.098);
  band(d,m.greenTile,2.113,.164,.043);
  band(d,m.pale,2.248,.045,.044);
  const s=a+(d<0?.345:.761)*(b-a),z=Math.min(b-.296,s+(d<0?2.394:2.816));
  glassBlocks(r,d,s,z,2.81,3.485);
  for(let j=0;j<3;j++){
   const v=a+.83+j*.94;
   if(d<0)panel(r,d,v,1.507,.824,.673,m.wood,m.cladding);
  }
  if(d>0){
   edge(d,m.blackTile,.313,2.02,s,z,.021);
   band(d,m.lead,1.582,.076,.067,s,z);
   panel(r,d,s+.37,1.35,.259,.492,m.vermilion,m.dull);
  }
 }
 span(2.14,(s,z,i)=>{
  const f=s+.019,u=s+(z-s)*.515;
  box(0,roof-.303,f,2*w,.603,.289,m.pale);
  box(0,roof-.168,u,2*w,.335,.181,m.paint);
  for(const d of sides){
   const x=d*w*(i%2?.39:.47),q=i%3===2?u-.30:u;
   if(i%2===0&&clear(f+.043,1.54))post(r,d,f+.043,{lower:m.offWhite,upper:m.pale,cut:h-.51,w:.288});
   if(i%3!==1)jar(k,x,roof-.728,q,roof-.091,{cover:m.pale,optic:m.tubeCool});
   if(i%3===1)strip(k,x,roof-.609,u,(z-s)*.78,{wide:.185,hang:.354});
  }
  if(i%2===0){
   tube(-w*.735,roof-.736,s+.33,w*.77,roof-.735,s+.29,.014,m.steam);
   box(w*.225,roof-.734,s+.30,.14,.065,.094,m.dull);
  }
 });
 conduits(r,[[-.92,.470,1,.056,m.pipe],[-.89,.524,2,.026,m.steam],
  [-.14,.738,3,.026,m.dull],[-.098,.731,4,.025,m.steam],[-.053,.725,5,.017,m.dull],
  [.85,.535,2,.038,m.steam],[.90,.575,1,.052,m.pipe]],1.38);
}

function richMosaic(r,d,s,z,lo,hi){
 const {k,m,t,w,sideFlat}=r,{box}=k;
 const x=d*(w-.054);
 box(x,t+(hi+lo)*.5,(s+z)*.5,.079,hi-lo,z-s,m.green);
 const u=(z-s)*2.8,v=(hi-lo)*2.8;
 sideFlat(d,m.greenTile,.100,lo,hi,s,z,[[0,0],[u,0],[u,v],[0,v]],[1.42,1.53,1.73,1.51]);
 // Individual enamel chips are flat front faces, not hundreds of boxes.
 const cx=Math.floor((z-s)/.047),cy=Math.floor((hi-lo)/.042);
 for(let i=0;i<cy;i++)for(let j=0;j<cx;j++){
  const q=s+j*.047,y=lo+i*.042,n=variation(i,j);
  if(n<.25||n>.985){
   const a=n>.985?m.fascia:n>.13?m.leaf:m.green;
   sideFlat(d,a,.104,y+.004,y+.040,q+.004,q+.045,[[0,0],[1,0],[1,1],[0,1]],[.89,.91,.96,.93]);
  }
 }
 for(const s2 of [s,z])box(d*(w-.058),t+(lo+hi)*.5,s2,.125,hi-lo+.042,.056,m.cladding);
}

function kenmore(r){
 const {k,m,t,h,w,a,b,roof,span,band,skin,sideFlat,clear,around}=r,{box,horizontal}=k;
 horizontal(m.paint,a,b,-w,w,roof,roof,[1,.91,.95,.99]);
 for(const d of sides){
  skin(d,m.porcelain,m.offWhite,m.paint,2.74);
  const s=a+(d>0?1.67:1.61),z=b-(d>0?3.49:5.19);
  around(s,z,(q,u)=>{
   richMosaic(r,d,q,u,.189,2.849);
   band(d,m.cladding,.165,.314,.135,q,u);
   band(d,m.steam,2.858,.064,.142,q,u);
  });
  for(const x of [a+.19,b-1.44]){
   const z1=x+1.23;
   if(z1>b)continue;
   sideFlat(d,m.glass,.083,.277,2.68,x,z1,[[0,0],[1,0],[1,1],[0,1]]);
   for(const q of [x,(x+z1)*.5,z1])
    box(d*(w-.061),t+1.46,q,.137,2.409,.071,m.cladding);
   for(const y of [.279,1.358,2.674])band(d,m.cladding,y,.08,.145,x,z1);
  }
 }
 span(2.98,(s,z,i)=>{
  const L=z-s,q=s+L*.58;
  box(0,roof-.163,s+.034,w*2,.322,.456,m.pale);
  box(0,roof-.051,s+.498,2*w,.101,.234,m.steam);
  for(const d of sides){
   const x=d*w*.743;
   if(i%2===0&&clear(s+.009,1.54))post(r,d,s+.009,{lower:m.green,upper:m.pale,cut:h-.279,w:.340});
   for(const y of [d*w*.271,x])strip(k,y,roof-.229,q,L*.842,{wide:.373,dual:true,hang:.229});
  }
 });
 conduits(r,[[-.51,.131,4,.017,m.dull],[.466,.168,2,.025,m.dull],[.495,.177,3,.011,m.steam]],2.202);
}

const rooms={boyls:boylston,armnl:arlington,coecl:copley,hymnl:hynes,symcl:symphony,kencl:kenmore};
export function tremontRoom(k,p){
 const build=Object.hasOwn(rooms,p.id)&&rooms[p.id];
 if(!build)return false;
 k.m.paint.color.setRGB(1.15,1.21,1.31);
 k.m.offWhite.color.setRGB(1.05,1.09,1.17);
 k.m.step.color.setRGB(.98,1.04,1.18);
 if(p.id==='boyls'||p.id==='hymnl'){
  k.m.ceiling.color.setRGB(.38,.40,.42);
  k.m.ceiling.envMapIntensity=.20;
 }
 if(p.id==='kencl')k.m.greenTile.color.setRGB(1.02,1.49,1.62);
 build(roomParts(k,p));
 return true;
}
