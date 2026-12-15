
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {masonry,mapped,stateNoise} from './landmark-state-materials.js';
import {stateSurvey} from './landmark-state-survey.js';

export const stateIsland=[[-37.0,-1.64],[1.42,-4.12],[6.97,-4.59],[9.97,-6.09],[19.52,-7.35],[24.47,-4.1],[22.34,4.37],[19.0,9.3],[9.95,15.89],[-37.43,16.62]];
export const stateSidewalks=[
  [[-41,-3],[-105,-22],[-215,-46],[-225,-78],[-81,-77],[-43,-50]],
  [[-38,-8.3],[24,-13.1],[22,-63],[18,-103],[-38,-98]],
  [[36.85,-15.80],[51,-13.60],[220,-47],[228,-93],[32.4,-115]],
  [[44.0,1.7],[205,-30],[233,132],[131,156],[76,106]],
  [[-43,22.8],[-91,26.8],[-260,29],[-263,173],[-43,163]],
  [[-37,21.17],[6.74,21.54],[10,135],[-41,161]],
  [[8.78,22.6],[26.1,13.35],[33.31,13.84],[38.99,31.5],[48.74,127],[13.73,136]]
 ];
export function stateGround(k){
 const {THREE:T,group,mat}=k;
 const road=masonry(T,{kind:'road'}),pavers=masonry(T,{kind:'pave'});
 const rand=stateNoise(7421),tiles=new Map();
 function band(poly,y,m,tile,turn=0){
  const v2=poly.map(([x,z])=>new T.Vector2(x,z)),tri=T.ShapeUtils.triangulateShape(v2,[]);
  const xyz=[],norm=[],uv=[];
  for(const ids of tri)for(const i of [...ids].reverse()){
   const [x,z]=poly[i];xyz.push(x,y,z);norm.push(0,1,0);
   uv.push((x*Math.cos(turn)+z*Math.sin(turn))/tile,(-x*Math.sin(turn)+z*Math.cos(turn))/tile);
  }
  const g=new T.BufferGeometry();
  for(const [key,arr,s] of [['position',xyz,3],['normal',norm,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(arr,s));
  const bucket=tiles.get(m)??[];bucket.push(g);tiles.set(m,bucket);
 }
 const cement=masonry(T,{kind:'concrete',muted:true});
 band([[-460,-410],[470,-410],[470,426],[-460,426]],-.122,road,4.4,.13);
 const cap=mat(0x9c9590,.92);
 // Stone island and the kink where Court Street divides around the old Town House.
 const main=stateIsland,walks=stateSidewalks;
 k.slab(main,-.013,.12,cap);
 band(main,0,pavers,2.65,-.07);
 for(const p of walks){k.slab(p,-.028,.11,cap);band(p,-.012,cement,4.5)};
 const paint=mat(0xbeb8ac,.91),dust=mat(0x827965,.93),drain=mat(0x323333,.74,.31),steel=mat(0x615955,.80,.17);
 for(const [x,z,n,a,l=2.93] of [[-1,-8.5,8,-.08],[19.2,-9.98,7,-.08,5.35],[28.3,1.9,8,.21],[-40.4,10.6,12,Math.PI/2],[-24.2,17.7,10,Math.PI/2]]){
  const ee=[Math.cos(a),Math.sin(a)];
  for(let j=0;j<n;j++){
   const d=(j-n*.5)*.57;
   k.box(x+ee[0]*d,-.119,z+ee[1]*d,.37+(rand()-.5)*.03,.005,l+(rand()-.5)*.083,paint,-a);
  }
 }
 // The separated green lane, flexposts and actual 3-lane State Street
 // approach are painted in the same coordinate frame as the vehicles.
 for(const [x,z] of [[7.25,-2.06],[-32,2.66],[-16,14.1],[23.28,.17],[-41.2,-10],[-35,-.04],[6,18],[24,-13],[-56,15],[-71,-19]]){
  k.cyl(x,-.006,z,.338,.338,.011,steel,21);
  k.cyl(x,.007,z,.284,.284,.009,drain,21);
  for(let j=-4;j<=4;j++)k.box(x+j*.048,.012,z,.014,.006,Math.sqrt(1-(j/5.5)**2)*.49,steel,.19);
 }
 for(let j=0;j<41;j++){
  const x=-32.6+rand()*54.5,z=rand()*19-2.1;
  if((x<2.8&&z>-.5&&z<12.5)||z<-1)continue;
  k.box(x,.005,z,.041+rand()*.08,.010,.012+rand()*.025,j%3?dust:drain,rand()*6.28);
 }
 for(const [m,gs] of tiles){
  const geo=mergeGeometries(gs);for(const g of gs)g.dispose();
  const o=new T.Mesh(geo,m);o.receiveShadow=true;o.name='State Street · asphalt and dressed stone';group.add(o);
 }
 return {update({rain=0}={}){road.roughness=.91-(rain||0)*.23;pavers.roughness=.89-(rain||0)*.31;}};
}

export function stateCanyon(k){
 const {THREE:T,group,mat}=k,rand=stateNoise(2240),stacks=new Map();
 const material=(color,physical,night)=>{
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const n=document.createElement('canvas');n.width=n.height=512;
  const g=c.getContext('2d'),ng=n.getContext('2d');
  const e=new T.Color(color).getRGB({},T.SRGBColorSpace);
  const pp=[e.r*255,e.g*255,e.b*255],rgb=v=>'rgb('+v.map(q=>Math.min(255,Math.max(0,q|0))).join(',')+')';
  g.fillStyle=color;g.fillRect(0,0,512,512);ng.fillStyle='#000';ng.fillRect(0,0,512,512);
  for(let y=0;y<32;y++){
   if(y%5===0){g.fillStyle='rgba(5,9,10,.11)';g.fillRect(0,y*16,512,2)}
   for(let x=0;x<16;x++)if(y%2===0){g.fillStyle='rgba(221,215,194,.05)';g.fillRect(x*32+4,y*16,1,16)}
  }
  for(let i=0;i<19000;i++){
   const x=rand()*512,y=rand()*512;
   g.fillStyle=i%2?'rgba(255,251,235,.052)':'rgba(36,33,36,.10)';g.fillRect(x,y,Math.max(.4,rand()*2.8),Math.max(.6,rand()*1.8));
  }
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   const l=x*64, t=y*64, left=physical===3?9:physical===2?3:10,side=64-2*left;
   const top=physical===3?13:physical===2?0:10, h=physical===3?37:physical===2?59:42;
   g.fillStyle=rgb(pp.map(q=>q-18));g.fillRect(l+left-4,t+top-4,side+8,h+8);
   g.fillStyle='rgba(241,237,217,.33)';g.fillRect(l+left-3,t+top+h,side+6,4);
   const v=rand(), grad=g.createLinearGradient(0,t+top,0,t+top+h);
   grad.addColorStop(0,rgb([89,111,118].map(z=>z*(physical===2?.75:.62)*(v*.55+.72))));
   grad.addColorStop(.55,rgb([58,78,85].map(z=>z*(v*.46+.58))));
   grad.addColorStop(1,rgb([37,46,50].map(z=>z*(v*.58+.65))));
   g.fillStyle=grad;g.fillRect(l+left,t+top,side,h);
   const mist=g.createLinearGradient(0,t+top+1,0,t+top+h);
   mist.addColorStop(0,'rgba(191,206,211,.26)');mist.addColorStop(.40,'rgba(143,169,181,.07)');
   mist.addColorStop(1,'rgba(158,119,107,0)');
   g.fillStyle=mist;g.fillRect(l+left,t+top,side,h);
   if((x+2*y)%3===0){g.fillStyle='rgba(190,207,214,.07)';g.fillRect(l+left+side*.64,t+top,side*.09,h);}
   if(v>.21&&v<.36){g.fillStyle='rgba(210,207,195,.17)';g.fillRect(l+left+1,t+top+1,side-2,h*(.20+v*.72));}
   if(physical===0){g.fillStyle='#918779';g.fillRect(l+left+side*.5-1,t+top,2,h);}
   if(physical!==3){g.fillStyle=rgb(pp.map(q=>q*.58));g.fillRect(l+left,t+top+h*.52,side,2)}
   if(v>.49){g.fillStyle=rgb([137,120,96].map(z=>z*(v*.65+.2)));g.fillRect(l+left+2,t+top+2,side-4,4)}
   if(v>.77||v>.62&&y%7===0&&x>3&&x<7){
    ng.fillStyle=v<.84?'#b69863':v<.92?'#dbb77a':'#cfddd6';
    ng.fillRect(l+left+1,t+top+4,side-3,h*.62);
    ng.fillStyle='rgba(24,27,31,.68)';for(let j=0;j<4;j++)ng.fillRect(l+left+2,t+top+j*5.2+5,side-4,1.5);
   }
  }
  const building=new T.MeshStandardMaterial({map:mapped(T,c),emissive:0xffffff,emissiveMap:mapped(T,n),emissiveIntensity:night,roughness:physical===2?.48:.85,metalness:physical===2?.2:.025});
  const left=physical===3?9:physical===2?3:10;
  building.userData.cityGlazing=[left,physical===3?13:physical===2?0:10,64-left*2,physical===3?37:physical===2?59:42];
  return building;
 };
 const mats=[material('#a69d92',0,.018),material('#68605a',1,.02),material('#293741',2,.022),material('#897f76',0,.02),
  material('#6f7378',2,.025),material('#7c5544',1,.017),material('#c3b9a7',0,.019),material('#454344',1,.024),material('#a37c6d',3,.023)];
 const roof=mat(0x49494b,.92),ledges=mat(0x9d9284,.85),shadow=mat(0x383b3d,.72),steel=mat(0x536068,.60,.2),
 trim=mat(0x928477,.82),glazing=mat(0x384a50,.42,.22),metal=mat(0x414847,.52,.28),base=mat(0x74695d,.92),
 shop=mat(0x403a31,.51,.11),light=new T.MeshStandardMaterial({color:0x817257,emissive:0x9e6c3f,emissiveIntensity:.055,roughness:.43});
 for(const pane of [glazing,shop])pane.userData.cityGlazing=true;
 function Q(arr,m,n=null,uv=null){
  const points=(stacks.get(m)??{p:[],n:[],u:[]});
  const a=new T.Vector3(...arr[0]),b=new T.Vector3(...arr[1]),c=new T.Vector3(...arr[2]),nm=n??b.sub(a).cross(c.sub(a)).normalize().toArray();
  (arr.length===4?[0,1,2,0,2,3]:[0,1,2]).forEach(j=>{points.p.push(...arr[j]);points.n.push(...nm);points.u.push(...(uv?.[j]??[0,0]))});
  stacks.set(m,points);
 }
 const historicNear=new Set([31889,4578,33850,32955,32755]);
 const select=new Map([[5046,2],[32755,0],[10492,8],[10491,8],[31889,6],[4578,3],[33850,6],[33402,1],[32955,0],[32954,0],[32956,0],[34091,6],[34093,6],[31371,3],
  [32941,4],[32942,4],[32943,3],[128349,0],[128350,3],[32914,6],[32761,4],[32760,4]]);
 for(const [id,h,st,ring0] of stateSurvey){
  const winding=ring0.reduce((sum,[x,z],i)=>{const [u,v]=ring0[(i+1)%ring0.length];return sum+x*v-z*u},0);
  const ring=winding>0?ring0:ring0.slice().reverse();
  const cx=ring.reduce((a,v)=>a+v[0],0)/ring.length, cz=ring.reduce((a,v)=>a+v[1],0)/ring.length;
  const d=Math.hypot(cx,cz),index=select.get(id)??(h>70?st===2?4:(id%3?4:2):id%5?st+(id%2)*3:5);
  if(d>492&&h<45)continue;
  const close=d<110, hi=close&&h>=35, podium=index===8?7.34:id===5046?9.34:close?(index===2?6.4:5.36):0;
  const stories=Math.max(1,Math.round((h-podium)/(index===8?3.96:index===2?3.53:3.11)));
  for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length],dist=Math.hypot(u-x,v-z);
   if(dist<.09)continue;
   const yaw=Math.atan2(z-v,u-x),dx=(u-x)/dist,dz=(v-z)/dist,normal=[dz,0,-dx];
   const nWing=Math.max(1,Math.round(dist/(index===8?3.06:index===2?1.58:2.31))),vec=(t,y,out)=>[x+dx*t+dz*out,y,z+dz*t-dx*out];
   const face=(left,right,bottom,top,depth,mt,width=1,height=1)=>Q([vec(left,bottom,depth),vec(left,top,depth),vec(right,top,depth),vec(right,bottom,depth)],mt,normal,[[0,0],[0,height],[width,height],[width,0]]);
   const opposite=id===5046&&normal[2]>.90;
   const bulk=mats[opposite?4:index];
   face(0,dist,podium-.18,h,0,bulk,nWing/8,stories/8);
   if(!close||opposite)continue;
   face(0,dist,-.09,podium,.035,base);
   if(index===8){
    // Rosy granite piers project in front of the glazing; the upper bays
    // are taller and more widely spaced here than in the offices opposite.
    for(let j=0;j<=nWing;j++)k.box(...vec(j*dist/nWing,(h+podium)*.5,.043),.174,h-podium,.19,0x846357,yaw);
    for(let j=1;j<stories;j++)k.box(...vec(dist*.5,podium+j*(h-podium)/stories,.009),dist,.044,.03,0x684a40,yaw);
   }
   const detail=(d<100||dist>12)&&(i%2===0||dist>7);
   if(historicNear.has(id)&&dist>3.6){
    for(const [y,t,w,m] of [[5.63,.24,.29,trim],[6.24,.11,.32,ledges],[9.17,.09,.24,trim],[h-.72,.21,.44,trim],[h-.32,.18,.55,ledges]]){
     if(y>h)continue;
     k.box(...vec(dist*.5,y,w*.44),dist+.132,t,w,m,yaw);
    }
    for(let tone=0;tone<4;tone++){
     const r=6.0+tone*.54;
     if(r<h)k.box(...vec(dist*.5,r,.07),dist+.04,.037,.146,ledges,yaw);
    }
    for(let j=0;j<=nWing;j++){
     const a=dist*j/nWing;
     // Rusticated piers, shallow mitred joints and one dressed capital.
     k.box(...vec(a,2.66,.176),.259,4.31,.257,j%2?trim:ledges,yaw);
     for(const y of [1.1,2.2,3.3,4.4])k.box(...vec(a,y,.308),.24,.025,.009,base,yaw);
     k.box(...vec(a,.46,.213),.393,.22,.32,base,yaw);
     k.box(...vec(a,5.05,.193),.434,.143,.343,ledges,yaw);
    }
   }
   for(const [y,size,deb,m] of [[.32,.30,.20,base],[3.47,.10,.19,ledges],[podium-.099,.21,.24,ledges],[h-.31,.23,.24,trim]])
    if(dist>=1.2){const p=vec(dist/2,y,deb*.35);k.box(...p,dist+.09,size,deb,m,yaw)}
   if(hi&&dist>5){
    const ff=index===2?2:index===4?3:2;
    for(let l=ff;l<stories;l+=ff){
     const y=podium+(h-podium)*l/stories;
     const p=vec(dist*.5,y,.033);
     k.box(...p,dist+.025,.065,.091,index===2||index===4?metal:trim,yaw);
    }
    if(index===2||index===4)for(let a=0;a<=nWing;a++){
     const p=vec(dist*a/nWing,(h+podium)*.5,.048);
     k.box(...p,.084,h-podium,.129,steel,yaw);
    }
   }
   if(detail)for(let j=0;j<nWing;j++){
    const step=dist/nWing, a=(j+.5)*step,w=step*.82;
    if(w<.68)continue;
    face(a-w/2,a+w/2,.38,4.28,.041,shadow);
    face(a-w*.46,a+w*.46,.48,4.06,.055,index===2||index===4?glazing:(id+j)%3===0?light:shop);
    for(const h of [2.85,3.97]){
     const p=vec(a,h,.123);k.box(...p,w,.057,.112,metal,yaw);
    }
    for(const b of [-.5,0,.5]){
     const p=vec(a+w*b,2.24,.106);k.box(...p,b?.102:.06,3.64,.14,trim,yaw);
    }
    if(j===0&&dist>6&&index!==2&&index!==4){
     const p=vec(a,4.14,.49);k.box(...p,w+.31,.137,1.03,shadow,yaw);
    }
   }
  }
  const shape=ring.map(([x,z])=>new T.Vector2(x,z));
  for(const ids of T.ShapeUtils.triangulateShape(shape,[]))Q([...ids].reverse().map(i=>[ring[i][0],h,ring[i][1]]),roof,[0,1,0]);
 }
 for(const [m,{p,n,u}] of stacks){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
  const o=new T.Mesh(g,m);o.castShadow=m===roof||mats.includes(m)||m===base;
  if(o.castShadow)m.shadowSide=T.DoubleSide;
  o.receiveShadow=true;o.name='Downtown Boston · source-mapped façades';group.add(o);
 }
 return {update({night=0}={}){for(const m of mats)m.emissiveIntensity=.023+(night||0)*.59;light.emissiveIntensity=.048+(night||0)*.21}};
}
