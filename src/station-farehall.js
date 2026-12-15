import {outdoorRetaining} from './public-outdoor-retaining.js';
import {addLanding,cityLight,streetWorld} from './landmark-world.js';
import {buildStreetEntry} from './landmark-entry.js';
import {streetPose} from './landmark-motion.js';
import * as T from 'three';
import {fareKit,V} from './farehall-kit.js';
import {createFareOutlook} from './farehall-outlook.js';
import {craftRoom,craftPalette,stationCraft} from './farehall-craft.js';
import {terminalDetails} from './farehall-terminal.js';
import {addExtensionApproach} from './farehall-glx.js';
import {addParkwayApproach} from './farehall-parkway.js';
import {glassPortal,lowEGlass} from './farehall-portal.js';
import {gateSheen} from './farehall-sheen.js';
import {wayfinding,addFareControl,machines} from './farehall-fixtures.js';
import {harvardWalk,rampPosition} from './harvard-walk.js';
import {harvardRamps} from './harvard-ramps.js';
import {stationReveal} from './hall-reveal.js';
import {visitProfile} from './visit-profile.js';
import {flightPose} from './porter-flight.js';
import {porterMachinery} from './porter-machinery.js';
import {porterCrowd} from './porter-riders.js';
import {applySectionPalette,hallSection} from './hall-families.js';
import {lobbyCommuters} from './farehall-people.js';
import {createPedestrian} from './people-rig.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sides=[-1,1];
function palette(m,p,o){
 const accent=o.route==='Orange'?m.gold:o.route==='Blue'?m.slate:o.route.startsWith('Green')?m.greenTile:m.red;
 const {style}=p;
 return {
  accent, rail:p.glx||style==='riverside'?m.green:!p.paid?m.blackSteel:m.metal,
  stripe:['kendall','harvard','park','historic'].includes(style)?m.redDark:style==='aquarium'?m.slate:accent,
  base:style==='braintree'?m.brick:style==='harvard'?m.sienna:style==='historic'?m.greenTile:style==='coast'?m.slate:m.blackTile,
  wall:style==='harvard'?m.ivory:style==='aquarium'?m.slate:style==='porter'?m.paint:style==='historic'?m.ivory:m.offWhite,
  top:style==='harvard'?m.brick:style==='kendall'?m.paint:style==='aquarium'?m.cladding:m.offWhite,
  floor:style==='sullivan'?m.sienna:style==='harvard'?m.pewter:p.glx||p.glass?m.step:p.old?m.floor:m.paver,
  beam:p.glass||style==='braintree'?m.pale:style==='harvard'||style==='porter'||style==='kendall'?m.paint:m.blackSteel
 };
}

