import {Batch,clamp,frame,rrect,silk,mix} from './trainGeo.js';
import {carSideX,insideFloor,sideDoors} from './trainSpec.js';

const HALF_GAUGE=.7175;
export const bodyHalf=p=>p.length*.5-(p.heritage?.12:.19);
export const roofY=(p,u)=>p.shoulder+(p.H-p.shoulder)*Math.pow(Math.max(0,1-u*u),.59);
export const cabOffset=p=>p.id==='pcc'?1.57:p.articulated?1.42:1.99;
const beltY=p=>p.heritage?p.windowBottom-.061:p.articulated?p.windowBottom-.24:p.threshold+.19;

function skin(batch,p,m,s,y0,y1,z0,z1,off=0){
  if(z1-z0<.001||y1-y0<.001)return;
  const X=y=>s*(carSideX(p,y)+off);
  const points=[y0,...[p.threshold,p.windowBottom,p.windowTop].filter(y=>y>y0&&y<y1),y1];
  const texY=y=>m.name==='brushed carbody'?(y-p.sill)/(p.shoulder-p.sill):y*.4;
  for(let i=1;i<points.length;i++){
    const yA=points[i-1], yB=points[i], v0=texY(yA),v1=texY(yB);
    batch.quad(m,[X(yA),yA,z0],[X(yA),yA,z1],[X(yB),yB,z1],[X(yB),yB,z0],
      [[z0/2.7,v0],[z1/2.7,v0],[z1/2.7,v1],[z0/2.7,v1]]);
  }
}
function segments(lo,hi,w,desired=0) {
  if(hi-lo<.35)return [];
  const nn=desired||Math.max(1,Math.floor((hi-lo+.14)/(w+.12)));
  const pitch=(hi-lo)/nn, inset=nn===1?Math.max(.09,(hi-lo-w)*.5):Math.max(.045,(pitch-w)*.5);
  return Array.from({length:nn},(_,i)=>[lo+i*pitch+inset,lo+(i+1)*pitch-inset])
    .filter(([a,b])=>b-a>.26);
}
function quarterWindows(p,lo,hi,cabFront,cabBack) {
  let spans=[];
  if(cabFront && !p.heritage && !p.articulated) {
    const cabEnd=-bodyHalf(p)+cabOffset(p);
    if(lo<cabEnd && hi>cabEnd+.4) {
      spans.push(...segments(lo,cabEnd,p.id==='blue'?.79:1.00,1));lo=cabEnd+.06;
    }
  }
  if(cabBack && !p.heritage && !p.articulated) {
    const cabStart=bodyHalf(p)-cabOffset(p);
    if(hi>cabStart&&lo<cabStart-.4) {
      spans.push(...segments(cabStart,hi,p.id==='blue'?.79:1.00,1));hi=cabStart-.06;
    }
  }
  const width=p.heritage?.92:p.id==='type7'?1.15:p.id==='type8'?1.44:p.id==='type9'?1.51:1.53;
  const n=p.heritage?Math.max(1,Math.round((hi-lo)/.95)):Math.max(1,Math.round((hi-lo)/1.84));
  spans.push(...segments(lo,hi,width,n));return spans.sort((a,b)=>a[0]-b[0]);
}

