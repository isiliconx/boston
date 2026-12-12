import * as T from 'three';
import {Batch,clamp,frame,mix,rrect,silk} from './trainGeo.js';
import {bodyHalf,cabOffset} from './trainBody.js';
import {carSideX,insideFloor,sideDoors} from './trainSpec.js';
import {frontOffset} from './trainFace.js';

const xFloorUv=(x,y,z)=>[x*.78,z*.78];
function seat(b,m,p,x,s,z,w,y,transverse=false,detail=true){
  const S=(...a)=>detail?b.round(...a):b.box(...a.slice(0,7));
  const y0=y+.375;
  if(transverse){
    S(m.silver,x,y0-.04,z,w,.125,.439,.031);
    S(m.seat,x,y0+.034,z,w-.016,.075,.434,.033);
    S(m.seat,x,y0+.278,z+s*.208,w-.02,.475,.117,.047,-s*.087);
    b.box(m.primer,x,y+.162,z,.069,.310,.247);
    b.rod(m.chrome,[x+w*.43,y0+.024,z+s*.20],[x+w*.43,y0+.53,z+s*.249],.018,7);
  } else {
    S(m.silver,x,y0-.052,z,.46,.122,w-.014,.045);
    S(m.seat,x-s*.009,y0+.024,z,.455,.076,w-.027,.031);
    S(m.seat,x+s*.209,y0+.26,z,.083,.466,w-.026,.039,0,0,-s*.106);
    b.box(m.primer,x+s*.055,y+.156,z,.216,.303,Math.max(.19,w-.093));
    if(p.id==='type9')b.rod(m.chrome,[x+s*.08,y0+.051,z+w*.489],[x+s*.22,y0+.447,z+w*.489],.008,5);
  }
}
function pole(b,m,p,s,z,floor,H){
  const x=s*(p.width*.5-(p.heritage?.685:.64));
  b.rod(m.chrome,[x,floor+.004,z],[x,floor+.065,z],.039,7);
  if(p.heritage || p.id==='blue') {
    b.tube(m.rail,[[x,floor+.042,z],[x,floor+.57,z],[x-s*.012,H-.59,z],[x+s*.082,H-.179,z],[x+s*.12,H-.11,z]],.018,6);
  } else {
    b.tube(m.rail,[[x,floor+.044,z],[x,floor+.62,z],[x,H-.58,z],[x+s*.049,H-.24,z],[x+s*.124,H-.115,z]],.022,7);
  }
}
function doorInterior(b,m,p,at,s,z,H) {
  const floor=insideFloor(p,z), top=Math.min(p.shoulder-.12,floor+p.doorH);
  const x=s*(p.width*.5-.19);
  const w=p.doorW*.5;
  for(const dir of [-1,1]){
    const a=z+dir*(w+.095);
    if(p.heritage||p.articulated) {
      b.tube(m.rail,[[x,floor+.38,a],[x-s*.05,floor+.552,a],[x-s*.06,floor+1.20,a],[x-s*.021,floor+1.42,a]],.020,7);
    } else {
      b.rod(m.rail,[x,floor+.414,a],[x-s*.056,top-.104,a],.023,8);
      b.rod(m.chrome,[x,floor+.43,a],[x-s*.117,floor+.43,a],.019,6);
      b.rod(m.chrome,[x-s*.056,top-.14,a],[x+s*.017,top-.14,a],.017,6);
      b.round(m.ivory,s*(Math.abs(x)-.142),floor+.648,a+dir*.07,.281,1.14,.112,.032);
      b.round(m.polymer,s*(Math.abs(x)-.165),floor+.81,a+dir*.07,.240,.155,.118,.029);
    }
  }
  if(!p.heritage) {
    silk(b,at,'warning',[x-s*.027,Math.min(top+.04,H-.10),z],.54,.101,[0,0,s]);
    b.box(m.rubber,x+s*.027,top-.112,z+w-.097,.018,.093,.16);
    b.box(s<0?m.portDoor:m.starDoor,x+s*.015,top-.112,z+w-.097,.018,.052,.093);
  }
}

