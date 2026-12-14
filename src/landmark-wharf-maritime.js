import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sculptHarborCraft,wharfBoatPalette} from './landmark-wharf-boats.js';
const YAW=.2094395,C=.9781476,S=.2079117;
const turn=(x,z,u,v)=>[x+C*u+S*v,z-S*u+C*v];
const random=n=>{const r=Math.sin(n*211.43+.109)*4791.87;return r-Math.floor(r)};
export function harborBoats(k,m){
 const T=k.THREE,objects=[],owned=[];
 const palette=wharfBoatPalette(T,m,a=>{owned.push(a);return a});
 function boat(x,z,yaw,length,beam,kind=0,color=m.navy,design){
  const g=new T.Group();g.name=design?.label??(kind===0?'Moored sailboat':kind===1?'Passenger ferry':'Harbor workboat');
  const by=new Map(),smooth=kind===0?1.34:1.88;
  function put(geo,mat,x,y,z,rx=0,ry=0,rz=0){
   const p=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
   const a=geo.index?geo.toNonIndexed():geo;
   if(a!==geo)geo.dispose();
   a.applyMatrix4(p);
   const q=by.get(mat)||[];q.push(a);by.set(mat,q);
  }
  const box=(x,y,z,w,h,d,mat,...r)=>put(new T.BoxGeometry(w,h,d),mat,x,y,z,...r);
  function rod(a,b,r,mat,sides=8){
   a=new T.Vector3(...a);b=new T.Vector3(...b);
   const p=a.clone().lerp(b,.5),dir=b.sub(a),f=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());
   const rot=new T.Euler().setFromQuaternion(f);
   put(new T.CylinderGeometry(r,r,dir.length(),sides),mat,p.x,p.y,p.z,rot.x,rot.y,rot.z);
  }
  const band=(of,h,t,material,cap=false)=>{
   const verts=[];
   const sections=kind===0?[-.5,-.46,-.30,0,.20,.36,.47,.5]:[-.5,-.46,-.35,-.15,.15,.34,.46,.5];
   const weights=kind===0?[.40,.72,.94,1,.87,.57,.15,0]:[.86,.97,1,1,.93,.78,.38,0];
   const hull=(i,y,w,sign)=>[sections[i]*length,y+(i>=6?.26*(i-5):0),weights[i]*beam*.5*w*sign];
   for(let j=0;j<sections.length-1;j++)for(const sign of [-1,1]){
    const a=hull(j,of,t,sign),b=hull(j+1,of,t,sign),c=hull(j+1,of+h,1,sign),d=hull(j,of+h,1,sign);
    if(sign===1)verts.push(...a,...b,...c,...a,...c,...d);else verts.push(...a,...d,...c,...a,...c,...b);
    if(cap&&sign===1){
     const a=hull(j,of+h,1,-1),b=hull(j+1,of+h,1,-1);verts.push(...a,...c,...b,...a,...d,...c);
    }
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
   g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(verts.length*2/3),2));
   put(g,material,0,0,0);
  };
  if(design)sculptHarborCraft({T,k,p:palette,put,box,rod,kind,...design});
  else{
  band(-.79,.58,.51,color);band(-.21,.18,.94,m.rust);band(-.03,.29,.94,m.stripe);
  band(.259,.38,1,m.white);band(.64,.09,1,color);band(.73,smooth-.73,1,m.white,true);
  const r=beam*.5;
  if(kind===0){
   const mast=length*.81+3.1,mid=.82;
   box(-.57,1.50,0,length*.48,.47,beam*.59,m.white);
   box(-.19,1.58,r*.61,length*.37,.19,.027,m.darkGlass);box(-.19,1.58,-r*.61,length*.37,.19,.027,m.darkGlass);
   box(-.55,1.77,0,length*.35,.065,beam*.52,m.wood);
   rod([mid,1.2,0],[mid,mast,0],.042,m.zinc);
   rod([mid,3.3,0],[-length*.32,3.3,0],.047,m.zinc);
   rod([mid,mast-.12,0],[length*.49,1.71,0],.013,m.zinc,5);
   rod([mid,mast-.16,0],[-length*.49,1.47,0],.013,m.zinc,5);
   rod([mid,mast-.5,0],[mid-.27,1.36,r*.89],.012,m.zinc,5);
   rod([mid,mast-.5,0],[mid-.27,1.36,-r*.89],.012,m.zinc,5);
   rod([mid,mast*.62,-.74],[mid,mast*.62,.74],.016,m.iron,6);
   box(-.77,3.32,0,length*.39,.245,.28,color);
  }else{
   for(let floor=0;floor<(kind===1?2:1);floor++){
    const y=(kind===1?2.95:2.81)+floor*2.04,wl=length*(kind===2?.39:floor===0?.67:.51),wr=r*(kind===2?.71:floor===0?.86:.77);
    const shift=-length*(floor===0?.09:.12);
    box(shift,y,0,wl,1.94,2*wr,m.white);
    box(shift,y+.96,0,wl+.28,.18,2*wr+.34,m.white);
    for(let j=0;j<Math.round(wl/1.78);j++)for(const sign of [-1,1]){
     const at=shift-wl*.5+.9+j*1.78;
     if(at>shift+wl*.5-.73)continue;
     box(at,y+.135,sign*(wr+.021),1.48,1.18,.058,(j*3+floor)%11===2?m.warmGlass:j%5===3?m.blueGlass:m.darkGlass);
     box(at,y-.43,sign*(wr+.07),1.63,.046,.09,m.zinc);
    }
    const front=shift+wl*.5+.04;
    for(let i=-2;i<=2;i++){
     box(front,y+.13,i*wr*.40,.08,1.08,wr*.336,m.darkGlass);
     box(front+.062,y-.40,i*wr*.40,.07,.038,wr*.35,m.iron);
    }
   }
   if(kind===2){
    box(-length*.09,3.86,0,length*.42,.12,beam*.77,m.green);
    rod([-length*.08,3.79,0],[-length*.08,5.50,0],.042,m.iron,8);
    rod([-length*.08,4.80,-.54],[-length*.08,4.80,.54],.032,m.zinc,8);
    box(length*.26,1.30,0,length*.21,.34,beam*.57,m.wood);
    box(-length*.318,1.79,0,1.22,.89,1.23,m.zinc);
    box(-length*.318,2.18,0,1.31,.13,1.28,m.iron);
    for(const s of [-1,1]){
     for(const q of [-.20,.13]){
      const geom=new T.TorusGeometry(.34,.113,7,13);
      put(geom,m.iron,q*length,.59,s*r*.95,0,0,0);
     }
     box(length*.05,.64,s*r*.955,length*.67,.145,.102,color);
    }
   }else{
    box(-length*.10,6.21,0,length*.36,.23,beam*.72,m.navy);
    box(-length*.275,6.14,0,.26,.83,beam*.64,m.stripe);
    box(-length*.13,7.22,0,.89,1.64,.71,m.white);
    rod([-length*.13,7.83,0],[-length*.13,9.42,0],.052,m.zinc);
    rod([-length*.13,8.64,-.63],[-length*.13,8.64,.63],.047,m.white);
    for(const s of [-1,1]){
     for(let j=0;j<3;j++){
      const u=-length*.41+2.2*j;
      box(u,4.21,s*r*.97,1.4,.34,.37,m.signal)
     }
     box(length*.12,1.61,s*(r*.98),length*.28,.16,.09,m.navy);
    }
   }
  }
  for(const sign of [-1,1]){
   const span=kind===0?8:13;
   let last;
   for(let i=0;i<=span;i++){
    const u=length*(-.465+.925*i/span),z=sign*r*(i===0?.67:i===span?.45:i>=span-1?.72:.97);
    const y=(kind===0?1.26:1.84)+(i>=span-1?.22:0);
    rod([u,y,z],[u,y+.61,z],.025,m.zinc,5);
    if(last)rod(last,[u,y+.61,z],.019,m.zinc,5);
    last=[u,y+.61,z];
   }
   for(let i=0;i<4;i++)if(kind>0)put(new T.CylinderGeometry(.11,.11,.37,7),m.iron,-length*.35+i*length*.18,.50,sign*r*1.01,0,0,0);
  }
  }
  for(const [mat,geos] of by){
   const geom=mergeGeometries(geos);geos.forEach(g=>g.dispose());
   const mesh=new T.Mesh(geom,mat);
   mesh.castShadow=design?(!mat.transparent&&[palette.yacht,palette.ferry,palette.white,palette.marine,palette.roof].includes(mat)):kind!==0;
   mesh.receiveShadow=!mat.transparent;
   g.add(mesh);
  }
  g.position.set(x,-2.03,z);g.rotation.y=yaw;k.group.add(g);
  objects.push({g,x,z,yaw,kind});
 }
 boat(196,-6,.205,27,8.5,1,m.navy,{name:'GLORY',label:'MBTA Glory commuter ferry'});
 boat(263,-24,.222,27,8.5,1,m.navy,{name:'CHAMPION',label:'MBTA Champion commuter ferry'});
 boat(333,-60,1.95,12.50,3.68,2,m.signal,{name:'ENCORE',label:'Encore harbor shuttle'});
 boat(112,-103,.215,16.25,5.84,2,m.navy);
 // Berths on the north side, visible through the break between Chart
 // House and the hotel. Keep bows clear of the access ramp.
 for(let i=0;i<5;i++){
  const x=138+i*8,z=-113-(i===3?2:0);
  boat(x,z,1.70+i*.031,12.37+random(i+53)*3.56,3.81,0,i%2?m.navy:m.stripe);
 }
 boat(216,-86,.25,25,7.15,1,m.navy,{name:'HARBOR EXPRESS',label:'Harbor express ferry',scale:.907});
 for(let i=0;i<7;i++){
  const x=259+i*8.11,z=-92-i*2.97;
  boat(x,z,1.68+i*.059,9.22+3.5*random(i+42),3.3+random(i+15)*1.3,0,i%2?m.stripe:m.navy);
 }
 for(let i=0;i<(k.quality==='low'?2:6);i++)boat(442+i*40,74+(random(i*11)*107),2.1+random(i*31),9.1+random(i)*3.1,2.7+random(i*8),0,m.stripe);
 return {update({time=0}){for(const {g,x,z,yaw,kind} of objects){
  const swell=.72+kind*.13,theta=time*swell+x*.124+z*.274;
  g.position.y=-2.11+Math.sin(theta)*(.061+kind*.025);
  g.rotation.set(.019*Math.sin(theta*.63),yaw+.012*Math.sin(theta*.32),.009*Math.cos(theta*.71));
  g.position.x=x+.08*Math.cos(theta*.37);g.position.z=z+.16*Math.sin(theta*.53);
 }},dispose(){for(const {g} of objects)g.traverse(o=>o.geometry?.dispose());for(const r of owned)r.dispose()}};


}
export function harborFixtures(k,m){
 const T=k.THREE;
 function chain(a,b,y=.62,n=9,sag=.196){
  let last=[a[0],y,a[1]];
  for(let j=1;j<=n;j++){
   const u=j/n,here=[a[0]+u*(b[0]-a[0]),y-4*sag*u*(1-u),a[1]+u*(b[1]-a[1])];
   k.rod(last,here,.021,m.iron,6);
   if(j%4===2)k.box(here[0],here[1]-.017,here[2],.047,.05,.038,m.bronze);
   last=here;
  }
 }
 function rail(a,b,spacing=2.71){
  const N=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/spacing));
  let last;
  for(let i=0;i<=N;i++){
   const p=[a[0]+(b[0]-a[0])*i/N,a[1]+(b[1]-a[1])*i/N];
   k.cyl(p[0],.35,p[1],.080,.088,.71,m.iron,11);
   k.cyl(p[0],.735,p[1],.059,.091,.065,m.iron,10);
   k.cyl(p[0],.03,p[1],.14,.16,.06,m.bronze,12);
   if(last)chain(last,p);
   last=p;
  }
 }
 function bollard(x,z){
  k.cyl(x,.125,z,.146,.203,.25,m.iron,12);
  k.cyl(x,.27,z,.116,.122,.25,m.rust,12);
  k.cyl(x,.41,z,.181,.173,.11,m.iron,12);
 }
 function cleat(x,z,dir=YAW){
  k.box(x,.087,z,.54,.174,.22,m.iron,dir);k.box(x,.199,z,.59,.093,.22,m.iron,dir);
  for(const s of [-1,1]){const [X,Z]=turn(x,z,s*.26,0);k.cyl(X,.25,Z,.048,.042,.11,m.rust,10)}
 }
 function float(a,b,width){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),ang=-Math.atan2(dz,dx);
  const ux=-dz/len,uz=dx/len,cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2;
  k.box(cx,-1.59,cz,len,.33,width,m.wood,ang);
  for(let i=.17;i<len;i+=.31){
   const x=a[0]+i*dx/len,z=a[1]+i*dz/len;
   k.box(x,-1.382,z,.302,.082,width+.028,i%9<3?0x8d7860:i%8<3?0x746651:0x85725a,ang);
  }
  for(const s of [-1,1]){
   k.box(cx+s*ux*(width*.5+.06),-1.43,cz+s*uz*(width*.5+.06),len+.03,.18,.14,m.iron,ang);
   for(let i=1.56;i<len-.91;i+=13.27){
    const x=a[0]+i*dx/len+s*ux*width*.49,z=a[1]+i*dz/len+s*uz*width*.49;
    k.cyl(x,-1.06,z,.194,.209,2.02,m.wood,10);k.cyl(x,-.026,z,.144,.202,.077,m.iron,10);
   }
  }
 }
 function gangway(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ux=-dz/L,uz=dx/L;
  for(const s of [-1,1]){
   const ax=a[0]+s*ux*.81,az=a[1]+s*uz*.81,bx=b[0]+s*ux*.81,bz=b[1]+s*uz*.81;
   for(const y of [0,.52,1.05])k.rod([ax,y,az],[bx,y-1.36,bz],.043,m.zinc,8);
   for(let i=0;i<=10;i++){
    const u=i/10,x=ax+u*(bx-ax),z=az+u*(bz-az),y=-1.36*u;
    k.rod([x,y,z],[x,y+1.05,z],.032,m.zinc,8);
    if(i<10)k.rod([x,y,z],[x+(bx-ax)/10,y+.915,z+(bz-az)/10],.018,m.zinc,6);
   }
  }
  for(let i=0;i<L/.164;i++){
   const u=(i+.5)*.164/L; if(u>1)break;
   k.box(a[0]+u*dx,-u*1.36,a[1]+u*dz,.160,.058,1.65,m.wood,-Math.atan2(dz,dx));
  }
 }
 // Large ferries tie up below the walk, using floats and down-sloping public
 // boarding ramps; ladders, fender timbers and chains line the walk.
 float([114,2.7],[285,-31.6],3.12);
 for(const p of [[137,-6],[188,-16],[237,-26],[275,-32]])gangway(p,[p[0]+7.6,p[1]+6.2]);
 float([131,-102],[175,-104],1.65);
 for(let x=134;x<=174;x+=8)float([x,-103-(x-134)*.04],[x-2.7,-122],.84);
 gangway([144,-95.5],[152,-103]);
 float([151,-87],[217,-104],3.15);gangway([195,-78],[203,-92]);
 float([246,-91],[326,-101],1.85);
 for(let t=0;t<8;t++){const a=[246+t*10,-92-t*1.25];float(a,[a[0]-2.9,a[1]-17.7],.90)}
 rail([85,4.24],[319.5,-42]);rail([323.2,-45.2],[320.15,-65.15]);rail([323.9,-68],[322.45,-87]);rail([320.6,-89.2],[266,-78.4]);
 for(let x=88;x<321;x+=13.8){const z=4.36-(x-88)*.194;bollard(x,z);cleat(x+1.48,z-.74);
  if(x%3>1.4){k.box(x-.73,-.98,z+.19,.44,2.09,.36,m.wood,YAW);k.box(x+.73,-.98,z+.19,.44,2.09,.36,m.wood,YAW)}
 }
 // A lifering box and stainless vertical ladder are visible above the tide.
 for(const [x,z] of [[122,-3],[212,-20],[301,-42]]){
  k.box(x,.66,z,.085,1.32,.085,m.iron);
  k.box(x,1.11,z,.61,.55,.065,m.signal,YAW);
  k.cyl(x+.03,1.15,z+.05,.17,.17,.06,m.white,12);
  for(const s of [-1,1])k.rod([x+s*.24,.17,z+.17],[x+s*.24,-2.39,z+.17],.039,m.zinc);
  for(let u=0;u<8;u++)k.rod([x-.24,-.19-u*.257,z+.17],[x+.24,-.19-u*.257,z+.17],.025,m.zinc,7);
 }
 const lightPoints=[[23,-9],[53,-12],[90,-12],[123,-17],[151,-20],[201,-22.2],[234,-27.1],[268,-35.1],[287,-39.4],[312,-46.5],[311,-80],[278,-73]];
 const patches=[],uv=[];
 for(const [x,z] of lightPoints){
  k.lamp(x,0,z,4.45);
  const r=5.0;
  patches.push(x-r,.018,z-r,x-r,.018,z+r,x+r,.018,z+r,x-r,.018,z-r,x+r,.018,z+r,x+r,.018,z-r);
  uv.push(0,0,0,1,1,1,0,0,1,1,1,0)
 }
 const patchGeom=new T.BufferGeometry();
 patchGeom.setAttribute('position',new T.Float32BufferAttribute(patches,3));
 patchGeom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const patchMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  uniforms:{night:{value:0},rain:{value:0}},vertexShader:'varying vec2 cell; void main(){cell=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 cell; uniform float night,rain;
  void main(){float r=length(cell-.5)*2.;float f=max(0.,1.-r);
  float falloff=f*f*(.81+.21*rain)*night; gl_FragColor=vec4(vec3(.263,.193,.132)*falloff,falloff*.71);}`});
 const patch=new T.Mesh(patchGeom,patchMat);patch.renderOrder=3;k.group.add(patch);
 for(const [x,z,yaw] of [[34,-9,YAW],[61,-11,YAW],[94,-11,YAW],[119,-17,YAW],[141,-21,YAW],[210,-23,YAW+Math.PI],[247,-30,YAW+Math.PI],[294,-67,1.8],[313,-72,1.6]]){
  k.bench(x,0,z,yaw);
 }
 for(const [x,z,h] of [[18,-10,5.4],[32,-13,6.12],[43,-15,5.5],[68,-20,6.12],[97,-18,6.6],[126,-21,6.7],[143,-24,6.8],[151,-27,6.17],[83,35,6.4],[75,25,5.2],[85,20,5.4]]){
  k.box(x,-.011,z,2.24,.051,2.15,m.mulch,YAW);k.tree(x,0,z,h,1321+x*130+z*23);
 }
 for(let i=0;i<17;i++){
  const x=3+random(i*18)*64,z=-77-random(i*11)*118;
  if(x<24&&z>-102)continue;
  k.tree(x,0,z,5.9+random(i*31)*5.15,213+i*7)
 }
 const frame=(x,z,u,y,v,w,h,d,mat)=>{const a=turn(x,z,u,v);k.box(a[0],y,a[1],w,h,d,mat,YAW)};
 function kiosk(x,z,side,lines,len=5,d=3){
  frame(x,z,0,1.45,0,len,2.9,d,m.finish);
  frame(x,z,0,3.04,0,len+.53,.29,d+.6,m.green);
  frame(x,z,0,1.56,side*(d*.5+.049),len*.72,1.34,.077,m.darkGlass);
  frame(x,z,0,2.54,side*(d*.5+.102),len*.76,.56,.045,m.labelMaterial(lines,'#e4e6db','#374740',32));
  frame(x,z,0,1.07,side*(d*.5+.22),len*.74,.13,.40,m.granitePale)
 }
 kiosk(97,1.38,-1,['HARBOR CRUISES','TICKETS'],6.0);
 kiosk(142,-1.16,-1,['FERRY TERMINAL'],5.3,2.9);
 // Outer MBTA egress pavilion, modest and set back by the marina edge.
 const px=289,pz=-74;
 frame(px,pz,0,.39,0,11.11,.78,6.1,m.granite);
 frame(px,pz,0,1.54,0,10.51,2.16,5.52,m.glass);
 for(let i=0;i<8;i++){
  const u=-5.0+i*1.43;
  for(const v of [-2.75,2.75])frame(px,pz,u,1.7,v,.069,2.57,.112,m.zinc);
 }
 frame(px,pz,0,2.74,0,11.21,.18,6.16,m.slate);
 for(let u=-4.8;u<5;u+=1.4)frame(px,pz,u,2.73,2.86,.059,.15,.69,m.zinc);
 // Accessible visitor map and a small marine exhibit panel on the pier.
 for(const [x,z,lines] of [[105,-4,['BOSTON HARBORWALK','LONG WHARF']],[277,-33.6,['LONG WHARF','PUBLIC WATERFRONT']],[58,23.4,['WATERFRONT','AQUARIUM   →']]]){
  const ink=m.labelMaterial(lines,'#ede9d7','#273730',35);
  frame(x,z,0,1.19,0,1.1,.72,.185,m.iron);
  frame(x,z,0,1.22,.105,1.045,.68,.029,ink);
  for(const u of [-.48,.48])frame(x,z,u,.49,0,.062,.997,.062,m.iron);
 }
 // Bronze drains, access covers, curb slots and sprinklers break up the
 // stop-level paving where pedestrians actually see the details.
 for(const [x,z] of [[-8,9.7],[20,3.9],[37,-3.2],[63,-1.4],[86,-6.1],[104,-8.8],[138,-13],[163,-19],[215,-30],[241,-37],[286,-45.2]]){
  k.box(x,.011,z,.63,.022,.45,m.iron,YAW);
  for(let i=0;i<9;i++){const [X,Z]=turn(x,z,-.265+i*.068,0);k.box(X,.029,Z,.035,.013,.39,m.zinc,YAW)}
  k.cyl(x+.91,.001,z+.11,.402,.404,.005,m.bronze,24);
  for(let i=0;i<10;i++){const X=x+.91+.29*Math.sin(i*.62832),Z=z+.11+.29*Math.cos(i*.62832);k.cyl(X,.016,Z,.025,.029,.012,m.iron,7)}
 }
 for(const [x,z] of [[-12.4,6.2],[-12.4,7.8],[23.4,8.8],[55.7,-12.8],[58.1,46.1]]){
  for(let i=0;i<3;i++){
   const px=x+i*.64;
   k.rod([px,0,z-.30],[px,.78,z-.30],.032,m.zinc,8);
   k.rod([px,.78,z-.30],[px,.86,z-.21],.033,m.zinc,8);
   k.rod([px,.86,z-.21],[px,.86,z+.21],.033,m.zinc,8);
   k.rod([px,.86,z+.21],[px,.78,z+.30],.033,m.zinc,8);
   k.rod([px,.78,z+.30],[px,0,z+.30],.032,m.zinc,8);
  }
 }

 // Flag at the outer plaza. Canvas art, not an imported photo.
 k.cyl(313,7.45,-69,.041,.112,14.9,m.white,12);
 k.cyl(313,.16,-69,.29,.35,.31,m.granite,13);
 k.cyl(313,14.94,-69,.066,.072,.135,m.bronze,10);
 const f=new T.PlaneGeometry(2.43,1.36,32,12);
 const pos=f.attributes.position;
 for(let i=0;i<pos.count;i++){
  const u=Math.max(0,pos.getX(i)+1.215);
  pos.setY(i,pos.getY(i)-.39*Math.pow(u/2.43,1.6));
  pos.setZ(i,.14*Math.sin(u*4.93+pos.getY(i)*1.95)*Math.min(1,u*5));
 }
 f.computeVertexNormals();
 const flag=m.labelMaterial([' '],'#ece7dd','#e8e3db',48);
 const flagCtx=flag.map.image.getContext('2d'),W=flag.map.image.width,H=flag.map.image.height;
 for(let i=0;i<13;i++){flagCtx.fillStyle=i%2?'#efead8':'#a74848';flagCtx.fillRect(0,H*i/13,W,H/13+.4)}
 flagCtx.fillStyle='#374f65';flagCtx.fillRect(0,0,W*.40,H*7/13+.3);
 flagCtx.fillStyle='#ebe8d9';
 for(let row=0;row<9;row++)for(let i=0;i<(row%2?5:6);i++){
  const x=12+(i+(row%2?.5:0))*34,y=4+row*7.3;
  flagCtx.beginPath();for(let j=0;j<10;j++){const t=j*Math.PI/5,r=j%2?1.24:2.5;const a=x+r*Math.sin(t),b=y+r*Math.cos(t);if(j)flagCtx.lineTo(a,b);else flagCtx.moveTo(a,b)}
  flagCtx.fill();
 }
 flag.map.needsUpdate=true;flag.side=T.DoubleSide;
 const flagObject=new T.Mesh(f,flag);flagObject.position.set(314.215,14.05,-69.03);flagObject.rotation.y=.14;k.group.add(flagObject);
 return {update({night=0,rain=0}){patchMat.uniforms.night.value=Math.max(0,night);patchMat.uniforms.rain.value=rain;
  patch.visible=night>.02;
 },dispose(){patchGeom.dispose();patchMat.dispose();f.dispose()}};
}

// Close-up dock furnishings: original decals, readable signs and hardware.
export function waterfrontStreetProps(k,m){
 const T=k.THREE;
 const n=(v)=>{const x=Math.sin(v*271.231+.33)*41413.137;return x-Math.floor(x)};
 const C=.978,S=.208;
 function local(x,z){
  const coord=(u,y,v)=>[x+C*u+S*v,y,z-S*u+C*v];
  return {coord,box:(u,y,v,w,h,d,material,turn=0)=>{
   const p=coord(u,y,v);k.box(...p,w,h,d,material,.209+turn)
  },tube:(a,b,r,p,sides=8)=>k.rod(coord(...a),coord(...b),r,p,sides)}
 }
 // A correctly proportioned traffic signal and pedestrian wait sign at
 // the street, where the visitor turns away from downtown to the wharf.
 for(const [x,z,rot] of [[-15.3,-5.4,1],[-9.9,15.2,-1]]){
  const {box:b,tube}=local(x,z);
  k.cyl(x,2.46,z,.064,.074,4.93,m.steel,12);
  k.cyl(x,.11,z,.152,.19,.22,m.iron,12);
  tube([0,4.78,0],[rot*1.99,4.78,0],.064,m.zinc,8);
  b(rot*2.06,4.30,.047,.208,.63,.196,m.iron);
  for(let i=0;i<3;i++){
   const u=rot*2.06,y=4.50-.203*i;
   b(u,y,.169,.127,.127,.193,m.slate);
   b(u,y,.223,.112,.112,.027,[m.signal,m.bronze,m.green][i]);
   b(u,y+.072,.242,.15,.047,.26,m.iron);
  }
  b(.11,2.17,.049,.14,.34,.14,m.iron);
  b(.119,2.19,.139,.098,.18,.017,m.signal);
 }
 const {box:signBox,tube}=local(-14.8,-5.6);
 tube([0,4.94,0],[0,5.31,0],.037,m.zinc);
 const state=m.labelMaterial(['STATE ST'],'#eeeccd','#426c54',64);
 signBox(1.11,5.188,.036,1.84,.38,.039,state);
 // An annotated shelter sign, placards and real lamp silhouettes instead
 // of floating text; the forward path stays clear.
 for(const [x,z,n,d] of [[26.5,9.7,'LONG WHARF','HARBORWALK'],[75,4.8,'FERRIES','BOSTON HARBOR'],[107,72,'AQUARIUM','ENTRANCE'],[303,-76.5,'BOSTON HARBOR','PUBLIC VIEW']]){
  const {box,tube}=local(x,z);
  tube([0,.06,0],[0,1.57,0],.062,m.iron,11);
  const sign=m.labelMaterial([n,d],'#e8e8df','#354b51',32);
  box(0,1.46,.027,.89,.50,.083,m.iron);
  box(0,1.46,-.029,.812,.421,.017,sign);
 }
 function waste(x,z,shape=0){
  const mat=shape?m.green:m.iron;
  k.cyl(x,.40,z,.327,.296,.80,mat,20);k.cyl(x,.818,z,.36,.37,.096,mat,20);
  k.cyl(x,.862,z,.252,.28,.024,m.iron,20);
  for(let i=0;i<14;i++){
   const a=i/14*Math.PI*2,X=x+.315*Math.sin(a),Z=z+.315*Math.cos(a);
   k.rod([X,.18,Z],[X,.739,Z],.015,m.zinc,6);
  }
 }
 [[15.5,9.75],[37,-12.7],[70,-10.7],[104,-1.8],[156,-24.3],[203,-19],[248,-33],[289,-39],[307,-72.7],[112,90.2]].forEach((a,i)=>waste(...a,i%2));
 // Dock rental/transit context: small waterfront bike rack with thin wire
 // wheels, actual tires/hubs, pedals, welds and grips, not car silhouettes.
 const rack=local(60.2,-12.0),A=rack.coord;
 for(let i=0;i<4;i++){
  const v=i*.63,xOffset=(i%2)*.11,g=new T.Group();
  const paint=[m.navy,m.signal,m.green,m.slate][i],r=.32;
  const tor=new T.TorusGeometry(r,.027,6,21);
  const [x,y,z]=A(xOffset,0,v);g.position.set(x,y,z);g.rotation.y=.209;
  for(const u of [-.51,.55]){
   const t=new T.Mesh(tor,m.iron);t.position.set(u,.351,0);g.add(t);
   const t2=new T.Mesh(new T.TorusGeometry(.294,.008,4,19),m.zinc);t2.position.set(u,.351,.01);g.add(t2);
   for(let n=0;n<9;n++){
    const a=n/9*Math.PI*2,phi=v;
    k.rod(A(u+xOffset,.351,phi),A(u+r*.901*Math.sin(a)+xOffset,.351+r*.901*Math.cos(a),phi),.006,m.zinc,4);
   }
  }
  const edges=[ [ [-.51,.351,0],[-.18,.78,0] ],[[-.18,.78,0],[.35,.70,0]],[[.35,.70,0],[.55,.351,0]],[[.35,.70,0],[.004,.397,0]],[[.004,.397,0],[-.51,.351,0]],[[.004,.397,0],[-.18,.78,0]],[[-.18,.78,0],[-.223,.878,0]],[[.35,.70,0],[.394,.94,0]] ];
  for(const [a,b] of edges){const pos=t=>A(t[0]+xOffset,t[1],t[2]+v);k.rod(pos(a),pos(b),.022,paint,7)}
  rack.box(xOffset-.223,.884,v,.20,.04,.14,m.iron);
  rack.tube([xOffset+.393,.92,v-.167],[xOffset+.393,.92,v+.165],.019,m.iron,6);
  rack.tube([xOffset+.004,.390,v-.12],[xOffset+.004,.390,v+.12],.017,m.zinc,6);
  k.group.add(g);
 }
 // Foot-level breakup from worn brick, damp lines around quay copings,
 // old utility patches and tide discolouring. One batched transparent draw.
 const vertices=[],uv=[],push=(x,z,r,s)=>{
  vertices.push(x-r,.005,z-s,x-r,.005,z+s,x+r,.005,z+s,x-r,.005,z-s,x+r,.005,z+s,x+r,.005,z-s);
  uv.push(0,0,0,1,1,1,0,0,1,1,1,0)
 };
 for(let i=0;i<110;i++){
  const X=12+n(i*17.95)*308,Z=-2.4-.205*X+6.8*(n(i*70.9)-.5);
  if(X<61&&Z< -7.9)continue;
  push(X,Z,.22+n(i*17.1)*.82,.10+n(i+45)*.56);
 }
 for(let i=0;i<75;i++){
  const X=92+3.04*i,Z=4.24-(X-87)*.197;
  push(X,Z-.46-n(i*5)*.41,.22+n(i*4)*.66,.10+n(i*2)*.26);
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  uniforms:{darken:{value:.38}},
  vertexShader:'varying vec2 pix; varying vec2 word;void main(){pix=uv;word=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 pix; varying vec2 word;uniform float darken;
  void main(){vec2 p=pix*2.-1.;
  float grain=fract(sin(dot(word,vec2(12.667,35.124))*2391.3)*9511.8);
  float q=clamp(1.-dot(p,p)+.22*sin(word.x*31.1)*sin(word.y*30.39),0.,1.);
  gl_FragColor=vec4(vec3(.07,.061,.047),pow(q,2.)*(.34+grain*.43)*darken);}`
 });
 const patches=new T.Mesh(geom,mat);patches.renderOrder=2;k.group.add(patches);
 return {update({night=0,rain=0}){mat.uniforms.darken.value=(.37+rain*.27)*(1.-night*.59)},dispose(){
  geom.dispose();mat.dispose()
 }};
}
