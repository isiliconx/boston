import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';

// Photo-matched main railroad headhouse, not a survey or the separate
// subway pyramid. MassDOT SSX historic resources report, p. 26: curved
// five-bay front, rock-faced lower granite, dressed upper Ionic, three
// real round arches, pediment and an eagle-crowned clock.
export const SOUTH_MAIN_OPENING=Object.freeze({x:0,z:0,half:1.38,clearHeight:2.82});
const archCenters=[-6.25,0,6.25],halfArch=2.40,spring=3.65,archTop=spring+halfArch;
const facadeZ=x=>Math.abs(x)<=14? .0116*x*x:2.274+.225*(Math.abs(x)-14);
const slope=x=>Math.abs(x)<=14?.0232*x:Math.sign(x)*.225;
const LERP=(a,b,t)=>a+(b-a)*t;
function stoneMap(rgb,{broken=false,columns=false}={}){
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.88,bumpScale:broken?.038:.015});
 if(typeof document==='undefined'){m.color.setRGB(...rgb.map(x=>x/255),T.SRGBColorSpace);return m;}
 const w=1024,h=512,c=document.createElement('canvas'),b=document.createElement('canvas');
 c.width=b.width=w;c.height=b.height=h;const g=c.getContext('2d'),q=b.getContext('2d'),a=g.createImageData(w,h),n=q.createImageData(w,h);
 const r=stateNoise(broken?7899:774);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,u=x/w,v=y/h;
  const gr=(r()-.5)*(broken?35:22)+(r()<.032?-14:0);
  const row=Math.floor(v*6),uu=(u+(row%2)*.169)*3,vv=v*6;
  const dx=uu-Math.floor(uu),dy=vv-row;
  const stoneShade=Math.sin((Math.floor(uu+.002)%3)*12.17+row*75.69)*5.7;
  const streak=Math.sin(3.14159*(u*6+v*.35))*Math.sin(v*3.14159)*2+
   (Math.cos(u*Math.PI*2*8+.2*Math.sin(v*12.57))+.71*Math.cos(v*Math.PI*2*3))*1.85;
  const joint=columns?0: Math.min(dx,1-dx)<.006||Math.min(dy,1-dy)<.019?1:0;
  const ledge=columns?0: dy<.044&&dy>.019?7:0;
  for(let j=0;j<3;j++){
   a.data[i+j]=rgb[j]+gr+streak+stoneShade-joint*27+ledge;
   n.data[i+j]=134+gr*.91-joint*40+ledge*1.1;
  }
  a.data[i+3]=n.data[i+3]=255;
 }
 g.putImageData(a,0,0);q.putImageData(n,0,0);
 m.map=mapped(T,c);m.bumpMap=mapped(T,b,{color:false});return m;
}

