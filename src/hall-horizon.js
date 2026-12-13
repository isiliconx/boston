// Cambridge/Somerville and the more recent glazed or street-level entries.
// The glazing is not generic: a site below a railway deck (Wollaston) or
// below a shopping arcade (Prudential) should not look onto a sidewalk.
const shapes={
 alfcl:{height:4.73,room:6.38,base:'brick',wall:'step',top:'paint',beam:'paint',stripe:'red',light:0xfff4e7},
 davis:{height:3.51,room:5.91,base:'brick',wall:'step',top:'paint',beam:'paint',stripe:'redDark',sky:0xf0f3fd,light:0xe9f2ff},
 portr:{height:6.33,room:6.38,base:'brick',wall:'step',top:'soot',beam:'lead',stripe:'sienna',rail:'metal',sky:0xe5eeff,skyGain:1.08,light:0xffebce},
 chmnl:{height:5.72,room:5.41,wall:'cladding',top:'step',beam:'metal',base:'blackTile',stripe:'red',light:0xf6f9fd},
 wlsta:{height:3.87,room:5.91,glass:false,base:'slate',wall:'porcelain',top:'paint',beam:'pale',stripe:'cladding',sky:0xf5f6ff,skyGain:1.28,light:0xf4f9ff},
 asmnl:{height:6.66,room:6.41,wall:'porcelain',base:'slate',top:'step',beam:'lead',stripe:'redDark',sky:0xebf4ff},
 astao:{height:5.03,room:4.94,wall:'cladding',base:'slate',top:'step',beam:'pale',stripe:'ochre',sky:0xe9f5ff,light:0xfff3d7},
 prmnl:{height:3.2,room:4.17,glass:false,base:'greenTile',wall:'ivory',top:'offWhite',beam:'paint',stripe:'green',sky:0xf5f6ff,light:0xe6f4ff,skyGain:1.17}
};
export const horizonTheme=id=>Object.hasOwn(shapes,id)?shapes[id]:undefined;
const sides=[-1,1],at=(a,b,u)=>a+(b-a)*u;
function dims(p){
 const {top:t,room:w,roomHeight:h,hall:a,rear:b,gate:g}=p;
 return {w,a,b,g,t,h,y:t+h,z:(a+b)*.5,L:b-a};
}
function linear(k,x,y,s,len,wide=.21,mat=k.m.tubeCool){
 const {m,box}=k;
 box(x,y,s,wide+.064,.096,len+.046,m.lead);
 box(x,y-.053,s,wide,.032,len,m.steam);
 for(const d of sides)box(x+d*wide*.222,y-.074,s,wide*.386,.029,len-.044,mat);
 for(const d of sides)box(x,y-.068,s+d*(len/2-.015),wide+.014,.052,.032,m.silver);
}
function pendant(k,x,y,s,roof,r=.181,sphere=false,warm=false){
 const {tube,m,dot}=k;
 tube(x,y+.21,s,x,roof,s,.013,m.lead);
 tube(x,roof-.087,s,x,roof,s,.072,m.dull);
 tube(x,y+.121,s,x,y+.244,s,r*.421,m.lead);
 if(sphere){
  dot(x,y-.037,s,r,r,r,warm?m.bulb:m.tubeCool);
  tube(x,y-.067,s,x,y-.045,s,r*1.015,m.dull);
 }else{
  for(let i=0;i<5;i++)tube(x,y-.05+i*.041,s,x,y-.008+i*.041,s,r*(1-.115*i),m.silver);
  tube(x,y-.085,s,x,y-.051,s,r*1.012,m.dull);
  tube(x,y-.095,s,x,y-.086,s,r*.886,warm?m.bulb:m.tubeCool);
 }
}
function post(k,x,s,t,y,mat,r=.18){
 const {tube,m}=k;
 tube(x,t,s,x,y,s,r,mat);
 tube(x,t,s,x,t+.132,s,r+.029,m.dull);
 for(const v of [.144,y-t-.19])tube(x,t+v,s,x,t+v+.023,s,r+.007,m.metal);
}
function formwork(k,r,d,{top=r.h,bottom=0,pitch=1.45,form=k.m.step,inset=.01,grade=1}={}){
 const {m,wall,box,dot}=k,{a,b,w,t,L}=r;
 const n=Math.round(L/pitch),x=d*(w-inset),rows=Math.max(1,Math.round((top-bottom)/1.614));
 for(let j=0;j<n;j++){
  const lo=at(a,b,j/n),hi=lo+L/n;
  for(let i=0;i<rows;i++){
   const v=at(bottom,top,i/rows),u=at(bottom,top,(i+1)/rows);
   const tint=(.935+.058*Math.cos(j*1.967+i*.88))*grade;
   wall(form,x,lo,hi,t,t,v,u,[tint*.93,tint*.95,tint,tint*.996]);
   if(i)box(x,t+v,(lo+hi)/2,.019,.014,hi-lo,m.runner);
   if(k.quality!=='low'||(i+j)%2===0)for(const s of [lo+.128,hi-.128]){
    for(const h of [v+.179,u-.179])dot(x-d*.007,t+h,s,.007,.014,.014,m.runner);
   }
  }
  box(x,t+(top+bottom)*.5,lo,.021,top-bottom,.009,m.runner);
 }
}
function northwest(k,p,c,o){
 const r=dims(p),{w,a,b,g,t,h,y,z,L}=r,{box,wall,horizontal,beam,tube,m}=k;
 const davis=p.id==='davis',russell=o.entrance?.id?.includes('russell');
 const n=Math.ceil(L/(davis?2.31:2.49));
 horizontal(davis?m.ceiling:m.soot,a,b,-w,w,y);
 for(const d of sides){
  formwork(k,r,d,{pitch:davis?1.36:1.7,bottom:davis?1.861:.74,form:davis?m.sand:m.step});
  wall(davis?m.brick:m.sienna,d*w,a,b,t,t,0,davis?1.86:.74);
  for(const v of [.138,davis?1.74:.787])box(d*(w-.028),t+v,z,.045,.073,L,m.blackSteel);
  if(!davis)for(let j=0;j<4;j++){
   const v=t+.897+j*.155;
   tube(d*(w-.086),v,a,d*(w-.086),v,b,.026,m.silver);
  }
  for(let j=0;j<n;j++){
   const s=a+L*(j+.16)/n;
   if(davis){
    // Broad galvanized jambs and stainless upper return, rather than the
    // earlier cylindrical columns carrying every Red Line lobby.
    if(s>g-5.36&&s<g-.88)continue;
    box(d*(w-.133),t+h*.5,s,.218,h,.397,m.cladding);
    box(d*(w-.261),t+1.55,s,.047,.194,.403,m.red);
   }else{
    box(d*(w-.169),t+h*.5,s,.315,h,.413,m.step);
    beam(d*(w-.14),y-1.573,s,d*(w-1.673),y-.174,s,.21,.13,m.concrete);
   }
  }
 }
 if(davis){
  // Two different brick bonds at the paid threshold. The inset is not an
  // obstruction; the floor below remains continuous.
  horizontal(m.pewter,g-1.372,b,-w+.46,w-.46,t+.0015);
  for(let j=0;j<=n;j++){
   const s=a+L*j/n;
   box(0,y-.27,s,2*w,.54,.323,m.paint);
   box(0,y-.496,s,2*w,.035,.35,m.steam);
   if(j===n)continue;
   for(const x of [-w*.67,0,w*.67]){
    const l=L/n;
    linear(k,x,y-.603,s+l*.5,l-.021,.295);
    for(const d of sides)tube(x+.12*d,y-.552,s+.135,x+.12*d,y-.438,s+.135,.014,m.dull);
   }
  }
  for(let j=0;j<4;j++)tube(w-.192,y-.317-j*.056,a,w-.192,y-.317-j*.056,b,.022,m.dull);
 }else{
  // Long red cable ladders and lamps hang below the cast deck. Russell
  // Field has an extra strip of daylight over the entrance.
  for(let i=0;i<=n;i++){
   const s=a+L*i/n;
   box(0,y-.248,s,2*w,.495,.68,m.concrete);
   if(i===n)break;
   for(const d of sides){
    const x=d*w*.633;
    for(const side of sides){
     const u=x+side*.43;
     box(u,y-.861,s+.5*L/n,.063,.12,L/n,m.vermilion);
     tube(u,y-.82,s+.11,u,y-.499,s+.11,.022,m.dull);
    }
    for(let u=0;u<8;u++)box(x,y-.849,s+(u+.5)*L/(8*n),.856,.061,.043,m.metal);
    linear(k,x,y-.99,s+.5*L/n,L/n-.116,.463);
   }
   if(russell&&i>n-4){
    box(0,y-.022,s+L/(2*n),3.55,.021,L/n-.722,m.sidelight);
    for(let j=-2;j<=2;j++)box(j*.59,y-.06,s+L/(2*n),.045,.076,L/n-.706,m.pale);
   }
  }
  const spanX=w*.45;
  for(const d of sides){
   beam(-spanX*d,y-.31,a+.42,spanX*d,y-.31,b-.44,.059,.057,m.lead);
   tube(d*.36,y-.061,a,d*.36,y-.061,b,.064,m.lead);
  }
 }
}

