import {streetBand,streetRect} from './street-navigation.js';
import {stateSurvey} from './landmark-state-survey.js';
import {congressCorner} from './landmark-state-corner.js';

import {print,stateNoise} from './landmark-state-materials.js';
import {at,angle,buildStateHouse} from './landmark-state-house.js';
import {stateGround,stateCanyon,stateIsland,stateSidewalks} from './landmark-state-canyon.js';
import {stateFrontage} from './landmark-state-frontage.js';
import {stateStreetFinish,stateSignal} from './landmark-state-street-detail.js';

const north=[-.07,-Math.cos(angle)];
const entrance=[0,0], heel=[-.15,-2.22], sidewalk=[-2.03,-3.20], corner=[4.64,-2.41],
 balcony=[11.27,2.98], marker=[12.92,5.04], markerView=[15.8,7.55], panorama=[23.08,-19.4];
export const district={
 id:'state',out:north,width:1.07,
 navigation:()=>({
  surfaces:[stateIsland,...stateSidewalks,
   streetBand([0,.65],[-.251,-4.56],1.05),streetRect(17.17,-14.3,21.53,-5.6),
   streetRect(-3.26,-12.32,1.79,-3.5),streetBand([22,1.9],[45,1.9],2.63),
   streetRect(-44.8,7.08,-34.75,14.1),streetRect(-27.1,15.2,-21.1,23.2)],
  solids:[
   streetRect(-32.1,-.23,-1.15,12.17).map(q=>at(...q)),
   streetRect(1.15,-.23,2.72,12.17).map(q=>at(...q)),
   // The north door stands open, but the building beyond belongs to the museum.
   streetRect(-1.15,.61,1.15,12.17).map(q=>at(...q)),
   ...stateSurvey.filter(([,h,,poly])=>h>=45||
    Math.hypot(poly.reduce((a,p)=>a+p[0]/poly.length,0),poly.reduce((a,p)=>a+p[1]/poly.length,0))<=492).map(([,h,,poly])=>poly)
  ]
 }),
 route:[entrance,heel,sidewalk,corner,[6.25,.21],balcony,[13.98,4.15],[16.2,6.37],markerView,
  [17.7,5.31],[19.0,1.21],[19.5,-4.7],[19.2,-9.5],[18.6,-14.3],panorama],
 paths:[
  {points:[[-.15,-2.22],[-10,-1.50],[-21,-.69],[-34.27,.42],[-34.94,4.81],[-34.85,14.50],[-29.42,15.4],[-11,15],[2.8,14.55],[6.57,11.25],balcony],width:.91},
  {points:[balcony,marker,[16.10,4.75],[19.0,1.21],[19.5,-4.7],[19.2,-9.5],[18.6,-14.3],[8.1,-16.6]],width:1.14}
 ],
 stops:[
  {at:sidewalk,look:[0,0.06],pitch:.185,name:'Devonshire Street exit',note:'State station comes out through the Old State House itself.'},
  {at:balcony,look:at(2.92,5.97),pitch:.65,name:'The Declaration balcony',note:'The Declaration was read from this balcony on July 18, 1776.'},
  {at:markerView,look:marker,pitch:-.402,name:'Boston Massacre site',note:'The brass ring marks the site of the Boston Massacre on March 5, 1770.'},
  {at:panorama,look:[-6.35,4.53],pitch:.188,name:'Old State House from across State Street',note:'The painted cupola rises behind the Dutch gable, between downtown’s towers.'}
 ],
 floor(x,z){
  // Graded Congress crossing: feet follow the two curb ramps, not the
  // terrace height all the way across the asphalt.
  const ease=u=>(u=Math.max(0,Math.min(1,u)),u*u*(3-2*u));
  const along=ease((z+13.17)/.72)*ease((-6.91-z)/.66);
  return -.119*along*ease((2.40-Math.abs(x-19.23))/.50);
 }
};

