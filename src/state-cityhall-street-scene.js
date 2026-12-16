import * as T from 'three';
import {CITY_HALL_STREET as S,cityHallStreetHeight as yAt,cityHallUpperStairY as stepY} from './state-cityhall-street.js';
import {masonry,mapped,stateNoise,print} from './landmark-state-materials.js';

function stone(fine=false){
 const c=document.createElement('canvas'),b=document.createElement('canvas'),rand=stateNoise(fine?9301:8101);
 c.width=b.width=c.height=b.height=512;
 const a=c.getContext('2d'),g=b.getContext('2d');
 a.fillStyle=fine?'#858084':'#746a6c';a.fillRect(0,0,512,512);g.fillStyle='#969696';g.fillRect(0,0,512,512);
 for(let i=0;i<36000;i++){
  const x=rand()*512,y=rand()*512,l=rand()*1.56+.22,h=rand()*1.17+.3;
  a.fillStyle=i%3?'rgba(27,19,17,.25)':'rgba(220,213,201,.27)';a.fillRect(x,y,l,h);
  if(i%4===0){g.fillStyle=i%3?'rgba(18,16,16,.14)':'rgba(236,229,217,.20)';g.fillRect(x,y,l,h);}
 }
 for(let i=0;i<160;i++){
  const x=rand()*512,y=rand()*512,l=rand()*95+2;
  const p=a.createRadialGradient(x,y,0,x,y,l);
  p.addColorStop(0,i%2?'rgba(28,20,29,.10)':'rgba(172,158,146,.12)');p.addColorStop(1,'rgba(0,0,0,0)');
  a.fillStyle=p;a.fillRect(x-l,y-l,2*l,2*l);
 }
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,b,{color:false}),bumpScale:fine?.011:.0086,roughness:fine?.71:.77,metalness:.035,side:T.DoubleSide});
}
export function buildCityHallStreetScene({kit,materials,patch,steel,soil,soffit}){
 const {group,box,rod,cyl,mat,lamp,bench}=kit;
 const {tile,wallBrick,gray,char}=materials,rand=stateNoise(291837);
 const {x:X,z:Z,to:R,width:W}=S.stair,H=S.height,X0=X-W*.5,X1=X+W*.5,C=S.connector;
 const trim=stone(true),granite=stone(),roof=mat(0x786e72,.78,.09),black=mat(0x302827,.77,.26),bronze=mat(0x80716b,.54,.64);
 const jamb=mat(0x575056,.68,.29),rough=mat(0x857467,.91),holder=mat(0x2e292b,.68,.34),joint=mat(0x504347,.80),copper=mat(0x918170,.49,.62);
 const skyColor=0xdde8f7;
 const streetlight=new T.MeshStandardMaterial({color:0xe0cfad,emissive:0xffd1a2,emissiveIntensity:2.42});
 const amber=new T.MeshStandardMaterial({color:0xddb67e,emissive:0xeabd83,emissiveIntensity:.78,roughness:.78});
 const glass=new T.MeshPhysicalMaterial({color:0xa4b7b8,opacity:.38,transparent:true,roughness:.10,metalness:.12,envMapIntensity:1.19,depthWrite:false,side:T.DoubleSide});
 const darkGlass=new T.MeshPhysicalMaterial({color:0x77858b,opacity:.66,transparent:true,roughness:.14,metalness:.28,envMapIntensity:1.72,depthWrite:false,side:T.DoubleSide});
 const road=masonry(T,{kind:'road'});road.side=T.DoubleSide;
 const darkPave=masonry(T,{kind:'slate'});darkPave.side=T.DoubleSide;
 const brick=masonry(T,{kind:'brick'});brick.side=T.DoubleSide;brick.color.set(0xc4b7aa);
 const zSurf=S.streetBounds,roadStart=-33.15,roadWidth=1.75;
 const sheet=(a,b,c,d,m,repeat=1)=>{
  const density=(b-a)*(d-c)>780?3.0:.8;
  const rows=Math.max(1,Math.ceil((d-c)/density)),cols=Math.max(1,Math.ceil((b-a)/density));
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const x=a+(b-a)*i/cols,x2=a+(b-a)*(i+1)/cols,z=c+(d-c)*j/rows,z2=c+(d-c)*(j+1)/rows;
   const p=(x,z)=>[x,yAt(x,z),z];
   // Set UVs relative to the same world-origin so tiny terrain cells
   // don't develop tile borders unrelated to the real paver joints.
   patch(group,[p(x,z),p(x2,z),p(x2,z2),p(x,z2)],m,
    [(x2-x)*repeat,(z2-z)*repeat],[x*repeat,z*repeat]);
  }
 };
 // Surface is a single tapered precinct assembled around a genuine hole.
 const [a,b,c,d]=S.cut;
 sheet(zSurf.x1,zSurf.x2,zSurf.z1,roadStart-.91,road,.97);
 sheet(zSurf.x1,zSurf.x2,roadStart-.91,roadStart+roadWidth,darkPave,.82);
 sheet(zSurf.x1,zSurf.x2,roadStart+roadWidth,c,brick,.72);
 sheet(zSurf.x1,a,c,d,brick,.72);sheet(b,zSurf.x2,c,d,brick,.72);
 sheet(zSurf.x1,zSurf.x2,d,zSurf.z2,brick,.72);
 for(const x of [-8.3,-7.6,-6.9,-6.2,-5.5,-4.8,-4.1,-3.4,-2.7,-2.0,-1.3,-.6,.1,.8,1.5,2.2,2.9]){
  const z=roadStart+roadWidth;
  box(x,yAt(x,z)+.01,z,.693,.112,.28,trim);
 }
 // Road wear at the crossway and curved granite paver medallion, not a
 // texture glued across a hill. Shop frontage lies beyond the walk lane.
 for(let j=0;j<8;j++){
  const x=-5.65+j*.72,z=-34.237;
  box(x,yAt(x,z)+.012,z,.39,.011,1.47,0xb7afa4,.012);
 }
 for(let r of [1.38,2.40,2.56])for(let j=0;j<58;j++){
  const a=j*Math.PI/29,b=(j+1)*Math.PI/29,x=-3.9+Math.cos(a)*r,z=-29.08+Math.sin(a)*r,
   x2=-3.9+Math.cos(b)*r,z2=-29.08+Math.sin(b)*r;
  rod([x,yAt(x,z)+.017,z],[x2,yAt(x2,z2)+.017,z2],.031,trim,5);
 }
 for(let i=0;i<9;i++){
  const x=-8.31+i*.074,z=-31.44;
  box(x,yAt(x,z)+.018,z,.025,.025,.695,holder);
 }
 for(const x of [-5.83,2.21]){const z=-30.72,y=yAt(x,z);lamp(x,y,z,4.53);cyl(x,y+2.92,z,.255,.154,.217,0x46443f,13);}
 for(const [x,z]of [[-7.68,-22.37],[-7.45,-16.60]]){
  const y=yAt(x,z);
  bench(x,y,z,-Math.PI/2);cyl(x-.47,y+.305,z+.78,.128,.148,.49,holder,14);
 }
 // City Hall side of the mall: real proportions are large roof overhang
 // and deep pink/grey stone arcade with glass recessed in the bays.
 // Geometry extends beyond the playable arcade, maintaining the city
 // horizon instead of letting a platform-shaped sheet float in space.
 sheet(-37,40,zSurf.z2,58,brick,.72);sheet(-37,40,-57,zSurf.z1,road,.82);
 sheet(-37,zSurf.x1,zSurf.z1,zSurf.z2,darkPave,.61);sheet(zSurf.x2,40,zSurf.z1,zSurf.z2,darkPave,.61);
 for(const [x,z,w,d,h,k]of [[-15,21,15,16,21,0],[-2.43,27,12.8,10.5,24,1],[11,20,11.2,11.4,38,1],[21,30,12,16,46,0],[-28,9,12,22,31,0],[-17,-42,16,9,19,1],[-4.7,-49,9.2,14.3,20,0],[10.6,-46,13,13,42,1],[26,-32,13,15,56,0],[-27,-39,10,14,29,0]]){
  const m=k?granite:trim;
  box(x,H+h/2,z,w,h,d,m);
  for(const face of [-1,1]){
   const off=z+face*(d/2+.025);
   for(let row=0;row<Math.min(17,h/2.50-1);row++){
    const y=H+3.23+row*2.56;
    box(x,y-.72,off,w+.04,.086,.118,rough);
    for(let pos=x-w/2+.68;pos<x+w/2-.4;pos+=1.37){
     box(pos,y,off,.949,1.528,.033,holder);
     box(pos,y,off+face*.021,.810,1.358,.018,mat(k?0x3b5059:0x4e5459,.34,.45));
     box(pos,y,off+face*.032,.031,1.36,.022,bronze);
     if(row===0)box(pos,y+.819,off+face*.113,1.071,.094,.237,trim);
    }
   }
  }
 }
 const frontX=5.325;
 for(let j=0;j<10;j++){
  const z=-36.0+j*3.423,y=yAt(frontX+.4,z);
  box(frontX+.44,y+3.11,z,.901,6.3,1.04,granite);
  for(let row=0;row<7;row++)box(frontX-.02,y+.43+row*.86,z,.014,.018,1.043,joint);
  const z2=z+1.20;
  box(frontX+2.54,y+2.08,z2,.175,4.17,2.41,jamb);
  box(frontX+2.30,y+2.05,z2,.039,4.12,2.32,darkGlass);
  for(const off of [-1.11,0,1.11])box(frontX+2.29,y+2.065,z2+off,.057,4.13,.042,black);
  box(frontX+2.26,y+2.23,z2,.054,.032,2.30,bronze);
  box(frontX+2.17,y+.207,z2,.213,.270,2.37,granite);
 }
 box(8.98,H+6.275,-22.07,7.72,.418,30.25,roof);
 for(let j=0;j<25;j++){
  const z=-36.49+j*1.211;
  box(6.81,H+6.052,z,3.26,.011,.014,joint);
  if(j%3===1){cyl(6.02,H+6.004,z,.106,.121,.055,steel,14);cyl(6.02,H+5.970,z,.062,.079,.026,streetlight,14);}
 }
 for(let i=0;i<12;i++)for(let j=0;j<13;j++){
  const z=-35.22+j*2.42,y=H+6.51+i*2.284;
  box(frontX+.071,y,z,.143,2.265,2.399,granite);
  box(frontX-.009,y+.057,z+.025,.021,1.118,2.207,darkGlass);
  box(frontX-.029,y+.056,z+.025,.021,1.119,.032,black);
 }
 // Glass beside the stair exposes a lit private office interior, not an
 // invented transit lift or a passage through the office entrance.
 for(let j=0;j<12;j++){
  const z=Z-.811+j*.799,y=yAt(frontX+.03,z);
  box(frontX+.037,y+2.04,z,.047,4.09,.784,glass);box(frontX+.014,y+2.04,z-.391,.074,4.10,.026,bronze);
  const reflection=mat([0x968c81,0x837b70,0xa18a72][j%3],.86);
  box(frontX+1.64,y+1.73,z,.071,3.47,.802,reflection);
  box(frontX+.877,y+.066,z,1.67,.132,.798,trim);
  if(j%3===2){
   box(frontX+.89,y+3.19,z,1.224,.024,.058,amber);
   box(frontX+1.01,y+.368,z,.91,.703,.657,mat(0x514b44,.91));
   box(frontX+.993,y+.73,z,.977,.038,.674,trim);
  }
  box(frontX+.234,y+.098,z,.408,.188,.792,trim);
 }
 // Across the plaza, high masonry set-backs and projecting 19th-century
 // window bays put scale, actual shadows, and local color in the canyon.
 for(let j=0;j<13;j++){
  const z=-35.08+j*2.091;
  box(-9.14,H+9.0,z,.891,18,2.064,trim);
  box(-8.679,H+1.35,z,.072,2.62,1.96,darkGlass);
  box(-8.65,H+.335,z,.118,.604,1.96,granite);
  for(let row=0;row<6;row++){
   const y=H+3.51+row*2.329;
   box(-8.67,y,z,.082,1.694,1.97,rough);
   for(const b of [-.45,.45]){
    box(-8.613,y,z+b,.065,1.331,.634,holder);
    box(-8.57,y,z+b,.025,1.17,.540,darkGlass);
    box(-8.558,y+.017,z+b,.014,.033,.536,bronze);
    box(-8.55,y,z+b,.014,1.19,.026,black);
   }
   box(-8.48,y-.70,z,.433,.103,1.86,trim);
   box(-8.47,y+.747,z,.441,.099,1.96,trim);
  }
 }
 // A distant piece of the civic plaza undercroft; no fictional doors.
 box(-4.48,H+3.64,-36.29,10.7,7.3,1.28,granite);
 for(let j=0;j<6;j++){
  const x=-9.55+j*1.83;
  box(x,H+1.67,-35.497,1.434,3.327,.099,holder);
  box(x,H+1.77,-35.419,1.336,2.823,.046,darkGlass);
 }
 // True outdoor edges, real cut and repeated narrow sidewall panel joints.
 const stairRun=S.run/S.risers;
 for(let i=0;i<S.risers;i++){
  const z=Z+(i+.5)*stairRun,y=H-S.rise*(i+1);
  box(X,y-.085,z,W,.171,stairRun+.001,i<5?trim:char);
  box(X,y+.003,z-stairRun*.5+.036,W-.032,.012,.061,i<4?trim:steel);
  for(let j=0;j<3;j++)box(X,y+.009,z-stairRun*.5+.02+j*.019,W-.11,.004,.006,black);
 }
 for(const x of [X0,X1]){
  const sign=x<X?-1:1;
  for(let i=0;i<25;i++){
   const z=Z+(i+.5)*.255,y=stepY(z),h=H-y;
   box(x+sign*.09,(y+H)*.5,z,.18,h+.017,.255,trim);
   if(i%4===0)box(x+sign*.001,(y+H)*.5,z,.009,h+.005,.013,black);
  }
  rod([x-sign*.095,H+.912,Z-.22],[x-sign*.095,H+.912,Z+.048],.026,steel,10);
  rod([x-sign*.095,H+.912,Z+.048],[x-sign*.095,.885,R+.069],.026,steel,10);
  for(let z=Z+.21;z<R;z+=.781){
   const y=stepY(z)+.853;
   rod([x,y+.028,z],[x-sign*.095,y+.06,z],.013,bronze,7);
  }
  const trimX=x+sign*.041;
  for(let i=0;i<15;i++){const z=Z+.31+i*.438,y=H+.012;
   box(trimX,y,z,.157,.15,.448,trim);
   if(sign<0){rod([trimX,y+.058,z],[trimX,y+.977,z],.013,steel,7);
      rod([trimX,y+.968,z],[trimX,y+.968,z+.437],.019,steel,8);}
  }
 }
 box(X,H+.025,Z-.07,W+.039,.050,.327,trim);
 for(let i=0;i<3;i++)box(X,H+.053,Z-.145+i*.041,W-.105,.009,.013,holder);
 const coverZ=R+.412,arcEnd=C.z2+.044;
 const arcHeight=x=>3.126-.23*((x-X)/(W*.50))**2;
 for(let i=0;i<24;i++){
  const a=X0+i*W/24,b=X0+(i+1)*W/24;
  patch(group,[[a,arcHeight(a),coverZ],[b,arcHeight(b),coverZ],[b,H+.012,coverZ],[a,H+.012,coverZ]],trim,[.109,.518],[i*.109,0]);
  patch(group,[[a,arcHeight(a),coverZ],[b,arcHeight(b),coverZ],[b,arcHeight(b),arcEnd],[a,arcHeight(a),arcEnd]],soffit);
 }
 // A shallow structural wall above the far landing eliminates the
 // unintended slit between plaza and ceiling seen in the first render.
 patch(group,[[X0,2.379,C.z2+.048],[X1,2.379,C.z2+.048],[X1,H+.019,C.z2+.048],[X0,H+.019,C.z2+.048]],trim,[1.05,.96]);
 for(const x of [X0,X1])box(x,(H+2.394)*.5,(Z+arcEnd)*.5,.105,H-2.37,arcEnd-Z+.014,trim);
 for(let i=0;i<16;i++){
  const x=X0+(i+.5)*W/16;
  rod([x,H+.015,coverZ-.08],[x,H+.863,coverZ-.08],.014,steel,7);
 }
 rod([X0,H+.860,coverZ-.08],[X1,H+.860,coverZ-.08],.029,steel,9);
 // Behind the mouth, shaded ceiling and real floor form a short public
 // turn reconstructed between known route nodes, with no black billboard.
 patch(group,[[X0,-.002,R-.02],[X1,-.002,R-.02],[X1,-.002,C.z2],[X0,-.002,C.z2]],gray,[1.1,1.2]);
 patch(group,[[C.x1,-.002,C.z1],[C.x2,-.002,C.z1],[C.x2,-.002,C.z2],[C.x1,-.002,C.z2]],tile,[2.4,1.35]);
 box((C.x1+C.x2)/2,-.088,(C.z1+C.z2)/2,C.x2-C.x1,.164,C.z2-C.z1,soil);
 const cy=2.451;
 patch(group,[[C.x1,cy,C.z1],[C.x2,cy,C.z1],[C.x2,cy,C.z2],[C.x1,cy,C.z2]],soffit);
 for(const z of [C.z1,C.z2])patch(group,[[2.217,0,z],[C.x2,0,z],[C.x2,2.388,z],[2.217,2.388,z]],wallBrick,[1.8,1.5]);
 patch(group,[[C.x2,0,C.z1],[C.x2,0,C.z2],[C.x2,2.388,C.z2],[C.x2,2.388,C.z1]],wallBrick,[1.25,1.5]);
 box((C.x1+C.x2)/2,2.294,(C.z1+C.z2)/2,1.952,.048,.176,streetlight);
 const l=new T.PointLight(0xf3dbc1,7.3,5.8,1.72);l.position.set(X-.39,2.149,R+.66);group.add(l);
 if(typeof document!=='undefined'){
  const text=print(T,768,218,(g,w,h)=>{
   g.fillStyle='#d1cbbb';g.fillRect(0,0,w,h);g.fillStyle='#2b2b2b';g.font='600 77px Arial';g.textAlign='center';g.fillText('←  ALL TRAINS',w*.5,h*.56);
   g.fillStyle='#a6512b';g.fillRect(0,h*.70,w,h*.22);
  });text.side=T.FrontSide;
  const sign=new T.Mesh(new T.PlaneGeometry(1.404,.403),text);sign.position.set(X+.015,1.723,C.z2-.022);sign.rotation.y=Math.PI;group.add(sign);
 }
 const sky=new T.SpotLight(skyColor,1390,73,.58,.86,1.54);sky.position.set(-13,H+21,-24);sky.target.position.set(-2,H,-21);group.add(sky,sky.target);
 const fill=new T.PointLight(0xe7eefe,3.1,4.1,1.64);fill.position.set(X-.40,H+1.19,Z-.38);group.add(fill);
}