// A stepped optical screen follows the long incline. The plays of blue,
// warm metal and white are original shapes, not a copy of the station art.
function longShaft(k,p){
 const {m,wall,beam,box,tube}=k,{half:w,ceiling:h}=p;
 const edge=p.pieces.find(piece=>Math.abs(piece.edge?.stairCount||0)>=100)?.edge;
 if(!edge)return;
 let panel=0;
 for(const q of p.pieces){
  if(q.edge!==edge)continue;
  const {s0:a,s1:b,y0:y,y1:z}=q,n=Math.max(2,Math.round((b-a)/.41));
  {
   const d=1;
   const x=d*(w-.02);
   wall(m.soot,x,a,b,y,z,.97,h);
   for(const v of [1.009,1.16,h-.116])
    beam(x-d*.049,y+v,a,x-d*.049,z+v,b,.065,.051,m.blackSteel);
  }
  for(let j=0;j<n;j++,panel++){
   const s=at(a,b,(j+.5)/n),v=at(y,z,(j+.5)/n),x=w-.076;
   const u=panel*.43;
   box(x,v+h*.5+.478,s,.099,h-1.083,.067,m.blackSteel);
   box(x-.051,v+h*.5+.478,s,.019,h-1.077,.019,m.nosing);
   const dotHeight=v+1.465+.16*Math.sin(u);
   for(const row of [0,.876,1.726]){
    const y0=dotHeight+row;
    tube(x-.059,y0,s,x-.024,y0,s,.026,m.nosing);
   }
  }
 }
}