export function buildDistrict(k){
 const {THREE:T,group,mat,box,rod,slab,cyl}=k;
 const ground=stateGround(k),canyon=stateCanyon(k),masonry=buildStateHouse(k),frontage=stateFrontage(k);
 stateStreetFinish(mat(0xbeb8ac,.91),'paint');
 const granite=mat(0x92877c,.96),junction=mat(0x413e36,.92),black=mat(0x242925,.73),
 dull=mat(0x59554e,.82,.24),bronze=mat(0x967247,.75,.46),rose=mat(0x7d4537,.98),
 copper=mat(0x68563f,.7,.52),sage=mat(0x394f47,.72),off=mat(0xbab09e,.83),
 white=mat(0xdfcaa9,.75),glow=new T.MeshStandardMaterial({color:0xc1a67d,emissive:0xf6c47b,emissiveIntensity:.19,roughness:.32});
 const rand=stateNoise(1700),markerR=1.22;
 function paver(x,z,w,l,phi,mt,y=.008){
  box(x,y-.021,z,w,.051,l,mt,phi);
 }
 function path(a,b,width,step,offset=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),u=dx/len,v=dz/len, yaw=-Math.atan2(dz,dx),ct=Math.ceil(len/step);
  for(let i=0;i<ct;i++)for(let row=0;row<2;row++){
   const t=(i+.5)*len/ct+row*len/ct*.31;
   if(t>=len)continue;
   paver(a[0]+u*t-v*(row-.5)*width+offset*v,a[1]+v*t+u*(row-.5)*width-offset*u,len/ct-.006,width-.012,yaw,
    i%7===3?mat(0x915548,.94):rose);
  }
 }
 path([-35.51,1.69],[-4.05,-.87],.081,.227);path([-4.05,-.87],[4.22,-1.65],.081,.227);
 path([4.22,-1.65],[7.5,3.74],.081,.221);path([7.5,3.74],[9.78,6.62],.081,.221);
 path([9.78,6.62],[17.82,6.1],.081,.227);path([17.82,6.1],[22.19,.75],.081,.227);
 const diskColor=[0x545450,0x5b5855,0x67625a,0x524e4b,0x62615d,0x77706c,0x4e4c48,0x55504d].map(n=>mat(n,.89));
 const cement=mat(0xa79e88,.96);
 // Rings of real individual wedge setts, with broad pale mortar spaced out
 // toward the perimeter. Flush with neighboring dark granite pavement.
 cyl(marker[0],.003,marker[1],markerR,markerR,.027,copper,72);
 cyl(marker[0],.018,marker[1],markerR-.10,markerR-.10,.01,cement,72);
 const rings=[.09,.244,.397,.565,.735,.911,1.103];
 for(let r=0;r<rings.length;r++){
  const outer=rings[r],inner=r?rings[r-1]:0;
  const count=r<1?1:Math.ceil(Math.PI*(inner+outer)/.124);
  const shift=(r%2?.49:0)*2*Math.PI/count;
  for(let i=0;i<count;i++){
   const wiggle=j=>.017*Math.sin(j*4.334+r*7.8),a=i*2*Math.PI/count+shift+.013+wiggle(i),b=(i+1)*2*Math.PI/count+shift-.013+wiggle(i+1);
   const k1=count===1?Array.from({length:9},(_,i)=>i*Math.PI*2/9):[a,b,b,a];
   slab(k1.map((s,j)=>[marker[0]+Math.cos(s)*(j>=2&&count!==1?inner+.008:outer-.006),marker[1]+Math.sin(s)*(j>=2&&count!==1?inner+.008:outer-.006)]),.024+rand()*.006,.013,diskColor[Math.floor(rand()*diskColor.length)]);
  }
 }
 const inscription=print(T,768,768,(g,w)=>{
  const c=w/2;g.translate(c,c);g.strokeStyle='#c1a177';g.lineWidth=2;
  for(const r of [.909,.987]){g.beginPath();g.arc(0,0,c*r,0,Math.PI*2);g.stroke()}
  function words(txt,direction,arc){
   g.fillStyle='#bb9e74';g.font='600 24px Georgia';g.textAlign='center';g.textBaseline='middle';
   const spread=arc/(txt.length-1);
   for(let i=0;i<txt.length;i++){
    const a=(i*spread-arc/2)*direction;
    g.save();g.rotate(a+(direction<0?Math.PI:0));
    g.translate(0,direction<0?c*.951:-c*.951);
    if(direction<0)g.rotate(Math.PI);
    g.fillText(txt[i],0,0);g.restore();
   }
  }
  words('SITE OF THE BOSTON MASSACRE',1,2.28);
  const txt='MARCH 5, 1770';g.font='600 24px Georgia';
  for(let i=0;i<txt.length;i++){
   const a=(i/(txt.length-1)-.5)*.94;g.save();g.rotate(-a);
   g.fillText(txt[i],0,c*.949);g.restore();
  }
  for(const j of [-1,1]){g.font='29px Georgia';g.fillText('★',c*.950*j,0)}
 });
 const plane=new T.Mesh(new T.PlaneGeometry(markerR*2,markerR*2),inscription);
 plane.rotation.x=-Math.PI/2;plane.rotation.z=Math.PI*.63;plane.position.set(marker[0],.033,marker[1]);group.add(plane);
 function sign(x,y,z,ry,w,h,paint,color='#282f2b',both=false){
  const p=print(T,Math.max(128,w*192|0),Math.max(96,h*192|0),(g,w,h)=>{
   g.fillStyle=color;g.fillRect(0,0,w,h);
   if(both){g.lineWidth=Math.max(2,h*.038);g.strokeStyle='rgba(222,227,212,.35)';g.strokeRect(4,4,w-8,h-8)}
   paint(g,w,h);
  });
  const geometry=new T.PlaneGeometry(w,h);p.side=T.FrontSide;
  const put=(yaw,depth)=>{
   const node=new T.Mesh(geometry,p);
   node.rotation.y=yaw;node.position.set(x+Math.sin(yaw)*depth,y,z+Math.cos(yaw)*depth);group.add(node);
  };
  put(ry,0);
  if(both){
   box(x-Math.sin(ry)*.012,y,z-Math.cos(ry)*.012,w+.024,h+.024,.02,black,ry);
   put(ry+Math.PI,.023);
  }
 }
 function text(g,w,h,label,size,color='#e7e0d4',y=.53,font='600'){
  g.textAlign='center';g.textBaseline='middle';g.font=font+' '+Math.round(h*size)+'px Arial';g.fillStyle=color;g.fillText(label,w/2,h*y,w*.93)
 }
 const dirNorth=Math.PI+angle;
 const stationFace=at(0,-.340),backSign=at(0,-.304);
 box(backSign[0],3.013,backSign[1],2.188,.317,.057,black,angle);
 for(const u of [-.77,.77]){
  const a=at(u,-.335),b=at(u,-.255);
  rod([a[0],2.859,a[1]],[b[0],2.765,b[1]],.026,dull,8);
 }
 sign(stationFace[0],3.013,stationFace[1],dirNorth,2.16,.29,(g,w,h)=>{
  g.fillStyle='#ddd8cb';g.beginPath();g.arc(h*.51,h*.51,h*.31,0,7);g.fill();
  g.fillStyle='#172522';g.font='900 '+h*.57+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('T',h*.51,h*.53);
  text(g,w,h,'State',.52);
  g.fillStyle='#ee792c';g.fillRect(w*.67,h*.74,w*.14,h*.09);g.fillStyle='#2976ad';g.fillRect(w*.82,h*.74,w*.13,h*.09);
 });
 const wallPlaque=at(2.7,3.36);
 sign(...[wallPlaque[0],1.79,wallPlaque[1]],Math.PI/2+angle,.92,.54,(g,w,h)=>{
  g.lineWidth=2;g.strokeStyle='#a38b60';g.strokeRect(6,6,w-12,h-12);
  text(g,w,h,'OLD STATE HOUSE',.16,'#e2c292',.4,'600');
  text(g,w,h,'BOSTON • 1713',.12,'#d0ad7c',.68,'400');
 },'#40342a');
 const signs=[
  [20.78,.83,'STATE ST','CONGRESS ST'],
  [-38.29,-.68,'STATE ST','WASHINGTON ST'],
  [22.83,-12.32,'STATE ST','CONGRESS ST']
 ];
 for(const [x,z,a,b] of signs){
  cyl(x,2.92,z,.075,.089,5.88,black,12);
  cyl(x,.27,z,.129,.158,.58,dull,12);
  rod([x,5.6,z],[x-.46,5.67,z],.056,black);
  rod([x-.46,5.67,z],[x-1.95,5.73,z],.042,black);
  stateSignal(k,{x:x-1.84,y:5.39,z,live:0});
  cyl(x,.51,z,.101,.113,.050,black,12);
  cyl(x,5.57,z,.083,.093,.072,dull,11);
  for(const q of [-.107,.107])box(x+q,.044,z,.034,.037,.046,mat(0x7b776f,.77,.26));
  stateSignal(k,{x:x+.065,y:2.63,z:z+.11,walk:true,face:(a,y,b,ry)=>sign(a,y,b,ry,.176,.222,(g,w,h)=>{
   // Layered flex against the black stencil: just the orange raised hand.
   g.fillStyle='#cb6733';
   const pixels=['00110','01111','01111','11111','11111','01110','01110'];
   const v=h*.089;pixels.forEach((row,j)=>[...row].forEach((n,i)=>{if(n==='1')g.fillRect(w*.22+i*v,h*.17+j*v,v*.75,v*.75)}));
  },'#191b1b')});
  sign(x-.73,3.57,z+.095,0,1.72,.204,(g,w,h)=>text(g,w,h,a,.64),'#304c43',true);
  sign(x+.10,3.24,z-.53,Math.PI/2,1.68,.20,(g,w,h)=>text(g,w,h,b,.61),'#304c43',true);
  const curb=[x+.82,0,z-.27];box(curb[0],1.54,curb[2],.19,.22,.10,black);
  box(curb[0],1.62,curb[2]+.055,.111,.157,.008,off);
  box(curb[0],1.662,curb[2]+.061,.063,.019,.008,black);
  rod([curb[0],1.524,curb[2]+.054],[curb[0],1.524,curb[2]+.074],.024,dull,11);
  cyl(curb[0],.61,curb[2],.034,.041,1.2,dull);
 }
 // Tactile tiles sit in the last flat stone before each lowered curb.
 // One surface per tile follows the actual paving lip instead of stepping
 // separate planks along the navigation grade below it.
 const tactile=stateStreetFinish(mat(0x8a5940,.86),'stone');
 const dot=mat(0x9a6749,.82),edge=mat(0x77716a,.93);
 for(const [x,z,y] of [[19.20,-7.064,0],[19.25,-13.031,-.012]]){
  box(x,y+.001,z,.895,.006,.460,tactile);
  for(let j=0;j<4;j++)for(let i=0;i<7;i++)
   cyl(x+(i-3)*.110,y+.006,z+(j-1.5)*.098,.016,.023,.005,dot,7);
  for(const a of [-.448,.448])box(x+a,y+.003,z,.014,.006,.461,edge);
 }
 // The paving meets the road on a narrow cut sill, with a cast-iron
 // drainage inlet set down, not a second slab floating against the kerb.
 for(const [x,z,yaw] of [[17.04,-7.26,-.12],[19.87,-13.62,0],[-1.93,-4.30,-.06],[22.71,2.00,.22]]){
  box(x,-.095,z,.653,.013,.322,edge,yaw);
  box(x,-.086,z,.606,.009,.274,black,yaw);
  for(let j=-4;j<=4;j++)box(x+j*.06,-.080,z,.015,.007,.247,dull,yaw);
 }
 // Small, darker utility reinstatements set in the old asphalt.
 // Their taper and seams vary by cut; the original crosswalk stays readable.
 const patch=stateStreetFinish(mat(0x3b3c3c,.89),'paint');
 for(const p of [
  [[15.84,-10.92],[17.17,-11.03],[17.302,-11.88],[16.81,-12.08],[15.76,-11.94]],
  [[20.83,-9.01],[21.43,-8.94],[21.52,-10.94],[20.62,-11.11]],
  [[28.18,-1.51],[29.04,-1.52],[28.89,-2.18],[27.71,-2.19],[27.93,-1.85]],
  [[-9.87,-6.02],[-8.64,-6.12],[-8.68,-7.08],[-9.95,-7.29]]
 ])slab(p,-.118,.006,patch);
 function streetlamp(x,z){
  // Distinct tapered shaft, cast base, ringed collar, curved arm.
  cyl(x,.20,z,.152,.224,.4,black,14);cyl(x,1.84,z,.047,.084,3.43,black,13);cyl(x,3.49,z,.069,.073,.123,dull,14);
  const pts=[[x,3.54,z],[x+.087,3.81,z],[x+.25,3.99,z],[x+.46,4.02,z],[x+.64,3.91,z]];
  for(let i=1;i<pts.length;i++)rod(pts[i-1],pts[i],.032,black,10);
  cyl(x+.64,3.84,z,.17,.23,.122,black,14);cyl(x+.64,3.66,z,.149,.178,.273,glow,14);
  cyl(x+.64,3.50,z,.189,.102,.099,black,14);
 }
 for(const [x,z] of [[-28.90,1.5],[-15.11,13.74],[8.8,13.7],[24.66,.74],[-48.37,-8.26],[-23.87,-12.02],[32.16,-13.7],[52.05,-11.88]])streetlamp(x,z);
 // Sturdy museum wayfinding case and little street details seen in reference.
 const board=[7.15,9.65];
 box(board[0],1.38,board[1],1.09,2.49,.175,black,.23);
 box(board[0]-.13,.107,board[1],1.37,.16,.42,dull,.23);
 sign(board[0]+.021,1.55,board[1]+.101,.23,.93,1.47,(g,w,h)=>{
  g.fillStyle='#b38d58';g.fillRect(0,0,w,h*.21);
  text(g,w,h,'REVOLUTIONARY',.056,'#151a16',.095);
  text(g,w,h,'SPACES',.062,'#151a16',.158);
  text(g,w,h,'Old State House',.056,'#eee3d0',.30);
  text(g,w,h,'Museum entrance',.041,'#d5c6ad',.42);
  g.strokeStyle='#bc9b6e';g.lineWidth=2;
  for(let j=0;j<6;j++){g.beginPath();g.moveTo(w*.15,h*(.57+j*.027));g.lineTo(w*(.83-(j%3)*.06),h*(.57+j*.027));g.stroke()}
  text(g,w,h,'FREEDOM TRAIL',.041,'#e4c8a3',.89);
 },'#382b23');
 for(const [x,z] of [[10.11,9.21],[14.7,9.06],[17.4,7.85],[-10.7,13.4],[-21.52,-2.36]]){
  cyl(x,.27,z,.454,.309,.54,granite,20);cyl(x,.54,z,.463,.467,.071,bronze,20);
  cyl(x,.574,z,.416,.416,.014,junction,20);
  for(let i=0;i<16;i++){
   const a=rand()*Math.PI*2,h=.25+rand()*.63,r=rand()*.39, u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
   rod([x,.58,z],[u,.60+h,v],.015,mat(0x36392c,.95),5);
   cyl(u,.63+h*.91,v,.019,.052,.19,i%3?sage:mat(0x566150,.98),5);
  }
 }
 for(const [x,z] of [[20.0,-4.29],[18.4,7.48],[8.51,9.29],[-35.86,4.07],[-15.17,-2.85],[-31.05,14.0]]){
  cyl(x,.36,z,.065,.089,.72,black,11);
  cyl(x,.16,z,.102,.126,.32,dull,10);
  cyl(x,.711,z,.043,.066,.072,black,11);
  cyl(x,.621,z,.069,.068,.037,white,11);
 }
 for(const [x,z] of [[-33.86,12.9],[20.22,-4.93],[40.11,-14.11],[-44.6,-10.3]]){
  cyl(x,.49,z,.267,.247,.94,black,14);
  for(let j=0;j<14;j++){const a=j*Math.PI*2/14;rod([x+.25*Math.cos(a),.079,z+.25*Math.sin(a)],[x+.27*Math.cos(a),.88,z+.27*Math.sin(a)],.012,dull,6);}
  cyl(x,.944,z,.214,.274,.096,black,16);
 }
 k.tree(-24.8,-.01,-13.7,6.8,121);k.tree(-8.79,-.01,-15.3,6.6,129);
 k.tree(9.71,-.01,-15.8,6.2,132);k.tree(41.1,-.01,-15.5,6.01,134);
 k.bench(-24.8,-.01,-17.3,.12);
 const corner=congressCorner(k,{streetlamp,sign,text});
 // Facade-scale pools only after dusk. The fixture positions stay outside
 // the wayfinding capsules and the warm light falls on one elevation.
 const wallLamp=new T.SpotLight(0xffe3ad,0,44,.405,.93,1.9),portalLamp=new T.PointLight(0xffe9cf,0,7,2.1);
 wallLamp.position.set(9.7,.39,9.11);wallLamp.target.position.set(2.4,5.25,5.72);
 portalLamp.position.set(-.09,2.97,-.74);group.add(wallLamp,wallLamp.target,portalLamp);
 return {traffic:corner.traffic,dispose:corner.dispose,update(o){
  const dark=Math.max(0,Math.min(1,o.night||0));
  ground.update(o);canyon.update(o);frontage.update(o);corner.update(o);glow.emissiveIntensity=.14+dark*.66;
  masonry.slate.roughness=.72-(o.rain||0)*.20;
  wallLamp.intensity=dark*52;portalLamp.intensity=dark*8.8;
 }};
}
