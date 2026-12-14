import {Batch,clamp,frame,rrect,silk,mix} from './trainGeo.js';
import {carSideX,insideFloor,sideDoors} from './trainSpec.js';
import {externalStyle,exteriorMaterials,frontOffset,sideServiceHatch,isCrrcStock,crrcSkirtHatch} from './trainExterior.js';
import {trainStair} from './train-stairs.js';
import {doorPortal,doorSill,pocketDoor} from './train-door.js';
import {trimWindow,printedWindowCards,sideDisplay} from './train-saloon-details.js';
import {saloonWindow,addSaloonReveal,doorWindowOpening,addDoorReveal} from './window-reveal.js';
import {PCC_BELT,pccSideMarkings,pccRoofVent,pccPortal} from './pcc-trim.js';

const HALF_GAUGE=.7175;
export const bodyHalf=p=>p.length*.5-(p.heritage?.12:.19);
export const roofY=(p,u)=>p.shoulder+(p.H-p.shoulder)*Math.pow(Math.max(0,1-u*u),p.heritage?.724:p.id==='type9'?.68:.59);
export const cabOffset=p=>p.id==='pcc'?1.57:p.articulated?1.42:1.99;
const band=p=>externalStyle(p).band;
const shellAt=(p,m,y)=>y>band(p)[0]&&y<band(p)[1]?(p.id==='pcc'?m.pccOrange:m.exteriorColor):m.shell;
const skinLivery=(b,p,m,s,lo,hi,z0,z1,off=0)=>{
  const ys=[lo,...band(p).filter(y=>y>lo&&y<hi),hi];
  for(let i=1;i<ys.length;i++)skin(b,p,shellAt(p,m,(ys[i-1]+ys[i])*.5),s,ys[i-1],ys[i],z0,z1,off);
};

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

