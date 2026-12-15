// Level paid-side mouths. Unlike a staircase this aperture opens onto
// a room, so a short proxy room remains readable before the live view
// is allocated. Nothing here changes the pedestrian graph or fare line.
import {surface,glow,transparentGlass,textureSign} from './station-materials.js';

const sides=[-1,1];
const choice=q=>q.station?.slice(6);
const levelKits={
 knncl:{wallColor:0xe0ddcd,floorTex:'kendallTile',floorColor:0xada08d,band:0x962329,beamColor:0xb9aa93,pattern:'panel',head:.05,flare:1.06},
 cntsq:{wallColor:0xe5dac8,floorTex:'paver',floorColor:0x997765,band:0xab292b,beamColor:0xb5a68a,pattern:'grid',head:.14,flare:1.33},
 coecl:{wallColor:0xd9dad0,floorTex:'deckcast',floorColor:0x8d8c81,band:0x247657,beamColor:0xbec0b6,pattern:'square',head:0,flare:1.36},
 state:{wallColor:0xdedbd1,floorTex:'graniteEdge',floorColor:0x9f9c90,band:0xbf542d,beamColor:0xa8a28e,pattern:'square',head:0,flare:.84},
 dwnxg:{wallColor:0xe2dfd0,floorTex:'paver',floorColor:0x9d9788,band:0xbf4632,beamColor:0xbeb7a5,pattern:'square',head:0,flare:1.12},
 armnl:{wallColor:0xe1ddce,floorTex:'terrazzo',floorColor:0xb3aa9a,band:0x37775c,beamColor:0xa7a799,pattern:'square',head:0,flare:1.15},
 haecl:{wallColor:0xdac9ad,floorTex:'paver',floorColor:0xaaa397,band:0x197049,beamColor:0xaeaa9d,pattern:'buff',head:0,flare:1.28}
};
function ceilingCove(c,cap,s,span,m,split=false){
 const {box,steel,cove,nickel}=c;
 const total=Math.max(.35,span);
 box(m,0,cap+.052,s,total+.078,.136,.267);
 box(steel,0,cap-.031,s,total,.056,.222);
 box(nickel,0,cap-.062,s,total-.014,.012,.185);
 for(const d of sides){
  box(cove,0,cap-.072,s+d*.051,total-.098,.017,.033);
  if(split)box(steel,d*(total*.499-.034),cap-.040,s,.091,.07,.249);
 }
}
function portalBand(c,s,y,width,band,text){
 if(typeof document==='undefined')return;
 const {box,sign,nickel,dark}=c;
 const paper=textureSign(640,110,(g,W,H)=>{
  g.fillStyle='#e6e5da';g.fillRect(0,0,W,H);
  g.fillStyle=band;g.fillRect(0,0,W*.21,H);
  g.fillStyle='#f8f7ee';g.font='bold 59px Helvetica, Arial, sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.fillText('EXIT',W*.107,H*.52,W*.16);
  g.fillStyle='#191d1c';g.textAlign='left';g.font='bold 51px Helvetica, Arial, sans-serif';
  g.fillText(text,W*.245,H*.52,W*.70);
 },.56,{roughness:.39});
 paper.userData.stationSheet='gate';
 box(nickel,0,y,s,width+.031,.225,.076);
 box(dark,0,y,s-.038,width,.207,.016);
 sign(paper,0,y,s-.046,width-.023,.189);
}
const hex=n=>'#'+n.toString(16).padStart(6,'0');