function lamp(k,x,y,s,len,frost=false){
 const {m,box}=k;
 box(x,y,s,.304,.067,len+.083,m.dull);
 box(x,y-.044,s,.246,.036,len+.014,m.steam);
 for(const h of [-1,1])box(x+h*.062,y-.077,s,.058,.041,len-.035,frost?m.tubeCool:m.bulb);
 for(const end of [-1,1])box(x,y-.061,s+end*(len*.49),.252,.072,.027,m.silver);
}
function stripes(k,pal,x,a,b,y,z,height){
 const {wall,m}=k;
 wall(pal.base,x,a,b,y,z,-.225,.227,[.29,.29,.76,.76]);
 wall(pal.wall,x,a,b,y,z,.227,1.529,[.65,.65,1,1]);
 wall(pal.stripe,x,a,b,y,z,1.529,1.85);
 wall(m.offWhite,x,a,b,y,z,1.85,1.89);
 wall(pal.top,x,a,b,y,z,1.89,height,[1,1,.54,.54]);
}
function paving(k,m,a,b,y,width,guide=false){
 if(b<=a)return;
 const edges=[-width,-width+.16,-width+.46,-width*.45,0,width*.45,width-.46,width-.16,width];
 const ao=[.34,.66,.88,1,.989,1,.88,.66,.34];
 const n=Math.max(1,Math.round((b-a)/1.22));
 for(let i=0;i<n;i++){
  const s=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n;
  const light=z=>1+.092*Math.sin(z*1.48);
  for(let j=1;j<edges.length;j++){
   const x=ao[j-1],v=ao[j];
   k.horizontal(m,s,t,edges[j-1],edges[j],y,y,[x*light(s),v*light(s),v*light(t),x*light(t)]);
  }
 }
 if(guide){
  for(const x of [-1,1])k.box(x*(width-.53),y+.002,(a+b)/2,.045,.003,b-a,k.m.nosing);
 }
}
function stairwell(k,p,c){
 const {m,tube,box,wall,across,horizontal,beam}=k;
 const {hall,half:w,ceiling:h,surface,style,glx,old}=p,covered=!surface||glx;
 const first=p.pieces.slice(0,-1).flatMap(part=>{
  if(!p.physicalRoom)return [part];
  const cut=p.cutStart??0;
  if(part.s1<=cut)return [];
  if(part.s0>=cut)return [part];
  return [{...part,s0:cut,y0:p.floor(cut)}];
 });
 if(!p.connection)first.unshift({s0:-3.4,s1:0,y0:0,y1:0,risers:0});
 for(const part of first){
  const {s0:a,s1:b,y0:y,y1:z,risers}=part,L=b-a;
  const sh=p.shaft,wing=sh&&a>=sh.begin&&b<=sh.finish,shaft=wing&&a>=sh.s0&&b<=sh.s1;
  const left=shaft?sh.curb:wing?sh.wall:-w;
  if(risers){
   const sign=Math.sign(risers),step=p.rise*sign;
   for(let i=0;i<Math.abs(risers);i++){
    const v=y+i*step,s=a+p.run*i;
    across(shaft?m.soot:m.sand,s,left,w,v,v+step,sign>0?[.48,.48,.77,.77]:[.77,.77,.48,.48]);
    horizontal(shaft?m.soot:m.step,s,s+p.run,left,w,v+step,v+step,[.95,.95,.74,.74]);
    const lip=s+(sign>0?.035:p.run-.035);
    box((w+left)*.5,v+step+.004,lip-.006,w-left,.009,.072,shaft?m.yellow:m.nosing);
    for(const d of [-1,1])box((w+left)*.5,v+step+.010,lip+d*.018,w-left-.087,.005,.011,shaft?m.yellow:m.runner);
    if(!shaft&&(i===0||i===Math.abs(risers)-1))
     box(0,v+step+.012,lip+sign*.07,2*w-.059,.004,.067,m.yellow);
   }
  }else if(y!==z)horizontal(m.step,a,b,-w,w,y,z,[.82,.82,.95,.95]);
  else paving(k,c.floor,a,b,y,w,old);
  if(!risers&&wing){
   horizontal(shaft?m.soot:c.floor,a,b,sh.curb,-w,y,z);
   // The return tread is underneath the comb, not coplanar with a piece
   // of the tiled landing (z-fighting is especially visible when moving).
   if(!shaft)horizontal(c.floor,a<sh.low?a:sh.high,b>sh.high?b:sh.low,left,sh.curb,y,z);
  }
  if(!surface&&!shaft)horizontal(m.ceiling,a,b,-w,w,y+h,z+h,[.83,.83,.91,.91]);
  if(glx)horizontal(m.cladding,a,b,-w,w,y+h,z+h);
  for(const d of sides){
   if(d<0&&wing&&!shaft)continue;
   const x=d*w,rail=d*(w-.18),center=d<0&&shaft;
   if(shaft&&d>0){
    wall(m.paidFloor,x,a,b,y,z,-.189,1.161);
    beam(x-.046,y+1.16,a,x-.046,z+1.16,b,.135,.043,m.dull);
   }else if(!surface&&!center)stripes(k,c,x,a,b,y,z,h);
   else if(surface){
    wall(m.step,x,a,b,y,z,-.49,.23);
    beam(x,y+.19,a,x,z+.19,b,.102,.102,m.dull);
    beam(x,y+1.32,a,x,z+1.32,b,.057,.053,c.rail);
    for(let j=0,n=Math.ceil(L/.143);j<n;j++){
     const u=a+L*j/n,v=y+(z-y)*j/n;
     tube(x,v+.2,u,x,v+1.32,u,.012,c.rail);
    }
   }
   // One continuous stainless rail. Brackets terminate at the wall, not at
   // the user's eye; the path's lateral limits already reserve knuckle room.
   tube(rail,y+.955,a,rail,z+.955,b,.024,shaft?m.enamel:c.rail);
   if(center)tube(rail+.098,y+.955,a,rail+.098,z+.955,b,.026,m.enamel);
   if(!shaft)tube(rail,y+.7,a,rail,z+.7,b,.019,m.dull);
   for(let j=0,n=Math.ceil(L/1.46);j<n;j++){
    const s=a+L*(j+.1)/n,v=y+(z-y)*(j+.1)/n;
    if(center){
     tube(rail+.049,v+.916,s,rail+.049,v-.071,s,.028,m.enamel);
     tube(rail,v+.955,s,rail+.098,v+.955,s,.024,m.enamel);
     tube(rail,v+.082,s,rail,v+.11,s,.054,m.dull);
     continue;
    }
    tube(rail,v+.947,s,rail,v+.54,s,.016,m.metal);
    tube(rail,v+.54,s,x,v+.54,s,.015,m.metal);
    tube(x,v+.54,s,x-d*.021,v+.54,s,.051,m.nosing);
    if(surface)tube(x,v+.12,s,x,v+(glx?h:1.385),s,.033,c.rail);
    if(old){
     tube(d*(w-.237),v+h-.235,s,d*(w-.237),v+h,s,.012,m.dull);
     tube(d*(w-.237),v+h-.198,s-.037,d*(w-.237),v+h-.198,s+.037,.073,m.dull);
    }
   }
   if(old){
    tube(d*(w-.237),y+h-.198,a,d*(w-.237),z+h-.198,b,.063,style==='kendall'||d<0?m.pipe:m.lead);
    tube(d*(w-.385),y+h-.185,a,d*(w-.385),z+h-.185,b,.034,m.cable);
   }
  }
  if(covered&&!shaft){
   for(let j=0,n=Math.ceil(L/3.25);j<n;j++){
    const s=a+L*(j+.5)/n,v=y+(z-y)*(j+.5)/n;
    box(0,v+h-.094,s,2*w,.132,.144,c.beam);
    const len=risers?.48:Math.max(.035,Math.min(1.8,L/n-.19));
    lamp(k,0,v+h-(risers?.36:.205),s,len,p.glass);
    if(risers)tube(0,v+h-.363,s,0,v+h-.133,s,.019,m.dull);
   }
  }
 }
 if(!surface&&!p.connection){
  across(c.wall,-3.4,-w,w,0,h);
  box(0,.465,-3.375,2*w,.93,.045,c.base);
 }
 // A framed opening at the top of the stairs. The lobby lintel is above the
 // clearance envelope in either direction, including descending visits.
 const t=p.top,roof=Math.max(h,p.roomHeight);
 if(!surface){
  for(const d of sides){
   const x=d<0&&p.shaft?p.shaft.wall:d*w,l=d<0?-p.room:w,r=d<0?x:p.room;
   across(c.wall,hall,l,r,t,t+roof);
   box(x,t+h/2,hall,.119,h,.164,m.silver);
   box((l+r)/2,t+.138,hall+.017,r-l,.276,.04,c.base);
   box((l+r)/2,t+1.64,hall+.017,r-l,.29,.04,c.accent);
  }
  const left=p.shaft?.wall??-w;
  across(m.paint,hall,left,w,t+2.69,t+roof);
  box((w+left)*.5,t+2.676,hall,w-left,.058,.15,m.metal);
 }
}