function sideRun(batch,m,p,at,s,lo,hi,cabFront,cabBack){
  if(hi-lo<.02)return [];
  const wb=p.windowBottom,wt=p.windowTop;
  const by=beltY(p);
  const ws=quarterWindows(p,lo,hi,cabFront,cabBack);
  const off=.003;
  const pr=(z,y)=>[s*(carSideX(p,y)+off),y,z];
  const ip=(z,y)=>[s*(carSideX(p,y)-.09),y,z];
  const gl=(z,y)=>[s*(carSideX(p,y)-.018),y,z];
  const outer=rrect(lo,wb,hi,wt,.002,1);
  const holes=ws.map(([a,b])=>rrect(a,wb+.025,b,wt-.025,p.heritage?.052:.084));
  const radius=p.heritage?.058:.095;
  const low=clamp(by,p.sill+.05,wb);
  skin(batch,p,p.heritage?m.paint:m.trim,s,p.sill,Math.min(low,p.sill+.085),lo,hi);
  if(p.heritage) {
    skin(batch,p,m.paint,s,p.sill+.085,wb,lo,hi);
    skin(batch,p,m.rubber,s,low-.026,low+.034,lo,hi,.016);
    skin(batch,p,m.silver,s,low-.009,low+.007,lo,hi,.021);
  } else if(p.articulated) {
    skin(batch,p,m.paint,s,p.sill+.085,Math.min(wb,p.sill+.73),lo,hi);
    skin(batch,p,m.shell,s,Math.min(wb,p.sill+.73),wb,lo,hi);
    if(p.id==='type7')skin(batch,p,m.paint,s,wb-.12,wb-.07,lo,hi,.004);
  } else {
    skin(batch,p,m.shell,s,p.sill+.085,wb,lo,hi);
    const loBand=p.heavyOld?p.sill+.123:p.id==='red18'?p.threshold+.115:p.threshold+.06;
    const hiBand=p.heavyOld?p.windowBottom-.076:p.id==='red18'?p.windowBottom-.216:p.threshold+.29;
    skin(batch,p,m.paint,s,loBand,hiBand,lo,hi,.009);
    skin(batch,p,m.silver,s,hiBand+.008,hiBand+.030,lo,hi,.012);
  }
  batch.shape(m.shell,outer,holes,pr);
  batch.shape(m.ivory,outer,holes,ip);
  skin(batch,p,m.shell,s,wt,p.shoulder,lo,hi);
  skin(batch,p,m.ivory,s,insideFloor(p,(lo+hi)/2),wb,lo,hi,-.09);
  skin(batch,p,m.ivory,s,wt,p.shoulder,lo,hi,-.09);
  if(!p.heritage){
    skin(batch,p,m.rubber,s,wt+.025,wt+.032,lo,hi,.012);
    skin(batch,p,m.silver,s,p.shoulder-.020,p.shoulder+.006,lo,hi,.012);
    skin(batch,p,m.silver,s,p.sill,p.sill+.025,lo,hi,.015);
  }
  for(const [a,b] of ws) {
    frame(batch,m.rubber,a-.029,wb+.012,b+.029,wt-.012,radius,.046,(z,y)=>[s*(carSideX(p,y)+.021),y,z]);
    frame(batch,m.polymer,a-.012,wb+.013,b+.012,wt-.013,radius,.048,(z,y)=>[s*(carSideX(p,y)-.103),y,z]);
    const ho=rrect(a+.02,wb+.049,b-.02,wt-.049,Math.max(.024,radius-.04));
    batch.shape(m.glass,ho,[],gl);
    const c=(a+b)*.5;
    if(p.heritage) {
      skin(batch,p,m.ivory,s,wb+(wt-wb)*.49,wb+(wt-wb)*.52,a,b,.019);
      batch.box(m.chrome,s*(carSideX(p,wb+.398)-.106),wb+.393,c,.023,.031,b-a-.018);
    }
    if(p.id==='type7')skin(batch,p,m.rubber,s,wb+(wt-wb)*.78,wb+(wt-wb)*.795,a,b,.016);
    batch.box(m.polymer,s*(carSideX(p,wb)-.107),wb+.012,c,.046,.029,b-a+.059);
    if(!p.heritage){
      batch.box(m.ivory,s*(carSideX(p,wt+.10)-.12),wt+.105,c,.059,.163,Math.min(.50,b-a));
      batch.box(m.silver,s*(carSideX(p,wb)-.08),wb-.027,c,.03,.021,b-a+.10);
    }
  }
  if(hi-lo>2.0) {
    const addId=(cabFront&&lo<-p.length*.28)||(cabBack&&hi>p.length*.28);
    if(addId)silk(batch,at,'sideSerial',[s*(carSideX(p,wt+.19)+.016),wt+.19,(lo+hi)*.5],.48,.165,[0,0,-s]);
  }
  return ws;
}
function doorway(batch,m,p,at,s,z,leafBuckets,doors) {
  const W=p.doorW,a=z-W/2,b=z+W/2;
  const floor=insideFloor(p,z);
  const low=p.id==='type7'||p.heritage?p.threshold-.32:floor;
  const top=Math.min(p.shoulder-.12,floor+p.doorH);
  const xb=y=>s*(carSideX(p,y)+.024);
  const xg=y=>s*(carSideX(p,y)-.014);
  const ip=y=>s*(carSideX(p,y)-.105);
  const signR=[0,0,-s];
  skin(batch,p,p.heritage?m.paint:m.shell,s,p.sill,low,a,b);
  skin(batch,p,m.shell,s,top,p.shoulder,a,b);
  skin(batch,p,m.ivory,s,top,p.shoulder,a,b,-.1);
  frame(batch,m.rubber,a-.050,low-.016,b+.050,top+.040,.042,.063,(x,y)=>[xb(y),y,x]);
  batch.box(m.silver,s*(carSideX(p,low)-.058),low-.010,z,.233,.051,W-.018);
  for(let i=0;i<5;i++)batch.box(m.rubber,s*(carSideX(p,low)-.142+i*.037),low+.017,z,.006,.002,W-.019);
  batch.box(m.rail,s*(carSideX(p,low)-.004),low+.019,z,.018,.006,W-.019);
  batch.box(m.chrome,s*(carSideX(p,top)-.108),top,z,.229,.046,W+.05);
  if(!p.heritage){
    batch.box(m.rubber,s*(carSideX(p,top+.053)+.014),top+.051,z-.414,.023,.10,.163);
    batch.box(s<0?m.portDoor:m.starDoor,s*(carSideX(p,top+.053)+.027),top+.051,z-.414,.018,.071,.124);
  }
  silk(batch,at,'exit',[s*(carSideX(p,top+.10)-.13),top+.099,z],.260,.102,[0,0,s]);
  if(!p.heritage && Math.abs(z)<p.length*.29) {
    silk(batch,at,'accessible',[s*(carSideX(p,low+.69)+.008),low+.69,b+.175],.148,.148,signR);
  }
  if(p.heritage||p.id==='type7'||(floor>p.floor+.12&&p.articulated)){
    const n=p.id==='type7'?3:2;
    for(let i=0;i<n;i++){
      const y=(p.heritage||p.id==='type7'?low-.012:floor-.41)+i*.139;
      batch.box(m.silver,s*(carSideX(p,low)-.038+i*.042),y,z,.23,.055,W-.05);
      batch.box(m.rubber,s*(carSideX(p,low)-.047+i*.042),y+.034,z,.18,.021,W-.067);
    }
  }
  if(p.heritage){
    // Two folding panels on each jamb of the single right-side entrance.
    const winLo=p.windowBottom-.040,winHi=top-.09;
    const hingeX=s*(carSideX(p,winLo)-.043);
    const slab=(B,u,v)=>{
      const window=rrect(u+.033,winLo,v-.033,winHi,.025);
      B.shape(m.paint,rrect(u,low+.012,v,winLo-.037,.012),[],(z0,y)=>[hingeX+s*.010,y,z0]);
      B.shape(m.shell,rrect(u,winLo-.037,v,top-.014,.017),[window],(z0,y)=>[hingeX+s*.010,y,z0]);
      B.shape(m.ivory,rrect(u,low+.012,v,top-.014,.018),[window],(z0,y)=>[hingeX-s*.043,y,z0]);
      frame(B,m.rubber,u+.022,winLo-.009,v-.022,winHi+.009,.041,.019,(z0,y)=>[hingeX+s*.015,y,z0]);
      B.shape(m.glass,rrect(u+.039,winLo+.006,v-.039,winHi-.006,.018),[],(z0,y)=>[hingeX-s*.011,y,z0]);
      B.box(m.rubber,hingeX+s*.012,winLo-.034,(u+v)*.5,.020,.022,v-u);
      B.box(m.rubber,hingeX-s*.002,low+.47,v-.003,.029,.89,.009);
    };
    for(const dir of [-1,1]){
      const edge=dir<0?a+.024:b-.024;
      const middle=dir<0?z-.008:z+.008, split=(edge+middle)*.5;
      const A=new Batch(),B=new Batch();
      slab(A,Math.min(edge,split)+.004,Math.max(edge,split)-.004);
      slab(B,Math.min(split,middle)+.004,Math.max(split,middle)-.004);
      const fold={x:hingeX,z:edge,pin:split};
      doors.push({batch:A,inner:B,s,dir,fold});
    }
    return;
  }
  for(const dir of [-1,1]){
    const edge0=dir<0?a+.022:z+.009,edge1=dir<0?z-.009:b-.022;
    const c=(edge0+edge1)*.5;
    const r=p.heritage?.034:.072;
    const winLo=clamp(p.windowBottom-(p.articulated?.15:0),low+.44,top-.37);
    const winHi=top-.125;
    const outer=rrect(edge0,low+.015,edge1,top-.014,.041);
    const hole=rrect(edge0+.077,winLo,edge1-.077,winHi,r);
    const leaf=leafBuckets.get(dir);
    leaf.shape(p.heritage?m.paint:p.heavyOld?m.shell:m.silver,outer,[hole],(z0,y)=>[xb(y)-s*.018,y,z0]);
    leaf.shape(m.ivory,outer,[hole],(z0,y)=>[ip(y)+s*.027,y,z0]);
    if(p.heritage)leaf.shape(m.shell,rrect(edge0,winLo-.061,edge1,top-.016,.030),[hole],(z0,y)=>[xb(y)-s*.015,y,z0]);
    frame(leaf,m.rubber,edge0+.062,winLo-.009,edge1-.062,winHi+.009,r+.011,.036,(z0,y)=>[xb(y)-s*.004,y,z0]);
    frame(leaf,m.rubber,edge0+.061,winLo-.009,edge1-.061,winHi+.009,r+.011,.036,(z0,y)=>[ip(y)+s*.017,y,z0]);
    leaf.shape(m.glass,rrect(edge0+.088,winLo+.011,edge1-.088,winHi-.011,r-.016),[],(z0,y)=>[xg(y),y,z0]);
    if(!p.heritage){
      const stripLo=p.articulated?Math.min(low+.20,p.sill+.71):p.heavyOld?low+.027:p.id==='red18'?p.threshold+.115:low+.069;
      const stripHi=p.articulated?Math.min(low+.59,p.sill+.84):p.heavyOld?Math.min(winLo-.012,p.windowBottom-.076):p.id==='red18'?p.windowBottom-.216:low+.28;
      skin(leaf,p,m.paint,s,stripLo,stripHi,edge0,edge1,.012);
    } 
    const ez=dir<0?edge1-.014:edge0+.014;
    leaf.box(m.rubber,xg((low+top)/2),(low+top)/2,ez,.044,top-low-.055,.023);
    silk(leaf,at,'door',[ip(winLo-.069)+s*.018,winLo-.069,c],.228,.108,[0,0,s]);
    if(p.id==='type9') {
      leaf.box(m.rubber,xb(low+.94)+s*.009,low+.94,ez-dir*.085,.023,.112,.11);
      leaf.box(m.rail,xb(low+.94)+s*.023,low+.94,ez-dir*.085,.018,.062,.059);
    }
    if(p.heritage||p.id==='type7'||p.id==='type8') {
      const mid=(edge0+edge1)/2;
      leaf.rod(m.chrome,[xb(low+.035)-s*.012,low+.035,mid],[xb(top-.030)-s*.012,top-.030,mid],.014,5);
    }
  }
}

