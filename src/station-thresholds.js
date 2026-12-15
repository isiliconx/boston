import {rearLobby} from './rear-lobbies.js';
// The rail scene owns the first metres of the actual pedestrian profile.
// A rider standing alongside a stair sees its raking soffit or an opening
// THROUGH the platform; the return view stays on that platform until the
// eye reaches a structural joint. No room-size prop at the walking line.
import {openingAxis,openingPoint} from './station-openings.js';
import {surface,glow,frameSteel,polishedSteel,wornSteel,smokedSteel,transparentGlass} from './station-materials.js';
import {hangingDirections,landingNotice} from './landing-signs.js';

function kitFor(q,p,inside){
 const place=q.station?.slice(6),park=p.parkLevel;
 const north=place==='north',civic=place==='gover',aquarium=place==='aqucl',
  kenmore=place==='kencl',market=place==='haecl',harvard=place==='harsq',
  red=park==='red'||park==='green'&&q.first!=='pktrm-507'&&q.first!=='pktrm-505'&&q.first!=='pktrm-503',
  sub=park==='green'&&!red,
  old=park||['knncl','dwnxg','state','boyls','coecl','armnl','hymnl','cntsq'].includes(place),
  open=north||civic||aquarium||kenmore||market||!inside,
  glass=civic||p.kind==='charles',stone=['jaksn','forhl','bbsta','rcmnl','grnst','rugg','sbmnl'].includes(place);
 const face=red?0x8b202d:sub?0x303a37:harvard?0x983632:kenmore?0x21615c:place==='state'?0xd56726:
  aquarium?0x386478:north?0xbbbcba:civic?0xe0e3e0:stone?0x8e6460:p.detail??p.trimColor??p.wall;
 const wallColor=red?0xe6e1d6:sub?0x47524c:harvard?0xe7d2a8:civic?0xe2e1d9:aquarium?0xcad2cd:market?0xe5ddc9:
  kenmore?0x99aba3:north?0xc4c3bd:p.wall;
 const kind=old||harvard?'smalltile':kenmore||civic||market?'glaze':stone?'brick':'deckcast';
 const wall=surface(kind,wallColor,inside?.21:.045);
 const accent=surface(kind,face,inside?.23:.062);
 const trim=surface('enamelSheet',red?0xc9943a:sub?0x1d2929:harvard?0x652628:civic?0xabb2b0:kenmore?0x085a54:0x959c98,.19);
 const concrete=surface('deckcast',inside?0x999993:0xb1b0a9,inside?.154:.04);
 const step=surface(old?'graniteEdge':'deckcast',north?0x6c7070:stone?0x9d978e:old?0xb0a899:civic?0xafafa8:0x92948f,inside?.435:.08);
 const riser=surface('graniteEdge',north?0x545755:old?0x9f9486:0x858682,inside?.40:.069);
 const black=surface('iron',0x292c2b,.09),dark=surface('plain',0x1c201e,.087);
 const warning=surface('plain',north?0xe9bc35:0xd4a52e,.23);
 return {wall,accent,trim,concrete,step,riser,black,dark,warning,
  steel:frameSteel(),nickel:wornSteel(),polish:polishedSteel(),iron:smokedSteel(),
  cove:glow(old?0xfff3dd:0xf3f8ff,inside?2.14:1.26),
  old,open,glass,red,sub,north,market,kenmore,stone,harvard,civic,aquarium};
}
function stairs(c){
 const {q,box,incline,r,lead,w,z,h,top,slope,black,dark,step,riser,concrete,warning,steel,iron,quality,north,aquarium,old}=c;
 const u=(z-lead)/r.n,dy=r.rise/r.n,up=dy>0;
 // The exposed cast stringer and knee under an up-flight replace the
 // previous four walls. A short shadow line follows the underside.
 incline(concrete,0,-.158+Math.min(0,dy),lead-.014,z+.042,q.width+.116,.279);
 incline(iron,0,-.316+Math.min(0,dy),lead+.083,z-.014,q.width-.115,.042);
 for(const side of [-1,1]){
  incline(steel,side*(w-.105),-.311+Math.min(0,dy),lead+.19,z,.054,.046);
  incline(dark,side*(w-.105),-.333+Math.min(0,dy),lead+.21,z,.033,.018);
 }
 for(let i=0;i<r.n;i++){
  const a=lead+u*i,b=a+u,y=dy*(i+1);
  const lip=up?a+.036:b-.036;
  box(riser,0,y-dy/2,a-.001,q.width+.008,Math.abs(dy)+.002,.033);
  box(step,0,y-.035,a+.5*u,q.width+.014,.07,u+.004);
  box(dark,0,y-.049,a-.021,q.width-.012,.014,.01);
  const hazard=north||aquarium||i===r.n-1||i===0;
  box(hazard?warning:steel,0,y+.003,lip,q.width-.009,.008,hazard?.066:.047);
  const d=up?1:-1;
  box(black,0,y+.008,lip+d*.045,q.width-.078,.006,.022);
  if(quality!=='low'){
   for(const t of [-.016,.015])box(hazard?iron:dark,0,y+.009,lip+d*t,q.width-.055,.006,.005);
   box(steel,0,y-.008,lip-d*.034,q.width-.021,.023,.013);
  }
 }
 if(q.face&&up&&top>1.38){
  for(const side of [-1,1]){
   const s=z-.34,y=top-slope*.34-.19;
   box(old?concrete:steel,side*(w-.153),y*.5,s,.19,y,.264);
   box(black,side*(w-.153),.057,s,.24,.115,.325);
  }
  // Cane-detectable protection under the flight.
  for(const y of [.12,.83])box(iron,0,y,z-.269,q.width-.26,.05,.062);
 }
}
function tubular(c,d){
 const {q,box,rod,incline,w,z,r,lead,top,slope,up,steel,polish,nickel,old,black,iron,open,harvard,sub,quality}=c;
 const wire=d*(w-.082),x=d*(w+.047),a=lead-.046,b=z-.01;
 for(const level of [.704,.955]){
  const y=level+(r.n&&up?.077:0),ys=y-.043*slope,ye=y+top;
  // Extension and smooth parallel sections, with small knuckles and
  // returned ends. The stock sizes are in metres, not screen pixels.
  const mat=level>.8?polish:steel;
  const dia=level>.8?.043:.034;
  rod(mat,wire,y-.252,-.116,wire,ys-.007,-.116,dia);
  rod(mat,wire,ys,-.123,wire,ys,a+.015,dia);
  rod(mat,wire,ys,a,wire,ye,b,dia);
  rod(mat,wire,ye,b-.025,wire,ye,z+.065,dia);
  if(level>.8)rod(nickel,wire-d*.015,ys-.027,-.082,wire-d*.015,ye-.025,z,.012);
 }
 const n=Math.max(2,Math.ceil((b-a)/1.32));
 for(let i=0;i<=n;i++){
  const t=i/n,s=a+(b-a)*t,y=top*t;
  const base=r.n?(Math.sign(top)*Math.round(r.n*t)*Math.abs(top/r.n)):y;
  if(open||up||i===0){
   box(nickel,wire,(base+y+.932)*.5,s,.041,y+.932-base,.042);
   box(steel,wire,base+.02,s,.095,.034,.122);
  }
  if(quality!=='low'){
   rod(iron,wire,y+.581,s,x,y+.581,s,.033);
   rod(steel,wire,y+.884,s,x,y+.884,s,.028);
   box(nickel,x-d*.054,y+.884,s,.011,.077,.063);
  }
 }
}
function guards(c){
 const {q,box,rod,incline,w,z,r,lead,top,slope,up,wall,trim,accent,steel,nickel,black,iron,dark,polish,red,old,sub,north,kenmore,civic,stone,glass,market,harvard,concrete,quality}=c;
 const rail=red||sub||harvard||stone?accent:steel;
 const tiled=red||sub||harvard||stone;
 const both=q.face&&q.sign<=0;
 const near=lead+.014;
 for(const side of [-1,1]){
  const x=side*(w+.046),x0=side*(w-.008),width=.105;
  if(up||!q.face){
   // Sloped cheek, not an extruded door jamb. Its outer face is seen
   // below the nosing from the track side of the island.
   const m=tiled?rail:kenmore?trim:market?wall:steel;
   incline(m,x,.187,near,z+.022,width,tiled?.824:.655);
   incline(tiled?trim:nickel,x,tiled?.587:.455,near,z,width+.016,.064);
   incline(black,x0,.058,near,z,.015,.102);
   if(glass){
    incline(transparentGlass(0x96c6ce),x,.669,near,z,.049,.606);
    incline(steel,x,.976,near,z,.065,.048);
   }
   if(tiled){
    // A slim tiled return follows the slope instead of making a solid
    // rectangular room. Gloss changes direction along the glazed edge.
    incline(accent,x,.715,near,z,.083,.214);
    incline(steel,x,.827,near,z,.114,.036);
    if(q.face&&old)incline(iron,x,-.209,near+.016,z,.121,.028);
   }
  }
  if(!up&&q.face){
   const cap=tiled?.664:.174;
   const len=z-lead+.066;
   const draw=x=>box(tiled?rail:concrete,x,cap*.5,(z+lead)*.5,width,cap,len);
   draw(x);
   box(nickel,x,cap+.022,(z+lead)*.5,.135,.048,len+.037);
   box(dark,x,.065,(z+lead)*.5,.125,.132,len+.03);
   const m=red?black:polish;
   const k=Math.max(2,Math.ceil(len/1.12));
   for(let i=0;i<=k;i++){
    const s=lead+len*i/k-.026;
    box(m,x,(1.06+cap)*.5,s,.035,1.06-cap,.037);
    box(nickel,x,cap+.059,s,.075,.041,.094);
   }
   rod(m,x,1.078,lead-.065,x,1.078,z+.036,.052);
   const bars=tiled?2:civic?6:4;
   for(let i=1;i<=bars;i++){
    const y=cap+(1.048-cap)*i/(bars+1);
    rod(red?black:steel,x,y,lead-.027,x,y,z+.036,tiled?.023:civic?.012:.022);
   }
   if(top<-.03){
    const h=Math.abs(top);
    box(wall,x,-h*.54,(z+lead)*.5,.121,h*1.11+.02,len);
    if(red||sub||harvard){
     incline(accent,x0,.415,near,z,.036,1.10);
     incline(trim,x0,.945,near,z,.043,.188);
    }
    incline(black,x0,.055,near,z,.028,.122);
   }
   if(tiled){
    for(let i=0;i<Math.ceil(len/.67);i++)box(iron,x+side*.055,.327,near+.67*i,.011,.653,.015);
   }
  }
  tubular(c,side);
 }
 if(both&&top<-.04&&r.n){
  const m=red?black:steel,cap=Math.max(.18,top+q.height+.123);
  box(tiled?rail:concrete,0,cap*.5,z+.075,q.width+.21,cap,.107);
  box(steel,0,cap+.024,z+.075,q.width+.23,.045,.129);
  if(cap<1.01){
   rod(m,-w-.087,1.078,z+.075,w+.087,1.078,z+.075,.052);
   const bars=Math.ceil(q.width/(tiled?.122:.54));
   for(let i=1;i<bars;i++)
    box(m,-w+i*q.width/bars,(1.058+cap)*.5,z+.075,.016,1.06-cap,.022);
   if(!tiled)for(let j=1;j<=4;j++){
    const y=cap+(1.055-cap)*j/5;
    rod(steel,-w,y,z+.078,w,y,z+.078,.015);
   }
  }
 }
}