function porter(k,p){
 const {w,a,b,g,t,h,y,z,L}=dims(p);
 const {m,box,beam,tube,wall,horizontal,plate,decal}=k;
 longShaft(k,p);
 const jamb=w*.115;
 horizontal(m.step,a,b,jamb,w,y);
 // An off-axis glazed laylight lights the top landing, in contrast to the
 // low striped shaft. The real escalators beyond the pay gates aren't part
 // of this walk. Retain the shallow glass roof over their direction.
 horizontal(m.sidelight,a,b,-w,jamb,y);
 for(const d of sides)formwork(k,dims(p),d,{pitch:1.752,form:m.step,inset:.008,grade:1.14});
 for(let j=0;j<=9;j++){
  const s=a+L*j/9,l=L/9;
  box((jamb+w)*.5,y-.327,s,w-jamb,.654,.372,m.step);
  box(.5*(jamb-w),y-.146,s,w+jamb,.286,.11,m.steam);
  if(j===9)continue;
  for(const x of [w*.31,w*.762])linear(k,x,y-.331,s+.5*l,l-.67,.196);
  beam(-w+.141,y-.19,s,jamb,y-.19,s+l,.071,.074,m.pale);
  beam(-w+.141,y-.221,s+l,jamb,y-.221,s,.05,.063,m.lead);
  for(const d of sides){
   if(j%3)continue;
   const x=d*(w-.105);
   box(x,t+3.756,s+.5*l,.179,.28,.797,m.blackSteel);
   box(x-d*.107,t+3.677,s+.5*l,.055,.109,.745,m.tubeCool);
  }
 }
 for(const f of [0,.333,.667,1]){
  const x=at(-w,jamb,f);
  box(x,y-.147,z,.127,.281,L,m.pale);
 }
 box(jamb,y-.534,z,.57,1.062,L,m.step);
 for(const x of [jamb-.167,jamb+.167]){
  for(let j=0;j<6;j++)linear(k,x,y-1.105,a+L*(j+.5)/6,L/6-.266,.045);
 }
 for(const d of sides){
  const x=d*(w-.106);
  for(const h0 of [2.873,2.944,3.015,3.17])tube(x,t+h0,a,x,t+h0,b,.022,m.dull);
  for(let j=1;j<8;j++){
   const s=a+L*j/8;
   tube(x,t+2.776,s,x,t+3.224,s,.027,m.ink);
  }
 }
 // Cast panels behind the barrier, framed by the real outlet's route
 // display and the ticket machines that the player cannot walk through.
 const flag=decal('porter-fabric',684,360,({fill,ctx})=>{
  for(let j=0;j<13;j++)fill(j%2?'#e5e2da':'#8c2930',0,j*360/13,684,360/13+1);
  fill('#253a56',0,0,273,194);
  for(let j=0;j<9;j++)for(let i=0;i<6-j%2;i++){
   const x=273*(2*i+1+j%2)/12,y=194*(j+1)/10;
   ctx.fillStyle='#e8e6dc';ctx.beginPath();
   for(let l=0;l<10;l++){
    const r=l%2?2.04:5.46;
    ctx.lineTo(x+Math.sin(l*Math.PI/5)*r,y-Math.cos(l*Math.PI/5)*r);
   }
   ctx.fill();
  }
 });
 box(0,t+4.13,b-.044,2.524,1.361,.072,m.ink);
 plate(0,t+4.13,b-.081,2.486,1.308,flag);
 for(let j=0;j<=8;j++)box(at(-w,w,j/8),t+4.45,b-.013,.018,3.675,.023,m.runner);
 for(let j=0;j<2;j++)box(0,t+3+.94*j,b-.012,2*w,.013,.022,m.runner);
}

