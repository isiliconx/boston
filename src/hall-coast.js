// The seven Blue Line surface approaches share construction helpers, not a
// building template. Coordinates and fixture clearances are in local metres.
const sides=[-1,1];
const themes=Object.freeze({
 wondl:{height:7.36,floor:'pewter',beam:'fascia',wall:'porcelain',base:'slate',accent:'blue',top:'pale',
  sky:0xecf5ff,skyGain:1.32,light:0xe3f5ff,lightGain:1.19},
 rbmnl:{height:5.31,floor:'ivory',beam:'silver',wall:'cladding',base:'slate',accent:'blue',top:'ivory',
  sky:0xe7f6ff,skyGain:1.16,light:0xe1f5ff,lightGain:1.14},
 bmmnl:{height:3.54,floor:'biscuit',beam:'blue',wall:'porcelain',base:'slate',accent:'blue',top:'cladding',
  sky:0xfaf5ed,skyGain:1.13,light:0xffecca,lightGain:1.082},
 sdmnl:{height:3.72,floor:'step',beam:'blue',wall:'brick',base:'concrete',accent:'blue',top:'sand',
  sky:0xe9eff4,light:0xeff1f2,skyGain:1.12},
 wimnl:{height:6.17,floor:'pewter',beam:'pale',wall:'brick',base:'sienna',accent:'blue',top:'brick',
  sky:0xf2eee6,skyGain:1.15,light:0xe9f7ed,lightGain:1.10},
 orhte:{height:5.08,floor:'step',beam:'pale',wall:'cladding',base:'concrete',accent:'slate',top:'fascia',
  sky:0xebf3ff,light:0xe9f3ff},
 aport:{height:7.68,floor:'charcoal',beam:'blue',wall:'brick',base:'brick',accent:'blue',top:'fascia',
  sky:0xebf5ff,skyGain:1.11,light:0xe6f8ff}
});
export const coastTheme=id=>Object.hasOwn(themes,id)?themes[id]:undefined;
const mix=(a,b,u)=>a+(b-a)*u;
const noise=(i,j=0)=>.5+.5*Math.sin(16.371*i+74.87*j+.5);
function span(pitch,a,b){
 const n=Math.max(1,Math.round((b-a)/pitch));
 return Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
}
function shell(k,p){
 const {box,beam,quad}=k,{top:t,room:w,hall:a,rear:b,roomHeight:h}=p;
 const L=b-a,y=t+h;
 // Face normals point down on soffits and in on side panels; UVs in metres.
 const roof=(m,l,r,v,u,s=a,z=b,tones)=>quad(m,
  [[r,u,s],[l,v,s],[l,v,z],[r,u,z]],[[r,s],[l,s],[l,z],[r,z]],tones);
 const skin=(m,d,s,z,lo,hi,inset=0,tones=[.93,.91,.78,.75])=>{
  const x=d*(w-inset),q=[[x,t+lo,s],[x,t+lo,z],[x,t+hi,z],[x,t+hi,s]];
  const uv=[[s,lo],[z,lo],[z,hi],[s,hi]];
  if(d>0){q.reverse();uv.reverse();tones=[...tones].reverse()}
  quad(m,q,uv,tones);
 };
 const band=(m,d,lo,hi,s=a,z=b,inset=.052,tone)=>box(d*(w-inset/2),t+(lo+hi)/2,(s+z)/2,inset,hi-lo,z-s,m,null,tone);
 const rail=(m,d,at,s,z,width=.038,depth=.041,inset=.022)=>
  box(d*(w-inset),t+at,(s+z)/2,depth,width,z-s,m);
 const brace=(m,d,s0,s1,lo,hi,edge=.09,dep=.08,inset=.106)=>
  beam(d*(w-inset),t+lo,s0,d*(w-inset),t+hi,s1,edge,dep,m);
 return {w,a,b,L,h,t,y,roof,skin,band,rail,brace};
}

