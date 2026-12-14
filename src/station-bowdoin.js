import {surface,glow,textureSign,polishedSteel,smokedSteel} from './station-materials.js';
import {FLEET} from './trainSpec.js';

// Geometry follows the *navigation* clearance envelopes, not a second
// hand-placed fence. The taller open screen and signs are modeled cues:
// the photographs support the station's finishes, not this exact barrier.
export function bowdoinRearEdge(obstacles,side,center,edge){
 const runs=obstacles.filter(q=>q.kind==='return railing'&&q.side===side&&!q.opposite);
 if(!runs.length)return null;
 const start=runs[0].minD,end=runs.at(-1).maxD;
 const bays=runs.map(q=>{
  const {minD,maxD}=q;
  return {a:minD,z:maxD,x:d=>Math.max(q.minX+.036,Math.min(q.maxX-.036,edge(d,.4)))};
 });
 const p=FLEET.blue;
 // The paired signs face the walking island at the unserved coach
 // vestibules, without extending the screen into the boarding span.
 const boards=[];
 for(let car=4;car<6;car++){
  const at=center+(2.5-car)*p.length;
  for(const z of p.doors){
   const d=at-z,bay=bays.find(q=>d>=q.a-.064&&d<=q.z+.064);
   const halfWidth=Math.min(.294,(d-start)*.73,(end-d)*.73);
   if(bay&&halfWidth>=.22)boards.push({d,halfWidth,x:bay.x(d)});
  }
 }
 return {bays,boards,start,end};
}