function curtain(k,r,d,start,end,{pitch=1.3,sill=.16,head=r.h,trim=k.m.pale,lean=0,cross=false,transom=2.18}={}){
 const {w,t}=r,{m,box,wall,beam,quad}=k;
 const n=Math.ceil((end-start)/pitch),x=d*(w-.058);
 if(sill>.02)wall(m.step,x,start,end,t,t,-.075,sill);
 quad(m.sidelight,[[x,t+sill,start],[x,t+sill,end],[x+lean*d,t+head,end],[x+lean*d,t+head,start]],
  [[0,sill],[end-start,sill],[end-start,head],[0,head]]);
 for(const h of [sill,transom,head-.083]){
  const xs=x+d*lean*(h-sill)/(head-sill);
  box(xs,t+h,(start+end)*.5,.115,.076,end-start,trim);
 }
 for(let j=0;j<=n;j++){
  const s=at(start,end,j/n);
  beam(x,t+sill,s,x+lean*d,t+head,s,.103,.087,trim);
  beam(x-.05*d,t+sill,s,x+lean*d-.05*d,t+head,s,.018,.021,m.blackSteel);
  if(j<n&&cross&&j%3===1){
   const e=at(start,end,(j+1)/n);
   beam(x-d*.127,t+sill,s,x+lean*d-d*.127,t+head,e,.026,.032,m.dull);
   beam(x-d*.127,t+sill,e,x+lean*d-d*.127,t+head,s,.026,.032,m.dull);
  }
 }
}

