import {bankPlan,boothWindow} from './fare-banks.js';
import {platformDisplayRows,paintPlatformDisplay} from './platform-signs.js';
const bone='#e8e8da',ink='#151a19';
const hue=route=>route==='Orange'?'#cf6118':route==='Blue'?'#1761a0':
 route.startsWith('Green')?'#087849':'#b72b2c';
function arrow(c,x,y,size,col=ink){
 c.save();c.translate(x,y);c.scale(size,size);
 c.fillStyle=col;c.beginPath();
 c.moveTo(0,-.5);c.lineTo(.47,-.02);c.lineTo(.33,.12);c.lineTo(.108,-.097);
 c.lineTo(.108,.5);c.lineTo(-.108,.5);c.lineTo(-.108,-.097);c.lineTo(-.33,.12);
 c.lineTo(-.47,-.02);c.fill();c.restore();
}
function circle(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function tRoundel(c,x,y,r){
 circle(c,x,y,r,ink);circle(c,x,y,.91*r,bone);
 c.fillStyle=ink;c.fillRect(x-r*.67,y-r*.53,1.34*r,.27*r);
 c.fillRect(x-r*.142,y-r*.53,.284*r,1.19*r);
}

export function wayfinding(k,profile,o){
 const {box,m,plate,decal,tube}=k,{room,half,top,gate,hall,paid,style}=profile;
 const line=hue(o.route),park=style==='park',waban=!paid&&profile.id==='waban';
 const street=o.title.replace(/^Exit (\d+) · /,'$1   ');
 const exit=decal('exit',1408,218,({ctx,w,h,fill,label})=>{
  fill(bone,0,0,w,h);fill('#252a2a',0,0,w,7);
  fill('#242827',0,h-7,w,7);fill(ink,16,15,304,h-30);
  arrow(ctx,77,h*.5,86,bone);label('EXIT',218,h*.52,78,bone,171);
  label(street.toUpperCase(),854,h*.51,80,ink,995);
 });
 const back=decal('direction',1408,218,({ctx,w,h,fill,label})=>{
  fill(bone,0,0,w,h);fill(line,0,0,w,84);
  const route=o.route.startsWith('Green')?'GREEN LINE':o.route==='Mattapan'?'MATTAPAN TROLLEY':o.route.toUpperCase()+' LINE';
  label(route,312,46,57,bone,558);label(o.station.toUpperCase(),960,46,57,bone,807);
  arrow(ctx,78,153,86);
  label(o.returnSign??'TRAINS TO '+o.headsign.toUpperCase(),w*.54,153,76,ink,1206);
 });
 const blade=decal('station',1152,170,({ctx,w,h,fill,label})=>{
  fill(line,0,0,w,h);fill(bone,0,125,w,45);
  label(o.station.toUpperCase(),w*.45,65,89,bone,w*.82);
  label((park?'BOSTON COMMON   •   ':'')+street.toUpperCase(),w*.48,150,34,ink,w*.91);
  tRoundel(ctx,w-80,65,51);
 });
 function hung(x,y,z,width,high){
  const height=width*218/1408;
  box(x,y,z,width+.028,height+.026,.087,m.ink);
  plate(x,y,z-.045,width,height,exit);plate(x,y,z+.045,width,height,back,Math.PI);
  for(const d of [-1,1]){
   const a=x+d*width*.385;
   tube(a,y+height*.5,z,a,y+high,z,.012,m.dull);box(a,y+height*.5+.025,z,.065,.067,.035,m.blackSteel);
  }
 }
 if(paid||profile.glx){
  hung(0,top+2.577,gate-.75,Math.min(room*.87,3.69),profile.roomHeight-2.52);
  if(hall>5&&!profile.ramps)hung(0,2.458,2.58,Math.min(2.56,half*1.62),profile.ceiling-2.43);
 }
 // Waban has its own double-sided blade at the Beacon St stair mouth.
 if(!waban)for(const d of [-1,1]){
  if(profile.surface){
   for(const dz of [-.97,.97])box(d*(room-.026),top+1.074,gate-3.9+dz,.071,2.155,.078,m.green);
  }
  box(d*(room-.028),top+1.916,gate-3.9,.05,.398,2.61,m.blackSteel);
  plate(d*(room-.057),top+1.916,gate-3.9,2.59,.374,blade,-d*Math.PI/2);
  if(!paid)plate(d*(room-.001),top+1.916,gate-3.9,2.59,.374,blade,d*Math.PI/2);
 }
 // Name strip facing both the approaching passenger and the returning eye.
 const width=Math.min(half*1.91,2.84);
 if(paid)plate(0,1.77,-3.35,width,width*.147,blade,Math.PI);
 if(!paid&&!waban){
  plate(0,top+2.42,hall-.037,width,width*.147,exit);
  box(0,top+2.42,hall+.002,width+.041,width*.147+.054,.067,m.blackSteel);
  for(const side of [-1,1]){
   box(side*(half-.075),top+1.339,hall,.074,2.679,.116,m.green);
   box(side*(half+width*.5)*.5,top+2.42,hall,half-width*.5,.105,.047,m.green);
  }
 }
 if(!waban&&!profile.ramps)plate(0,top+2.42,hall+.038,width,width*.147,back,Math.PI);
 // Two-sided departures sign mirrors only the rider's original platform,
 // including report expiry. The same matrix and projection rules are used
 // downstairs; a stale train cannot turn into a live ETA here.
 const board=decal('departures',880,160,()=>{});
 const ledWidth=2.26,ledHeight=ledWidth*160/880;
 const x=-room+1.72,y=top+2.455,s=gate-3.33;
 if(paid||profile.glx){
  box(x,y,s,ledWidth+.09,ledHeight+.09,.141,m.ink);
  plate(x,y,s-.073,ledWidth,ledHeight,board);
  plate(x,y,s+.073,ledWidth,ledHeight,board,Math.PI);
  for(const end of [-1,1])tube(x+end*.889,y,s,x+end*.889,top+(style==='riverside'?3.56:profile.roomHeight),s,.017,m.dull);
 }else{
  const x=-room+.11,s=gate-3.88;
  box(x,top+2.393,s,.151,ledHeight+.082,ledWidth+.079,m.ink);
  plate(x+.078,top+2.393,s,ledWidth,ledHeight,board,Math.PI/2);
  plate(x-.078,top+2.393,s,ledWidth,ledHeight,board,-Math.PI/2);
  for(const end of [-1,1])tube(x,waban?top:top+2.087,s+end*.89,x,top+2.25,s+end*.89,.036,m.dull);
 }
 let last='';
 function update(info){
  if(!board.map?.isTexture)return;
  const row=platformDisplayRows({station:o.stop,path:o.path,info,mode:info?.mode,now:Date.now()/1000});
  const key=row.label+'|'+row.status+'|'+row.source;
  if(last===key)return;
  last=key;paintPlatformDisplay(board,row);
  k.scene.userData.platformDisplayRows=row;
 }
 update();
 return {back,exit,blade,update};
}

export function addFareControl(k,p,o){
 const {box,plate,tube,decal,dot,m,tilt}=k;
 const {room,top,gate,exitOnly,paid}=p;
 if(!paid)return;
 const indic=decal('exit-sensor',224,160,({ctx,w,h,label,fill})=>{
  fill('#1d2628',0,0,w,h);fill('#394349',7,7,w-14,h-14);
  label('EXIT',w*.5,42,41,'#b9e2d8');arrow(ctx,w*.5,106,59,'#5be4b4');
 });
 const stripe=decal('caution',384,110,({w,h,label,fill})=>{
  fill('#efb923',0,0,w,h);label('KEEP HANDS',w*.5,31,48,ink);label('CLEAR',w*.5,83,48,ink);
 });
 const screen=decal('entry-reader',196,238,({w,h,ctx,label,fill})=>{
  fill('#131f21',0,0,w,h);fill('#09507d',10,10,w-20,h-20);label('Tap here',w*.5,58,32,bone);
  ctx.strokeStyle='#e1e9db';ctx.lineWidth=8;
  for(let i=1;i<5;i++){
   ctx.beginPath();ctx.arc(60,143,i*16,-.8,.8);ctx.stroke();
  }
 });
 const target=decal('exit-arrow',184,184,({ctx,w,h,fill})=>{
  fill('#11231e',0,0,w,h);
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
   const on=(Math.abs(i+2)<1&&j<=2&&j>=-2)||(Math.abs(j+2)<1&&i<=2&&i>=-2)||
     Math.abs(i-j)<1&&i>=-2&&i<=2;
   if(on||Math.abs(Math.hypot(i,j)-5)<.33)circle(ctx,w/2+i*14,h/2+j*14,4.3,'#53f7c4');
  }
 });
 const bank=bankPlan(p,o),{locations}=bank,s=gate+.835;
 boothWindow(k,p,bank);
 // Exit side: oval optical sensor, sloping stainless brow, anti-scuff kick,
 // black service seam, screw caps and green status icon. The payment readers
 // live on the far (unpaid) end. An exit-only bank has none.
 for(const [i,x] of locations.entries()){
  box(x,top+.468,s+.059,.296,.853,1.537,m.fascia);
  tube(x,top+.044,gate+.124,x,top+.891,gate+.124,.149,m.silver);
  box(x,top+.04,s+.068,.30,.08,1.548,m.runner);
  tube(x,top+.008,gate+.124,x,top+.08,gate+.124,.151,m.runner);
  box(x,top+.47,s+.084,.236,.84,1.526,m.silver);
  box(x,top+.946,s+.087,.307,.132,1.501,m.tar);
  box(x,top+1.032,s+.066,.311,.067,1.48,m.metal);
  box(x,top+.951,gate+.064,.31,.057,.265,m.metal,tilt(.654,0,0));
  plate(x,top+.983,gate+.032,.151,.116,indic,tilt(-.917,0,0));
  for(const d of [-1,1]){
   box(x+d*.15,top+.842,s+.058,.012,.069,1.526,m.tar);
   box(x+d*.151,top+.139,s+.051,.008,.085,1.493,m.lead);
  }
  box(x,top+.592,gate-.026,.086,.166,.019,m.tar);
  for(const dir of [-1,1]){
   dot(x,top+.592+dir*.082,gate-.033,.043,.043,.008,m.tar);
   dot(x+dir*.099,top+.834,gate+.013,.006,.006,.006,m.dull);
   dot(x+dir*.101,top+.134,gate+.013,.006,.006,.006,m.dull);
   box(x+dir*.15,top+.525,s+.588,.005,.849,.009,m.blackSteel);
   box(x+dir*.15,top+.52,s-.53,.005,.851,.01,m.blackSteel);
   box(x+dir*.151,top+.811,s-.365,.008,.048,.104,m.tar);
  }
  box(x,top+.792,gate-.028,.097,.097,.019,m.ink);
  plate(x,top+.792,gate-.039,.094,.094,target);
  for(const d of [-1,1])box(x+d*.105,top+.838,gate-.005,.007,.005,.007,m.dull);
  for(const h of [.535,.645]){
   dot(x,top+h,gate-.036,.022,.023,.008,m.black);
   dot(x,top+h+.006,gate-.042,.006,.005,.003,m.glass);
  }
  for(let j=0;j<5;j++)box(x,top+1.066,s+.571+j*.018,.181,.003,.006,m.dull);
  if(!exitOnly){
   box(x,top+1.106,s+.458,.172,.254,.058,m.ink,tilt(.19,0,0));
   plate(x,top+1.112,s+.49,.15,.194,screen,tilt(-.19,Math.PI,0));
   box(x,top+1.231,s+.448,.127,.007,.028,m.fire);
  }
  // Long soft contact along the polished floor at the base of each cabinet.
  plate(x,top+.004,s,1.85,.72,m.contact,tilt(-Math.PI/2,0,Math.PI*.5));
  if(!i)continue;
  const previous=locations[i-1],width=(x-previous-.326)*.5;
  if(p.gateway&&Math.abs(previous+x)<.001)continue;
  for(const side of [-1,1]){
   const center=(previous+x)/2+side*(width*.5+.006);
   box(center,top+.805,s,width,1.242,.018,m.chromeGlass);
   box(center-side*(width*.5-.009),top+.805,s,.018,1.252,.039,m.tar);
   box(center,top+1.426,s,width,.011,.026,m.dull);
   plate(center-side*.033,top+1.343,s-.012,.231,.068,stripe);
   plate(center-side*.033,top+1.343,s+.012,.231,.068,stripe,Math.PI);
   for(const h of [.354,.813])box(center+side*(width*.5-.02),top+h,s,.068,.129,.069,m.metal);
  }
 }
 // The opening cannot be bypassed by sidestepping around the end gates.
 for(const d of [-1,1]){
  const area=d*(d<0?locations[0]:locations.at(-1))+.16;
  const x=d*(room+area)*.5,len=room-area;
  box(x,top+.758,s,len,1.341,.033,m.chromeGlass);
  for(let j=1,n=Math.ceil(len/1.17);j<n;j++){
   const post=d*(area+len*j/n);
   box(post,top+.722,s,.053,1.444,.082,m.metal);
   box(post,top+.044,s,.133,.083,.181,m.dull);
  }
  for(const h of [.13,1.391])box(x,top+h,s,len,.042,.077,m.metal);
  for(const a of [area,room-.18])box(d*a,top+.743,s,.055,1.487,.079,m.silver);
 }
}