function support(k,p,c,x,s,h){
 const {m,box,tube,plate,tilt}=k,{top:t,style}=p;
 if(style==='harvard'||style==='porter'){
  tube(x,t,s,x,t+h,s,.304,m.paint);
  tube(x,t+h-.47,s,x,t+h,s,.401,m.paint);
  for(const d of [.27,.39,1.83])tube(x,t+d,s,x,t+d+.04,s,.312,m.dull);
  tube(x,t+1.532,s,x,t+1.797,s,.31,m.vermilion);
 }else{
  box(x,t+h*.5,s,.405,h,.405,p.old?m.cladding:c.beam);
  box(x,t+.23,s,.432,.457,.432,p.old?m.blackTile:m.dull);
  box(x,t+1.639,s,.412,.28,.412,c.accent);
  box(x,t+1.816,s,.414,.067,.414,m.pale);
  box(x,t+h-.163,s,.552,.325,.559,c.beam);
  for(const d of sides){
   box(x+d*.182,t+h*.5,s-.207,.012,h,.009,m.metal);
   for(const j of [.66,2.076])k.dot(x+d*.15,t+j,s-.205,.008,.008,.009,m.dull);
  }
 }
 plate(x,t+.005,s,.83,.97,m.contact,tilt(-Math.PI/2,0,0));
}
function lobbyRoof(k,p,c){
 if(!p.paid&&!p.glx||terminalDetails(k,p)||craftRoom(k,p,c))return;
 const {m,box,beam,tube,horizontal,wall}=k;
 const {top:t,room:w,hall:a,rear:b,roomHeight:h,old,glass,style,paid}=p;
 const height=t+h,length=b-a;
 const concrete=style==='harvard'||style==='porter',steel=style==='truss';
 horizontal(glass?m.sidelight:concrete?m.soot:m.ceiling,a,b,-w,w,height,height);
 if(glass){
  for(let x=-w+.03;x<w;x+=1.267){
   box(x,height-.096,(a+b)/2,.094,.192,length,m.pale);
   tube(x,height-.202,a,x,height-.202,b,.022,m.dull);
  }
 }
 for(const d of sides){
  const x=d*w;
  if(paid&&glass){
   wall(m.step,x,a,b,t,t,-.126,.31);
   wall(m.sidelight,x,a,b,t,t,.31,h,[.56,.56,.90,.90]);
   for(let j=0,n=Math.ceil(length/1.28);j<=n;j++){
    const s=a+length*j/n;
    box(x-d*.06,t+h*.5,s,.137,h,.091,m.pale);
    if(j<n&&j%3===0){
     beam(x-d*.134,t+.24,s,x-d*.134,height-.147,s+length/n,.046,.046,m.dull);
     beam(x-d*.134,t+.24,s+length/n,x-d*.134,height-.147,s,.046,.046,m.dull);
    }
   }
   for(const v of [.34,2.14,h-.208])box(x-d*.045,t+v,(a+b)/2,.098,.104,length,m.steam);
  }else if(paid)stripes(k,c,x,a,b,t,t,h);
  if(old){
   for(const j of [.33,1.16,2.55]){
    const xpos=d*(w-j);
    tube(xpos,height-.328,a,xpos,height-.328,b,j===.33?.087:.053,j===1.16?m.dull:m.pipe);
    for(let s=a+.49;s<b;s+=1.865){
     tube(xpos,height-.334,s-.064,xpos,height-.334,s+.051,j===.33?.094:.064,m.silver);
     tube(xpos,height-.331,s,xpos,height,s,.016,m.lead);
    }
   }
  }
  if(paid)for(const z of [a+1.66,p.gate+2.47])support(k,p,c,d*(z>p.gate?w-1.212:w-.403),z,h);
 }
 for(let j=0,n=Math.ceil(length/(concrete?2.19:2.85));j<n;j++){
  const s=a+length*(j+.5)/n;
  box(0,height-.146,s,w*2,.282,concrete?.435:.184,c.beam);
  if(steel||glass||style==='braintree'){
   box(0,height-.788,s,2*w,.104,.099,c.beam);
   const pieces=Math.ceil(2*w/1.095);
   for(let i=0;i<pieces;i++){
    beam(-w+i*2*w/pieces,height-(i%2?.786:.2),s,
     -w+(i+1)*2*w/pieces,height-(i%2?.2:.786),s,.078,.07,c.beam);
   }
  }else if(old){
   box(0,height-.304,s,w*2,.042,.338,c.beam);
   for(let x=-w+.63;x<w;x+=.87)tube(x,height-.292,s,x,height-.344,s,.022,m.dull);
  }
  if(style==='sullivan')continue;
  const rails=concrete?[-.79,-.402,0,.402,.79]:[-.67,0,.67];
  for(const d of rails){
   const x=d*w,len=concrete?length/n-.549:Math.min(1.972,length/n-.458);
   if(concrete){
    box(x,height-.201,s+.775,1.05,.126,len,m.blackSteel);
    box(x,height-.278,s+.775,.777,.044,len-.111,m.bulb);
    box(x+.855,height-.175,s,.479,.349,length/n+.01,m.paint);
   }else{
    const v=height-(glass||steel||style==='braintree'?.981:.469);
    lamp(k,x,v,s,len,glass);
    tube(x,v,s,x,height-.195,s,.02,m.dull);
   }
  }
 }
}