export function sectionInterior({b,m,p,atlas,lo,hi,cabFront=false,cabBack=false,detail=true}) {
  const width=p.width*.5;
  const crown=p.shoulder-.095;
  const L=hi-lo;
  const zstart=lo+(cabFront?cabOffset(p)+.03:.091),zend=hi-(cabBack?cabOffset(p)+.03:.091);
  if(zend<=zstart)return;
  const mid=(zstart+zend)*.5,span=zend-zstart;
  b.box(m.ivory,0,crown+.02,mid,p.width*.76,.083,span);
  for(const s of [-1,1]){
    b.box(m.ivory,s*width*.771,crown-.043,mid,width*.474,.068,span,0,0,-s*.246);
    if(!p.heritage) {
      b.box(m.chrome,s*width*.525,crown-.082,mid,.103,.033,span-.058);
      b.box(m.lamps,s*width*.525,crown-.101,mid,.069,.026,span-.078);
    } else {
      for(let j=0;j<Math.ceil(span/2.35);j++){
        const z=zstart+.37+j*2.35;
        b.round(m.chrome,s*.54,crown-.07,z,.161,.055,.324,.028);
        b.round(m.lamps,s*.54,crown-.101,z,.127,.041,.279,.026);
      }
    }
  }
  if(detail) {
    const n=Math.floor(L/.60);
    for(let i=0;i<n;i++){
      const z=mix(zstart,zend,(i+.5)/n);
      b.box(m.polymer,0,crown-.027,z,.271,.006,.024);
      for(const s of [-1,1])b.box(m.polymer,s*width*.883,crown-.124,z,.035,.021,.016);
    }
    for(const z of [zstart+.8,zend-.6]) {
      b.box(m.polymer,0,crown-.048,z,.356,.027,.251);
      for(let q=0;q<6;q++)b.box(m.rubber,0,crown-.062,z+(q-2.5)*.027,.236,.008,.009);
    }
    for(const s of [-1,1]){
      const atx=s*width*.663;
      b.rod(m.rail,[atx,crown-.21,zstart+.12],[atx,crown-.21,zend-.14],.021,8);
      // Eyelets are shaded as a single mesh; the straps are different lengths.
      if(!p.heritage)for(let z=zstart+.73;z<zend-.46;z+=.76){
        const y=crown-.205,h=.213+(Math.floor((z-zstart)/.57)%2)*.035;
        const x=atx+s*.024;
        b.box(m.rubber,x,y-.043,z,.041,.091,.028,0,0,.105);
        b.tube(m.polymer,[[x,y-.071,z-.029],[x,y-h*.63,z-.071],[x,y-h,z-.041],[x,y-h,z+.048],[x,y-h*.67,z+.072],[x,y-.075,z+.026]],.009,4);
      }
    }
  }
  for(const s of [-1,1]){
    const D=sideDoors(p,s).filter(a=>a>lo && a<hi);
    const gaps=[];
    let zlast=zstart;
    for(const z of D){
      if(z-p.doorW*.5>zlast)gaps.push([zlast,z-p.doorW*.5-.10]);
      zlast=Math.max(zlast,z+p.doorW*.5+.1);
      doorInterior(b,m,p,atlas,s,z,crown);
    }
    if(zend>=zlast)gaps.push([zlast,zend]);
    const modern=p.id==='red'||p.id==='orange'||p.id==='type9'||p.id==='type8';
    const left=Math.abs(zstart)>Math.abs(zend)?zstart:zend;
    for(const [a,c] of gaps){
      const len=c-a;
      if(len<.48)continue;
      const seats=Math.floor((len+.04)/(p.heritage?.791:(p.id==='blue'||p.id==='red18'?.482:.47)));
      const center=(a+c)*.5;
      const longitudinal=!p.heritage&&(modern||len<2.8||(p.id!=='blue'&&Math.abs(center)<2.2));
      if(longitudinal){ // benches divided into individually contoured shells
        if(len>2.3 && (Math.abs(center)<1.01||p.articulated&&Math.abs(center)<4.9)&&s>0){
          // A clear bay and the longitudinal straps serve the accessible positioning space.
          if(detail||p.articulated) {
            silk(b,atlas,'priority',[s*(width-.101),p.windowBottom-.161,center],.51,.126,[0,0,s]);
            if(p.articulated) {
              const y=insideFloor(p,center)+.004;
              b.box(m.ivory,s*.73,y,center-.435,.49,.005,.025);
              b.box(m.ivory,s*.73,y,center+.435,.49,.005,.025);
              b.box(m.ivory,s*.482,y,center,.025,.005,.849);
            }
          }
          seat(b,m,p,s*(width-.329),s,a+.26,.449,insideFloor(p,a+.26),false,detail);
          seat(b,m,p,s*(width-.329),s,c-.26,.449,insideFloor(p,c-.26),false,detail);
        } else {
          for(let j=0;j<seats;j++){
            const z=mix(a,c,(j+.5)/seats);
            seat(b,m,p,s*(width-.326),s,z,len/seats-.026,insideFloor(p,z),false,detail);
          }
        }
      } else {
        const N=Math.floor((len+.14)/.90);
        for(let j=0;j<N;j++){
          const z=mix(a,c,(j+.55)/N);
          seat(b,m,p,s*(width-.45),Math.abs(z)>1.0?Math.sign(z):-1,z,.64,insideFloor(p,z),true,detail);
          if(p.heritage && s===-1 && width>1.20)seat(b,m,p,s*(width-.86),-1,z,.39,insideFloor(p,z),true,detail);
        }
      }
      if(detail){
        if(len>1.17)pole(b,m,p,s,a+.19,insideFloor(p,a+.19),crown);
        if(len>2.13)pole(b,m,p,s,c-.19,insideFloor(p,c-.19),crown);
      }
      if(len>1.79&&modern){
        const spot=clamp(p.windowTop+.127,p.windowTop+.07,crown-.093);
        silk(b,atlas,'map',[s*(carSideX(p,spot)-.112),spot,center],Math.min(len-.26,1.94),.125,[0,0,s]);
      }
      if(detail&&len>2.45&&Math.abs(center-left)<4.42) {
        const atY=p.windowBottom-.18;
        silk(b,atlas,'notice',[s*(carSideX(p,atY)-.112),atY,center],.29,.147,[0,0,s]);
      }
    }
  }
  if(detail&&span>.65){
    for(let j=0;j<Math.ceil(span/1.55);j++) {
      const z=zstart+.49+j*1.55;
      if(z>zend)break;
      b.box(m.polymer,0,insideFloor(p,z)+.001,z,p.width*.85,.003,.011);
    }
  }
}