// Fixture bodies, end caps and diffusers remain separate, so bare metal can
// catch light without making every surface of the fixture self-luminous.
function strip(k,x,y,s,len,{wide=.236,cool=false,parallel=false}={}){
 const {box,m}=k;
 const f=(dx,dy,dz,w,h,d,mat)=>parallel?box(x+dz,y+dy,s+dx,d,h,w,mat):box(x+dx,y+dy,s+dz,w,h,d,mat);
 f(0,0,0,wide,.08,len,m.lead);
 f(0,-.046,0,wide-.018,.022,len-.027,m.silver);
 f(0,-.064,0,wide-.055,.027,len-.073,cool?m.tubeCool:m.bulb);
 for(const d of sides){
  f(d*(wide*.5-.021),-.051,0,.018,.025,len-.04,m.steam);
  f(0,-.028,d*(len*.5-.031),wide+.006,.055,.045,m.fascia);
 }
}
function drum(k,x,y,s,r=.129,cool=false){
 const {tube,m}=k;
 tube(x,y-.077,s,x,y+.021,s,r,m.dull);
 tube(x,y-.089,s,x,y-.075,s,r*.91,m.silver);
 tube(x,y-.094,s,x,y-.089,s,r*.79,cool?m.tubeCool:m.bulb);
}
function holder(k,x,y,s,hang){
 if(hang>.01)k.tube(x,y+.032,s,x,y+hang,s,.013,k.m.dull);
}
function ventilation(k,x,y,s,w,d){
 const {box,m}=k;
 box(x,y,s,w,.039,d,m.lead);
 box(x,y-.024,s,w-.041,.022,d-.039,m.ink);
 for(let j=1,n=Math.ceil(d/.083);j<n;j++)
  box(x,y-.039,s-d/2+j*d/n,w-.056,.019,.022,m.fascia);
}
function socket(k,dx,t,s,d,kind=0){
 const {m,box,dot}=k;
 box(dx,t,s,.081,.115,.158,kind?m.red:m.silver);
 box(dx-d*.05,t,s,.03,.069,.112,kind?m.lead:m.dull);
 for(const z of [-.063,.063])dot(dx-d*.044,t+.036,s+z,.009,.006,.007,m.ink);
}
function grate(k,p,d,s,lo,h,span,finish='silver'){
 const {box,dot,m}=k,w=p.room,x=d*(w-.043),y=p.top+lo+h/2;
 box(x,y,s,.086,h+.042,span+.042,m[finish]);
 box(x-d*.048,y,s,.026,h,span,m.tar);
 for(const q of sides)for(const z of sides)dot(x-d*.061,y+q*(h/2-.014),s+z*(span/2-.012),.009,.009,.009,m.silver);
 for(let j=1,n=Math.ceil(h/.041);j<n;j++)box(x-d*.067,p.top+lo+h*j/n,s,.027,.015,span-.054,m.lead);
}
function curb(k,P,d,mat){
 P.band(mat,d,0,.169,P.a,P.b,.071);
 P.rail(k.m.dull,d,.173,P.a,P.b,.014,.051,.037);
}
function blockedWindow(k,P,d,s,z,lo,hi,{trim,block=false,depth=.087,div=1,frost=.42,rungs=[]}={}){
 const {m,box,plate}=k,{band,rail,skin}=P;
 const frame=trim||m.fascia,bars=block?span(.201,s,z):span((z-s)/div,s,z);
 // The blank frosted field is opaque in these five stations. Its painted
 // brightness follows the base visit's daylight colour but not its city.
 if(block){
  skin(m.sidelight,d,s,z,lo,hi,.015,[frost*.77,frost*.84,frost,frost*.98]);
 }else{
  const rows=[lo,...rungs,hi];
  for(let i=1;i<bars.length;i++)for(let j=1;j<rows.length;j++){
   const f=frost*(.81+.18*noise(i,j)+.26*j/rows.length);
   skin(m.sidelight,d,bars[i-1],bars[i],rows[j-1],rows[j],.015,[f*.83,f*.78,f,f*.96]);
  }
  skin(m.chromeGlass,d,s,z,lo,hi,.019);
 }
 for(const height of [lo,hi]){
  rail(frame,d,height,s-.045,z+.045,.067,depth,depth*.49);
  rail(m.dull,d,height+(height===lo?.046:-.046),s,z,.013,.036,depth*.51);
 }
 for(const y of rungs)rail(frame,d,y,s,z,.048,.089,.051);
 for(const q of bars)band(frame,d,lo+.026,hi-.026,q-.024,q+.024,depth);
 if(!block)return;
 const ys=span(.203,lo,hi);
 for(const y of ys.slice(1,-1))rail(frame,d,y,s,z,.033,.036,depth*.54);
 // Tiny irregular relief panes behind the mullions. A slab is shared by the
 // whole aperture; these do not turn the opaque station into a city window.
 for(let i=0;i<bars.length-1;i++){
  const u=bars[i],v=bars[i+1];
  for(let j=0;j<ys.length-1;j++){
   const y=(ys[j]+ys[j+1])*.5;
   const x=d*(P.w-.027),s=(u+v)*.5,w=v-u-.041,h=ys[j+1]-ys[j]-.038;
   if((i+2*j)%7)plate(x,P.t+y,s,w,h,m.chromeGlass,-d*Math.PI/2);
   else box(x,P.t+y,s,.021,h,w,m.silver,null,.89+.21*noise(i,j));
  }
 }
}
function windowCut(k,P,d,s,z,lo,hi,div,frame){
 const {m,box}=k;
 P.skin(m.sidelight,d,s,z,lo,hi);
 for(const y of [lo,...div,hi])P.rail(frame,d,y,s,z,.066,.113,.058);
 for(const q of span(1.45,s,z)){
  P.band(m.ink,d,lo,hi,q-.027,q+.027,.065);
  P.band(frame,d,lo,hi,q-.053,q+.053,.129);
  box(d*(P.w-.089),P.t+hi-.188,q,.046,.226,.17,m.silver);
 }
}
function silverCoils(k,P,l,r,y,s=P.a,z=P.b,pitch=.119){
 const {m,box}=k,n=Math.ceil((r-l)/pitch),L=z-s,next=(r-l)/n;
 P.roof(m.soot,l,r,y+.063,y+.063,s,z);
 for(let i=0;i<n;i++){
  const x=l+next*(i+.5),top=y+.028*noise(i);
  box(x,top,(z+s)/2,next-.011,.054,L,m.silver,null,.78+.33*noise(i,8));
  box(x+next*.31,top-.029,(z+s)/2,next*.14,.012,L,m.fascia,null,.73+.32*noise(i,2));
  if(i%9===2)box(x,y-.002,z-L*.317,next-.013,.069,.016,m.ink);
 }
}

