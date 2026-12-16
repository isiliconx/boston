import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {buildStateHouse,at,angle,STATE_HOUSE_SOUTH_DOOR} from './landmark-state-house.js';
import {masonry,print,stateNoise} from './landmark-state-materials.js';
import {stateFrontage} from './landmark-state-frontage.js';
import {stateCanyon} from './landmark-state-canyon.js';
import {statePublicGround,oldHousePublicInteriorGrade,STATE_PUBLIC_PLAZA,STATE_NORTH_FORECOURT,STATE_PLAZA_BUILDING,STATE_PLAZA_NORTH_CROSS,STATE_PUBLIC_ROOM_BOUNDARIES,STATE_PLAZA_GATE_CENTERS,STATE_FARE_MOCKUP_GLASS,STATE_FARE_PRIVATE_MASONRY} from './state-plaza-public-plan.js';
import {statePlazaGrade,OLD_HOUSE_STREET_THRESHOLDS as thresholds} from './state-plaza-grade.js';
import {insideStreetPolygon} from './street-navigation.js';

const lerp=(a,b,t)=>(1-t)*a+t*b;
const along=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const pp=points=>points.map(p=>new T.Vector2(...p));
function meshGround(group,poly,holes,height,material,tile,maxLength,label){
 const outline=pp(poly),cutouts=holes.map(pp);
 const list=[...poly,...holes.flat()],pos=[],uv=[],normal=[];
 const tris=T.ShapeUtils.triangulateShape(outline,cutouts);
 const emit=p=>{
  const [x,z]=p,y=height(x,z),h=.08;
  const n=new T.Vector3(height(x-h,z)-height(x+h,z),2*h,height(x,z-h)-height(x,z+h)).normalize();
  pos.push(x,y,z);uv.push(x/tile,z/tile);normal.push(...n);
 };
 function split(a,b,c){
  const ab=dist(a,b),bc=dist(b,c),ca=dist(c,a);
  if(Math.max(ab,bc,ca)<=maxLength){
   const signed=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   emit(a);emit(signed>0?c:b);emit(signed>0?b:c);return;
  }
  if(ab>=bc&&ab>=ca){const m=along(a,b,.5);split(a,m,c);split(m,b,c)}
  else if(bc>=ca){const m=along(b,c,.5);split(a,b,m);split(a,m,c)}
  else{const m=along(c,a,.5);split(a,b,m);split(m,b,c)}
 }
 for(const f of tris)split(...f.map(i=>list[i]));
 const g=new T.BufferGeometry();
 for(const [id,v,k] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(id,new T.Float32BufferAttribute(v,k));
 const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;mesh.name=label;group.add(mesh);return mesh;
}
function billboard(k,center,size,lines,side=0,ink='#e6e9ec',back='#20333e'){
 const [a,y,v]=center,[x,z]=at(a,v);
 const m=print(T,512,192,(g,w,h)=>{
  g.fillStyle=back;g.fillRect(0,0,w,h);
  for(const [i,txt]of lines.entries()){
   g.fillStyle=i===0?ink:'#c9d4d7';g.font=(i===0?'bold ':'')+(i===0?'53':'25')+'px Arial';
   g.fillText(txt,25,i===0?73:111+(i-1)*31,w-46);
  }
 });
 m.side=T.FrontSide;
 const p=new T.Mesh(new T.PlaneGeometry(...size),m);
 p.position.set(x,y,z);p.rotation.y=angle+side;k.group.add(p);
}
function tileFloor(){
 const c=document.createElement('canvas');c.width=896;c.height=672;
 const ctx=c.getContext('2d'),rand=stateNoise(7159),palette=[[92,91,80],[109,103,90],[125,105,86],[113,109,98],[98,102,97],[137,116,99],[118,112,103]];
 ctx.fillStyle='#898478';ctx.fillRect(0,0,c.width,c.height);
 for(let row=0;row<14;row++)for(let col=-1;col<12;col++){
  const x=col*82+(row%2)*41,y=row*48,base=palette[(rand()*palette.length)|0],j=rand()*9-3;
  ctx.fillStyle='rgb('+base.map(v=>Math.floor(v+j)).join(',')+')';ctx.fillRect(x+1.3,y+1.5,79.5,45);
  ctx.fillStyle='rgba(241,232,207,.19)';ctx.fillRect(x+2,y+2,77,1.6);
  ctx.fillStyle='rgba(56,45,35,.32)';ctx.fillRect(x+2,y+46,77,1.2);
 }
 for(let j=0;j<33591;j++){
  const a=rand();ctx.fillStyle=a<.54?'rgba(32,31,26,.091)':'rgba(193,183,159,.127)';
  ctx.fillRect(rand()*c.width,rand()*c.height,.3+1.4*rand(),.35+1.1*rand());
 }
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
 return new T.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.0019,roughness:.74});
}
function steelTexture(){
 const c=document.createElement('canvas');c.width=128;c.height=256;
 const ctx=c.getContext('2d'),rand=stateNoise(9039);ctx.fillStyle='#b2b5b2';ctx.fillRect(0,0,128,256);
 for(let i=0;i<3000;i++){
  const x=rand()*128,y=rand()*256;
  ctx.fillStyle=i%4?'rgba(48,52,48,.035)':'rgba(246,245,235,.061)';
  ctx.fillRect(x,y,.38+rand()*.64,4+rand()*109);
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return new T.MeshStandardMaterial({map,roughness:.39,metalness:.67,bumpMap:map,bumpScale:.0007});
}
export function makeStatePublicPlaza({quality='medium'}={}){
 const k=landmarkKit('State · two public thresholds',quality),{group,mat,box,rod,cyl,slab}=k;
 const rand=stateNoise(49039);
 const brick=masonry(T),weatherStone=masonry(T,{kind:'pave',w:1024,h:1024}),cement=masonry(T,{kind:'concrete',muted:true}),road=masonry(T,{kind:'road'});
 const clay=tileFloor();brick.color.setHex(0x99938b);weatherStone.color.setHex(0xb3b4b6);
 const trim=mat(0x4c4944,.71,.32),dark=mat(0x635850,.82,.08),stainless=steelTexture(),flashed=mat(0xc5c9c7,.35,.43),
  tile=mat(0xa5a6a0,.91),ambient=mat(0x9b9c96,.86),steps=mat(0x8e8e87,.92),white=mat(0xd0cebf,.88);
 const emissive=new T.MeshStandardMaterial({color:0xeaf2f4,emissive:0xdbedff,emissiveIntensity:2.62,roughness:.39});
 const green=new T.MeshStandardMaterial({color:0x5b9765,emissive:0x4cc366,emissiveIntensity:1.62,roughness:.4});
 const glass=new T.MeshPhysicalMaterial({color:0x8ea7a0,roughness:.17,metalness:.16,opacity:.33,transparent:true,depthWrite:false});
 const roomGrade=(a,v)=>oldHousePublicInteriorGrade(a,v);
 const hf=(x,z)=>statePublicGround(x,z);
 const os=(x,z)=>statePlazaGrade(x,z,'roads');
 const FP=(u,y,v)=>{const p=at(u,v);return [p[0],y,p[1]]};
 const B=(u,y,v,w,h,dep,m)=>(box(...FP(u,y,v),w,h,dep,m,angle));
 function rail(a,b,r,m){rod(FP(...a),FP(...b),r,m,9)}
 function pathWall([a,b],floorY,h,thick,m){
  const p=at(...a),q=at(...b),yaw=-Math.atan2(q[1]-p[1],q[0]-p[0]),n=Math.ceil(dist(p,q)/1.1);
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,c=along(p,q,t),d=along(a,b,t);
   box(c[0],floorY(...d)+h*.5,c[1],dist(p,q)/n+.004,h,thick,m,yaw);
  }
 }
 // A sky-lit public yard and material-specific ground, in the same
 // coordinates as the floor solver; no observer-dependent clipping.
 const far=[[-385,-338],[392,-338],[390,316],[-370,330]];
 meshGround(group,far,[STATE_PUBLIC_PLAZA,STATE_NORTH_FORECOURT],os,road,3.9,8.15,'State · graded asphalt');
 meshGround(group,STATE_PUBLIC_PLAZA,[STATE_PLAZA_BUILDING],hf,weatherStone,1.10,1.53,'State · graded granite plaza');
 meshGround(group,STATE_NORTH_FORECOURT,[],hf,cement,2.44,2.0,'28 State · forecourt outside');
 // Real small edge elements, not invisible wall volumes.
 const curb=mat(0x88847b,.91);
 for(const poly of [STATE_PUBLIC_PLAZA,STATE_NORTH_FORECOURT])for(const [j,a] of poly.entries()){
  const b=poly[(j+1)%poly.length],n=Math.ceil(dist(a,b)/.74),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  for(let i=0;i<n;i++){
   const [x,z]=along(a,b,(i+.5)/n);
   const open=Math.hypot(x+35.9,z+2.7)<2.65; if(open)continue;
   box(x,hf(x,z)-.043,z,dist(a,b)/n+.006,.094,.105,curb,yaw);
  }
 }
 const paint=mat(0xaca79d,.94),[a,b]=STATE_PLAZA_NORTH_CROSS;
 for(let i=0;i<16;i++){
  const [x,z]=along(a,b,(i+.5)/16);
  const y=os(x,z)+.006;
  if(insideStreetPolygon([x,z],STATE_PUBLIC_PLAZA))continue;
  box(x,y,z,2.36,.006,.42,paint,angle);
 }
 const yS=thresholds[1].level,s=STATE_HOUSE_SOUTH_DOOR;
 const strip=(p,mat0,y=.006)=>meshGround(group,p,[],(x,z)=>hf(x,z)+y,mat0,1.82,.65,'State · threshold apron');
 const apron=(u,v,w0,w1,l)=>[at(u-w0*.5,v),at(u+w0*.5,v),at(u+w1*.5,v+l),at(u-w1*.5,v+l)];
 strip(apron(0,0,1.58,1.96,-1.16),cement);
 strip(apron(s.u,s.v,2.71,4.12,1.78),cement);
 for(const [i,[u,v]] of [[-1.4,13.82],[3.01,12.32],[2.85,-1.6]].entries()){
  const [x,z]=at(u,v),h=hf(x,z);
  cyl(x,h+.50,z,.085,.135,.996,curb,10);cyl(x,h+1.01,z,.052,.085,.024,trim,10);
  if(i===0){cyl(x+.27,h+.185,z-.26,.028,.036,.37,trim,10);box(x+.27,h+.386,z-.26,.112,.077,.114,0x9a3c2e)}
 }
 const trail=mat(0x845147,.91),p2=mat(0x9f6754,.9);
 for(const [a,b] of [[[-34.1,1.52],[-3.4,-.92]],[[-3.4,-.92],[5.52,-1.40]],[[3.24,15.04],[6.84,14.39]],[[6.84,14.39],[13.29,9.13]]]){
  const l=dist(a,b),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]),v=[-(b[1]-a[1])/l,(b[0]-a[0])/l];
  for(let i=0,n=Math.ceil(l/.20);i<n;i++)for(const d of [-.058,.058]){
   const [x0,z0]=along(a,b,(i+.5+(d>0?.31:0))/n),x=x0+d*v[0],z=z0+d*v[1];
   box(x,hf(x,z)+.007,z,l/n-.009,.012,.109,i%7===3?p2:trail,yaw);
  }
 }
 const canyon=stateCanyon(k);
 const frontage=stateFrontage(k);
 const marker=[12.92,5.04],mY=hf(...marker);
 const brass=mat(0x796847,.62,.43),names=mat(0xa28d63,.68,.33);
 cyl(marker[0],mY+.011,marker[1],1.218,1.218,.012,brass,72);
 for(let ring=1;ring<7;ring++){
  const r=ring*.159,n=ring*11;
  for(let j=0;j<n;j++){
   const a=(j+.54*(ring%2))*Math.PI*2/n,r0=r+.037;
   box(marker[0]+r0*Math.sin(a),mY+.019,marker[1]+r0*Math.cos(a),6.283*r0/n*.91,.013,.141,j%5?0x605d59:0x70695d,a);
  }
 }
 for(let a=0;a<56;a++){
  const t=a*Math.PI/28,r=1.154;
  box(marker[0]+r*Math.sin(t),mY+.021,marker[1]+r*Math.cos(t),.025,.008,.018,names,t);
 }
 for(const [x,z,t] of [[7.42,9.82,.30],[12.9,-2.05,.13],[-25.0,15.85,1.24],[-35.22,10.89,-.16]])k.bench(x,hf(x,z),z,t);
 for(const [x,z] of [[5.96,12.35],[17.70,7.81],[-22.1,16.79],[-25.82,-.69]]){
  const h=hf(x,z),bronze=mat(0x544943,.94),green=[0x4e5a42,0x727b52,0x899366].map(c=>mat(c,.88));
  cyl(x,h+.224,z,.285,.260,.447,bronze,18);
  for(let j=0;j<21;j++){const y=rand()*.329,a=rand()*Math.PI*2,r=rand()*.27;
   cyl(x+Math.cos(a)*r,h+.427+y,z+Math.sin(a)*r,.015,.037,.121,green[j%3],7);
  }
 }
 const post0=mat(0x363d3b,.73,.2);
 for(const [x,z]of [[-26.68,-1.73],[-10.38,14.30],[5.72,13.92],[12.33,-1.24],[19.02,3.02],[-29.51,-12.31],[4.05,-12.63]]){
  const h=hf(x,z);k.lamp(x,h,z,3.70);
  cyl(x,h+.23,z,.10,.153,.46,post0,14);
 }
 for(const [x,z]of [[-35.7,-1.74],[18.98,-1.62],[-34.60,-10.0],[21.65,-16.8]]){
  const h=hf(x,z);
  cyl(x,h+1.93,z,.043,.088,3.85,post0,13);
  box(x-.102,h+3.38,z+.041,.211,.548,.210,post0);
  for(const [y,clr]of [[3.20,0x455f3c],[3.38,0x52462b],[3.56,0x953c2b]])cyl(x-.102,h+y,z+.151,.045,.046,.032,clr,14);
 }
 buildStateHouse(k,{physicalApproach:true,northLevel:0,southLevel:yS});
 // The two door cuts share a dry public room; stairs/portals are not drawn
 // behind an unfinished paid wall. Narrow sightlines retain depth and texture.
 const room=[at(-6.17,-.072),at(2.32,-.072),at(2.32,12.03),at(-6.17,12.03)];
 meshGround(group,room,[],(x,z)=>{const v=x*Math.sin(angle)+z*Math.cos(angle);return roomGrade(0,v)},clay,1.16,1.07,'State · public tiled fare hall floor');
 for(const w of STATE_PUBLIC_ROOM_BOUNDARIES)pathWall(w,roomGrade,2.44,.123,brick);
 for(const w of STATE_FARE_PRIVATE_MASONRY)pathWall(w,roomGrade,2.43,.142,brick);
 B(-2.57,1.33,6.49,5.50,2.25,.078,dark);
 for(const u of [-4.76,-3.37,-1.95,-.54])B(u,1.26,6.441,.017,2.33,.012,trim);
 const duct=mat(0x9a9b91,.65,.39);
 for(const u of [-4.05,-2.37])B(u,2.261,5.08,1.65,.234,2.81,duct);
 for(const u of [-4.05,-2.37])for(let j=0;j<11;j++)B(u,2.183,3.765+j*.018,1.31,.024,.009,trim);
 B(-1.02,1.89,6.407,1.26,.529,.068,trim);
 for(const [a,b]of [STATE_FARE_MOCKUP_GLASS.northWall,STATE_FARE_MOCKUP_GLASS.eastPartition]){
  pathWall([a,b],roomGrade,1.23,.048,glass);
  pathWall([a,b],(x,z)=>roomGrade(x,z)+1.22,.034,.062,stainless);
 }
 B(-1.91,2.557,6.02,8.69,.24,12.02,ambient);
 for(const v of [.94,2.97,4.96,7.03,9.01,10.70]){
  const u=v>=6?.98:-.08;
  B(u,2.358+roomGrade(u,v),v,.116,.043,1.26,emissive);
  B(u,2.416+roomGrade(u,v),v,.215,.091,1.39,tile);
  const light=new T.PointLight(0xfff5e6,v<=4?11.0:6.5,4.20,1.62);
  light.position.set(...FP(u,2.201+roomGrade(u,v),v));group.add(light);
 }
 for(const v of [1.63,4.03,6.90,9.30]){
  B(-1.96,2.405,v,8.5,.189,.18,ambient);
  B(-1.87,2.303,v+.18,8.08,.035,.08,trim);
 }
 for(const u of [-1.76,-1.42,-1.29])for(let j=0;j<2;j++){
  rail([u,2.23,1.0+j*4.92],[u,2.255,5.85+j*4.92],.017,j===0?trim:stainless);
  for(const v of [1.21,2.40,3.40,4.23,5.41])B(u,2.353,v+j*4.80,.045,.188,.053,dark);
 }
 for(const [i,[x,z]]of STATE_PLAZA_GATE_CENTERS.entries()){
  const u=x*Math.cos(angle)-z*Math.sin(angle),v=x*Math.sin(angle)+z*Math.cos(angle);
  const f=roomGrade(u,v),rim=mat(0x3d3c38,.65,.33);
   B(u,f+.445,v,.227,.878,.944,stainless);
  B(u,f+.902,v-.162,.236,.112,.581,flashed);
  for(const a of [-.114,.114]){
   B(u+a,f+.32,v,.007,.491,.83,trim);
   B(u+a,f+.865,v,.006,.013,.904,flashed);
  }
  B(u,f+.068,v,.241,.056,.958,trim);
  B(u,f+.969,v-.34,.219,.078,.248,dark);
  B(u,f+.813,v-.464,.138,.223,.019,rim);
  B(u,f+.733,v-.475,.049,.064,.018,green);
  B(u,f+1.038,v-.259,.154,.024,.128,0xa4bd8e);
  if(i<3)B(u+.25,f+.625,v,.30,.511,.028,glass);
   B(u,f+1.175,v+.42,.152,.229,.039,trim);
  B(u,f+1.20,v+.413,.164,.172,.023,trim);
  billboard(k,[u,f+1.20,v+.391],[.158,.161],['Tap','here'],Math.PI,'#f5f7f7','#316581');
 }
 billboard(k,[-1.08,1.88,6.353],[1.70,.42],['State','ORANGE LINE   •   BLUE LINE'],Math.PI);
 billboard(k,[1.19,2.12,8.52],[.94,.26],['Devonshire St','Street exit'],Math.PI,'#f6f4eb','#426256');
 billboard(k,[1.06,2.08,2.06],[.63,.27],['State St','Street exit'],0,'#f6f4eb','#496055');
 for(let i=0;i<23;i++){
  const u=-.65+2.35*rand(),v=rand()*10.94+.48;
  B(u,roomGrade(u,v)+.002,v,.015+rand()*.097,.003,.018+rand()*.042,i%7===0?steps:clay);
 }
 k.finish();
 return {root:group,update(environment){k.update(environment);canyon.update(environment);frontage.update(environment);const rain=environment.rain||0;road.roughness=.88-.28*rain;weatherStone.roughness=.87-.32*rain;},
  dispose(){disposeDistrict(group)}};
}
