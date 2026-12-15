import {streetRect,streetBand} from './street-navigation.js';
import {serviceCourt} from './landmark-wharf-court.js';
import {windTexture,harborWind,harborMirrorCache} from './harbor-wind.js';
import {compactWharfKit} from './landmark-wharf-batch.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {makeWharfMaterials} from './landmark-wharf-surfaces.js';
import {marriott,chartHouse,customHouseBlock,aquarium,contextBuildings} from './landmark-wharf-architecture.js';
import {harborBoats,harborFixtures,waterfrontStreetProps} from './landmark-wharf-maritime.js';

// Distances in meters from the Aquarium waterfront MBTA entrance, x east, z south.
// The route occupies the south (public) Harborwalk only; docks/ramps are scenery.
const route=[[0,0],[-3.5,.74],[-5,4.8],[-1.2,7.9],[7.8,6.2],[16.5,4.6],[24,-1.7],[36,-5],[46,3.9],[54,11.5],[65,7.5],[71,-2.6],[85,-3.3],[108,-8],[126,-12],[147,-17],[153,-18.2],[175,-22.4],[197,-26.7],[220,-32.4],[247,-38.5],[268,-43.4],[289,-48.5],[306,-53.0],[303,-62.5]];
export const district={
 id:'wharf',out:[-.978,.208],route,width:2.35,
 navigation:()=>({
  // The land under the high-detail harborwalk. The short band at the
  // threshold covers the open headhouse's landing, not the stair hole.
  surfaces:[wharf,approach,marriottPlaza,aquariumPlaza,terrace,dockTop,
   streetBand([2.3,-.48],[-4.4,.94],1.18),streetBand([-3.5,.74],[-5,4.8],3.1),
   streetBand([-5,4.8],[7.8,6.2],3.45),streetBand([7.8,6.2],[22,4.6],4.2)],
  solids:[
   streetRect(0,-36,136.5,0).map(([u,v])=>along(-4,-9,u,v)),
   streetRect(0,-11.4,24.4,0).map(([u,v])=>along(165.1,-33.1,u,v)),
   streetRect(-2.575,-5.885,.075,-1.555).map(([u,v])=>along(165.1,-33.1,u,v)),
   streetRect(0,-19.9,71.05,0).map(([u,v])=>along(195.2,-33.4,u,v)),
   streetRect(4,-9.5,84,33.5).map(([u,v])=>along(140,59,u,v)),
  ]
 }),
 paths:[
  {points:[[36,-5],[37,1],[38,7],[42,14],[48,17],[60,19],[70,15],[72,4],[71,-2.6]],width:2},
  {points:[[60,19],[63,33],[64,48],[70,66],[84,77],[105,83],[118,85],[124,85]],width:2.25},
  {points:[[85,-3.3],[78,-8],[75,-12],[71,-16],[68,-20]],width:1.65},
  {points:[[268,-43.4],[281,-53.2],[299,-56],[313,-61],[314.8,-70],[313.2,-79.4]],width:2.25},
  {points:[[306,-53.0],[309,-48.5],[316.7,-47.7],[319.3,-53.3],[313,-61]],width:1.55},
 ],
 stops:[
  {at:[54,11.5],look:[87,-31],pitch:.314,name:'The sloped brick hotel',note:'The Marriott’s steep roof is a grid of inset dormer windows.'},
  {at:[71,-2.6],look:[199,58],pitch:.016,name:'Central Wharf',note:'The New England Aquarium is across the slip on Central Wharf.'},
  {at:[153,-18.2],look:[176,-40],pitch:.19,name:'Chart House',note:'The brick Chart House stands on this wharf just west of Custom House Block.'},
  {at:[220,-32.4],look:[241,-53],pitch:.188,name:'Custom House Block',note:'The granite-fronted Custom House Block was completed in 1848.'},
  {at:[303,-62.5],look:[594,-183],pitch:-.064,name:'Outer Long Wharf',note:'Stand by the compass rose and look out toward East Boston.'},
 ],
 floor(){return 0}
};
const wharf=[[80,37],[83,37],[84,16],[87,16],[86,5],[325,-41],[321,-65],[326,-66],[323,-91],[256,-80],[258,-70],[209,-59],[204,-75],[201,-74],[196,-80],[193,-88],[192,-97],[174,-98],[165,-103],[101,-91],[98,-97],[80,-94]];
const mainland=[[-1100,-650],[80,-650],[80,-295],[70,-222],[69,-136],[80,-94],[80,37],[83,61],[202,37],[261,25],[267,54],[259,78],[243,96],[223,91],[176,101],[169,93],[147,99],[115,103],[109,109],[122,173],[181,166],[205,271],[146,318],[170,450],[155,660],[-1100,660]];
const northPier=[[82,-235],[93,-245],[173,-210],[182,-181],[301,-214],[297,-229],[241,-217],[236,-242],[211,-253],[81,-306]];
const along=(lx,lz,u,v)=>[lx+u*.9781476+v*.2079117,lz-u*.2079117+v*.9781476];
const terrace=[[-24,-8],[95,-31],[278,-67],[274,-46],[90,-8],[22,6],[-23,10]];
const marriottPlaza=[[14,10],[83,-5],[84,13],[78,31],[45,35],[35,23],[12,25]];
const aquariumPlaza=[[51,18],[72,17],[76,42],[83,60],[123,49],[141,62],[142,88],[79,93],[62,72],[48,57]];
const dockTop=[[268,-44],[295,-79],[323,-87],[325,-65],[321,-65],[324,-42],[292,-36]];
const approach=[[-11,-7],[13,-8],[36,-14],[71,-22],[82,-23],[80,37],[62,39],[50,23],[24,12],[-11,12]];