// The 2025 lobby's cut-up enamel walls are a stronger landmark than the
// building's generic machinery. Original panel arrangement, no copied mural.
const wonderPanels=[
 ['b','b','I','l','d','b','b','l','Y','I','b','d'],
 ['l','d','d','d','b','b','l','l','d','b','b','l'],
 ['b','b','l','Y','l','l','d','d','d','I','l','l'],
 ['d','Y','b','b','d','I','I','b','b','b','Y','l'],
 ['l','l','d','d','b','b','b','l','l','l','I','d']
];
function stairBack(k,p,P){
 const {m,box,tube,beam,across}=k,{a,t,w,h}=P;
 const z=a+.043,arch=p.id;
 // Dressing on the lobby-facing side of the existing stair bulkhead.
 // All new geometry is above the 2.64 m passage clearance.
 if(arch==='wondl'){
  const h1=3.927,h2=6.265,div=span(.92,-w,w);
  box(0,t+(h1+2.788)/2,z,2*w,h1-2.788,.059,m.ink);
  for(let j=1;j<div.length;j++){
   const l=div[j-1],r=div[j];
   for(let i=0;i<2;i++){
    const [mat,tone]=enamel(m,wonderPanels[3+i][j%12]);
    box((l+r)/2,t+3.081+i*.548,z+.037,r-l-.016,.533,.036,mat,null,tone);
   }
   const gain=.4+.14*noise(j,1);
   across(m.sidelight,z+.006,l+.021,r-.019,t+h1,t+h2,[gain*.7,gain*.7,gain,gain]);
   box(r,t+(h1+h2)/2,z+.023,.048,h2-h1,.043,m.fascia);
  }
  for(const v of [2.804,h1,4.771,5.594,h2])box(0,t+v,z+.049,2*w,.052,.075,m.silver);
  box(0,t+2.821,z+.135,w*2,.116,.165,m.lead);
  for(const d of sides)strip(k,d*w*.574,t+2.783,z+.162,.647,{parallel:true,wide:.107,cool:true});
 }else if(arch==='aport'||arch==='orhte'){
  const airport=arch==='aport',head=airport?3.199:2.762,high=h-(airport?1.027:.973),deck=airport?m.blue:m.fascia;
  const cuts=span(airport?1.43:1.34,-w,w);
  for(let j=1;j<cuts.length;j++){
   const l=cuts[j-1],r=cuts[j];
   box((l+r)/2,t+(head+high)*.5,z,r-l-.077,high-head,.027,airport?m.silver:m.cladding,null,.72+.19*noise(j));
   box(r,t+(head+high)*.5,z+.033,.098,high-head,.116,deck);
   if(airport&&(j===2||j===cuts.length-1)){
    beam(l,t+head,z+.126,r,t+high,z+.126,.088,.076,deck);
    beam(l,t+high,z+.126,r,t+head,z+.126,.088,.076,deck);
   }
  }
  for(const v of [head,head+(high-head)*.46,high])box(0,t+v,z+.09,2*w,airport?.108:.065,.144,deck);
  if(airport)tube(-w,t+head-.081,z+.171,w,t+head-.081,z+.171,.036,m.silver);
 }else{
  const gear=arch==='sdmnl'||arch==='wimnl',height=arch==='wimnl'?1.12:arch==='sdmnl'?.532:.428;
  const h0=arch==='wimnl'?3.064:2.745;
  const mat=gear?m.sand:m.fascia;
  box(0,t+h0+height*.5,z,2*w,height,.063,mat);
  box(0,t+h0+.025,z+.041,2*w,.048,.067,gear?m.dull:m.silver);
  for(const x of span(.835,-w,w)){
   if(gear)box(x,t+h0+height*.57,z+.04,.013,height*.9,.033,m.concrete);
   else box(x,t+h0+height*.49,z+.04,.015,height-.083,.024,m.dull);
  }
  if(arch==='wimnl'){
   for(const d of sides){
    const x=d*(p.half+.337);
    beam(x,t+3.11,z+.103,d*(p.half+.702),t+3.532,z+.103,.132,.094,m.sand);
   }
  }
 }
}
function enamel(m,key){
 return {b:[m.blue,1.8],d:[m.blue,.55],l:[m.blue,3.22],Y:[m.yellow,.94],I:[m.fascia,1.11]}[key];
}
function wonderWall(k,P,d,s,z,lo,hi,rows){
 const {m}=k;
 P.band(m.ink,d,lo-.018,hi+.018,s,z,.061);
 for(let j=0;j<rows;j++){
  const row=wonderPanels[(j+(d<0?1:0))%5];
  for(let i=0;i<row.length;){
   let end=i+1;while(row[end]===row[i])end++;
   const [mat,shade]=enamel(m,row[i]),l=mix(s,z,i/row.length),r=mix(s,z,end/row.length);
   const f=mix(lo,hi,j/rows),y=mix(lo,hi,(j+1)/rows);
   const tone=shade*(.94+.122*noise(i+2,j));
   P.band(mat,d,f+.012,y-.012,l+.008,r-.008,.091,tone);
   P.rail(row[i]==='Y'?m.pale:mat,d,y-.024,l+.011,r-.011,.008,.014,.097);
   i=end;
  }
 }
}
function wonderland(k,p,P){
 const {m,box,tube,beam,dot}=k,{w,a,b,t,h,y,L,roof,skin,band,rail}=P;
 const roofY=x=>y-.63*Math.abs(x/w+.24)/1.24;
 m.steam.vertexColors=true;
 // Folded silvery liner with long diagonal seams from its asymmetrical ridge.
 const ribs=span(.946,-w,w);
 for(let i=1;i<ribs.length;i++){
  const x=ribs[i-1],z=ribs[i];
  const gain=1.13+.121*noise(i,5);
  roof(m.steam,x,z,roofY(x),roofY(z),a,b,[gain,gain*.94,gain*.97,gain*1.02]);
  tube(x,roofY(x)-.022,a,x,roofY(x)-.022,b,.022,m.lead);
  for(const s of span(2.94,a,b).slice(1,-1))
   beam(x,roofY(x)-.014,s,z,roofY(z)-.014,s,.017,.029,m.fascia);
 }
 for(const d of sides){
  skin(m.pale,d,a,b,0,h);
  curb(k,P,d,m.slate);
  const sill=d===1?.36:1.38;
  wonderWall(k,P,d,a+.025,b-.021,d===1?.36:.32,d===1?5.62:sill,d===1?5:1);
  blockedWindow(k,P,d,a+.35,b-.18,d===1?5.81:sill+.089,h-.59,{
   trim:m.fascia,div:10,frost:.48,rungs:d<0?[2.4,3.33,4.26,5.19,6.15]:[]
  });
  for(const s of span(3.15,a+.32,b-.19)){
   const x=d*(w-.203);
   tube(x,t+.05,s,x,roofY(x)-.03,s,.164,m.silver);
   tube(x,t+.04,s,x,t+.134,s,.191,m.dull);
   tube(x,t+2.74,s,x,t+2.763,s,.169,m.dull);
   tube(x,roofY(x)-.32,s,x,roofY(x)-.21,s,.176,m.fascia);
  }
  for(const s of [a+2.35,b-2.05]){
   socket(k,d*(w-.099),t+1.55,s,d);
   for(const v of [-.23,.23])dot(d*(w-.115),t+1.31,s+v,.035,.037,.034,m.dull);
  }
 }
 // The lobby is high, but the fare control passage is cut into a much lower
 // blue portal capped by framed mesh panels, as in the actual hub.
 const s=p.gate+.87,lintelTop=t+4.52;
 box(0,t+3.53,s,w*2,.94,.584,m.ink);
 const n=Math.round(2*w/.83);
 for(let j=0;j<n;j++){
  const x=mix(-w,w,(j+.5)/n),wid=2*w/n-.017;
  const [mat,shade]=enamel(m,wonderPanels[3][j%12]);
  box(x,t+3.57,s,wid,.81,.611,mat,null,shade);
  box(x,t+3.138,s,wid,.049,.632,m.fascia);
  box(x,t+3.99,s,wid,.047,.613,m.lead);
  box(x,t+4.285,s,wid,.466,.176,m.lead);
  box(x,t+4.285,s-.099,wid-.035,.435,.026,m.fascia);
  for(let q=0;q<8;q++)box(x,t+4.092+q*.055,s-.114,wid-.026,.013,.018,m.dull);
  box(x-wid/2,t+4.274,s-.115,.031,.473,.041,m.silver);
 }
 for(const x of [-w*.74,-w*.27,w*.27,w*.74])holder(k,x,lintelTop,s,roofY(x)-lintelTop);
 for(const d of sides){
  for(const s of [a+2.81,a+6.21,b-2.44]){
   const x=d*w*.47,l=roofY(x)-.34;
   strip(k,x,l,s,1.13,{cool:true,wide:.161});holder(k,x,l,s,.34);
  }
  const x=d*w*.43;
  strip(k,x,t+3.053,s,.505,{parallel:true,wide:.147});
 }
}