export function rearLobby(c,physicalRoom=false){
 const {q,w,z,h,box,rod,quality,steel,nickel,polish,dark,cove,concrete}=c;
 const loc=choice(q),k=levelKits[loc];
 const short=Math.min(h,2.64),cap=short+.015,back=z+6.51;
 const apron=z+2.03,flare=k?.flare??.83,M=w+flare;
 const showGate=!q.loose&&q.label?.line==='exit';
 const sidewall=k?surface(k.pattern==='panel'?'enamelSheet':k.pattern==='square'?'glaze':'smalltile',k.wallColor,.19):c.wall;
 const stripe=k?surface('enamelSheet',k.band,.17):c.accent;
 const floor=k?surface(k.floorTex,k.floorColor,.16):surface(q.station?'terrazzo':'deckcast',c.p.floor,.15);
 const head=k?surface('deckcast',k.beamColor,.19):concrete;
 const glass=showGate&&quality!=='low'?transparentGlass(0x99ae9d):steel;
 const lamp=showGate?glow(0x91e49f,1.63):cove;
 const tip=.47,t=.5*(tip+z),isKendall=loc==='knncl',isCopley=loc==='coecl',isCentral=loc==='cntsq';
 const lowStripe=isKendall?.744:.302,highStripe=isKendall?2.37:k?.pattern==='grid'?2.14:2.0;
 const segments=quality==='low'?8:12;
 // A continuous flat slab and shallow metal expansion joint at the lip.
 box(floor,0,-.059,(.447+z)*.5,2*w,.124,z-.447+.036);
 if(!physicalRoom)box(floor,0,-.059,(z+back)*.5,2*M,.124,back-z);
 box(nickel,0,.007,.456,2*w-.014,.009,.052);
 for(const side of sides){
  const x=side*(w+.06),near=side*(w-.009);
  box(sidewall,x,cap*.5,t,.122,cap,z-tip+.032);
  box(nickel,near,.086,t,.024,.164,z-tip+.028);
  if(!isCopley){
   box(stripe,near,highStripe,t,.026,(isCentral||isKendall)?.171:.125,z-tip+.023);
   box(stripe,near,lowStripe,t,.025,isKendall?.176:.156,z-tip+.026);
  }else{
   box(stripe,near,.344,t,.025,.184,z-tip+.024);
  }
  if(loc==='knncl'){
   for(const s of [.52,1.28,z-.03])
    if(s<z)box(steel,side*(w-.008),cap*.5,s,.018,cap-.164,.009);
  }
  // Paint/stone turns into the entrance jamb, never projected beyond it.
  box(sidewall,x,cap*.5,.471,.124,cap,.135);
  box(polish,side*w,cap*.5,.401,.019,cap-.017,.042);
  if(physicalRoom)continue;
  // Sidewall beyond the lip opens outward in square structural bays.
  box(sidewall,side*(M+.061),1.54,(z+back)*.5,.13,3.1,back-z+.07);
  if(!isCopley)box(stripe,side*(M-.011),highStripe,(z+back)*.5,.029,.13,back-z+.07);
  box(nickel,side*(M-.007),.08,(z+back)*.5,.022,.158,back-z+.07);
  box(head,side*(M-.061),1.52,z+.68,.20,3.04,.32);
  if(loc==='coecl'||loc==='cntsq'){
   box(stripe,side*(M-.079),.88,apron-.47,.247,1.76,.287);
   box(head,side*(M-.079),2.39,apron-.47,.249,1.27,.288);
   box(steel,side*(M-.079),.08,apron-.47,.254,.164,.294);
  }
 }
 // Segmental concrete at Central; other styles keep an honest flat
 // construction lintel. Side cheeks round into the ceiling without
 // adding a frame standing out on the walkable platform.
 const arch=k?.head??0,arc=x=>cap-.017-arch*(x/w)**2;
 const slab=cap+.214;
 for(let i=0;i<segments;i++){
  const x=-w+(i+.5)*2*w/segments,y=arc(x);
  box(head,x,(slab+y)*.5,.486,2*w/segments+.006,slab-y,.238);
 }
 box(head,0,cap+.067,(.62+z)*.5,2*w+.103,.137,z-.61);
 box(steel,0,cap-.012,.527,2*w+.099,.042,.309);
 ceilingCove(c,cap-.062,1.25,2*w-.19,head,true);
 if(physicalRoom)return;
 // The next room is behind the optical join. This proxy remains visible
 // from afar, but its steel and glazed geometry lives BEYOND the plane
 // replaced by the active view. Leave both shoulders / the centre open.
 box(head,0,3.14,(z+back)*.5,2*M+.19,.174,back-z+.10);
 ceilingCove(c,2.83,z+.72,2*M-.30,head);
 ceilingCove(c,2.83,z+3.07,2*M-.24,head,true);
 ceilingCove(c,2.85,back-.84,2*M-.54,head);
 const posts=loc==='cntsq'?5:loc==='coecl'?5:4;
 if(showGate){
  if(isCopley){
   const x=-Math.min(w*.91,1.36),t=apron-.79;
   box(stripe,x,.92,t,.29,1.84,.259);
   box(head,x,2.39,t,.297,1.14,.267);
   box(nickel,x,.078,t,.307,.156,.298);
  }
  if(isCentral){
   // Cream-painted curved header with a thinner visible dark lip. No
   // sliding gate or industrial roll-up door at the paid-side eye.
   const spread=2*M-.26;
   for(let i=0;i<segments;i++){
    const u=(i+.5)/segments,x=(u-.5)*spread,y=2.79-.35*((u-.5)*2)**2;
    box(head,x,(3.07+y)*.5,apron+.438,spread/segments+.004,3.074-y,.151);
    box(stripe,x,y+.018,apron+.468,spread/segments+.005,.035,.124);
   }
  }
  const lane=Math.min(.69,(2*M-.21)/(posts+1)),center=loc==='cntsq'?0:.08;
  const n=quality==='low'?Math.min(4,posts):posts;
  for(let i=0;i<n;i++){
   const x=center+(i-(n-1)*.5)*lane;
   box(nickel,x,.478,apron,.255,.946,.65);
   box(steel,x,.377,apron-.333,.198,.68,.024);
   box(polish,x-.094,.421,apron-.347,.025,.734,.017);
   box(steel,x,.804,apron-.29,.209,.219,.087);
   box(polish,x,.946,apron,.24,.041,.64);
   box(dark,x,.967,apron-.112,.122,.023,.133);
   box(lamp,x,.981,apron-.108,.091,.011,.078);
   box(lamp,x,.874,apron-.340,.067,.036,.009);
   box(stripe,x,.798,apron-.34,.103,.083,.021);
   if(quality!=='low')box(glass,x+.190,.672,apron+.10,.204,.397,.036);
  }
  for(const side of sides){
   const x=side*(M-.33);
   box(head,x,1.392,apron+.21,.118,2.79,.109);
   box(steel,x,1.42,apron+.121,.033,2.761,.066);
   for(const height of [.11,1.17,2.292])rod(steel,x,height,apron-.037,side*M,height,apron-.037,.033);
   if(loc==='cntsq'){
    for(let i=0;i<4;i++)rod(stripe,x+side*i*.092,.12,apron-.016,x+side*i*.092,2.28,apron-.016,.022);
   }else if(quality!=='low')box(glass,side*(M-.144),1.312,apron-.021,.255,1.91,.014);
  }
  const street=q.label?.sub?.split(' · ')[0]?.trim();
  if(street)portalBand(c,apron+.24,2.329,Math.min(q.width+.15,2*M-.66),hex(k?.band??0x394843),street);
 }
 // Back wall meets an off-axis public continuation. The visible material
 // is a wall corner beside a real floor return, never a black cap.
 const turn=(loc==='coecl'||q.stopId==='70072')?-1:1;
 const wing=M*.68,x=-turn*(M-wing*.5);
 box(sidewall,x,1.54,back-.286,wing,3.12,.15);
 if(!isCopley)box(stripe,x,highStripe,back-.367,wing+.019,.134,.027);
 box(nickel,x,.09,back-.367,wing,.174,.022);
 // Floor and illuminated exterior-side offset continue beyond the wing.
 const lightW=1.13;
 box(head,turn*(M-.41),2.89,back-.31,.83,.275,.76);
 box(cove,turn*(M-.41),2.743,back-.20,.728,.021,.41);
 box(sidewall,turn*(M+.052),1.51,back+.43,.117,2.99,1.49);
 box(floor,turn*(M-lightW/2),-.05,back+.53,lightW,.111,1.20);
 // Bright return surface is outside the direct aperture, and subtly
 // shelters the implied turn rather than leaving a glowing backdrop.
 const returnX=turn*wing*.57;
 box(sidewall,returnX,1.45,back+.81,2*M+.176,2.93,.133);
 box(nickel,returnX,.084,back+.734,2*M+.16,.167,.028);
 if(isKendall){
  // Dark glazed panel and stair balustrade are recognizable in the
  // 2023 inbound headhouse. Here they're a possible return form, not a
  // claim about where the paid-side gate really sits.
  const x=turn*.25,m=surface('enamelSheet',0x5e6666,.13);
  box(m,x,1.26,back+.725,1.08,2.51,.067);
  box(polish,x-.549,1.27,back+.678,.029,2.54,.033);
  box(polish,x+.549,1.27,back+.678,.029,2.54,.033);
  if(quality!=='low')box(glass,x,1.337,back+.678,1.032,2.20,.021);
  for(const y of [.14,.479,.988])rod(nickel,x-.43,y,back+.113,x+.67,y,back+.113,.023);
  for(const off of [-.43,-.054,.319,.672])rod(steel,x+off,.05,back+.112,x+off,1.00,back+.112,.024);
 }else{
  // Only shallow durable finish: joints, skirting and an inset panel
  // are legible through the gate without a blank wall perpendicular to
  // the entrance competing with the turn.
  for(let i=0;i<6;i++){
   const x=returnX+(i-2.5)*.499;
   box(nickel,x,1.46,back+.729,.011,2.79,.011);
  }
 }
 box(floor,0,-.058,back+.33,2*M+.12,.115,.96);
 box(head,0,2.95,back+.36,2*M+.18,.147,.97);
 if(quality!=='low'){
  for(const side of sides){
   const x=side*(w-.115);
   rod(steel,x,cap-.139,.61,x,cap-.139,z+.04,.031);
   for(const s of [.78,1.64])if(s<z)rod(nickel,x,cap-.14,s,x,cap+.016,s,.019);
  }
 }
}
