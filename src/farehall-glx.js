// Green Line Extension. The rider stops inside the signed line; no fake
// fare-barrier bank. Change of elevation comes from the station pathways.
const sides=[-1,1];
const ink='#1b2424',white='#e1e4db';
function fence(k,x,t,a,b,height,opaque){
 const {m,plate,box,tube,decal}=k;
 const screen=decal('cyclone',352,352,({ctx,w,h})=>{
  ctx.lineWidth=1.21;ctx.strokeStyle='#333c3e';ctx.beginPath();
  for(let i=-1;i<=33;i++)for(let j=0;j<=23;j++){
   ctx.moveTo(i*11,(j%2)*8+j*16);ctx.lineTo(i*11+5.5,(j%2)*8+j*16+8);
   ctx.lineTo(i*11+11,(j%2)*8+j*16);
  }
  ctx.stroke();
 });
 const n=Math.max(1,Math.ceil((b-a)/1.73));
 for(let i=0;i<=n;i++){
  const s=a+(b-a)*i/n;
  tube(x,t,s,x,t+height,s,.023,m.ink);
  if(!opaque&&i<n)plate(x,t+height*.5,s+(b-a)*.5/n,(b-a)/n,height-.086,screen,-Math.sign(x)*Math.PI/2);
 }
 for(const h of [.054,height-.05])box(x,t+h,(a+b)*.5,.047,.06,b-a,m.ink);
}
function vestibule(k,p){
 const {m,tube,box,beam,wall,plate,tilt}=k;
 const {half:w,top:t,hall,gate,room,ceiling:h,id}=p,lech=id==='lech';
 // Steel ridge beams still step with the stair gradient. The open structure
 // beyond them is distinct from the individual skylit entrance house.
 for(const {s0:a,s1:b,y0:y,y1:z} of p.pieces.slice(0,-1)){
  for(const d of sides){
   const x=d*w;
   beam(x,y+h-.148,a,x,z+h-.148,b,.202,.223,m.lead);
   beam(x,y+h-.301,a,x,z+h-.301,b,.261,.032,m.steam);
   tube(x-d*.114,y+h-.276,a,x-d*.114,z+h-.276,b,.029,m.metal);
   if(lech){
    wall(m.chromeGlass,x,a,b,y,z,1.334,h-.218);
    beam(x,y+1.419,a,x,z+1.419,b,.091,.117,m.steam);
    for(let j=0,n=Math.ceil((b-a)/2.02);j<n;j++){
     const s=a+(b-a)*j/n,v=y+(z-y)*j/n;
     box(x,v+h/2,s,.116,h,.136,m.dull);
     if(v-t>1.11&&j%2===0){
      box(x,v-(v-t)*.5,s,.213,v-t+.132,.282,m.lead);
      box(x,t+.194,s,.359,.385,.431,m.step);
     }
     box(x-d*.049,v+1.85,s,.084,.339,.244,m.lead);
     for(const i of [-1,1])tube(x-d*.058,v+1.816+i*.089,s,x-d*.11,v+1.816+i*.089,s,.022,m.metal);
    }
   }
  }
  // The underside of each tread flight is carried by continuous stringers,
  // not a floating line of triangular risers.
  for(const d of sides)beam(d*(w-.257),y-.197,a,d*(w-.257),z-.197,b,.194,.267,m.lead);
 }
 for(const d of sides){
  const x=d*(room-.178);
  for(const s of [hall+.163,hall+3.719,gate-.227,p.rear-.01]){
   box(x,t+2.465,s,.191,4.93,.254,m.dull);
   box(x,t+.215,s,.435,.43,.498,m.step);
   box(x,t+.442,s,.342,.028,.414,m.metal);
   box(x,t+4.529,s,.325,.204,.362,m.ink);
   for(const z of [-1,1]){
    if(s+z*1.086>p.rear||s+z*1.086<hall)continue;
    beam(x,t+3.237,s,x,t+4.152,s+z*1.086,.143,.174,m.lead);
   }
   plate(x,t+.004,s,.955,.772,m.contact,tilt(-Math.PI/2,0,0));
  }
  tube(x,t+4.056,hall,x,t+4.056,p.rear,.044,m.blackSteel);
  if(lech){
   fence(k,x,t,hall+.21,gate+.232,2.71,false);
   box(x,t+3.306,(hall+gate)*.5,.155,.737,gate-hall+.12,m.ink);
   for(const y of [3.01,3.44,3.664])tube(x-d*.117,t+y,hall,x-d*.117,t+y,gate,.027,m.dull);
  }else fence(k,x,t,hall+.25,gate+.36,1.26,true);
 }
 if(lech){
  for(const side of sides){
   const x=side*2.69;
   box(x,t+1.519,gate-.054,.349,3.036,.329,m.ink);
   box(x,t+.422,gate-.054,.439,.848,.356,m.cladding);
   box(x,t+2.592,gate-.222,.284,.256,.046,m.pale);
  }
  box(0,t+3.122,gate,.933+5.395,.58,.539,m.ink);
  for(let j=0;j<6;j++)box(0,t+2.9+j*.078,gate-.298,6.22,.012,.062,m.lead);
  for(let a=0;a<5;a++){
   const y=t+4.962-a*.152;
   tube(w*.71+a*.094,y,hall,w*.71+a*.094,y,gate+.18,.041,m.ink);
  }
  box(0,t+3.42,hall+.136,2*w+.457,.346,.34,m.steam);
 }
}
function validation(k,p,signs){
 const {m,plate,decal,box,tilt,tube}=k,{top:t,gate,room:w}=p;
 const pay=decal('validation',162,180,({fill,label,ctx})=>{
  fill('#0c1213',0,0,162,180);fill('#136190',11,11,140,158);
  label('Tap',81,36,29,white);label('to ride',81,65,25,white);
  ctx.lineWidth=6;ctx.strokeStyle=white;
  for(let j=1;j<5;j++){ctx.beginPath();ctx.arc(60,115,j*10,-.89,.89);ctx.stroke()}
 });
 const ticket=decal('tickets',424,185,({w,h,fill,label})=>{
  fill('#2d3539',0,0,w,h);label('Tickets',w*.5,58,72,white);
  fill('#efd98b',20,108,w-40,59);label('TAP  •  PAY',w*.5,138,34,ink);
 });
 const view=decal('fare-machine',336,315,({w,h,fill,label})=>{
  fill('#24272a',0,0,w,h);fill('#285363',9,8,w-18,h-18);
  label('Welcome',w*.5,59,49,white);fill('#d6ded6',31,119,w-62,71);
  label('Touch to start',w*.5,155,35,ink);label('Select language',w*.5,245,22,white);
 });
 const s=p.rear-.712;
 for(let i=0;i<2;i++){
  const x=-w+.972+i*.915;
  box(x,t+1.069,s,.851,2.138,.705,m.silver);
  box(x,t+.295,s-.009,.872,.584,.718,m.lead);
  box(x,t+.676,s-.385,.364,.124,.065,m.ink);
  plate(x,t+1.907,s-.357,.80,.35,ticket);
  box(x,t+1.399,s-.366,.652,.527,.059,m.black);
  plate(x,t+1.4,s-.398,.512,.459,view);
  box(x,t+1.04,s-.394,.727,.171,.17,m.dull,tilt(-.198,0,0));
  box(x-.106,t+1.061,s-.479,.331,.083,.14,m.ink);
  box(x+.216,t+1.064,s-.502,.131,.064,.053,m.fire);
  box(x+.223,t+.959,s-.478,.163,.025,.095,m.tar);
  plate(x,t+.003,s,1.056,1.338,m.contact,tilt(-Math.PI/2,0,0));
 }
 const coverX=-w+1.258;
 for(const dx of [-1,1])box(coverX+dx*1.069,t+1.338,s+.357,.128,2.68,.127,m.dull);
 box(coverX,t+2.671,s-.235,2.491,.29,1.376,m.steam,tilt(.071,0,0));
 box(coverX,t+2.503,s-.615,1.858,.044,.14,m.bulb);
 for(let i=0;i<6;i++)box(coverX,t+2.508,s+.318-.116*i,2.433,.072,.044,m.nosing);
 // Narrow contactless reader faces arrivals at the agnostic public portal.
 const x=1.409,z=gate+.492;
 box(x,t+.51,z,.183,1.02,.189,m.dull);
 box(x,t+1.082,z,.276,.395,.214,m.ink,tilt(-.267,0,0));
 plate(x,t+1.107,z+.114,.209,.252,pay,tilt(-.267,Math.PI,0));
 box(x,t+.998,z-.133,.242,.039,.01,m.lead);
 tube(x,t,z,x,t+.148,z,.18,m.blackSteel);
 for(let j=0;j<3;j++){
  const u=-1.68+j*1.673;
  tube(u,t,gate+.28,u,t+.959,gate+.28,.081,m.dull);
  tube(u,t+.83,gate+.28,u,t+.899,gate+.28,.083,m.pale);
 }
 // Mount the line blade on the inbound face of the portal.
 if(p.id==='lech')plate(0,t+3.124,gate+.273,2.989,.429,signs.blade,Math.PI);
}
function bicycleArea(k,p){
 const {m,box,plate,decal,tube}=k,{top:t,gate:s,room:w}=p;
 const x=w-.571;
 for(let j=0;j<4;j++){
  const z=s+.687+.492*j;
  for(const d of sides){
   tube(x+d*.36,t,z,x+d*.36,t+.734,z,.024,m.metal);
   tube(x+d*.36,t+.734,z,x+d*.284,t+.83,z,.024,m.metal);
   box(x+d*.36,t+.009,z,.108,.023,.164,m.dull);
  }
  tube(x-.284,t+.83,z,x+.284,t+.83,z,.024,m.metal);
 }
 const bike=decal('bikes',776,179,({ctx,w,h,label,fill})=>{
  fill('#1a282c',0,0,w,h);label('BIKE STORAGE',w*.64,91,73,white,w*.655);
  ctx.strokeStyle=white;ctx.lineWidth=7;
  for(const a of [51,157]){ctx.beginPath();ctx.arc(a,118,29,0,6.284);ctx.stroke()}
  ctx.beginPath();ctx.moveTo(51,118);ctx.lineTo(93,65);ctx.lineTo(112,118);ctx.closePath();
  ctx.lineTo(137,65);ctx.lineTo(157,118);ctx.moveTo(82,66);ctx.lineTo(102,66);ctx.stroke();
 });
 const end=w-.339;
 box(end,t+1.061,s+.487,.125,2.122,.123,m.ink);
 box(end-.637,t+2.139,s+.487,1.479,.349,.138,m.ink);
 plate(end-.637,t+2.139,s+.416,1.448,.315,bike);
}
export function addExtensionApproach(k,p,o,signs){
 if(!p.glx)return;
 vestibule(k,p);
 validation(k,p,signs);
 bicycleArea(k,p);
 const {m,box,tube,plate,tilt}=k,{top:t,gate:s,room:w}=p;
 // Stamped metal kick plates and expansion joint in the signed limit line.
 box(0,t+.002,p.end+.41,2*w,.003,.06,m.nosing);
 for(const x of [-1,1])box(x*(w-.57),t+.004,p.hall+2.95,.045,.004,5.88,m.dull);
 if(p.id==='lech'){
  const x=w+1.128,z=p.hall+1.758;
  for(const j of sides){
   box(x+j*1.118,t+3.075,z,.132,6.15,2.198,m.chromeGlass);
   box(x,t+3.075,z+j*1.116,2.238,6.15,.135,m.chromeGlass);
   for(const i of sides){
    box(x+j*1.127,t+3.076,z+i*1.125,.154,6.152,.173,m.ink);
    tube(x+j*1.085,t+.471,z+i*.865,x+j*1.085,t+5.825,z+i*.865,.055,m.lead);
   }
  }
  for(const y of [.39,2.58,4.714,6.09])box(x,t+y,z,2.387,.124,2.317,m.blackSteel);
  for(const i of sides){
   box(x+i*.419,t+1.107,z+.988,.799,2.214,.161,m.cladding);
   box(x+i*.677,t+1.291,z+1.133,.127,1.361,.045,m.black);
  }
  box(x,t+2.298,z+1.109,1.981,.238,.158,m.lead);
  plate(x,t+2.309,z+1.191,1.792,.193,signs.blade,Math.PI);
  for(const s of [p.hall+.124,p.hall+3.814]){
   box(-w-.932,t+1.695,s,1.762,3.396,.213,m.cladding);
   box(-w-.932,t+1.221,s-.128,1.349,1.721,.094,m.ink);
  }
  const y=p.hall+1.958;
  box(-w-1.812,t+1.695,y,.127,3.393,3.942,m.steam);
  box(-w-.944,t+3.405,y,1.9,.158,3.96,m.dull);
  for(let i=0;i<15;i++)box(-w-.953,t+.219+i*.219,y,1.746,.116,3.683,m.sand);
 }
 // Bollards and contact patches occupy only non-walkable outdoor space.
 for(let i=0;i<5;i++){
  const x=-3+i*1.53,z=p.rear+.08;
  tube(x,t-.081,z,x,t+.936,z,.103,m.dull);
  plate(x,t+.003,z,.39,.51,m.contact,tilt(-Math.PI/2,0,0));
 }
}