export function articulationInterior(b,m,p){
  const F=p.floor,L=p.artLength,W=p.width-.15, T=p.shoulder;
  b.box(m.deck,0,F-.036,0,W-.19,.103,L+.26,0,0,0,xFloorUv);
  const isEight=p.id==='type8', central=isEight?.68:0;
  for(const [start,end] of central?[[-L/2-.10,-central/2],[central/2,L/2+.10]]:[[-L/2-.133,L/2+.133]]) {
    const N=Math.ceil((end-start)/.072)*2;
    const inX=(s,i)=>s*(W*.45-(i%2?.068:0));
    for(let i=0;i<N;i++){
      const z=mix(start,end,i/N), z2=mix(start,end,(i+1)/N);
      for(const s of [-1,1]){
        const x=inX(s,i),xx=inX(s,i+1), mat=i%2?m.rubber:m.primer;
        b.quad(mat,[x,F,z],[xx,F,z2],[xx,T,z2],[x,T,z]);
      }
      const a=i%2?.037:0, a2=(i+1)%2?.037:0;
      b.quad(m.rubber,[-W*.45,T-a,z],[W*.45,T-a,z],[W*.45,T-a2,z2],[-W*.45,T-a2,z2]);
    }
  }
  if(central){
    const y0=p.sill,y1=T, z0=-central*.5,z1=central*.5;
    for(const s of [-1,1]){
      const X=s*W*.472;
      const shape=(z,y)=>[X,y,z];
      const hole=rrect(z0+.092,1.66,z1-.092,2.72,.086);
      b.shape(m.shell,rrect(z0,y0,z1,y1,.018),[hole],shape);
      b.shape(m.glass,hole,[],(z,y)=>[X-s*.012,y,z]);
      frame(b,m.rubber,z0+.066,1.636,z1-.066,2.745,.082,.026,(z,y)=>[X+s*.015,y,z]);
      b.box(m.paint,X,.718,0,.023,.612,central-.004);
      b.box(m.polymer,X-s*.068,.967,0,.091,1.109,central*.957);
    }
    b.box(m.roof,0,T-.020,0,W*.959,.130,central);
  }
  // Covered wheel wells keep the truck below the low-floor passenger aisle.
  if(p.id!=='type7')for(const s of [-1,1]) {
    b.round(m.polymer,s*W*.427,F+.196,0,W*.136,.394,L-.104,.047);
    b.round(m.deck,s*W*.427,F+.381,0,W*.137,.057,L-.107,.023);
  }
  b.box(m.lamps,0,T-.067,0,.42,.031,.073);
}

