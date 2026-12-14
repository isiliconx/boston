// The two circular terminals: rising glass wings at Ashmont and the
// small cast-concrete ticket hut at Heath. All geometry, lettering and
// materials are original; reference photography stays outside the game.
import {DoubleSide} from 'three';
import {surface,glow,textureSign,transparentGlass,frameSteel,smokedSteel} from './station-materials.js';

const ds={side:DoubleSide};

// The canopy and navigation use one shared column layout. The roof
// pitches *up* to the daylight on both sides of the lit central spine.
export function pccColumns(deck,at,begin,end){
 const poles=[];
 for(let d=begin+1.55;d<end-1.1;d+=5.36){
  const s=at(d),e=deck.edge(d,s),back=deck.back(d,s);
  poles.push({d,x:e+(back-e)*.53});
 }
 return poles;
}

export function pccCanopy(b,deck,begin,end,y){
 const gray=surface('steel','#8b9699',.175,{roughness:.53});
 const edge=surface('steel','#596262',.11,ds);
 const warm=glow('#ffe599',1.02),black=smokedSteel();
 const sky=surface('plain','#c4cecc',.42,{side:DoubleSide,roughness:.61,metalness:.04});
 const ink=surface('steel','#a6222a',.13,ds);
 const glass=transparentGlass('#b7e3de'),silver=frameSteel();
 const s=d=>b.frameAt(d).spacing??4.35;
 const x=(d,v=s(d))=>deck.edge(d,v)*.47+deck.back(d,v)*.53;
 const h=y+3.37;
 for(const side of [-1,1]){
  const wing=side<0?2.09:2.15;
  const point=(u,l=0)=>(d,v)=>[x(d,v)+u*wing*side,h+l+u*.403];
  b.strip(begin,end,[point(0),point(1)],sky,{tileD:1.7,tileU:1.32,step:.73});
  for(const u of [0,.54,1])b.strip(begin,end,[point(u,-.067),point(u,.041),point(u+.02,.042)],edge,{step:.69});
  const bays=Math.ceil((end-begin)/1.34);
  for(let j=0;j<=bays;j++){
   const d=begin+(end-begin)*j/bays;
   const a=x(d);
   b.plate(d,[[a,h-.28],[a+wing*side,h+.31],[a+wing*side,h+.437],[a,h+.039]],null,edge);
   b.rod(gray,[a,h-.26,d],[a+wing*side,h+.327,d],.039);
  }
 }
 b.strip(begin,end,[(d,v)=>[x(d,v)-.226,h-.183],(d,v)=>[x(d,v)-.226,h-.29],
                    (d,v)=>[x(d,v)+.226,h-.29],(d,v)=>[x(d,v)+.226,h-.181]],black,{step:.76});
 for(const {x:a,d} of pccColumns(deck,s,begin,end)){
  b.cyl(gray,a,y+1.525,d,.235,3.07);
  b.cyl(silver,a,y+.073,d,.265,.143);
  b.cyl(edge,a,y+.016,d,.385,.031);
  for(let index=0;index<6;index++){
   const k=index*Math.PI/3;
   b.cyl(silver,a+.155*Math.sin(k),y+.042,d+.155*Math.cos(k),.026,.021);
  }
  b.box(black,a,h-.316,d,.337,.081,.368);
  b.box(gray,a,h-.284,d,.404,.047,.43);
 }
 for(let d=begin+.12;d<end-.7;d+=1.57){
  const l=Math.min(end-d-.02,1.508),a=d+l*.5;
  for(const dir of [-1,1]){
   const at=x(a)+dir*.203;
   b.box(silver,at,h-.30,a,.117,.076,l);
   b.box(warm,at,h-.343,a,.077,.035,l-.104);
  }
 }
 // Frosted windscreen with the horizontal red enamel route band.
 const named=textureSign(960,103,(c,w,h)=>{
  c.fillStyle='#ad1b2a';c.fillRect(0,0,w,h);
  c.fillStyle='white';c.font='bold 61px Arial';c.fillText('Ashmont',28,74);
  c.font='40px Arial';c.fillText('Peabody Square',564,71);
 },.39);
 let n=0;
 for(let d=begin+.35;d<end-.5;d+=1.58){
  const l=Math.min(end-d,1.54),k=d+l*.5;
  if(b.portals?.some(p=>p.side===deck.side&&k>Math.min(p.mouth.minD,p.block.minD)-1.1&&k<Math.max(p.mouth.maxD,p.block.maxD)+1.1))continue;
  const q=deck.back(k,s(k))+.025;
  b.box(glass,q,y+1.41,k,.029,2.73,l+.02);
  b.box(gray,q,y+1.41,k-l*.5,.089,2.83,.047);
  b.box(ink,q-.023,y+2.25,k,.071,.26,l+.053);
  if(n++%4===0)b.sign(named,q-.068,y+2.25,k,l-.044,.184,-Math.PI*.5);
  b.box(gray,q,y+2.806,k,.083,.063,l+.02);
 }
}

