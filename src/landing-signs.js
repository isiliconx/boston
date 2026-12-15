// Station signs are a navigation surface, not UI billboards. Each line on
// the hanging board can be selected alone; the wall and stair remain common.
import {textureSign,frameSteel,wornSteel,surface} from './station-materials.js';
import {signFace} from './landing-plan.js';

const colors={Red:'#b42032',Orange:'#cf4e19',Blue:'#175993',Green:'#00684b',Mattapan:'#ad1931',exit:'#181d20'};
const trim=s=>s.replaceAll('Government Center','Gov’t Center').replaceAll('Downtown Crossing','Downtown Xing')
 .replaceAll('Cleveland Circle','Cleveland Cir.').replaceAll('Boston College','Boston Coll.').replaceAll('Street','St');
function destination(q,item){
 const l=item.label;
 if(item.special==='ramp')return ['Harvard Square',q.stopId==='70067'?'Buses • Exit • Alewife':'Buses • Exit • Inbound'];
 if(item.special==='church')return ['Exit','Church St • Harvard Yard'];
 if(item.special==='link')return ['Red Line',q.stopId==='70067'?'Alewife':'Ashmont • Braintree'];
 if(q.spanStyle==='kenmore')return [l.marker?.startsWith('7115')?'Green B':'Green C · D',q.stopId.endsWith('0')?'Gov’t Center & North':l.marker?.startsWith('7115')?'Boston College':'Cleveland Cir. · Riverside'];
 if(l.marker==='70094')return ['Red Line','Alewife'];
 if(l.marker==='70261')return ['Trolley','Mattapan'];
 if(l.sub.includes('Downtown Crossing')&&l.line==='Orange')return ['Orange Line',l.sub.split(' · ').at(-1)+' via Winter St'];
 return [l.title,trim(l.sub).replace(' · St exit','')];
}
function arrow(g,sign,x,y,size){
 g.save();g.translate(x,y);g.scale(size/90,size/90);
 if(sign<0)g.rotate(Math.PI);
 g.beginPath();
 for(const [u,v]of [[-10,39],[-10,-8],[-30,13],[-43,-1],[0,-44],[43,-1],[30,13],[10,-8],[10,39]])g.lineTo(u,v);
 g.closePath();g.fill();g.restore();
}
export function hangingDirections(ctx){
 const {q,box,rod,sign,inside,roof,quality,steel,black,cove}=ctx;
 const lead=signFace(q),w=lead.width,h=lead.height,y=lead.mid,u=lead.s+.056;
 const W=quality==='low'?640:1024,H=Math.round(W*h/w);
 const choices=q.lanes.map(item=>({...item,face:signFace(q,item.slot),
  title:destination(q,item)[0],dest:destination(q,item)[1]}));
 const board=textureSign(W,H,(g)=>{
  g.scale(W/w,H/h);g.fillStyle='#141817';g.fillRect(0,0,w,h);
  for(const item of choices){
   const {x,y,width,height,mid,w:a,h:b}=item.face;
   const fill=colors[item.label.line]??colors.exit,ink='#141919',white='#faf9ed';
   const exit=item.label.line==='exit';
   // Horizontal type metrics, no glow painted around letters or arrows.
   const scale=200/b,ww=a*scale;
   g.save();g.translate(x+(width-a)*.5,mid-y+(height-b)*.5);g.scale(1/scale,1/scale);
   g.fillStyle=white;g.fillRect(2,2,ww-4,196);
   const txt=(v,x,y,size,max,c)=>{
    g.fillStyle=c;g.font=`bold ${size}px Helvetica, Arial, sans-serif`;
    g.textAlign='left';g.textBaseline='middle';g.fillText(v,x,y,max);
   };
   const slim=ww>1610;
   const mark=slim?175:143;
   if(slim){
    const span=(ww-mark)*.39;
    g.fillStyle=fill;g.fillRect(mark,10,span,180);
    txt(item.title,mark+36,109,126,span-61,white);
    txt(item.dest,mark+span+28,109,99,ww-mark-span-49,ink);
   }else{
    g.fillStyle=fill;g.fillRect(mark,7,ww-mark-8,89);
    txt(item.title,mark+18,57,76,ww-mark-48,white);
    txt(item.dest,mark+19,150,72,ww-mark-42,ink);
   }
   g.fillStyle=exit?ink:fill;arrow(g,q.sign,mark*.5,100,mark*.67);g.restore();
  }
 },inside?.64:.19,{roughness:.35});
 board.userData.stationOpening={key:q.key,d:q.d,x:q.x,side:q.side,face:q.face,sign:q.sign,rows:choices};
 const length=inside?Math.max(.13,roof-q.y-(y+h/2)-.036):.19;
 box(black,0,y,u,w+.056,h+.064,.106);
 box(steel,0,y-.5*h-.032,u,w+.067,.023,.119);
 box(wornSteel(),0,y+.5*h+.022,u,w+.072,.03,.122);
 sign(board,0,y,lead.s,w,h);
 // Return travellers see a legible line identifier instead of mirrored
 // type or a featureless rectangle. It names the platform immediately
 // below this sign, never a claim that both directions use one deck.
 const l=q.route.startsWith('Green')?'Green':q.route;
 const panel=textureSign(768,Math.round(768*h/w),g=>{
  const height=Math.round(768*h/w),hh=Math.min(height*.77,132);
  const top=.5*(height-hh);
  g.fillStyle='#434742';g.fillRect(0,0,768,height);
  g.fillStyle='#d7d6cb';g.fillRect(4,top,760,hh);
  g.fillStyle=colors[l]||'#383b3c';g.fillRect(5,top+1,758,hh*.28);
  g.font='bold '+Math.round(hh*.54)+'px Helvetica, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#1c211e';g.fillText(l==='Mattapan'?'Mattapan Trolley':l+' Line',384,top+hh*.669,686);
  g.fillStyle='#9b9f99';
  for(const x of [11,757])for(const m of [5,height-5]){g.beginPath();g.arc(x,m,2.6,0,2*Math.PI);g.fill()}
 },inside?.52:.17,{roughness:.57});
 panel.userData.stationSheet='back';
 sign(panel,0,y,u+.055,w,h,Math.PI);
 const top=y+h/2+.041,t=inside?top+length:top+.11;
 const support=inside?steel:frameSteel();
 if(!inside){
  for(const d of [1]){
   const x=d*(q.width*.5+.07);
   box(support,x,t*.5,.139,.108,t,.11);
   rod(support,x,t-.41,.139,x-.59,t,.139,.055);
   box(black,x,.039,.139,.155,.079,.168);
   box(support,x,t,.015,.071,.071,.334);
  }
  box(support,0,t,u,q.width+.23,.062,.084);
 }
 for(const d of [-1,1]){
  const x=d*w*.36;
  rod(support,x,top,u,x,t,u,inside?.023:.035);
  box(black,x,top+.021,u,.069,.084,.058);
  box(support,x,t-.014,u,.16,.032,.146);
 }
 // Lamp box is part of the rear sign return, not a full-width glowing frame.
 if(inside){
  box(black,0,y-h*.5+.019,u+.097,w*.85,.056,.116);
  box(cove,0,y-h*.5-.013,u+.109,w*.82,.014,.086);
 }
}

export function landingNotice(ctx,x,y,s,side){
 const {sign,box,black,q,inside}=ctx,slim=q.sign<0;
 const w=.485,h=.236;
 const plaque=textureSign(256,126,(g)=>{
  g.fillStyle='#232a2a';g.fillRect(0,0,256,126);
  g.fillStyle='#eee4b2';g.fillRect(3,3,250,120);
  g.fillStyle='#141a19';g.textAlign='left';g.textBaseline='middle';g.font='bold 37px Helvetica,Arial,sans-serif';
  g.fillText('Please hold',15,39,223);g.fillText('the handrail',15,85,223);
 },inside?.36:.055);
 plaque.userData.stationSheet='notice';
 box(black,x,y,s,.026,h+.018,w+.018);
 sign(plaque,x-side*.015,y,s,w,h,-side*Math.PI/2);
}