function crrcPanel(b,m,atlas,B,H,atX,sign,z,detail) {
  const X=x=>atX+x*(sign<0?1:-1);
  const yc=B+.937;
  const tilt=-sign*.109, cor=Math.cos(tilt), si=Math.sin(tilt);
  const up=[0,cor,si];
  const right=[-sign,0,0];
  const panelZ=z(.520);
  b.round(m.polymer,atX,B+.483,z(.536),1.22,.858,.489,.049);
  b.round(m.primer,atX,yc,panelZ,1.25,.452,.165,.029,tilt);
  b.round(m.rubber,atX,yc,z(.617),1.194,.400,.066,.024,tilt);
  b.round(m.polymer,atX,yc+.221,z(.537),1.267,.066,.174,.026,tilt);
  b.round(m.polymer,atX,B+.760,z(.812),1.29,.122,.465,.041,sign*.064);
  b.round(m.rubber,X(-.12),B+.831,z(.866),.709,.018,.362,.020,sign*.064);
  b.round(m.rubber,X(.492),B+.839,z(.836),.247,.018,.373,.020,sign*.064);
  b.box(m.chrome,X(.598),B+.665,z(.962),.027,.026,.213);
  if(!detail)return null;
  for(const [dx,dy,W,D,key] of [[-.103,.027,.400,.322,'cabScreen'],[.327,.029,.313,.317,'speedScreen'],[-.451,.014,.178,.312,'auxScreen']]) {
    const x=X(dx),y=yc+dy,zz=z(.660)+dy*si;
    b.round(m.wheel,x,y,zz,W+.018,D+.017,.029,.012,tilt);
    silk(b,atlas,key,[x,y,zz-sign*.016],W,D,right,up);
  }
  const dialX=X(.327), dialY=yc+.036, dialZ=z(.686);
  const needle=new T.Group();
  const n=new Batch();
  n.rod(m.amber,[0,0,0],[.101,0,0],.0027,6);
  n.rod(m.chrome,[0,0,sign*.004],[0,0,-sign*.005],.0063,10);
  n.finish(needle);
  needle.position.set(dialX,dialY,dialZ);
  for(let j=0;j<8;j++)for(const s of [0,1]) {
    const dx=.523+s*.048,dy=.151-j*.040, y=yc+dy;
    const lamp=j<3&&s===0?m.amber:j===0&&s===1?m.indicator:j===5&&s===1?m.rail:m.dial;
    b.round(m.silver,X(dx),y,z(.651)+dy*si,.038,.031,.018,.005,tilt);
    b.round(lamp,X(dx),y,z(.666)+dy*si,.028,.023,.014,.004,tilt);
  }
  for(let row=0;row<3;row++)for(let j=0;j<4;j++){
    const x=X(-.342+j*.139),atZ=z(.74+row*.094);
    b.round(m.chrome,x,B+.849,atZ,.094,.018,.070,.007);
    b.round(m.ivory,x,B+.861,atZ,.074,.022,.054,.007,sign*.083);
  }
  for(const [x0,k] of [[-.441,m.rail],[-.31,m.indicator],[.214,m.dial]]) {
    const z0=z(.982),x=X(x0);
    b.rod(m.rubber,[x,B+.843,z0],[x,B+.856,z0],.035,10);
    b.rod(k,[x,B+.852,z0],[x,B+.888,z0],.028,10);
  }
  for(let j=0;j<4;j++){
    const x=X(-.25+j*.139),z0=z(1.000);
    b.rod(m.silver,[x,B+.851,z0],[x,B+.863,z0],.039,12);
    b.rod(m.rubber,[x,B+.861,z0],[x,B+.889,z0],.031,10);
    b.box(m.polymer,x,B+.889,z0,.057,.012,.019);
  }
  const dx=X(.492),dy=B+.863,dz=z(.862);
  b.rod(m.chrome,[dx,dy-.03,dz],[dx,dy,dz],.116,12);
  b.round(m.rubber,dx,dy+.001,dz,.214,.035,.198,.016);
  const lever=new T.Group();const ctr=new Batch();
  ctr.rod(m.chrome,[0,0,0],[0,.123,.018],.014,10);
  ctr.round(m.rubber,0,.125,.022,.128,.043,.059,.017);
  ctr.finish(lever);lever.position.set(dx,dy+.023,dz);
  const sx=X(-.543);
  b.round(m.rubber,sx,B+1.367,z(.605),.081,.158,.038,.014);
  b.tube(m.rubber,[[sx,B+1.31,z(.623)],[sx-.034,B+1.255,z(.706)],[sx-.023,B+1.239,z(.761)],
    [sx+.012,B+1.196,z(.741)],[sx+.041,B+1.146,z(.708)]],.010,6);
  const jx=X(.597);
  b.round(m.primer,jx,B+1.570,z(.395),.164,.408,.086,.016);
  for(const cy of [B+1.475,B+1.648]){
    b.rod(m.chrome,[jx,cy,z(.446)],[jx,cy,z(.463)],.065,16);
    silk(b,atlas,'pressure',[jx,cy,z(.465)],.118,.118,right);
  }
  const chairZ=z(1.73);
  b.rod(m.primer,[atX,B+.10,chairZ],[atX,B+.43,chairZ],.084,12);
  b.round(m.rubber,atX,B+.51,chairZ,.43,.144,.42,.042);
  b.round(m.rubber,atX,B+.793,z(1.91),.44,.512,.126,.045,sign*.077);
  b.round(m.primer,atX,B+1.107,z(1.936),.23,.153,.119,.044);
  for(const s of [-1,1])b.round(m.rubber,atX+s*.249,B+.708,chairZ,.061,.049,.286,.022);
  return {needle,lever,sign};
}
export function cabin({b,m,p,atlas,front=true,detail=true}) {
  const sign=front?-1:1, A=bodyHalf(p), P=cabOffset(p);
  const z=d=>sign*(A-d);
  const H=p.shoulder-.10, B=insideFloor(p,A-.736);
  const half=p.width*.5;
  const centerline=p.heritage?-.18:p.articulated?-.26:.72;
  const q=front?1:-1, X=x=>q*x;
  const w=half-.092;
  const shave=(mat,y,xOuter,bias)=>{
    const w=carSideX(p,y)-xOuter;const ends=14;
    for(let j=0;j<ends;j++){
      const x=mix(-w,w,j/ends), x2=mix(-w,w,(j+1)/ends);
      const a=z(frontOffset(p,x,y)+bias), aa=z(frontOffset(p,x2,y)+bias);
      const k=z(P+.057);
      b.quad(mat,[x,y,a],[x2,y,aa],[x2,y,k],[x,y,k],[[x*.78,a*.78],[x2*.78,aa*.78],[x2*.78,k*.78],[x*.78,k*.78]]);
    }
  };
  shave(m.deck,B+.003,.084,.099);
  shave(m.ivory,H+.009,.047,.089);
  b.box(m.lamps,0,H-.014,z(P*.85),.437,.029,.12);
  if(!p.heritage){
    if(p.articulated) {
      const panel=(x,y)=>[X(x),y,z(P+.005)];
      const hull=rrect(-.079,B+.00,w,H,.035);
      const hole=rrect(.082,B+.96,w-.10,H-.13,.074);
      b.shape(m.ivory,hull,[hole],panel);
      b.shape(m.glass,hole,[],(x,y)=>[X(x),y,z(P+.015)]);
      frame(b,m.rubber,.074,B+.95,w-.088,H-.121,.079,.034,panel);
      b.rod(m.rail,[X(.035),B+.08,z(P+.036)],[X(.035),B+1.4,z(P+.036)],.022,7);
    } else {
      const panel=(x,y)=>[X(x),y,z(P+.025)];
      const hole=rrect(-.26,B+.931,.27,H-.19,.067);
      b.shape(m.polymer,rrect(-w,B,w,H,.020),[hole],panel);
      b.shape(m.glass,hole,[],(x,y)=>[X(x),y,z(P+.015)]);
      frame(b,m.rubber,-.267,B+.921,.279,H-.181,.075,.041,panel);
      b.box(m.silver,X(.331),B+.94,z(P+.053),.069,.235,.021);
      silk(b,atlas,'warning',[0,B+.819,z(P+.047)],.37,.073,[-q,0,0]);
      silk(b,atlas,'exit',[0,H-.077,z(P+.047)],.19,.061,[-q,0,0]);
    }
  }
  if(p.id==='red'||p.id==='orange')return crrcPanel(b,m,atlas,B,H,X(centerline),sign,z,detail);
  const dc=B+.852, cw=p.heritage?.79:p.articulated?1.10:1.28;
  const controlZ=z(p.heritage?.477:p.articulated?.45:.41), atZ=z(p.heritage?.642:p.articulated?.601:.582), atX=X(centerline);
  b.round(m.polymer,atX,dc-.081,controlZ,cw,.326,.602,.074);
  b.round(m.rubber,atX,dc+.081,atZ,cw+.037,.125,.476,.061,sign*.124);
  b.box(m.chrome,atX,dc+.053,z(.82),cw*.902,.022,.078,sign*.099);
  if(!p.heritage){
    b.round(m.silver,X(-.76),B+.718,z(.465),.412,.157,.521,.053);
    b.round(m.polymer,X(-.735),B+.798,z(.489),.372,.041,.453,.032);
  } else {
    b.round(m.polymer,X(-.59),B+.778,z(.57),.25,.140,.32,.04);
    b.round(m.chrome,X(-.647),B+.86,z(.592),.152,.027,.226,.016);
  }
  b.box(m.rubber,atX,B+.212,z(.878),.496,.399,.061);
  for(const s of [-1,1]) for(let j=0;j<4;j++)
    b.box(m.primer,atX+s*.10,B+.328,z(.917)+(j*.011),.133,.012,.017);
  if(detail){
    const chairZ=z(P-.27);
    b.rod(m.primer,[atX,B+.12,chairZ],[atX,B+.45,chairZ],.085,10);
    b.round(m.seat,atX,B+.513,chairZ,.438,.103,.429,.048);
    b.round(m.seat,atX,B+.793,z(P-.098),.457,.528,.132,.053,sign*.09);
    b.round(m.rubber,atX,B+1.133,z(P-.069),.254,.163,.117,.047);
    b.round(m.rubber,atX-.252,B+.699,chairZ,.062,.061,.299,.022);
    if(!p.heritage) {
      const monitorW=p.id==='blue'?.272:.344;
      b.round(m.rubber,atX-q*.081,dc+.28,z(.326),monitorW+.048,.206,.107,.018,sign*.073);
      silk(b,atlas,'cabScreen',[atX-q*.081,dc+.28,z(.392)],monitorW,.169,[q,0,0]);
    }
    const radius=p.heritage?.103:.081;
    const dialX=atX+q*.295,dialY=dc+(p.heritage?.188:.241),dialZ=z(.401);
    b.rod(m.chrome,[dialX,dialY,z(.333)],[dialX,dialY,dialZ],radius*1.05,18);
    silk(b,atlas,'dial',[dialX,dialY,dialZ-sign*.001],radius*2,radius*2,[q,0,0]);
    const dx=atX-q*.352,dy=dc+.155,dz=z(.629);
    b.rod(m.rubber,[dx,dy-.055,dz],[dx,dy,dz],.126,8);
    b.rod(m.silver,[dx,dy,dz],[dx,dy+.034,dz],.095,10);
    for(let row=0;row<2;row++)for(let j=0;j<4;j++) {
      const bx=atX+q*(.139+j*.061), bz=z(.648+row*.076);
      b.round(m.chrome,bx,dc+.149,bz,.049,.018,.048,.008);
      b.round((j+row)%4===3?m.indicator:(j+row)%3===0?m.amber:j===2?m.dial:m.polymer,bx,dc+.162,bz,.034,.016,.035,.006);
    }
    const ex=atX+q*.519,ez=z(.576);
    b.rod(m.indicator,[ex,dc+.143,ez],[ex,dc+.177,ez],.047,12);
    b.rod(m.indicator,[ex,dc+.173,ez],[ex,dc+.189,ez],.065,14);
    b.rod(m.primer,[ex,dc+.153,z(.707)],[ex,dc+.194,z(.707)],.045,12);
    b.tube(m.rubber,[[X(-.56),H-.242,z(.392)],[X(-.51),H-.407,z(.471)],[X(-.632),H-.505,z(.522)],[X(-.743),dc+.175,atZ]],.014,7);
    b.round(m.rubber,X(-.57),H-.206,z(.35),.098,.189,.059,.025);
    for(let j=0;j<5;j++)b.box(m.rail,X(-.62),H-.15-j*.039,z(.393),.023,.020,.007);
    const g=new T.Group();
    const n=radius*.76;
    const needle=new Batch();
    needle.rod(m.indicator,[0,0,0],[n,0,0],.005,5);
    needle.rod(m.silver,[0,0,sign*.004],[0,0,-sign*.008],.012,10);
    needle.finish(g);
    g.position.set(dialX,dialY,dialZ-sign*.009);
    const lever=new T.Group();
    const lb=new Batch();
    lb.rod(m.chrome,[0,0,0],[0,.168,.048],.018,8);
    lb.round(m.rubber,0,.174,.053,.190,.058,.071,.025);
    lb.finish(lever);
    lever.position.set(dx,dy+.034,dz);
    return {needle:g,lever,sign};
  }
  return null;
}