// The wall, balustrade, and the first bay of the upper landing are part
// of the station. Distant parts use the same tile and light as the
// occupied stairwell rather than a painted black card.
function shell(c){
 const {q,box,rod,incline,sign,w,r,h,z,lead,top,slope,inside,up,concrete,wall,accent,trim,steel,black,dark,polish,nickel,iron,step,riser,red,sub,harvard,glass,old,open,cove,north,kenmore,market,quality,roof}=c;
 const lintel=top+h,deep=q.face?.41:.83;
 if(!q.face){
  const height=inside?Math.min(3.16,Math.max(2.76,roof-q.y)):2.86;
  // The finished wall turns back into a real opening. Do not make
  // a second free-standing cubicle in front of the station wall.
  const a=.36;
  for(const side of [-1,1]){
   const x=side*(w+.074),xo=side*(w-.012);
   const upper=inside?Math.max(lintel+.157,height):Math.max(1.20,top+1.21);
   const lower=Math.min(0,top)-.146;
   if(inside||top<-.035){
    box(wall,x,(upper+lower)*.5,(z+a)*.5,.16,upper-lower,z-a+.124);
    if(inside){
     incline(accent,xo,1.06,a,z+.05,.026,.151);
     incline(black,xo,.097,a,z+.07,.027,.196);
     incline(nickel,xo,1.174,a,z+.05,.019,.02);
     if(old)incline(iron,side*(w-.115),2.56,a,z,.044,.047);
    }
   }
   if(inside){
    box(wall,x,height*.5,.432,.176,height,.231);
    box(nickel,side*w,height*.5,.346,.029,height,.034);
    box(black,x,.09,.297,.185,.187,.067);
   }
  }
  if(inside){
   incline(wall,0,2.776,a,z+.089,q.width+.099,.128);
   box(concrete,0,2.82,.441,q.width+.321,.233,.263);
   box(black,0,2.713,.461,q.width+.165,.039,.304);
   const len=Math.max(.56,q.width-.45);
   for(const t of [1.17,2.82]){
    if(t>z-.04)continue;
    const y=2.616+Math.max(0,(t-lead)*slope)+Math.min(0,(t-lead)*slope);
    box(steel,0,y,t,len,.089,.21);
    for(const d of [-1,1])box(cove,0,y-.048,t+d*.055,len-.054,.022,.047);
   }
  }
 }
 if(!r.n){
  // Continued pavement across the opening and an expansion joint. Level
  // walkways into the station do not acquire fake steps from a label.
  const a=q.face?-.016:.273;
  const f=surface(c.p.floorTex??(inside?'terrazzo':'deckcast'),c.p.floor,inside?.20:.069);
  incline(f,0,-.055,a,z+.059,q.width+.036,.123);
  for(let s=.30;s<z;s+=.86){
   box(iron,0,(s-lead)*slope+.009,s,q.width,.007,.011);
  }
  if(!q.face&&inside&&quality!=='low'){
   for(const d of [-1,1]){
    const x=d*(w-.153);
    rod(polish,x,.53,.482,x,.94,.482,.036);
    rod(steel,x,.94,.464,x,.94+top,z,.046);
    for(const t of [.62,z-.15])rod(iron,x,.905+(t-lead)*slope,t,d*w,.90+(t-lead)*slope,t,.033);
   }
  }
 }
 if(q.face&&!r.n&&Math.abs(top)<.05){
  // No box at all at an island crossing. Pass a direction sign,
  // a modest pair of handrail returns and a clear field of view.
  for(const d of [-1,1]){
   const x=d*(w+.025);
   for(const s of [lead,z-.06]){
    box(nickel,x,.477,s,.043,.96,.047);
    box(steel,x,.042,s,.138,.062,.133);
   }
   for(const y of [.137,.66,.958])rod(polish,x,y,lead-.053,x,y,z,.041);
  }
  return;
 }
 if(!q.face&&!inside&&Math.abs(top)<.08)return;
 if(q.face&&r.harvard){
  for(const d of [-1,1]){
   const x=d*(w+.058);
   incline(wall,x,.37,lead,z,.13,.79);
   incline(accent,x,.71,lead,z,.148,.16);
   incline(polish,x,.814,lead,z,.152,.029);
   rod(steel,x-d*.16,.94,lead,x-d*.16,.94+top,z,.04);
  }
  return;
 }
 // Flight has reached the spandrel, not a full-height black backing.
 const ceiling=inside&&q.face&&top>.05;
 if(ceiling){
  const height=roof-q.y;
  const first=Math.min(z-.22,Math.max(lead,lead+(height-2.91)/slope));
  const soffit=lintel+.122;
  if(soffit>height-.11){
   box(concrete,0,(height+soffit)*.5+.012,first,q.width+.318,Math.abs(soffit-height)+.185,.185);
   box(concrete,0,soffit+.065,(z+first)*.5,q.width+.27,.147,z-first+.27);
   for(const side of [-1,1]){
    box(wall,side*(w+.075),(height+soffit)*.5,(z+first)*.5,.15,Math.abs(soffit-height)+.24,z-first+.121);
   }
  }
 }
 if(q.face&&r.n&&up){
  // Edge of upper slab: shallow painted web and a lit soffit with a
  // clipped corner, a short return and handrail continuations.
  const a=z-.122;
  box(concrete,0,top-.125,z+.114,q.width+.288,.236,.473);
  box(nickel,0,top-.087,z-.117,q.width+.22,.112,.044);
  const canopy=inside||!open;
  if(canopy){
   box(old?concrete:steel,0,lintel+.113,z-.196,q.width+.376,.223,.68);
   box(black,0,lintel+.006,z-.178,q.width-.174,.052,.161);
   for(const d of [-1,1])box(cove,0,lintel-.021,z-.18+d*.051,q.width-.271,.027,.033);
  }
  for(const d of [-1,1]){
   const x=d*(w+.052);
   const solid=(red||sub||harvard||old)&&inside;
   if(solid){
    const height=lintel-top;
    box(wall,x,top+height*.5,z-.117,.142,height,.446);
    box(accent,x,top+.514,z-.124,.152,1.035,.462);
    box(trim,x,top+1.076,z-.127,.158,.112,.462);
   }else if(canopy){
    box(steel,x,top+h*.5,z-.026,.116,h,.155);
    box(black,x,top+.112,z-.031,.144,.22,.171);
   }
  }
 }
 // Short back-of-bay proxy used only during a distant view. Every
 // surface is BEYOND the plane used by the live parallax projection.
 if((q.face&&up&&r.n||!q.face)&&inside){
  const depth=q.face?.71:1.046;
  const a=z+.004,b=z+depth,y=top;
  const height=q.height+.052;
  box(step,0,y-.057,(a+b)*.5,q.width+.063,.116,depth);
  box(concrete,0,y+height,(a+b)*.5,q.width+.17,.123,depth+.09);
  for(const side of [-1,1]){
   const x=side*(w+.047);
   box(wall,x,y+height*.5,(a+b)*.5,.098,height,depth+.029);
   box(accent,x,y+.506,(a+b)*.5,.108,.989,depth+.041);
   box(trim,x,y+1.04,(a+b)*.5,.112,.13,depth+.042);
  }
  box(wall,0,y+height*.5,b+.035,q.width+.214,height,.105);
  box(accent,0,y+.53,b-.028,q.width+.027,.984,.051);
  box(trim,0,y+1.04,b-.031,q.width+.032,.133,.057);
  box(dark,0,y+.095,b-.062,q.width+.017,.174,.039);
  box(steel,0,y+2.289,b-.143,q.width*.76,.099,.234);
  box(cove,0,y+2.225,b-.13,q.width*.69,.047,.168);
  for(const level of [.712,.94])rod(polish,-w,y+level,b-.135,w,y+level,b-.135,.04);
  for(const i of [-1,0,1])rod(steel,i*w*.82,y+.714,b-.142,i*w*.82,y+.553,b-.03,.032);
  if(q.face){
   // Finish the *rear* of a stair on an island as a landing above
   // standing head height, not an inaccessible wall down to the floor.
   box(nickel,0,y-.127,b+.071,q.width+.204,.157,.039);
   box(iron,0,y-.198,(a+b)*.5,q.width+.204,.113,depth+.142);
  }
 }else if(r.n&&!up){
  // A ground-side descent also needs a completed lower landing. The
  // retaining faces meet actual cut ground; never leave a view into sky
  // below the modeled terrain when the connected room is not staged.
  const a=z+.032,b=z+(q.face?.846:1.096),y=top;
  const clearance=Math.min(-top-.031,2.29);
  const extent=b-a+.118,center=(a+b)*.5;
  for(const d of [-1,1])box(wall,d*(w+.056),y+.5*clearance,center,.132,clearance+.123,extent);
  box(concrete,0,y-.063,center,q.width+.165,.151,extent);
  box(wall,0,y+.5*clearance,b,q.width+.16,clearance+.26,.124);
  box(accent,0,y+.427,b-.067,q.width,.771,.036);
  box(trim,0,y+.825,b-.078,q.width,.131,.036);
  box(black,0,y+clearance-.116,b-.222,q.width*.78,.113,.246);
  box(cove,0,y+clearance-.184,b-.237,q.width*.697,.054,.19);
 }
 if(q.face&&r.n&&quality!=='low'&&(!up||old)&&z>2.8){
  const x=-w+.017;
  if(!up&&top< -1.465)landingNotice(c,x,top+1.22,z-.41,-1);
 }
}