// Bowdoin's short eastbound edge. The stopping train and island retain
// their proper curved rail frame. All geometry here is a reconstruction,
// not a scan, and lettering is newly drawn for this game.
export function bowdoinEdge(b,lo,hi,begin,end,roof,y,deck,walls,quality){
 const plaster=surface('concrete','#dad8d1',.238,{side:2});
 const conduit=surface('iron','#544f48',.139);
 const zinc=surface('steel','#a69e89',.162);
 const tube=glow('#f3f7fa',1.61),wall=smokedSteel();
 // Curve spring line above the rail, longitudinal conduit seams and
 // independently suspended fluorescent runs either side of the crown.
 for(const side of [-1,1]){
  const wallX=(d,s)=>walls(d,s)[Number(side>0)]-side*.025;
  const arc=t=>(d,s)=>[wallX(d,s)-side*1.67*(1-Math.cos(t)),roof-1.38+1.21*Math.sin(t)];
  const rows=Array.from({length:12},(_,i)=>arc(i*Math.PI/22));
  b.strip(lo,hi,rows,plaster,{step:.62,tileU:2.7,tileD:4.11});
  for(let d=lo+.5;d<hi-1;d+=2.28){
   const s=b.frameAt(d).spacing??4.35,x=wallX(d,s);
   for(const j of [0,1,2]){
    const X=x-side*(.082+j*.067),h=roof-1.437+j*.027;
    b.rod(j?conduit:zinc,[X,h,d],[wallX(d+2.28,b.frameAt(d+2.28).spacing??4.35)-side*(.082+j*.067),h,d+2.28],.029);
   }
   b.box(zinc,x-side*.175,roof-1.446,d,.35,.042,.036);
  }
  for(let d=begin+.66;d<end;d+=2.72){
   const x=side===1?-1.15:-(b.frameAt(d).spacing??4.35)+1.15,v=roof-.51;
   b.box(wall,x,v+.068,d,.394,.125,2.615);
   b.box(zinc,x,v-.004,d,.419,.044,2.605);
   for(const k of [-1,1]){
    b.box(tube,x+k*.075,v-.029,d,.065,.038,2.482);
    b.box(conduit,x,v+.205,d+k*.86,.021,.346,.032);
   }
   b.practical?.(x,v-.06,d,.29,2.48,{power:.89});
  }
 }
 // Thin expansion bars across the grey, aggregate walking surface.
 const edge=(d,i=0)=>deck.edge(d,b.frameAt(d).spacing??4.35)+i*deck.side;
 for(let d=begin+2.71;d<end-1;d+=5.84){
  const s=b.frameAt(d).spacing??4.35,back=deck.back(d,s),front=edge(d,.022);
  b.box(zinc,(back+front)/2,y+.007,d,Math.abs(back-front)-.025,.008,.019);
  for(let k=-3;k<=3;k++)b.box(wall,edge(d,.33),y+.011,d+k*.071,.585,.007,.018);
 }
 const rail=bowdoinRearEdge(b.obstacles,deck.side,(begin+end)*.5,edge);
 if(!rail)return;
 const frame=surface('steel','#6f8991',.23),cap=surface('steel','#b3c0ba',.231);
 const kick=surface('steel','#4c5f63',.16),plate=surface('steel','#104667',.238);
 const sign=textureSign(640,260,(c,w,h)=>{
  c.fillStyle='#0d476b';c.fillRect(0,0,w,h);
  c.fillStyle='#dceaf1';c.fillRect(0,87,w,3);
  c.fillStyle='#fff';c.font='bold 51px Arial';c.fillText('NO BOARDING',27,64);
  c.font='bold 49px Arial';c.fillText(deck.side<0?'←  Wonderland':'Wonderland  →',28,151);
  c.font='bold 33px Arial';c.fillText('Use the short platform',29,216);
 },.68);
 const directions=textureSign(780,224,(c,w,h)=>{
  c.fillStyle='#075e9d';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='bold 70px Arial';c.fillText('Wonderland',24,77);
  c.fillStyle='#101414';c.fillRect(0,98,w,h-98);c.fillStyle='#fff';c.font='bold 43px Arial';c.fillText('Push green button to board',26,171);
  c.strokeStyle='#93d561';c.lineWidth=9;c.beginPath();c.arc(w-66,49,26,0,Math.PI*2);c.stroke();
 },.51);
 for(const [i,{a,z,x}]of rail.bays.entries()){
  // Keep the equipment inside the rail's collision footprint. At the
  // camera's minimum stand-off, a waist-height rail is below a level FOV.
  // A 1.58 m open guard reads as a barrier without closing off the island.
  for(const d of i?[z]:[a,z]){
   b.box(kick,x(d),y+.026,d,.064,.052,.154);
   b.box(frame,x(d),y+.801,d,.064,1.60,.072);
  }
  for(const [h,w,m]of [[.115,.052,kick],[.935,.042,frame],[1.581,.067,cap]]){
   b.rod(m,[x(a),y+h,a],[x(z),y+h,z],w);
  }
  const count=quality==='low'?12:16;
  for(let j=1;j<=count;j++){
   const d=a+(z-a)*j/(count+1);
   b.box(frame,x(d),y+.846,d,.027,1.46,.019);
  }
 }
 for(const {d,x,halfWidth}of rail.boards){
  b.box(plate,x,y+1.545,d,.067,.258,halfWidth*2+.012);
  b.sign(sign,x+deck.side*.039,y+1.545,d,halfWidth*2,.242,deck.side*Math.PI/2);
 }
 const prev=rail.bays.at(-1),mark=prev.z-.25;
 b.box(plate,prev.x(mark),y+1.438,mark,.058,.378,.083);
 const last=rail.end;
 for(const d of [last+3.3,last+19.3,last+39.1]){
  if(d>end-2)break;
  const x=edge(d,.995),h=y+2.83;
  b.box(plate,x,h,d,1.95,.586,.069);
  for(const k of [-1,1]){
   b.box(zinc,x+k*.82,(roof+h)/2,d,.021,roof-h,.046);
   b.sign(directions,x,h,d+k*.038,1.90,.548,k<0?0:Math.PI);
  }
 }
}

