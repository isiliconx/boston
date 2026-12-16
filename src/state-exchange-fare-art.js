import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';
import {STATE_EXCHANGE as E} from './state-exchange-motion.js';

function canvas(w,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];
}
function steelFinish(){
 const [c,g]=canvas(512),rnd=stateNoise(97553);
 g.fillStyle='#cbc8c0';g.fillRect(0,0,512,512);
 for(let x=0;x<512;x++){
  const q=rnd();g.fillStyle=q>.48?'rgba(244,238,220,.08)':'rgba(80,74,65,.055)';
  g.fillRect(x,rnd()*5,.88,507+rnd()*9);
 }
 for(let i=0;i<790;i++){
  g.fillStyle=i%3?'rgba(129,121,108,.075)':'rgba(255,252,239,.23)';
  g.fillRect(rnd()*512,rnd()*512,.27,.8+rnd()*86);
 }
 const map=mapped(T,c);
 return new T.MeshStandardMaterial({map,color:0xc8c5b8,metalness:.76,roughness:.34,bumpMap:mapped(T,c,{color:false}),bumpScale:.0004});
}
function ceramic(){
 const [c,g]=canvas(1024),[h,k]=canvas(1024),r=stateNoise(53);
 g.fillStyle='#b2ad9d';g.fillRect(0,0,1024,1024);
 k.fillStyle='#676767';k.fillRect(0,0,1024,1024);
 for(let j=0;j<6;j++)for(let i=0;i<6;i++){
  const x=Math.round(1024*i/6)+1,y=Math.round(1024*j/6)+1,v=201+r()*12+(j===0?1:0);
  const q=g.createLinearGradient(x,y,x,y+169);
  q.addColorStop(0,`rgb(${v+8},${v+7},${v-1})`);q.addColorStop(.12,`rgb(${v},${v-1},${v-9})`);q.addColorStop(1,`rgb(${v-2},${v-2},${v-10})`);
  g.fillStyle=q;g.fillRect(x,y,168.4,168.4);
  k.fillStyle='#939393';k.fillRect(x,y,169,169);k.fillStyle='#aaa';k.fillRect(x+.8,y+.7,167.5,167.9);
 }
 const p=g.getImageData(0,0,1024,1024);
 for(let i=0;i<p.data.length;i+=4){
  const d=(r()-.5)*3.3;p.data[i]+=d;p.data[i+1]+=d;p.data[i+2]+=d;
 }
 g.putImageData(p,0,0);
 return new T.MeshStandardMaterial({map:mapped(T,c,{repeat:[5.54/2.4,1]}),bumpMap:mapped(T,h,{color:false,repeat:[5.54/2.4,1]}),bumpScale:.0041,roughness:.31,metalness:.09});
}
function stoneFloor(){
 const [c,g]=canvas(768),rnd=stateNoise(70042),p=g.createImageData(768,768);
 for(let j=0;j<768;j++)for(let i=0;i<768;i++){
  const grain=(rnd()-.5)*25,
   wash=4.9*Math.sin(.014*i+.029*j)+3*Math.sin(.010*i-.009*j)+2*Math.sin(.020*j),
   d=156+grain+wash-5*Math.exp(-((i-446)**2)/5110),k=(j*768+i)*4;
  p.data[k]=d;p.data[k+1]=d-3;p.data[k+2]=d-15;p.data[k+3]=255;
 }
 g.putImageData(p,0,0);
 for(let i=0;i<110;i++){
  const x=rnd()*768,y=rnd()*768;const q=g.createRadialGradient(x,y,0,x,y,5+rnd()*22);
  q.addColorStop(0,i%3?'rgba(49,47,29,.064)':'rgba(245,235,213,.094)');q.addColorStop(1,'rgba(100,94,60,0)');
  g.fillStyle=q;g.fillRect(x-25,y-25,50,50);
 }
 return new T.MeshStandardMaterial({map:mapped(T,c,{tile:false}),bumpMap:mapped(T,c,{tile:false,color:false}),bumpScale:.0015,roughness:.69});
}
function perforated(){
 const [c,g]=canvas(512,128);
 g.fillStyle='#858682';g.fillRect(0,0,512,128);
 for(let y=3;y<128;y+=6)for(let x=2;x<512;x+=6){
  g.fillStyle='#555750';g.beginPath();g.arc(x+(y%4)*.12,y,1.15,0,7);g.fill();
  g.fillStyle='#989992';g.fillRect(x-.5,y+1.0,1,.4);
 }
 return new T.MeshStandardMaterial({map:mapped(T,c,{repeat:[2,1]}),color:0x908e86,metalness:.47,roughness:.49,side:T.DoubleSide});
}
const sm=(color,roughness=.68,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const glow=(color,intensity)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.31});
const lamp=(group,color,power,at,distance=4.4)=>{
 const light=new T.PointLight(color,power,distance,2);light.position.set(...at);group.add(light);return light;
};
function box(g,m,x,y,z,w,h,d){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o;
}
function flat(g,m,x,y,z,w,h,yaw=0,rx=0){
 const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.set(rx,yaw,0,'YXZ');o.receiveShadow=true;g.add(o);return o;
}
function rod(g,m,a,b,r){
 const v=new T.Vector3(...a),w=new T.Vector3(...b),d=w.clone().sub(v);
 const o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),8),m);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());o.position.copy(v).lerp(w,.5);g.add(o);
}
function label(art,w,h){
 return print(T,w,h,(g,ww,hh)=>{g.clearRect(0,0,ww,hh);art(g,ww,hh)});
}
function amber(){
 return label((g,w,h)=>{
  g.fillStyle='#100d09';g.fillRect(0,0,w,h);
  const text=['Wonderland','Bowdoin'],acc=document.createElement('canvas');acc.width=120;acc.height=22;
  const a=acc.getContext('2d');
  a.fillStyle='#fff';a.font='bold 11px monospace';text.forEach((t,i)=>a.fillText(t,2,9+i*11));
  const data=a.getImageData(0,0,120,22).data,d=6;
  for(let y=0;y<22;y++)for(let x=0;x<120;x++){
   const b=data[(x+y*120)*4+3]/255;
   if(b>.20){g.shadowColor='rgba(255,143,37,.64)';g.shadowBlur=4;g.fillStyle=`rgba(255,198,95,${.55+b*.42})`;g.fillRect(8+x*d,9+y*d,d*.70,d*.72);}
   else if(b<.02){g.shadowBlur=0;g.fillStyle='rgba(102,54,21,.22)';g.fillRect(8+x*d,9+y*d,d*.54,d*.54);}
  }
  g.shadowBlur=0;g.fillStyle='#553c25';g.fillRect(458,18,2,118);
  g.fillStyle='#ffd095';g.font='bold 31px monospace';g.fillText('BLUE LINE',502,61);
  g.fillStyle='#b27436';g.font='bold 23px monospace';g.fillText('STATE',501,106);
 },736,150);
}
function plaque(title,subtitle){
 return label((g,w,h)=>{
  g.fillStyle='#e2dfcf';g.fillRect(0,0,w,h);
  g.fillStyle='#253852';g.fillRect(0,0,w,h*.48);
  g.font='bold 48px Arial';g.fillStyle='#f2f0e8';g.fillText(title,20,53);
  g.font='bold 36px Arial';g.fillStyle='#2f3332';g.fillText(subtitle,20,110);
 },608,136);
}