function charles(k,p){
 const r=dims(p),{a,b,L,z,w,g,t,h,y}=r;
 const {m,box,beam,wall,horizontal,tube}=k;
 horizontal(m.sand,a,b,-w,w,y);
 for(const d of sides){
  curtain(k,r,d,a,b,{pitch:1.17,head:h-.126,trim:m.silver,lean:.276,transom:2.538});
  box(d*(w-.051),t+2.46,z,.098,.298,L,m.cladding);
  box(d*(w-.103),t+2.44,z,.018,.126,L,m.vermilion);
  for(let j=0;j<=4;j++){
   const s=at(a,b,j/4);
   if(s<g-1&&s>g-5.6)continue;
   post(k,d*(w-.188),s,t,y-.163,m.metal,.143);
  }
 }
 // The station has a bowed, outward-leaning end. The doors themselves
 // stay in a conventional, flat mullion frame. The transom flares over it.
 const xs=16;
 const edge=i=>[-w+i*2*w/xs,b+.05+.81*Math.sin(Math.PI*i/xs)];
 for(let i=0;i<xs;i++){
  const [x,s]=edge(i),[u,e]=edge(i+1);
  for(const v of [t+2.376,t+2.741,y-.127])beam(x,v,s,u,v,e,.122,.116,m.fascia);
  if(i%2===0)beam(x,t+2.74,s,x,y-.127,s,.079,.088,m.metal);
 }
 for(let i=0;i<=5;i++){
  const s=at(a,b,i/5);
  for(const y0 of [.083,.37])box(0,y-y0,s,2*w,.047,.267,m.blackSteel);
  box(0,y-.211,s,2*w,.268,.054,m.lead);
  for(const d of sides){
   const x=d*w*.53;
   if(i<5)pendant(k,x,y-1.101,s+.5*L/5,y-.07,.175,true);
   if(i===0||i===5)continue;
   const x0=d*w;
   beam(x0,y-.901,s,x0-1.041*d,y-.123,s,.081,.101,m.dull);
  }
 }
 for(const x of [-w*.684,0,w*.684]){
  box(x,y-.51,z,.119,.237,L,m.lead);
  tube(x+.11,y-.55,a,x+.11,y-.55,b,.032,m.dull);
 }
}