// Original panels in the format of the enamel poster frames on the outer
// wall. No photograph, trademarked ad or private material is baked in.
function panel(i){
 return textureSign(816,430,(c,w,h)=>{
  const font=(size,f='Arial',bold=700)=>c.font=bold+' '+size+'px '+f;
  const box=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
  const words=(ink,v,x,y,W=761)=>{c.fillStyle=ink;c.fillText(v,x,y,W)};
  const disc=(ink,x,y,r)=>{c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
  box(['#fbebcf','#2b2227','#304658','#fcf3d2'][i],0,0,w,h);
  if(i===0){
   box('#ce582e',497,0,319,h);disc('#ffc780',629,123,87);
   for(let k=0;k<19;k++){
    const x=420+k*23,y=196-75*Math.sin(k*.84)**2;
    box('#5c4441',x,y,25,274);
    for(let j=0;j<7;j++)if((k+j)%3)box('#efb873',x+5,y+12+14*j,8,6);
   }
   box('#0a6268',0,292,w,138);
   for(let k=0;k<95;k++)box(k%2?'#b4e0cc':'#fefece',(k*293)%w,301+(k*173)%125,9+k%22,1+k%3);
   font(24);words('#993418','EAST BOSTON',42,56);
   font(89,'Georgia');words('#0e3e4a','Harbor',37,148);words('#0e3e4a','walk.',37,230);
   font(28);box('#0a6268',27,340,429,46);words('white','Blue Line to Maverick',40,373);
  }else if(i===1){
   for(let k=0;k<160;k++){
    c.beginPath();c.ellipse(635,191,93+65*Math.sin(.073*k),232,Math.PI*.5+k*.007,0,Math.PI*2);
    c.strokeStyle=k%3?'#bf7559':'#ffcea6';c.lineWidth=1.37;c.stroke();
   }
   font(24);words('#efaa5f','MUSIC IN THE CITY',39,48);
   font(101,'Georgia',400);words('#ffedcf','Chamber',34,179);words('#ffedcf','Nights',34,276);
   font(25);words('#ffcea6','STRINGS   •   PIANO   •   WINDS',38,375);
  }else if(i===2){
   font(23);words('#abd7de','BOSTON  /  WATERFRONT',40,59);
   for(let k=0;k<5;k++){
    const a=k*80+500;
    c.fillStyle=k%2?'#55929b':'#e7eada';
    c.beginPath();c.moveTo(a,67);c.lineTo(a,355);c.lineTo(a-122,355);c.closePath();c.fill();
    box('#0c2e3c',a-90,367,128,11);
   }
   font(88);words('#f1df9f','Meet the',34,175);words('#f1df9f','ocean.',34,264);
   font(28);words('#e7eada','Get off at Aquarium',41,379);
  }else{
   box('#2170a2',0,0,w,92);font(48);words('white','Blue Line',29,62);
   font(28);words('#17334b','Government Center',39,158);
   box('#227448',42,184,736,23);disc('#fffefd',301,195,35);disc('#1b7846',301,195,26);
   font(40);words('#17334b','Change for the Green Line',38,305);
   font(25);words('#17334b','Boston Common   ·   Back Bay   ·   Fenway',41,375);
  }
 },.39);
}

export function bowdoinWall(b,begin,end,y,side,wallX,blocked,panels){
 const rail=smokedSteel(),rim=polishedSteel(),back=surface('iron','#352f2a',.12);
 const x=d=>wallX(d,b.frameAt(d).spacing??4.35);
 for(let i=0;i<4;i++){
  const h=y-.94+i*.186;
  b.strip(begin,end,[(d,s)=>[wallX(d,s)-side*.088,h],(d,s)=>[wallX(d,s)-side*.089,h+.051],
   (d,s)=>[wallX(d,s)-side*.032,h+.074]],rail,{step:.55,tileU:.187,tileD:1.8});
 }
 for(let d=begin+.7;d<end-.1;d+=2.18)b.box(rim,x(d)-side*.113,y-.623,d,.039,.706,.047);
 for(let d=begin+3.9,j=side===1?1:0;d<end-1.49;d+=5.38,j++){
  if(blocked(d,1.78))continue;
  const w=2.83,h=1.49,cy=y+1.56;
  const q=x(d),v=-side*Math.PI/2;
  b.box(back,q-side*.074,cy,d,.124,h+.136,w+.161);
  for(const k of [-1,1]){
   b.box(rim,q-side*.143,cy+k*(h+.025)/2,d,.044,.032,w+.07);
   b.box(rim,q-side*.143,cy,d+k*(w+.032)/2,.044,h+.04,.038);
   b.box(rail,q-side*.071,cy+h*.5+.154,d+k*w*.36,.076,.182,.032);
  }
  const choice=(j+Math.floor(j/5))%4,ink=panels[choice]??=panel(choice);
  b.sign(ink,q-side*.143,cy,d,w,h,v);
 }
}