// Revere Beach's broad steel soffit wraps a raised rectangular light well.
// The even rib ceiling does not continue up into the translucent prism.
function revere(k,p,P){
 const {m,box,beam,tube}=k,{w,a,b,t,h,y,L,roof,skin,band,rail}=P;
 m.chromeGlass.opacity=.29;
 const neck=w*.417,eave=y-.964,wing=y-1.88;
 const lightA=a+1.27,lightB=b-1.416;
 for(const d of sides){
  const [l,r]=d<0?[-w,-neck]:[neck,w];
  silverCoils(k,P,l,r,wing,a,b,.103);
  ;[lightA,lightB].forEach((z,j)=>{
   const x=d*neck;
   box(x,t+h-1.443,z,.128,.011,.248,m.silver);
   box(d*((w+neck)*.5),wing-.055,z,w-neck,.108,.144,m.fascia);
  });
  const x=d*neck;
  // Thick hollow vertical plenum at the edge of the prismatic skylight.
  box(x,(eave+wing)/2,(lightA+lightB)/2,.16,eave-wing,lightB-lightA,m.pale);
  box(x,wing+.051,(a+b)/2,.214,.12,L,m.silver);
  box(x-d*.106,wing-.012,(a+b)/2,.037,.034,L,m.tubeCool);
  for(const s of span(2.28,lightA,lightB).slice(1,-1)){
   box(x,(eave+wing)/2,s,.164,eave-wing,.014,m.fascia);
   const at=wing+.47;
   tube(x-d*.059,at,s,x-d*.248,at,s,.042,m.lead);
   beam(x-d*.232,at,s,x-d*.383,at-.17,s,.102,.088,m.ink);
   const q=x-d*.397;
   box(q,at-.183,s,.267,.142,.208,m.lead,k.tilt(0,0,-d*.61));
   box(q-d*.043,at-.232,s,.191,.036,.171,m.pale,k.tilt(0,0,-d*.61));
  }
  // Long silver wall panels interrupted on each side by a low sill and
  // icy translucent screen, preserving the footprint of this visit.
  skin(m.cladding,d,a,b,0,wing-t);
  curb(k,P,d,m.slate);
  const cuts=span(1.22,a+.05,b-.05);
  for(let j=1;j<cuts.length;j++){
   const s=cuts[j-1],z=cuts[j];
   if((j>2&&j<6&&d>0)||(j>5&&d<0)){
    band(m.fascia,d,.195,.778,s+.012,z-.012,.049,.84);
    blockedWindow(k,P,d,s+.03,z-.024,.858,2.781,{trim:m.silver,frost:.219+j*.017,rungs:[1.324]});
   }else{
    band(m.silver,d,.181,wing-t-.039,s+.007,z-.007,.039,.71+.14*noise(j));
    rail(m.dull,d,2.72,s,z,.021,.046,.034);
   }
   band(m.lead,d,.171,wing-t,s-.008,s+.008,.019);
  }
  for(const s of [a+1.78,b-1.66]){
   const x=d*(w-.249);
   tube(x,t,s,x,wing,s,.173,m.silver);
   tube(x,t+.028,s,x,t+.093,s,.208,m.ink);
   tube(x,wing-.128,s,x,wing-.046,s,.195,m.fascia);
  }
  for(const s of [a+.81,b-1.08])grate(k,p,d,s,2.55,.251,.487);
  for(const s of [a+2.96,b-2.18])drum(k,d*w*.672,wing-.065,s,.137,true);
 }
 for(const q of [[-neck,0,eave,y],[0,neck,y,eave]]){
  const [l,r,v,u]=q;
  roof(m.sidelight,l,r,v,u,lightA,lightB);
  for(let j=0;j<=5;j++){
   const x=mix(l,r,j/5),z=mix(v,u,j/5);
   tube(x,z-.038,lightA,x,z-.038,lightB,j===0||j===5?.037:.012,m.lead);
  }
  for(const s of span(.743,lightA,lightB))beam(l,v-.024,s,r,u-.024,s,.053,.046,m.fascia);
 }
 // Opaque end caps on the glazed prism and its lit plenum.
 for(const s of [lightA,lightB]){
  box(0,(eave+wing)/2,s,2*neck,eave-wing,.123,m.pale);
  for(let i=0;i<16;i++){
   const x=mix(-neck,neck,(i+.5)/16),z=mix(y,eave,Math.abs(x/neck));
   box(x,(z+eave)/2,s,neck/8+.004,z-eave+.043,.097,m.pale);
  }
 }
 silverCoils(k,P,-neck,neck,wing,a,lightA,.106);
 silverCoils(k,P,-neck,neck,wing,lightB,b,.106);
 for(const x of [-neck+.114,neck-.114])for(const z of [lightA-.72,lightB+.694])
  strip(k,x,wing-.082,z,.96,{wide:.142});
}