function ash(k,p,c,o){
 const r=dims(p),{a,b,L,z,w,g,t,h,y}=r;
 const {m,box,beam,tube,wall,horizontal,quad}=k;
 const north=o.entrance?.id==='door-asmnl-peabody';
 const slope=north?.307:.193;
 const rake=(u,v)=>y-slope*(v-a)+.021*u;
 // The high north end is a folded canopy of exposed charcoal steel and
 // river-blue glazing. The busway approach has more solid soffit overhead.
 horizontal(m.ceiling,a,a+.41*L,-w,w,y);
 for(const d of sides){
  curtain(k,r,d,a,b,{pitch:1.44,head:h,trim:m.lead,cross:true});
  for(let i=0;i<5;i++){
   const s=at(a,b,(i+.2)/5);
   if(s>g-5.5&&s<g-.98)continue;
   post(k,d*(w-.214),s,t,y-.036,m.concrete,.179);
  }
 }
 const start=a+.41*L,pitch=(b-start)/10;
 const height=(x,s)=>rake(x*.3,s-start+a);
 for(let i=0;i<10;i++){
  const low=start+pitch*i,high=low+pitch;
  const u=height(-w,low),v=height(w,low),l=height(w,high),h=height(-w,high);
  quad(north||i%4===0?m.sidelight:m.cladding,[[-w,u,low],[w,v,low],[w,l,high],[-w,h,high]],
    [[-w,low],[w,low],[w,high],[-w,high]]);
  beam(-w,u,low,w,v,low,.025,.08,m.lead);
  if(i%2===0)beam(-w,u-.19,low,w,v-.19,low,.139,.082,m.lead);
 }
 for(const j of [-2,-1,0,1,2]){
  const x=j*w*.42,s=height(x,start),e=height(x,b);
  beam(x,s-.08,start,x,e-.08,b,.096,.14,m.blackSteel);
 }
 for(let j=0;j<3;j++){
  const s=a+.132+L*j*.172;
  box(0,y-.304,s,2*w,.598,.161,m.lead);
  box(0,y-.616,s,2*w,.055,.298,m.blackSteel);
  for(const d of sides){
   pendant(k,d*w*.555,y-1.71,s,y-.585,.218,false);
   tube(d*w*.461,y-.214,a,d*w*.461,y-.214,start,.067,m.steam);
  }
 }
 // Lift the lowest chord above the doorway and hanging names. The
 // diagonals remain wholly outside the walking envelope.
 const cy=height(0,b)-.295;
 for(const d of sides){
  const x=d*(w-.072);
  beam(x,y-.336,a+.316*L,x,cy,b,.147,.199,m.ink);
  beam(x,cy,a+.314*L,x,cy,b,.242,.161,m.lead);
  for(let i=0;i<8;i++){
   const u=at(a+.316*L,b,i/8),v=at(a+.316*L,b,(i+1)/8);
   beam(x,i%2?cy:height(x,Math.max(start,u))-.29,u,x,i%2?height(x,Math.max(start,v))-.29:cy,v,.084,.089,m.lead);
  }
 }
}
function assembly(k,p,c,o){
 const r=dims(p),{w,a,b,z,L,t,h,g,y}=r;
 const {m,box,beam,tube,wall,horizontal}=k;
 const trim=o.entrance?.id==='door-astao-foley'?m.steam:m.pale;
 horizontal(m.paint,a,b,-w,w,y);
 for(let j=0;j<59;j++){
  const s=a+L*j/59;
  box(0,y-.048,s,2*w,.087,.041,m.steam);
 }
 for(const d of sides){
  curtain(k,r,d,a,b,{pitch:1.66,head:h-.723,trim,sill:.22,transom:2.44});
  const x=d*(w-.054);
  wall(m.lead,x,a,b,t,t,h-.724,h);
  for(let i=0;i<9;i++)box(x-.072*d,y-.083-i*.075,z,.088,.036,L,m.fascia);
  tube(d*(w-.573),y-.485,a,d*(w-.573),y-.485,b,.146,m.pale);
  for(const delta of [.119,.213,.305,.394]){
   tube(d*(w*.264+delta),y-.168,a,d*(w*.264+delta),y-.168,b,.02,m.pale);
  }
 }
 for(let i=0;i<6;i++){
  const s=a+L*(i+.12)/6;
  box(0,y-.211,s,2*w,.319,.103,trim);
  box(0,y-.374,s,2*w,.042,.214,m.steam);
  for(const d of sides){
   const x=d*(w-.573);
   tube(x,y-.415,s+.02,x,y-.415,s+.073,.167,m.metal);
   pendant(k,d*w*.554,y-1.39,s,y-.365,.197,false,true);
   if(s<g-5.39||s>g+.34)box(d*(w-.127),t+h*.5,s,.174,h,.192,trim);
  }
 }
 // Noninteractive green rear screen. Narrow panels frame the door glazing
 // without painting a fake elevator or closing sight of the real street.
 for(const d of sides){
  const x=d*(w-.99),b0=b-.031;
  box(x,t+h-.949,b0,1.785,1.727,.046,m.green);
  for(let j=0;j<5;j++)box(x-.71+j*.355,t+h-.945,b0-.031,.011,1.746,.009,m.steam);
  for(let j=0;j<6;j++)box(x,t+h-.184-j*.286,b0-.038,1.778,.007,.011,m.steam);
 }
}
function wollaston(k,p){
 const r=dims(p),{a,b,z,L,t,h,w,y,g}=r;
 const {m,box,wall,horizontal,tube}=k;
 horizontal(m.ceiling,a,b,-w,w,y);
 for(const d of sides){
  wall(m.cladding,d*w,a,b,t,t,0,h);
  for(let j=0;j<14;j++){
   const s=a+L*j/14;
   box(d*(w-.036),t+1.334,s,.021,2.701,.019,m.steam);
   if(s>g-5.5&&s<g-.95)continue;
   if(j%4===0)box(d*(w-.112),t+h*.5,s,.21,h,.41,m.pale);
  }
  // Strip daylight, but no fictitious eye-level view across Beale Street:
  // the upper transfer deck is carried above this concourse.
  box(d*(w-.073),y-.728,z,.053,.699,L-.19,m.sidelight);
  for(const v of [.348,1.095])box(d*(w-.079),y-v,z,.099,.112,L,m.dull);
  for(let j=0;j<12;j++)box(d*(w-.08),y-.726,a+L*j/12,.088,.643,.045,m.steam);
  for(let j=0;j<4;j++){
   const x=d*(w*.373+.076*j);
   tube(x,y-.478,a,x,y-.478,b,.031,m.lead);
  }
 }
 for(let i=0;i<=6;i++){
  const s=a+i*L/6;
  box(0,y-.168,s,2*w,.34,.566,m.paint);
  box(0,y-.351,s,w*2,.022,.566,m.steam);
  if(i<6)for(const d of sides){
   pendant(k,d*w*.527,y-.936,s+.5*L/6,y-.044,.188);
   if(i%2===0)linear(k,d*w*.804,y-.168,s+.5*L/6,L/6-.64,.181);
  }
 }
 // Blue-grey ticket office window over the back stagger, well beyond the
 // paid limit, with closely fitted silver louvers under the deck.
 for(let i=0;i<9;i++){
  const x=w-1.42+.201*i;
  box(x,t+2.777,b-.1,.147,.943,.087,m.lead);
  box(x+.082,t+2.777,b-.137,.028,.956,.022,m.metal);
 }
}
function prudential(k,p){
 const r=dims(p),{a,b,g,w,h,t,y,z,L}=r;
 const {m,box,wall,horizontal,tube,plate,decal}=k;
 horizontal(m.paint,a,b,-w,w,y);
 for(const d of sides){
  const x=d*(w-.021);
  wall(m.ivory,x,a,b,t,t,0,h);
  box(x,t+.11,z,.056,.209,L,m.pale);
  for(let i=0;i<5;i++){
   const s=a+(i+.29)*L/5;
   if(s>g-5.57&&s<g-.796)continue;
   box(d*(w-.163),t+h*.5,s,.279,h,.561,m.offWhite);
   box(d*(w-.163),t+.115,s,.302,.227,.591,m.steam);
  }
  for(let i=0;i<6;i++){
   const s=a+(i+.5)*L/6;
   box(0,y-.016,s-L*.5/6,2*w,.018,.021,m.steam);
   linear(k,d*w*.597,y-.055,s,1.13,.341);
  }
 }
 const rack=-w+.124,s=a+1.592;
 box(rack,t+1.818,s,.115,.991,.534,m.dull);
 for(const j of [-1,1])tube(rack+.071,t+1.249,s+j*.139,rack+.071,y,s+j*.139,.025,m.pipe);
 // A green pier and low cove point toward the subway-to-mall passage behind
 // the fare boundary. Its bright band is not a marker for a playable exit.
 const x=w-1.102;
 box(x,t+1.412,b-.633,.591,2.824,.67,m.green);
 box(x,t+2.91,b-.633,1.277,.196,1.292,m.tubeCool);
 box(x,t+3.044,b-.633,1.382,.082,1.379,m.paint);
 const tile=decal('huntington-pier',181,226,({fill,label})=>{
  fill('#ecede7',0,0,181,226);fill('#126846',0,0,181,41);label('HUNTINGTON',91,96,24,'#24242a',159);
  label('AVENUE',91,124,24,'#24242a',159);
 });
 plate(x,t+1.602,b-.97,.295,.369,tile);
}
const sites={alfcl:northwest,davis:northwest,portr:porter,chmnl:charles,asmnl:ash,astao:assembly,wlsta:wollaston,prmnl:prudential};
export function horizonRoom(k,p,c,o){
 if(!Object.hasOwn(sites,p.id))return false;
 sites[p.id](k,p,c,o);return true;
}