export function machines(k,p){
 if(!p.paid)return;
 const {m,box,plate,tilt,decal,dot}=k,{top,room,rear}=p;
 const title=decal('machines',512,141,({ctx,w,h,label,fill})=>{
  fill('#d0d9d4',0,0,w,h);fill('#30373b',0,0,w,13);tRoundel(ctx,64,76,46);
  label('Tickets',w*.596,79,66,'#171f21',w*.681);
 });
 const display=decal('screen',296,206,({w,h,label,fill})=>{
  fill('#0e5780',0,0,w,h);label('Welcome',w*.5,48,36,bone);
  fill('#e9eee0',31,88,w-62,59);label('Touch to begin',w*.5,118,23,ink);
  label('MBTA',w*.5,175,20,bone);
 });
 const n=p.wide?3:p.paid?2:1;
 for(let i=0;i<n;i++){
  const x=-room+1.12+i*.914,s=rear-.614;
  box(x,top+1.017,s,.864,2.031,.766,m.blue);
  box(x,top+1.133,s-.31,.805,1.717,.164,m.fascia);
  box(x,top+1.903,s-.404,.86,.248,.053,m.ink);
  plate(x,top+1.903,s-.434,.809,.206,title);
  box(x,top+1.421,s-.41,.592,.468,.07,m.ink);
  plate(x,top+1.421,s-.45,.46,.315,display);
  box(x,top+1.006,s-.442,.642,.142,.131,m.tar,tilt(-.225,0,0));
  dot(x-.187,top+1.018,s-.51,.041,.028,.012,m.fire);
  box(x+.153,top+1.005,s-.511,.19,.027,.031,m.yellow);
  box(x,top+.617,s-.405,.519,.195,.056,m.black);
  box(x,top+.517,s-.458,.54,.04,.093,m.metal);
  box(x,top+.105,s-.347,.81,.21,.124,m.lead);
 }
}