// The large platform and the narrow asphalt boarding side sit on the
// same running rail. The shelter is scenery, not a second train or a
// path across active track. Its disc follows OSM building way 558299599.
export function heathShelter(b,center,y){
 const cement=surface('concrete','#b9b7b0',.104,ds);
 const stone=surface('concrete','#cccac1',.125,ds);
 const red=surface('brick','#814a3e',.11,ds);
 const pane=surface('steel','#4a5454',.052,{roughness:.24,metalness:.48});
 const teak=surface('timber','#967250',.084);
 const metal=smokedSteel(),alum=frameSteel();
 const tactile=surface('tactile','#f3bd34',.17,ds);
 const seam=surface('iron','#353b3b',.048);
 const green=surface('steel','#25482d',.069);
 const x=-6.40,d=center-23.9;
 const t=y+.086,H=3.07;
 const rim=d=>-2.27-.21*Math.sin((d-center)*.16);
 const back=d=>-6.57-4.26*Math.exp(-((d-center+24)**2)/58);
 const begin=center-33.3,end=center+19.3;
 b.strip(begin,end,[d=>[rim(d),-.337],d=>[rim(d),t],
  d=>[back(d),t],d=>[back(d),-.55]],cement,{tileD:1.53,tileU:1.74,step:.48});
 b.strip(begin,end,[d=>[rim(d)-.017,t+.007],d=>[rim(d)-.53,t+.007]],tactile,{tileD:.51,tileU:.51,step:.436});
 for(let q=begin+.36;q<end-.59;q+=2.28){
  const front=rim(q),rear=back(q);
  b.box(metal,(front+rear-.57)*.5,t+.002,q,front-rear-.57,.004,.013);
  if(Math.abs(q-d)>4.6){
   b.box(metal,rear+.112,t+.51,q,.058,1.01,.058);
   for(let i=0;i<11;i++)b.box(metal,rear+.092,t+.51,q+i*.182,.012,.88,.022);
  }
 }
 for(const h of [.1,.984])b.strip(begin,end,[k=>[back(k)+.07,t+h],k=>[back(k)+.07,t+h+.061]],metal,{step:.48});
 // Cast lid, form-tie holes, deep eyebrows and the short timber seat.
 b.cyl(stone,x,t+H,d,6.27,.568);
 b.cyl(cement,x,t+H-.281,d,6.29,.051);
 b.cyl(metal,x,t+H+.292,d,6.18,.033);
 const sign=textureSign(820,139,(c,w,h)=>{
  c.fillStyle='#284728';c.fillRect(0,0,w,h);
  c.fillStyle='#eee6c9';c.textAlign='center';c.font='bold 82px Arial';c.fillText('HEATH ST.',w/2,101);
 },.32);
 const caution=textureSign(370,520,(c,w,h)=>{
  c.fillStyle='#f7f3e6';c.fillRect(0,0,w,h);c.fillStyle='#b83029';
  c.beginPath();c.arc(w/2,w/2,158,0,Math.PI*2);c.fill();
  c.fillStyle='#fff';c.fillRect(50,157,270,57);c.textAlign='center';
  c.font='bold 43px Arial';c.fillText('DO NOT',w/2,127);c.fillText('ENTER',w/2,279);
  c.fillStyle='#181813';c.font='bold 36px Arial';c.fillText('TRACK AREA',w/2,437);
 },.31);
 b.box(red,x,t+.69,d,3.75,1.41,3.49);
 b.box(pane,x,t+1.804,d,3.66,.945,3.38);
 b.box(cement,x,t+2.548,d,3.78,.52,3.53);
 for(const i of [-1,1]){
  b.box(stone,x+i*1.91,t+1.404,d,.245,2.805,3.8);
  b.box(cement,x+i*1.98,t+1.397,d-1.45,.464,2.79,1.304);
  b.box(green,x,t+2.257,d+i*1.78,3.41,.335,.236);
  b.sign(sign,x,t+2.248,d+i*1.91,3.35,.314,i===1?0:Math.PI);
  for(let k=-2;k<=2;k++)b.box(alum,x+k*.754,t+1.747,d+i*1.71,.044,.906,.061);
  b.box(alum,x,t+1.353,d+i*1.765,3.72,.045,.124);
 }
 b.box(pane,x+2.05,t+1.77,d+.44,.12,1.02,2.04);
 b.box(green,x+2.109,t+2.267,d+.33,.221,.35,2.41);
 b.sign(sign,x+2.226,t+2.265,d+.33,2.33,.309,Math.PI/2);
 for(let i=0;i<4;i++)b.box(alum,x+2.114,t+1.769,d-.57+i*.689,.033,.92,.024);
 b.sign(caution,x+2.226,t+1.63,d-1.45,.584,.832,Math.PI/2);
 for(let i=0;i<3;i++)b.box(teak,x,t+.445,d+1.866+.133*i,3.36,.149,.127);
 for(const i of [-1,1])b.box(metal,x+i*1.37,t+.215,d+1.979,.155,.41,.36);
 for(let i=0;i<32;i++){
  const r=i*Math.PI/16;
  b.cyl(metal,x+3.03*Math.cos(r),t+H+.306,d+3.03*Math.sin(r),.027,.025);
 }
 // The second, open waiting shelter on the same curved apron.
 const q=center-.62,railX=-4.82;
 for(const k of [-1,0,1]){
  const j=q+k*2.18;
  b.box(seam,railX,t+1.174,j,.095,2.384,.094);
  b.rod(metal,[railX,2.334+t,j],[railX+1.171,2.676+t,j],.076);
  b.rod(metal,[railX,2.334+t,j],[railX-.867,2.56+t,j],.069);
 }
 const tint=transparentGlass('#7c9496');
 b.strip(q-2.56,q+2.56,[[railX-.93,2.58+t],[railX-.52,2.74+t],[railX+.37,2.803+t],[railX+1.27,2.668+t]],metal,{step:.43});
 for(const k of [-1,1]){
  const j=q+k*1.07;
  b.box(tint,railX,t+1.36,j,.041,1.91,2.08);
  for(const h of [.63,1.36,2.36])b.box(metal,railX,t+h,j,.043,.084,2.10);
  for(let r=0;r<5;r++)b.box(metal,railX+.151+r*.102,t+.47,j,.088,.064,1.91);
  b.box(metal,railX+.4,t+.25,j,.068,.49,.317);
 }
}