function sideRun(batch,m,p,at,s,lo,hi,cabFront,cabBack,lowDetail){
  if(hi-lo<.02)return [];
  const wb=p.windowBottom,wt=p.windowTop;
  const ws=quarterWindows(p,lo,hi,cabFront,cabBack);
  const off=.003;
  const pr=(z,y)=>[s*(carSideX(p,y)+off),y,z];
  const ip=(z,y)=>[s*(carSideX(p,y)-.09),y,z];
  const gl=(z,y)=>[s*(carSideX(p,y)-.018),y,z];
  const outer=rrect(lo,wb,hi,wt,.002,1);
  const holes=ws.map(([a,b])=>rrect(a,wb+.025,b,wt-.025,p.heritage?.052:.084));
  const cuts=ws.map(([a,b])=>saloonWindow(p,a,b,lo,hi,lowDetail));
  const radius=p.heritage?.058:.095;
  const [lower,upper]=band(p);
  const type9=p.id==='type9',type7=p.id==='type7',type8=p.id==='type8';
  skinLivery(batch,p,m,s,p.sill,wb,lo,hi);
  if(p.heritage) {
    const {low,high,redLow}=PCC_BELT;
    skin(batch,p,m.pccMaroon,s,low,high,lo,hi,.008);
    skin(batch,p,m.pccMaroonShadow,s,low,redLow,lo,hi,.011);
    skin(batch,p,m.exteriorDark,s,p.shoulder-.027,p.shoulder-.009,lo,hi,.010);
    skin(batch,p,m.exteriorGrey,s,p.shoulder-.009,p.shoulder-.002,lo,hi,.009);
    skin(batch,p,m.exteriorDark,s,p.sill+.142,p.sill+.184,lo+.011,hi-.011,.014);
    skin(batch,p,m.exteriorGrey,s,p.sill+.172,p.sill+.184,lo+.011,hi-.011,.019);
    pccSideMarkings(batch,m,p,at,s,lo,hi,!lowDetail);
  } else if(type7){
    skin(batch,p,m.exteriorGrey,s,upper+.008,upper+.026,lo,hi,.010);
  } else {
    const aluminium=p.id==='blue'||p.id==='red18';
    if(aluminium){
      skin(batch,p,m.exteriorGrey,s,upper+.004,upper+.020,lo,hi,.010);
      skin(batch,p,m.exteriorDark,s,upper+.020,upper+.025,lo,hi,.010);
    }
    if(type9){
      skin(batch,p,m.exteriorColor,s,p.sill+.367,p.sill+.417,lo,hi,.008);
      skin(batch,p,m.exteriorGrey,s,p.sill+.417,p.sill+.428,lo,hi,.008);
    }
  }
  batch.shape(type9?m.exteriorColor:m.shell,outer,holes,pr);
  batch.shape(m.ivory,outer,cuts.map(q=>rrect(...q.open,q.segments)),ip);
  skinLivery(batch,p,m,s,wt,p.shoulder,lo,hi);
  skin(batch,p,m.ivory,s,insideFloor(p,(lo+hi)/2),wb,lo,hi,-.09);
  skin(batch,p,m.ivory,s,wt,p.shoulder,lo,hi,-.09);
  if(!p.heritage){
    skin(batch,p,m.exteriorDark,s,wt+.033,wt+.039,lo,hi,.011);
    skin(batch,p,m.exteriorGrey,s,p.shoulder-.021,p.shoulder+.008,lo,hi,.011);
    skin(batch,p,m.exteriorDark,s,p.sill+.041,p.sill+.050,lo,hi,.015);
    skin(batch,p,m.exteriorGrey,s,p.sill+.010,p.sill+.031,lo,hi,.013);
  }
  if(externalStyle(p).flute){
    // Roll-formed 01800 service-band ridges, with a shaded underside and
    // narrow facing. Absent from the flat-sheet 1900/1400 series.
    const rows=Math.floor((p.windowBottom-upper-.067)/.052);
    for(let j=0;j<rows;j++){
      const y=upper+.042+j*.052;
      skin(batch,p,m.exteriorGrey,s,y,y+.012,lo+.016,hi-.016,.012);
      skin(batch,p,m.exteriorDark,s,y-.003,y,lo+.019,hi-.019,.010);
    }
    for(const y of [p.windowTop+.184,p.windowTop+.230,p.windowTop+.276]){
      skin(batch,p,m.exteriorGrey,s,y,y+.009,lo+.016,hi-.016,.012);
    }
  }
  for(const [i,[a,b]] of ws.entries()) {
    const rim=(z,y)=>[s*(carSideX(p,y)+.010),y,z];
    if(!lowDetail)frame(batch,m.exteriorGrey,a-.041,wb+.005,b+.041,wt-.005,radius+.009,.041,rim);
    frame(batch,m.rubber,a-.024,wb+.013,b+.024,wt-.013,radius,.042,(z,y)=>[s*(carSideX(p,y)+.022),y,z]);
    addSaloonReveal({b:batch,m,p,s,cut:cuts[i],low:lowDetail});
    const ho=rrect(a+.02,wb+.049,b-.02,wt-.049,Math.max(.024,radius-.04),lowDetail?2:4);
    batch.shape(m.glass,ho,[],gl);
    const c=(a+b)*.5;
    const end=Math.abs(c)>bodyHalf(p)-3.0;
    if(p.heritage||type7||type9&&end) {
      const paneY=wb+(wt-wb)*(p.heritage?.52:type7?.780:.61);
      skin(batch,p,p.heritage?m.ivory:m.exteriorGrey,s,paneY,paneY+.018,a,b,.014);
      if(type9&&end&&!lowDetail)frame(batch,m.exteriorGrey,a+.1,wb+.15,b-.099,wt-.112,.044,.018,rim);
      if(p.heritage)batch.box(m.chrome,s*(carSideX(p,paneY)-.106),paneY,c,.023,.031,b-a-.018);
    }
    if(!p.heritage&&!lowDetail){
      batch.box(m.ivory,s*(carSideX(p,wt+.10)-.12),wt+.105,c,.059,.163,Math.min(.50,b-a));
      trimWindow(batch,m,p,s,a,b,!lowDetail);
    }
  }
  if(!lowDetail){
    printedWindowCards(batch,m,p,at,s,lo,hi,ws);
    sideDisplay(batch,m,p,at,s,lo,hi,ws);
  }
  const clen=hi-lo, mid=(hi+lo)*.5;
  if(isCrrcStock(p)&&clen>1.58&&!lowDetail){
    const z=mid+(mid<0?.11:-.14);
    crrcSkirtHatch(batch,m,p,s,z,clen>2.22?.257:.202);
  }
  if(clen>1.22&&!lowDetail){
    const isEnd=Math.abs(mid)>bodyHalf(p)-4.02;
    if(type9&&isEnd){
      sideServiceHatch(batch,m,p,s,mid,p.sill+.792,Math.min(1.09,clen*.87),.602,1);
    } else if(type8&&clen>2.3) {
      sideServiceHatch(batch,m,p,s,mid,p.sill+.374,Math.min(1.01,clen*.74),.329);
    } else if(type7&&clen>1.50&&isEnd) {
      const ya=p.sill+.55, za=mid;
      sideServiceHatch(batch,m,p,s,za,ya,.459,.291);
      for(let i=-4;i<=4;i++)batch.box(m.exteriorDark,s*(carSideX(p,ya+i*.024)+.022),ya+i*.024,za,.013,.008,.285);
    }
    if(p.heritage||type7){
      const y=p.sill-.16;
      const out=[[lo+.070,p.sill+.039],[hi-.070,p.sill+.039],[hi-.136,y+.032],[lo+.176,y+.013]];
      const inset=.045;
      const pr2=(z,yy)=>[s*(carSideX(p,Math.max(p.sill,yy))-inset),yy,z];
      // Wheel pockets: short shrouds don’t hang across the truck centres.
      for(const z1 of [-p.wheelbase,p.wheelbase]){
        if(z1<lo||z1>hi)continue;
        const e0=Math.max(lo+.054,z1-.91),e1=Math.min(hi-.054,z1+.91);
        if(e0>lo+.32)batch.shape(p.heritage?m.pccOrange:m.exteriorColor,[[lo+.07,p.sill+.04],[e0,p.sill+.04],[e0-.16,y],[lo+.18,y]],[],pr2);
        if(e1<hi-.32)batch.shape(p.heritage?m.pccOrange:m.exteriorColor,[[e1,p.sill+.04],[hi-.07,p.sill+.04],[hi-.15,y],[e1+.15,y]],[],pr2);
      }
      if(![-p.wheelbase,p.wheelbase].some(z=>z>=lo&&z<=hi))batch.shape(p.heritage?m.pccOrange:m.exteriorColor,out,[],pr2);
    }
  }
  if(!p.heritage&&hi-lo>2.0) {
    const addId=(cabFront&&lo<-p.length*.28)||(cabBack&&hi>p.length*.28);
    if(addId)silk(batch,at,'sideSerial',[s*(carSideX(p,wt+.19)+.016),wt+.19,(lo+hi)*.5],.48,.165,[0,0,-s]);
  }
  return ws;
}
const floorUV=(x,y,z)=>[x*.76+y*.41,z*.76+y*.25];
function stairsFor(p,lo,hi) {
  return [-1,1].flatMap(s=>sideDoors(p,s).filter(z=>z>=lo&&z<=hi).map(z=>trainStair(p,z,s)).filter(Boolean));
}
function deckWithWells(b,m,stairways,y,h,w,z0,z1,uv=null){
  if(z1-z0<.001)return;
  const touching=stairways.filter(stair=>stair.maxZ>z0&&stair.minZ<z1);
  const bounds=[z0,...touching.flatMap(stair=>[stair.minZ,stair.maxZ]).filter(z=>z>z0&&z<z1).sort((a,b)=>a-b),z1];
  for(let i=1;i<bounds.length;i++){
    const lo=bounds[i-1],hi=bounds[i],z=(lo+hi)*.5;
    if(hi-lo<.001)continue;
    let left=-w*.5,right=w*.5;
    for(const t of touching)if(z>=t.minZ&&z<=t.maxZ){
      if(t.side<0)left=Math.max(left,-t.inner);
      else right=Math.min(right,t.inner);
    }
    if(right-left>.001)b.box(m,(left+right)*.5,y,z,right-left,h,hi-lo,0,0,0,uv);
  }
}
function stairWell(b,m,p,t,lowDetail) {
  const {side:s,z,width,floor}=t;
  const base=Math.min(p.sill-.054,t.low-.046);
  // Each tread's horizontal support is exactly the shared span. The full
  // thickness below it creates risers without an overlapping hidden plane.
  for(const q of t.treads){
    const dz=q.maxX-q.minX,x=s*(q.minX+q.maxX)*.5,edge=.027;
    const riserH=q.y-base-.013;
    b.box(m.exteriorDark,x,base+riserH*.5,z,dz,riserH,width);
    b.box(m.deck,x-s*edge*.5,q.y-.0065,z,dz-edge,.013,width,0,0,0,floorUV);
    b.box(m.exteriorGrey,s*(q.maxX-edge*.5),q.y-.007,z,edge,.014,width);
    if(!p.heritage&&m.threshold)b.box(m.threshold,s*(q.maxX-edge*.52),q.y-.0025,z,edge*.72,.005,width-.028);
    if(!lowDetail)for(const k of [-1,1]){
      b.rod(m.wheel,[s*(q.maxX-.014),q.y-.016,z+k*(width*.5-.035)],
        [s*(q.maxX-.014),q.y-.006,z+k*(width*.5-.035)],.007,6);
    }
  }
  const topTread=t.treads.at(-1).y;
  const h=Math.max(.016,floor-topTread);
  b.box(m.exteriorDark,s*(t.inner-.006),topTread+h*.5-.004,z,.016,h,width+.003);
  b.box(m.exteriorGrey,s*(t.inner-.015),floor-.008,z,.030,.016,width);
  for(const k of [-1,1]){
    // Side cheeks bridge the gap from the working shutter to the inner
    // landing. They lie wholly outside the traversable depth/width.
    const z0=z+k*(width*.5+.019),inside=t.inner,outer=t.outer;
    const a=[s*(outer-.001),base,z0],c=[s*(outer-.001),t.sillY+.013,z0];
    const d=[s*inside,floor,z0],e=[s*inside,base,z0];
    b.quad(m.exteriorGrey,a,c,d,e);
    b.rod(m.exteriorDark,c,d,.009,5);
  }
}
function doorway(batch,m,p,at,s,z,leafBuckets,doors,lowDetail,doorOrdinal,detail) {
  const W=p.doorW,a=z-W/2,b=z+W/2;
  const floor=insideFloor(p,z), stair=trainStair(p,z,s);
  const low=stair?.low??floor;
  const top=Math.min(p.shoulder-.12,floor+p.doorH);
  const xb=y=>s*(carSideX(p,y)+.024);
  const xg=y=>s*(carSideX(p,y)-.014);
  const ip=y=>s*(carSideX(p,y)-.105);
  const signR=[0,0,-s],crrc=pocketDoor(p),close=crrc&&!lowDetail;
  skinLivery(batch,p,m,s,p.sill,low,a,b);
  skinLivery(batch,p,m,s,top,p.shoulder,a,b);
  skin(batch,p,m.ivory,s,top,p.shoulder,a,b,-.1);
  if(!lowDetail)frame(batch,m.exteriorGrey,a-.057,low-.024,b+.057,top+.050,.057,.046,(x,y)=>[xb(y)-s*.008,y,x]);
  frame(batch,m.rubber,a-.047,low-.016,b+.047,top+.040,.048,.045,(x,y)=>[xb(y),y,x]);
  if(!lowDetail&&(p.id==='type8'||p.id==='type9')){
    const y=top-.02;
    for(const z0 of [a-.034,b+.034]){
      batch.box(p.id==='type8'?m.exteriorRedLens:m.exteriorDark,s*(carSideX(p,y-.26)+.018),y-.278,z0,.022,.357,.045);
      batch.box(m.exteriorGrey,s*(carSideX(p,low+.29)+.024),low+.29,z0,.024,.224,.032);
    }
  }
  if(!stair&&!lowDetail)doorSill(batch,m,{s,z,w:W,y:low,x:carSideX(p,low),crrc,detail});
  else if(!stair) {
    batch.box(m.silver,s*(carSideX(p,low)-.058),low-.010,z,.233,.051,W-.018);
    for(let i=0;i<(lowDetail?2:5);i++)batch.box(m.rubber,s*(carSideX(p,low)-.142+i*.037),low+.017,z,.006,.002,W-.019);
    batch.box(m.rail,s*(carSideX(p,low)-.004),low+.019,z,.018,.006,W-.019);
    if(isCrrcStock(p)){
      const X=carSideX(p,low);
      batch.box(m.exteriorDark,s*(X+.018),low-.039,z,.090,.064,W+.073);
      batch.box(m.crrcZinc,s*(X+.051),low-.025,z,.033,.048,W+.041);
      batch.box(m.exteriorGrey,s*(X+.060),low-.005,z,.016,.008,W-.022);
      if(!lowDetail)for(const d of [-1,1])batch.box(m.wheel,s*(X+.034),low-.032,z+d*(W*.5-.050),.061,.038,.088);
    }
  }
  if(close)doorPortal(batch,m,at,{s,z,lo:low,hi:top,w:W,sideX:y=>carSideX(p,y),doorOrdinal,detail});
  batch.box(close?m.leaf:m.chrome,s*(carSideX(p,top)-.108),top+(close?.029:0),z,.229,.046,W+.05);
  if(!p.heritage&&!close){
    batch.box(m.rubber,s*(carSideX(p,top+.053)+.014),top+.051,z-.414,.023,.10,.163);
    batch.box(s<0?m.portDoor:m.starDoor,s*(carSideX(p,top+.053)+.027),top+.051,z-.414,.018,.071,.124);
  }
  silk(batch,at,'exit',[s*(carSideX(p,top+.10)-.13),top+.099,z],.260,.102,[0,0,s]);
  if(!p.heritage && Math.abs(z)<p.length*.29) {
    silk(batch,at,'accessible',[s*(carSideX(p,low+.69)+.008),low+.69,b+.175],.148,.148,signR);
  }
  if(stair)stairWell(batch,m,p,stair,lowDetail);
  if(p.heritage){
    // Two folding panels on each jamb of the single right-side entrance.
    const winLo=p.windowBottom-.040,winHi=top-.09;
    const hingeX=s*(carSideX(p,winLo)-.043);
    pccPortal(batch,m,p,z,low,top,hingeX,detail);
    const slab=(B,u,v)=>{
      const window=rrect(u+.034,winLo,v-.034,winHi,.043);
      const foot=rrect(u+.055,low+.204,v-.055,winLo-.156,.057);
      const outer=(z0,y)=>[hingeX+s*.010,y,z0];
      const inside=(z0,y)=>[hingeX-s*.043,y,z0];
      B.shape(m.pccOrange,rrect(u,low+.012,v,PCC_BELT.seam,.011),[foot],outer);
      B.shape(m.shell,rrect(u,PCC_BELT.seam,v,top-.014,.011),[window],outer);
      B.shape(m.ivory,rrect(u,low+.012,v,top-.014,.013),[window,foot],inside);
      B.box(m.pccMaroon,hingeX+s*.016,(PCC_BELT.high+PCC_BELT.low)*.5,(u+v)*.5,.011,PCC_BELT.high-PCC_BELT.low,v-u-.006);
      B.box(m.pccMaroonShadow,hingeX+s*.020,(PCC_BELT.low+PCC_BELT.redLow)*.5,(u+v)*.5,.008,PCC_BELT.redLow-PCC_BELT.low,v-u-.006);
      frame(B,m.rubber,u+.025,winLo-.010,v-.025,winHi+.011,.048,.015,(z0,y)=>[hingeX+s*.016,y,z0]);
      frame(B,m.rubber,u+.045,low+.194,v-.045,winLo-.145,.061,.017,(z0,y)=>[hingeX+s*.015,y,z0]);
      B.shape(m.glass,rrect(u+.039,winLo+.004,v-.039,winHi-.004,.035),[],(z0,y)=>[hingeX-s*.012,y,z0]);
      B.shape(m.pccDoorGlass,foot,[],(z0,y)=>[hingeX-s*.014,y,z0]);
      B.box(m.exteriorGrey,hingeX+s*.004,low+.071,(u+v)*.5,.011,.031,v-u-.012);
      if(detail)for(let j=0;j<4;j++){
        B.box(m.exteriorDark,hingeX-s*.020,low+.305+j*.135,(u+v)*.5,.011,.008,v-u-.118);
      }
      B.box(m.rubber,hingeX-s*.002,low+.47,v-.003,.029,.89,.009);
    };
    for(const dir of [-1,1]){
      const edge=dir<0?a+.024:b-.024;
      const middle=dir<0?z-.008:z+.008, split=(edge+middle)*.5;
      const A=new Batch(),B=new Batch();
      slab(A,Math.min(edge,split)+.004,Math.max(edge,split)-.004);
      slab(B,Math.min(split,middle)+.004,Math.max(split,middle)-.004);
      if(detail){
        const h=hingeX-s*.035;
        for(const y of [low+.215,winLo-.087,winHi+.027]){
          A.box(m.exteriorGrey,h,y,split-dir*.018,.018,.053,.030);
          A.rod(m.exteriorDark,[h,y-.033,split],[h,y+.033,split],.008,7);
          B.box(m.vent,h,y,split+dir*.018,.018,.052,.030);
        }
      }
      const fold={x:hingeX,z:edge,pin:split};
      doors.push({batch:A,inner:B,s,dir,z,fold});
    }
    return;
  }
  for(const dir of [-1,1]){
    const edge0=dir<0?a+.022:z+.009,edge1=dir<0?z-.009:b-.022;
    const c=(edge0+edge1)*.5;
    const r=crrc?.083:.072;
    const winLo=clamp(p.windowBottom-(crrc?.104:p.articulated?.15:0),low+.44,top-.37);
    const winHi=top-(crrc?.105:.125);
    const outer=rrect(edge0,low+.015,edge1,top-.014,crrc?.049:.041);
    const hole=rrect(edge0+.077,winLo,edge1-.077,winHi,r);
    const cut=doorWindowOpening(p,edge0+.077,winLo,edge1-.077,winHi,r,lowDetail);
    const leaf=leafBuckets.get(dir);
    if(pocketDoor(p)&&!lowDetail)leaf.pocketLimit=dir<0?a:b;
    leaf.shape(p.id==='type9'?m.exteriorColor:p.heavyOld||p.id==='type7'?m.shell:m.silver,outer,[hole],(z0,y)=>[xb(y)-s*.018,y,z0]);
    leaf.shape(p.id==='red'||p.id==='orange'||p.id==='blue'||!lowDetail&&(p.id==='type8'||p.id==='red18')?m.leaf:m.ivory,outer,[rrect(...cut.open,cut.n)],(z0,y)=>[ip(y)+s*.027,y,z0]);
    frame(leaf,m.rubber,edge0+.062,winLo-.009,edge1-.062,winHi+.009,r+.011,.036,(z0,y)=>[xb(y)-s*.004,y,z0]);
    addDoorReveal({b:leaf,m,p,s,cut});
    leaf.shape(m.glass,rrect(edge0+.088,winLo+.011,edge1-.088,winHi-.011,r-.016),[],(z0,y)=>[xg(y),y,z0]);
    if(!p.heritage){
      const [stripLo,stripHi]=band(p);
      const da=edge0+.009,db=edge1-.009;
      if(p.id==='type9'){
        skin(leaf,p,m.silver,s,low+.030,Math.min(stripLo-.003,winLo-.017),da,db,.009);
        skin(leaf,p,m.exteriorColor,s,p.sill+.367,p.sill+.410,da,db,.011);
        if(top>stripHi)skin(leaf,p,m.silver,s,stripHi,top-.029,da,db,.008);
      } else {
        skin(leaf,p,m.exteriorColor,s,Math.max(low+.019,stripLo),Math.min(winLo-.025,stripHi),da,db,.012);
      }
      if(p.id==='blue'||p.id==='red18')skin(leaf,p,m.exteriorGrey,s,stripHi+.004,stripHi+.017,da,db,.013);
      // Welded corner gussets and a replaceable toe plate.
      const y=low+.071;
      skin(leaf,p,m.exteriorGrey,s,y-.036,y+.009,da,db,.013);
      if(!lowDetail)for(const zz of [da+.041,db-.041])leaf.rod(m.exteriorDark,[xb(y)-s*.012,y,zz],[xb(y)+s*.004,y,zz],.008,6);
    }
    const ez=dir<0?edge1-.014:edge0+.014;
    // Both the inside and outside faces meet a continuous rubber seal.
    // A constant-depth box leaves a see-through slot on the tapered skirt.
    const centerline=z+dir*.009;
    const ys=[low+.011,low+.162,winLo,p.windowBottom,top-.011].sort((a,b)=>a-b);
    for(let i=1;i<ys.length;i++){
      const a=ys[i-1],b=ys[i];
      const face=(v,dz)=>[ip(v)+s*.016,v,centerline+dir*dz];
      const rim=(v,dz)=>[xb(v)-s*.003,v,centerline+dir*dz];
      const tip=-.0078;
      leaf.quad(m.rubber,face(a,tip),face(a,.016),face(b,.016),face(b,tip));
      leaf.quad(m.rubber,rim(a,tip),rim(a,.013),rim(b,.013),rim(b,tip));
      leaf.quad(m.rubber,rim(a,tip),rim(b,tip),face(b,tip),face(a,tip));
      // The stepped tongue closes the optical slit behind the two bumper
      // faces without overlapping either face or the neighbouring leaf.
      if(dir<0){
        const tongue=(y,dz)=>[rim(y,dz)[0]-s*.024,y,centerline+dir*dz];
        leaf.quad(m.rubber,tongue(a,-.018),tongue(a,.004),tongue(b,.004),tongue(b,-.018));
      }
      if(!lowDetail)leaf.rod(m.vent,face(a,.018),face(b,.018),crrc?.0055:.0035,5);
    }
    if(!lowDetail){
      for(const s0 of [-1,1]){
        const Q=low+.132;
        leaf.rod(m.chrome,[ip(Q)+s*.024,Q,c+s0*.233],[ip(Q)+s*.016,Q,c+s0*.233],.006,7);
      }
    }
    if(close){
      const toe=low+.083;
      if(detail){
        // Use the existing moving stainless batch rather than making
        // multiple extra drawables at every leaf throughout the consist.
        const kickLo=low+.046,kickHi=low+.207;
        leaf.shape(m.vent,rrect(edge0+.030,kickLo,edge1-.030,kickHi,.019,4),[],(z0,y)=>[ip(y)+s*.021,y,z0]);
        leaf.shape(m.vent,rrect(edge0+.035,kickHi-.011,edge1-.035,kickHi+.004,.004,2),[],(z0,y)=>[ip(y)+s*.0194,y,z0]);
      }
      if(detail)for(const d of [-1,1]){
        const zz=c+d*(Math.abs(edge1-edge0)*.5-.041);
        leaf.rod(m.exteriorGrey,[ip(toe)+s*.024,toe,zz],[ip(toe)+s*.016,toe,zz],.0052,6);
      }
      const y0=low+.043,y1=low+.103;
      leaf.shape(m.vent,rrect(edge0+.035,y0,edge1-.035,y1,.012,3),[],(z0,y)=>[ip(y)+s*.023,y,z0]);
      silk(leaf,at,'doorGlass',[xg(winLo+.155)-s*.003,winLo+.155,c],.135,.053,[0,0,s]);
    }else silk(leaf,at,'door',[ip(winLo-.069)+s*.018,winLo-.069,c],.228,.108,[0,0,s]);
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

export function sectionBody({staticBatch:batch,m,p,atlas,doors,lo,hi,cabFront=false,cabBack=false,detail='high'}) {
  exteriorMaterials(m,p,detail);
  const lowDetail=detail==='low';
  for(const side of [-1,1]){
    const s=side,D=sideDoors(p,s).filter(z=>z>=lo && z<=hi);
    // The Siemens train has individually released door pairs at Bowdoin.
    // Distant stock keeps its existing two batches per side.
    const selective=p.id==='blue'&&!lowDetail;
    const store=()=>new Map([[-1,new Batch()],[1,new Batch()]]);
    const leaves=selective?null:store();
    let cursor=lo;
    for(const [doorOrdinal,z] of D.entries()) {
      const low=z-p.doorW*.5;
      if(low>cursor)sideRun(batch,m,p,atlas,s,cursor,low,cabFront,cabBack,lowDetail);
      const local=selective?store():leaves;
      doorway(batch,m,p,atlas,s,z,local,doors,lowDetail,doorOrdinal,detail==='high');
      if(selective)for(const [dir,b] of local)doors.push({batch:b,s,dir,z,distance:p.doorW*.49});
      cursor=z+p.doorW*.5;
    }
    if(cursor<hi)sideRun(batch,m,p,atlas,s,cursor,hi,cabFront,cabBack,lowDetail);
    if(leaves&&D.length&&!p.heritage)for(const [dir,b] of leaves)doors.push({batch:b,s,dir,distance:p.doorW*.49,pocket:pocketDoor(p)&&!lowDetail});
  }
  const stairways=stairsFor(p,lo,hi);
  deckWithWells(batch,m.primer,stairways,Math.min(p.sill+.026,p.floor-.052),.099,p.width-.258,lo,hi);
  deckWithWells(batch,m.deck,stairways,p.floor-.0325,.065,p.width-.249,lo,hi,floorUV);
  if(p.articulated&&(p.id==='type8'||p.id==='type9')) {
    const dz=p.id==='type9'?6.62:6.25, step=insideFloor(p,dz+.01)-p.floor;
    const end=Math.abs(lo)>Math.abs(hi)?lo:hi;
    const sign=Math.sign(end),z0=Math.min(end,sign*dz),z1=Math.max(end,sign*dz);
    if(z1-z0>.10) {
      deckWithWells(batch,m.deck,stairways,p.floor+step*.5,step,p.width-.45,z0,z1,floorUV);
      batch.box(m.exteriorGrey,0,p.floor+step-.007,sign*dz,p.width-.54,.014,.038);
      if(step>.35)batch.box(m.deck,0,p.floor+.115,sign*(dz-.125),p.width-.51,.23,.25,0,0,0,floorUV);
    }
  }
  const n=18;
  for(let j=0;j<n;j++){
    const a=-1+2*j/n,b=-1+2*(j+1)/n;
    const x=carSideX(p,p.shoulder);
    const A=[a*x,roofY(p,a)],B=[b*x,roofY(p,b)];
    batch.quad(m.roof,[...A,lo],[...A,hi],[...B,hi],[...B,lo],[[lo*.5,a],[hi*.5,a],[hi*.5,b],[lo*.5,b]]);
  }
  const X=carSideX(p,p.shoulder);
  // Follow the actual side/roof/end-face intersection, including the return
  // into the nose. This covers the bare louvers where end cap sheets meet.
  if(!lowDetail)for(const z of [lo,hi]){
    const end=Math.sign(z);
    if(Math.abs(Math.abs(z)-(bodyHalf(p)-p.nose))>.006)continue;
    for(const s of [-1,1]){
      const f=y=>[s*(carSideX(p,y)+.007),y,end*(bodyHalf(p)-frontOffset(p,s*carSideX(p,y),y))];
      for(const [a,c] of [[p.sill,p.threshold],[p.threshold,p.windowBottom],[p.windowBottom,p.windowTop],[p.windowTop,p.shoulder]]){
        batch.rod(p.articulated||p.heritage?m.exteriorGrey:m.exteriorDark,f(a),f(c),p.heritage?.008:.009,5);
      }
      batch.rod(m.exteriorGrey,[s*X,p.shoulder,lo+.024],[s*X,p.shoulder,hi-.024],.013,6);
    }
  }
  for(const z of [lo+.14,hi-.14]) {
    batch.rod(m.silver,[-p.width*.429,p.shoulder-.006,z],[p.width*.429,p.shoulder-.006,z],.015,5);
  }
}

export function rollingAxle(b,m,p,low=false){
  const x=HALF_GAUGE,y=0,z=0,segments=low?12:18,rust=m.crrcRust??m.exteriorOxide;
  if(!low)b.rod(m.primer,[-1.19,y,z],[1.19,y,z],.071,8);
  for(const s of [-1,1]){
    b.rod(m.wheel,[s*(x-.087),y,z],[s*(x+.083),y,z],p.wheel,segments);
    if(low)continue;
    b.rod(m.exteriorGrey,[s*(x+.034),y,z],[s*(x+.076),y,z],p.wheel*.998,segments);
    b.rod(rust,[s*(x-.090),y,z],[s*(x+.095),y,z],p.wheel*.833,14);
    b.rod(m.exteriorDark,[s*(x+.096),y,z],[s*(x+.123),y,z],p.wheel*.671,14);
    if(!p.heritage)b.rod(m.wheel,[s*(x-.071),y,z],[s*(x-.016),y,z],p.wheel*1.018,segments);
    // A maintenance witness on the outer web makes rotation visible
    // without putting any texture or direction cue on the rail itself.
    b.box(m.exteriorGrey,s*(x+.097),p.wheel*.57,0,.006,.045,.014);
  }
}

function bearing(b,m,p,z) {
  const y=p.wheel,x=HALF_GAUGE,cast=m.crrcCast??m.primer;
  for(const s of [-1,1]){
    b.rod(m.wheel,[s*(x+.118),y,z],[s*(x+.207),y,z],.126,12);
    b.rod(m.exteriorOxide,[s*(x+.194),y,z],[s*(x+.228),y,z],.087,9);
    b.box(cast,s*(x+(p.heritage?.205:.230)),y+(p.heritage?.028:.040),z,p.heritage?.131:.158,.245,.31);
    b.rod(m.exteriorGrey,[s*(x+.308),y,z],[s*(x+.331),y,z],.071,12);
    if(isCrrcStock(p)){
      b.rod(cast,[s*(x+.285),y,z],[s*(x+.333),y,z],.106,12);
      b.rod(m.crrcZinc,[s*(x+.334),y,z],[s*(x+.340),y,z],.071,12);
    }
    for(const f of [0,1,2]){
      const theta=f*Math.PI*2/3;
      const Y=y+.054*Math.cos(theta),Z=z+.054*Math.sin(theta);
      b.rod(m.exteriorDark,[s*(x+.329),Y,Z],[s*(x+.341),Y,Z],.012,6);
    }
  }
}

export function bogie(b,m,p,z,center=false) {
  exteriorMaterials(m,p);
  const ay=p.wheel,modern=isCrrcStock(p),cast=m.crrcCast??m.exteriorOxide,rust=m.crrcRust??m.primer;
  const lowFloor=p.id==='type8'||p.id==='type9';
  // The low-floor articulation has enclosed wheel tops. Keep the visible
  // truck envelope below the deck wherever a component meets the flat bay,
  // without moving its axle or ground contact away from the rails.
  if(lowFloor)b.upperLimit=(a,c)=>Math.min(insideFloor(p,a),insideFloor(p,c),
    insideFloor(p,clamp(0,a,c)))-.045;
  const dist=center?p.bogieAxle*.88:p.bogieAxle;
  for(const d of [-1,1])bearing(b,m,p,z+d*dist*.5);
  const crossH=center?.179:.216;
  const coreY=Math.min(ay+.168,lowFloor?p.floor-crossH*.5-.011:Infinity);
  b.box(cast,0,coreY,z,1.68,crossH,dist*.51);
  b.box(m.primer,0,lowFloor?p.floor-.056:ay+.099,z,1.64,.089,dist+.27);
  if(!center)b.round(m.primer,0,lowFloor?p.floor-.181:ay+.06,z-.40,.68,.34,.71,.075);
  for(const s of [-1,1]){
    const w=dist*.5,w0=w+.219,y=ay+.146;
    const px=p.heritage?.938:1.031;
    const pr=(zz,yy)=>[s*px,y+yy,z+zz];
    const plate=[[-w0,-.09],[-w0,.081],[-w+.138,.159],[-w*.52,.081],[w*.52,.081],[w-.138,.159],[w0,.081],[w0,-.09],
      [w-.115,-.113],[w*.68,-.043],[-w*.68,-.043],[-w+.115,-.113]];
    b.shape(cast,plate,[],pr);
    b.shape(m.primer,plate,[],(zz,yy)=>[s*.846,y+yy,z+zz]);
    for(let i=1;i<plate.length;i++) {
      const [a,c]=[plate[i-1],plate[i]];
      b.quad(cast,[s*.846,y+a[1],z+a[0]],pr(a[0],a[1]),pr(c[0],c[1]),[s*.846,y+c[1],z+c[0]]);
    }
    b.box(m.wheel,s*.944,ay+.074,z,.175,.051,dist*.72);
    if(modern){
      // Machined hems and adjuster faces help the cast frame read in shadow.
      b.box(cast,s*1.044,ay+.246,z,.087,.129,dist*.690);
      b.box(m.exteriorGrey,s*1.084,ay+.298,z,.025,.022,dist*.632);
      b.round(rust,s*1.066,ay+.176,z-.012,.135,.138,dist*.420,.017);
      b.box(m.exteriorDark,s*1.14,ay+.180,z,.019,.088,dist*.317);
      for(const t of [-1,1]){
        const q=z+t*(w-.123);
        b.box(rust,s*1.058,ay+.208,q,.125,.196,.321);
        b.box(cast,s*1.122,ay+.221,q,.032,.142,.243);
        b.rod(m.exteriorGrey,[s*1.127,ay+.226,q],[s*1.151,ay+.226,q],.033,8);
        b.rod(cast,[s*1.02,ay+.510,z+t*.492],[s*1.115,ay+.331,z+t*.946],.032,8);
        b.rod(m.crrcZinc,[s*1.116,ay+.274,q+.102],[s*1.134,ay+.274,q+.102],.012,7);
      }
    }
    const cap=p.articulated&&!center?Math.min(insideFloor(p,z)-.038,ay+.703):ay+.705;
    const top=center?Math.min(p.floor-.109,ay+.449):Math.max(ay+.21,cap);
    b.rod(m.primer,[s*.925,ay+.10,z],[s*.925,Math.max(ay+.135,top-.24),z],.16,9);
    if(!center) {
      b.rod(m.rubber,[s*.97,ay+.18,z-.045],[s*1.024,top,z-.045],.118,9);
      for(let j=0;j<5;j++){
        const sy=mix(ay+.19,top-.018,j*.23);
        b.rod(modern?cast:m.primer,[s*1.027,sy,z-.045],[s*1.027,sy+.008,z-.045],.122,8);
      }
    }
    for(const d of [-1,1]){
      b.rod(m.rubber,[s*1.03,ay-.029,z+d*dist*.53],[s*.996,ay+.234,z+d*.34],.03,6);
      if(!p.articulated&&!p.heritage){
        const q=z+d*.54;
        b.box(m.exteriorDark,s*1.126,ay+.020,q,.180,.111,.201);
        b.box(m.wheel,s*1.189,ay-.017,q,.232,.059,.284);
        b.rod(m.exteriorOxide,[s*.921,ay+.178,q],[s*1.164,ay+.045,q],.036,7);
      }
      const za=z+d*dist*.49;
      b.rod(m.primer,[s*.915,ay+.124,za],[s*1.052,ay+.100,za],.049,9);
      b.rod(m.exteriorGrey,[s*1.051,ay+.101,za],[s*1.066,ay+.099,za],.029,8);
    }
  }
  if(lowFloor)b.upperLimit=null;
}
function crrcUnderpan(b,m,p,lo,hi){
  const L=hi-lo,lower=p.sill,cast=m.crrcCast??m.exteriorOxide,rust=m.crrcRust??m.wheel;
  const zinc=m.crrcZinc;
  // Side-visible carriage boxes are attached to steel hangers and underneath
  // the close top beam, not suspended in the gap below the rendered body.
  for(const s of [-1,1]){
    const x=p.width*.435;
    b.box(cast,s*(x-.020),lower-.075,(lo+hi)*.5,.136,.157,L*.976);
    b.box(rust,s*(x+.030),lower-.132,(lo+hi)*.5,.032,.034,L*.952);
    const bays=s>0?[[.209,.089,.44],[.328,.093,.38],[.477,.108,.45],[.605,.075,.33],[.741,.083,.41]]:
      [[.219,.092,.42],[.346,.108,.45],[.485,.084,.36],[.61,.110,.47],[.744,.081,.38]];
    for(const [t,f,h] of bays){
      const z=mix(lo,hi,t),len=L*f, y=lower-.114, faceX=x-.037;
      const mat=t<.31?rust:cast;
      b.round(mat,s*(faceX-.223),y-h*.467,z,.61,h,len,.040);
      b.box(m.exteriorDark,s*(faceX+.087),y-h*.46,z,.038,h*.838,len*.927);
      b.box(cast,s*(faceX+.108),y-h*.464,z,.033,h*.779,len*.891);
      b.box(m.exteriorGrey,s*(faceX+.112),y-.032,z,.023,.022,len*.924);
      b.box(rust,s*(faceX+.105),y-h*.863,z,.028,.042,len*.939);
      for(const d of [-1,1]){
        const zu=z+d*len*.32;
        b.box(rust,s*(faceX+.045),y+.034,zu,.107,.205,.083);
        b.rod(zinc,[s*(faceX+.114),y-h*.694,zu],[s*(faceX+.135),y-h*.694,zu],.011,6);
      }
      if(t<.61){
        const slices=t<.30?7:5;
        for(let i=0;i<slices;i++){
          const r=(i+.51)/slices;
          const zz=z+(r-.5)*len*.72, y0=y-h*.53;
          b.box(m.exteriorDark,s*(faceX+.128),y0,zz,.016,h*.285,.020);
          if(i%2===0)b.box(m.exteriorGrey,s*(faceX+.132),y0+.015,zz+.018,.012,h*.221,.009);
        }
      }
    }
    const cable=s*(x-.202);
    b.tube(m.exteriorDark,[[cable,lower-.081,lo+.57],[cable,lower-.227,mix(lo,hi,.26)],[cable-s*.176,lower-.248,mix(lo,hi,.49)],
      [cable,lower-.215,mix(lo,hi,.70)],[cable,lower-.071,hi-.61]],.038,6);
    for(const f of [.18,.44,.581,.78]){
      const z=mix(lo,hi,f),b0=lower-.130;
      b.rod(rust,[s*(x-.180),b0,z],[s*(x-.134),b0-.236,z+.059],.043,8);
    }
  }
}
export function underside(b,m,p,lo,hi) {
  exteriorMaterials(m,p);
  const mid=(lo+hi)*.5;
  const wells=stairsFor(p,lo,hi);
  deckWithWells(b,m.primer,wells,Math.min(p.sill+.006,p.floor-.068),.129,p.width*.785,lo,hi);
  if(p.heritage)return;
  if(isCrrcStock(p)){crrcUnderpan(b,m,p,lo,hi);return;}
  for(const s of [-1,1]) {
    const N=Math.max(2,Math.floor((hi-lo)/3.15));
    for(let i=0;i<N;i++) {
      const z=lo+(hi-lo)*(i+.5)/N+(i%2?.18:-.33);
      if(Math.abs(Math.abs(z)-p.wheelbase)<.74)continue;
      const w=.84+(i%3)*.038, h=p.articulated?.214:.35, len=.86+(i%4)*.32;
      const y=p.sill-h*.49, x=s*p.width*(p.articulated?.25:.257);
      if(wells.some(t=>t.side===s&&Math.abs(t.z-z)<(t.width+len)*.5+.020&&Math.abs(x)+w*.5+.027>t.inner))continue;
      b.round(m.primer,x,y,z,w,h,len,.038);
      for(let j=0;j<11;j++)b.box(m.rubber,s*(Math.abs(x)+w*.499),y,z+(j/10-.5)*len*.78,.015,h*.33,.013);
      b.box(m.wheel,s*(Math.abs(x)+w*.503),y+h*.38,z,.027,.019,len+.018);
    }
    const x=s*p.width*.31;
    const cap=mid+s*Math.min((hi-lo)*.157,2.08);
    if(!p.articulated){
      b.rod(m.exteriorOxide,[s*.89,p.sill-.197,cap-.38],[s*.89,p.sill-.197,cap+.38],.131,13);
      for(const d of [-1,1])b.rod(m.wheel,[s*.89,p.sill-.197,cap+d*.323],[s*.89,p.sill-.197,cap+d*.365],.135,12);
      b.tube(m.exteriorDark,[[s*.89,p.sill-.16,cap+.375],[s*.89,p.sill-.14,cap+.49],[s*.78,p.sill-.074,cap+.54]],.021,5);
    }
    b.tube(m.rubber,[[x,p.sill-.12,lo+.25],[x,p.sill-.17,mix(lo,hi,.27)],[x+s*.106,p.sill-.14,mid],[x,p.sill-.17,mix(lo,hi,.75)],[x,p.sill-.18,hi-.25]],.033,6);
  }
}
function grille(b,m,x,y,z,W,L,offset) {
  b.round(m.roof,x,y,z,W,.151,L,.05);
  b.round(m.primer,x,y+.083,z,W*.86,.04,L*.93,.016);
  for(let j=0;j<14;j++)b.box(m.roof,x,y+.106,z+(j/13-.5)*L*.86,W*.82,.023,.027);
  b.box(m.silver,x+W*.47,y+.008,z+offset,.038,.09,L*.86);
}
export function overheadEquipment(b,m,p,lo,hi,detail=true) {
  exteriorMaterials(m,p);
  if(p.heritage){
    pccRoofVent(b,m,p,detail);
    return;
  }
  const mid=(lo+hi)/2, L=hi-lo;
  if(p.articulated) {
    const type9=p.id==='type9',type8=p.id==='type8';
    grille(b,m,0,p.H+.009,mix(lo,hi,.33),p.width*(type9?.64:.54),Math.min(type9?2.82:2.48,L*.42),.025);
    grille(b,m,0,p.H+.008,mix(lo,hi,.72),p.width*.41,Math.min(1.56,L*.26),-.015);
    if(type8||type9) {
      const e=Math.abs(lo)>Math.abs(hi)?lo:hi;
      const z=e-Math.sign(e)*1.04,y=p.H-.016;
      b.round(m.exteriorGrey,0,y,z,p.width*.56,.226,.812,.059);
      b.round(m.exteriorDark,0,y-.013,e-Math.sign(e)*.659,p.width*.476,.156,.075,.032);
      for(let i=0;i<4;i++)
        b.box(m.roof,0,y-.060+i*.032,e-Math.sign(e)*.613,p.width*.445,.014,.030);
    }
    const X=p.width*.229;
    for(const e of [-1,1]){
      b.rod(m.exteriorDark,[e*X,p.H-.030,lo+.58],[e*X,p.H-.030,hi-.61],.027,6);
      for(let i=1;i<=5;i++)b.box(m.exteriorGrey,e*X,p.H-.041,mix(lo+.51,hi-.54,i/6),.084,.045,.064);
    }
  } else {
    if(isCrrcStock(p)&&detail){
      const shoulder=carSideX(p,p.shoulder);
      for(const [start,end] of [[lo+.31,mid-L*.37],[mid-L*.22,mid+L*.22],[mid+L*.37,hi-.32]]){
        for(const side of [-1,1])for(const offset of [.139,.284,.426,.564,.687,.796,.881]){
          const x=side*shoulder*offset;
          const P=(x,z,raise)=>[x,roofY(p,x/shoulder)+raise,z];
          const a=x-side*.018,c=x+side*.013;
          b.quad(m.roof,P(a,start,.004),P(a,end,.004),P(x,end,.018),P(x,start,.018));
          b.quad(m.exteriorGrey,P(x,start,.018),P(x,end,.018),P(c,end,.007),P(c,start,.007));
        }
      }
    }
    for(const a of [-1,1])grille(b,m,.048,p.H-.046,mid+a*L*.285,p.width*.455,Math.min(2.30,L*.18),.017);
    for(const e of [-1,1]){
      const dx=e*p.width*.303;
      const y=roofY(p,dx/carSideX(p,p.shoulder));
      b.rod(m.exteriorGrey,[dx,y-.013,lo+.275],[dx,y-.013,hi-.275],.016,6);
      for(const d of [-1,1]){
        const z=mid+d*(hi-lo)*.334;
        b.box(m.roof,e*p.width*.155,p.H-.047,z,.278,.059,.424);
      }
    }
  }
}
