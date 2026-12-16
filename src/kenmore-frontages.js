import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {makeKenmoreCirculation,KENMORE_ENTRANCES} from './kenmore-circulation.js';

const e=makeKenmoreCirculation();
const node=name=>e.nodes.get(KENMORE_ENTRANCES[name]).position;
const palette={stone:0xc9c2af,light:0xd8ccaf,joint:0xa4a097,roof:0x3e474e,frame:0x383b38,granite:0x8a795e,wood:0x39312a};
const rn=(a,b=0)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
function setModulation(mat,name,phase,skin){
 mat.customProgramCacheKey=()=>name;
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 finishWorld;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec4 facadeCoord=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      facadeCoord=instanceMatrix*facadeCoord;
    #endif
    finishWorld=(modelMatrix*facadeCoord).xyz;
  `);
  s.fragmentShader='varying vec3 finishWorld;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=finishWorld.xy;
   float n=.5+.5*sin(p.x*11.73+cos(p.y*4.1))*sin(p.y*8.31+sin(p.x*.87));
   float m=.5+.5*sin(p.x*.53+cos(p.y*.81))*cos(p.y*2.63+p.x*.19);
   float wear=smoothstep(.0,1.27,fract((p.y+${phase})*.316));
   ${skin}
   diffuseColor.rgb*=mix(.82,1.065,n*.29+m*.63)*mix(.88,1.,wear);`);
 };
 return mat;
}
function canvasSign(primary,secondary,width=1024){
 const c=document.createElement('canvas');c.width=width;c.height=256;
 const p=c.getContext('2d');p.clearRect(0,0,width,256);p.textAlign='center';p.textBaseline='middle';
 if(secondary){
  p.fillStyle='#2c7968';p.fillRect(0,4,width,133);p.fillStyle='#edebe2';p.fillRect(0,138,width,111);
  p.fillStyle='#faf8ed';p.font='bold 88px Arial';p.fillText(primary,width*.5,76);
  p.fillStyle='#243e36';p.font='bold 55px Arial';p.fillText(secondary,width*.5,190);
 }else{
  p.fillStyle='#b59a62';p.font='bold 57px Georgia';p.fontKerning='normal';p.fillText(primary,width*.5,136,width*.955);
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return tex;
}
export function makeKenmoreFrontages({quality='medium',groundY=.95,southFace=30.95,mouthWidth=2.68,mouthGroundY=1.25,mouthOpen=false,stairAt,streetLift,facadeAngle=-.014,includeNorth=false,includeSouthLift=false}={}){
 const K=landmarkKit('Kenmore locally built frontages',quality),{group,box,rod,cyl,slab,mat}=K;
 const [stairX]=stairAt??node('commonwealth'),[liftX,liftZ]=streetLift??node('southElevator');
 const brick=setModulation(mat(0x997c63,.9,.0),'kenmore brick','.64',`
  float row=floor(p.y/.071);
  float u=fract(p.x/.218+mod(row,2.)*.5),v=fract(p.y/.071);
  float mortar=min(smoothstep(.02,.046,min(u,1.-u)),smoothstep(.019,.073,min(v,1.-v)));
  float grain=fract(sin(dot(vec2(floor(p.x/.218+mod(row,2.)*.5),row),vec2(23.17,6.742)))*4358.54);
  diffuseColor.rgb*=mix(vec3(1.21,1.31,1.40),vec3(.83+grain*.26,.79+grain*.20,.74+grain*.20),mortar);
 `);
 const slate=setModulation(mat(palette.roof,.89,.0),'kenmore slate','.12',`
  float r=floor(p.y/.172);
  float j=min(fract(p.x/.31+mod(r,2.)*.5),1.-fract(p.x/.31+mod(r,2.)*.5));
  diffuseColor.rgb*=mix(.78,1.07,smoothstep(.01,.09,j));
 `);
 const stone=setModulation(mat(palette.stone,.92,.0),'kenmore stone','.91',`
  float d=sin(p.x*45.2+cos(p.y*5.81))*sin(p.y*73.1+sin(p.x*6.4));
  diffuseColor.rgb*=.975+d*.022;
 `);
 const glass=mat(0x526777,.25,.26),glass2=mat(0x666963,.32,.15);
 // Restrained off-axis sky/street tones; no fixed photo pasted into the glass.
 glass2.customProgramCacheKey=()=> 'Kenmore paired shop glazing';
 glass2.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 shopWorld;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   vec4 gPos=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    gPos=instanceMatrix*gPos;
   #endif
   shopWorld=(modelMatrix*gPos).xyz;`);
  s.fragmentShader='varying vec3 shopWorld;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 direction=normalize(cameraPosition-shopWorld);
   float reflectance=.13+pow(1.-abs(direction.z),2.)*.74;
   float horizon=smoothstep(.04,.51,shopWorld.y*.17-direction.y*.33);
   float seam=sin(shopWorld.x*1.34-direction.x*2.1+sin(shopWorld.x*.18));
   vec3 reflectColor=mix(vec3(.077,.102,.116),vec3(.20,.24,.26),horizon+seam*.095);
   vec3 warm=vec3(.188,.135,.074)*(.63+.17*cos(shopWorld.x*2.39));
   diffuseColor.rgb*=.52;
   diffuseColor.rgb=mix(diffuseColor.rgb+warm*.35,reflectColor,reflectance);`);
 };
 glass.emissive.setHex(0x1f354b);glass.emissiveIntensity=.21;
 glass2.emissive.setHex(0x846447);glass2.emissiveIntensity=.13;
 const clear=new T.MeshPhysicalMaterial({color:0x708d9b,roughness:.17,metalness:.22,opacity:.31,transparent:true,side:T.DoubleSide,depthWrite:false});
 const dark=mat(0x353b3d,.75,.13),bronze=mat(0x47413b,.46,.38),steel=mat(0xa79d86,.31,.61);
 const lint=mat(0xb7ad9b,.86,.02),basement=mat(0x56524b,.93,.0);
 const stairLights=new T.MeshStandardMaterial({color:0xd2bd89,emissive:0xc5a773,emissiveIntensity:.76,roughness:.5});
 const signTextures=[],signMats=[],signMeshes=[];
 const xf=(x,z=0)=>[x*Math.cos(facadeAngle)+z*Math.sin(facadeAngle),-x*Math.sin(facadeAngle)+z*Math.cos(facadeAngle)];
 const stripZ=southFace;
 const mouthHalf=mouthWidth*.5,entryStep=mouthGroundY-groundY;
 const G=(x,d=0)=>{const [X,Z]=xf(x,d);return [X,stripZ+Z]};
 function B(x,y,z,w,h,d,p,yaw=0){
  const [X,Z]=G(x,z);box(X,groundY+y,Z,w,h,d,p,facadeAngle+yaw);
 }
 function S(primary,secondary,x,y,d,w,h){
  if(typeof document==='undefined')return;
  const map=canvasSign(primary,secondary);signTextures.push(map);
  const material=new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false});
  signMats.push(material);
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
  const [X,Z]=G(x,d);mesh.position.set(X,groundY+y,Z);
  mesh.rotation.y=Math.PI+facadeAngle;
  mesh.name='Bay signage · '+primary;signMeshes.push(mesh);group.add(mesh);
 }
 function pane(x,y,z,w,h,seed){
  B(x,y,z+.08,w+.29,h+.22,.22,lint);
  B(x,y,z-.048,w+.088,h+.066,.074,palette.frame);
  B(x,y,z-.087,w,h,.014,seed>.83?glass2:glass);
  // Two slightly different curtain halves read through reflected sky rather than pasted white planes.
  for(const d of [-1,1])B(x+d*w*.36,y-.05,z-.096,w*(.095+seed*.061),h*.88,.007,seed>.86?0x8d8168:0x697881);
  B(x,y+.22,z-.11,w,.036,.037,0xcbc5b6);
  if(w>1.53)B(x,y,z-.11,.051,h,.044,0xa9a79a);
  B(x,y-h*.54-.10,z-.074,w+.46,.119,.41,stone);
 }
 function baluster(x,y,z,w){
  B(x,y-.40,z,w,.15,.54,stone);
  B(x,y+.37,z,w+.09,.12,.63,stone);
  const i=Math.round(w/.257);
  for(let j=0;j<i;j++){
   const [X,Z]=G(x-w*.5+(j+.5)*w/i,z);
   cyl(X,groundY+y-.133,Z,.041,.070,.347,stone,6);
   cyl(X,groundY+y+.136,Z,.070,.036,.247,stone,6);
  }
 }
 function bay(x,w,y0,y1,depth,kind){
  const n=5,front=(u)=>-depth*Math.sin(u*Math.PI), pts=[[x-w*.5,.24],...Array.from({length:n+1},(_,i)=>[x-w*.5+w*i/n,front(i/n)]),[x+w*.5,.24]].map(([v,z])=>G(v,z));
  slab(pts,groundY+y1,y1-y0,stone);
  for(const y of [y0+.16,y1+.03])slab(pts.map(([w,z])=>[w,z-.08]),groundY+y,.17,lint);
  for(const iy of [y0+1.39,y0+4.42,y0+7.45]) if(iy+.91<y1){
   for(let j=0;j<n;j++){
    const u=(j+.5)/n,phi=Math.atan2(front((j+1)/n)-front(j/n),w/n);
    B(x-w*.5+w*u,iy,front(u)-.058,w/n*.71,1.63,.11,glass, -phi);
    B(x-w*.5+w*u,iy+.22,front(u)-.122,w/n*.71,.053,.025,0xc9beab,-phi);
    if(j%2===0)B(x-w*.5+w*u,iy,front(u)-.125,.041,1.62,.03,0xb6ad9b,-phi);
   }
  }
  if(kind)baluster(x,y1+.42,-depth*.63,w*.78);
 }
 function canopy(x,y,z,w,d,rise,metal){
  const N=12;
  for(let i=0;i<N;i++){
   const u=-1+2*(i+.5)/N,a=(u*w)/2,dy=rise*Math.sqrt(Math.max(0,1-u*u)),ang=(rise*Math.PI/8)*Math.sign(u);
   B(x+a,y+dy,z-d*.5,w/N+.027,.057,d,metal,-ang*.01);
   B(x+a,y+dy-.11,z-d-.025,w/N+.023,.23,.049,metal);
  }
 }
 // Recessed station stair opening: front shell does not cap or change the existing stair.
 const wallX=stairX, west=-64,east=49,h0=4.83;
 const shops=[[-58,7.2],[-48.5,7.3],[-38,8.3],[-27,7.9],[-17,7.4],[-9.1,4.2],[8.6,6.1],[16.3,6],[24.6,6.45],[42.0,6.7]];
 const breaks=[...shops.map(([x,w])=>[x-w*.5+.11,x+w*.5-.11]),[wallX-mouthHalf,wallX+mouthHalf],[31.60,36.80]].sort((a,b)=>a[0]-b[0]);
 let prior=west;
 const pier=(a,b)=>{
  if(b-a<.01)return;
  B((a+b)*.5,.29,.17,b-a,.58,.63,palette.granite);
  for(let i=1;i<=7;i++)B((a+b)*.5,.287+i*.57,.28,b-a,.559,.62,stone);
 };
 for(const [a,b] of breaks){
  pier(prior,a);
  if(Math.abs((a+b)*.5-wallX)>.17){
   B((a+b)*.5,3.70,.20,b-a,.79,.60,stone);
   B((a+b)*.5,4.53,.23,b-a,.79,.65,stone);
  }
  prior=b;
 }
 pier(prior,east);
 for(const [a,b] of [[west,wallX-mouthHalf-.095],[wallX+mouthHalf+.095,east]]) B((a+b)*.5,2.36,6.02,b-a,4.72,10.8,basement);
 B(stairX,2.77+entryStep,1.47,mouthWidth+.07,.21,3.05,basement);
 B(stairX,4.66+entryStep,.25,mouthWidth,.62,.63,stone);
 // Face the far end of the scenic recessed threshold; the first 2.65 m
 // behind the entrance remain visually and geometrically open.
 if(!mouthOpen)B(stairX,1.44+entryStep,3.30,mouthWidth+.18,2.95,.18,basement);
 for(const side of [-1,1]){
  B(stairX+side*(mouthHalf+.109),1.36+entryStep,1.55,.22,2.73,3.17,basement);
  B(stairX+side*(mouthHalf-.022),1.36+entryStep,-.032,.101,2.72,.106,bronze);
 }
 canopy(stairX,2.54+entryStep,-.036,mouthWidth+.46,.70,.28,bronze);
 B(stairX,2.46+entryStep,-.765,mouthWidth+.41,.248,.093,bronze);
 S('KENMORE','↓ GREEN LINE · ALL TRAINS',stairX,2.48+entryStep,-.833,Math.min(2.47,mouthWidth-.064),.31);
 // Segmental transom instead of a square hole: an arched frame around
 // the hotel window above the station-specific hood.
 const A=46,clearSpan=mouthWidth-.16;
 for(let i=0;i<A;i++){
  const q=(i+.5)/A*2-1,x=stairX+q*clearSpan*.5;
  const top=3.76+entryStep+.58*Math.sqrt(Math.max(0,1-q*q));
  B(x,(top+2.82+entryStep)*.5,-.078,clearSpan/A+.008,top-2.82-entryStep,.059,glass);
  B(x,top,-.117,clearSpan/A+.012,.077,.114,bronze);
  B(x,top+.064,-.079,clearSpan/A+.017,.066,.101,lint);
 }
 B(stairX,3.64+entryStep,-.142,clearSpan+.061,.045,.045,0xa3a198);
 for(const dx of [-.57,.59])B(stairX+dx,3.55+entryStep,-.136,.041,1.27,.067,0x9d9a91);
 for(const d of [.55,1.46,2.39]){
  B(stairX,2.646+entryStep,d,.294,.018,.101,stairLights);
  B(stairX,2.662+entryStep,d,.338,.028,.122,dark);
 }

 // Formal hotel entry is a separate eastward pavilion, not the subway.
 const entry=34.2;
 B(entry,2.36,-.30,5.74,4.72,1.10,stone);
 pane(entry,2.59,-.91,3.94,4.31,.89);
 canopy(entry,2.91,-1,4.62,2.04,.47,dark);
 for(const q of [-2.03,2.03])B(entry+q,1.45,-2.91,.073,2.90,.073,steel);
 S('HOTEL COMMONWEALTH',null,entry,4.56,-.866,6.2,1.38);
 for(const q of [-2.82,2.82]){
  B(entry+q,2.95,-.976,.16,.41,.192,dark);
  B(entry+q,3.02,-1.082,.124,.277,.041,0x9e8c66);
 }
 // Selective deep glass storefronts: vestibule backing, sideless glare,
 // discontinuous lintels and muted inventory; no assumed current brand.
 for(const [x,w] of shops){
  B(x,1.53,.64,w-.20,2.91,.30,dark);
  B(x,1.56,.418,w-.24,2.53,.035,glass2);
  for(const side of [-1,1]){
   B(x+side*(w*.5-.106),1.57,.23,.114,2.98,.64,lint);
   B(x+side*(w*.5-.19),1.56,.334,.067,2.93,.070,bronze);
  }
  B(x,3.04,.18,w-.17,.104,.657,lint);
  B(x,.151,.15,w-.11,.157,.649,palette.granite);
  const open=rn(x)>.41;
  for(let i=0;i<Math.floor(w/.84);i++){
   const a=x-w*.5+.42+i*.84;
   B(a,1.53,.345,.052,2.78,.068,bronze);
   if(i%2&&!open){
    B(a+.29,.65,.333,.40,.61,.037,0x70706a);
    B(a+.29,2.34,.329,.51,.145,.032,0x999384);
   }
  }
  B(x,2.30,.312,w-.1,.049,.058,bronze);
  if(x<-34||x>12)canopy(x,2.94,-.31,w+.10,.78,.103,x<-44?mat(0x55433d,.91,0):dark);
 }
 // Three brick hotel stories, a light cream upper band, and dark mansards.
 B((west+east)*.5,11.05,6.0,east-west,12.39,11.88,brick);
 B((west+east)*.5,17.93,5.95,east-west,2.29,12.07,stone);
 for(const y of [4.93,8.12,11.09,14.19,16.87,19.08,19.27])B((west+east)*.5,y,-.12,east-west+.13,.147,.39,y===19.27?dark:stone);
 const yv=[6.57,9.68,12.74,15.78,18.16];
 const start=-61.85,step=3.16;
 for(let i=0;start+i*step<east-1.26;i++){
  const x=start+i*step;
  const bayXs=[-55.4,-42.8,-30.3,-17.69,-5.05,7.65,20.14,32.82,45.36];
  if(i%4===2){
   const px=bayXs[Math.floor(i/4)];bay(px,4.35,5.20,14.27,1.00,true);
   pane(px,16.40,-.67,2.25,2.86,rn(i));
   continue;
  }
  for(let j=0;j<yv.length;j++){
   const y=yv[j],p=rn(i,j);
   pane(x,y,0,1.24+p*.16,j===4?1.46:1.73,p);
   if(j<4)B(x,y-1.194,-.006,1.45,.59,.095,stone);
   if(i%4===0&&j!==4)for(let k=0;k<5;k++)B(x-1.27,y-1.04+k*.42,-.015,.255,.387,.243,lint);
  }
 }
 for(let x=west+.28;x<east;x+=.58)B(x,19.04,-.26,.16,.148,.16,0xbfb6a1);
 function roofSection(a,b){
  const x=(a+b)*.5,ww=b-a;B(x,20.51,2.12,ww,.104,4.97,slate,0);
  const strips=24;
  for(let i=0;i<strips;i++){
   const f=i/strips; B(x,19.18+4.28*f,.055+f*3.52,ww,4.28/strips+.04,.14,slate);
  }
  for(let q=a+.88;q<b-.8;q+=3.16){
   if(Math.abs(q-entry)<1.8)continue;
   B(q,20.48,.74,1.44,2.12,1.21,stone);
   pane(q,20.49,.066,.84,1.22,rn(q));
   const [X,Z]=G(q,.21);rod([X-.74,groundY+21.47,Z],[X,groundY+21.89,Z],.089,stone,6);
   rod([X,groundY+21.89,Z],[X+.74,groundY+21.47,Z],.089,stone,6);
  }
 }
 roofSection(west,east);
 for(const x of [entry-1.0,-2.43,-29.4]){
  // Steep mansard projection over major bay, slate panels with thin oxidized flashing.
  for(let i=0;i<16;i++){
   const v=i/16;B(x,20.32+4.57*v,-.42+v*2.43,5.83-v*2.13,.306,.19,slate);
  }
  B(x,24.94,2.89,3.6,.139,2.44,dark);
 }
 if(includeSouthLift){
  // Keep the elevator clear facing the street; neighboring stair is still open.
  const d=liftZ-stripZ+.15,cy=2.02,base=groundY;
  const ellipse=(a,h)=>G(liftX+1.46*Math.sin(a),d-.90*Math.cos(a)).flatMap((q,i)=>i===0?[q,h+groundY]:[q]);
  const segments=16;
  for(let j=0;j<segments;j++){
   const a=-1.53+3.06*j/segments,b=-1.53+3.06*(j+1)/segments;
   const u=ellipse(a,cy),v=ellipse(b,cy),w=Math.hypot(v[0]-u[0],v[2]-u[2]),yaw=Math.atan2(u[2]-v[2],v[0]-u[0]);
   // In the middle, a 2m opening so integration's functional door remains visible.
   if(j<3||j>=segments-3){
    box((u[0]+v[0])*.5,cy+groundY,(u[2]+v[2])*.5,w+.012,3.40,.049,clear,yaw);
    box((u[0]+v[0])*.5,groundY+.24,(u[2]+v[2])*.5,w+.024,.48,.084,palette.granite,yaw);
    box(u[0],groundY+2.10,u[2],.033,3.45,.050,bronze);
   }
   for(const y of [3.41,3.60,3.72,3.80])box((u[0]+v[0])*.5,groundY+y,(u[2]+v[2])*.5,w+.028,.079,.143,bronze,yaw);
  }
  const pts=[...Array.from({length:17},(_,i)=>{const p=ellipse(-1.57+i*Math.PI/16,4.02);return [p[0],p[2]]}),[liftX+1.50,liftZ+1.41],[liftX-1.50,liftZ+1.41]];
  slab(pts,base+3.87,.138,dark);
  for(const z of [.48,.71])B(liftX,3.47,d-z,2.22,.285,.085,bronze);
  B(liftX,2.78,d-.78,2.19,.803,.049,clear);
  S('KENMORE','♿ ALL TRAINS',liftX,2.66,d-1.198,2.00,.46);
 }
 if(includeNorth){
  const [nx,nz]=node('beacon');
  // Only low open stone parapets are authored here, never a freestanding canopy.
  for(const side of [-1,1]){
   box(nx+side*1.50,groundY+.52,nz+1.45,.226,.96,3.10,0x565d5d,-.035);
   box(nx+side*1.50,groundY+1.015,nz+1.45,.303,.132,3.14,0x656c68,-.035);
   rod([nx+side*1.30,groundY+.66,nz-.04],[nx+side*1.30,groundY+.35,nz+2.24],.025,steel,6);
  }
  box(nx,groundY+.52,nz+2.98,3.18,.96,.24,0x595d58);
  if(typeof document!=='undefined'){
   const map=canvasSign('KENMORE','↓ GREEN LINE · ALL TRAINS'),material=new T.MeshBasicMaterial({map,side:T.DoubleSide});
   const sign=new T.Mesh(new T.PlaneGeometry(2.37,.48),material);
   sign.position.set(nx,groundY+2.39,nz+2.98);sign.rotation.y=Math.PI;signTextures.push(map);signMats.push(material);
   group.add(sign);signMeshes.push(sign);
  }
  for(const side of [-1,1])rod([nx+side*1.08,groundY+1.02,nz+2.98],[nx+side*1.08,groundY+2.65,nz+2.98],.025,steel,6);
 }
 K.finish();
 return {root:group, update({night=0}={}){glass.emissiveIntensity=.16+.24*night;glass2.emissiveIntensity=.11+.48*night;}, dispose(){
  for(const m of signMeshes)m.removeFromParent(),m.geometry.dispose();
  for(const a of [...signTextures,...signMats])a.dispose();clear.dispose();stairLights.dispose();disposeDistrict(group);
 }};
}