export function sectionBody({staticBatch:batch,m,p,atlas,doors,lo,hi,cabFront=false,cabBack=false}) {
  for(const side of [-1,1]){
    const s=side,D=sideDoors(p,s).filter(z=>z>=lo && z<=hi);
    const leaves=new Map([[-1,new Batch()],[1,new Batch()]]);
    let cursor=lo;
    for(const z of D) {
      const low=z-p.doorW*.5;
      if(low>cursor)sideRun(batch,m,p,atlas,s,cursor,low,cabFront,cabBack);
      doorway(batch,m,p,atlas,s,z,leaves,doors);
      cursor=z+p.doorW*.5;
    }
    if(cursor<hi)sideRun(batch,m,p,atlas,s,cursor,hi,cabFront,cabBack);
    if(D.length&&!p.heritage)for(const [dir,b] of leaves)doors.push({batch:b,s,dir,distance:p.doorW*.49});
  }
  const mid=(lo+hi)/2;
  batch.box(m.primer,0,p.sill+.026,mid,p.width-.258,.099,hi-lo);
  batch.box(m.deck,0,insideFloor(p,mid)-.035,mid,p.width-.249,.065,hi-lo,0,0,0,(x,y,z)=>[x*.76,z*.76]);
  if(p.articulated&&(p.id==='type8'||p.id==='type9')) {
    const dz=p.id==='type9'?6.62:6.25, step=insideFloor(p,dz+.01)-p.floor;
    const a=Math.abs(lo)>Math.abs(hi)?lo:hi;
    const L=Math.abs(a)-dz;
    if(L>.10) {
      batch.box(m.deck,0,p.floor+step*.5-.002,Math.sign(a)*(dz+.5*L),p.width-.45,step,L,0,0,0,(x,y,z)=>[x*.76,z*.76]);
      batch.box(m.rail,0,p.floor+step+.005,Math.sign(a)*dz,p.width-.54,.013,.041);
      if(step>.35)batch.box(m.deck,0,p.floor+.115,Math.sign(a)*(dz-.125),p.width-.51,.23,.25,0,0,0,(x,y,z)=>[x*.76,z*.76]);
    }
  }
  const n=14;
  for(let j=0;j<n;j++){
    const a=-1+2*j/n,b=-1+2*(j+1)/n;
    const x=carSideX(p,p.shoulder);
    const A=[a*x,roofY(p,a)],B=[b*x,roofY(p,b)];
    batch.quad(m.roof,[...A,lo],[...A,hi],[...B,hi],[...B,lo],[[lo*.5,a],[hi*.5,a],[hi*.5,b],[lo*.5,b]]);
  }
  for(const z of [lo+.14,hi-.14]) {
    batch.rod(m.silver,[-p.width*.429,p.shoulder-.006,z],[p.width*.429,p.shoulder-.006,z],.015,5);
  }
}

