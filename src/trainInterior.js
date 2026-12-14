import * as T from 'three';
import {seatBank,baySeatCount,mobilityBay,seatPadding} from './train-seat-plan.js';
import {pccSaloon} from './pcc-saloon.js';
import {isCRRC,carriageLiner,formedSeat,glazedGuard,bulkhead} from './appointments.js';
import {clamp,frame,mix,rrect,silk} from './trainGeo.js';
import {bodyHalf,cabOffset} from './trainBody.js';
import {carSideX,insideFloor,sideDoors} from './trainSpec.js';
import {frontOffset} from './trainFace.js';
import {trainStair,trainAisleStair} from './train-stairs.js';
import {helpPoint} from './train-door.js';
import {dressSeatBay,vestibuleDressing,aisleRise,greenBulkhead} from './train-saloon-details.js';

const xFloorUv=(x,y,z)=>[x*.78,z*.78];
function seat(b,m,p,x,s,z,w,y,transverse=false,detail=true,amber=false){
  const S=(...a)=>detail?b.round(...a):b.box(...a.slice(0,7));
  if(isCRRC(p)&&!transverse)return formedSeat(b,m,p,x,s,z,w,y,detail,amber);
  const y0=y+.375;
  if(transverse){
    S(m.silver,x,y0-.04,z,w,.125,.439,.031);
    S(m.seat,x,y0+.034,z,w-.016,.075,.434,.033);
    S(m.seat,x,y0+.278,z+s*.208,w-.02,.475,.117,.047,-s*.087);
    b.box(m.primer,x,y+.162,z,.069,.310,.247);
    b.rod(m.chrome,[x+w*.43,y0+.024,z+s*.20],[x+w*.43,y0+.53,z+s*.249],.018,7);
  } else if(p.id==='blue'||p.id==='type8'||p.id==='type9'||p.id==='red18'){
    // Skin is draped over a rounded frame. One continuous silver edge sits
    // below the longitudinal bench, instead of two stacked plastic bricks.
    const W=w*.5,zL=z-W+.008,zR=z+W-.008,sgn=s;
    const line=[[-.224,-.043],[-.227,-.013],[-.209,.012],[-.157,.025],
      [-.072,.010],[.085,-.002],[.172,.018],[.219,.084],
      [.235,.187],[.248,.332],[.263,.403],[.251,.435],[.224,.437],
      [.205,.398],[.196,.321],[.183,.185],[.163,.087],[.139,.041],
      [.078,.025],[-.084,.036],[-.159,.050],[-.213,.038],[-.236,.015]];
    // Copying the y/z profile leaves the front edge, seated lift and
    // knee contact within the former envelopes.
    const Z=(i,k,inset=0)=>{
      const [u,v]=line[i];
      const a=Math.sin(k*Math.PI);
      return [x+sgn*(u-a*.012*(v>.07?1:-1)+inset-.009),
        y0+v+a*.018+(v>.06?(a*.028-.007):0),zL+(zR-zL)*k];
    };
    const n=detail?5:2, positions=[],uv=[],ix=[];
    // Keep the molded shoulder smooth even if it catches a long glint.
    // Adjacent rings share vertices and normals, with fixed thickness.
    for(let i=0;i<line.length;i++)for(let j=0;j<=n;j++){
      positions.push(...Z(i,j/n));uv.push(j/n,i/line.length);
      if(j===n)continue;
      const A=i*(n+1)+j,C=((i+1)%line.length)*(n+1)+j;
      ix.push(A,C,C+1,A,C+1,A+1);
    }
    const shell=new T.BufferGeometry();
    shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2));shell.setIndex(ix);shell.computeVertexNormals();
    b.add(shell,m.seat);
    for(const e of [0,1]){
      const section=line.map(([u,v])=>[u,v]);
      b.shape(m.seat,section,[],(u,v)=>[x+sgn*(u-.009),y0+v,e?zR:zL]);
      const band=p.id==='red18'?m.vent:m.chrome,sign=e?1:-1;
      const lip=Array.from({length:14},(_,k)=>{
        const i=k+1,[X,Y,Z0]=Z(i,e);
        const U=Z(i-1,e),V=Z(i+1,e),h=Math.hypot(V[1]-U[1],V[0]-U[0])||1;
        const nx=(V[1]-U[1])*.007/h,ny=(U[0]-V[0])*.007/h;
        return [[X+nx,Y+ny,Z0+sign*.002],[X,Y,Z0+sign*.008],[X-nx,Y-ny,Z0+sign*.002]];
      });
      // A formed stainless lip has two bright bevels, not a heavy round
      // chrome pipe at each side of every chair.
      for(let i=1;i<lip.length;i++)for(let j=0;j<2;j++)
        b.quad(band,lip[i-1][j],lip[i-1][j+1],lip[i][j+1],lip[i][j]);
    }
    b.box(m.vent,x-.096*s,y0-.084,z,.253,.042,w-.010);
    // Floor supports visibly taper at the wall junction, but stay within
    // the original under-seat footprint on every route.
    b.quad(m.inskirt,[x+.13*s,y+.031,zL],[x+.13*s,y+.031,zR],[x,y0-.065,zR],[x,y0-.065,zL]);
    b.box(m.interpanel,x+.099*s,y+.124,z,.102,.247,Math.max(.11,w*.34));
    if(p.id==='type9'&&detail) {
      // CAF heating grille integrates the seat kick; the slanted face
      // remains outboard of the cushion edge and existing walking envelope.
      const yl=y+.049, yu=y0-.082, xl=x-.064*s, xu=x-.123*s;
      // A higher seat next to the step overhangs a little. Stop the
      // plenum at that floor rise so there is no floating sheet past it.
      const rise=trainAisleStair(p,Math.sign(z)).upperStart;
      const upper=y>p.floor+.1;
      const l=Math.max(zL+.011,upper?(z>0?rise+.008:-Infinity):-rise+.008);
      const r=Math.min(zR-.011,upper?(z<0?-rise-.008:Infinity):rise-.008);
      const u=(r-l)/.033,v=(yu-yl)/.033;
      b.quad(m.panelShadow,[xl,yl-.016,l-.009],[xl,yl-.016,r+.009],[xu,yu+.009,r+.009],[xu,yu+.009,l-.009]);
      b.quad(m.perforated,[xl-.0021*s,yl,l],[xl-.0021*s,yl,r],[xu-.0021*s,yu,r],[xu-.0021*s,yu,l],
       [[0,0],[u,0],[u,v],[0,v]]);
      for(const Z of [l,r])b.rod(m.doorInset,[xl-.0028*s,yl,Z],[xu-.0028*s,yu,Z],.0048,5);
      b.rod(m.doorInset,[xl-.0016*s,yl,l],[xl-.0016*s,yl,r],.0048,5);
    }
  } else {
    S(m.silver,x,y0-.052,z,.46,.122,w-.014,.045);
    S(m.seat,x-s*.009,y0+.024,z,.455,.076,w-.027,.031);
    S(m.seat,x+s*.209,y0+.26,z,.083,.466,w-.026,.039,0,0,-s*.106);
    b.box(m.primer,x+s*.055,y+.156,z,.216,.303,Math.max(.19,w-.093));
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
function doorInterior(b,m,p,at,s,z,H,detail) {
  const floor=insideFloor(p,z), top=Math.min(p.shoulder-.12,floor+p.doorH);
  const x=s*(p.width*.5-.19);
  const w=p.doorW*.5;
  for(const dir of [-1,1]){
    const a=z+dir*(w+.095);
    if(isCRRC(p))glazedGuard(b,m,p,s,a,dir,floor,detail);
    else if(p.heritage||p.articulated) {
      b.tube(m.rail,[[x,floor+.38,a],[x-s*.05,floor+.552,a],[x-s*.06,floor+1.20,a],[x-s*.021,floor+1.42,a]],.020,7);
    } else {
      b.rod(m.rail,[x,floor+.414,a],[x-s*.056,top-.104,a],.023,8);
      b.rod(m.chrome,[x,floor+.43,a],[x-s*.117,floor+.43,a],.019,6);
      b.rod(m.chrome,[x-s*.056,top-.14,a],[x+s*.017,top-.14,a],.017,6);
      b.round(p.id==='blue'||p.id==='red18'?m.interpanel:m.ivory,s*(Math.abs(x)-.142),floor+.648,a+dir*.07,.281,1.14,.112,.032);
      b.round(m.polymer,s*(Math.abs(x)-.165),floor+.81,a+dir*.07,.240,.155,.118,.029);
    }
  }
  if(!p.heritage) {
    // The warning is fixed to the aisle face of the operator cover. It
    // must clear the service panels running behind it on articulated cars.
    const panelX=s*(p.width*.5-.293),panelY=Math.min(top+.044,H-.276);
    b.round(m.ivory,panelX+s*.012,panelY,z,.026,.125,.598,.009);
    silk(b,at,'warning',[panelX-s*.004,panelY,z],.54,.101,[0,0,s]);
    if(!isCRRC(p)){
      b.box(m.rubber,x+s*.027,top-.112,z+w-.097,.018,.093,.16);
      b.box(s<0?m.portDoor:m.starDoor,x+s*.015,top-.112,z+w-.097,.018,.052,.093);
    }
  }
}

export function sectionInterior({b,m,p,atlas,lo,hi,cabFront=false,cabBack=false,detail=true}) {
  const width=p.width*.5;
  const crown=p.shoulder-.095;
  const L=hi-lo;
  const zstart=lo+(cabFront?cabOffset(p)+.03:.091),zend=hi-(cabBack?cabOffset(p)+.03:.091);
  if(zend<=zstart)return;
  if(p.id==='pcc')return pccSaloon({b,m,p,atlas,start:zstart,end:zend,detail});
  const mid=(zstart+zend)*.5,span=zend-zstart;
  b.box(m.ceiling,0,crown+.02,mid,p.width*.76,.083,span);
  if(isCRRC(p)){
    const W=width*.46;
    for(const s of [-1,1]){
      b.box(m.vent,s*W,crown-.037,mid,.033,.033,span);
      b.box(m.chrome,s*(W-.018),crown-.041,mid,.006,.019,span);
      b.box(m.rubber,s*(W-.006),crown-.056,mid,.008,.007,span);
    }
    for(let zz=zstart+1.28;zz<zend-.2;zz+=1.36)b.box(m.polymer,0,crown-.022,zz,W*2,.003,.003);
    if(detail)for(let zz=zstart+1.89;zz<zend-.7;zz+=3.95){
     for(const s of [-1,1]){
      b.round(m.wallSeam,s*W*.60,crown-.022,zz,.241,.005,.284,.002);
      b.round(m.ceilingTray,s*W*.60,crown-.026,zz,.230,.006,.273,.002);
      for(const e of [-1,1])for(const g of [-1,1])
       b.rod(m.vent,[s*W*.60+e*.100,crown-.029,zz+g*.119],[s*W*.60+e*.100,crown-.0305,zz+g*.119],.0031,6);
     }
    }
  }
  for(const s of [-1,1]){
    b.box(m.ivory,s*width*.771,crown-.043,mid,width*.474,.068,span,0,0,-s*.246);

  }
  if(!p.heritage)carriageLiner(b,m,p,atlas,zstart,zend,detail);
  if(detail||!p.heritage) {
    const n=!detail||isCRRC(p)?0:Math.floor(L/.60);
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
      const atx=s*width*.640;
      b.rod(m.rail,[atx,crown-.21,zstart+.12],[atx,crown-.21,zend-.14],.0205,12);
      // Eyelets are shaded as a single mesh; the straps are different lengths.
      if(!p.heritage)for(let z=zstart+.73;z<zend-.46;z+=isCRRC(p)?.975:.76){
        const y=crown-.205,h=.213+(Math.floor((z-zstart)/.57)%2)*.035;
        const x=atx;
        if(detail){
         b.rod(m.chrome,[x,y-.005,z-.022],[x,y-.005,z+.022],.0247,11);
         b.rod(m.grip,[x,y-.005,z-.017],[x,y-.005,z+.017],.025,11);
         b.rod(m.chrome,[x-.014,y-.045,z],[x+.014,y-.045,z],.005,8);
        }
        if(isCRRC(p)&&detail){
         // The light-coloured strap slips around a two-part collar.
         b.rod(m.silver,[x,y-.005,z-.023],[x,y-.005,z+.023],.0264,11);
         b.rod(m.rubber,[x,y-.005,z-.014],[x,y-.005,z+.014],.0268,11);
         b.rod(m.chrome,[x-.018,y-.045,z],[x+.018,y-.045,z],.0067,9);
        }
        b.box(m.grip,x,y-.042,z,.022,.078,.039);
        b.tube(m.grip,[[x,y-.061,z-.011],[x,y-h*.54,z-.047],[x,y-h*.84,z-.063],[x,y-h,z-.037],[x,y-h,z+.037],[x,y-h*.84,z+.063],[x,y-h*.54,z+.047],[x,y-.061,z+.011]],.0075,detail?6:4);
      }
    }
  }
  for(const s of [-1,1]){
    const D=sideDoors(p,s).filter(a=>a>lo && a<hi),padding=seatPadding(p);
    const gaps=[];
    let zlast=zstart;
    for(const [index,z] of D.entries()){
      if(z-p.doorW*.5>zlast)gaps.push([zlast,z-p.doorW*.5-padding]);
      zlast=Math.max(zlast,z+p.doorW*.5+padding);
      doorInterior(b,m,p,atlas,s,z,crown,detail);
      vestibuleDressing(b,m,p,atlas,s,z,crown,detail);
      if(detail&&isCRRC(p)&&index===0){
        const y=insideFloor(p,z)+1.14,zz=z+(s===1?1:-1)*(p.doorW*.5+.310);
        helpPoint(b,m,atlas,s,zz,y,h=>carSideX(p,h));
      }
    }
    if(zend>=zlast)gaps.push([zlast,zend]);
    const left=Math.abs(zstart)>Math.abs(zend)?zstart:zend;
    for(const [a,c] of gaps){
      const len=c-a;
      if(len<.48)continue;
      const seats=baySeatCount(p,len);
      const center=(a+c)*.5;
      const longitudinal=seatBank(p,len,center);
      if(longitudinal){ // benches divided into individually contoured shells
        if(mobilityBay(p,len,center,s)){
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
          seat(b,m,p,s*(width-.329),s,a+.24,.449,insideFloor(p,a+.26),false,detail);
          seat(b,m,p,s*(width-.329),s,c-.24,.449,insideFloor(p,c-.26),false,detail);
        } else {
          for(let j=0;j<seats;j++){
            const z=mix(a,c,(j+.5)/seats);
            const amber=p.id==='orange'&&seats>4&&Math.abs(j-(seats-1)/2)<1.2;
            seat(b,m,p,s*(width-.326),s,z,len/seats-(isCRRC(p)?0:.026),insideFloor(p,z),false,detail,amber);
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
      dressSeatBay(b,m,p,atlas,s,a,c,detail);
      if(detail&&!isCRRC(p)){
        if(len>1.17)pole(b,m,p,s,a+.19,insideFloor(p,a+.19),crown);
        if(len>2.13)pole(b,m,p,s,c-.19,insideFloor(p,c-.19),crown);
      }
      if(len>1.58&&!p.heritage){
        const cr=isCRRC(p),spot=clamp(p.windowTop+.123,p.windowTop+.081,crown-.122);
        const W=Math.min(len-.23,cr?1.914:1.802);
        const a=cr?.089:.156,X=cr?width-.254:carSideX(p,spot)-.169;
        b.round(m.ivory,s*X,spot,center,.024,.183,W+.033,.009,0,0,s*a);
        silk(b,atlas,'map',[s*(X-.0145),spot,center],W,.166,[0,0,s],[-s*Math.sin(a),Math.cos(a),0]);
        if(cr&&len>2.20){
         const atY=insideFloor(p,center)+.985,atZ=center-s*len*.301;
         const xx=s*(width-.129);
         b.round(m.ivory,xx,atY,atZ,.027,.179,.42,.013);
         silk(b,atlas,'placard',[xx-s*.016,atY,atZ],.324,.102,[0,0,s]);
        }

      }
      if(detail&&len>2.45&&Math.abs(center-left)<4.42) {
        const atY=p.windowBottom-.18;
        silk(b,atlas,'notice',[s*(carSideX(p,atY)-.112),atY,center],.29,.147,[0,0,s]);
      }
    }
  }
  aisleRise(b,m,p,atlas,lo,hi,detail);
  if(detail&&span>.65&&!isCRRC(p)&&p.id!=='type9'){
    for(let j=0;j<Math.ceil(span/2.09);j++) {
      const z=zstart+.81+j*2.09;
      if(z>zend)break;
      b.box(m.inskirt,0,insideFloor(p,z)+.0006,z,p.width*.84,.002,.007);
    }
  }
}

export function articulationInterior(b,m,p,detail=true){
  const F=p.floor,L=p.artLength,W=p.width-.15, T=p.shoulder;
  b.box(m.deck,0,F-.036,0,W-.19,.103,L+.26,0,0,0,xFloorUv);
  const isEight=p.id==='type8', central=isEight?.68:0;
  for(const [start,end] of central?[[-L/2-.10,-central/2],[central/2,L/2+.10]]:[[-L/2-.133,L/2+.133]]) {
    const N=Math.ceil((end-start)/.072)*2;
    const inX=(s,i)=>s*(W*.45-(i%2?.068:0));
    for(let i=0;i<N;i++){
      const z=mix(start,end,i/N), z2=mix(start,end,(i+1)/N);
      for(const s of [-1,1]){
        const x=inX(s,i),xx=inX(s,i+1), mat=detail?(i%2?m.bellowsValley:m.bellowsCrest):(i%2?m.rubber:m.primer);
        b.quad(mat,[x,F,z],[xx,F,z2],[xx,T,z2],[x,T,z]);
      }
      const a=i%2?.037:0, a2=(i+1)%2?.037:0;
      b.quad(detail?(i%2?m.bellowsValley:m.bellowsCrest):m.rubber,[-W*.45,T-a,z],[W*.45,T-a,z],[W*.45,T-a2,z2],[-W*.45,T-a2,z2]);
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
  if(!detail){b.box(m.lamps,0,T-.067,0,.42,.031,.073);return}
  b.round(m.vent,0,T-.040,0,.482,.055,.142,.011);
  b.box(m.lamps,0,T-.067,0,.414,.019,.084);
  for(const e of [-1,1]){
   const z=e*(L*.5-.015);
   // The accordion terminates in a soft-lined metal extrusion and a
   // proper sill plate; it no longer reads as bare black cardboard.
   const path=[[-W*.445,F+.025,z],[-W*.445,T-.082,z],
        [-W*.429,T-.014,z],[W*.429,T-.014,z],
        [W*.445,T-.082,z],[W*.445,F+.025,z]];
   b.tube(m.panelShadow,path,.029,8);
   b.tube(m.vent,path.map(([x,y,Z])=>[x*.994,y-.005,Z-e*.026]),.013,7);
   b.box(m.vent,0,F+.012,z,W*.81,.023,.059);
   b.box(m.rubber,0,F+.026,z,W*.57,.006,.014);
  }
}

export function cabin({b,m,p,atlas,front=true,detail=true}) {
  const sign=front?-1:1, A=bodyHalf(p), P=cabOffset(p);
  const z=d=>sign*(A-d);
  const H=p.shoulder-.10, B=insideFloor(p,A-.736);
  const half=p.width*.5;
  const centerline=p.heritage?-.18:p.articulated?-.26:.72;
  const q=front?1:-1, X=x=>q*x;
  const w=half-.092;
  const cabinStairs=[-1,1].flatMap(side=>sideDoors(p,side).map(at=>trainStair(p,at,side)).filter(Boolean));
  const shave=(mat,y,xOuter,bias)=>{
    const w=carSideX(p,y)-xOuter;
    const notches=mat===m.deck?cabinStairs:[];
    const seam=Array.from({length:15},(_,j)=>mix(-w,w,j/14));
    for(const stair of notches)if(stair.inner<w)seam.push(stair.side*stair.inner);
    seam.sort((a,b)=>a-b);
    const cut=(poly,at,sgn)=>{
      if(!Number.isFinite(at))return poly;
      const out=[];
      for(let i=0;i<poly.length;i++){
        const A=poly[i],C=poly[(i+1)%poly.length],a=(A[1]-at)*sgn,c=(C[1]-at)*sgn;
        if(a>=0)out.push(A);
        if((a<0&&c>0)||(a>0&&c<0))out.push([mix(A[0],C[0],a/(a-c)),at]);
      }
      return out;
    };
    for(let j=1;j<seam.length;j++){
      const x=seam[j-1],x2=seam[j],mid=(x+x2)*.5;
      if(x2-x<.0001)continue;
      const a=z(frontOffset(p,x,y)+bias),aa=z(frontOffset(p,x2,y)+bias),k=z(P+.057);
      const apertures=notches.filter(stair=>mid*stair.side>stair.inner&&stair.maxZ>Math.min(a,aa,k)&&stair.minZ<Math.max(a,aa,k))
        .sort((u,v)=>u.minZ-v.minZ);
      if(!apertures.length){
        b.quad(mat,[x,y,a],[x2,y,aa],[x2,y,k],[x,y,k],[[x*.78,a*.78],[x2*.78,aa*.78],[x2*.78,k*.78],[x*.78,k*.78]]);
      }else{
        const poly=[[x,a],[x2,aa],[x2,k],[x,k]];
        let cursor=-Infinity;
        const floor=(lo,hi)=>{
          const chunk=cut(cut(poly,lo,1),hi,-1);
          if(chunk.length>2)b.shape(mat,chunk.map(([x,z])=>[x*.78,z*.78]),[],(x,z)=>[x/.78,y,z/.78]);
        };
        for(const stair of apertures){
          if(cursor<stair.minZ)floor(cursor,stair.minZ);
          cursor=Math.max(cursor,stair.maxZ);
        }
        floor(cursor,Infinity);
      }
    }
  };
  shave(m.deck,B+.003,.084,.099);
  shave(m.ivory,H+.009,.047,.089);
  b.box(m.lamps,0,H-.014,z(P*.85),.437,.029,.12);
  if(!p.heritage){
    if(p.articulated) {
      const nominal=z(P+.005);
      const entry=cabinStairs.find(t=>t.side===q&&nominal>t.minZ&&nominal<t.maxZ);
      // Put the partition behind the whole boarding bay on stepped trams,
      // not down the middle of the front door. The driver position is unchanged.
      const panelZ=entry?(sign<0?entry.maxZ:entry.minZ)-sign*.113:nominal;
      const panel=(x,y)=>[X(x),y,panelZ];
      const hull=rrect(-.079,B+.00,w,H,.035);
      const hole=rrect(.082,B+.96,w-.10,H-.13,.074);
      b.shape(m.ivory,hull,[hole],panel);
      b.shape(m.glass,hole,[],(x,y)=>[X(x),y,panelZ-sign*.010]);
      frame(b,m.rubber,.074,B+.95,w-.088,H-.121,.079,.034,panel);
      b.rod(m.rail,[X(.035),B+.08,panelZ-sign*.031],[X(.035),B+1.4,panelZ-sign*.031],.022,7);
      greenBulkhead(b,m,p,atlas,B,H,w,panelZ,q,detail);
    } else {
      bulkhead(b,m,p,atlas,B,H,w,z,P,q,detail);
    }
  }
  const atX=X(centerline);
  // The operating end has its own animated desk. Unattended cab ends only
  // need the outer cabinet and fabric seat visible through their glass.
  if(!detail){
    const W=p.heritage?.79:p.articulated?1.01:1.13;
    b.round(m.polymer,atX,B+.65,z(.48),W,.57,.36,.037);
    b.round(m.rubber,atX,B+.944,z(.52),W,.244,.124,.024,sign*.093);
    b.round(m.vent,atX,B+.754,z(.68),W,.102,.36,.035);
    b.box(m.dial,atX,B+.956,z(.591),W*.42,.167,.007,sign*.093);
  }
  const seatZ=z(P-.29);
  b.rod(m.primer,[atX,B+.025,seatZ],[atX,B+.468,seatZ],.088,12);
  b.rod(m.chrome,[atX,B+.32,seatZ],[atX,B+.465,seatZ],.061,12);
  b.round(m.rubber,atX,B+.492,seatZ,.437,.144,.421,.054);
  b.round(m.rubber,atX,B+.79,z(P-.10),.454,.512,.131,.052,sign*.077);
  b.round(m.primer,atX,B+1.107,z(P-.073),.233,.155,.118,.047);
  for(const s of [-1,1]){
    b.round(m.rubber,atX+s*.246,B+.706,seatZ,.057,.047,.295,.022);
    b.rod(m.primer,[atX+s*.229,B+.47,z(P-.20)],[atX+s*.246,B+.708,z(P-.20)],.023,6);
  }
}