// World-meter UVs so seams and board widths do not stretch on triangulated polygons.
function flat(k,poly,y,mat,us=1,vs=1,turn=0){
 const T=k.THREE,C=Math.cos(turn),S=Math.sin(turn);
 const sh=poly.map(([x,z])=>new T.Vector2(x,z));
 const tris=T.ShapeUtils.triangulateShape(sh,[]);
 const p=[],uv=[];
 for(const tri of tris){for(const i of [tri[0],tri[2],tri[1]]){const [x,z]=poly[i];p.push(x,y,z);uv.push((x*C-z*S)/us,(z*C+x*S)/vs)}}
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;k.group.add(mesh);return mesh;
}
function strip(k,a,b,half,y,mat,turn=0){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),u=-dz/l*half,v=dx/l*half;
 return flat(k,[[a[0]+u,a[1]+v],[b[0]+u,b[1]+v],[b[0]-u,b[1]-v],[a[0]-u,a[1]-v]],y,mat,2.7,2.6,turn);
}
function edge(k,a,b,m,ofs=0){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx);
 if(len<=1)return;
 const cx=(a[0]+b[0])/2+ofs*(-dz/len),cz=(a[1]+b[1])/2+ofs*(dx/len);
 k.box(cx,-.13,cz,len,.25,.52,m.coping,yaw);
 k.box(cx,-1.28,cz,len,2.1,.72,m.seawall,yaw);
 for(let i=.9;i<len-.45;i+=1.91){
  const p=(i+.16*Math.sin(i*2.73))/len,x=a[0]+dx*p,z=a[1]+dz*p;
  k.box(x,-.47,z,.039,.37,.77,0x555b57,yaw);
  if(i%5>2)k.box(x,-1.09,z,.08,1.14,.77,0x454845,yaw);
 }
}
function crosswalk(k,x,z,l,w,m){
 const p=(a,b)=>along(x,z,a,b);
 for(let i=-l/2+.39;i<l/2;i+=.94)flat(k,[p(i,-w*.5),p(i+.38,-w*.5),p(i+.38,w*.5),p(i,w*.5)],-.0235,m.paint);
}
function compass(k){
 const T=k.THREE,canvas=document.createElement('canvas');
 canvas.width=canvas.height=1024;const ctx=canvas.getContext('2d');
 const x=512,r=(a,n)=>[x+Math.sin(a)*n,x-Math.cos(a)*n];
 const ring=(radius,width,ink)=>{ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,x,radius,0,Math.PI*2);ctx.stroke()};
 const fill=(pts,color)=>{ctx.fillStyle=color;ctx.beginPath();for(const [i,p] of pts.entries())(i?ctx.lineTo:ctx.moveTo).apply(ctx,p);ctx.closePath();ctx.fill()};
 ring(487,5,'#53473d');ring(453,8,'#855f50');ring(419,3,'#53473d');ring(353,14,'#897467');
 ring(362,3,'#514a42');ring(342,3,'#514a42');
 for(let j=0;j<32;j++){
  const a=j*Math.PI/16,ins=381-(j%4===0?15:0);
  if(j%4!==0){fill([r(a-.014,419),r(a+.014,419),r(a,ins)],'#876e5c');continue}
  const q=j%8===0?351:263,shoulder=j%8===0?75:45;
  const edge=(color,d)=>fill([[x,x],r(a+d*.52,shoulder),r(a,q)],color);
  edge('#71665b',-.999);edge('#b6a083',.999);
  const label=['N','NE','E','SE','S','SW','W','NW'][j/4],p=r(a,392);
  ctx.font='bold '+(j%8===0?'32':'19')+'px Georgia';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#615347';ctx.fillText(label,...p);
 }
 const spell=(text,radius,start,side)=>{for(let i=0;i<text.length;i++){
  const theta=start+side*(i-(text.length-1)*.5)*.062;
  const [X,y]=r(theta,radius);ctx.save();ctx.translate(X,y);ctx.rotate(theta+(side<0?Math.PI:0));
  ctx.fillStyle='#625147';ctx.font='bold 26px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text[i],0,0);ctx.restore();
 }};
 spell('LONG WHARF',469,0,1);spell('BOSTON',468,Math.PI,-1);
 ctx.fillStyle='#8c7254';ctx.beginPath();ctx.arc(x,x,35,0,Math.PI*2);ctx.fill();ring(29,2,'#524334');
 const pixels=ctx.getImageData(0,0,1024,1024),d=pixels.data;
 for(let i=0;i<d.length;i+=4)if(d[i+3]){
  const u=(i/4)%1024,v=Math.floor(i/4096);
  const y=((u*15731+v*789221)^(u*512+v*19))&31;
  d[i]+=y-16;d[i+1]+=y-16;d[i+2]+=y-16;
  d[i+3]*=.69;
 }
 ctx.putImageData(pixels,0,0);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 const mat=new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.78,polygonOffset:true,polygonOffsetFactor:-1});
 const geom=new T.PlaneGeometry(9.65,9.65),mesh=new T.Mesh(geom,mat);mesh.rotation.x=-Math.PI*.5;
 mesh.position.set(307,.006,-67);mesh.receiveShadow=true;mesh.renderOrder=2;k.group.add(mesh);
 return {dispose(){map.dispose();mat.dispose();geom.dispose()}};
}
function sea(k){
 const T=k.THREE,shader=Reflector.ReflectorShader;const sky=new T.Color(0x9ab6c3);
 const uniforms={...shader.uniforms,harborSlopes:{value:null},clock:{value:0},sun:{value:new T.Vector3(.35,.74,-.57)},skyWash:{value:sky},gloom:{value:0},wet:{value:0}};
 const waterShader={...shader,uniforms,
 vertexShader:shader.vertexShader
 .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 pWorld;')
 .replace('vUv = textureMatrix', 'pWorld = (modelMatrix * vec4(position, 1.0)).xyz; vUv = textureMatrix'),
 fragmentShader:harborWind
 };
 // Omit water beneath the mainland at Aquarium, not merely its colour:
 // a full rectangular reflector sends a floating band of harbor through
 // the stairwell when the passenger descends below the pavement. Map the
 // dry patch in the plane's pre-rotation coordinates, around [0,0].
 const ocean=new T.Shape([[-3350,-2600],[3350,-2600],[3350,2600],[-3350,2600]].map(q=>new T.Vector2(...q)));
 ocean.holes.push(new T.Path([[-1320,-92],[-1320,20],[-1190,20],[-1190,-92]].map(q=>new T.Vector2(...q))));
 const plane=new T.ShapeGeometry(ocean);
 const mirror=new Reflector(plane,{textureWidth:k.quality==='low'?256:k.quality==='medium'?448:640,textureHeight:k.quality==='low'?176:k.quality==='medium'?288:400,clipBias:.002,multisample:0,shader:waterShader});
 mirror.rotation.x=-Math.PI*.5;mirror.position.set(1250,-2.03,-40);
 mirror.name='Harbor water · moving Fresnel reflection';mirror.renderOrder=1;
 k.group.add(mirror);const u=mirror.material.uniforms;
 u.harborSlopes.value=windTexture(T);
 const reflect=mirror.onBeforeRender;
 const redraw=harborMirrorCache(k.quality);let weather='clear';
 mirror.onBeforeRender=function(renderer,scene,camera,...rest){
  // Static viewpoints can reuse the last reflection for 140 ms. The
  // filtered short waves still run every frame, independent of the mirror.
  if(camera.isPerspectiveCamera&&
     !redraw(camera,u.clock.value,u.sun.value,u.gloom.value,weather))return;
  return reflect.call(this,renderer,scene,camera,...rest);
 };
 return {update({time,night=0,rain=0,sun:s,horizon,weather:skyMode='clear'}){u.clock.value=time||0;u.gloom.value=typeof night==='number'?night:0;u.wet.value=typeof rain==='number'?rain:0;
   if(s?.isVector3)u.sun.value.copy(s).applyQuaternion(k.group.quaternion);
   weather=skyMode;
   if(horizon?.isColor)u.skyWash.value.copy(horizon).multiplyScalar(.78);
   else u.skyWash.value.set(0xa8b8bf).lerp(sky.set(0x15212f),u.gloom.value*.98);
  },dispose(){u.harborSlopes.value.dispose();mirror.dispose();plane.dispose()}};
}
export function buildDistrict(k){
 const m=makeWharfMaterials(k);
 // Waterfront top is a true polygon: water can never cover the walk, and the slip is open.
 flat(k,mainland,-.039,m.paving,3.1,3.1,.19);
 flat(k,wharf,-.029,m.paving,3.1,3.1,.208);flat(k,northPier,-.01,m.paving,4.2,3.1,.19);

 flat(k,terrace,.001,m.pavers,2.7,2.6,.208);
 flat(k,marriottPlaza,-.003,m.pavers,2.7,2.6,.208);
 flat(k,aquariumPlaza,-.002,m.pavers,2.7,2.6,.208);

 flat(k,dockTop,.001,m.plaza,3.35,3.35,.208);
 flat(k,[[-31,-216],[-60,-143],[-15,-84],[69,-80],[69,-180],[62,-210]],.018,m.mulch,3.3,3.3,.208);
 // Two street surfaces and separation at the quiet, short service segment by the ferry terminal.
 strip(k,[-33,-127],[-11,126],9.15,-.027,m.road,.07);
 strip(k,[-138,32],[68,-12],4.38,-.019,m.road,.208);
 strip(k,[39,8],[53,41],2.16,-.016,m.road,.208);
 crosswalk(k,-11,8,11,3.7,m);crosswalk(k,38,5,6.34,3.8,m);
 for(let i=-112;i<117;i+=12)strip(k,[-23+(i+121)*.084,i],[-22.53+(i+121)*.084,i+5.2],.060,-.020,m.paint);
 // Granite ledges and actual open slip between the Aquarium and Long Wharf.
 for(const poly of [wharf,northPier])for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];
  if(Math.abs(a[0]-80)<.1&&Math.abs(b[0]-80)<.1)continue;
  edge(k,a,b,m);
 }
 for(let i=0;i<mainland.length;i++){
  const a=mainland[i],b=mainland[(i+1)%mainland.length];
  if(Math.min(a[0],b[0])>67&&Math.min(a[1],b[1])>-296)edge(k,a,b,m);
 }
 // Clay pavers wrap around the west corner and run in a broad band
 // between the granite storefronts and the light grey boarding apron.
 const south=[[145,-25.68],[198,-36.97],[265,-51.19],[271,-36.28],[159,-13.08],[144,-10.09]];
 flat(k,south,.006,m.pavers,2.7,2.6,.208);
 // Granite curb and red paved dining terrace at the Gardiner Building.
 // The through path is well south of this apron; its grade doesn't change.
 const place=(u,v)=>along(165.1,-33.1,u,v);
 const apron=[[-3.17,-6.14],[24.6,-6.14],[24.6,5.36],[-1.44,5.36],[-2.02,5.23],[-2.57,4.98],[-2.95,4.54],[-3.17,3.99]].map(([u,v])=>place(u,v));
 flat(k,apron,.054,m.pavers,2.7,2.6,.208);
 for(let i=1;i<apron.length;i++){
  const a=apron[i],b=apron[(i+1)%apron.length],angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
  const d=Math.hypot(a[0]-b[0],a[1]-b[1]),parts=Math.ceil(d/1.23);
  for(let q=0;q<parts;q++){
   const u=(q+.5)/parts;
   k.box(a[0]+(b[0]-a[0])*u,.022,a[1]+(b[1]-a[1])*u,d/parts-.008,.073,.167,m.coping,angle);
  }
 }
 const inlay=compass(k),court=serviceCourt(k,m,flat);
 marriott(k,m);chartHouse(k,m);customHouseBlock(k,m);aquarium(k,m);contextBuildings(k,m);
 const fixtures=harborFixtures(k,m),street=waterfrontStreetProps(k,m);
 const boats=harborBoats(k,m),water=sea(k);
 const shadowMats=new Set([m.brick,m.chart,m.granite,m.concrete,m.aqConcrete,m.aqMetal,m.aqDarkMetal,m.roof,m.roofWarm,m.slate,m.wood,m.iron,m.green,m.conifer,m.paintGreen,m.slatedark,m.steel,m.stripe]);
 let classified=false,staticBatch;
 return {
  update(state){
   // By the first draw the kit has made its shared instance batches. Only
   // nearby structures and furnishings enter the shadow pass. Far skylines,
   // flags, rudders, labels and tiny moorings should not double draw.
   if(!classified){
    classified=true;k.group.traverse(o=>{
     if(o.isMesh&&m.has(o.material)&&!shadowMats.has(o.material))o.castShadow=false;
    });
    staticBatch=compactWharfKit(k,m);
   }
   water.update(state);boats.update(state);court.update(state);fixtures.update(state);street.update(state);staticBatch.update();
   const rain=state.rain||0,night=state.night||0;
   m.pavers.roughness=.90-.29*rain;m.plaza.roughness=.82-.31*rain;
   m.warmGlass.emissiveIntensity=.33*Math.pow(night,1.5);
   m.farMasonry.emissiveIntensity=.17*night;m.farTower.emissiveIntensity=.248*night;
  },
  dispose(){water.dispose();boats.dispose?.();inlay.dispose();court.dispose();fixtures.dispose();street.dispose();staticBatch?.dispose();m.dispose()}
 };
}
