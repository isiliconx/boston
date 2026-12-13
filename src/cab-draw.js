// Instrument faces, silk printing and illuminated legends are sized for their
// physical 3D panels. Faces update on a data change, not a fixed video overlay.
import {MPH,formatDistance} from './service.js';
import {notch} from './driver.js';
const pi=Math.PI;
const white='#f0eee0',mint='#77eabe',amber='#f6be4c',alarm='#f16b49',ink='#0d161d';
const mono='IBM Plex Mono, monospace';
const sans='Arial,sans-serif';
function text(g,x,y,t,size=18,color=white,align='center',max=150,font=sans){
 g.fillStyle=color;g.font='600 '+size+'px '+font;g.textAlign=align;g.textBaseline='middle';g.fillText(t,x,y,max);
}
function block(g,x,y,w,h,c,r=0){
 g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function line(g,x,y,a,b,w,c){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}
function circle(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill()}
function bolt(g,x,y,k=6){
 circle(g,x,y,k+2,'#161815');circle(g,x,y,k,'#898b84');circle(g,x-1,y-2,k*.57,'#c9c9bc');
 line(g,x-k*.51,y-k*.38,x+k*.5,y+k*.38,2,'#333530');
}
const panels=['#354147','#1a2429','#333c3c'];
function metal(g,x,y,w,h,col=panels){
 const f=g.createLinearGradient(x,y,x+w*.4,y+h);
 col.forEach((c,i)=>f.addColorStop(i/(col.length-1),c));block(g,x,y,w,h,f,8);
 const grad=g.createLinearGradient(0,y,0,y+h);
 grad.addColorStop(0,'#ffffff25');grad.addColorStop(.19,'#ffffff00');grad.addColorStop(.96,'#00000014');grad.addColorStop(1,'#00000067');
 block(g,x,y,w,h,grad,7);
 for(const i of [x+13,x+w-13])for(const j of [y+13,y+h-13])bolt(g,i,j);
}
function glass(g,x,y,w,h){
 const f=g.createLinearGradient(x,y,x+w*.71,y+h);
 f.addColorStop(0,'#e1efff20');f.addColorStop(.53,'#cad8e105');f.addColorStop(.535,'#f7f9ff10');f.addColorStop(1,'#14101020');
 block(g,x,y,w,h,f,4);
}
function dial(g,x,y,r,value,max,suffix,{light=false,limit=null,digital=false}={}){
 const fg=light?'#302e25':'#f3f4ed',bg=light?'#d6c9a9':'#101314',accent=light?'#aa331d':'#fc945a';
 circle(g,x,y,r+6,'#111315');circle(g,x,y,r+2,'#a7a79d');circle(g,x,y,r,'#525755');circle(g,x,y,r-4,bg);
 const a=n=>(.75+1.5*n/max)*pi,at=(v,l)=>[x+Math.cos(a(v))*l*r,y+Math.sin(a(v))*l*r];
 const count=max===70?70:max===120?60:50;
 for(let k=0;k<=count;k++){
  const v=max*k/count,major=k%5===0,label=k%10===0;
  line(g,...at(v,.88),...at(v,label?.705:major?.746:.818),label?2.7:major?2:1.13,fg);
  if(label)text(g,...at(v,.574),String(v),r*.151,fg,'center',r*.389,mono);
 }
 if(limit!=null){
  g.strokeStyle='#f3b03f';g.lineWidth=r*.043;g.beginPath();g.arc(x,y,r*.939,a(limit),a(70));g.stroke();
  circle(g,...at(limit,.819),.049*r,amber);
 }
 if(digital){
  block(g,x-r*.238,y+r*.34,r*.476,r*.274,'#030909',4);
  text(g,x,y+r*.482,String(Math.round(value)),.236*r,mint,'center',.44*r,mono);
 }
 text(g,x,y+r*(digital?.715:.464),suffix,r*.120,fg,'center',r*.72);
 const v=Math.max(0,Math.min(max,value));
 line(g,...at(v,-.13),...at(v,.80),r*.031+1,accent);
 circle(g,x,y,r*.083,'#939790');circle(g,x,y,r*.050,'#393530');
 g.fillStyle='#ffffff0d';g.beginPath();g.arc(x,y,r*.94,pi,pi*1.855);g.closePath();g.fill();
}
function lightBox(g,x,y,c,on,w=57,h=28){
 block(g,x-4,y-4,w+8,h+8,'#101316',4);block(g,x-1,y-1,w+2,h+2,'#78807b',4);
 block(g,x,y,w,h,'#151913',3);
 g.save();g.globalAlpha=on?.91:.14;
 if(on){g.shadowColor=c;g.shadowBlur=9}
 block(g,x+2,y+2,w-4,h-4,c,3);g.restore();
 line(g,x+4,y+4,x+w-6,y+4,2,'#ffffff4d');
}
function lamps(g,x,y,r,d,w=48){
 const phase=d.clock%1<.62;
 const list=[[r.door>.03,amber,'DOOR'],[!r.interlock,mint,'LOOP'],[r.lever<0,amber,'BRK'],[d.traction,mint,'FWD'],
 [d.headlamps,amber,'H/L'],[d.cabLamp,mint,'CAB'],[r.speed>r.limit+.4&&phase,alarm,'SPD'],[d.eb,alarm,'EMR'],
 [d.motion>0,amber,'WIP'],[d.held||d.pressed==='signal',amber,d.bell?'BELL':'HORN'],[r.docked,mint,'BERTH'],[!d.traction,amber,'N']];
 for(const [j,[on,c,label]] of list.entries()){
  const a=x+(j%2)*(w+13),b=y+Math.floor(j/2)*50;lightBox(g,a,b,c,on,w,31);
  text(g,a+w/2,b+16,label,11,on?'#241d19':'#928e84','center',w-4);
 }
}
function screen(g,r,d,x,y,w,h){
 g.save();g.translate(x,y);g.scale(w/500,h/322);
 block(g,0,0,500,322,'#05080b',10);block(g,6,6,488,310,'#0c171c',4);
 block(g,12,12,476,40,'#283c45');text(g,26,33,d.page?'STOP SEQUENCE':'TRAIN STATUS',19,white,'left',230,mono);
 text(g,474,33,r.live?'FOLLOW':r.automatic?'AUTO':'MANUAL',18,mint,'right',166,mono);
 if(d.page){
  const stops=r.path.stops.slice(r.next,r.next+4);
  for(const [i,stop]of stops.entries()){
   const y=81+i*51;
   if(i===0)block(g,14,y-22,470,43,'#1f3b39',2);
   circle(g,33,y,5,i?white:mint);
   text(g,53,y,stop.name,22,i?white:mint,'left',282);
   text(g,466,y,formatDistance(Math.max(0,stop.d-r.d)),19,'#cfdfda','right',117,mono);
  }
 }else{
  text(g,24,79,r.stop.name.toUpperCase(),26,white,'left',327);
  text(g,472,79,r.docked?'AT STOP':formatDistance(r.remaining),19,amber,'right',118,mono);
  const n=d.count;
  const carW=393/n;
  for(let i=0;i<n;i++){
   const x=57+i*carW;
   block(g,x,122,carW-7,37,'#576871',5);block(g,x+3,125,carW-13,31,'#192429',3);
   for(const side of [-1,1]){
    const open=r.door>.02&&(r.side===0||r.side===side);
    for(let k=0;k<3;k++)block(g,x+3+(carW-11)/3*k,side<0?116:159,(carW-15)/3-2,6,open?amber:mint);
   }
   text(g,x+(carW-7)*.5,142,String(i+1),16,white);
  }
  text(g,26,117,'L',16,white);text(g,26,159,'R',16,white);
  const pct=r.lever/4;
  for(const [i,name]of ['POWER','BRAKE'].entries()){
   const y=202+i*39;
   text(g,25,y,name,15,'#b4c4c5','left',85,mono);
   for(let j=0;j<20;j++)block(g,119+j*15.3,y-8,12.5,17,j<Math.min(1,i?Math.max(0,-pct):Math.max(0,pct))*20?i?amber:mint:'#283941',1);
   text(g,454,y,i?Math.round(d.pressure):d.traction?'F':'N',15,white,'center',43,mono);
  }
 }
 block(g,12,271,476,37,r.interlock?'#473518':d.eb?'#601b14':'#1b3636');
 text(g,24,290,d.eb?'EMERGENCY BRAKE':r.interlock?'TRACTION INHIBITED':d.traction?'DOORS SECURE':'NEUTRAL',17,r.interlock?amber:mint,'left',318,mono);
 text(g,465,290,d.serial,19,white,'right',88,mono);
 glass(g,6,6,488,310);g.restore();
}
export function drawDeskFace(g,driver,type){
 const d=driver,r=d.run,legacy=type==='pcc'||type==='type7'||type.startsWith('red1')&&type!=='red18';
 const blue=type==='blue';
 g.clearRect(0,0,1536,512);
 metal(g,0,0,1536,512,legacy?['#494a3f','#242c2c','#232726']:['#464d50','#20262b','#2a2f33']);
 const mph=r.speed*MPH,limit=r.limit*MPH;
 if(legacy){
  metal(g,25,34,850,441);
  dial(g,232,244,169,mph,70,'MPH',{light:type==='pcc',limit});
  dial(g,525,187,100,d.reservoir,120,'MAIN  PSI',{light:true});
  dial(g,748,187,100,d.pressure,100,'BRAKE  PSI',{light:true});
  for(let j=0;j<4;j++)lightBox(g,454+j*97,353,[mint,amber,alarm,amber][j],[d.traction,r.interlock,d.eb,r.lever<0][j],67,40);
  text(g,648,420,'POWER      DOORS       STOP        BRAKE',17,white,'center',420);
  block(g,907,65,581,216,'#181a13',12);
  const name=(d.page?r.path.headsign:r.stop.name).toUpperCase();
  text(g,1197,119,d.page?'DESTINATION':r.commandOpen?'NOW AT':'NEXT STOP',19,amber,'center',460,mono);
  text(g,1197,193,name,38,'#f5dba3','center',537,mono);
  text(g,1197,349,'CAR  '+d.serial,42,'#e2dcc6','center',420,mono);
  text(g,1197,418,(type==='pcc'?'PCC   •   MATTAPAN':'CAR CONTROLLER')+'   /   '+notch(r.lever),21,white,'center',492,mono);
 }else if(blue){
  metal(g,27,27,360,459);
  lamps(g,68,97,r,d,129);
  text(g,208,62,'CAR   '+d.serial,20,white,'center',310,mono);
  text(g,208,436,'SIEMENS   /   0700',21,white,'center',320,mono);
  screen(g,r,d,412,60,600,386);
  dial(g,1202,221,163,mph,70,'MPH',{limit,digital:true});
  dial(g,1434,128,78,d.reservoir,120,'PSI');
  dial(g,1434,321,78,d.pressure,100,'PSI');
  text(g,1274,451,'CONTROLLER   '+notch(r.lever),26,white,'center',376,mono);
 }else{
  metal(g,28,39,232,422);
  text(g,144,103,'LINE VOLTS',18,'#c0cecd','center',185,mono);
  block(g,57,136,174,73,'#101a12',4);
  text(g,144,174,r.interlock?'600':String(Math.round(612-8*Math.max(r.lever,0)+2*Math.sin(d.clock*.83))),43,mint,'center',159,mono);
  text(g,144,255,'COMMAND',19,white,'center',188,mono);
  text(g,144,323,notch(r.lever),61,r.lever===-5?alarm:amber,'center',180,mono);
  text(g,144,404,'CAR '+d.serial,20,white,'center',179,mono);
  screen(g,r,d,284,74,558,360);
  block(g,870,42,448,419,'#0b1116',12);
  dial(g,1088,236,175,mph,70,'MPH',{limit,digital:true});
  text(g,1087,432,'LIMIT    '+Math.round(limit)+' MPH',18,amber,'center',360,mono);
  glass(g,878,51,429,402);
  lamps(g,1354,96,r,d,62);
  text(g,1423,53,'LOOP',19,white,'center',147,mono);
  text(g,1423,446,r.interlock?'OPEN':'CLOSED',18,r.interlock?amber:mint,'center',149,mono);
 }
}
export function drawBed(g,buttons,legacy){
 metal(g,0,0,1536,512,legacy?['#3c392d','#1a201f','#262d2a']:['#252729','#101214','#1b1e20']);
 for(const button of buttons){
  const {u,v,label,symbol}=button,x=u*1536,y=v*512;
  const shadow=g.createRadialGradient(x+11,y-5,22,x+11,y-5,118);
  shadow.addColorStop(0,'#000e');shadow.addColorStop(.43,'#000a');shadow.addColorStop(1,'#0000');
  block(g,x-116,y-114,232,227,shadow);
  for(let j=1;j<=2;j++)bolt(g,x+(j===1?-101:101),y-17,4);
  block(g,x-85,y-68,170,146,'#a4a7a634',7);
  block(g,x-83,y-66,166,142,'#111515',6);
  g.shadowColor='#0008';g.shadowBlur=5;
  text(g,x,y+97,label,28,white,'center',225);g.shadowBlur=0;
  if(symbol)text(g,x,y-83,symbol,15,'#b9bec1','center',164,mono);
 }
}

export function drawPressure(g,d){
 g.clearRect(0,0,224,464);metal(g,0,0,224,464);
 dial(g,112,111,87,d.pressure,100,'BRAKE PSI');
 dial(g,112,311,87,d.reservoir,120,'MAIN PSI');
 text(g,112,427,'AIR PRESSURE',16,'#dcdbcf','center',177,mono);
}