function beachmont(k,p,P){
 const {m,box,tube,beam}=k,{a,b,t,y,w,L,h,band,rail,skin}=P;
 const ciel=y-.117;
 // Tight chrome-strip soffit, warm surface lights in long uninterrupted
 // runs and occasional small round holes between them.
 silverCoils(k,P,-w,w,ciel,a,b,.093);
 for(const d of sides){
  for(const x of [d*w*.426,d*w*.867]){
   box(x,ciel-.047,(a+b)/2,.151,.072,L,m.steam);
   box(x,ciel-.094,(a+b)/2,.112,.044,L,m.dull);
   const bars=span(3.195,a+.115,b-.11);
   for(let j=1;j<bars.length;j++){
    const s=bars[j-1],z=bars[j];
    strip(k,x,ciel-.109,(s+z)*.5,z-s-.083,{wide:.125,cool:x*d>w*.7});
   }
  }
  for(const s of span(2.37,a+1.46,b-1.33))drum(k,d*w*.193,ciel-.048,s,.119,true);
  skin(m.porcelain,d,a,b,0,h);
  curb(k,P,d,m.slate);
  const gaps=span(2.91,a+.25,b-.28);
  for(let j=1;j<gaps.length;j++){
   const s=gaps[j-1],z=gaps[j];
   if((j+(d<0?1:0))%3!==0){
    // Glass-block band over a broad masonry plinth, and a high ladder of
    // diffusing panels where the real hillside station meets an exterior.
    blockedWindow(k,P,d,s+.32,z-.116,.56,1.022,{block:true,trim:m.steam,depth:.119,frost:.257});
    blockedWindow(k,P,d,s+.35,z-.142,2.338,3.318,{block:true,trim:m.fascia,depth:.092,frost:.395});
    rail(m.silver,d,.473,s+.29,z-.094,.051,.187,.078);
    band(m.pewter,d,.175,.472,s+.288,z-.094,.114);
   }else{
    band(m.cladding,d,.185,2.703,s+.422,z-.259,.078);
    for(const q of [s+.474,z-.309])band(m.dull,d,.185,2.704,q-.009,q+.009,.082);
    grate(k,p,d,(s+z)*.5,1.97,.372,(z-s)*.47);
   }
  }
  for(const s of gaps){
   const x=d*(w-.228);
   tube(x,t+.349,s,x,ciel,s,.188,m.blue);
   tube(x,t+.027,s,x,t+.349,s,.192,m.pewter);
   tube(x,t+.031,s,x,t+.071,s,.205,m.ink);
   tube(x,t+.346,s,x,t+.372,s,.197,m.silver);
   tube(x,ciel-.062,s,x,ciel,s,.198,m.silver);
   // Soft long highlight on thick enamel and the welded return seam.
   for(const q of [0,1]){
    const kx=x-d*(.114+q*.024),zs=s+.136-q*.021;
    tube(kx,t+.398,zs,kx,ciel-.105,zs,q?.008:.014,q?m.silver:m.blue);
   }
  }
  socket(k,d*(w-.086),t+.559,a+1.22,d,1);
 }
 for(const s of [a+1.5,a+L*.54,b-.91]){
  const length=2*w*.425;
  box(0,ciel-.119,s,2*w,.155,.176,m.fascia);
  strip(k,0,ciel-.227,s,length,{wide:.156,parallel:true});
  for(const d of sides)beam(d*w*.62,ciel-.164,s,d*w*.62,ciel-.219,s,.073,.054,m.dull);
 }
 for(const s of span(3.18,a+2.19,b-1.85))ventilation(k,0,ciel-.04,s,.428,.38);
}

// Colour shift and grout lines belong to the floor tiling, not a decal.
// Laying the relief as disjoint strips avoids overlap and Z fighting.
function inlaidRect(k,p,l,r,a,b,border,tint){
 const {box,m}=k,t=p.top,y=t+.002,center=(a+b)/2,inset=.036;
 const tile=m.charcoal;
 for(const x of [l+border*.5,r-border*.5])
  box(x,y,center,border,.001,b-a,tile);
 for(const s of [a+border*.5,b-border*.5])
  box((l+r)*.5,y,s,r-l-2*border,.001,border,tile);
 for(const x of [l+border+inset*.5,r-border-inset*.5])
  box(x,y,center,inset,.001,b-a-2*border,m[tint]);
 for(const s of [a+border+inset*.5,b-border-inset*.5])
  box((l+r)*.5,y,s,r-l-2*(border+inset),.001,inset,m[tint]);
}
function inlays(k,p){
 const {m,box}=k,{top:t,room:w,hall:a,gate:g,rear:b,id}=p,L=b-a;
 if(id==='rbmnl'){
  // Three geometric bands echo the interlocking tile walk in the photo.
  // No exact measured footprint is inferred from the oblique view.
  for(let j=0;j<3;j++){
   const s=a+.506+j*(L-1.36)/3;
   const x=[.43,-.29,.21][j],radius=w*[.39,.37,.34][j];
   const r=s+(L-1.36)/3-.046;
   inlaidRect(k,p,x-radius,x+radius,s,r,.329,'blue');
   if(j%2===0)box(x+radius-.166,t+.003,r-.164,.309,.001,.306,m.greenTile);
  }
 }else if(id==='bmmnl'){
  for(const d of sides){
   const x=d*w*.55;
   box(x,t+.002,a+L*.5,.394,.001,L-.37,m.charcoal);
   box(x-d*.224,t+.002,a+L*.5,.043,.001,L-.37,m.blue);
  }
  for(const s of [a+1.82,g-.418,g+2.858]){
   box(0,t+.002,s,w*1.10-.448,.001,.45,m.charcoal);
   box(0,t+.002,s-.25,w*1.10-.487,.001,.038,m.blue);
  }
 }
}

