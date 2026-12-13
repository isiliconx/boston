import * as T from 'three';
import {surface,textureSign,glow,random} from './station-materials.js';
import {bench,receptacle} from './station-details.js';
import {charlesLayout,BAY,CANOPY_HALF} from './charles-layout.js';

const two={side:T.DoubleSide};
function graphics(){
 const name=textureSign(1280,112,(c,w,h)=>{
  c.fillStyle='#7f2127';c.fillRect(0,0,w,h);
  c.fillStyle='#fff9ef';c.textAlign='center';c.textBaseline='middle';c.font='bold 74px Arial';c.fillText('CHARLES/MGH',w/2,h*.54);
  c.fillStyle='rgba(246,222,184,.18)';c.fillRect(0,1,w,2);
 },.26,{roughness:.29,clearcoat:.5});
 const directions=[-1,1].map(dir=>textureSign(1536,101,(c,w,h)=>{
  c.fillStyle='#e6e2d7';c.fillRect(0,0,w,h);
  const x=dir===1?w*.451:w*.278;
  c.fillStyle='#1d231e';c.font='bold 101px sans-serif';c.fillText(dir===1?'→':'←',x-167,78);
  c.strokeStyle='#2d342e';c.lineWidth=6;c.beginPath();
  for(let i=0;i<5;i++){c.lineTo(x-63+i*11,75-i*11);c.lineTo(x-52+i*11,75-i*11)}
  c.stroke();
  c.fillStyle='#dcc52e';c.fillRect(x+8,10,201,81);
  c.fillStyle='#272925';c.font='bold 64px Arial';c.fillText('EXITS',x+14,73,188);
  c.font='bold 49px Arial';c.fillText('ESPLANADE',x+235,69,349);
 },.34,{clearcoat:.22,name:'Charles/MGH · Esplanade exits'}));
 const assistance=textureSign(640,412,(c,w,h)=>{
  c.fillStyle='#ece7dc';c.fillRect(0,0,w,h);
  c.strokeStyle='#263752';c.lineWidth=11;c.strokeRect(35,39,570,335);
  for(const x of [189,451]){c.beginPath();c.arc(x,204,94,0,2*Math.PI);c.stroke()}
  c.fillStyle='#233452';c.font='bold 154px Arial';c.textAlign='center';c.fillText('?',189,258);
  c.lineWidth=13;c.beginPath();c.arc(451,208,60,Math.PI,2*Math.PI);c.stroke();
  for(const x of [395,508])c.fillRect(x-12,205,23,42);
  c.beginPath();c.moveTo(505,245);c.lineTo(482,266);c.lineTo(445,266);c.stroke();
  c.font='bold 20px Arial';c.fillText('ASSISTANCE',320,342);
 },.47,{clearcoat:.33,name:'Charles/MGH · assistance'});
 const call=textureSign(178,276,(c,w,h)=>{
  c.fillStyle='#d8be34';c.fillRect(0,0,w,h);
  c.fillStyle='#2c342d';c.beginPath();c.arc(89,82,49,0,2*Math.PI);c.fill();
  c.fillStyle='#54655b';c.beginPath();c.arc(89,82,31,0,2*Math.PI);c.fill();
  c.fillStyle='#f3eacf';c.beginPath();c.arc(89,82,12,0,2*Math.PI);c.fill();
  c.fillStyle='#372e23';c.textAlign='center';c.font='bold 31px Arial';c.fillText('HELP',89,182);
  c.font='21px Arial';c.fillText('PUSH',89,219);
 },.39);
 const porcelain=textureSign(1440,768,(c,w,h)=>{
  // A warm honed stone facing in unequal courses. Low-contrast threads
  // and isolated chips follow the cuts in the stone, not screen space.
  const rand=random(39789);
  c.fillStyle='#9b856d';c.fillRect(0,0,w,h);
  for(let i=0;i<9;i++){
   const x=i*160,tone=134+rand()*28;
   c.fillStyle=`rgb(${tone},${tone-17},${tone-37})`;c.fillRect(x,0,161,h);
   for(let h0=0;h0<178;h0++){
    const u=x+rand()*160,v=rand()*h;
    c.fillStyle=rand()<.46?'#55382912':'#f8e6be1a';c.fillRect(u,v-135,rand()*3.2+.4,48+rand()*339);
   }
   c.fillStyle='#f3ead54c';c.fillRect(x,0,1.8,h);c.fillStyle='#33291a77';c.fillRect(x+158,0,1.8,h);
  }
  for(const v of [0,190,381,574,741]){
   c.fillStyle='#392f2575';c.fillRect(0,v,w,2.25);
   c.fillStyle='#f5ead754';c.fillRect(0,v+2,w,1.6);
  }
  const ao=c.createLinearGradient(0,0,0,h);
  for(const [t,o] of [[0,.78],[.22,.03],[.49,.04],[.75,.19],[.8,.30],[.88,.025],[.986,.15],[1,.77]])ao.addColorStop(t,`rgba(27,20,14,${o})`);
  c.fillStyle=ao;c.fillRect(0,0,w,h);
  for(const u of [w*.23,w*.74]){
   const lit=c.createRadialGradient(u,244,0,u,244,251);
   lit.addColorStop(0,'#fff4be62');lit.addColorStop(.62,'#ffe7b021');lit.addColorStop(1,'#ffedc200');c.fillStyle=lit;c.fillRect(0,0,w,h);
  }
  for(let j=0;j<600;j++){c.fillStyle=rand()<.5?'#f1e5ca49':'#402f1c66';c.fillRect(rand()*w,h-rand()**3*54,.7+rand()*4,1+rand()*4)}
 },.24,{roughness:.61});
 return {name,directions,assistance,call,porcelain};
}