export function makeExchangeFareArt(parent){
 const group=new T.Group();group.name='Exchange Place · historic fare bank finishes and readers';
 group.position.y=E.lower;parent.add(group);
 const {z}=E.fare,readers=E.readers,sideL=-9.301,sideR=-4.239,center=(sideL+sideR)*.5;
 const steel=steelFinish(),rubber=sm(0x242221,.81),ink=sm(0x1c1c18,.5,.15),perf=perforated(),tile=ceramic();
 const safety=glow(0xaddd64,1.08),warm=glow(0xfbf2d1,1.65),cool=glow(0xf1f9ef,1.68);
 const pane=new T.MeshPhysicalMaterial({color:0x312a23,roughness:.27,metalness:.09,
  transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide,reflectivity:.58,clearcoat:.24});
 const leafSets=[];
 for(const [i,xx] of readers.entries()){
  // Three stainless readers; the fourth column on the right is a jamb.
  if(i<3){
   const body=new T.Mesh(new T.CylinderGeometry(.139,.14,.939,20),steel);
   body.position.set(xx,.482,z-.037);body.scale.z=1.69;body.receiveShadow=true;group.add(body);
   box(group,steel,xx,.468,z-.026,.277,.915,.253);
   box(group,steel,xx,.985,z-.053,.232,.083,.440);
   for(const q of [-1,1]){
    box(group,ink,xx,.580,z+q*.227,.077,.112,.011);
    box(group,safety,xx,.598,z+q*.234,.043,.021,.006);
   }
   box(group,rubber,xx,1.028,z-.095,.163,.008,.177);
   const tap=new T.Mesh(new T.CircleGeometry(.031,18),safety);
   tap.position.set(xx,1.033,z-.100);tap.rotation.x=-Math.PI/2;group.add(tap);
  }
  box(group,steel,xx,.996,z+.052,i===3?.158:.12,1.976,.121);
  box(group,rubber,xx,1.976,z+.052,i===3?.158:.12,.029,.125);
 }
 for(let i=0;i<readers.length-1;i++){
  const a=readers[i]+.14,b=readers[i+1]-.14,w=(b-a)/2-.0021;
  leafSets.push([a,b].map((x,j)=>{
   const hinge=new T.Group(),side=j?-1:1;
   hinge.position.set(x,0,z+.051);group.add(hinge);
   box(hinge,pane,side*w*.5,.995,0,w,1.845,.019);
   box(hinge,rubber,side*w,.997,0,.009,1.847,.020);
   box(hinge,steel,side*w*.50,.074,0,w,.036,.028);
   box(hinge,steel,side*.018,.973,0,.033,1.842,.038);
   return {hinge,side};
  }));
 }
 const service=[sideL+.066,readers[0]-.143],leftEdge=service[0],rightEdge=service[1];
 for(const x of [leftEdge,rightEdge]){
  box(group,steel,x,.943,z,.034,1.855,.048);
 }
 for(const y of [.043,1.851])box(group,steel,(leftEdge+rightEdge)*.5,y,z,rightEdge-leftEdge,.032,.047);
 for(let x=leftEdge+.027;x<rightEdge;x+=.040)box(group,steel,x,.946,z,.006,1.825,.012);
 box(group,ink,rightEdge-.054,.917,z,.051,.071,.058);
 box(group,pane,(readers.at(-1)+sideR)*.5,1.015,z+.05,sideR-readers.at(-1)-.12,1.867,.049);
 box(group,steel,sideR+.01,.998,z+.051,.075,1.972,.094);
 // Cream square ceramics, brushed pilasters and the long inset paid-side
 // perimeter drain. Their framing sits just proud of structural walls.
 for(const [i,x] of [sideL,sideR].entries()){
  const yrot=i?Math.PI*.5:-Math.PI*.5;
  flat(group,tile,x,1.2,9.80,5.54,2.40,-yrot);
  for(const v of [7.35,9.06,11.01]){
   box(group,steel,x,1.277,v,.034,2.319,.114);
  }
  const px=x+(i?-.022:.022);
  box(group,ink,px,1.20,11.85,.026,1.7,.924);
  box(group,steel,px+(i?-.016:.016),1.20,11.85,.011,1.645,.857);
  const poster=label((g,w,h)=>{
   g.fillStyle=i?'#6c594f':'#36454d';g.fillRect(0,0,w,h);
   g.fillStyle=i?'#a3825c':'#7a8b83';g.fillRect(18,19,w-36,h-38);
   g.fillStyle=i?'#4b3e35':'#505652';g.fillRect(18,h*.59,w-36,h*.36);
   const rnd=stateNoise(84+i);
   for(let n=0;n<18;n++){
    g.fillStyle=n%4===0?'#ab9679':n%3?'#675e50':'#4f544c';
    const y=h*(.33+rnd()*.23),width=13+rnd()*29,x=28+rnd()*(w-64);g.fillRect(x,y,width,h*.68-y);
    g.fillStyle='#af9d85';for(let j=y+9;j<h*.66;j+=14)g.fillRect(x+4,j,3,4);
   }
   g.fillStyle='#ebe4c9';g.font='bold 42px Arial';g.fillText(i?'EXCHANGE':'BOSTON',32,h*.82);
   g.font='bold 22px Arial';g.fillText(i?'PLACE':'NEIGHBORHOODS',33,h*.898);
  },370,670);
  flat(group,poster,px+(i?-.025:.025),1.2,11.85,.800,1.590,-yrot);
 }
 const floor=stoneFloor();
 flat(group,floor,center,.004,9.785,sideR-sideL,5.55,0,-Math.PI/2);
 box(group,sm(0x67655d,.69,.16),sideR-.178,.008,10.80,.285,.010,3.48);
 const drain=sm(0x35352f,.93,.15);
 for(let j=0;j<48;j++){
  for(let k=0;k<3;k++)box(group,drain,sideR-.265+.083*k,.014,9.10+j*.071,.041,.003,.012);
 }
 // Broad warm wash over the upper faces of two separate perforated scoops;
 // keep a dark uninterrupted central spine and offset the left fittings.
 box(group,ink,center+.07,2.481,9.81,.760,.288,5.54);
 for(const [j,cz] of [7.58,9.28,10.98,12.29].entries()){
  for(const i of [-1,1]){
   const x=center+(i<0?-1.52:1.44),w=i<0?1.85:2.02,zz=cz+(i<0?.08:0);
   box(group,steel,x,2.465,zz,w,.377,.063);
   const o=box(group,perf,x,2.363,zz+.12,w,.054,.397);o.rotation.x=-.23;
   const a=box(group,perf,x,2.357,zz-.097,w,.044,.124);a.rotation.x=.37;
   box(group,steel,x,2.407,zz+.316,w,.019,.017);
   box(group,j===0||i>0?cool:warm,x,2.466,zz+.235,w*.80,.034,.036);
   box(group,j===0?cool:warm,x,2.503,zz-.135,w*.83,.025,.035);
   box(group,ink,x+w*.5,2.617,zz,.016,.248,.461);
   if(j<=2)lamp(group,i<0?0xffedcb:0xf5ffeb,5.2,[x,2.324,zz+.276],3.65);
  }
 }
 const xs=-6.735,sz=8.50;
 for(const x of [xs-.65,xs+.63])rod(group,ink,[x,2.26,sz],[x,2.515,sz],.012);
 box(group,ink,xs,2.237,sz,1.645,.316,.096);
 flat(group,amber(),xs,2.237,sz+.050,1.608,.288);
 flat(group,plaque('BLUE LINE','WONDERLAND'),xs,2.236,sz-.050,1.57,.275,Math.PI);
 lamp(group,0xffb258,1.0,[xs,2.058,sz+.216],2.56);
 const notice=plaque('EXCHANGE PLACE','STREET AND ELEVATOR  ↑');
 flat(group,notice,sideL+.023,1.80,9.33,.82,.170,Math.PI*.5);
 const camX=center-.54,camZ=10.58;
 const shell=new T.Mesh(new T.SphereGeometry(.079,16,12,0,Math.PI*2,Math.PI/2,Math.PI/2),rubber);
 shell.position.set(camX,2.341,camZ);group.add(shell);
 box(group,steel,camX,2.361,camZ,.158,.041,.112);
 rod(group,ink,[camX,2.435,camZ],[camX,2.405,camZ],.012);
 // Combine opaque static fittings with their baked local transforms.
 // Glass and all interactive hinges keep independent depth/motion.
 const staticBatches=new Map();
 for(const m of group.children){
  if(!m.isMesh||m.material.transparent)continue;
  const key=m.material.id+':'+m.receiveShadow;
  if(!staticBatches.has(key))staticBatches.set(key,[]);
  staticBatches.get(key).push(m);
 }
 for(const set of staticBatches.values()){
  if(set.length<2)continue;
  const local=set.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});
  const merged=mergeGeometries(local);
  for(const g of local)g.dispose();
  if(!merged)continue;
  const mesh=new T.Mesh(merged,set[0].material);
  mesh.receiveShadow=set[0].receiveShadow;group.add(mesh);
  for(const m of set){group.remove(m);m.geometry.dispose();}
 }
 function update(fare){
  for(const [i,col] of leafSets.entries()){
   const q=fare?.held===i?Math.max(0,Math.min(1,fare.open??0)):0;
   // Rotate into the direction of travel; retain that direction until the
   // passage completes, even as the fare state changes under the player.
   if(q>0&&col[0].hinge.userData.open===undefined)col[0].hinge.userData.open=fare.paid?-1:1;
   const dir=col[0].hinge.userData.open??1;
   for(const {hinge,side} of col)hinge.rotation.y=-side*dir*Math.min(Math.PI*.5,q*1.81);
   if(!q)delete col[0].hinge.userData.open;
  }
 }
 return update;
}