// Beyond the access limit: a shallow public concourse and the beginning of
// the named portal. Real station graph data ends at the near side of a gate.
// There is deliberately no collision/route on the public side of that gate.
function outerEnd(k,p,c,o,signs){
 const {m,box,plate,across,wall,tube,tilt,decal,horizontal,beam}=k;
 const {top:t,room:w,roomHeight:h,rear:b,gate,style,paid,glx}=p;
 if(!paid||style==='riverside')return;
 if(p.glass)glassPortal(k,p,c,signs);
 else{
  // Two glazed doors behind the ticket machines. Stair landing views of sky
  // are abstracted on subterranean visits; this isn't a navigable second exit.
  const doorway=style==='kendall'||style==='truss';
  across(c.wall,b,-w,w,t,t+h);
  box(0,t+.241,b-.026,w*2,.482,.044,c.base);
  box(0,t+1.677,b-.029,w*2,.295,.05,c.accent);
  box(0,t+2.438,b-.112,3.24,.468,.23,m.ink);
  plate(0,t+2.438,b-.23,3.19,.437,signs.exit);
  for(const d of sides){
   const x=d*.625;
   box(x,t+1.108,b-.103,1.25,2.211,.177,m.dull);
   box(x,t+1.258,b-.207,1.134,1.805,.03,doorway?m.sidelight:m.glass);
   if(!doorway){
    // The beginning of the next stair flight can be seen through the glazing.
    for(let j=0;j<7;j++)box(x,t+.517+j*.152,b-.231,1.114,.034,.012,m.dull);
   }
   box(x,t+1.079,b-.255,1.193,.056,.034,m.silver);
   tube(d*.16,t+.844,b-.282,d*.16,t+1.389,b-.282,.022,m.metal);
  }
 }
 // A small route strip based on the actual service pattern, not a generic
 // pseudo-map. The selected stop has a red locator and a bold station name.
 const panel=decal('route-panel',568,840,({ctx,label,fill,w,h})=>{
  const rows=o.path.stops;
  const x=68,dy=(h-171)/Math.max(1,rows.length-1),color=o.route.startsWith('Green')?'#095837':
   o.route==='Blue'?'#134d7e':o.route==='Orange'?'#a85319':'#a32627';
  fill('#e5e6da',0,0,w,h);fill('#25292a',0,0,w,95);
  label(o.station.toUpperCase(),w/2,50,48,'#f4f2de',w-36);
  fill(color,x-6,136,12,dy*(rows.length-1));
  ctx.textAlign='left';
  for(const [i,row] of rows.entries()){
   const y=136+i*dy,here=row.id===o.stop.id;
   ctx.fillStyle=here?'#ab2e18':'#272e32';ctx.beginPath();ctx.arc(x,y,here?11:7,0,2*Math.PI);ctx.fill();
   ctx.fillStyle=here?'#f3a23f':'#f0f1e5';ctx.beginPath();ctx.arc(x,y,4,0,2*Math.PI);ctx.fill();
   label(row.name,x+27,y+1,Math.min(33,dy*.86),here?'#9e2a16':'#1c2c34',w-x-42,here?800:550);
  }
 });
 // Worn stainless frame, recessed poster, columns of joint lines on the
 // service cabinet and mechanical speaker grille by the outside doors.
 const fx=w-1.58;
 if(p.glass)for(const d of sides)box(fx+d*.402,t+1.077,b-.05,.055,2.154,.059,m.lead);
 box(fx,t+1.462,b-.057,1.06,1.394,.11,m.ink);
 plate(fx,t+1.462,b-.115,1.003,1.33,panel);
 box(fx+1.04,t+1.152,b-.097,.623,2.295,.198,m.lead);
 for(let j=0;j<16;j++)box(fx+1.04,t+1.397+j*.042,b-.207,.502,.014,.02,m.ink);
 const help=decal('help-intercom',221,68,({label,fill,w,h})=>{
  fill('#1f3549',0,0,w,h);label('ASSISTANCE',w*.5,36,30,'#efefd5');
 });
 const talk=decal('help-speaker',172,156,({ctx,label,fill,w,h})=>{
  fill('#92938a',0,0,w,h);
  for(let i=-11;i<=11;i++)for(let j=-6;j<=6;j++){
   if(i*i+j*j*1.48>111)continue;
   ctx.beginPath();ctx.arc(86+i*6,56+j*6,2.16,0,Math.PI*2);ctx.fillStyle='#252621';ctx.fill();
  }
  fill('#354049',8,112,w-16,37);label('PUSH FOR HELP',w*.5,132,18,'#edede4');
 });
 for(const d of sides){
  // Copley's curved booth occupies the left equipment bay.
  if(d<0&&p.id==='coecl')continue;
  const x=d*(w-.174),s=gate-1.803,face=x-d*.204,angle=-d*Math.PI/2;
  // A wall-mounted intercom, its metal backplate, microphone recess, conduit
  // and pilot lamp. Scenery only, set well outside the walking lane.
  box(x,t+1.201,s,.265,2.408,.64,m.lead);
  box(x,t+.106,s,.294,.212,.663,m.tar);
  box(x-d*.145,t+1.367,s,.109,.764,.469,m.ink);
  box(face,t+1.367,s,.044,.693,.406,m.silver);
  plate(face-d*.023,t+1.607,s,.359,.105,help,angle);
  plate(face-d*.023,t+1.404,s,.278,.246,talk,angle);
  tube(face,t+1.184,s,face-d*.032,t+1.184,s,.073,m.ink);
  tube(face-d*.032,t+1.184,s,face-d*.042,t+1.184,s,.053,m.silver);
  tube(face-d*.023,t+1.184,s+.123,face-d*.025,t+1.184,s+.123,.013,m.fire);
  for(const side of sides)for(const y of [1.047,1.684])
   tube(face-d*.021,t+y,s+.175*side,face-d*.027,t+y,s+.175*side,.007,m.dull);
  tube(x,t+.13,gate-1.425,x,t+h,gate-1.425,.028,m.dull);
  for(const y of [.25,1.005,1.877,2.42])tube(x,t+y,gate-1.425,x,t+y+.036,gate-1.425,.034,m.ink);
  box(x,t+1.229,gate-2.318,.18,1.404,.286,m.cladding);
  // Narrow soffit and sidelight close to the gate line.
  beam(x,t+2.57,gate-.77,d*(w-.098),t+h-.059,gate+.31,.112,.105,m.dull);
 }
 if(p.exitOnly){
  const off=decal('exit-only',720,160,({w,h,fill,label})=>{
   fill('#ad3426',0,0,w,h);label('EXIT ONLY',w*.5,h*.538,93,'#ecead9');
  });
  box(0,t+2.189,gate-.78,1.422,.319,.074,m.blackSteel);
  plate(0,t+2.189,gate-.819,1.41,.304,off);
  plate(0,t+2.189,gate-.742,1.41,.304,off,Math.PI);
 }
}
// Seal the small cut-out between the projected city surface and the hall.
// No scenic surface here enlarges the traversable area of the threshold.
function backdropSkirt(k,p){
 const {m,horizontal,wall,box,across}=k,{top:t,room:w,rear,half,hall}=p;
 const low=Math.min(...p.pieces.map(x=>x.y0))-.42;
 horizontal(m.paver,rear,rear+2.76,-w-2.8,w+2.8,t-.014,t-.126);
 horizontal(m.step,-21,rear+8.91,-w-8.94,w+8.94,low);
 for(const d of sides){
  wall(m.step,d*w,hall,rear,t,t,low-t,0);
  const x1=d===1?w:-w-2.64,x2=d===1?w+2.64:-w;
  horizontal(m.paver,hall-.028,rear,x1,x2,t-.012);
  across(m.soot,hall-.028,x1,x2,low,t-.012);
  wall(m.soot,d*(w+2.64),hall,rear,t,t,low-t,-.011);
  if(!p.surface)continue;
  for(const q of p.pieces.slice(0,-1))wall(m.step,d*half,q.s0,q.s1,q.y0,q.y1,low-Math.max(q.y0,q.y1),.019);
  box(d*(w-.082),t-.154,rear-.079,.163,.307,.16,m.step);
 }
}
export function createStationVisit({option:o,quality='medium',reduced=false,actorFactory=createPedestrian,data=null,skySource=null,skyEnv=null,renderer=null,readPlatform=null,connection=null,openSection=false,physicalRoom=false}={}){
 const plain=visitProfile(o,connection),p=connection?harvardWalk({...plain,connection},o):plain,scene=new T.Scene();
 p.openSection=openSection;p.physicalRoom=physicalRoom;
 addLanding(o,p);
 scene.name=o.station+' / '+o.title+' · '+(p.paid?'paid concourse':'station walk');
 scene.background=new T.Color(0x252826);
 scene.fog=new T.FogExp2(0x393735,p.surface?.0087:p.glass?.011:.017);
 const k=fareKit(scene,quality,p,o),c=applySectionPalette(p,craftPalette(p,palette(k.m,p,o),k.m),k.m);
 if(k.m.paidFloor)c.floor=k.m.paidFloor;
 const {m,box,plate,tilt}=k;
 const {room:w,top:t,gate,paid,hall,rear}=p;
 gateSheen(k,p);
 const outlook=p.gateway?null:createFareOutlook({scene,profile:p,option:o,data,quality,kit:k});
 if(p.glass&&p.paid)lowEGlass(k,p);
 else if(outlook&&p.glass){
  m.sidelight.transparent=true;m.sidelight.depthWrite=false;m.sidelight.opacity=.14;
 }
 if(p.ramps)harvardRamps(k,p.ramps);else stairwell(k,p,c);
 if(connection&&!openSection)stationReveal(k,p,c,connection);
 paving(k,c.floor,hall,rear,t,w,!p.glass);
 if(p.style==='harvard'){
  for(const x of [-2.16,2.16])box(x,t+.003,(hall+gate)*.5,.217,.005,gate-hall,m.pale);
  box(0,t+.003,gate-2.424,w*2,.005,.276,m.pale);
 }
 if(paid){
  plate(0,t+.003,gate+.681,w*2,3.65,m.contact,tilt(-Math.PI/2,0,0));
  // Narrow drainage channels sit flush at the gate thresholds.
  for(const x of [-.035,.035])box(0,t+.0025,gate-.302+x,w*2,.004,.014,m.nosing);
 }
 const section=hallSection(p.id,p.paid);
 if(section)section.build(k,p,c,o);
 else lobbyRoof(k,p,c);
 const signs=wayfinding(k,p,p.ramps?{...o,returnSign:'←  ASHMONT / BRAINTREE       ALEWIFE  →'}:o);
 addFareControl(k,p,o);machines(k,p);
 const vaultRise={glazed:1.827,barrel:1.449,vault:.705}[stationCraft(p.id)?.roof];
 if(!p.gateway)outerEnd(k,vaultRise?{...p,roomHeight:p.roomHeight-vaultRise}:p,c,o,signs);
 if(!paid||p.glass)backdropSkirt(k,p);
 if(openSection)outdoorRetaining(k,p,connection.start);
 if(!paid){
  if(p.glx)addExtensionApproach(k,p,o,signs);else addParkwayApproach(k,p,o);
 }
 const skyGain=section?.spec.skyGain??1,lightGain=section?.spec.lightGain??1;
 const lighting=p.gateway&&cityLight({scene,renderer,skySource,skyEnv,quality});
 const sky=lighting?.ambient??new T.HemisphereLight(section?.spec.sky??0xfaf7e8,0x9f8a74,1.55*skyGain);
 const sun=lighting?.sun??new T.DirectionalLight(0xffefda,.65);
 sun.position.set(-2,5,3);
 const light=new T.PointLight(section?.spec.light??(p.glass?0xdff9ff:0xffebc9),19*lightGain,9.1,1.76);
 light.position.set(.86,t+2.63,-gate+1.961);
 scene.add(sky,sun,light);
 // The mounted hall has no separate ambient/sun contribution. Small,
 // fixed practical pools are confined to each real fluorescent bay:
 // the source platform must not relight just because the rider turns.
 if(physicalRoom){
  const fixture=(x,y,s,power,reach)=>{
   const f=new T.PointLight(0xfff0e0,power,reach,2);
   f.position.set(x,y,-s);scene.add(f);
  };
  const first=p.cutStart+.93;
  for(let s=first;s<hall-.59;s+=3.05)fixture(0,2.54,s,16.2,4.30);
  fixture(-w*.42,t+roomLampY(),hall+2.07,33.4,6.34);
  fixture(w*.42,t+roomLampY(),hall+4.31,29.6,6.41);
  fixture(0,t+roomLampY(),rear-1.82,27.1,5.71);
  function roomLampY(){return Math.min(2.55,p.roomHeight-.49)}
 }
 if(quality!=='low'){
  const fill=new T.PointLight(0xe3f8ff,11,8.32,1.7);
  fill.position.set(-1.36,t+2.451,-hall-1.22);
  scene.add(fill);
 }
 // Reuse the world's loaded Boston panorama, not a second HDR texture or
 // second renderer. Only the sky mesh transform is local to this walk.
 const canopy=!openSection&&(!paid||p.glass)&&skySource?.clone(false);
 if(canopy)scene.add(canopy);
 const machinery=porterMachinery(k,p);
 k.finish();
 const crowd=lobbyCommuters(k,p,quality,reduced,actorFactory);
 const beltRiders=porterCrowd(k,p,quality,reduced,actorFactory);
 let street;
 if(p.gateway){
  const interior=scene.children.filter(o=>o.visible&&(o.isGroup||o.isMesh)&&o!==lighting?.sky);
  const anchor=scene.children.length;
  const entry=buildStreetEntry(k,p,c,o);
  k.finish();
  for(const obj of scene.children.slice(anchor)){
   if(!obj.isMesh||obj.material?.transparent||obj.material?.isMeshBasicMaterial)continue;
   obj.castShadow=!!p.gateway.steps;obj.receiveShadow=true;
  }
  street=streetWorld({scene,renderer,profile:p,entry,interior,quality,reduced,actorFactory,lighting});
 }
 const openRoot=openSection?new T.Group():null;
 if(openRoot){
  openRoot.name='Reconstructed open approach · '+o.station;
  for(const obj of [...scene.children])openRoot.add(obj);
  scene.add(openRoot);
 }
 const day=new T.Color(0x9cc4e5),nightSky=new T.Color(0x0a1324);
 const lightDay=new T.Color(1.48,1.763,1.87),lightNight=new T.Color(.047,.072,.095);
 let disposed=false;
 function pose(progress=0,x=0,passage=null){
  if(passage?.street){
   const r=streetPose(p.gateway,passage.street);
   return {position:V(r.x,r.y,r.s),axis:r.axis??0,quaternion:new T.Quaternion().setFromEuler(new T.Euler(r.pitch,r.axis??0,0,'YXZ'))};
  }
  if(p.ramps){
   const r=rampPosition(passage??{hall:{profile:p},step:progress*p.length,x});
   return {position:V(r.x,r.y+1.61,r.s),quaternion:new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.atan(r.slope)*.61-.052)};
  }
  const d=clamp(progress,0,1)*p.length,s=p.at(d),l=p.lateral(d);
  if(p.shaft&&passage?.flight){
   const f=flightPose(passage,s);
   return {position:V(f.x,f.y,s),yawOffset:f.yaw,quaternion:new T.Quaternion().setFromEuler(new T.Euler(f.pitch,f.yaw,0,'YXZ'))};
  }
  const slope=(p.floor(s+1.24)-p.floor(s-1.12))/2.36;
  let pitch=Math.atan(slope)*.41-.04;
  if(p.shaft&&passage?.back){
   // Looking down the long fixed stair needs a lower vanishing point
   // than a flat lobby. Smooth over a landing rather than nodding each
   // time a foot crosses the boundary between flights.
   const angle=Math.atan((p.floor(s+1.96)-p.floor(s-2.04))*.25);
   pitch=angle*.94-.073;
  }
  const lip=connection?clamp(s/1.4,0,1):1;
  pitch=-.052+(pitch+.052)*lip;
  return {position:V(clamp(x,-l,l),p.eye(s)+(connection?.01:0),s),
   quaternion:new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pitch)};
 }
 function update({dt,eye,reduced,night=0,wet=0,ordinal,weather,time,solar,passage,camera,hour}={}){
  if(disposed)return;
  machinery?.update(passage?.shaftClock??time??0);
  if(canopy&&eye){
   canopy.position.copy(eye);
   const u=canopy.material.uniforms;
   u.t.value=time??0;u.night.value=night;
   if(solar)u.solar.value.set(solar.x,solar.y,solar.z);
   u.weather.value=weather==='clear'?0:weather==='clouds'?.62:weather==='mist'?.78:.93;
   u.hazeAmount.value=weather==='mist'?1:0;
  }
  const dark=clamp(night+wet*.19,0,1);
  m.sidelight.color.lerpColors(lightDay,lightNight,dark);
  if(p.surface){
   scene.background.lerpColors(day,nightSky,dark);scene.fog.color.copy(scene.background);
   scene.fog.density=weather==='mist'?.019:.0087;
   sky.intensity=1.71-dark*.927;sun.intensity=2.11-dark*2.04;light.intensity=4+dark*15;
  }else if(p.glass){
   scene.background.lerpColors(day,nightSky,dark);scene.fog.color.copy(scene.background);
   scene.fog.density=weather==='mist'?.019:.0079;
   sky.intensity=(2.06-.635*dark)*skyGain;sun.intensity=.88-.66*dark;
  }
  street?.update({dt,eye,reduced,night,wet,ordinal,weather,time,solar,passage,camera,hour});
  signs.update(readPlatform?.());
  outlook?.update({night,wet,ordinal});
  crowd.update({dt,eye,reduced});
  beltRiders?.update({dt,eye,passage,reduced,time});
 }
 return {scene,profile:p,streetProfile:p.gateway,street,outlook:outlook?.stats,length:p.length,pose,openSection:openRoot,exposure:1.055,people:beltRiders?[...crowd.people,...beltRiders.riders]:crowd.people,update,
  dispose(){if(disposed)return;disposed=true;if(canopy)scene.remove(canopy);street?.dispose();outlook?.dispose();crowd.dispose();beltRiders?.dispose();machinery?.dispose();k.dispose()}};
}
