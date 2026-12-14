import * as T from 'three';
import {Batch,clamp} from './trainGeo.js';
import {bodyHalf,cabOffset} from './trainBody.js';
import {insideFloor} from './trainSpec.js';
import {frontOffset,windshieldWipers,bladePose} from './trainFace.js';
import {Driver} from './driver.js';
import {drawDeskFace,drawBed,drawPressure} from './cab-draw.js';
import {dressDesk,handsetLead} from './train-cab-dressing.js';

const up=new T.Vector3(0,1,0),v=new T.Vector3(),w=new T.Vector3();
const rad=Math.PI/180;
function buttonLayout(d){
 const layout=[
  ['left','DOOR L','yellow'],['right','DOOR R','green'],['shut','CLOSE','white'],
  ['signal',d.bell?'GONG':'HORN','black'],['announce','PA','white'],['emergency','EMERGENCY','red'],
  ['headlamps','HEADLIGHT','toggle'],['wipers','WIPER','toggle'],['cabLamp','CAB LIGHT','toggle'],
  ['enable','TRACTION','rotary'],['brake','BRAKE −','black'],['power','POWER +','white']
 ];
 return layout.map(([name,label,shape],i)=>({name,label,shape,u:(.5+i%6)/6,v:i<6?.218:.701}));
}

