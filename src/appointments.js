import * as T from 'three';
import {trainStair} from './train-stairs.js';
// Passenger compartment fittings. Dimensioned separately from the running
// shell so the same vestibules and clear widths are used for all car roles.
import {rrect,silk,frame} from './trainGeo.js';
import {insideFloor} from './trainSpec.js';

export const isCRRC=p=>p.id==='red'||p.id==='orange';

export function formedSeat(b,m,p,x,s,z,w,y,detail,amber=false){
 // A continuous rolled lip, flat/curved transition and curved lumbar panel.
 // The real CRRC seats have shallow grooves, not a set of little armchairs.
 const profile=[[-.250,.366],[-.260,.411],[-.252,.429],[-.229,.443],[-.185,.446],
   [-.091,.434],[.075,.422],[.115,.424],[.144,.438],[.159,.468],[.167,.515],
   [.187,.699],[.213,.806],[.226,.823],[.238,.824],[.249,.811],[.252,.77]];
 // A shallow continuous shell. Use indexed normals through the bend to
 // keep the reflection moving smoothly along the curved seat and seatback.
 const g=new T.BufferGeometry(),positions=[],uv=[],idx=[];
 const bands=detail?[-1,-.984,-.948,-.67,0,.67,.948,.984,1]:[-1,-.934,0,.934,1];
 const count=profile.length;
 for(const [i,u] of bands.entries()){
  const bend=.0048*Math.cos(u*Math.PI)+.0072*Number(Math.abs(u)===1);
  for(const [j,[a,h]] of profile.entries()){
   const k=i*count+j;
   const back=Math.min(1,Math.max(0,(h-.433)*14));
   const seat=Math.min(1,Math.max(0,(a+.25)*11));
   positions.push(x+s*(a+bend*back),y+h-bend*seat*(1-back),z+u*(w*.5-.00036));
   uv.push((u+1)*.5,j/(count-1));
   if(i&&j){
    if(s>0)idx.push(k-count-1,k-1,k,k-count-1,k,k-count);
    else idx.push(k-count-1,k-count,k,k-count-1,k,k-1);
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 // Both colors are the same physical seat shell and use one cushion material.
 if(amber)g.setAttribute('seatAmber',new T.Float32BufferAttribute(new Float32Array(positions.length/3).fill(1),1));
 g.setIndex(idx);g.computeVertexNormals();b.add(g,m.seat);
 b.box(m.primer,x+s*.018,y+.335,z,.48,.067,w);
 b.box(m.silver,x+s*.233,y+.613,z,.042,.419,w);
 b.box(m.silver,x-s*.24,y+.354,z,.024,.026,w);
 if(detail)b.box(m.chrome,x-s*.249,y+.365,z,.012,.0045,w);
 b.box(m.vent,x+s*.159,y+.187,z,.122,.284,w-.002);
 b.box(m.chrome,x+s*.211,y+.843,z,.062,.039,w);
 if(detail)b.box(m.rubber,x+s*.238,y+.874,z,.027,.019,w);
}

export function glazedGuard(b,m,p,s,z,dir,level,detail){
 const W=p.width*.5,xe=s*(W-.143),post=s*(W-.682),mid=(xe+post)*.5;
 const h=level+1.55,base=level+.70,offset=z+dir*.066;
 const f=(x,y)=>[s*x,y,offset];
 // Retaining rail and laminated partition above a matte kick plate.
 const inner=W-.666,outer=W-.139;
 const cap=m.vent;
 b.shape(cap,rrect(inner,level+.07,outer,base,.039),[],f);
 b.box(m.vent,mid,level+.34,offset,.504,.519,.028);
 b.box(m.silver,mid,base-.067,offset,.512,.108,.033);
 if(detail){
  for(const end of [-1,1]){
   const xx=mid+end*.223;
   b.rod(m.chrome,[xx,h,offset-.017],[xx,h,offset+.017],.0075,9);
   b.rod(m.primer,[xx,h,offset-.019],[xx,h,offset+.019],.0036,7);
  }
 }
 b.box(m.silver,mid,base-.019,offset,.49,.032,.037);
 b.shape(m.glass,rrect(inner+.009,base+.008,outer-.018,h-.009,.028),[],f);
 b.round(m.silver,mid,h,offset,.535,.057,.035,.009);
 b.box(m.chrome,mid,h+.023,offset,.484,.009,.030);
 b.rod(m.rail,[post,level+.356,offset],[post,level+1.848,offset],.0197,14);
 b.box(m.chrome,mid,level+.070,offset,.522,.009,.030);
 b.rod(m.rail,[post,level+.712,offset+dir*.027],[xe,level+.712,offset+dir*.027],.019,13);
 b.rod(m.silver,[xe,level+.083,offset],[xe,h+.011,offset],.014,9);
 b.rod(m.silver,[post,level+.083,offset],[post,level+.412,offset],.0224,9);
 b.rod(m.rail,[post,level+1.828,offset],[post,level+1.895,offset],.023,11);
 const crown=p.shoulder-.246;
 if(crown>level+1.81)b.tube(m.rail,[[post,level+1.765,offset],[post,crown-.085,offset],
   [post+s*.025,crown-.014,offset],[post+s*.105,crown,offset],[xe-s*.153,crown,offset]],.0195,9);
 if(!detail)return;
 for(const y of [base+.116,h-.139]){
  b.round(m.silver,xe-s*.053,y,offset,.112,.047,.038,.008);
  b.rod(m.chrome,[xe-s*.084,y,offset-.021],[xe-s*.084,y,offset+.021],.006,7);
 }
 b.rod(m.silver,[post,h-.045,offset],[post,h+.039,offset],.023,11);
 b.rod(m.chrome,[post,h-.052,offset],[post,h-.044,offset],.0234,11);
 b.rod(m.silver,[post,level+.671,offset],[post+s*.061,level+.671,offset],.017,9);
 for(const height of [level+.117,level+.381,level+.608]){
  b.rod(m.chrome,[xe-s*.029,height,offset-.016],[xe-s*.029,height,offset+.016],.0048,7);
 }
 b.rod(m.silver,[post,level+.66,offset],[post,level+.746,offset],.024,10);
 b.rod(m.chrome,[post,level+1.823,offset],[post,level+1.858,offset],.022,10);
}

export function carriageLiner(b,m,p,atlas,start,end,detail){
 const F=p.floor,W=p.width*.5,H=p.shoulder-.095;
 const L=end-start,mid=(start+end)*.5;
 if(L<1.7)return;
 const crrc=isCRRC(p),t7=p.id==='type7',newGreen=p.id==='type8'||p.id==='type9';
 const sections=Math.max(1,Math.round(L/(crrc?1.36:1.725))),pitch=L/sections;
 for(const s of [-1,1]){
  const face=s*W*.612,bay=s*W*.705,track=s*W*.484;
  // Backlit lens, aluminium runners, acoustic return grilles.
  b.box(m.vent,face,H-.048,mid,W*.24,.081,L-.03);
  b.box(m.lamps,bay,H-.098,mid,W*.115,.036,L-.08);
  // Small rubber interruption at the joint of each lens tray, with light
  // still reflecting from the nearby aluminum extrusion.
  for(let k=1;k<sections;k++){
   const edge=start+pitch*k;
   b.box(m.vent,bay,H-.117,edge,W*.119,.005,.012);
  }
  b.box(m.silver,bay+s*.106,H-.099,mid,.025,.047,L-.085);
  b.box(m.chrome,bay-s*.103,H-.105,mid,.016,.034,L-.085);
  b.box(m.primer,track,H-.021,mid,.031,.016,L-.06);
  b.box(m.silver,track+s*.029,H-.05,mid,.039,.041,L-.058);
  b.box(m.rubber,track+s*.028,H-.07,mid,.017,.01,L-.062);
  b.box(m.ivory,s*(W-.225),H-.178,mid,.214,.048,L-.033,0,0,s*.318);
  if(crrc){
   b.box(m.ivory,s*(W-.183),H-.314,mid,.097,.238,L-.055,0,0,s*.089);
   b.box(m.chrome,s*(W-.195),H-.431,mid,.129,.026,L-.04);
  }
  for(let k=0;k<sections;k++){
   const z=start+pitch*(k+.5),edge=start+pitch*k;
   if(k){
    b.box(m.polymer,face,H-.091,edge,.306,.011,.013);
    b.box(m.chrome,bay,H-.115,edge,.191,.006,.008);
    b.box(m.polymer,s*(W-.231),H-.315,edge,.01,.208,.006);
   }
   if(!detail)continue;
   const slots=Math.floor(pitch/.066);
   for(let i=0;i<slots;i++){
    const u=z-pitch*.5+(i+.5)*pitch/slots;
    b.box(m.primer,s*W*.557,H-.0915,u,.090,.004,.007);
   }
   if(k%2===1){
    const far=s*(W-.239);
    b.box(m.ivory,far,H-.302,z,.017,.16,pitch*.58);
    b.box(m.polymer,far-s*.012,H-.262,z,.01,.014,.079);
    b.rod(m.chrome,[far-s*.012,H-.320,z-.104],[far-s*.019,H-.320,z-.104],.009,8);
   }
  }
  for(let d=start+.43;d<end-.3;d+=1.36){
   const x=s*W*.64;
   b.tube(m.rail,[[x,H-.204,d],[x-s*.032,H-.203,d],[x-s*.052,H-.172,d],[x-s*.061,H-.098,d]],.018,8);
   b.rod(m.silver,[x-s*.06,H-.123,d],[x-s*.06,H-.092,d],.033,8);
  }
 }
 if(crrc){
  for(const z of [mid-3.41,mid+3.41]){
   if(z<start+.5||z>end-.5)continue;
   b.box(m.ivory,0,H-.128,z,1.234,.225,.154);
   b.box(m.rubber,0,H-.139,z,1.18,.169,.17);
   for(const d of [-1,1]){
    const center=[0,H-.135,z+d*.088];
    if(atlas.dynamic)atlas.signs.push({center,width:1.15,height:.131,dir:d});
    else silk(b,atlas,'saloonBoard',center,1.15,.131,[d,0,0]);
    b.box(m.silver,0,H-.227,z+d*.014,1.19,.014,.154);
   }
  }
 }
 if(!crrc&&(p.id==='type9'||p.id==='type8'||p.id==='blue'||p.id==='red18')){
  const z=p.articulated?(mid<0?end-.68:start+.68):mid;
  if(z>start+.42&&z<end-.42){
   const y=H-.159;
   b.round(m.ivory,0,y+.018,z,.941,.219,.126,.017);
   b.round(m.primer,0,y,z,.918,.146,.148,.012);
   for(const d of [-1,1]){
    const center=[0,y,z+d*.0755];
    if(atlas.dynamic)atlas.signs.push({center,width:.888,height:.117,dir:d});
    else silk(b,atlas,'saloonBoard',center,.888,.117,[d,0,0]);
   }
   if(p.articulated){
    b.box(m.interpanel,0,y-.108,z,.358,.066,.126);
    for(const d of [-1,1])silk(b,atlas,'doorExit',[0,y-.111,z+d*.065],.345,.048,[d,0,0]);
   }
  }
 }
 if(!detail)return;
 for(const z of [start+1.93,mid,end-1.92]){
  if(z<start+1||z>end-1)continue;
  const y=H-.039;
  b.rod(m.ivory,[0,y-.022,z],[0,y+.013,z],.069,16,.081);
  b.rod(m.primer,[0,y-.047,z],[0,y-.021,z],.042,14,.056);
  b.rod(m.chrome,[0,y-.048,z],[0,y-.049,z],.023,14);
  b.rod(m.rubber,[0,y-.050,z],[0,y-.055,z],.015,14);
 }
 if(crrc)return; // The CRRC portal supplies its own flush sill and jambs.
 // Threshold warning stripes and the visible wear face of the rubber step.
 for(const s of [-1,1]){
  const doors=p.heritage&&s<0?[]:p.doors;
  for(const zz of doors){
   const z=(t7||p.id==='type8')&&s<0?-zz:zz;
   if(z<start||z>end)continue;
   const y=insideFloor(p,z);
   const stair=trainStair(p,z,s);
   const x=s*(stair?stair.inner-.049:W-.149);
   b.box(m.threshold,x,y+.009,z,.093,.015,p.doorW-.022);
   for(let k=0;k<3;k++)b.box(m.chrome,x-s*(.062+k*.019),y+.011,z,.008,.012,p.doorW-.027);
   if(newGreen)for(const r of [-1,1])b.box(m.ivory,x-s*.432,y+.012,z+r*(p.doorW*.5),.721,.007,.039);
   const h=Math.min(y+p.doorH,H-.095);
   for(const k of [-1,1]){
    const a=z+k*(p.doorW*.5+.028);
    b.box(m.silver,s*(W-.126),(h+y)*.5,a,.033,h-y,.069);
    silk(b,atlas,'verticalCaution',[s*(W-.145),h-.31,a],.054,.484,[0,0,s]);
    if(k===1){
     b.rod(m.rubber,[s*(W-.134),h-.036,a],[s*(W-.16),h-.036,a],.031,9);
     b.rod(s>0?m.starDoor:m.portDoor,[s*(W-.157),h-.036,a],[s*(W-.171),h-.036,a],.021,10);
    }
   }
  }
 }
}

export function bulkhead(b,m,p,atlas,B,H,w,z,P,q,detail){
 const X=x=>q*x;
 const k=P+.030;
 const map=(x,y)=>[X(x),y,z(k)];
 const crrc=isCRRC(p);
 const trim=p.id==='orange'?m.endCap:crrc?m.interpanel:m.vent;
 const a=-.266,c=.266,lo=B+.927,hi=H-.192;
 const aperture=rrect(a,lo,c,hi,.113);
 b.shape(trim,rrect(-w,B,w,H,.012),[aperture],map);
 b.shape(m.glass,aperture,[],(x,y)=>[X(x),y,z(k+.006)]);
 const door=(x,y)=>[X(x),y,z(k+.024)];
 b.shape(m.silver,rrect(-.352,B+.019,.352,H-.043,.042),[aperture],door);
 frame(b,m.rubber,-.357,B+.014,.356,H-.032,.047,.015,(x,y)=>[X(x),y,z(k+.027)]);
 frame(b,m.rubber,a-.023,lo-.024,c+.023,hi+.024,.131,.034,(x,y)=>[X(x),y,z(k+.029)]);
 b.box(m.vent,X(.32),B+.922,z(k+.049),.071,.242,.04);
 b.round(m.chrome,X(.32),B+.945,z(k+.081),.035,.171,.032,.011);
 b.box(m.ivory,0,B+.33,z(k+.04),.537,.435,.016);
 b.box(m.silver,0,B+.329,z(k+.051),.516,.418,.014);
 silk(b,atlas,'exit',[0,H-.076,z(k+.061)],.203,.063,[q,0,0]);
 silk(b,atlas,'serial',[X(-.457),H-.115,z(k+.043)],.253,.091,[q,0,0]);
 silk(b,atlas,'endNotice',[0,B+.737,z(k+.057)],.275,.307,[q,0,0]);
 b.box(m.primer,0,B+.044,z(k+.04),2*w,.084,.022);
 for(const d of [-1,1]){
  const t=Math.min(w-.325,.838);
  const x=X(t*d);
  const wp=Math.min(.718,(w-.471)*.84);
  b.box(m.silver,x,B+.96,z(k+.013),wp,1.768,.018);
  b.box(trim,x,B+.96,z(k+.024),wp-.02,1.738,.012);
  b.box(m.vent,x,B+.757,z(k+.035),wp-.028,.021,.018);
  b.box(m.panelShadow,x,B+.744,z(k+.033),wp-.027,.006,.012);
  if(d>0){
   for(const y of [.414,1.34]){
    b.box(m.vent,x,B+y,z(k+.038),wp*.72,.39,.018);
    if(detail)for(let i=0;i<25;i++)b.box(m.silver,x,B+y-.177+i*.0147,z(k+.052),wp*.70,.007,.016);
   }
  }else{
   silk(b,atlas,'notice',[x,B+1.169,z(k+.037)],wp*.77,.361,[q,0,0]);
   b.box(m.polymer,x,B+.426,z(k+.036),.119,.106,.018);
   b.box(m.rubber,x,B+.429,z(k+.048),.061,.05,.011);
  }
  for(const y of [.151,.653,.824,1.746]){
   b.rod(m.chrome,[x+d*.259,B+y,z(k+.031)],[x+d*.259,B+y,z(k+.054)],.011,8);
  }
 }
}