function wheelSet(b,m,p,z) {
  const y=p.wheel;
  b.rod(m.primer,[-1.19,y,z],[1.19,y,z],.071,8);
  for(const s of [-1,1]){
    b.rod(m.wheel,[s*(HALF_GAUGE-.09),y,z],[s*(HALF_GAUGE+.085),y,z],p.wheel,18);
    b.rod(m.primer,[s*(HALF_GAUGE-.10),y,z],[s*(HALF_GAUGE+.13),y,z],p.wheel*.79,14);
    b.rod(m.wheel,[s*(HALF_GAUGE+.125),y,z],[s*(HALF_GAUGE+.22),y,z],.136,12);
    b.rod(m.primer,[s*(HALF_GAUGE+.18),y,z],[s*(HALF_GAUGE+.242),y,z],.083,10);
    b.box(m.primer,s*(HALF_GAUGE+.23),y+.034,z,.158,.245,.31);
    if(!p.heritage)b.rod(m.wheel,[s*(HALF_GAUGE-.071),y,z],[s*(HALF_GAUGE-.016),y,z],p.wheel*1.018,18);
  }
}
export function bogie(b,m,p,z,center=false) {
  const ay=p.wheel;
  const dist=center?p.bogieAxle*.88:p.bogieAxle;
  for(const d of [-1,1])wheelSet(b,m,p,z+d*dist*.5);
  b.box(m.primer,0,ay+.174,z,1.68,.213,dist+.27);
  if(!center)b.round(m.primer,0,ay+.06,z-.40,.68,.34,.71,.075);
  for(const s of [-1,1]){
    b.round(m.primer,s*.945,ay+.161,z,.17,.25,dist+.41,.03);
    b.box(m.wheel,s*.944,ay+.074,z,.175,.051,dist*.72);
    const cap=p.articulated&&!center?Math.min(insideFloor(p,z)-.038,ay+.703):ay+.705;
    const top=center?Math.min(p.floor-.109,ay+.449):Math.max(ay+.21,cap);
    b.rod(m.primer,[s*.925,ay+.10,z],[s*.925,Math.max(ay+.135,top-.24),z],.16,9);
    if(!center) {
      b.rod(m.rubber,[s*.97,ay+.18,z-.045],[s*1.024,top,z-.045],.118,9);
      for(let j=0;j<5;j++){
        const sy=mix(ay+.19,top-.018,j*.23);
        b.rod(m.primer,[s*1.027,sy,z-.045],[s*1.027,sy+.008,z-.045],.122,8);
      }
    }
    for(const d of [-1,1]){
      b.rod(m.rubber,[s*1.03,ay-.029,z+d*dist*.53],[s*.996,ay+.234,z+d*.34],.03,6);
      if(!p.articulated&&!p.heritage)b.box(m.wheel,s*1.19,ay-.011,z+d*.54,.23,.079,.287);
    }
  }
}
export function underside(b,m,p,lo,hi) {
  const mid=(lo+hi)*.5;
  b.box(m.primer,0,p.sill+.006,mid,p.width*.785,.129,hi-lo);
  if(p.heritage)return;
  for(const s of [-1,1]) {
    const N=Math.max(2,Math.floor((hi-lo)/3.15));
    for(let i=0;i<N;i++) {
      const z=lo+(hi-lo)*(i+.5)/N+(i%2?.18:-.33);
      if(Math.abs(Math.abs(z)-p.wheelbase)<.74)continue;
      const w=.84+(i%3)*.038, h=p.articulated?.214:.35, len=.86+(i%4)*.32;
      const y=p.sill-h*.49, x=s*p.width*(p.articulated?.25:.257);
      b.round(m.primer,x,y,z,w,h,len,.038);
      for(let j=0;j<11;j++)b.box(m.rubber,s*(Math.abs(x)+w*.499),y,z+(j/10-.5)*len*.78,.015,h*.33,.013);
      b.box(m.wheel,s*(Math.abs(x)+w*.503),y+h*.38,z,.027,.019,len+.018);
    }
    const x=s*p.width*.31;
    b.tube(m.rubber,[[x,p.sill-.12,lo+.25],[x,p.sill-.17,mix(lo,hi,.27)],[x+s*.106,p.sill-.14,mid],[x,p.sill-.17,mix(lo,hi,.75)],[x,p.sill-.18,hi-.25]],.033,6);
  }
}
function grille(b,m,x,y,z,W,L,offset) {
  b.round(m.roof,x,y,z,W,.151,L,.05);
  b.round(m.primer,x,y+.083,z,W*.86,.04,L*.93,.016);
  for(let j=0;j<14;j++)b.box(m.roof,x,y+.106,z+(j/13-.5)*L*.86,W*.82,.023,.027);
  b.box(m.silver,x+W*.47,y+.008,z+offset,.038,.09,L*.86);
}
export function overheadEquipment(b,m,p,lo,hi) {
  if(p.heritage){
    b.round(m.roof,0,p.H-.016,0,1.12,.25,3.54,.094);
    b.rod(m.primer,[.04,p.H+.02,-2.04],[.04,p.H+.056,4.13],.026,7);
    return;
  }
  const mid=(lo+hi)/2;
  const L=hi-lo;
  if(p.articulated) {
    grille(b,m,0,p.H+.009,mix(lo,hi,.33),p.width*.54,Math.min(2.48,L*.42),.025);
    grille(b,m,0,p.H+.008,mix(lo,hi,.72),p.width*.41,Math.min(1.56,L*.26),-.015);
    b.rod(m.primer,[p.width*.237,p.H-.03,lo+.66],[p.width*.237,p.H-.03,hi-.65],.041,6);
  } else {
    for(const a of [-1,1])grille(b,m,.048,p.H-.037,mid+a*L*.285,p.width*.455,Math.min(2.30,L*.18),.017);
    b.rod(m.roof,[-p.width*.30,p.H-.05,lo+.39],[-p.width*.30,p.H-.05,hi-.38],.037,6);
  }
}
