import {dressedStone,warehouseSurface} from './street-fabric.js';
// Calibrated scans for the pavers and red walls; all other wharf textures
// are generated in local metres on demand.
export function makeWharfMaterials(k){
 const T=k.THREE, owned=[];
 const add=m=>{owned.push(m);return m};
 const m=(color,roughness=.86,metalness=0,extra={})=>add(new T.MeshStandardMaterial({color,roughness,metalness,...extra}));
 const rand=n=>{const x=Math.sin((n+.34)*193.1947)*43758.5453;return x-Math.floor(x)};
 const rgb=(c,g)=>'rgb('+c.map(x=>Math.floor(Math.max(0,Math.min(255,x*g)))).join(',')+')';
 function tex(id,color,mortar,cols,rows,j=.09,mode='run'){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle=rgb(mortar,1);ctx.fillRect(0,0,512,512);
  const w=512/cols,h=512/rows;
  for(let y=0;y<rows;y++)for(let i=-1;i<=cols;i++){
   const q=(i+1)*134+(y+1)*213+id*240,g=.86+rand(q)*.29;
   const x=(i+(mode==='run'?y%2*.5:0))*w,z=y*h,dx=1+rand(q+1)*1.4,dy=mode==='board'?1.12:1.1+rand(q+2)*1.4;
   ctx.fillStyle=rgb(color,g);ctx.fillRect(x+dx,z+dy,w-dx*1.7,h-dy*1.65);
   const shade=ctx.createLinearGradient(x,z,x+w,z+h);
   shade.addColorStop(0,'rgba(249,225,192,.16)');shade.addColorStop(.39,'rgba(229,220,200,0)');shade.addColorStop(1,'rgba(29,34,37,.20)');
   ctx.fillStyle=shade;ctx.fillRect(x+dx,z+dy,w-dx*1.7,h-dy*1.65);
   ctx.fillStyle='rgba(225,209,178,.21)';ctx.fillRect(x+dx,z+dy,w-dx*1.7,.85);
   if(mode==='board')for(let n=0;n<25;n++){
    const xx=x+w*rand(q+n*12.741),zz=z+h*rand(q+n*1.986);
    ctx.strokeStyle=n%2?'rgba(28,33,32,.12)':'rgba(238,226,183,.16)';
    ctx.beginPath();ctx.moveTo(xx,zz);ctx.bezierCurveTo(xx+6,zz+35,xx-5,zz+60,xx+3,zz+85);ctx.stroke();
   }
   for(let s=0;s<5;s++){
    const a=rand(q+s*22.24),b=rand(q+s*72.63),rad=2+rand(q+s*87.2)*Math.min(w,h)*.42;
    const cx=x+4+a*(w-8),cz=z+4+b*(h-8),gr=ctx.createRadialGradient(cx,cz,0,cx,cz,rad);
    gr.addColorStop(0,s%2?'rgba(218,202,179,'+j+')':'rgba(26,39,37,'+j+')');gr.addColorStop(1,'rgba(65,66,62,0)');
    ctx.fillStyle=gr;ctx.fillRect(x+dx,z+dy,w-dx*1.7,h-dy*1.65);
   }
  }
  const px=ctx.getImageData(0,0,512,512);
  for(let i=0;i<px.data.length;i+=4){
   const n=(rand(i*.013+id*.137)-.5)*(mode==='board'?16:36)+(rand((i>>7)*2.231)-.5)*5;
   px.data[i]+=n;px.data[i+1]+=n;px.data[i+2]+=n;
  }
  ctx.putImageData(px,0,0);
  const t=add(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;
 }
 const ground=(id,color,mortar,cols,rows,j,mode,roughness=.9)=>m(0xffffff,roughness,0,{map:tex(id,color,mortar,cols,rows,j,mode)});
 function masonry(id,color,mortar,cols,rows,width,height,gr=.16,mode='run'){
  const pattern=tex(id,color,mortar,cols,rows,gr,mode),out=m(0xffffff,.89);
  if((id===4||id===5)&&warehouseSurface(out,pattern,id===4?1.11:.919))return out;
  out.onBeforeCompile=s=>{
   s.uniforms.wharfMasonry={value:pattern};
   s.vertexShader='varying vec3 vWharfPos; varying vec3 vWharfNormal;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
    vec4 wharfPos=vec4(transformed,1.);
    vec3 wharfNormal=objectNormal;
    #ifdef USE_INSTANCING
      wharfPos=instanceMatrix*wharfPos;
      wharfNormal=mat3(instanceMatrix)*wharfNormal;
    #endif
    vWharfPos=wharfPos.xyz;
    vWharfNormal=wharfNormal;
   `);
   s.fragmentShader='uniform sampler2D wharfMasonry; varying vec3 vWharfPos; varying vec3 vWharfNormal;\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 wNormal=normalize(vWharfNormal);
    vec2 rP=vec2(dot(vWharfPos.xz,vec2(.978,-.208)),dot(vWharfPos.xz,vec2(.208,.978)));
    vec2 rN=vec2(dot(wNormal.xz,vec2(.978,-.208)),dot(wNormal.xz,vec2(.208,.978)));
    vec2 wUV=abs(wNormal.y)>.53?rP:vec2(abs(rN.x)>abs(rN.y)?rP.y:rP.x,vWharfPos.y);
    float wharfVariation=.96+.065*sin(vWharfPos.y*.87+vWharfPos.x*.53)+.042*sin(vWharfPos.z*.41-vWharfPos.y*.63-vWharfPos.x*.06);
    diffuseColor.rgb*=texture2D(wharfMasonry,wUV/vec2(${width.toFixed(3)},${height.toFixed(3)})).rgb*wharfVariation;
   `);
  };
  out.customProgramCacheKey=()=>['wharf masonry',width,height].join(' ');
  return out;
 }
 const grey=ground(1,[153,149,139],[104,105,97],4,5,.18,'run');
 const paving=add(dressedStone('slabs',3.1,3.1,.87)??ground(2,[166,157,143],[106,104,94],5,6,.12,'run'));
 const pavers=add(dressedStone('harborwalk',2.7,2.6,.97)??ground(3,[142,87,72],[103,91,74],13,21,.11,'run'));
 const brick=masonry(4,[151,92,70],[120,103,88],10,23,2.32,1.71);
 const chart=masonry(5,[141,82,62],[105,91,74],10,24,2.34,1.64);
 const granite=masonry(6,[151,145,128],[106,102,93],6,7,5.34,2.79,.19);
 const plinth=masonry(7,[119,116,102],[77,79,74],4,5,5.3,2.73,.22);
 const roof=masonry(8,[81,88,85],[62,64,61],9,16,2.4,2.26,.10);
 const roofWarm=masonry(19,[135,102,80],[89,72,59],5,14,1.1,1.1,.14);
 const granitePale=masonry(9,[180,177,157],[112,111,104],7,8,6.68,3.79,.12);
 const mulch=ground(10,[72,92,49],[75,90,56],24,29,.20,'run');
 const road=ground(11,[66,69,66],[61,65,63],1,1,.34,'stack');
 const plaza=add(dressedStone('slabs',3.35,3.35,.96)??ground(12,[164,159,145],[109,109,100],4,4,.13,'stack',.82));
 const timber=ground(13,[125,106,83],[77,71,63],15,2,.19,'board');
 const concrete=masonry(14,[175,171,150],[123,125,108],4,6,17.2,10.1,.12,'stack');
 function glazed(id,color,roughness,metalness,interior){
  const pane=m(color,roughness,metalness);
  if(id!==6)pane.userData.cityGlazing=true;
  pane.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 vWharfGlassUv; varying vec3 vWharfGlassCenter; varying vec3 vWharfGlassWorld;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
    vec4 panePosition=vec4(transformed,1.);
    vec4 paneCenter=vec4(0.,0.,0.,1.);
    #ifdef USE_INSTANCING
     panePosition=instanceMatrix*panePosition;
     paneCenter=instanceMatrix*paneCenter;
    #endif
    vWharfGlassUv=uv;
    vWharfGlassWorld=(modelMatrix*panePosition).xyz;
    vWharfGlassCenter=(modelMatrix*paneCenter).xyz;
   `);
   s.fragmentShader='varying vec2 vWharfGlassUv; varying vec3 vWharfGlassCenter; varying vec3 vWharfGlassWorld;\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
    vec3 paneNormal=normalize(inverseTransformDirection(normal,viewMatrix));
    vec3 sight=normalize(cameraPosition-vWharfGlassWorld);
    vec3 reflectedSky=reflect(-sight,paneNormal);
    float heightGradient=clamp(reflectedSky.y*.95+.53+vWharfGlassUv.y*.13,0.,1.);
    float f=pow(1.-clamp(abs(dot(paneNormal,sight)),0.,1.),3.7);
    float n=fract(sin(dot(floor(vWharfGlassCenter*3.),vec3(17.73,23.18,83.25)))*4139.481);
    float frameLift=smoothstep(.24,.8,vWharfGlassUv.y)*.026;
    float angledWall=smoothstep(-.02,.02,reflectedSky.y+.07*sin(reflectedSky.x*5.+vWharfGlassWorld.x*.012));
    vec3 environment=mix(vec3(.038,.050,.049),vec3(.24,.351,.420),heightGradient*.66+angledWall*.28);
    float curtain=fract(vWharfGlassUv.x*23.)*.018*${interior.toFixed(3)};
    float lower=smoothstep(.49,.89,vWharfGlassUv.y);
    diffuseColor.rgb=mix(diffuseColor.rgb+vec3(.24,.167,.110)*(curtain+(1.-lower)*${interior.toFixed(3)}*.113),
     environment,clamp(.049+f*.43+n*.068+frameLift,0.,.83));
   `);
  };
  pane.customProgramCacheKey=()=>['wharf glass',id].join(' ');
  return pane;
 }
 const glass=glazed(0,0x526a70,.26,.14,.7),blueGlass=glazed(1,0x4b676f,.25,.24,.18),
  darkGlass=glazed(2,0x29393b,.23,.16,.65),warmGlass=glazed(3,0x766858,.35,.12,.94);
 warmGlass.emissive.set(0xd39052);warmGlass.emissiveIntensity=0;
 // A mild dusty blue reflection on old clear glazing, and a much
 // lighter transparent material across the Aquarium's sloped panes.
 const entranceGlass=glazed(4,0x7c9c9f,.23,.14,.81),hotelGlass=glazed(5,0x749199,.28,.18,.94),hotelCanopy=glazed(6,0x759691,.26,.21,.12);
 entranceGlass.transparent=true;entranceGlass.opacity=.69;entranceGlass.depthWrite=false;
 const aqMetal=ground(26,[163,166,151],[104,116,108],6,5,.15,'stack',.49);
 aqMetal.metalness=.35;
 const aqDarkMetal=masonry(24,[82,94,90],[65,74,72],3,7,2.9,1.8,.10,'stack');
 const aqConcrete=masonry(25,[154,151,129],[103,109,95],8,12,15.9,13.2,.21,'stack');
 const aqNavy=m(0x303f57,.49),aqInfo=m(0xa6bfc9,.65),aqPanelBlue=m(0x466983,.55),aqBelt=m(0x232f31,.93);
 const aqIron=m(0x455352,.54,.45),slatedark=m(0x323c3e,.53,.36),seal=m(0x717369,.84);
 function distanceFacade(modern){
  const c=document.createElement('canvas');c.width=384;c.height=256;const ctx=c.getContext('2d');
  ctx.fillStyle=modern?'#85929a':'#aa9990';ctx.fillRect(0,0,384,256);
  for(let j=0;j<6;j++)for(let i=0;i<9;i++){
   const t=rand(i*67.13+j*58.9),x=i*42.66,y=j*42.66;
   const g=ctx.createLinearGradient(x,y,x+39,y+40);
   g.addColorStop(0,modern?'#7f969d':'#475359');g.addColorStop(1,t>.68?'#a9a593':'#637679');
   ctx.fillStyle=g;ctx.fillRect(x+(modern?2:6),y+4,modern?40:30,modern?32:31);
   ctx.fillStyle=modern?'#d0d0c0':'#c0afa0';ctx.fillRect(x+5,y+36,36,3);
  }
  const t=add(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;
  const emission=document.createElement('canvas');emission.width=384;emission.height=256;
  const e=emission.getContext('2d');e.fillStyle='#000'; e.fillRect(0,0,384,256);
  for(let j=0;j<6;j++)for(let i=0;i<9;i++){
   const r=rand(i*97.73+j*108.7+(modern?17:5));
   if(r<(modern?.74:.87))continue;
   e.fillStyle=r>.952?'#bfc9d4':'#debc85';
   e.fillRect(i*42.66+(modern?2:6),j*42.66+4,modern?40:30,modern?32:31);
  }
  const light=add(new T.CanvasTexture(emission));light.colorSpace=T.SRGBColorSpace;light.wrapS=light.wrapT=T.RepeatWrapping;
  return m(0xffffff,.86,.044,{map:t,emissiveMap:light,emissive:0xffffff,emissiveIntensity:0});
 }
 const farMasonry=distanceFacade(false),farTower=distanceFacade(true);
 const postConcrete=m(0xbbbbb1,.91),paintGreen=m(0x69796b,.82),curtain=m(0xb3ad91,.94),ticketInterior=m(0x273537,.87);
 const paint=m(0xd1cfc0,.94),grout=m(0xa19a80,.79);
 const seawall=plinth,coping=m(0xa19e8e,.86),white=m(0xe5e7dd,.54),stripe=m(0x202e38,.50);
 const bronze=m(0x5b5248,.52,.52),steel=m(0x575d5a,.53,.58),zinc=m(0x7b8482,.42,.51),iron=m(0x353a35,.52,.56);
 const rust=m(0x633e2d,.81,.19),green=m(0x516755,.60,.22),wood=m(0x755b3f,.86),rope=m(0x7a7360,.93);
 const compassDark=m(0x767d77,.89),compassLight=m(0xd2bbae,.85),navy=m(0x2c4a60,.61),signal=m(0xb74a3f,.57),slate=m(0x4b5353,.69,.13);
 const glow=m(0xffecce,.33,.01,{emissive:0xf0be72,emissiveIntensity:.22});
 const finish=m(0xc5c3ad,.75),foliage=m(0x617444,.9),conifer=m(0x345445,.94);
 const labelMaterial=(lines,fg='#dedbd1',bg='#283745',size=44,font='bold')=>{
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.font=font+' '+size+'px sans-serif';
  lines.forEach((line,i)=>ctx.fillText(line,256,64+(i-(lines.length-1)*.5)*size*1.18,490));
  const t=add(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  return m(0xffffff,.73,0,{map:t});
 };
 return {postConcrete,paintGreen,farMasonry,farTower,entranceGlass,hotelGlass,hotelCanopy,aqMetal,aqDarkMetal,aqConcrete,aqNavy,aqInfo,aqPanelBlue,aqBelt,aqIron,slatedark,seal,curtain,ticketInterior,grey,paving,pavers,brick,chart,granite,granitePale,plinth,roof,roofWarm,mulch,road,plaza,timber,concrete,glass,blueGlass,darkGlass,warmGlass,
  paint,grout,seawall,coping,white,stripe,bronze,steel,zinc,iron,rust,green,wood,rope,compassDark,compassLight,navy,signal,slate,glow,finish,foliage,conifer,labelMaterial,
  has(material){return owned.includes(material)},dispose(){for(const a of owned)a.dispose()}};
}