function suffolk(k,p,P){
 const {m,box,tube,beam,dot}=k,{w,a,b,t,h,y,roof,skin,band,rail,brace}=P;
 const cuts=span(2.49,a,b),end=y-.074,ym=2.71;
 const foyer=cuts[Math.max(2,Math.floor(cuts.length*.56))];
 roof(m.sand,-w,w,y,y);
 // The ridges in the photographed repaired bridge are silver-gray decking
 // rather than suspended tile; casting lines carry through into the shed.
 for(let x=-w+.12;x<w-.02;x+=.161)box(x,end,(a+b)/2,.048,.082,b-a,m.pale);
 for(const s of cuts){
  box(0,end-.129,s,2*w,.204,.161,m.blue,null,1.12);
  box(0,end-.224,s,2*w,.059,.203,m.blue);
  for(let x=-w+.443;x<w;x+=.832)dot(x,end-.258,s,.017,.011,.018,m.silver);
 }
 for(const d of sides){
  const base=d>0?.711:.426;
  skin(m.brick,d,a,b,0,base);
  skin(m.sand,d,a,b,ym,h);
  curb(k,P,d,m.concrete);
  rail(m.concrete,d,base,a,b,.082,.15,.066);
  rail(m.blue,d,ym,a,b,.118,.18,.083);
  for(let j=1;j<cuts.length;j++){
   const s=cuts[j-1],z=cuts[j],span=z-s;
   if(s>=foyer-.001)continue;
   const post=j===1||j===cuts.length||j===Math.floor(cuts.length/2);
   if(post)band(m.brick,d,0,h,s,s+.296,.26);
   const u=s+(post?.309:.079),v=z-.084;
   // A restrained shadow color behind the mesh suggests the air and trees
   // of the real bridge. It remains an opaque hall approximation.
   blockedWindow(k,P,d,u,v,base+.066,ym-.109,{div:3,trim:m.blue,frost:.242});
   if(d>0){
    brace(m.blue,d,u,v,base+.095,ym-.084,.105,.105,.096);
    brace(m.blue,d,u,v,ym-.084,base+.095,.105,.105,.096);
    for(let q=1;q<15;q++)
     rail(q%3?m.lead:m.dull,d,base+.139+q*(ym-base-.22)/15,u,v,.019,.025,.103);
   }else{
    // In-turned, round-topped picket enclosure above a plain steel curb.
    const x=d*(w-.185),width=v-u,n=Math.floor(width/.165);
    for(let i=0;i<n;i++){
     const s=u+(i+.18)*width/n;
     tube(x,t+base+.015,s,x,t+2.173,s,.019,m.ink);
     let px=x,py=t+2.173;
     for(let j=1;j<=5;j++){
      const r=(j/5)*Math.PI*.84;
      const nx=x-d*.095*(1-Math.cos(r)),ny=t+2.173+Math.sin(r)*.225;
      tube(px,py,s,nx,ny,s,.015,m.ink);px=nx;py=ny;
     }
    }
    for(const y of [base+.067,.954,1.875,2.156])rail(m.ink,d,y,u,v,.068,.048,.181);
   }
   const postX=d*(w-.141),c=(u+v)/2;
   tube(postX,t+.796,c,postX,t+1.283,c,.016,m.silver);
   const x=d*(w-.343);
   for(const y of [.797,1.248]){
    tube(postX,t+y,c,x,t+y,c,.016,m.silver);
    tube(x,t+y,u,x,t+y,v,.021,m.silver);
    if(j===1||j===cuts.length-1)
     tube(x,t+y,j===1?u:v,postX,t+y,j===1?u:v,.021,m.silver);
   }
   if(j%2===1){
    ventilation(k,d*w*.772,y-.15,(s+z)*.5,.328,.593);
    strip(k,d*w*.37,y-.265,(s+z)*.5,span-.262,{wide:.184,cool:true});
   }
  }
  for(const s of [a+.412,b-.59])socket(k,d*(w-.125),t+1.721,s,d,1);
  // Transition from the repaired bridge into the old cast-concrete paid
  // lobby. The smaller hall has high metal grille rails instead of the
  // blue cross-braced sidewall of the ramp.
  skin(m.brick,d,foyer,b,base,3.12);
  if(d>0)blockedWindow(k,P,d,foyer+.422,b-.59,.782,2.675,{trim:m.lead,depth:.123,div:4,frost:.301});
  for(const s of [foyer+.19,b-.281]){
   band(m.pale,d,0,3.217,s-.194,s+.194,.392,.85+.14*noise(s));
   band(m.concrete,d,.025,.311,s-.196,s+.196,.402);
   band(m.dull,d,1.29,1.296,s-.194,s+.194,.399);
   band(m.dull,d,2.687,2.693,s-.194,s+.194,.399);
  }
  if(d<0){
   const s=b-1.167;
   grate(k,p,d,s,1.821,.512,.611,'fascia');
   tube(d*(w-.09),t+.33,s+.266,d*(w-.09),t+2.68,s+.266,.024,m.dull);
  }
 }
 const deck=t+3.117,F=b-foyer;
 roof(m.cladding,-w,w,deck+.071,deck+.071,foyer,b);
 for(let x=-w+.067;x<w;x+=.126)box(x,deck,(foyer+b)/2,.041,.092,F,m.lead);
 for(const s of span(.263,foyer+.06,b-.06).slice(1,-1))
  box(0,deck+.029,s,2*w,.068,.045,m.dull);
 for(const s of [foyer,foyer+F*.48,b-.022]){
  box(0,deck-.065,s,2*w,.151,.19,m.pale);
  box(0,deck-.149,s,2*w,.025,.198,m.concrete);
 }
 for(const s of [foyer+.632,b-.896])for(const x of [-w*.47,w*.47]){
  box(x,deck-.116,s,.54,.146,.555,m.fascia);
  box(x,deck-.19,s,.486,.027,.501,m.bulb);
 }
}

function woodIsland(k,p,P){
 const {box,tube,beam,quad,m}=k,{w,t,h,y,a,b,L,roof,skin,band,rail}=P;
 const top=x=>y-.77*((x/w)**2);
 const cols=span(.55,-w,w);
 for(let i=1;i<cols.length;i++){
  const l=cols[i-1],r=cols[i];
  roof(m.paint,l,r,top(l),top(r));
  if(i%3===0)tube(l,top(l)-.013,a,l,top(l)-.013,b,.016,m.dull);
  for(const s of span(2.57,a,b))beam(l,top(l)-.024,s,r,top(r)-.024,s,.032,.042,m.dull);
 }
 for(const s of span(3.31,a+.09,b-.09)){
  // Square concrete tie under the cambered slab, with wedge end haunches.
  box(0,y-.852,s,2*w,.277,.323,m.pale);
  box(0,y-1.007,s,2*w,.041,.339,m.concrete);
  for(const d of sides){
   beam(d*(w-.36),y-1.278,s,d*w*.64,y-.866,s,.252,.282,m.pale);
   strip(k,d*w*.57,y-1.063,s,1.318,{wide:.183,parallel:true});
  }
 }
 // All relief is inside a 0.48m wall allowance. Projecting segmented
 // arch voussoirs have their own inner edge (not just brown linework).
 function face(d,inset,points,mat,tones){
  const q=points.map(([s,y])=>[d*(w-inset),t+y,s]);
  const uv=points.map(([s,y])=>[s,y]);
  if(d>0){q.reverse();uv.reverse();tones=tones&&[...tones].reverse()}
  quad(mat,q,uv,tones);
 }
 function fan(d,s,r,spring,bottom,porthole=false){
  const dark=porthole?m.soot:m.glass,hero=porthole?m.pale:m.brick;
  const q=(v,radius)=>[s+radius*Math.cos(v),spring+radius*Math.sin(v)];
  const q2=v=>[s+r*Math.cos(v),spring+r*Math.sin(v)];
  const parts=porthole?32:24,section=porthole?2*Math.PI:Math.PI;
  if(!porthole){
   band(dark,d,bottom,spring,s-r,s+r,.081);
   for(const z of [s-r,s+r])band(hero,d,bottom,spring,z-.138,z+.138,.168);
   rail(m.sand,d,bottom,s-r-.153,s+r+.154,.125,.193,.102);
   // Fixed narrow vertical iron, not a second portal or exit.
   for(const z of span(.176,s-r+.058,s+r-.06)){
    const hi=spring+Math.sqrt(r*r-(z-s)**2);
    band(m.lead,d,bottom+.046,hi-.052,z-.015,z+.015,.151);
   }
   rail(m.dull,d,1.22,s-r,s+r,.052,.06,.143);
  }else{
   // Opening centered within the poured concrete surround, like the
   // porthole in the photographed escalator hall.
   const n=13;
   for(let i=0;i<n;i++){
    const u=(2*i/n-1)*r,v=(2*(i+1)/n-1)*r;
    const x=(u+v)*.5,R=Math.sqrt(Math.max(0,r*r-x*x));
    band(i%2?m.silver:m.chromeGlass,d,spring-R,spring+R,s+u+.004,s+v-.004,.089);
    for(const v of [-.17,0,.17])
     if(Math.abs(v)<R-.029)rail(m.dull,d,spring+v,s+u,s+u+.002+r*2/n,.012,.018,.1);
   }
  }
  for(let j=0;j<parts;j++){
   const u=j*section/parts,v=(j+1)*section/parts;
   const A=q2(u),B=q2(v),C=q(v,r+(porthole?.13:.293)),D=q(u,r+(porthole?.13:.293));
   const [s1,y1]=A,[s2,y2]=B;
   if(!porthole){
    face(d,.079,[[s1,spring-.002],[s2,spring-.002],B,A],m.sidelight,[.36,.32,.51,.46]);
    if(j%3===0)beam(d*(w-.105),t+spring,s,d*(w-.105),t+y1,s1,.021,.028,m.dull);
   }
   face(d,.183,[B,A,D,C],hero);
   face(d,.181,[q(v,r+.035),q(u,r+.035),q(u,r+.064),q(v,r+.064)],m.sand);
   beam(d*(w-.116),t+y1,s1,d*(w-.116),t+y2,s2,.086,.071,porthole?m.sand:m.brick);
   if(j%2===0)beam(d*(w-.186),t+y1,s1,d*(w-.186),t+D[1],D[0],.009,.009,porthole?m.dull:m.concrete);
  }
 }
 for(const d of sides){
  skin(m.brick,d,a,b,0,h);
  curb(k,P,d,m.sienna);
  rail(m.concrete,d,3.438,a,b,.102,.167,.083);
  rail(m.pale,d,5.539,a,b,.102,.159,.081);
  for(const s of span(L*.34,a+.2,b-.2)){
   band(m.brick,d,.014,5.537,s-.21,s+.21,.268);
   band(m.concrete,d,.018,.238,s-.215,s+.215,.301);
   band(m.sand,d,5.392,5.589,s-.234,s+.234,.314);
  }
  for(let j=0;j<3;j++){
   const s=a+(j+.5)*L/3;
   blockedWindow(k,P,d,s-L*.1,s+L*.1,3.52,5.461,{trim:m.fascia,block:true,depth:.13,frost:.339});
   if(d>0||j!==1){
    fan(d,s,Math.min(L*.13,1.819),1.451,.693);
   }else{
    band(m.concrete,d,.172,3.433,s-1.536,s+1.536,.073);
    for(const z of [-.707,.707])fan(d,s+z,.425,2.076,0,true);
    for(const q of sides)band(m.fascia,d,.172,3.428,s+q*1.492-.008,s+q*1.492+.008,.086);
    grate(k,p,d,s,.667,.49,.897);
    rail(m.silver,d,1.213,s-1.478,s+1.478,.064,.076,.128);
   }
  }
  for(const s of [a+.344,b-.646]){
   socket(k,d*(w-.124),t+1.39,s,d);
   tube(d*(w-.085),t+1.505,s,d*(w-.085),y-.973,s,.016,m.dull);
  }
 }
}

