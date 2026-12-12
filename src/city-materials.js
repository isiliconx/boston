import * as T from 'three';
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function rng(seed) {
 let a=seed|0;
 return ()=>{a=(a+0x6D2B79F5)|0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
}
export function hash(x,z){let r=Math.imul(x|0,12567169)^Math.imul(z|0,84689539);r^=r>>>15;return (Math.imul(r,180848743)>>>0)/4294967296}
function canvas(s){const a=document.createElement('canvas');a.width=a.height=s;return [a,a.getContext('2d')]}
function texture(c,isColor,max=8){
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=max;
 if(isColor)t.colorSpace=T.SRGBColorSpace;
 return t;
}
function grain(ctx,n,seed,st){
 const rr=rng(seed),p=ctx.getImageData(0,0,n,n),a=p.data;
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  let v=st*((rr()-.5)*1.45+(Math.sin(x*.267+y*.31)+Math.sin(x*.031-y*.17))*.18);
  a[i]+=v;a[i+1]+=v;a[i+2]+=v;
 }
 ctx.putImageData(p,0,0);
}
function noiseTex(kind){
 const s=384,[c,g]=canvas(s),[b,n]=canvas(s),r=rng(74373+kind*223);
 const color=['#797970','#414549','#89979b','#9b9b8f','#737857'][kind];
 g.fillStyle=color;g.fillRect(0,0,s,s);n.fillStyle='#888';n.fillRect(0,0,s,s);
 for(let i=0;i<9700;i++){
  const x=r()*s,y=r()*s,rr=.16+r()*2.2;
  g.fillStyle=r()<.49?'rgba(0,0,0,.09)':'rgba(255,255,255,.075)';
  g.fillRect(x,y,rr,rr*.7);n.fillStyle=r()<.5?'#777':'#999';n.fillRect(x,y,rr,rr);
 }
 if(kind===1||kind===2){
  for(let i=0;i<16;i++){
   let x=r()*s,y=r()*s,l=18+r()*75;
   g.strokeStyle='rgba(0,0,0,.11)';g.lineWidth=.8;g.beginPath();g.moveTo(x,y);
   for(let j=0;j<8;j++){x+=(r()-.48)*l*.23;y+=(r()-.25)*l*.24;g.lineTo(x,y)}g.stroke();
  }
 }
 if(kind===2){
  for(let i=0;i<24;i++){
   const x=r()*s,y=r()*s,w=18+r()*134,h=9+r()*43;
   const a=g.createLinearGradient(x,y,x+w,y+h);
   a.addColorStop(0,'rgba(6,10,14,0)');a.addColorStop(.26,'rgba(8,13,17,.095)');a.addColorStop(.75,'rgba(12,16,18,.11)');a.addColorStop(1,'rgba(6,10,14,0)');
   g.fillStyle=a;g.fillRect(x,y,w,h);
  }
  g.strokeStyle='rgba(216,209,193,.10)';g.lineWidth=.9;
  for(let x=64;x<=s;x+=64){g.beginPath();g.moveTo(x,0);g.lineTo(x,s);g.stroke()}
 }
 if(kind===0||kind===3){
  for(let i=0;i<3;i++){
   let v=i*128;g.fillStyle='rgba(0,0,0,.15)';g.fillRect(0,v,s,1);g.fillRect(v,0,1,s);
   g.fillStyle='rgba(255,255,255,.07)';g.fillRect(0,v+1,s,1);g.fillRect(v+1,0,1,s);
  }
 }
 if(kind===4){
  for(let i=0;i<120;i++){g.fillStyle=r()<.5?'rgba(32,52,27,.12)':'rgba(181,169,89,.08)';g.beginPath();let x=r()*s,y=r()*s,a=r()*20+2;g.ellipse(x,y,a,2+a*.4,r()*Math.PI,0,2*Math.PI);g.fill()}
 }
 grain(g,s,764+kind,18);grain(n,s,897+kind,21);
 return {map:texture(c,true),bumpMap:texture(b,false)};
}
const PALETTES=[
 {fill:'#7b4e3e',trim:'#a89983',joint:'#615348',size:[39,18],brick:true,kind:'brownstone'},
 {fill:'#866658',trim:'#c1b4a1',joint:'#5b514e',size:[34,16],brick:true,kind:'red brick'},
 {fill:'#b0a48e',trim:'#a8a699',joint:'#897963',size:[48,28],brick:true,kind:'limestone'},
 {fill:'#375066',trim:'#657778',joint:'#75818b',size:[56,32],brick:false,kind:'curtain wall'},
 {fill:'#a7a395',trim:'#c0bcb2',joint:'#686f6c',size:[89,8],brick:true,kind:'clapboard'},
 {fill:'#7f7771',trim:'#a6aaa5',joint:'#666361',size:[67,31],brick:false,kind:'industrial'},
 {fill:'#544f44',trim:'#81786a',joint:'#5b5044',size:[36,17],brick:true,kind:'undercroft'},
];
const curtainStyles={
 3:{skin:'#495f6d',mullion:'#82969a',pane:[94,126,146],width:.94,ratio:.865,split:2,seam:2.0},
 7:{skin:'#494c43',mullion:'#9f997c',pane:[104,128,116],width:.84,ratio:.934,split:1,seam:3.9},
 8:{skin:'#8a9694',mullion:'#a6ab9f',pane:[110,131,140],width:.87,ratio:.81,split:3,seam:2.9},
 9:{skin:'#414b53',mullion:'#637882',pane:[86,107,127],width:.956,ratio:.907,split:2,seam:2.7},
};
export const facadeCount=10;
function nightWindows(material) {
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec2 office=floor(vEmissiveMapUv*vec2(4.0,2.0));
   float openOffice=fract(sin(dot(office,vec2(64.716,27.3959)))*19571.137);
   totalEmissiveRadiance*=.07 + .93*smoothstep(.25,.75,openOffice);
  `);
 };
 return material;
}
function curtainWall(style){
 const s=512,[main,c]=canvas(s),[lights,e]=canvas(s),[bump,n]=canvas(s),[surface,k]=canvas(s);
 const p=curtainStyles[style],r=rng(83471+style*527);
 c.fillStyle=p.skin;c.fillRect(0,0,s,s);
 e.fillStyle='#000';e.fillRect(0,0,s,s);
 n.fillStyle='#858585';n.fillRect(0,0,s,s);
 k.fillStyle='rgb(0,160,29)';k.fillRect(0,0,s,s);
 const bay=128,story=256;
 const rgb=(values,extra)=>'rgb('+values.map(v=>Math.floor(clamp(v+extra,0,255))).join(',')+')';
 for(let j=0;j<2;j++)for(let i=0;i<4;i++){
  const x=i*bay,y=j*story,w=bay*p.width,h=story*p.ratio,left=x+(bay-w)*.5,top=y+(story-h)*.42;
  // Frame profiles are shallow and their horizontal joints intentionally
  // have little contrast at distance; broad changes occur pane-by-pane.
  c.fillStyle=p.mullion;c.fillRect(left-2,top-2,w+4,h+4);
  n.fillStyle='#aeadab';n.fillRect(left-1.5,top-2,w+3,h+4);
  for(let section=0;section<p.split;section++){
   const x0=left+section*w/p.split+1,xw=w/p.split-2;
   const v=(r()-.5)*(style===9?32:24);
   const g=c.createLinearGradient(x0,top,x0+xw,top+h);
   g.addColorStop(0,rgb(p.pane,19+v));g.addColorStop(.37,rgb(p.pane,8+v));
   g.addColorStop(.66,rgb(p.pane,v-3));g.addColorStop(1,rgb(p.pane,v-12));
   c.fillStyle=g;c.fillRect(x0,top,xw,h);
   n.fillStyle=section%2===0?'#676767':'#6d6d6d';n.fillRect(x0,top,xw,h);
   const rough=Math.round(46+r()*73),metal=Math.round(157+r()*68);
   k.fillStyle=`rgb(10,${rough},${metal})`;k.fillRect(x0,top,xw,h);
   if(r()<.63){
    const drop=10+r()*h*.62;
    c.fillStyle=r()<.34?'rgba(223,213,186,.24)':'rgba(85,100,104,.17)';c.fillRect(x0+1,top,xw-2,drop);
    k.fillStyle='rgb(10,113,148)';k.fillRect(x0+1,top,xw-2,drop);
    c.fillStyle='rgba(20,31,39,.27)';c.fillRect(x0+1,top+drop,xw-2,2);
    for(let v=4;v<drop;v+=7.5)c.fillRect(x0+2,top+v,xw-4,.53);
   }
   if(r()<.39){
    e.fillStyle=r()<.53?'#c99b56':r()<.72?'#a87d53':'#769cb1';
    e.fillRect(x0,top+16,xw,h*.75);
    if(r()<.66){e.fillStyle='#161613';e.fillRect(x0,top+h*.55,xw,2.3);}
   }
   c.fillStyle='rgba(219,229,226,.17)';c.fillRect(x0+.7,top,1.1,h);c.fillRect(x0,top,xw,1);
  }
  c.fillStyle='rgba(26,39,43,.22)';c.fillRect(left,top+h,w,2.0);
  if(style===7||style===9){
   c.fillStyle=p.mullion;c.fillRect(x+1,y+1,p.seam,story-2);
   n.fillStyle='#aeaeae';n.fillRect(x+1,y+1,p.seam,story-2);
  }
 }
 grain(c,s,243+style,6);
 const packed=texture(surface,false);
 return nightWindows(new T.MeshStandardMaterial({map:texture(main,true),emissiveMap:texture(lights,true),emissive:0xffeed9,emissiveIntensity:0,
   bumpMap:texture(bump,false),bumpScale:.105,roughnessMap:packed,roughness:.88,metalnessMap:packed,metalness:.48,envMapIntensity:1.16,vertexColors:true}));
}

function facade(style){
 if(curtainStyles[style])return curtainWall(style);
 const s=512,[a,c]=canvas(s),[e,u]=canvas(s),[b,n]=canvas(s),[m,k]=canvas(s);
 const p=PALETTES[style],r=rng(1431+style*533);
 c.fillStyle=p.fill;c.fillRect(0,0,s,s);
 u.fillStyle='#000';u.fillRect(0,0,s,s);
 n.fillStyle='#929292';n.fillRect(0,0,s,s);
 k.fillStyle='#dcdcdc';k.fillRect(0,0,s,s);
 const bay=128,fl=256;
 if(p.brick){
  const nx=Math.max(2,Math.round(s/p.size[0])),ny=Math.max(2,Math.round(s/p.size[1])),w=s/nx,h=s/ny;
  for(let j=0;j<ny;j++)for(let i=-1;i<nx;i++){
   let x=(i+(j%2)*.5)*w,y=j*h;
   c.fillStyle=r()<.44?'rgba(20,7,3,.08)':'rgba(255,239,215,.07)'; c.fillRect(x,y,w,h);
   c.fillStyle=p.joint;c.globalAlpha=style===4?.4:.55;
   c.fillRect(x,y,w,style===4?1.15:1.45);if(style!==4)c.fillRect(x,y,1.2,h);c.globalAlpha=1;
   n.fillStyle='#797979';n.fillRect(x,y,w,1.4);if(style!==4)n.fillRect(x,y,1.2,h);
   c.fillStyle='rgba(255,255,235,.13)';c.fillRect(x,y+1.5,w,1);
  }
 }else {
  for(let j=0;j<s;j+=16){c.fillStyle='rgba(0,0,0,.085)';c.fillRect(0,j,s,1.25);n.fillStyle='#737373';n.fillRect(0,j,s,1.25)}
 }
 for(let j=0;j<2;j++)for(let i=0;i<4;i++){
  const x=i*bay,y=j*fl,wide=style===3?.95:style===5?.81:style===2?.66:style===4?.51:.61;
  const w=bay*wide,h=fl*(style===3?.90:style===2?.71:style===5?.55:.68),
   l=x+(bay-w)/2,t=y+fl*.485-h/2;
  c.fillStyle='#343634';c.fillRect(l-4,t-4,w+8,h+11);
  c.fillStyle=p.trim;c.fillRect(l-3,t-4,w+6,h+7);n.fillStyle='#c5c5c5';n.fillRect(l-3,t-4,w+6,h+7);
  if(style===0||style===1||style===2){
   c.fillStyle='rgba(29,17,11,.23)';c.fillRect(l-11,t-10,w+22,9);c.fillStyle=p.trim;c.fillRect(l-10,t-10,w+20,7);
   c.fillStyle='rgba(30,25,17,.28)';c.fillRect(l-8,t+h+5,w+16,6);c.fillStyle=p.trim;c.fillRect(l-8,t+h+3,w+16,5);
   n.fillStyle='#d5d5d5';n.fillRect(l-10,t-10,w+20,7);n.fillRect(l-8,t+h+3,w+16,5);
  }
  const grad=c.createLinearGradient(0,t,0,t+h);
  grad.addColorStop(0,style===3?'#527085':'#3c515b');
  grad.addColorStop(.47,style===3?'#7295a0':'#566567');
  grad.addColorStop(.74,style===3?'#43596c':'#263239');
  grad.addColorStop(1,style===3?'#2e3e4a':'#17232b');
  c.fillStyle=grad;c.fillRect(l,t,w,h);
  k.fillStyle='#383838';k.fillRect(l,t,w,h);
  n.fillStyle='#5a5a5a';n.fillRect(l,t,w,h);
  if(r()<.72){
   c.fillStyle=style===3?'rgba(167,190,193,.21)':'rgba(183,175,153,.22)';c.fillRect(l,t+r()*h*.22,w,h*.25);
   for(let v=t+3;v<t+h*.38;v+=6){c.fillStyle='rgba(10,12,10,.16)';c.fillRect(l+1,v,w-2,1.3)}
  }
  if((i+3*j+style*2)%5<2) {
   const bright=r();
   u.fillStyle=bright<.54?'#ffd198':bright<.82?'#7fabc1':'#c89a58';
   u.fillRect(l+3,t+2,w-6,h-6);
   for(let v=t+3;v<t+h*.45;v+=7){u.fillStyle='rgba(16,14,12,.21)';u.fillRect(l+4,v,w-8,1.5)}
  }
  c.fillStyle=style===3?'#556b72':p.trim;
  if(style!==4 || i%2===1){
   c.fillRect(l+w*.49-1,t,style===3?2:3,h);u.fillStyle='#010102';u.fillRect(l+w*.49-1,t,3,h)
  }
  c.fillStyle=style===3?'#61747d':'#898f88';c.fillRect(l,t+h*.48,w,style===3?2:4);
  u.fillStyle='#000';u.fillRect(l,t+h*.48,w,3);
  if(style!==3){
   c.fillStyle='rgba(245,231,204,.13)';c.fillRect(l-3,t-4,2,h+7);c.fillRect(l-3,t-4,w+6,1);
   c.fillStyle='rgba(1,5,7,.2)';c.fillRect(l+w+3,t+5,2,h+3);
  }
  if(style===4){c.fillStyle='#777870';c.fillRect(l-9,t,5,h);c.fillRect(l+w+4,t,5,h)}
 }
 if(style!==3){
  for(let i=0;i<2;i++){
   const y=i*fl+fl-14;c.fillStyle='rgba(16,12,7,.17)';c.fillRect(0,y+7,s,3);
   c.fillStyle='rgba(255,246,226,.16)';c.fillRect(0,y,s,4);n.fillStyle='#bcbcbc';n.fillRect(0,y,s,5);
  }
 }
 grain(c,s,113+style,14);grain(n,s,87+style,9);
 const material=new T.MeshStandardMaterial({map:texture(a,true),emissiveMap:texture(e,true),emissive:0xffe9d9,emissiveIntensity:0,
  bumpMap:texture(b,false),bumpScale:style===3?.055:.16,roughnessMap:texture(m,false),roughness:style===3?.85:.95,metalness:style===3?.18:.035,vertexColors:true});
 return nightWindows(material);
}
function foliageTexture(){
 const s=256,[base,c]=canvas(s),[heights,n]=canvas(s),r=rng(73078);
 c.fillStyle='#e3e3d4';c.fillRect(0,0,s,s);
 n.fillStyle='#656565';n.fillRect(0,0,s,s);
 for(let i=0;i<2520;i++){
  const x=r()*s,y=r()*s,rx=.55+r()*2.9,ry=.67+r()*1.1,a=r()*Math.PI,
   gray=Math.round(128+r()*119);
  c.fillStyle='rgb('+gray+','+Math.min(255,gray+12)+','+Math.max(0,gray-15)+')';
  n.fillStyle='rgb('+gray+','+gray+','+gray+')';
  for(const g of [c,n]){g.beginPath();g.ellipse(x,y,rx,ry,a,0,Math.PI*2);g.fill()}
  if(i%4===0){c.fillStyle='rgba(38,42,28,.10)';c.fillRect(x+1,y+2,rx*2,ry*.4);}
 }
 return {map:texture(base,true,4),bumpMap:texture(heights,false,4)};
}
export function materials() {
 const mat={};
 mat.facades=Array.from({length:facadeCount},(_,i)=>facade(i));
 const surface=(k,params)=>new T.MeshStandardMaterial({...noiseTex(k),color:0xffffff,roughness:.94,bumpScale:.12,vertexColors:true,...params});
 mat.ground=surface(0,{});
 mat.road=surface(1,{roughness:.88,bumpScale:.05});
 mat.roof=surface(2,{roughness:.9,bumpScale:.065,metalness:.06});
 mat.paving=surface(3,{});
 mat.grass=surface(4,{bumpScale:.22});
 mat.paint=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.79});
 mat.trim=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.8});
 mat.glass=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.28,metalness:.43});
 mat.deciduous=new T.MeshStandardMaterial({color:0xffffff,roughness:.94,flatShading:false,bumpScale:.27,...foliageTexture()});
 mat.bark=new T.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true});
 mat.bulbs=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,emissive:0xffdf9d,emissiveIntensity:.1});
 const wave={value:0},waterNight={value:0};
 const waterProbe={reflection:{value:null},reflectionMatrix:{value:new T.Matrix4()},reflectionEnabled:{value:0},sunUniform:{value:new T.Vector3(.45,.72,.5)},sunStrength:{value:.5}};
 mat.water=new T.MeshStandardMaterial({color:0x2c4a56,roughness:.55,metalness:.045});
 mat.water.onBeforeCompile=s=>{
  s.uniforms.cityWave=wave;s.uniforms.cityNight=waterNight;
  s.uniforms.cityReflection=waterProbe.reflection;s.uniforms.cityReflectionMatrix=waterProbe.reflectionMatrix;
  s.uniforms.cityReflectionOn=waterProbe.reflectionEnabled;s.uniforms.citySun=waterProbe.sunUniform;s.uniforms.citySunPower=waterProbe.sunStrength;
  s.vertexShader='varying vec3 cityPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cityPos=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader='varying vec3 cityPos;\nuniform float cityWave;\nuniform float cityNight;\nuniform sampler2D cityReflection;\nuniform mat4 cityReflectionMatrix;\nuniform float cityReflectionOn;\nuniform vec3 citySun;\nuniform float citySunPower;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 p=cityPos.xz;
 float t=cityWave;
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float low=1.0-smoothstep(1.15,4.2,footprint),mid=1.0-smoothstep(.31,1.38,footprint),high=1.0-smoothstep(.09,.55,footprint);
 float warp=sin(.046*p.x-.075*p.y+.15*t)*3.41 + cos(.086*p.x+.059*p.y)*2.28 + sin(.126*p.x+.147*p.y-1.41)*.73;
 vec3 n1=normalize(vec3(
  (.040*sin(.62*p.x+.71*p.y+.87*t+warp)+.032*sin(.49*p.x-.67*p.y-.72*t-warp*.62)+.015*cos(.85*p.x+.35*p.y+t+warp))*low+.020*sin(2.43*p.x+1.32*p.y-1.74*t-warp)*mid+.011*sin(6.3*p.x+4.1*p.y+3.51*t+warp)*high,
  1.0,
  (.034*cos(1.03*p.y-.35*p.x-1.11*t+.9*warp)+.031*sin(.89*p.y+.38*p.x+.93*t)+.018*cos(-.75*p.y+.36*p.x-.21*t-warp*.52))*low+.019*sin(3.42*p.y+.83*p.x+2.12*t+warp)*mid
 ));
 normal=normalize(mat3(viewMatrix)*n1);
 vec3 waterView=normalize(cameraPosition-cityPos);
 float waterFresnel=pow(1.0-max(0.0,dot(waterView,n1)),4.3);
 vec3 csky=mix(vec3(.32,.44,.57),vec3(.042,.087,.138),cityNight);
 float waterPatch=.5+.25*sin(warp*2.2+p.x*.21+p.y*.33)+.25*cos(warp*.66+p.x*.23-p.y*.42);
 diffuseColor.rgb=mix(diffuseColor.rgb,csky*.56,waterFresnel*.76)*(.95+.07*waterPatch*mid);
 `).replace('#include <opaque_fragment>',`
 if(cityReflectionOn>.5){
  vec4 rp=cityReflectionMatrix*vec4(cityPos,1.0);
  vec2 uv=.5+.5*rp.xy/max(rp.w,.001);
  vec3 forward=normalize(vec3(citySun.x,.0,citySun.z)+vec3(.00001));
  vec2 tintOffset=vec2(n1.x+forward.x*n1.z,n1.z)*(.042+.040*waterFresnel);
  vec2 projected=uv+tintOffset;
  float rim=smoothstep(0.0,.08,min(min(projected.x,1.0-projected.x),min(projected.y,1.0-projected.y)));
  if(rp.w>0.02&&rim>.005){
   vec4 nearSilhouette=texture2D(cityReflection,projected+vec2(-.0018,.0025));
   vec4 farSilhouette=texture2D(cityReflection,projected+vec2(.0021,-.0005));
   float alpha=.55*nearSilhouette.a+.45*farSilhouette.a;
   vec3 reflected=(.55*nearSilhouette.rgb+.45*farSilhouette.rgb)/max(alpha,.1);
   vec3 wetReflection=mix(reflected,reflected*vec3(.68,.86,1.0),.24+.28*cityNight);
   float mixIn=clamp((.20+.53*waterFresnel)*alpha*rim*(.66+.28*waterPatch),.0,.72);
   outgoingLight=mix(outgoingLight,wetReflection,mixIn);
  }
 }
 float sunTrack=pow(max(dot(reflect(-waterView,n1),citySun),0.0),135.0);
 outgoingLight+=vec3(1.0,.81,.64)*sunTrack*citySunPower*.085*(.57+.43*waterPatch);
 #include <opaque_fragment>
 `);
 };
 return {mat,wave,waterNight,waterProbe,dispose(){
  const textures=new Set();
  Object.values(mat).flat().forEach(m=>{for(const k of ['map','bumpMap','roughnessMap','metalnessMap','emissiveMap'])if(m[k])textures.add(m[k]);m.dispose()});
  textures.forEach(t=>t.dispose());
 }};
}