export function charlesPlatform(b,deck,begin,end,y,kit,quality){
 const mid=(begin+end)/2,side=deck.side,first=mid-CANOPY_HALF,last=mid+CANOPY_HALF;
 const {bays,rails}=charlesLayout(mid,side);
 const rich=quality!=='low';
 const s=d=>b.frameAt(d).spacing??4.35;
 const a=d=>deck.edge(d,s(d)),z=d=>deck.back(d,s(d));
 const front=(d,t)=>a(d)+side*t,back=(d,t)=>z(d)-side*t;
 const {name,directions,assistance,call,porcelain}=graphics();
 const yaw=-side*Math.PI/2;
 const levels=b.artificial;
 levels.set(porcelain,[.18,.56]);levels.set(name,[.2,.46]);
 for(const sign of directions)levels.set(sign,[.29,.59]);
 const metal=surface('steel','#afb0a4',.171,{...two,roughness:.41});
 const aged=surface('steel','#777974',.073,two),iron=surface('steel','#272d2c',.078,two);
 const red=surface('plain','#7f2127',.174,{...two,clearcoat:.52,clearcoatRoughness:.19,roughness:.37});
 const bone=surface('plain','#dad7c9',.29,two);
 const body=surface('concrete','#625c4a',.084,two);
 const dark=surface('plain','#191c19',.037,two);
 const glass=surface('plain','#192426',.018,{roughness:.43,metalness:.59});
 const green=surface('steel','#688c80',.078,{...two,roughness:.48});
 const cream=surface('plain','#c8c3b3',.143,{...two,metalness:.13,roughness:.46});
 const tube=glow('#fff4da',3.66), sodium=glow('#ffe6a3',2.79), cold=glow('#fffcf5',3.18);
 const mastLight=glow('#f2faff',7.52);
 levels.set(metal,[.11,.34]);levels.set(red,[.16,.41]);levels.set(cream,[.109,.27]);
 const roof=surface('steel','#728f84',.053,{...two,roughness:.51,userData:{stationRoofCaster:quality==='high'}});
 const h=y+2.70;
 const soffit=(u,v)=>d=>[front(d,u),h+v];
 // Cantilevered ceiling. No line of posts between the boarding edge and
 // the wall. The coved light band and the copper drip edge follow the rail.
 b.strip(first,last,[soffit(-.02,.11),soffit(.04,.34),soffit(3.70,.072)],roof,{tileU:2.8,tileD:4.6});
 b.strip(first,last,[soffit(.026,.08),soffit(3.59,-.112)],cream);
 b.strip(first,last,[soffit(-.022,.046),soffit(-.022,.31)],green);
 for(const v of [.07,.283])b.strip(first,last,[soffit(-.035,v),soffit(-.035,v+.023)],aged);
 for(const x of [.62,1.83,2.85]){
  const v=.074-.053*x;
  b.strip(first,last,[soffit(x,v),soffit(x+.016,v-.001)],dark);
 }
 for(const bay of bays){
  const {d,seat,ic,bin,exit,arrow,display,i}=bay;
  const round=(x,y1,u,r,t,m)=>b.cyl(m,x,y1,u,r,t);
  const hPanel=y+1.283;
  b.box(body,back(d,.118),hPanel,d,.18,2.57,BAY-.014);
  b.sign(porcelain,back(d,.214),hPanel,d,BAY-.008,2.565,yaw);
  b.box(aged,back(d,.235),y+.038,d,.072,.076,BAY-.008);
  // Dado and enamel name plates stand proud of the stone skirting.
  b.box(dark,back(d,.245),y+.766,d,.077,.411,BAY-.026);
  b.box(red,back(d,.285),y+.85,d,.035,.224,BAY-.026);
  b.box(bone,back(d,.283),y+.658,d,.031,.151,BAY-.026);
  if(exit){
   const center=d-exit*.60;
   b.sign(directions[arrow>0?1:0],back(center,.316),y+.659,center,3.57,.153,yaw);
  }else if(!seat){
   b.sign(name,back(d,.318),y+.85,d,2.38,.22,yaw);
  }
  const u=d-BAY*.5;
  // Service joints and exposed metal cover plates.
  b.box(metal,back(u,.21),y+1.298,u,.319,2.594,.263);
  for(const k of [-1,1])b.box(aged,back(u,.354),y+1.296,u+k*.13,.05,2.586,.026);
  if(i===bays.length-1)b.box(metal,back(last,.21),y+1.298,last,.319,2.594,.263);
  for(let j=0;j<4;j++){
   const t=u+j*BAY/4;
   b.rod(aged,[front(t,.05),h+.07,t],[back(t,.18),h-.119,t],.018);
  }
  for(const off of [-1.27,1.27]){
   const t=d+off;
   const x=front(t,.81);
   b.box(dark,x,h+.018,t,.325,.070,2.519);
   b.box(metal,x,h-.017,t,.304,.035,2.464);
   b.box((i+off>5||i%3===0)?tube:sodium,x,h-.044,t,.207,.029,2.385);
   if(rich)for(const l of [-1,1])b.box(aged,x+l*.125,h-.042,t,.013,.033,2.37);
   const px=back(t,.822);
   round(px,h-.193,t,.252,.24,metal);
   round(px,h-.326,t,.214,.034,dark);
   round(px,h-.346,t,.176,.012,cold);
  }
  // Steel-framed lights and mullions over the sign band. Use an inset
  // dark backing; the opposite side stays outside the occupied deck.
  const w=d-(exit||0)*.088;
  b.box(aged,back(w,.242),y+1.705,w,.044,1.32,1.372);
  b.box(dark,back(w,.268),y+1.705,w,.022,1.21,1.252);
  b.box(glass,back(w,.284),y+1.705,w,.011,1.17,1.22);
  for(const q of [-.616,-.31,0,.31,.616])b.box(iron,back(w+q,.302),y+1.706,w+q,.033,1.232,.036);
  for(const q of [-.60,.045,.60])b.box(iron,back(w,.311),y+1.705+q,w,.031,.034,1.28);
  if(seat)bench(b,back(d,.696),y,d,side,{modern:true,bright:.19});
  if(bin)receptacle(b,back(d+.65,.697),y,d+.65,.22);
  if(display){
   kit.display.userData.platformDisplay={opposite:!!deck.opposite};
   b.box(dark,back(d,.34),y+2.218,d,.12,.414,2.046);
   b.sign(kit.display,back(d,.406),y+2.218,d,1.92,.345,yaw);
  }
  if(!exit)continue;
  // An independent brushed-metal emergency call station. In screen
  // order both tracks have the pictograms, grille, yellow push panel,
  // lower conduit cover and anchors; the end bays are not used as seats.
  const ix=back(ic,.519),face=t=>ix-side*t;
  b.box(metal,ix,y+.944,ic,.424,1.888,.874);
  b.box(aged,face(.215),y+.941,ic,.009,1.834,.841);
  b.box(metal,face(.223),y+.956,ic,.011,1.797,.821);
  b.sign(assistance,face(.232),y+1.615,ic,.766,.468,yaw);
  b.box(aged,face(.237),y+1.102,ic+side*.175,.073,.276,.194);
  b.box(dark,face(.276),y+1.111,ic+side*.175,.013,.152,.165);
  b.box(red,face(.282),y+1.22,ic+side*.175,.024,.041,.174);
  for(let j=0;j<8;j++)b.box(metal,face(.286),y+1.040+j*.019,ic+side*.175,.013,.007,.158);
  b.sign(call,face(.245),y+1.104,ic-side*.17,.198,.313,yaw);
  b.box(aged,face(.237),y+.465,ic,.043,.164,.132);
  for(const k of [-1,1]){
   b.box(metal,face(.259),y+.471,ic+side*k*.028,.018,.114,.041);
   for(const a of [.083,1.801])b.box(dark,face(.231),y+a,ic+side*k*.361,.012,.021,.021);
  }
  // Yellow delineator marks the transition between the covered slab
  // and the narrowing open platform beside the bridge.
  const stripe=ic+exit*.749;
  b.box(surface('concrete','#e7c64c',.186),front(stripe,1.84),y+.009,stripe,2.70,.003,.177);
 }


 // The elevated concourse is viewed from outside only. Keep the bowed
 // curtain wall and its stairs beyond the back of the walking deck; an
 // earlier headhouse model projected into the boarding lane.
 const blue=surface('plain','#72a0a5',.107,{...two,metalness:.28,clearcoat:.73,
  roughness:.21,transparent:true,opacity:.57,depthWrite:false});
 const atrium=(u,v)=>d=>[back(d,-u),y+v];
 const glassBase=surface('steel','#405358',.071,{...two,roughness:.41});
 b.strip(first,last,[atrium(.035,.02),atrium(.035,2.62)],glassBase);
 b.strip(first,last,[atrium(.127,-.36),atrium(.127,2.67)],blue);
 for(const t of [-.31,.08,.34,1.46,2.32,2.51,2.66])
  b.strip(first,last,[atrium(.155,t),atrium(.155,t+.045)],iron);
 for(let j=0;j<=36;j++){
  const d=first+(last-first)*j/36;
  b.box(iron,back(d,-.17),y+1.15,d,.051,3.00,.062);
 }
 const entrance=mid,run=9.25;
 const curve=d=>2.78+.97*Math.cos((d-entrance)/run*Math.PI*.5);
 const arch=d=>3.67-.72*((d-entrance)/run)**2;
 const line=(setback,v)=>d=>[back(d,-curve(d)-setback),v(d)];
 const low=entrance-run,high=entrance+run;
 const lower=()=>y-5.47,upper=d=>y+arch(d);
 b.strip(low,high,[line(0,lower),line(.47,upper)],blue,{step:.54});
 b.strip(low,high,[line(-.05,()=>y-6.75),line(.01,lower)],concretePlinth(),{step:.54});
 b.strip(low,high,[line(.51,upper),d=>[back(d,-.074),y+2.76]],metal,{step:.51});
 for(let i=0;i<=12;i++){
  const d=low+run*i/6;
  b.rod(iron,[line(.056,lower)(d)[0],lower(),d],[line(.514,upper)(d)[0],upper(d),d],.087);
  if(i===0||i===12){
   const x=back(d,-curve(d)),out=side*.47;
   b.plate(d,[[z(d),lower()],[x,lower()],[x+out,upper(d)],[z(d),y+2.76]],null,blue);
   for(const v of [0,.5,1])b.box(metal,z(d)+(x-z(d))*v,y-1.36,d,.12,8.22,.12);
  }
 }
 for(const t of [-3.04,-.22,1.59,2.80]){
  const pad=.47*(t+5.47)/(3.41+5.47)+.031;
  b.strip(low,high,[line(pad,()=>y+t),line(pad,()=>y+t+.063)],iron,{step:.55});
 }
 const flight=back(mid,-1.46);
 b.box(aged,flight,y-.17,low+2.44,2.72,.31,4.86);
 for(let i=0;i<31;i++){
  const d=low+4.98+i*.288,x=back(d,-1.56);
  b.box(aged,x,y-.13-i*.172,d,2.3,.22,.313);
  b.box(metal,x,y-.018-i*.172,d+.132,2.3,.018,.04);
  if(i%3===0)for(const edge of [-1,1])b.box(iron,x+edge*1.08,y+.47-i*.172,d,.049,.98,.047);
 }
 for(const edge of [-1,1]){
  const a=low+4.98,c=a+8.64;
  b.rod(metal,[back(a,-1.56)+edge*1.08,y+.98,a],[back(c,-1.56)+edge*1.08,y-4.18,c],.063);
 }
 function concretePlinth(){return surface('concrete','#979388',.071,two)}
 // Open ends. The fence posts, warning band and street lights continue
 // to follow the real curve rather than bridging it in a straight line.
 const rail=(u,v)=>d=>[back(d,u),y+v];
 for(const endSign of [-1,1]){
  const lo=endSign>0?last:begin,hi=endSign>0?end:first;
  b.strip(lo,hi,[rail(.156,.037),rail(.156,.12)],aged,{step:.51});
  b.strip(lo,hi,[rail(.128,.731),rail(.128,.977)],dark,{step:.51});
  b.strip(lo,hi,[rail(.137,.744),rail(.137,.963)],red,{step:.51});
  for(const height of [.177,.69,1.418])
   b.strip(lo,hi,[rail(.075,height),rail(.075,height+.034)],iron,{step:.51});
  for(let i=0,d=lo+.014;d<hi;i++,d+=rich?.123:.172){
   const dim=i%11===0?.056:.026;
   b.box(iron,back(d,.079),y+.774,d,.05,1.53,dim);
  }
  for(const off of [4.11,13.68,23.45,32.25]){
   const t=mid+endSign*(off+CANOPY_HALF);
   b.sign(name,back(t,.165),y+.854,t,2.42,.213,yaw);
  }
 }
 for(const d of rails){
  const x=back(d,.16);
  b.box(iron,x,y+1.558,d,.123,3.116,.123);
  b.box(aged,x,y+.226,d,.198,.45,.188);
  b.box(iron,x-side*.466,y+3.044,d,.994,.073,.111);
  b.rod(iron,[x-side*.041,y+3.015,d],[x-side*.651,y+2.875,d],.029);
  b.box(iron,x-side*.733,y+2.957,d,.64,.11,.352);
  b.box(mastLight,x-side*.733,y+2.891,d,.561,.024,.292);
 }
}