// A real three-dimensional controller for the active lead cab. A pick target
// slightly larger than each cap gives the labels a useful touch area too.
export function createCabinet(train,run){
 const car=train.cars[0],p=car.profile,m=car.materials;
 const parent=car.sections[0]||car.group.getObjectByName('body-segment-0')||car.group;
 const group=new T.Group();group.name='operator-desk';parent.add(group);
 const parkedArms=parent.getObjectByName('wipers-at-rest');
 if(parkedArms)parkedArms.visible=false;
 const driver=new Driver(run);
 driver.count=train.cars.length;driver.serial=String(car.serial).padStart(p.id==='blue'?4:1,'0');
 const isTram=p.articulated,pcc=p.heritage,crrc=p.id==='red'||p.id==='orange',blue=p.id==='blue';
 const legacy=pcc||p.id==='type7'||p.heavyOld;
 const A=bodyHalf(p),B=insideFloor(p,A-.8),P=cabOffset(p);
 const x=train.cab.x, z=d=>-A+d;
 const W=pcc?.86:isTram?1.014:blue?1.045:p.id==='orange'?1.09:1.187;
 const X=a=>x+W*a;
 const light=isTram||pcc, depth=pcc?.522:isTram?.392:blue?.495:.508;
 const yy=B+(pcc?.754:isTram?.765:.797);
 const faceY=yy+W/6+.019,tilt=-.135;
 const deckZ=z(depth+W*.169+.059),deckY=yy+.006;
 const bedW=(pcc?.981:.735)*W,bedD=bedW/3,cx=pcc?x:X(-.117);
 const shelfDepth=Math.max(bedD+.063,W*.31);
 const paints=[],maps=[];
 function paint(color,roughness=.46,metalness=.03,extra={}){
  const mat=new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  paints.push(mat);return mat;
 }
 const cabinet=paint(legacy?0x555b50:blue?0x63696b:0x696b61,.49,.25,
  {map:m.primer.map,bumpMap:m.primer.map,bumpScale:.0014,emissive:0x8e8883,emissiveIntensity:.040});
 const bone=paint(0xdbdacc,.28,.03,{emissive:0xbdbcb0,emissiveIntensity:.22});
 const yellow=paint(0xfbcf20,.27,0,{emissive:0xe8b817,emissiveIntensity:.086});
 const green=paint(0x319a4d,.33,0,{emissive:0x299e4d,emissiveIntensity:.077});
 const red=paint(0xc02919,.31,.012,{emissive:0x9b1808,emissiveIntensity:.086});
 const black=paint(0x262628,.38,.062,{emissive:0x353336,emissiveIntensity:.12});
 const handleGrip=paint(0x302d29,.595,.045,{map:m.primer.map,bumpMap:m.primer.map,bumpScale:.00037,envMapIntensity:.68});
 const hitMat=new T.MeshBasicMaterial();paints.push(hitMat);
 const b=new Batch(),keys=[],picks=[],panels=[];
 function graphic(width,height,x,y,z,W,H,rx,lit=true){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const g=canvas.getContext('2d',{alpha:false});
  const map=new T.CanvasTexture(canvas);maps.push(map);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const material=lit?new T.MeshBasicMaterial({map,toneMapped:false}):paint(0xd0d0c9,.76,.09,
    {map,emissiveMap:map,emissive:0xf1f2e9,emissiveIntensity:.43});
  if(lit)paints.push(material);
  const mesh=new T.Mesh(new T.PlaneGeometry(W,H),material);
  mesh.position.set(x,y,z);mesh.rotation.x=rx;
  group.add(mesh);panels.push(mesh);
  return {g,map};
 }
 function pick(name,x,y,z,dx,dy,dz,rx=0,target=group){
  const proxy=new T.Mesh(new T.BoxGeometry(dx,dy,dz),hitMat);
  proxy.position.set(x,y,z);proxy.rotation.x=rx;proxy.name=name;
  // Raycaster accepts an explicit object list without rendering test geometry.
  proxy.visible=false;picks.push(proxy);target.add(proxy);return proxy;
 }

 // Separate contact surfaces, inset computer, brushed-metal edge, drawer catches.
 b.round(cabinet,x,B+.394,z(depth-.056),W+.033,.782,.285,.031);
 b.round(m.ivory,x,B+.381,z(depth+.086),W-.011,.669,.026,.011);
 b.round(m.primer,x,B+.377,z(depth+.104),W-.103,.583,.020,.009);
 b.round(cabinet,x,B+.377,z(depth+.117),W-.110,.574,.018,.008);
 if(light)b.rod(m.chrome,[X(-.15),B+.588,z(depth+.125)],[X(.15),B+.588,z(depth+.125)],.012,8);
 b.round(cabinet,x,yy-.068,deckZ,W+.063,.135,shelfDepth,.032);
 b.round(m.grip,x,yy-.050,deckZ+shelfDepth*.5,W+.021,.049,.019,.009);
 b.round(light?cabinet:black,x,faceY,z(depth-.062),W+.067,W/3+.062,.134,.025,tilt);
 b.round(m.primer,x,faceY,z(depth+.004),W+.021,W/3+.013,.026,.013,tilt);
 b.round(light?cabinet:black,x,faceY+W/6+.029,z(depth-.084),W+.067,.042,.146,.019,tilt);
 const screen=graphic(1536,512,x,faceY,z(depth+.018),W,W/3,tilt);
 pick('display',x,faceY,z(depth+.024),W,W/3,.022,tilt);
 const buttons=buttonLayout(driver);
 const bed=graphic(1536,512,cx,deckY,deckZ,bedW,bedD,-Math.PI/2,false);
 drawBed(bed.g,buttons,legacy);
 const keyColor={yellow,green,red,white:bone,black};
 const scale=W/1.17;
 for(const key of buttons){
  const {name,shape,u,v}=key,xx=cx+(u-.5)*bedW,zz=deckZ+(v-.5)*bedD;
  const cap=new T.Group(),cb=new Batch();
  cap.position.set(xx,deckY+.008,zz);
  cap.name='button-'+name;group.add(cap);
  const cc=keyColor[shape]||black;
  const round=['yellow','green','red'].includes(shape);
  const k=pcc?.85:scale;
  if(round){
   const r=(shape==='red'?.034:.028)*k;
   b.rod(m.chrome,[xx,deckY+.001,zz],[xx,deckY+.012,zz],r*1.15,18);
   b.rod(m.rubber,[xx,deckY+.012,zz],[xx,deckY+.016,zz],r*1.075,18);
   cb.rod(cc,[0,0,0],[0,.021,0],r*.84,20);
   if(shape==='red')cb.rod(red,[0,.022,0],[0,.038,0],r*1.18,22,r*1.27);
   cb.rod(cc,[0,shape==='red'?.038:.021,0],[0,shape==='red'?.042:.025,0],r*(shape==='red'?1.27:.84),20,r*(shape==='red'?1.19:.76));
  }else if(shape==='toggle'||shape==='rotary'){
   b.rod(m.chrome,[xx,deckY+.001,zz],[xx,deckY+.009,zz],.029*k,12);
   b.rod(m.grip,[xx,deckY+.008,zz],[xx,deckY+.013,zz],.023*k,12);
   if(shape==='rotary'){
    cb.rod(black,[0,0,0],[0,.027,0],.025*k,18);
    cb.round(black,0,.027,0,.061*k,.024,.024*k,.006);
    cb.box(bone,-.017*k,.040,0,.021*k,.0012,.003);
   }else{
    cb.rod(m.chrome,[0,.001,0],[0,.027,0],.0058,8);
    cb.rod(black,[0,.024,0],[0,.055,0],.0082,10,.0112);
    cb.rod(bone,[0,.055,0],[0,.056,0],.0075,10);
   }
  }else{
   b.round(m.chrome,xx,deckY+.006,zz,.080*k,.010,.056*k,.004);
   b.round(m.grip,xx,deckY+.011,zz,.074*k,.011,.049*k,.004);
   cb.round(cc,0,.013,0,.063*k,.020,.041*k,.006,.103);
   for(let t=-1;t<=1;t++)cb.box(shape==='white'?m.silver:m.primer,0,.023,t*.006,.043*k,.0009,.0018);
  }
  cb.finish(cap);
  keys.push({cap,shape,name,baseY:cap.position.y});
  pick(name,xx,deckY+.019,zz,bedW*.162,.044,bedD*.403);
 }
 const handle=new T.Group();group.add(handle);
 const pedals=[];
 if(!pcc){
  const hx=X(.386),hy=deckY+.013,hz=deckZ+.013;
  b.round(black,hx,hy-.010,hz,.196*scale,.015,bedD,.006);
  b.round(m.chrome,hx,hy,hz,.148*scale,.018,bedD*.74,.008);
  b.round(m.rubber,hx,hy+.007,hz,.129*scale,.021,bedD*.727,.008);
  b.round(m.wheel,hx,hy+.018,hz,.029*scale,.007,bedD*.636,.003);
  for(let j=-4;j<=4;j++)for(const a of [-1,1]){
   b.box(j===0?m.threshold:m.silver,hx+a*.037*scale,hy+.018,hz+j*bedD*.072,.02*scale,.002,.003);
  }
  const h=new Batch();
  h.rod(m.chrome,[0,.008,0],[0,.142,.018],.015,10);
  for(let i=0;i<5;i++){
   const r=(5-i)*.005+.017;
   h.rod(black,[0,.014+i*.009,0],[0,.026+i*.009,0],r,12,r*.74);
  }
  h.round(black,0,.148,.023,.157*scale,.051,.072,.023);
  h.round(handleGrip,0,.156,.037,.145*scale,.036,.054,.017);
  h.round(m.chrome,0,.137,.056,.070*scale,.010,.005,.002);
  h.finish(handle);handle.position.set(hx,hy+.012,hz);
  pick('lever',0,.119,.021,.165*scale,.16,.091,0,handle);
  pick('coast',hx,hy+.023,hz,.169*scale,.038,bedD*.75);
 }else{
  // PCC treadles: left enable (a toggle here), brake, power.  Additional
  // switches in the upper bed duplicate these controls for touch access.
  b.round(m.rubber,x,B+.012,z(.947),.641,.019,.482,.008);
  for(let j=-16;j<=16;j++)b.box(m.grip,x+j*.018,B+.023,z(.947),.006,.005,.433);
  b.round(m.chrome,x,B+.042,z(1.147),.598,.048,.026,.012);
  for(const [i,name] of ['enable','brake','power'].entries()){
   const pad=new T.Group(),pb=new Batch(),atX=X((i-1)*.175);
   pad.position.set(atX,B+.14,z(1.011));group.add(pad);
   b.round(m.primer,atX,B+.059,z(1.023),.092,.074,.109,.012);
   b.rod(m.grip,[atX,B+.082,z(1.036)],[atX,B+.14,z(1.011)],.025,10);
   b.rod(m.chrome,[atX-.043,B+.14,z(1.011)],[atX+.043,B+.14,z(1.011)],.019,12);
   pb.rod(m.chrome,[0,0,0],[0,.108,-.063],.016,7);
   pb.round(m.chrome,0,.105,-.076,.118,.155,.023,.010,-.39);
   pb.round(m.rubber,0,.109,-.068,.112,.147,.026,.011,-.39);
   for(let j=-3;j<=3;j++)pb.box(m.grip,0,.113+j*.018,-.052-j*.0074,.093,.007,.008,-.39);
   pb.finish(pad);
   pedals.push({pad,name});pick(name,0,.11,-.06,.119,.151,.033,-.39,pad).userData.pedal=true;
  }
 }
 // PA microphone with flared head and perforated steel grille.
 const mx=X(-.412),my=faceY+W/6+.045,mz=z(depth-.041);
 b.rod(m.primer,[mx,my-.021,mz],[mx,my+.013,mz],.025,12);
 b.tube(black,[[mx,my+.011,mz],[mx+.007,my+.097,mz+.006],[mx+.046,my+.139,mz+.038],
 [mx+.186,my+.133,mz+.094],[mx+.276,my+.077,mz+.124]],.009,8);
 const end=[mx+.324,my+.065,mz+.150];
 b.rod(black,[mx+.268,my+.084,mz+.120],end,.013,14,.022);
 b.rod(m.vent,end,[mx+.332,my+.062,mz+.157],.0195,14,.018);
 pick('announce',mx+.303,my+.073,mz+.147,.096,.068,.067);
 let sidePressure;
 if(crrc){
  const sx=X(.465),sy=B+1.496,sz=z(depth-.154);
  b.round(cabinet,sx,sy,sz,.166,.383,.089,.018);
  b.round(m.grip,sx,sy,sz+.044,.142,.320,.019,.008);
  sidePressure=graphic(224,464,sx,sy,sz+.055,.137,.307,0);
 }
 if(!light){
  // Sheet-metal surrounds inside the leading door, distinct from exterior
  // paint. Fasteners, handrail bases and the window reveal catch different
  // highlights as the operator leans or looks left.
  const hw=p.width*.5,frameW=hw*.242,yy0=p.windowBottom-.022,yy1=p.windowTop-.021;
  const doorZ=z(.076);
  for(const sx of [-1,1]){
   const px=sx*(frameW+.045);
   b.round(m.vent,px,B+1.035,doorZ,.069,1.958,.069,.015);
   b.round(black,sx*(frameW+.09),B+1.04,doorZ-.016,.016,1.937,.026,.006);
   b.round(m.chrome,px-sx*.025,B+1.08,doorZ+.037,.009,1.867,.008,.003);
   for(let j=0;j<6;j++){
    const y=B+.26+j*.314;
    b.rod(m.primer,[px,y,doorZ+.031],[px,y,doorZ+.041],.0071,7);
    b.rod(m.chrome,[px,y,doorZ+.041],[px,y,doorZ+.042],.0043,7);
   }
  }
  for(const yy of [yy0-.031,yy1+.026]){
   b.round(m.vent,0,yy,doorZ,frameW*2+.063,.062,.056,.018);
   b.round(black,0,yy+(yy>p.windowBottom?-.026:.026),doorZ-.015,frameW*2+.024,.014,.029,.006);
  }
  const railX=-frameW-.024,railY=B+.75;
  b.tube(black,[[railX,railY-.21,doorZ+.017],[railX+.022,railY-.17,doorZ+.097],
   [railX+.034,railY,doorZ+.103],[railX+.025,railY+.17,doorZ+.097],[railX,railY+.204,doorZ+.017]],.022,9);
  // Cabinet seams, open slots, anodized sill, shaded return under the
  // dashboard and one warm diffuser over the cab door.
  b.round(black,x,yy-.122,deckZ+.012,W-.03,.015,shelfDepth-.04,.007);
  const vx=X(-.212),vy=B+.387,vz=z(depth+.135);
  b.round(m.vent,vx,vy,vz,.286,.209,.018,.008);
  for(let j=0;j<9;j++)b.round(m.grip,vx,vy+(j-4)*.018,vz+.011,.252,.008,.011,.003,.153);
  const railZ=z(depth+.189);
  b.rod(m.chrome,[X(-.361),B+.152,railZ],[X(.353),B+.152,railZ],.018,12);
  for(const k of [-1,1])b.rod(m.primer,[X(k*.343),B+.152,z(depth+.09)],[X(k*.343),B+.152,railZ],.031,9);
  const fx=p.width*.25*(.242+.335),fz=z(frontOffset(p,fx,B+1.382)+.107);
  b.round(black,fx,B+1.382,fz,.133,.491,.08,.012);
  b.round(m.grip,fx,B+1.411,fz+.044,.111,.397,.039,.013);
  b.round(black,fx,B+1.411,fz+.090,.057,.289,.056,.024);
  for(const s of [-1,1])b.round(black,fx,B+1.411+s*.132,fz+.076,.085,.067,.096,.022);
  handsetLead(b,m,black,fx,B+1.221,fz+.089);
  for(const a of [-1,1])for(const h of [-1,1]){
   const bx=fx+a*.058,by=B+1.382+h*.211;
   b.rod(m.doorInset,[bx,by,fz+.039],[bx,by,fz+.043],.005,10);
   b.box(m.rubber,bx,by,fz+.044,.0055,.0012,.0011);
  }
 }
 dressDesk({b,m,p,bone,cabinet,black,paint,x,z,W,B,yy,faceY,deckZ,shelfDepth,depth,tilt,legacy,light});
 b.finish(group);

 // Each blade is parented to the car section; positions follow the curved
 // glazing at both ends instead of rotating around the vehicle origin.
 const blades=[];
 const makeRod=(mat,r)=>{
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,1,7),mat);
  group.add(mesh);return mesh;
 };
 for(const anchor of windshieldWipers(p)){
  const arm=makeRod(m.grip,.012),blade=makeRod(m.rubber,.0115),rib=makeRod(m.primer,.0058),joint=makeRod(m.primer,.018);
  blades.push({...anchor,arm,blade,rib,joint});
 }
 const line=(o,a,b)=>{
  v.set(...a);w.set(...b).sub(v);
  o.scale.y=w.length();o.position.copy(v).addScaledVector(w,.5);
  o.quaternion.setFromUnitVectors(up,w.normalize());
 };
 const at=(x,y,out=.066)=>[x,y,z(frontOffset(p,x,y)-out)];
 function wipe(phase){
  for(const anchor of blades){
   const {x,y,h,arm,blade,rib,joint}=anchor;
   const {armX,armY,rake,from,to}=bladePose(anchor,phase);
   const center=at(armX,armY,.079);
   line(joint,at(x,y,.032),at(x,y,.074));
   line(arm,at(x,y,.072),center);
   line(blade,at(...from,.060),at(...to,.060));
   line(rib,at(armX-rake*.62,armY-h*.154,.076),at(armX+rake*.65,armY+h*.215,.076));
  }
 }
 wipe(0);
 const ray=new T.Raycaster();
 const headlight=m.headlight,oldBrightness=headlight.emissiveIntensity;
 const baseColor=headlight.color.clone();
 let last=-Infinity,oldKey='',past=0,disposed=false;
 function update(time,wet,view){
  if(disposed)return;
  const d=driver,r=run;
  d.advance(time,wet);
  if(d.motion!==past){wipe(d.motion);past=d.motion}
  m.glass.userData.sweep.value=d.swept;
  m.glass.userData.extent.value=d.wipeExtent;
  headlight.emissiveIntensity=oldBrightness*d.lamp;
  headlight.color.copy(baseColor).multiplyScalar(.12+.88*d.lamp);
  handle.rotation.x=-.12*clamp(r.lever,-4,4);
  for(const {pad,name}of pedals)pad.rotation.x=-(name==='brake'?Math.max(-r.lever,0):name==='power'?Math.max(r.lever,0):d.traction?2.4:0)*.065;
  for(const {cap,shape,name,baseY}of keys){
   const down=d.pressed===name||name==='signal'&&d.held||name==='emergency'&&d.eb;
   cap.position.y=baseY-(down?.008:0);
   if(shape==='toggle')cap.rotation.x=name==='cabLamp'?(d.cabLamp?-.48:.48):name==='headlamps'?(1-d.headlamps)*.50:[0,-.54,.54][d.wipers];
   if(shape==='rotary')cap.rotation.y=d.traction?-.61:.62;
  }
  const key=[r.lever,r.commandOpen,d.page,d.headlamps,d.wipers,d.cabLamp,d.traction,d.eb,d.held,d.pressed,r.next].join('/');
  if(key!==oldKey||time<last||time-last>=(view==='cab'?.098:1.1)){
   drawDeskFace(screen.g,d,p.id);screen.map.needsUpdate=true;
   if(sidePressure){drawPressure(sidePressure.g,d);sidePressure.map.needsUpdate=true}
   oldKey=key;last=time;
  }
 }
 function hit(camera,coords){
  if(disposed)return null;
  group.updateWorldMatrix(true,true);
  ray.setFromCamera(coords,camera);
  return ray.intersectObjects(picks,false)[0]?.object.name??null;
 }
 function project(name,camera){
  const pedal=name.startsWith('pedal:');
  const item=picks.find(o=>o.name===(pedal?name.slice(6):name)&&!!o.userData.pedal===pedal);
  if(!item||disposed)return null;
  const q=item.getWorldPosition(new T.Vector3()).project(camera);
  return {x:(q.x+1)*.5,y:(1-q.y)*.5};
 }
 function viewPose(aspect){
  // Fit the desk without hiding it below the bottom control strip. The
  // upright close-up intentionally leaves some track visible above it.
  const eye=new T.Vector3(x,B+(isTram?1.595:1.636),z(P-.278));
  const aim=new T.Vector3(x,faceY-.07,deckZ-.098);
  const fovy=2*Math.atan((W+.19)/(2*eye.distanceTo(aim)*Math.max(aspect,.5)))/rad;
  if(pcc)return {eye,pitch:-1.028,fov:clamp(Math.max(63,fovy*1.09),63,105)};
  return {eye,pitch:Math.atan2(aim.y-eye.y,eye.z-aim.z)-.029,fov:clamp(Math.max(48,fovy*1.09),48,105)};
 }
 function dispose(){
  if(disposed)return;disposed=true;group.removeFromParent();
  if(parkedArms)parkedArms.visible=true;
  group.traverse(o=>o.geometry?.dispose());
  for(const mat of paints)mat.dispose();
  for(const map of maps)map.dispose();
  m.glass.userData.sweep.value=m.glass.userData.extent.value=0;headlight.emissiveIntensity=oldBrightness;headlight.color.copy(baseColor);
 }
 return {driver,group,hit,project,update,dispose,viewPose,buttons};
}
