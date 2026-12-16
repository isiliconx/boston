import * as T from 'three';
import packet from '../data/south-city-building-shells.json' with {type:'json'};
import {landmarkKit} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';

export const SOUTH_CITY_SHELLS=packet.buildings;
export const SOUTH_CITY_REPLACED=new Set([26990,26991,27438,27439,27440,27311,27312,34687,27309,27338,27485,27486,27487,27488,27489,27490,27491,27492,27493,27554,27546,33962,33963,33965,33966]);
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
const lerp=(a,b,t)=>a+(b-a)*t;
const unit=a=>a-Math.floor(a);
const S=.70710678;
// Survey controls capture envelopes; window and finish styling is original.
// Pattern UVs are in metres in the actual wall plane, not screen space.
export const SOUTH_FACADE_STYLE={
 'one-financial':{bands:[-.05,7.53,26.828,29.272,174],pitch:4.08,pane:2.15},
 'federal-reserve':{bands:[-.12,5.17,8.13,12.2,14.9,15.93,16.73,20.2,22.626,29.80,165.40],pitch:4.35,pane:3.45},
 '125-summer':{bands:[-.10,5.55,9.38,22.03,24.37,79.13],pitch:3.55,pane:2.24},
 '175-federal':{bands:[-.10,13.62,28.70,72.58],pitch:3.73,pane:2.59},
 '245-summer':{bands:[-.10,6.65,9.14,60.9],pitch:4.21,pane:3.85},
 '45-high':{bands:[-.06,5.18,13.35,43.60],pitch:3.52,pane:2.19}
};
function slice(poly,y,above){
 const R=[];
 for(let j=0;j<poly.length;j++){
  const A=poly[j],B=poly[(j+1)%poly.length],inside=A[1]>=y,after=B[1]>=y;
  if(above===inside)R.push(A);
  if(inside!==after){const t=(y-A[1])/(B[1]-A[1]);R.push([lerp(A[0],B[0],t),y,lerp(A[2],B[2],t)]);}
 }
 return R;
}
function edgeSlice(poly,nx,nz,k,above){
 const R=[],coord=p=>nx*p[0]+nz*p[2];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],A=coord(a),B=coord(b),inside=A>=k,after=B>=k;
  if(above===inside)R.push(a);
  if(inside!==after){const q=(k-A)/(B-A);R.push([lerp(a[0],b[0],q),lerp(a[1],b[1],q),lerp(a[2],b[2],q)]);}
 }
 return R;
}
const horizontal=(p,y)=>{
 const q=[];
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length];if((a[1]<y)===(b[1]<y))continue;
  const t=(y-a[1])/(b[1]-a[1]);q.push([lerp(a[0],b[0],t),y,lerp(a[2],b[2],t)]);
 }
 return q;
};
function surface(kind,settings){
 const {body,metal=.1,rough=.74,glow=.31,weather=1}=settings;
 const fenestration=['atrium','concourse','bank-pane','office','retail','striped'].includes(kind);
 const panelKind=kind==='aluminum'||kind==='stone'||kind==='facade';
 const c=document.createElement('canvas'),l=document.createElement('canvas'),g=c.getContext('2d'),e=l.getContext('2d');
 const W=384,H=512;c.width=l.width=W;c.height=l.height=H;
 const p=g.createImageData(W,H),n=e.createImageData(W,H),r=stateNoise(12005+kind.charCodeAt(kind.length-1)*7),litWeights=[0,.80,.26,0,0,.33,.70,.09,.9,0,.12,.79,0,0,.40,0];
 const cap=(a,b,d)=>Math.min(1,Math.max(0,(d-a)/(b-a)));
 const randomCanvas=()=>Array.from({length:64},()=>r());const jits=randomCanvas(),tints=randomCanvas();
 const panes=kind==='atrium'?4:kind==='bank-pane'?4:kind==='concourse'?4:kind==='office'?5:4;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const idx=(x+y*W)*4,gy=y/H*4,gx=x/W*panes,row=Math.floor(gy),col=Math.floor(gx),Y=1-unit(gy),X=unit(gx);
  const colS=col+row*panes,J=tints[colS],L=litWeights[colS%16];
  const fine=(r()-.5)*(kind==='stone'||kind==='facade'?17:6),haze=2.3*Math.sin((gx*.53+gy*.52)*Math.PI)+1.1*Math.sin(gx*6.1+gy*3.39);
  const breathing=.73+.24*Math.sin(gx*1.37+gy*.71+J*1.25),specks=jits[colS]*7-3.5;
  let colr=body.map((v,k)=>v+fine+specks*.65+haze*.41),lum=0;
  const V=Math.min(X,1-X),U=Math.min(Y,1-Y);
  if(fenestration){
   const top=kind==='atrium'?.938:kind==='bank-pane'?.80:kind==='concourse'?.904:kind==='striped'?.69:.815;
   const floor=kind==='atrium'?.05:kind==='concourse'?.077:kind==='bank-pane'?.135:.195;
   const mullion=kind==='atrium'?.018:kind==='bank-pane'?.032:kind==='striped'?.025:.065;
   const band=Y<floor||Y>top;
   const transitY=cap(.11,.93,Y),interior=Math.pow(Math.abs(2*X-1),6)*.08+Math.max(0,(Y-.84)*.88),blinds=L>.19&&Math.sin(Y*235)*.017*J;
   if(!band&&V>mullion){
    const horizon=.82+.24*transitY+.12*breathing+.39*(J-.5);
    const screen=(Y>.82&&J>.59?14:0)+(X>.37&&X<.89&&Y>.25&&Y<.31&&L>.40?9:0);
    const tone=kind==='bank-pane'?[53,62,63]:kind==='atrium'?[49,88,85]:kind==='concourse'?[64,84,80]:kind==='retail'?[57,79,91]:kind==='striped'?[47,55,61]:[59,72,79];
    colr=tone.map((v,k)=>v*horizon + fine*.80+specks+screen+14*interior+((blinds||0)*48));
    lum=L*weather*(.49+.28*transitY)*(.70+.30*breathing) * (Y>.15 && Y<.90?1:.52);
    if(kind==='concourse'&&Y>.72)lum=.6+.19*breathing;
   }else if(band){
    const shade=Y<floor?-.14+.25*Y/floor:.20-.27*(Y-top)/(1-top);colr=colr.map(v=>v*(.94+shade)*(.94+.055*breathing));
   }else colr=colr.map(v=>v*(V<mullion*.35?.66:.82));
  }else if(panelKind){
   const edge=Math.min(U*1.03,V);
   const vY=(.07+Math.pow(Y,.95))*(kind==='aluminum'?.09:.025);
   const patch=4*Math.sin(X*7.2+row)*Math.sin(Y*8.6+col);
   colr=colr.map(v=>v*(.94+vY)+patch+(edge<.014?-15:0) +(V<.025&&X<.06?8:0));
  }else if(kind==='soffit'){
   const seam=U<.015||V<.015;
   colr=colr.map(v=>v*(seam?.77:(.81+.12*X+.08*Y))+fine);
   if(row%2&&col%3===0&&Math.hypot((X-.5)*.86,Y-.52)<.055)lum=1.0;
  }
  for(let j=0;j<3;j++){p.data[idx+j]=colr[j];n.data[idx+j]=lum*255*[1,.85,.63][j];}
  p.data[idx+3]=n.data[idx+3]=255;
 }
 g.putImageData(p,0,0);e.putImageData(n,0,0);
 const mat=new T.MeshStandardMaterial({map:mapped(T,c),metalness:metal,roughness:rough,envMapIntensity:kind==='atrium'?.70:.43,
  emissive:0xffefd8,emissiveMap:mapped(T,l),emissiveIntensity:.035});
 return {mat,glow};
}
const profiles={
 aluminum:['aluminum',{body:[166,171,171],metal:.43,rough:.53,glow:.03}],
 stone:['stone',{body:[139,127,113],metal:.01,rough:.88,glow:0}],
 facade:['facade',{body:[181,174,158],metal:.04,rough:.76,glow:0}],
 atrium:['atrium',{body:[160,173,166],metal:.36,rough:.30,glow:1.10}],
 concourse:['concourse',{body:[110,123,118],metal:.17,rough:.36,glow:.95}],
 bankPane:['bank-pane',{body:[163,169,168],metal:.28,rough:.43,glow:.86}],
 office:['office',{body:[153,146,132],metal:.14,rough:.53,glow:.88}],
 retail:['retail',{body:[141,116,97],metal:.20,rough:.48,glow:.95}],
 striped:['striped',{body:[169,169,158],metal:.15,rough:.47,glow:.81}],
 aged:['striped',{body:[111,101,93],metal:.09,rough:.59,weather:.67,glow:.81}],
 soffit:['soffit',{body:[146,126,94],metal:.18,rough:.64,glow:1.37}]
};
const nDot=(n,x,z)=>n.x*x+n.z*z;
const wallRole=(k,n,d,y)=>{
 const a=Math.atan2(n.x,n.z)*180/Math.PI;
 if(k==='federal-reserve'){
  // Only the long north-west and south-east planes flanked by the natural
  // aluminum end cores get the washboard treatment; solid end walls stay solid.
  const bank=(Math.abs(a+44.8)<1.4&&Math.abs(d+22.16)<.21)||(Math.abs(a-135.2)<1.4&&Math.abs(d-51.39)<.21);
  if(bank&&y>=29.80&&y<=165.4)return 'bankPane';
  if(bank&&y<5.17)return 'concourse';
  if(a < -43 && a > -47 && d > -18.2 && d < -15.8 && y > 12.2 && y < 22.626)return 'soffit';
  const annex=y<22.62&&((a>58&&a<84)||(a>131&&a<139)||(a>43&&a<48))&&d>112;
  return annex&&y>8.13?'bankPane':'aluminum';
 }
 if(k==='one-financial'){
  if(Math.abs(a-79.5)<2.0&&Math.abs(d+37.018)<.24&&y<26.829)return 'atrium';
  if(y>29.272&&y<174)return 'striped';
  if(y<7.53&&a>-65&&a<50)return 'concourse';
  return 'facade';
 }
 if(k==='125-summer')return y>24.37&&y<79.13?'office':y<5.55?'retail':y<22.03?'office':'facade';
 if(k==='175-federal')return y<13.62?'concourse':y>=28.70&&y<72.58?'aged':'stone';
 if(k==='245-summer')return y>9.14&&y<60.9?'aged':y<6.65?'retail':'stone';
 return y>5.18&&y<43.6?'office':y<5.18?'retail':'facade';
};
export function makeSouthCityBuildingShells({quality='medium'}={}){
 const kit=landmarkKit('Dewey · Boston Planning exterior massing',quality),{group,box,mat}=kit;
 const matMap=Object.fromEntries(Object.entries(profiles).map(([k,[a,b]])=>[k,surface(a,b)]));
 const roof=mat(0x555753,.91,.06),roofMetal=mat(0x8f9190,.56,.36),fin=mat(0xaeb2af,.36,.56),mullion=mat(0x72847e,.37,.54), bronze=mat(0x4e5551,.54,.51);
 const floorRanges={};
 for(const [id,model] of Object.entries(SOUTH_CITY_SHELLS)){
  const V=model.v,style=SOUTH_FACADE_STYLE[id],bucket=new Map(),flanges=[];
  function emit(m,poly,n,mode){
   let out=bucket.get(m);if(!out)bucket.set(m,out=[[],[]]);
   const acrossX=n.z,acrossZ=-n.x,horizontal=mode==='top'||mode==='bottom';
   const body=mode==='bankPane'||mode==='atrium'||mode==='concourse'||mode==='retail'||mode==='striped'||mode==='aged'||mode==='office';
   const sx=horizontal?.085:body?1/(style.pane*(mode==='office'?5:4)):.22,sy=horizontal?.23:body?1/(style.pitch*4):.19;
   const vOffset=mode==='atrium'?.46:mode==='bankPane'?-.37:0;
   for(let j=1;j+1<poly.length;j++)for(const p of [poly[0],poly[j],poly[j+1]]){
    out[0].push(...p);out[1].push(horizontal?p[0]*sx:(p[0]*acrossX+p[2]*acrossZ)*sx,(horizontal?p[2]:(p[1]+vOffset))*sy);
   }
  }
  for(const f of model.tri){
   const xyz=f.map(i=>V[i]),a=new T.Vector3(...xyz[0]),b=new T.Vector3(...xyz[1]),c=new T.Vector3(...xyz[2]),n=b.clone().sub(a).cross(c.sub(a));
   if(n.lengthSq()<.0001)continue;n.normalize();
   const low=Math.min(...xyz.map(p=>p[1])),high=Math.max(...xyz.map(p=>p[1]));
   if(Math.abs(n.y)>.66){
    const underside=n.y<0&&low>3.8;const m=underside?matMap.soffit.mat:high>162&&id==='one-financial'?roofMetal:roof;
    emit(m,xyz,n,underside?'bottom':'top');continue;
   }
   const d=nDot(n,a.x,a.z),bounds=[low,...style.bands.filter(v=>v>low&&v<high),high];
   const frontPlane=xyz.map(([x,,z])=>-.704635*x+.70957*z);
   const cutsBankSlot=id==='federal-reserve'&&Math.min(...frontPlane)>-23.1&&Math.max(...frontPlane)<-15.7;
   for(let i=1;i<bounds.length;i++){
    const l=bounds[i-1],h=bounds[i],role=wallRole(id,n,d,(l+h)*.5),p=slice(slice(xyz,l,true),h+.00001,false);
    if(p.length<3)continue;
    if(cutsBankSlot&&l>=15.93-.001&&h<=22.626+.001){
     // The city's surveyed coarse model spans the lower lobby in three
     // solid blocks. Street-eye photography shows a continuous recessed
     // bridge void. Keep survey limits at the ends but make the slot
     // physically open (no coplanar overlay or patches on front walls).
     const left=edgeSlice(p,.70957,.704635,75.41,false),right=edgeSlice(p,.70957,.704635,117.54,true);
     if(left.length>2)emit(matMap[role].mat,left,n,role);
     if(right.length>2)emit(matMap[role].mat,right,n,role);
    }else emit(matMap[role].mat,p,n,role);
    if(role==='atrium'||role==='bankPane'&&id==='federal-reserve'&&l>=29.8){
     const pitch=role==='atrium'?4.08:4.35,start=role==='atrium'?3.62:31.14;
     if(quality==='low'&&role==='bankPane'&&n.x>0)continue;
     for(let Y=start;Y<h;Y+=pitch){
      if(Y<=l||Y>=h)continue;
      const q=horizontal(p,Y);if(q.length===2)flanges.push({q,n,role});
     }
    }
   }
  }
  for(const [material,[coords,uv]] of bucket){
   if(!coords.length)continue;
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
   const m=new T.Mesh(g,material);m.name=id;m.receiveShadow=true;group.add(m);
  }
  for(const {q:[a,b],n,role} of flanges){
   const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5,dy=a[1],w=Math.hypot(b[0]-a[0],b[2]-a[2]);
   if(w<.032)continue;
   const angle=Math.atan2(n.x,n.z),atr=role==='atrium';
   box(x+n.x*(atr?.07:.324),dy,z+n.z*(atr?.07:.324),w+.008,atr?.104:.224,atr?.198:.739,fin,angle);
   if(!atr)box(x+n.x*.632,dy+.03,z+n.z*.632,w+.009,.072,.153,roofMetal,angle);
  }
  floorRanges[id]={faces:model.tri.length,materials:bucket.size};
 }
 // 655 Atlantic: silver wordmark canopy and slightly recessed bright glazing.
 const nd=[.9832549,.1822355],t=[nd[1],-nd[0]],x=-49.262,z=62.676,Y=3.38;
 const atrium=(u,y,v,w,h,d,m)=>box(x+t[0]*u+nd[0]*v,y,z+t[1]*u+nd[1]*v,w,h,d,m,Math.atan2(...nd));
 atrium(0,Y,.34,18.77,.40,.76,fin);atrium(0,Y-.21,.35,18.38,.097,.63,bronze);
 const word=print(T,1024,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.font='500 67px Arial';g.textAlign='center';g.fillStyle='#525958';g.fillText('ONE FINANCIAL CENTER',w*.5,h*.69);});
 const tag=new T.Mesh(new T.PlaneGeometry(13.8,.46),word);tag.rotation.y=Math.atan2(...nd);tag.position.set(x+nd[0]*.731,Y,z+nd[1]*.731);group.add(tag);
 for(let i=-6;i<=6;i++){
  if(i!==0)atrium(i*1.31,1.45,.069,.055,2.79,.096,mullion);
  atrium(i*1.31+.42,1.15,.102,.24,.021,.082,fin);
  if(i%3===0)atrium(i*1.31,3.05,.17,.69,.058,.220,mat(0xd5d3b1,.40,.31));
 }
 // Approximate entry rather than making a fictitious station access point.
 // The existing terminal route never moves into either office footprint.
 const bankYaw=-Math.PI/4,bankN=[-S,S],bankT=[S,S];
 const facadePoint=(u,y,d)=>[bankT[0]*u+bankN[0]*d,y,bankT[1]*u+bankN[1]*d];
 const trimAt=(u,y,d,w,h,depth,m)=>box(...facadePoint(u,y,d),w,h,depth,m,bankYaw);
 // The old public mesh approximates this cantilever as a closed block.
 // Add the visible raised sign panel, dark undercut and actual recessed
 // band of entry glazing to the lobby only (no public collision/entrance).
 const metal=matMap.aluminum.mat,wall=mat(0xaab0ac,.54,.45),glass=mat(0x445e53,.30,.40);
 trimAt(92.18,2.57,-16.12,14.4,4.35,.41,glass);
 for(const u of [85.4,88.1,90.8,93.5,96.2,98.9])trimAt(u,2.43,-15.87,.079,4.24,.12,mullion);
 trimAt(92.18,4.78,-15.94,14.4,.18,.41,fin);
 for(const u of [90.0,92.2,94.4]){
  trimAt(u,1.37,-15.82,1.53,2.72,.19,bronze);
  trimAt(u,1.42,-15.68,1.35,2.46,.082,glass);
  trimAt(u,.99,-15.62,.49,.043,.11,fin);
 }
 trimAt(92.18,9.81,-15.58,14.4,6.79,2.64,metal);
 trimAt(92.18,8.62,-14.17,14.2,.64,.12,glass);
 trimAt(92.18,4.38,-14.23,14.4,.31,.26,wall);
 const slot=mat(0x574f45,.79,.19),gold=mat(0x86755f,.64,.24);
 // 140-foot suspended span between the building's two folded pylons.
 // Its back plane, upper soffit and lower ledge are all behind the
 // façade plane. The bronze only catches local glow during dusk.
 trimAt(96.42,19.31,-29.72,42.08,6.75,.28,slot);
 trimAt(96.42,22.640,-25.98,42.08,.22,7.17,gold);
 trimAt(96.42,15.871,-25.96,42.08,.23,7.21,wall);
 for(let i=1;i<15;i++){
  const u=75.41+i*42.08/15;
  trimAt(u,22.520,-26.05,.026,.028,6.97,wall);
 }
 for(const u of [75.44,117.48])trimAt(u,19.24,-26.23,.222,6.65,6.99,wall);
 const signature=print(T,1024,130,(g,w,h)=>{g.clearRect(0,0,w,h);g.font='500 59px Arial';g.fillStyle='#545d5b';g.textAlign='center';g.fillText('FEDERAL RESERVE BANK OF BOSTON',w*.5,h*.694);});
 const lettering=new T.Mesh(new T.PlaneGeometry(11.32,.42),signature);lettering.rotation.y=bankYaw;lettering.position.set(...facadePoint(92.18,10.38,-14.244));group.add(lettering);
 const lamp=new T.MeshStandardMaterial({color:0xded1b2,emissive:0xffd9a4,emissiveIntensity:.12,roughness:.41});
 const sconces=[];
 for(const u of [86.6,89.4,92.2,95.0,97.8])trimAt(u,6.376,-15.06,.42,.045,.35,lamp);
 for(const u of [87.6,92.2,96.8]){
  const q=new T.PointLight(0xffd3a2,0,11.5,1.74);q.position.set(...facadePoint(u,6.26,-15.12));group.add(q);sconces.push(q);
 }
 kit.finish();
 function update({night=0,rain=0,ordinal=219,time=0}={}){
  kit.update({night,rain,ordinal,time});
  for(const [id,{mat,glow}]of Object.entries(matMap)){
   mat.emissiveIntensity=.025+night*glow;
   mat.envMapIntensity=(id==='atrium'?.70:.45)*(1-.65*night);
  }
  lamp.emissiveIntensity=.14+night*1.13;
  for(const [i,q]of sconces.entries())q.intensity=night*(i%2?9.7:12.1);
 }
 return {root:group,detail:floorRanges,update};
}
