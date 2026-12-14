import * as T from 'three';
import {Batch,silk} from './trainGeo.js';
import {displayReceivers,displayReflectionMaterial} from './saloon-reflection.js';

// Printed cards and LEDs are drawn locally. Onboard maps use this trip's
// ordered stop list, so a branch or short turn never inherits another run.
const ink='#212324',cream='#faf8ef';
const lineColor=p=>p.articulated?'#158053':p.id==='blue'?'#1561a5':p.id==='orange'?'#e87523':'#bb3037';
function block(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function dot(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function text(g,t,x,y,s,col,max=1000,align='left',weight=700,font='Arial, sans-serif'){
 g.fillStyle=col;g.font=weight+' '+s+'px '+font;
 g.textBaseline='middle';g.textAlign=align;g.fillText(t,x,y,max);
}
const names={
 'Government Center':'Gov’t Center','Massachusetts Avenue':'Mass. Ave','Massachusetts Ave':'Mass. Ave',
 'Prudential':'Prudential','JFK/UMass':'JFK / UMass','Museum of Fine Arts':'Museum of Fine Arts',
 'Tufts Medical Center':'Tufts Medical Ctr','Boston University Central':'BU Central','Boston University East':'BU East',
 'Boston University West':'BU West','Quincy Center':'Quincy Center','Northeastern University':'Northeastern'
};
export function stripStops(p,path){
 return path?.stops?.length?path.stops.map(s=>names[s.name]||s.name):p.map;
}
export function routeRibbon(g,w,h,p,branch,path){
 block(g,0,0,w,h,'#e8e6de');
 const stops=stripStops(p,path),color=lineColor(p),inset=p.articulated?237:209;
 const title=p.articulated?'Green Line '+branch:p.routeName;
 text(g,title,20,57,34,ink,inset-40);
 text(g,'TO',21,99,16,'#565654',36);
 text(g,stops.at(-1),21,132,24,ink,inset-46);
 block(g,inset-20,14,2,h-28,'#919089');
 const first=inset+43,last=w-64,step=(last-first)/(Math.max(1,stops.length-1));
 const cy=h*.62;
 block(g,first,cy-6,last-first,12,color);
 for(const [i,stop] of stops.entries()){
  const x=first+i*step;
  dot(g,x,cy,11,color);dot(g,x,cy,6,'#f5f1eb');
  g.save();g.translate(x,cy-18);g.rotate(-.75);
  text(g,stop,0,-1,18,ink,Math.min(137,i===stops.length-1?77:134),i===stops.length-1?'center':'left',600);g.restore();
  if(i===0||i===stops.length-1){
   block(g,x-13,cy-15,26,30,color);dot(g,x,cy,7,cream);
  }
  if(stop==='Park Street'||stop==='Downtown Crossing'||stop==='Government Center'||stop==='State'||stop==='North Station'||stop==='Haymarket'){
   const codes=stop==='State'?['#1467a6','#e58230']:stop==='Government Center'?['#1467a6','#1e8652']:stop==='Park Street'?['#1e8652','#b63442']:stop==='Downtown Crossing'?['#e58230','#b63442']:['#e58230','#1e8652'];
   for(let k=0;k<codes.length;k++)dot(g,x+19*(k-.5),cy+33,8,codes[k]);
  }
 }
 text(g,'STOPS ON THIS TRAIN',inset+7,h-14,12,'#464c4e',173,'left',600);
 text(g,p.heritage?'ASHMONT    •    MATTAPAN':title.toUpperCase(),w-23,h-14,12,'#565756',220,'right',600);
}
export function poster(g,w,h,kind){
 // Original local public-service/arts panels; no copied ads or sponsors.
 const isBlue=kind===0;
 block(g,0,0,w,h,isBlue?'#0b354e':'#dfbe77');
 const x0=w*.514;
 if(isBlue){
  dot(g,w*.75,80,47,'#e19951');
  for(let i=0;i<15;i++){
   const x=x0+i*w*.032,h0=28+((i*357)%77);
   block(g,x,146-h0,21,h0,'#82a9ac');
   if(i%4===2)block(g,x+5,127-h0,8,23,'#82a9ac');
  }
  block(g,x0,132,w*.5,h-132,'#1a6381');
  for(let j=0;j<7;j++)for(let i=0;i<5;i++){
   block(g,x0+10+i*68+(j*17+i*3)%24,143+10*j,7+(j*61+i*37)%32,2,j%2?'#4a9dac':'#89c9ba');
  }
  g.fillStyle=cream;g.beginPath();g.moveTo(w*.727,154);g.lineTo(w*.817,154);g.lineTo(w*.76,79);g.closePath();g.fill();
  block(g,w*.758,80,3,86,'#112636');
  text(g,'BOSTON',24,30,16,'#83d2d3',w*.43);
  text(g,'Across the',22,74,37,cream,w*.442);
  text(g,'harbor.',22,114,43,cream,w*.442);
  text(g,'Explore the waterfront',24,166,17,'#bee4e5',w*.43,'left',500);
  text(g,'by foot and ferry.',24,187,17,'#bee4e5',w*.43,'left',500);
 }else{
  dot(g,w*.76,122,121,'#9d4030');dot(g,w*.76,122,83,'#233942');
  dot(g,w*.76,122,44,'#e0b55d');
  for(let i=0;i<8;i++)block(g,w*.637+i*27,73,8,135-i*3,i%3?'#efe0bc':'#fff8eb');
  text(g,'COOLIDGE CORNER',23,29,16,ink,w*.42);
  text(g,'MUSIC',21,82,50,ink,w*.44);
  text(g,'AFTER FIVE',21,130,40,ink,w*.44);
  text(g,'A neighborhood in concert',24,181,15,ink,w*.43);
 }
 for(const x of [0,w-4])block(g,x,0,4,h,'#dcd6c7');
}
export function ventLabel(g,w,h){
 block(g,0,0,w,h,'#272c30');
 text(g,'PRIORITY SEATING',14,25,21,cream,w-28);
 text(g,'Please offer these seats to riders with',14,57,16,cream,w-28,'left',500);
 text(g,'disabilities and older adults.',14,78,16,cream,w-28,'left',500);
}
export function displayText(path,r,time){
 const station=r.stop?.name||path.stops?.[r.next]?.name;
 const boarding=r.commandOpen||r.phase==='boarding';
 const side=r.side===-1?'LEFT':r.side===1?'RIGHT':'BOTH SIDES';
 if(!station)return path.headsign;
 if(boarding)return Math.floor(time/3.8)%2?'DOORS   '+side:station;
 if(r.remaining<=210)return 'APPROACHING   '+station;
 return Math.floor(time/6)%2?'TO   '+path.headsign:'NEXT   '+station;
}
export function electronicSigns(train,path){
 if(!path||typeof document==='undefined')return null;
 const screens=[];
 let tex,material,canvas,reflection;
 const profile=train.cars[0]?.profile.id;
 for(const car of train.cars){
  if(!car.signs?.length)continue;
  if(!tex){
   canvas=document.createElement('canvas');canvas.width=1024;canvas.height=120;
   tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   material=new T.MeshBasicMaterial({color:0xffffff,map:tex,side:T.DoubleSide,toneMapped:false});
  }
  if(car.profile.id==='red'||car.profile.id==='orange'){
   reflection??=displayReflectionMaterial(tex);
   const receiver=displayReceivers(car,reflection);
   if(receiver){screens.push(receiver);car.group.add(receiver)}
  }
  const atlas={material,rects:{board:[0,.006,1,.994]}};
  const segments=new Map();
  for(const {center,width,height,dir} of car.signs){
   const parent=car.sections.length?car.sections[Number(center[2]>0)]:car.group;
   if(!segments.has(parent))segments.set(parent,new Batch());
   silk(segments.get(parent),atlas,'board',center,width,height,[dir,0,0]);
  }
  for(const [parent,b]of segments){
   const group=b.finish();group.name='in-car stop display';screens.push(group);parent.add(group);
  }
 }
 if(!screens.length)return null;
 let old='';
 const g=canvas.getContext('2d',{alpha:false});
 return {
  update(r,clock){
   const message=r?.emptyStock?'NOT IN SERVICE':displayText(path,r,clock);
   const next=reflection?message.replace('APPROACHING   ','Approaching: ').replace('NEXT   ','Next: ').replace('TO   ','To: ').replace(/^DOORS   (.+)$/,(_,d)=>'Doors: '+d.toLowerCase()):message.toUpperCase();
   if(old===next)return;
   old=next;
   block(g,0,0,1024,120,reflection?'#0e0c0e':'#121413');
   g.shadowColor=reflection?'#ff1c04':profile==='type8'?'#83ba13':profile==='type9'?'#42a18b':'#fe8d1f';g.shadowBlur=reflection?12:7;
   if(reflection){
    text(g,next,512,63,97,'#ff2412',987,'center',500);
    g.shadowBlur=3;text(g,next,512,63,97,'#ff6949',987,'center',500);
   }else text(g,next,512,62,67,profile==='type8'?'#d0ea7c':profile==='type9'?'#b8e6b7':'#ffd778',986,'center',600,'IBM Plex Mono,monospace');
   g.shadowBlur=0;
   for(let i=0;i<120;i+=6)block(g,0,i,1024,1.75,'#17120bc0');
   for(let i=0;i<1024;i+=6)block(g,i,0,1.7,120,'#17130c88');
   tex.needsUpdate=true;
  },
  dispose(){
   for(const group of screens){group.removeFromParent();group.traverse(o=>o.geometry?.dispose())}
   reflection?.dispose();material.dispose();tex.dispose();
  }
 };
}