function orient(k,p,P){
 const {m,box,tube,beam}=k,{w,a,b,t,h,y,L,roof,skin,band,rail}=P;
 const r=x=>y-.943*Math.abs(x/w);
 const cuts=span(2.58,a,b),edge=r(w)-t;
 // Thin gray canopy deck, steel ridge and a thin translucent clerestory
 // right under the gable. Leave the low street-facing panes truly clear.
 for(const d of sides){
  const [l,u]=d<0?[-w,0]:[0,w];
  roof(m.cladding,l,u,r(l),r(u));
  for(let j=1;j<19;j++){
   const x=d*w*j/19;
   tube(x,r(x)-.027,a,x,r(x)-.027,b,.018,m.fascia);
  }
  box(d*w*.072,y-.114,(a+b)/2,w*.084,.041,L,m.sidelight);
  skin(m.concrete,d,a,b,0,.273);
  skin(m.cladding,d,a,b,3.629,edge);
  windowCut(k,P,d,a,b,.27,3.623,[.982,2.285,3.148],m.fascia);
  curb(k,P,d,m.concrete);
  for(const s of cuts){
   const x=d*(w-.227);
   tube(x,t+.12,s,x,r(x)-.161,s,.154,m.silver);
   tube(x,t+.023,s,x,t+.389,s,.187,m.concrete);
   tube(x,t+.388,s,x,t+.432,s,.163,m.ink);
   tube(x,r(x)-.383,s,x,r(x)-.212,s,.181,m.fascia);
   beam(x,r(x)-.365,s,d*(w-.923),r(x)-.585,s,.135,.102,m.pale);
   box(x,t+3.284,s,.276,.266,.291,m.fascia);
  }
  for(let j=1;j<cuts.length;j++){
   const s=mix(cuts[j-1],cuts[j],.49),x=d*w*.397;
   strip(k,x,r(x)-.541,s,cuts[j]-cuts[j-1]-.112,{wide:.196});
   for(const q of sides)holder(k,x,r(x)-.541,s+q*.531,.481);
   if(j%2===1)ventilation(k,d*w*.761,r(w*.761)-.135,s,.623,.58);
  }
  for(const i of [0,1,2]){
   const x=d*(w*.764+i*.138),z=r(x)-.2-i*.077;
   tube(x,z,a,x,z,b,.025-i*.004,i===1?m.lead:m.silver);
   for(const s of cuts)box(x,z+.073,s,.054,.166,.039,m.dull);
  }
 }
 for(const s of cuts){
  const bottom=y-1.281,n=8;
  box(0,bottom,s,2*w,.141,.173,m.pale);
  box(0,bottom-.078,s,2*w,.046,.209,m.fascia);
  for(let j=0;j<n;j++){
   const l=mix(-w,w,j/n),u=mix(-w,w,(j+1)/n);
   beam(l,j%2?r(l)-.099:bottom,s,u,j%2?bottom:r(u)-.099,s,.055,.052,m.pale);
   beam(l,r(l)-.103,s,u,r(u)-.103,s,.122,.175,m.pale);
  }
 }
 for(const s of [a+2.81,p.gate+.35,b-1.029]){
  // Utility-carrier cross members under the taller trusses.
  box(0,t+2.982,s,2*w,.193,.281,m.fascia);
  box(0,t+2.873,s,2*w,.05,.191,m.pale);
  for(const d of sides)strip(k,d*w*.59,t+2.835,s,.46,{wide:.143,parallel:true});
 }
}