export function openingArchitecture(b,q,p,inside,roof,quality,kit,physicalRoom=false){
 const {yaw}=openingAxis(q),w=q.width*.5,r=q.run,z=r.length,h=q.height,lead=r.lead,top=r.rise;
 const slope=top/(z-lead);
 const pos=(x,y,s)=>{
  const pt=openingPoint(q,s,x);return [pt.x,q.y+y,pt.d];
 };
 const box=(m,x,y,s,u,v,k,pitch=0)=>b.box(m,...pos(x,y,s),u,v,k,yaw,pitch);
 const rod=(m,x,y,s,x1,y1,s1,d)=>b.rod(m,pos(x,y,s),pos(x1,y1,s1),d);
 const sign=(m,x,y,s,u,v,a=0,both=false)=>b.sign(m,...pos(x,y,s),u,v,yaw+a,both);
 const incline=(m,x,offset,a,b,u,v)=>{
  const mid=(a+b)*.5;
  box(m,x,offset+(mid-lead)*slope,mid,u,v,(b-a)*Math.hypot(1,slope),Math.atan(slope));
 };
 const c={...kitFor(q,p,inside),b,q,p,kit,inside,roof,quality,box,rod,sign,incline,w,z,h,lead,r,top,slope,up:top>0};
 if(r.n)stairs(c);
 if(r.n||q.kind==='ramp'&&!r.harvard)guards(c);
 if(q.spanStyle){
  // Open, paid, on the same level: use a wayfinding sign and leave the
  // native platform floor intact. No gateposts, guardrails, risers or box.
 }else if(!q.face&&inside&&!r.n&&q.kind==='passage'&&q.label.line==='exit')rearLobby(c,physicalRoom);
 else shell(c);
 hangingDirections(c);
 b.practical?.(...pos(0,2.324,.026),.22,q.width,{axis:q.face?'cross':'long',warm:c.old,power:1.11});
}
