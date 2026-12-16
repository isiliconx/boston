import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {exchangeStreetHeight} from './state-exchange-motion.js';

// The 2023 photographs look through the arcade at linen-colored masonry,
// relatively small black windows, and an ornate paired Boston streetlight.
// Congress Square's west-side backdrop is assembled here as scenery, not as
// an exact building survey or a claim about present-day retail tenants.
export const EXCHANGE_STREET_FURNITURE=Object.freeze([
 Object.freeze([15.79,16.09,-4.02,-3.67]),Object.freeze([15.33,16.27,7.15,7.91])
]);

const rand=n=>{const t=Math.sin(n*17.618+5.26)*43758.5453123;return t-Math.floor(t);};
function materialMap(m,paint,{bump=0}={}){
 if(typeof document==='undefined')return m;
 const sz=512,c=document.createElement('canvas');c.width=c.height=sz;
 const ctx=c.getContext('2d'),im=ctx.createImageData(sz,sz);
 for(let y=0;y<sz;y++)for(let x=0;x<sz;x++){
  const a=(y*sz+x)*4,i=x+y*sz;
  const drift=Math.sin(x/64+y/201)*2.6+Math.cos(y/129-x/248)*1.8;
  const flecks=(rand(i*8.74)-.5)*19+(rand(i*1.73)<.025?-14:0);
  const seams=Math.sin(y/24+x/95)*.8;
  for(let j=0;j<3;j++)im.data[a+j]=paint[j]+drift+flecks+seams;
  im.data[a+3]=255;
 }
 ctx.putImageData(im,0,0);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
 m.map=tx;if(bump){m.bumpMap=tx;m.bumpScale=bump;}
 return m;
}