function airport(k,p,P){
 const {m,box,tube,beam,dot}=k,{w,a,b,t,h,y,L,roof,skin,band,rail,brace}=P;
 const ridge=-w*.265,eave=y-1.04,truss=y-1.56,xmid=-w*.04;
 const roofY=x=>x<ridge?mix(eave,y,(x+w)/(ridge+w)):mix(y,eave,(x-ridge)/(w-ridge));
 const cuts=span(2.74,a,b),skyl=[-w*.68,w*.36];
 for(const [start,end] of [[-w,skyl[0]],[skyl[0],ridge],[ridge,skyl[1]],[skyl[1],w]]){
  const windows=start>=skyl[0]&&end<=skyl[1];
  roof(windows?m.sidelight:m.cladding,start,end,roofY(start),roofY(end));
  for(const x of span(windows?.74:.52,start,end)){
   const y=roofY(x)-.061;
   box(x,y,(a+b)/2,windows?.071:.048,.095,L,windows?m.silver:m.fascia);
  }
 }
 // Larger blue tubular space frame, squared window walls, and a glazed
 // three-dimensional elevator frame, structurally unlike Orient Heights.
 for(const s of cuts){
  tube(-w,truss,s,w,truss,s,.092,m.blue);
  tube(0,truss-.347,s,w,truss-.347,s,.056,m.blue);
  tube(-w,truss-.347,s,0,truss-.347,s,.056,m.blue);
  const n=12;
  for(let j=0;j<n;j++){
   const l=mix(-w,w,j/n),u=mix(-w,w,(j+1)/n);
   tube(l,roofY(l)-.111,s,u,roofY(u)-.111,s,.071,m.blue);
   tube(l,j%2?roofY(l)-.113:truss,s,u,j%2?truss:roofY(u)-.113,s,.043,m.blue);
   if(j%3===0)dot(l,truss,s,.098,.098,.098,m.blue);
  }
  for(const d of sides){
   const x=d*(w-.198),y=roofY(x);
   tube(x,t+.071,s,x,y-.06,s,.15,m.blue);
   tube(x,t+.027,s,x,t+.258,s,.176,m.silver);
   tube(x,t+.22,s,x,t+.275,s,.165,m.blue);
   box(x,truss,s,.377,.298,.288,m.blue);
   for(const q of sides)dot(x-d*.198,truss+q*.088,s,.014,.019,.019,m.silver);
  }
 }
 const tower=cuts[Math.min(2,cuts.length-2)],towerEnd=cuts[Math.min(3,cuts.length-1)];
 for(const d of sides){
  const height=eave-t;
  skin(d<0?m.step:m.brick,d,a,b,0,.403);
  windowCut(k,P,d,a,b,.405,height,[1.625,2.882,4.129,5.408],m.fascia);
  curb(k,P,d,d<0?m.concrete:m.brick);
  for(let j=1;j<cuts.length;j++){
   const s=cuts[j-1],z=cuts[j],mid=(s+z)/2;
   if(j%2===0){
    const x=d*(w-.165);
    tube(x,t+height-.104,s+.16,x,t+height-.104,z-.142,.062,m.silver);
    tube(x,t+height-.21,s+.169,x,t+height-.21,z-.145,.019,m.dull);
   }
   if(d>0&&((j===1)||(j===cuts.length-1))){
    band(m.brick,d,.394,2.917,s+.163,z-.166,.146);
    band(m.silver,d,.394,2.374,s+.290,z-.286,.188,.69);
    band(m.pale,d,2.855,2.973,s+.159,z-.159,.231);
    rail(m.lead,d,.882,s+.306,z-.306,.033,.059,.191);
    grate(k,p,d,mid,2.501,.197,1.171,'silver');
   }
  }
  for(const s of [a+.729,b-.66]){
   const x=d*(w-.200);
   box(x,t+.789,s,.222,.393,.356,m.fascia);
   socket(k,x-d*.12,t+.912,s,d,1);
   tube(x,t+.989,s,x,t+2.468,s,.019,m.lead);
   for(const j of [1.238,1.786,2.359])tube(x,t+j,s,x,t+j+.044,s,.029,m.silver);
  }
 }
 // In the airport hub the tall steel lift tower frames the concourse.
 // Shrink it to the side-wall allowance so station navigation is unchanged.
 const d=1,x=w-.261;
 for(const s of [tower+.192,towerEnd-.192]){
  box(x,t+h*.422,s,.285,h*.817,.212,m.blue,null,1.39);
  box(x-.151,t+h*.422,s,.029,h*.817,.237,m.fascia);
 }
 for(let j=0;j<3;j++){
  const lo=.495+j*2.003,hi=lo+2.003,s=tower+.223,z=towerEnd-.223;
  brace(m.blue,d,s,z,lo,hi,.156,.157,.242);
  brace(m.blue,d,s,z,hi,lo,.156,.157,.242);
  rail(m.blue,d,lo,s-.065,z+.068,.143,.203,.237);
  rail(m.blue,d,hi,s-.065,z+.068,.142,.203,.237);
  for(const v of [s,z]){
   box(x-.074,t+hi,v,.19,.24,.249,m.blue);
   for(const q of sides)dot(x-.176,t+hi+q*.07,v,.019,.013,.016,m.silver);
  }
 }
 // A short deep, curved-edge mezzanine parapet hovers far above the
 // threshold rather than competing with its wayfinding and fare gates.
 for(const s of [a+.49,b-2.259]){
  box(xmid,t+4.518,s,2*w,.283,.232,m.fascia);
  tube(-w,t+4.652,s-.114,w,t+4.652,s-.114,.061,m.silver);
  tube(-w,t+4.365,s-.102,w,t+4.365,s-.102,.039,m.dull);
  for(const d of sides)strip(k,d*w*.51,t+4.335,s,1.431,{parallel:true,cool:true,wide:.126});
 }
 for(const s of cuts.slice(1,-1)){
  for(const d of sides){
   const x=d*w*.44,top=roofY(x);
   tube(x,truss-.751,s,x,truss-.397,s,.02,m.dull);
   tube(x,truss-.835,s,x,truss-.752,s,.123,m.fascia);
   drum(k,x,truss-.837,s,.152,true);
   ventilation(k,d*w*.846,top-.14,s+.801,.523,.392);
  }
 }
}

const rooms={wondl:wonderland,rbmnl:revere,bmmnl:beachmont,sdmnl:suffolk,wimnl:woodIsland,orhte:orient,aport:airport};
export function coastRoom(k,p){
 if(!p.paid||!Object.hasOwn(rooms,p.id))return false;
 if(!p.glass)k.m.sidelight.vertexColors=true;
 const P=shell(k,p);
 rooms[p.id](k,p,P);
 stairBack(k,p,P);
 inlays(k,p);
 return true;
}