export function makeSouthTerminalFacade({quality='medium'}={}){
 const k=landmarkKit('South Station · Railroad Headhouse',quality),{group,mat,box,cyl,rod}=k,rng=stateNoise(7764);
 const stone=stoneMap([163,148,138]),rock=stoneMap([155,141,126],{broken:true}),mold=stoneMap([174,162,151],{columns:true});
 const edge=stoneMap([127,113,103],{columns:true}),trim=stoneMap([158,144,132],{columns:true});
 const bronze=mat(0x394547,.58,.35),iron=mat(0x353c3b,.43,.52),dark=mat(0x202321,.89,.03),warm=mat(0xa19271,.85);
 const canvasRed=new T.MeshStandardMaterial({color:0x8b2a29,roughness:.91,side:T.DoubleSide});
 const redHem=mat(0x61201d,.98),metal=mat(0x2b3b46,.51,.57);
 const windowGlass=[0x698186,0x77898d,0x475b5e,0x5e7175,0x748482,0x577674].map(x=>mat(x,.23,.36));
 const towerGlass=[0x436e96,0x4b799d,0x658cab,0x537f9d,0x547582,0x698ca9].map(x=>mat(x,.16,.41));
 const towerWindows=[0x23323e,0x263d50,0x304c67,0x3c5971,0xb29c78,0x758da7,0x515d6a].map((emissive,i)=>new T.MeshStandardMaterial({color:0x334b61,roughness:.46,metalness:.26,emissive,emissiveIntensity:0,envMapIntensity:.61-(i%3)*.065}));
 const glows=[0xffe9bb,0xffdeb3,0xd9e6e1].map(x=>new T.MeshStandardMaterial({color:x,roughness:.67,emissive:x,emissiveIntensity:.055}));
 const pools=[];
 function placeLit(x,y,z,energy,color=0xffd0a3,r=16){
  const q=new T.PointLight(color,0,r,1.67);
  q.position.set(x,y,z);q.name='South Station · façade fixture glow';group.add(q);pools.push({q,energy});
 }
 for(const x of [-13.6,-6.23,0,6.22,13.57])placeLit(x,1.96,facadeZ(x)-2.52,11.2,0xffd9a7,9.28);
 for(const [x,energy]of [[-15.2,12.7],[0,15.1],[15.2,12.5]])placeLit(x,6.05,facadeZ(x)-2.13,energy,0xffd5a1,15.4);
 placeLit(.10,18.15,facadeZ(0)-4.81,14.1,0xffdeb0,14.3);
 const arrays=new Map();
 function quad(m,A,B,C,D){
  let arr=arrays.get(m);if(!arr)arrays.set(m,arr=[[],[]]);
  for(const p of [A,C,B,C,D,B]){
   arr[0].push(...p);
   arr[1].push((p[0]+.71*p[2])*.65,p[1]*.342);
  }
 }
 function face(m,pts,dz=0){const p=pts.map(([x,y])=>[x,y,facadeZ(x)+dz]);quad(m,...p);}
 function planeWall(m,x1,x2,y1,y2,dz=0){
  const n=Math.max(1,Math.ceil((x2-x1)/1.8));
  for(let i=0;i<n;i++){
   const a=LERP(x1,x2,i/n),b=LERP(x1,x2,(i+1)/n);
   face(m,[[a,y1],[b,y1],[a,y2],[b,y2]],dz);
  }
 }
 function planBox(m,x,y,depth,w,h,d){
  box(x,y,facadeZ(x)+depth,w,h,d,m,-Math.atan(slope(x)));
 }
 function bands(x1,x2,y,h,d,m){
  const n=Math.ceil((x2-x1)/1.5);
  for(let i=0;i<n;i++){
   const a=LERP(x1,x2,i/n),b=LERP(x1,x2,(i+1)/n);
   face(m,[[a,y-h/2],[b,y-h/2],[a,y+h/2],[b,y+h/2]],-d);
   quad(m,[a,y+h/2,facadeZ(a)-d],[b,y+h/2,facadeZ(b)-d],
    [a,y+h/2,facadeZ(a)+.2],[b,y+h/2,facadeZ(b)+.2]);
   quad(m,[b,y-h/2,facadeZ(b)-d],[a,y-h/2,facadeZ(a)-d],
    [b,y-h/2,facadeZ(b)+.11],[a,y-h/2,facadeZ(a)+.11]);
  }
 }
 function window(x,y,w,h,i,{large=false}={}){
  planBox(edge,x,y,.104,w+.27,h+.22,.027);
  planBox(windowGlass[i%windowGlass.length],x,y,.076,w,h,.020);
  if(i%7===3)planBox(glows[i%3],x,y-.38,.063,w*.82,h*.35,.021);
  for(const s of [-1,1]){
   planBox(bronze,x+s*(w*.5-.021),y,.036,.073,h+.02,.066);
   planBox(bronze,x,y+s*(h*.5-.021),.036,w,.077,.066);
  }
  planBox(bronze,x,y+h*.175,.025,w,.063,.072);
  if(large)planBox(bronze,x,y,.015,.071,h,.078);
  planBox(mold,x,y-h*.5-.10,-.055,w+.31,.105,.23);
  if(i%5===1)planBox(iron,x+w*.21,y-h*.31,.022,w*.29,.027,.075);
 }
 function windowWall(x1,x2,y1,y2,x,y,w,h,i,opts){
  const l=x-w/2-.12,r=x+w/2+.12,low=y-h/2-.115,high=y+h/2+.105;
  const m=y2<=6.60?rock:stone;
  planeWall(m,x1,l,y1,y2);planeWall(m,r,x2,y1,y2);
  planeWall(m,l,r,y1,low);planeWall(m,l,r,high,y2);
  // Return and dark weathered window jambs hide daylight gaps at glancing angles.
  for(const X of [l,r]){
   const Z=facadeZ(X);
   quad(edge,[X,low,Z],[X,low,Z+.21],[X,high,Z],[X,high,Z+.21]);
   quad(edge,[X,low,Z+.21],[X,low,Z],[X,high,Z+.21],[X,high,Z]);
  }
  planBox(edge,x,y,.129,w+.275,h+.24,.068);
  window(x,y,w,h,i,opts);
 }
 // Flanking stationary granite panels. Every opening has proud
 // front jambs and true shadow depth rather than painted black.
 for(const side of [-1,1]){
  const p=(a,b)=>side>0?[a,b]:[-b,-a];
  const count=8;
  for(let j=0;j<count;j++){
   const left=9.45+j*2.89,right=left+2.89;
   const [a,b]=p(left,right),x=(a+b)/2;
   const varied=j<2||j>5;
   windowWall(a,b,.35,2.93,x,1.65,varied?1.38:1.52,1.63,j+side+7,{large:j===0||j===7});
   windowWall(a,b,2.93,6.55,x,4.54,varied?1.43:1.69,1.82,j*4+10,{large:j===0});
   for(let level=0;level<3;level++){
    const ymin=6.56+level*2.64;
    windowWall(a,b,ymin,ymin+2.64,x,ymin+1.28,j<4?1.64:1.71,1.90,j*12+level+4+side,{large:varied});
   }
   if(j===1||j===2||j===5||j===6||j===7){
    const Y=2.88,W=1.62+(j===5?.22:0),a=x-W/2,b=x+W/2;
    quad(canvasRed,[a,Y-.38,facadeZ(a)-.75],[b,Y-.38,facadeZ(b)-.75],
     [a,Y+.17,facadeZ(a)-.05],[b,Y+.17,facadeZ(b)-.05]);
    planBox(redHem,x,Y-.39,-.726,W+.025,.12,.039);
    for(const q of [-W*.5,W*.5]){
     const s=x+q;
     rod([s,Y+.135,facadeZ(s)-.065],[s,Y-.38,facadeZ(s)-.740],.013,iron,6);
    }
   }
  }
  const [a,b]=p(8.65,9.45);planeWall(rock,a,b,.35,6.56);
  for(const [x,w] of [[9.62,.87],[19.87,1.19],[31.74,.95]]){
   planBox(stone,side*x,9.16,-.13,w,14.92,.55);
   for(const [y,d,h] of [[6.73,.24,.27],[13.77,.31,.22],[14.07,.40,.21],[15.35,.27,.82],[16.39,.31,.32]])
    planBox(mold,side*x,y,-d,w+.26,h,.52);
  }
 }
 // Local concave silhouette in the header is kept clear of the NPC and
 // avatar floor. The other two arch banks use glazed screens at z +0.64.
 let v=-8.65;
 for(const x of archCenters){
  const lo=x-halfArch,hi=x+halfArch;
  planeWall(rock,v,lo,.35,6.56);v=hi;
  for(let j=0;j<32;j++){
   const a=lo+j*(hi-lo)/32,b=a+(hi-lo)/32;
   const y=u=>spring+Math.sqrt(Math.max(0,halfArch*halfArch-(u-x)**2));
   face(rock,[[a,y(a)],[b,y(b)],[a,6.57],[b,6.57]]);
   const p1=[a,y(a),facadeZ(a)-.10],p2=[b,y(b),facadeZ(b)-.10];
   quad(edge,p2,p1,[b,y(b),facadeZ(b)+.72],[a,y(a),facadeZ(a)+.72]);
  }
  for(let j=0;j<17;j++){
   const a=j*Math.PI/17+.006,b=(j+1)*Math.PI/17-.006;
   const p=(q,r,z)=>[x+r*Math.cos(q),spring+r*Math.sin(q),facadeZ(x+r*Math.cos(q))+z];
   quad(j===8?mold:trim,p(b,halfArch,-.105),p(a,halfArch,-.105),
    p(b,halfArch+.40,-.181),p(a,halfArch+.40,-.181));
  }
  for(const s of [-1,1]){
   const d=x+s*(halfArch+.105);
   const xj=x+s*(halfArch-.013),z=facadeZ(xj);
   quad(edge,[xj,.029,z-.118],[xj,.029,z+.673],[xj,spring,z-.118],[xj,spring,z+.673]);
   quad(edge,[xj,.029,z+.673],[xj,.029,z-.118],[xj,spring,z+.673],[xj,spring,z-.118]);
   planBox(dark,xj,.795,.464,.049,1.518,.235);
   planBox(trim,d,1.93,-.069,.312,3.90,.279);
   planBox(mold,d,3.622,-.165,.403,.171,.363);
   planBox(edge,d,.304,-.082,.347,.166,.36);
  }
  const Z=.52;
  for(let j=0;j<24;j++){
   const a=lo+.03+j*(hi-lo-.06)/24,b=a+(hi-lo-.06)/24;
   const y=u=>spring+Math.sqrt(Math.max(0,(halfArch-.03)**2-(u-x)**2));
   face(windowGlass[(Math.round(j/6)+3)%6],[[a,3.16],[b,3.16],[a,y(a)],[b,y(b)]],Z);
  }
  for(const dx of [-1.48,-.69,0,.69,1.48]){
   const yy=spring+Math.sqrt(halfArch*halfArch-dx*dx)-.063;
   planBox(iron,x+dx,(yy+3.15)*.5,Z-.026,.078,yy-3.15,.083);
  }
  for(const y of [3.13,3.55,4.77])planBox(iron,x,y,Z-.030,y===4.77?4.13:4.79,.091,.107);
  if(x===0){
   for(const side of [-1,1]){
    const u=side*1.891;
    planBox(windowGlass[side+1],u,1.412,Z,1.013,2.784,.059);
    planBox(bronze,u,2.827,Z-.037,1.026,.086,.092);
    planBox(windowGlass[side+2],u,2.99,Z,1.016,.250,.05);
    planBox(bronze,side*1.424,1.41,Z-.061,.082,2.82,.112);
    planBox(iron,u,1.13,Z-.047,.98,.06,.089);
   }
   planBox(iron,0,2.930,Z-.052,2.87,.217,.19);
   planBox(warm,0,3.115,Z+.075,2.83,.188,.06);
  }else{
   planBox(windowGlass[x>0?1:4],x,1.57,Z,4.63,3.11,.047);
   for(const dx of [-2.30,-1.44,-.74,0,.74,1.44,2.30])planBox(iron,x+dx,1.57,Z-.047,.070,3.11,.099);
   for(const y of [.12,1.12,2.50,2.97])planBox(iron,x,y,Z-.049,4.67,.075,.096);
   for(const d of [-.30,.30])planBox(bronze,x+d,1.04,Z-.115,.045,.13,.073);
  }
 }
 for(const [y,h,d] of [[.19,.37,.125],[6.57,.14,.21],[6.76,.18,.23],[6.96,.17,.155],
  [14.47,.15,.38],[14.72,.24,.55],[14.98,.22,.51],[15.17,.075,.60],[15.49,.48,.39],[16.10,.28,.41]]){
  if(y<.5){for(const [a,b] of [[-32.56,-8.65],[8.65,32.56]])bands(a,b,y,h,d,mold);}
  else bands(-32.56,32.56,y,h,d,(y>15&&y<15.7)?stone:mold);
 }
 const middleEdges=[-9.45,-7.35,-4.40,-1.43,1.43,4.40,7.35,9.45];
 for(let j=1;j<middleEdges.length;j++){
  const a=middleEdges[j-1],b=middleEdges[j],x=(a+b)/2;
  for(let i=0;i<3;i++){
   const y0=7.02+i*2.43;
   windowWall(a,b,y0,y0+2.43,x,y0+1.14,Math.min(.63*(b-a),1.55),1.64,j+i*7,{large:j%2===0});
  }
  planeWall(stone,a,b,14.30,14.60);
 }
 // Ionic capitals use layered pieces and paired volutes. Six flanking
 // groups are deliberately not a generic straight colonnade.
 const colX=[-16.97,-14.35,-11.89,-7.62,-5.42,-3.11,3.11,5.42,7.62,11.89,14.35,16.97];
 const radial=quality==='low'?14:24;
 for(const x of colX){
  const z=facadeZ(x)-(.46+(Math.abs(x)<4?.26:0));
  for(const [y,r,h] of [[7.10,.51,.25],[7.285,.47,.12],[7.405,.414,.10],[13.60,.43,.12],[13.92,.47,.20],[14.12,.53,.122]])
   cyl(x,y,z,r,r*1.012,h,mold,radial);
  cyl(x,10.54,z,.324,.405,6.14,trim,radial);
  for(let i=0;i<14;i++){
   const a=Math.PI*(i/13+1);
   const v=Math.cos(a),w=Math.sin(a);
   rod([x+v*.403,7.43,z+w*.403],[x+v*.322,13.59,z+w*.322],.012,edge,6);
  }
  planBox(mold,x,7.03,-.45,.98,.21,.86);
  for(const s of [-1,1]){
   const xx=x+s*.355,y=13.83,rz=z-.33;
   let prev;
   for(let j=0;j<=19;j++){
    const a=j/19*Math.PI*3.2,r=.150*(1-j/26),Q=[xx+Math.cos(a)*r*s,y+Math.sin(a)*r,rz-.013*j/19];
    if(prev)rod(prev,Q,.017,mold,6);prev=Q;
   }
  }
 }
 // Cornice with delicate tooth/course relief and built pedestal.
 for(let x=-31.51;x<32;x+=.38)planBox(edge,x,14.60,-.38,.109,.092,.187);
 for(let x=-25.43;x<26;x+=.277){
  if(Math.abs(x)<6.45)continue;
  const z=facadeZ(x)+.11;
  for(const [y,rt,rb,h] of [[16.26,.070,.115,.13],[16.438,.100,.064,.221],[16.585,.057,.099,.112],[16.694,.089,.052,.108]])
   cyl(x,y,z,rt,rb,h,mold,8);
 }
 for(const [a,b] of [[-32.55,-6.26],[6.26,32.55]])bands(a,b,16.79,.16,-.07,mold);
 for(const x of [-31.57,-21.3,-9.09,9.09,21.3,31.57]){
  planBox(stone,x,16.73,.145,.91,1.10,.707);
  planBox(mold,x,17.25,.11,1.08,.20,.861);
 }
 // Portico cornice and the stone triangle bearing the terminal name.
 for(const s of [-1,1]){
  const x=s*5.24,zz=facadeZ(x)-.63;
  rod([0,16.11,-.89],[x,14.98,zz],.125,mold,10);
  rod([0,15.87,-.82],[x,14.60,zz],.052,edge,10);
  for(let i=0;i<13;i++){
   const A=i/13,B=(i+1)/13,a=x*A,b=x*B;
   const z1=LERP(-.75,zz,A),z2=LERP(-.75,zz,B);
   quad(stone,...(s>0?[[a,15.05,z1],[b,15.05,z2],[a,LERP(16.03,15.05,A),z1],[b,LERP(16.03,15.05,B),z2]]:
    [[b,15.05,z2],[a,15.05,z1],[b,LERP(16.03,15.05,B),z2],[a,LERP(16.03,15.05,A),z1]]));
  }
 }
 if(typeof document!=='undefined'){
  const lettering=print(T,768,120,(g,w,h)=>{
   g.clearRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';g.font='bold 64px Georgia';
   g.fillStyle='#ccc0b2';g.fillText('S O U T H    S T A T I O N',w/2,h*.52,w*.97);
   g.fillStyle='#63564c';g.fillText('S O U T H    S T A T I O N',w/2,h*.50,w*.97);
  });
  const label=new T.Mesh(new T.PlaneGeometry(4.75,.43),lettering);label.rotation.y=Math.PI;label.position.set(0,14.40,-.619);group.add(label);
 }

 // Stone crest, stepped pilasters, octagonal cap and layered clock dial.
 const crestOutline=[[-4.82,16.25],[-4.16,16.64],[-3.45,17.10],[-3.21,18.69],[-3.02,19.03],[-2.45,19.14],[-1.78,19.54],[-1.05,19.91],
  [0,20.03],[1.05,19.91],[1.78,19.54],[2.45,19.14],[3.02,19.03],[3.21,18.69],[3.45,17.10],[4.16,16.64],[4.82,16.25]];
 const shape=new T.Shape();shape.moveTo(...crestOutline[0]);for(const a of crestOutline.slice(1))shape.lineTo(...a);shape.lineTo(4.82,15.97);shape.lineTo(-4.82,15.97);shape.closePath();
 const relief=new T.ExtrudeGeometry(shape,{depth:.78,bevelEnabled:true,bevelThickness:.066,bevelSize:.065,bevelSegments:2,steps:1});
 const reliefUv=relief.attributes.uv;for(let i=0;i<reliefUv.count;i++)reliefUv.setXY(i,reliefUv.getX(i)*.53,reliefUv.getY(i)*.34);
 const cap=new T.Mesh(relief,stone);cap.position.z=-.60;group.add(cap);
 for(const s of [-1,1]){
  box(s*2.44,17.86,-.674,.61,2.45,.31,trim);
  box(s*2.44,18.98,-.768,.84,.19,.35,mold);
  box(s*2.44,16.80,-.753,.81,.16,.33,mold);
  for(let j=0;j<7;j++)box(s*2.44,17.28+j*.211,-.848,.237,.077,.029,edge);
 }
 let last=[];
 for(let j=0;j<=96;j++){
  const a=j*Math.PI/48,x=Math.cos(a),y=Math.sin(a),Q=[[x*1.428,18.33+y*1.428,-.818],[x*1.215,18.33+y*1.215,-.909]];
  if(last.length)for(let i=0;i<2;i++)rod(last[i],Q[i],i===0?.103:.067,i?iron:mold,7);
  last=Q;
 }
 const dialColor=new T.MeshStandardMaterial({color:0xd9d1bc,roughness:.57,emissive:0xf2da96,emissiveIntensity:.029});
 const dial=new T.Mesh(new T.CircleGeometry(1.143,80),dialColor);dial.rotation.y=Math.PI;dial.position.set(0,18.33,-.949);group.add(dial);
 if(typeof document!=='undefined'){
  const dialPrint=print(T,512,512,(g,w,h)=>{
   const d=w*.5;g.translate(d,d);g.fillStyle='#272e2d';g.font='bold 33px Georgia';g.textAlign='center';g.textBaseline='middle';
   const roman=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
   for(let i=0;i<60;i++){
    const a=i*Math.PI/30,r=i%5===0?212:225,x=Math.sin(a),y=-Math.cos(a);
    g.lineWidth=i%5===0?5:2;g.strokeStyle='#303534';g.beginPath();g.moveTo(x*r,y*r);g.lineTo(x*235,y*235);g.stroke();
    if(i%5===0)g.fillText(roman[i/5],x*176,y*176);
   }
   for(const [d,l,w] of [[54,125,13],[302,178,10]]){
    const a=d*Math.PI/180,x=Math.sin(a),y=-Math.cos(a);
    g.strokeStyle='#253031';g.lineCap='round';g.lineWidth=w;g.beginPath();g.moveTo(-x*32,-y*32);g.lineTo(x*l,y*l);g.stroke();
   }
   g.beginPath();g.arc(0,0,13,0,Math.PI*2);g.fill();
  });
  const numeral=new T.Mesh(new T.PlaneGeometry(2.28,2.28),dialPrint);
  numeral.rotation.y=Math.PI;numeral.position.set(0,18.33,-.954);group.add(numeral);
 }
 // The eagle is stone, not a flat asset: tucked tail, slipped head and
 // raised partially spread wings with layered, individually tapered quills.
 function ellipsoid(x,y,z,sx,sy,sz,m,rz=0){
  const v=new T.Mesh(new T.SphereGeometry(1,12,9),m);v.position.set(x,y,z);v.scale.set(sx,sy,sz);v.rotation.z=rz;group.add(v);
 }
 box(0,20.08,-.374,1.36,.20,.91,mold);
 ellipsoid(0,20.46,-.55,.35,.45,.31,trim,-.13);
 ellipsoid(-.081,20.87,-.68,.222,.255,.191,mold,.25);
 ellipsoid(-.256,20.881,-.78,.147,.076,.104,trim,.20);
 ellipsoid(-.339,20.818,-.831,.070,.079,.075,edge,-.49);
 ellipsoid(-.178,20.927,-.829,.029,.024,.017,edge);
 for(const s of [-1,1]){
  ellipsoid(s*.36,20.53,-.371,.25,.19,.14,trim,s*.32);
  for(let j=0;j<11;j++){
   const x=s*(.24+j*.066),y=20.43+j*.058;
   ellipsoid(x,y,-.397+j*.018,.090,.29-j*.012,.066,j%3===1?edge:mold,-s*(.68+j*.014));
  }
  for(let j=0;j<3;j++)rod([s*.134,20.23,-.55],[s*(.105+j*.054),20.185,-.747],.031,trim,7);
 }
 for(let j=-2;j<=2;j++)ellipsoid(j*.057,20.23,-.301,.071,.23,.049,trim,-j*.11);
 // Modern glazed addition treated as the own setback volume, not a
 // blue roof painted on the 1899 masonry. Curved corners and spandrels.
 const towerH=202.8,towerBase=15.96;
 const towerRing=(scale=1,ox=0,oz=0)=>[[-16,0],[-14,-5],[-10,-7.1],[10,-7.1],[14,-5],[16,0],[16,18],[12,23],[-12,23],[-16,18]].map(([x,z])=>[x*scale+ox,z*scale+oz+21.75]);
 const towerLevels=quality==='low'?21:48;
 function nightTowerCategory(j,i,n,q){
  const warmer=j%12===6||j%12===7,otherwise=(Math.sin(j*.19+i*.70+n*.41)+1)*.5;
  if(q<.23)return -1;
  if(warmer&&q>.68&&otherwise>.31)return 4;
  if(q>.56)return Math.min(3,Math.floor(otherwise*4));
  return q>.44?5:6;
 }
 for(let j=0;j<towerLevels;j++){
  const h=(towerH-towerBase)/towerLevels,y=towerBase+j*h;
  const S=y<44?.95:y<127?.87:.79,ring=towerRing(S,y<44?-.15:y<127?.19:.75,y<44?0:y<127?1.4:3);
  for(let i=0;i<ring.length;i++){
   const A=ring[i],B=ring[(i+1)%ring.length],dst=Math.hypot(B[0]-A[0],B[1]-A[1]),seg=Math.ceil(dst/1.36);
   for(let n=0;n<seg;n++){
    const u=n/seg,v=(n+1)/seg,ax=LERP(A[0],B[0],u),az=LERP(A[1],B[1],u),bx=LERP(A[0],B[0],v),bz=LERP(A[1],B[1],v);
    const q=rng(),off=(j%11===6||j===2)?.39:.115,windows=nightTowerCategory(j,i,n,q);
    const glass=windows<0?towerGlass[Math.floor(q*towerGlass.length)]:towerWindows[windows];
    quad(glass,[ax,y+.227,az],[bx,y+.227,bz],[ax,y+h-.237,az],[bx,y+h-.237,bz]);
    // Subtle interior troughs and half-open blinds; using a material key
    // avoids multiplying the number of draw calls per visible pane.
    if(q<off&&quality!=='low'&&j<35){
     const t=.118,p=.84,px=LERP(ax,bx,t),pz=LERP(az,bz,t),qx=LERP(ax,bx,p),qz=LERP(az,bz,p);
     const dx=(bz-az)/dst*.008,dz=-(bx-ax)/dst*.008,V=y+h*.57;
     quad(towerWindows[j%12===6?4:5],[px+dx,V,pz+dz],[qx+dx,V,qz+dz],[px+dx,V+.076,pz+dz],[qx+dx,V+.076,qz+dz]);
    }
    quad(metal,[ax,y+h-.238,az],[bx,y+h-.238,bz],[ax,y+h+.226,az],[bx,y+h+.226,bz]);
    rod([ax,y+.242,az],[ax,y+h-.238,az],.020,metal,5);
    if(quality!=='low'&&j<23&&rng()>.944)rod([ax*.88+bx*.12,y+h*.61,az*.88+bz*.12-.011],[ax*.12+bx*.88,y+h*.61,az*.12+bz*.88-.011],.024,glows[(j+i)%3],5);
   }
  }
 }
 // Low deck hides the wall crown without occupying the open concourse.
 for(let i=0;i<45;i++){
  const a=-32.55+i*65.1/45,b=a+65.1/45,za=facadeZ(a)+.24,zb=facadeZ(b)+.24;
  quad(edge,[b,16.08,zb],[a,16.08,za],[b,16.08,18],[a,16.08,18]);
  quad(stone,[a,15.15,za],[b,15.15,zb],[a,16.08,za],[b,16.08,zb]);
 }
 for(const [x,z,h] of [[11.3,9.3,1.34],[-13.2,14.1,2.02],[19.1,8.1,1.05]])
  box(x,16.52+h*.5,z,3.1,h,2.1,stone);
 for(const [m,[vert,uv]] of arrays){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vert,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const a=new T.Mesh(g,m);a.castShadow=true;a.receiveShadow=true;group.add(a);
 }
 k.finish();
 return {root:group,update(night=0){
  dialColor.emissiveIntensity=.029+night*.42;
  for(const l of glows)l.emissiveIntensity=.055+night*.83;
  for(const [i,l]of towerWindows.entries())l.emissiveIntensity=night*[.17,.31,.54,.70,.87,.47,.32][i];
  for(const l of towerGlass)l.envMapIntensity=1-night*.73;
  for(const l of pools)l.q.intensity=night*night*l.energy;
 },dispose(){disposeDistrict(group);}};
}