export function makeStateExchangeStreetArt({quality='medium'}={}){
 const k=landmarkKit('Congress Street · Congress Square',quality),{group,box,cyl,rod,mat}=k;
 const stone=materialMap(mat(0xc5bfb1,.87),[229,226,217],{bump:.024});
 const sand=materialMap(mat(0xcfc4af,.87),[232,227,214],{bump:.029});
 const silver=materialMap(mat(0xbfc2bc,.81),[233,230,221],{bump:.023});
 const ash=materialMap(mat(0xa3a6a3,.88),[217,217,209],{bump:.016});
 const mortar=mat(0x85857e,.94);
 const warmPortland=materialMap(mat(0xcac2af,.89),[226,222,215],{bump:.018});
 const frame=mat(0x303630,.59,.28),bronze=mat(0x403c34,.48,.45);
 const black=mat(0x192125,.81,.04),iron=mat(0x262b28,.57,.49),husk=mat(0x3f4643,.80,.29);
 const side=mat(0x8f8a7b,.89);
 const glass=[0x435963,0x536a76,0x58676b,0x71848b,0x374c53,0x526977].map(q=>mat(q,.23,.28));
 const groundGlass=[0x61716c,0x526872,0x353e37,0x4d6266,0x758486].map(q=>mat(q,.23,.23));
 const quartz=mat(0xc7c1b2,.84),awning=mat(0x303e3c,.62,.18);
 const cobalt=mat(0x2b4659,.30,.41),panelglass=[0x557b94,0x7d9cae,0x577998,0x3f6381,0x56707d].map(q=>mat(q,.19,.36));
 const warm=new T.MeshStandardMaterial({color:0xffe6ae,roughness:.49,emissive:0xffdb9b,emissiveIntensity:.15});
 const whiteGlass=new T.MeshPhysicalMaterial({color:0xe3e6d7,roughness:.18,metalness:.07,emissive:0xa5a698,emissiveIntensity:.11,clearcoat:.33});

 function sign(lines,x,y,z,w,h,opts={}){
  if(typeof document==='undefined')return;
  const n=document.createElement('canvas');n.width=544;n.height=160;const p=n.getContext('2d');
  p.fillStyle=opts.bg??'#182527';p.fillRect(0,0,n.width,n.height);
  p.strokeStyle=opts.border??'#807765';p.lineWidth=3;p.strokeRect(9,9,526,142);
  p.textAlign='center';p.textBaseline='middle';p.fillStyle=opts.text??'#efe3c9';
  lines.forEach((l,i)=>{p.font=(i===0?'bold 60px Georgia':'28px Arial');p.fillText(l,272,lines.length===1?81:57+i*61,488);});
  const tx=new T.CanvasTexture(n);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
  const b=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx}));b.rotation.y=-Math.PI/2;b.position.set(x,y,z);group.add(b);
 }

 function band(x,y,z,w,dep,h,p){box(x-dep*.5,y,z,dep,h,w,p);}
 function plainGlass(x,y,z,w,h,m,bar=frame){
  band(x+.021,y,z,w,.057,h,m);band(x-.015,y+ h*.5,z,w+.035,.058,.055,bar);
  band(x-.015,y- h*.5,z,w+.035,.058,.055,bar);
  for(const dz of [-w*.5,0,w*.5])band(x-.016,y,z+dz,.048,.063,h,bar);
  band(x-.018,y+h*.153,z,w+.03,.063,.048,bar);
 }
 function stoneWindow(x,y,z,w,h,m,index){
  const ledge=.14;
  band(x+.030,y,z,w,.092,h,black);
  const panes=glass[Math.floor(rand(index*12.11)*glass.length)];
  plainGlass(x-.075,y,z,w-.105,h-.106,panes);
  for(const [d,t] of [[-.50,1],[.50,-1]])band(x-.018,y,z+d*w+d*.076,.122,.115,h+.09,m);
  band(x-.128,y-h*.5-.023,z,w+.26,.214,.092,m);
  band(x-.195,y-h*.5+.006,z,w+.29,.067,.019,quartz);
  band(x-.025,y+h*.5+.04,z,w+.24,.105,.13,m);
 }
 function frontage({x,a,b,n,levels,d0=4.77,dy=3.17,m=stone,tone=0,feature=false}){
  const step=(b-a)/n,c=(a+b)*.5,w=b-a,top=d0+levels*dy;
  const base=exchangeStreetHeight(16.28,c)-.03;
  box(x+2.65,base+top*.5,c,5.07,top,w,m);
  // Horizontal rustication and sill/shadow courses, with actual wall infill
  // either side of the window recess instead of glass painted over stone.
  for(let j=0;j<n;j++){
   const z=a+(j+.5)*step,ww=Math.min(1.24,step*.49),gi=(tone*11+j)%groundGlass.length;
   band(x,base+1.93,z,step-.034,.14,3.87,m);
   const gz=step*.65;
   band(x-.196,base+2.09,z,gz+.08,.034,2.93,black);
   plainGlass(x-.258,base+2.09,z,gz,2.88,groundGlass[gi],bronze);
   const inlay=(j+tone)%5;
   if(inlay!==1){
    const pn=groundGlass[(gi+1)%groundGlass.length];
    band(x-.267,base+2.745,z,gz-.12,.016,.419,pn);
    band(x-.269,base+.917,z,gz-.15,.018,.244,frame);
    for(const d of [-.21,.21]){
     band(x-.265,base+2.58,z+d,.105,.017,1.415,pn);
     if(inlay>=2)band(x-.271,base+1.432,z+d,.21,.017,.50,husk);
    }
   }
   if(feature&&(j===3||j===4)){
    box(x-.59,base+3.58,z,1.02,.084,gz+.40,awning);
    band(x-1.04,base+3.56,z,gz+.45,.074,.118,frame);
    for(const d of [-.51,.51])rod([x-.78,base+3.55,z+d],[x-.16,base+3.89,z+d],.017,bronze);
    band(x-.614,base+3.526,z,gz*.74,.07,.019,warm);
   }
   band(x-.142,base+.575,z,gz+.20,.17,.27,ash);
   band(x-.113,base+3.77,z,gz+.34,.105,.245,warmPortland);
   if(j%3===1){
    band(x-.277,base+1.51,z,gz,.024,.014,bronze);
    band(x-.289,base+1.35,z+.31,.022,.078,.30,bronze);
    band(x-.289,base+1.36,z-.31,.022,.078,.30,bronze);
   }
   if(feature){
    const pz=a+j*step+.047;
    band(x-.276,base+2.30,pz,.51,.23,4.57,warmPortland);
    band(x-.36,base+4.28,pz,.70,.35,.22,quartz);
    band(x-.36,base+.48,pz,.70,.29,.23,ash);
    for(const i of [-.12,0,.12])band(x-.485,base+2.47,pz+i,.026,.022,3.42,ash);
   }
   for(let l=0;l<levels;l++){
    const at=base+d0+dy*l,y=at+dy*.53,hh=(l===0&&feature)?1.98:1.63;
    band(x+.007,y,z,step-.018,.12,dy-.032,m);
    const ai=l*n+j+tone*154;
    stoneWindow(x-.082,y,z,ww,hh,warmPortland,ai);
    for(const d of [-.44,-.32,-.20,-.08,.04,.16,.28,.40]){
     const yy=at+dy*(.51+d);
     if(Math.abs(y-yy)>hh*.51)band(x-.064,yy,z,step-.028,.011,.013,mortar);
     else for(const h of [-1,1])band(x-.063,yy,z+h*(step+ww)*.25,(step-ww)*.5-.03,.011,.014,mortar);
     if(Math.abs(y-yy)>hh*.6)band(x-.062,yy-.14,z+step*(.21-Math.abs(d%1)),.014,.011,.22,mortar);
    }
   }
  }
  for(const [y,d,h] of [[.20,.24,.18],[d0-.56,.15,.105],[d0-.39,.26,.15],[d0-.08,.35,.21],
   [d0+dy*2-.08,.234,.12],[top-.52,.17,.28],[top-.212,.45,.168],[top-.05,.56,.146],[top+.12,.28,.17]]){
   band(x-.02,base+y,c,w+.057,d,h,y<.5?ash:m);
  }
  if(feature)for(let j=0;j<w/.30;j++){
   const z=a+j*.3;
   band(x-.306,base+top-.38,z,.084,.184,.181,m);
  }
  for(const y of [.67,1.16,2.94,3.52])band(x-.076,base+y,c,w,.016,.015,mortar);
  box(x+6.5,base+top*.5,c,3,top,w,side);
  return [base,top];
 }
 // This side of Congress is a row of multiple early-20C institutional fronts;
 // not the Stock Exchange frontage on the station's own side of Congress.
 frontage({x:16.62,a:-28,b:-11.12,n:6,levels:6,d0:5.03,m:silver,tone:2});
 const [by,bh]=frontage({x:16.63,a:-11,b:8.42,n:7,levels:5,d0:5.01,m:stone,tone:4,feature:true});
 frontage({x:16.75,a:8.54,b:24.51,n:5,levels:5,d0:4.89,m:sand,tone:7});
 const [dy,dh]=frontage({x:18.36,a:27.1,b:43.8,n:6,levels:7,d0:4.87,m:silver,tone:5,feature:true});
 frontage({x:20.11,a:-57.1,b:-30.7,n:8,levels:8,d0:5.54,m:ash,tone:8});
 sign(['CONGRESS SQUARE'],16.27,by+3.83,-1.34,2.23,.34,{bg:'#313836',border:'#77786d'});
 sign(['CONGRESS','CITY OF BOSTON'],15.79,3.02,-3.854,.42,.13,{bg:'#254c33',border:'#e2e4ca',text:'#f3eee1'});
 // Deliberately no contemporary tenant logo inferred from a block photo.
 for (const [z,color] of [[3.32,0x813f3a],[5.88,0x34404c]]){
  const m=mat(color,.92);band(16.31,by+5.74,z,.61,.031,1.66,m);
  for(const s of [-.43,.44])rod([16.64,by+5.73+s,z-.35],[16.25,by+5.73+s,z-.35],.012,iron,7);
 }
 // 40 Water's glass addition sits distinctly above the classical cornice.
 function tower(x,a,b,base,rows,cols){const wid=b-a,dz=wid/cols;
  box(x+3.32,base+rows*1.55,(a+b)*.5,6.6,rows*3.10,wid,cobalt);
  for(let j=0;j<rows;j++){
   for(let i=0;i<cols;i++){
    const z=a+(i+.5)*dz,y=base+(j+.5)*3.10;
    band(x-.017,y,z,dz-.055,.055,2.98,panelglass[Math.floor(rand(3600+i*74+j*17)*panelglass.length)]);
    if(j!==rows-1&&rand(i*54+j*117)>.85)band(x-.050,y-.64,z,dz*.67,.022,.070,warm);
   }
   band(x-.060,base+j*3.1,(a+b)*.5,wid,.099,.105,cobalt);
  }
 }
 tower(19.26,-28.01,-8.02,by+bh+.32,7,13);
 tower(21.55,27.16,46.40,dy+dh+.31,7,12);

 const lx=15.94,lz=-3.85,ly=exchangeStreetHeight(lx,lz);
 cyl(lx,ly+.07,lz,.193,.213,.14,iron,12);
 cyl(lx,ly+.263,lz,.12,.166,.30,iron,12);
 cyl(lx,ly+1.71,lz,.039,.089,2.73,iron,14);
 for(const [y,a,b,h] of [[.435,.114,.126,.082],[2.87,.060,.059,.064],[3.02,.092,.066,.084],[3.15,.109,.094,.087],[3.24,.031,.091,.091],[3.34,.006,.034,.098]]){
  cyl(lx,ly+y,lz,a,b,h,iron,12);
 }
 for(const q of [-1,1]){
  const z=lz+q*.51;
  rod([lx,ly+2.92,lz],[lx,ly+3.00,z],.028,iron,9);
  for(const [y,a,b,h] of [[3.009,.126,.065,.088],[3.082,.09,.125,.074],[3.131,.071,.086,.034],
   [3.552,.095,.061,.058],[3.600,.038,.094,.054],[3.654,.006,.043,.069]]){
   cyl(lx,ly+y,z,a,b,h,iron,12);
  }
  let past=null;
  for(let i=0;i<=23;i++){
   const t=i/23,j=t*5.5-.88,r=.172*(1-.74*t),point=[lx,ly+2.86+Math.sin(j)*r,lz+q*(.26+Math.cos(j)*r)];
   if(past)rod(past,point,.011,iron,8);past=point;
  }
  // Turned opal globe, not a lit white orb.
  for(const [y,a,b,h] of [[3.176,.112,.070,.058],[3.251,.138,.112,.096],
   [3.344,.133,.138,.097],[3.425,.109,.133,.068],[3.478,.056,.109,.047],[3.515,.035,.056,.031]]){
   cyl(lx,ly+y,z,a,b,h,whiteGlass,20);
  }
 }
 const px=15.80,pz=7.53,py=exchangeStreetHeight(px,pz);
 box(px,py+.214,pz,.91,.42,.75,husk);
 box(px,py+.423,pz,.84,.018,.67,mat(0x242722,.99));
 for(let i=0;i<35;i++){
  const x=px+(rand(i*35)-.50)*.73,z=pz+(rand(i*11)-.50)*.59,t=rand(i*19);
  const a=t*6.28,le=.15+t*.20,y=py+.43;const end=[x+Math.cos(a)*le*.38,y+le,z+Math.sin(a)*le*.34];
  rod([x,y,z],end,.005,0x576940,6);
  for(const q of [-1,1])box(end[0]+q*.032,end[1]-.018,end[2],.085,.009,.04,t>.63?0x879747:0x647745,q*a);
 }
 // Keep back scenery within its own sidewalk/streetscape and outside the
 // user's continuous street crossing. The main scene owns the playable road.
 for(const [a,b] of [[-62,-15.20],[14.60,58]]){
  box(8.795,exchangeStreetHeight(9,(a+b)/2)-.13,(a+b)/2,15.06,.21,b-a,mat(0x62635e,.96));
  for(let z=a+.5;z<b;z+=.85){
   box(15.12,exchangeStreetHeight(15,z)-.07,z,2.44,.12,.84,ash);
   box(13.97,exchangeStreetHeight(14,z)-.083,z,.14,.145,.84,quartz);
  }
 }
 k.finish();
 const update=(night=0)=>{whiteGlass.emissiveIntensity=.11+.94*night;warm.emissiveIntensity=.15+.53*night;};
 return {root:group,update};
}
