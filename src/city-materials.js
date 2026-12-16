import * as T from 'three';
import {createStreetFinish} from './city-pavement.js';
import {bostonSky} from './sky-light.js';
import {photoLayer} from './materials.js';
import {brickJpeg} from '../assets/city/brick-data.js';
import {paintRetail} from './city-retail.js';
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
 const color=['#6d6558','#414549','#89979b','#9b9b8f','#526333'][kind];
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
 {fill:'#825344',trim:'#9c8171',joint:'#615348',size:[39,18],brick:true,kind:'brownstone'},
 {fill:'#9d5d49',trim:'#c9b99d',joint:'#5b514e',size:[34,16],brick:true,kind:'red brick'},
 {fill:'#c3b5a0',trim:'#bdb6a4',joint:'#897963',size:[48,28],brick:true,kind:'limestone'},
 {fill:'#375066',trim:'#657778',joint:'#75818b',size:[56,32],brick:false,kind:'curtain wall'},
 {fill:'#a7a395',trim:'#c0bcb2',joint:'#686f6c',size:[89,8],brick:true,kind:'clapboard'},
 {fill:'#7f7771',trim:'#a6aaa5',joint:'#666361',size:[67,31],brick:false,kind:'industrial'},
 {fill:'#544f44',trim:'#81786a',joint:'#5b5044',size:[36,17],brick:true,kind:'undercroft'},
];
PALETTES[14]={fill:'#835646',trim:'#c7bcaa',joint:'#654c44',size:[33,15],brick:true,kind:'rusticated school brick'};
const curtainStyles={
 3:{skin:'#495f6d',mullion:'#82969a',pane:[94,126,146],width:.94,ratio:.865,split:2,seam:2.0},
 7:{skin:'#494c43',mullion:'#9f997c',pane:[104,128,116],width:.84,ratio:.934,split:1,seam:3.9},
 8:{skin:'#8a9694',mullion:'#a6ab9f',pane:[110,131,140],width:.87,ratio:.81,split:3,seam:2.9},
 9:{skin:'#414b53',mullion:'#637882',pane:[86,107,127],width:.956,ratio:.907,split:2,seam:2.7},
 10:{skin:'#383e45',mullion:'#65737a',pane:[60,85,108],width:.989,ratio:.971,split:2,seam:.45},
 11:{skin:'#817e75',mullion:'#99988f',pane:[62,81,94],width:.81,ratio:.88,split:1,seam:2.8},
 12:{skin:'#656568',mullion:'#a39a87',pane:[69,91,105],width:.89,ratio:.875,split:2,seam:3.1},
 13:{skin:'#7d7b77',mullion:'#9b9987',pane:[66,87,92],width:.73,ratio:.84,split:1,seam:2.8},
 15:{skin:'#64594a',mullion:'#a29071',pane:[83,91,85],width:.74,ratio:.875,split:1,seam:9},
 16:{skin:'#546367',mullion:'#98725b',pane:[85,111,131],width:.89,ratio:.94,split:2,seam:6.3},
 17:{skin:'#aaa99e',mullion:'#d8d5c7',pane:[75,98,119],width:.83,ratio:.82,split:1,seam:4.9},
};
export const facadeCount=18;
function paneHashGLSL(){return `float cityHash(vec2 p){
 p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);
}`;}
function nightWindows(material,cityLight,office=false,occupied=.38){
 material.onBeforeCompile=shader=>{
  shader.uniforms.cityFacadeNight=cityLight;
  shader.fragmentShader=`uniform float cityFacadeNight;\n${paneHashGLSL()}\n`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec2 cityPane=vEmissiveMapUv*vec2(4.0,2.0),pane=floor(cityPane);
   float wing=cityHash(vec2(floor(pane.x*.021),67.4));
   float width=4.+floor(wing*5.);
   float floorLight=cityHash(vec2(floor(pane.x/68.),pane.y));
   float cluster=cityHash(vec2(floor((pane.x+floorLight*4.)/width),pane.y));
   float room=cityHash(pane);
   float distPane=max(fwidth(cityPane.x),fwidth(cityPane.y));
   float unresolved=smoothstep(.28,1.6,distPane);
   float shift=${office?'floorLight*.49+cluster*.41+room*.10':'wing*.22+cluster*.19+room*.59'};
   float roomOn=smoothstep(${(1-occupied-.095).toFixed(3)},${(1-occupied+.055).toFixed(3)},shift);
   float level=${office?'(.40+.60*floorLight)':'(.47+.53*room)'};
   float ambient=${office?'(.042+.15*floorLight)':'(.026+.050*wing)'};
   float intensity=mix(.011+level*roomOn,.025+.61*roomOn*level+ambient,unresolved);
   vec3 tint=mix(vec3(.59,.74,.90),vec3(1.17,.87,.64),smoothstep(.24,.77,cluster));
   // Give adjacent rooms independent lamps even on a whole lit floor.
   // Preserve the broad silhouette when a pane goes subpixel.
   float lamp=.61+.57*room+1.91*smoothstep(.79,.997,room);
   float lampMix=mix(lamp,1.01,smoothstep(.56,2.1,distPane));
   totalEmissiveRadiance*=intensity*tint*lampMix;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Directly viewed panes are darker than reflected sky. The existing IBL
   // still supplies physical highlights; this adds a low-energy horizon cue.
   vec3 cityEye=normalize(vViewPosition);
   vec3 reflectedRay=inverseTransformDirection(reflect(-cityEye,normal),viewMatrix);
   float glazing=(1.-smoothstep(.31,.65,roughnessFactor));
   float fresnel=pow(1.-clamp(dot(cityEye,normal),0.,1.),3.0);
   float skyline=smoothstep(-.115,.12,reflectedRay.y);
   float skyBands=smoothstep(.28,.70,.5+.26*sin(reflectedRay.x*17.+reflectedRay.z*6.+reflectedRay.y*9.)+.23*sin(reflectedRay.z*18.-reflectedRay.y*33.));
   vec3 glassWorld=mix(vec3(.057,.061,.058),vec3(.18,.26,.34)*(.83+.20*skyBands),skyline);
   outgoingLight=mix(outgoingLight,glassWorld,glazing*(.07+.42*fresnel)*(1.-cityFacadeNight*.96));
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>`city-facade-2026b-${Number(office)}-${occupied}`;
 return material;
}
function curtainWall(style,cityLight){
 const s=style>=15?384:512,[main,c]=canvas(s),[lights,e]=canvas(s),[bump,n]=canvas(s),[surface,k]=canvas(s);
 const p=curtainStyles[style],r=rng(83471+style*527);
 c.fillStyle=p.skin;c.fillRect(0,0,s,s);
 e.fillStyle='#000';e.fillRect(0,0,s,s);
 n.fillStyle='#858585';n.fillRect(0,0,s,s);
 k.fillStyle='rgb(0,160,29)';k.fillRect(0,0,s,s);
 const bay=s/4,story=s/2;
 const rgb=(values,extra)=>'rgb('+values.map(v=>Math.floor(clamp(v+extra,0,255))).join(',')+')';
 for(let j=0;j<2;j++)for(let i=0;i<4;i++){
  const x=i*bay,y=j*story,w=bay*p.width,h=story*p.ratio,left=x+(bay-w)*.5,top=y+(story-h)*.42;
  // Frame profiles are shallow and their horizontal joints intentionally
  // have little contrast at distance; broad changes occur pane-by-pane.
  c.fillStyle=p.mullion;c.fillRect(left-2,top-2,w+4,h+4);
  n.fillStyle='#aeadab';n.fillRect(left-1.5,top-2,w+3,h+4);
  for(let section=0;section<p.split;section++){
   const x0=left+section*w/p.split+1,xw=w/p.split-2;
   const v=(r()-.5)*(style===10?11:style===9?24:16);
   const g=c.createLinearGradient(x0,top,x0+xw,top+h);
   g.addColorStop(0,rgb(p.pane,19+v));g.addColorStop(.37,rgb(p.pane,8+v));
   g.addColorStop(.66,rgb(p.pane,v-3));g.addColorStop(1,rgb(p.pane,v-12));
   c.fillStyle=g;c.fillRect(x0,top,xw,h);
   n.fillStyle=section%2===0?'#676767':'#6d6d6d';n.fillRect(x0,top,xw,h);
   const rough=Math.round(46+r()*73),metal=Math.round((style===10?206:157)+r()*46);
   k.fillStyle=`rgb(10,${rough},${metal})`;k.fillRect(x0,top,xw,h);
   if(r()<(style===10?.29:.63)){
    const drop=10+r()*h*.62;
    c.fillStyle=r()<.34?'rgba(223,213,186,.24)':'rgba(85,100,104,.17)';c.fillRect(x0+1,top,xw-2,drop);
    k.fillStyle='rgb(10,113,148)';k.fillRect(x0+1,top,xw-2,drop);
    c.fillStyle='rgba(20,31,39,.27)';c.fillRect(x0+1,top+drop,xw-2,2);
    for(let v=4;v<drop;v+=7.5)c.fillRect(x0+2,top+v,xw-4,.53);
   }
   const ceiling=e.createLinearGradient(x0,top+13,x0,top+h*.68);
   ceiling.addColorStop(0,r()<.55?'#e5d6b8':'#bdcbd0');ceiling.addColorStop(.29,'#aa9e84');
   ceiling.addColorStop(.72,'#574736');ceiling.addColorStop(1,'#080708');
   e.fillStyle=ceiling;e.fillRect(x0,top+13,xw,h*.70);
   e.fillStyle='#a6a398';e.fillRect(x0+3,top+19,xw-6,Math.min(5.7,h*.046));
   if(r()<.50){e.fillStyle='#332b24';e.fillRect(x0+xw*.68,top+h*.274,xw*.30,h*.38);}
   c.fillStyle='rgba(219,229,226,.17)';c.fillRect(x0+.7,top,1.1,h);c.fillRect(x0,top,xw,1);
  }
  c.fillStyle='rgba(26,39,43,.22)';c.fillRect(left,top+h,w,2.0);
  if(style===7||style===9||style===15||style===16){
   c.fillStyle=p.mullion;c.fillRect(x+1,y+1,p.seam,story-2);
   n.fillStyle='#aeaeae';n.fillRect(x+1,y+1,p.seam,story-2);
   if(style>=15){
    c.fillStyle='rgba(32,28,25,.35)';c.fillRect(x+p.seam+.5,y,p.seam*.65,story);
    c.fillStyle='rgba(230,205,182,.32)';c.fillRect(x+1,y,1.65,story);
   }
  }
 }
 grain(c,s,243+style,6);
 const packed=texture(surface,false);
 return nightWindows(new T.MeshStandardMaterial({map:texture(main,true),emissiveMap:texture(lights,true),emissive:0xffeed9,emissiveIntensity:0,
   bumpMap:texture(bump,false),bumpScale:style===10?.036:.065,roughnessMap:packed,roughness:style===10?.72:.85,metalnessMap:packed,metalness:style===10?.74:.50,envMapIntensity:style===10?1.52:1.21,vertexColors:true}),cityLight,style!==15&&style!==17,style===15?.38:style===10?.28:style>=11?.30:.34);
}

function facade(style,cityLight,brickScan){
 if(curtainStyles[style])return curtainWall(style,cityLight);
 const s=512,[a,c]=canvas(s),[e,u]=canvas(s),[b,n]=canvas(s),[m,k]=canvas(s);
 const p=PALETTES[style],r=rng(1431+style*533);
 c.fillStyle=p.fill;c.fillRect(0,0,s,s);
 u.fillStyle='#000';u.fillRect(0,0,s,s);
 n.fillStyle='#929292';n.fillRect(0,0,s,s);
 k.fillStyle='#dcdcdc';k.fillRect(0,0,s,s);
 const bay=128,fl=256;
 const trimMask=new Path2D();trimMask.rect(0,0,s,s);
 if(p.brick){
  const nx=Math.max(2,Math.round(s/p.size[0])),ny=Math.max(2,Math.round(s/p.size[1])),w=s/nx,h=s/ny;
  for(let j=0;j<ny;j++)for(let i=-1;i<nx;i++){
   let x=(i+(j%2)*.5)*w,y=j*h;
   c.fillStyle=r()<.44?'rgba(20,7,3,.08)':'rgba(255,239,215,.07)'; c.fillRect(x,y,w,h);
   c.fillStyle=p.joint;c.globalAlpha=style===4?.46:style<2?.25:.47;
   c.fillRect(x,y,w,style===4?1.15:1.45);if(style!==4)c.fillRect(x,y,1.2,h);c.globalAlpha=1;
   n.fillStyle='#797979';n.fillRect(x,y,w,1.4);if(style!==4)n.fillRect(x,y,1.2,h);
   c.fillStyle='rgba(255,255,235,.13)';c.fillRect(x,y+1.5,w,1);
  }
 }else {
  for(let j=0;j<s;j+=16){c.fillStyle='rgba(0,0,0,.085)';c.fillRect(0,j,s,1.25);n.fillStyle='#737373';n.fillRect(0,j,s,1.25)}
 }
 for(let j=0;j<2;j++)for(let i=0;i<4;i++){
  const x=i*bay,y=j*fl,wide=style===14?.48:style===3?.95:style===5?.81:style===2?.66:style===4?.51:.61;
  const w=bay*(wide+(r()-.5)*.066),h=fl*(style===14?.68:style===3?.90:style===2?.71:style===5?.55:.68),
   l=x+(bay-w)/2,t=y+fl*.485-h/2;
  trimMask.rect(l-11,t-12,w+22,h+23);
  c.fillStyle='rgba(32,27,22,.24)';c.fillRect(l-7,t+h+6,w+14,8);
  c.fillStyle='#343634';c.fillRect(l-4,t-4,w+8,h+11);
  c.fillStyle=p.trim;c.fillRect(l-3,t-4,w+6,h+7);n.fillStyle='#c5c5c5';n.fillRect(l-3,t-4,w+6,h+7);
  if(style===0||style===1||style===2){
   c.fillStyle='rgba(29,17,11,.23)';c.fillRect(l-11,t-10,w+22,9);c.fillStyle=p.trim;c.fillRect(l-10,t-10,w+20,7);
   c.fillStyle='rgba(30,25,17,.28)';c.fillRect(l-8,t+h+5,w+16,6);c.fillStyle=p.trim;c.fillRect(l-8,t+h+3,w+16,5);
   n.fillStyle='#d5d5d5';n.fillRect(l-10,t-10,w+20,7);n.fillRect(l-8,t+h+3,w+16,5);
  }
  const windowType=Math.floor(r()*5),reflects=['#738888','#607e95','#4e6d7d','#82918d','#698088'];
  const grad=c.createLinearGradient(l,t,l+w*.28,t+h);
  grad.addColorStop(0,'#2b363a');grad.addColorStop(.18,reflects[windowType]);
  grad.addColorStop(.51,windowType===3?'#788682':'#405860');
  grad.addColorStop(.61,'#314144');grad.addColorStop(1,windowType===1?'#314759':'#243335');
  c.fillStyle=grad;c.fillRect(l,t,w,h);
  k.fillStyle='#383838';k.fillRect(l,t,w,h);
  n.fillStyle='#5a5a5a';n.fillRect(l,t,w,h);
  if(windowType===1||windowType===3||windowType===4){
   const shade=h*(.12+r()*.48),ch=j%2===0?'rgba(211,202,181,.51)':'rgba(181,175,154,.43)';
   c.fillStyle=ch;c.fillRect(l+2,t+1,w-4,shade);
   for(let v=t+3;v<t+shade;v+=windowType===4?5:9){c.fillStyle='rgba(51,47,42,.25)';c.fillRect(l+2,v,w-4,1.5)}
   c.fillStyle='rgba(15,20,21,.40)';c.fillRect(l+2,t+shade,w-4,2);
  }else{
   c.fillStyle='rgba(189,206,208,.15)';c.beginPath();c.moveTo(l,t+h*.25);c.lineTo(l+w,t+h*.07);c.lineTo(l+w,t+h*.26);c.lineTo(l,t+h*.47);c.fill();
  }
  const lit=u.createLinearGradient(l,t,l+w*.15,t+h),bright=r();
  lit.addColorStop(0,bright<.54?'#edd6b1':bright<.78?'#9badbc':'#d0a46f');
  lit.addColorStop(.61,bright<.18?'#b2a383':'#6e604b');lit.addColorStop(1,'#211c18');
  u.fillStyle=lit;u.fillRect(l+3,t+2,w-6,h-6);
  if(windowType>1){
   u.fillStyle='rgba(28,22,20,.70)';u.fillRect(l+4,t+9,w*(.17+r()*.34),h-12);
   for(let v=t+3;v<t+h*.41;v+=8){u.fillStyle='rgba(16,14,12,.22)';u.fillRect(l+4,v,w-8,1.5)}
  }
  c.fillStyle=style===0||style===1?(windowType===3?'#b7ad99':'#68635a'):p.trim;
  if(style!==4 || i%2===1){
   c.fillRect(l+w*.49-1,t,style===3?2:3,h);u.fillStyle='#010102';u.fillRect(l+w*.49-1,t,3,h);
  }
  c.fillStyle='#9a9788';c.fillRect(l,t+h*.51,w,4);
  c.fillStyle='rgba(10,13,14,.56)';c.fillRect(l,t+h*.51+4,w,2.5);
  c.fillRect(l,t,w,5);c.fillRect(l,t,4,h);c.fillRect(l+w-3,t,3,h);
  u.fillStyle='#000';u.fillRect(l,t+h*.51,w,5);
  if(style===14){
   c.fillStyle='#d0c9ba';
   c.fillRect(l,t+h*.5,w,3.5);
   for(let m=1;m<4;m++)c.fillRect(l+m*w*.25,t+3,1.35,h-6);
   for(let m=1;m<3;m++)c.fillRect(l+2,t+h*m/3,w-4,1.22);
   c.fillRect(l-6,t+h+2,w+12,5);
   if(j===0){
    c.fillStyle='#614a42';c.beginPath();c.ellipse(l+w*.5,t-15,13,10,0,0,Math.PI*2);c.fill();
    c.fillStyle='#c7b9a5';c.beginPath();c.ellipse(l+w*.5,t-16,11.5,8.5,0,0,Math.PI*2);c.fill();
   }
  }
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
 grain(c,s,113+style,11);grain(n,s,87+style,9);
 const facadeTexture=texture(a,true),relief=texture(b,false);
 if(style<2||style===14)brickScan.then(image=>{
  if(!image)return;
  for(const [ctx,tex,shading] of [[c,facadeTexture,.49],[n,relief,.33]]){
   ctx.save();ctx.clip(trimMask,'evenodd');ctx.globalAlpha=shading;
   ctx.globalCompositeOperation='soft-light';
   if(ctx===n)ctx.filter='grayscale(1) contrast(1.35)';
   // About 1.4m per scan repeat. This repeats throughout the wall field,
   // not over the separately drawn stone lintels or timber and glazing.
   for(let y=0;y<s;y+=94)for(let x=-(y%3)*12;x<s;x+=62)ctx.drawImage(image,x,y,62,94);
   ctx.restore();tex.needsUpdate=true;
  }
 });
 const material=new T.MeshStandardMaterial({map:facadeTexture,emissiveMap:texture(e,true),emissive:0xffe9d9,emissiveIntensity:0,
  bumpMap:relief,bumpScale:style===3?.055:.105,roughnessMap:texture(m,false),roughness:style===3?.85:.95,metalness:style===3?.18:.035,vertexColors:true});
 return nightWindows(material,cityLight,false,style===4?.39:.36);
}
function shopfront(){
 const a=document.createElement('canvas'),m=document.createElement('canvas'),b=document.createElement('canvas');
 for(const t of [a,m,b]){t.width=1024;t.height=512;}
 paintRetail(a.getContext('2d'),m.getContext('2d'),b.getContext('2d'));
 const material=new T.MeshStandardMaterial({map:texture(a,true),emissiveMap:texture(m,true),emissive:0xf0d3ae,emissiveIntensity:0,
  bumpMap:texture(b,false),bumpScale:.049,vertexColors:true,roughness:.53});
 material.onBeforeCompile=s=>{
  s.fragmentShader=paneHashGLSL()+'\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   float shopOn=cityHash(vec2(floor(vEmissiveMapUv.x*8.+.001),392.1));
   totalEmissiveRadiance*=.085+.87*smoothstep(.22,.59,shopOn);
  `);
 };
 return material;
}
export function materials() {
 const mat={},streetFinish=createStreetFinish();
 const facadeNight={value:0};
 const brickScan=new Promise(resolve=>{
  const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>resolve(null);
  image.src='data:image/jpeg;base64,'+brickJpeg;
 });
 mat.facades=Array.from({length:facadeCount},(_,i)=>facade(i,facadeNight,brickScan));
 mat.retail=shopfront();
 const surface=(k,params)=>new T.MeshStandardMaterial({...noiseTex(k),color:0xffffff,roughness:.94,bumpScale:.12,vertexColors:true,...params});
 mat.ground=surface(0,{});
 const asphalt=photoLayer('asphalt');
 if(asphalt){
  const scan=asphalt.clone();scan.colorSpace=T.SRGBColorSpace;scan.needsUpdate=true;
  const relief=streetFinish.enabled?asphalt.clone():scan;
  if(relief!==scan){relief.colorSpace=T.NoColorSpace;relief.needsUpdate=true;}
  mat.road=new T.MeshStandardMaterial({map:scan,bumpMap:relief,roughness:.86,color:0x767673,bumpScale:.029,vertexColors:true});
 }else mat.road=surface(1,{roughness:.88,bumpScale:.05});
 if(!streetFinish.enabled)mat.road.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 asphaltCoord;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nasphaltCoord=(modelMatrix*vec4(position,1.)).xz;');
  s.fragmentShader='varying vec2 asphaltCoord;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 r=asphaltCoord;
   float abrasion=sin(r.x*.47+sin(r.y*.14))*sin(r.y*.49+sin(r.x*.118));
   float seal=sin(r.x*.099+r.y*.23)*sin(r.y*.17-r.x*.037);
   diffuseColor.rgb*=.97+abrasion*.051-.21*smoothstep(.55,.93,seal);
  `);
 };

 mat.roof=surface(2,{roughness:.9,bumpScale:.065,metalness:.06});
 const ballast=photoLayer('ballast');
 if(ballast){
  const color=ballast.clone();color.colorSpace=T.SRGBColorSpace;color.needsUpdate=true;
  mat.trackBallast=new T.MeshStandardMaterial({map:color,bumpMap:ballast.clone(),roughness:.96,bumpScale:.047,color:0xc4b8a9,vertexColors:true});
  mat.trackBallast.bumpMap.needsUpdate=true;
 }else mat.trackBallast=surface(2,{roughness:.98,bumpScale:.10});
 mat.paving=surface(3,{});
 mat.grass=surface(4,{bumpScale:.071,roughness:.98,envMapIntensity:.37});
 mat.paint=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.79});
 mat.trim=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.8});
 streetFinish.apply(mat.road,'asphalt');
 streetFinish.apply(mat.paving,'concrete');
 streetFinish.apply(mat.paint,'marking');
 const stone=photoLayer('concrete');
 mat.bank=surface(0,{roughness:.90,bumpScale:.036,color:0xffffff});
 if(stone){
  const scan=stone.clone();scan.colorSpace=T.SRGBColorSpace;scan.needsUpdate=true;
  mat.bank.map.dispose();mat.bank.bumpMap.dispose();mat.bank.map=scan;mat.bank.bumpMap=scan;
 }
 mat.bank.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 bankPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbankPosition=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader='varying vec3 bankPosition;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float y=bankPosition.y;
   float wet=(1.-smoothstep(-1.76,-.94,y+sin(.36*bankPosition.x+.28*bankPosition.z)*.22));
   float silt=sin(2.63*bankPosition.x+2.1*bankPosition.z+sin(.36*bankPosition.x)*3.);
   float stain=sin((bankPosition.x+.28*bankPosition.z)*.802+sin(.67*y))*sin(.26*y+.16*bankPosition.z);
   float blacken=exp(-pow(abs(y+1.41)*2.27,2.));
   diffuseColor.rgb*=1.-wet*(.36+.11*silt);
   diffuseColor.rgb*=.92+.11*stain-.19*blacken;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.67,.87,.58),blacken*max(stain,.10)*.43);
  `);
 };
 mat.glass=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.28,metalness:.43});
 mat.towerlight=new T.MeshStandardMaterial({color:0x151617,vertexColors:true,roughness:.76,emissive:0xefdac0,emissiveIntensity:0});
 mat.towerlight.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor;');
 };
 mat.bulbs=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,emissive:0xffdf9d,emissiveIntensity:.1});
 const wave={value:0},waterNight={value:0};
 const waveBytes=new Uint8Array(64*64*4),random=rng(152478);
 for(let i=0;i<waveBytes.length;i+=4){waveBytes[i]=random()*255;waveBytes[i+1]=random()*255;waveBytes[i+2]=random()*255;waveBytes[i+3]=255;}
 const windMap=new T.DataTexture(waveBytes,64,64);
 windMap.wrapS=windMap.wrapT=T.RepeatWrapping;windMap.minFilter=windMap.magFilter=T.LinearFilter;windMap.needsUpdate=true;
 const waterProbe={
  reflection:{value:null},reflectionMatrix:{value:new T.Matrix4()},reflectionEnabled:{value:0},
  sunUniform:{value:new T.Vector3(.45,.72,.5)},sunStrength:{value:.5},sunTint:{value:new T.Color(0xffe6c8)},
  surfaceDetail:{value:1},skyMap:{value:null},skyEnabled:{value:0},skyHaze:{value:new T.Color(0xc5d7e7)},skyWeather:{value:0},skyTwilight:{value:0}
 };
 mat.water=new T.MeshStandardMaterial({color:0x33413c,roughness:.71,metalness:0});
 mat.water.onBeforeCompile=s=>{
  s.uniforms.cityWave=wave;s.uniforms.cityNight=waterNight;s.uniforms.cityWind={value:windMap};
  s.uniforms.cityReflection=waterProbe.reflection;s.uniforms.cityReflectionMatrix=waterProbe.reflectionMatrix;
  s.uniforms.cityReflectionOn=waterProbe.reflectionEnabled;s.uniforms.citySun=waterProbe.sunUniform;s.uniforms.citySunPower=waterProbe.sunStrength;
  s.uniforms.citySunTint=waterProbe.sunTint;s.uniforms.citySurfaceDetail=waterProbe.surfaceDetail;
  s.uniforms.citySky=waterProbe.skyMap;s.uniforms.citySkyOn=waterProbe.skyEnabled;s.uniforms.cityHaze=waterProbe.skyHaze;
  s.uniforms.cityWeather=waterProbe.skyWeather;s.uniforms.cityTwilight=waterProbe.skyTwilight;
  s.vertexShader='varying vec3 cityPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cityPos=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader=`varying vec3 cityPos;
   uniform float cityWave,cityNight,cityReflectionOn,citySunPower,citySkyOn,cityWeather,cityTwilight,citySurfaceDetail;
   uniform sampler2D cityReflection,citySky,cityWind;
   uniform mat4 cityReflectionMatrix;
   uniform vec3 citySun,cityHaze,citySunTint;
   ${bostonSky}
  `+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 p=cityPos.xz;
   float t=cityWave;
   float footprint=max(length(dFdx(p)),length(dFdy(p)));
   float waveLo=1.-smoothstep(.88,4.9,footprint),
      waveMd=1.-smoothstep(.289,1.61,footprint),
      waveHi=1.-smoothstep(.105,.74,footprint);
   vec3 windCell=texture2D(cityWind,p*.00048+vec2(.000081*t,-.000114*t)).rgb;
   vec3 swellCell=texture2D(cityWind,p*.00154+vec2(-.000057*t,.000029*t)).gbb;
   vec3 shortCell=citySurfaceDetail>.5?texture2D(cityWind,p*.00382+vec2(.0017*t,-.0019*t)).rgb:windCell.gbr;
   vec2 warped=p+(windCell.rg-.5)*12.2+(swellCell.rg-.50)*6.88;
   vec2 pp=warped+(shortCell.rg-.5)*3.46;
   float drift=windCell.b*6.58+swellCell.g*5.28+shortCell.b*1.18;
   float wind=(.76+.63*smoothstep(.11,.80,windCell.b))*mix(1.,1.22,cityWeather);
   float curl=sin(dot(pp,vec2(.65,-.182))+.128*t);
   float q0=sin(dot(pp,vec2(1.07,2.28))-1.23*t+drift+curl*.91);
   float q1=cos(dot(pp,vec2(-1.268,1.86))-.91*t+drift*.81+shortCell.r*2.1);
   float q2=sin(dot(pp,vec2(2.41,.82))-1.39*t+drift*.55);
   float q3=sin(dot(pp,vec2(3.914,2.81))+2.15*t+drift*.51+q1*.77);
   float q4=sin(dot(pp,vec2(-1.12,4.74))-3.34*t+drift*.91+q0*.44);
   float q5=citySurfaceDetail>.5?cos(dot(pp,vec2(10.3,5.44))+4.0*t+drift):0.;
   float q6=citySurfaceDetail>.5?sin(dot(pp,vec2(-6.46,11.71))-3.31*t+drift*.83):0.;
   float chop=q3*.47+q4*.53;
   // The ripples that break the sun path are much smaller than the swell.
   // Phase modulation bends nearby crests and prevents uninterrupted bars.
   float facetPhase=dot(pp,vec2(5.18,6.72))-3.52*t+1.47*q2+1.28*q1+drift;
   float facetCross=dot(pp,vec2(-5.65,4.09))+2.29*t+.84*q0+drift*.42;
   float facetWave=sin(facetPhase),facetOther=cos(facetCross);
   float dayRipples=(1.-cityNight)*(1.-smoothstep(.13,1.03,footprint));
   vec2 fineSlope=(vec2(.61,.79)*facetWave*.054+vec2(-.81,.59)*facetOther*.023)*dayRipples;
   vec2 swell=.075*(swellCell.rg-.5);
   vec2 slope=(vec2(.52*q0,q0)*.025+vec2(-.36*q1,q1)*.010+vec2(q2,q2*.31)*.013+swell)*waveLo;
   slope+=(vec2(q3,q4)*.015+vec2(q4,-q3)*.004+(shortCell.rg-.5)*.062)*waveMd+vec2(q5,q6)*.0093*waveHi;
   slope=(slope+fineSlope)*wind*(1.-.38*cityNight);
   vec3 n1=normalize(vec3(slope.x,1.,slope.y));
   normal=normalize(mat3(viewMatrix)*n1);
   vec3 waterView=normalize(cameraPosition-cityPos);
   float waterFresnel=.020+.98*pow(clamp(1.0-dot(waterView,n1),0.,1.),4.77);
   float riverVariation=clamp(.52+.16*curl+.15*chop+.21*windCell.g,.04,.99);
   diffuseColor.rgb*=mix(.77+.40*riverVariation, .49+.28*riverVariation, cityNight);
  `).replace('#include <opaque_fragment>',`
   vec3 rr=reflect(-waterView,n1);
   float e=clamp(rr.y,.004,1.),horizon=1.-smoothstep(.006,.234,e);
   vec3 skyDir=normalize(vec3(rr.x,e,rr.z));
   vec3 cloud=vec3(.21,.26,.31);
   if(citySkyOn>.5){
    if(citySurfaceDetail>.5)cloud=bostonCloud(citySky,skyDir,t);
    else {
     vec2 suv=vec2(atan(skyDir.z,skyDir.x)*.159154943+.5+t*.000035,.5+asin(.286+.714*skyDir.y)*.318309886);
     cloud=texture2D(citySky,suv).rgb;
    }
   }
   vec3 skyRadiance=bostonSky(skyDir,cloud,citySun,cityHaze,cityNight,cityWeather,cityTwilight);
   vec3 waterSky=skyRadiance*mix(vec3(.81,.87,.89),vec3(.69,.75,.82),cityNight);
   vec3 reflectColor=waterSky;
   if(cityReflectionOn>.5){
    vec4 rp=cityReflectionMatrix*vec4(cityPos,1.0);
    vec2 uv=.5+.5*rp.xy/max(rp.w,.001);
    float breakSize=(.128+.088*waterFresnel)*mix(1.,.73,cityNight);
    vec2 screenShift=vec2(slope.x+slope.y*.22,slope.y+slope.x*.38)*breakSize;
    vec2 mirrorUV=uv+screenShift;
    float rim=smoothstep(.0,.031,min(min(mirrorUV.x,1.-mirrorUV.x),min(mirrorUV.y,1.-mirrorUV.y)));
    if(rp.w>.021&&rim>.001){
     float smear=mix(.0066,.025,cityNight)*( .56+.44*waterFresnel);
     vec4 s0=texture2D(cityReflection,mirrorUV+vec2(-.0019,-smear*.55));
     vec4 s1=texture2D(cityReflection,mirrorUV+vec2(.0014,.0012));
     vec4 s2=texture2D(cityReflection,mirrorUV+vec2(.0025,smear*.71));
     vec4 proxy=s0*.27+s1*.50+s2*.23;
     vec3 shore=proxy.rgb/max(proxy.a,.035);
     vec3 shade=mix(vec3(.85,.91,.91),vec3(.79,.87,.96),cityNight);
     float nightFalloff=.21+.79*exp(-pow(max(0.,waterView.y)*5.43,2.));
     float silhouette=proxy.a*rim*(.57+.25*riverVariation)*mix(1.,nightFalloff*.91,cityNight);
     reflectColor=mix(reflectColor,shore*shade,silhouette);
     // At night roofs are dark; only reflected interior and path lights have
     // enough energy to survive an extra vertical ripple band in the basin.
     if(cityNight>.12){
      vec4 s3=texture2D(cityReflection,mirrorUV+vec2(-.0029,-smear*1.74));
      vec4 s4=texture2D(cityReflection,mirrorUV+vec2(.0053,smear*1.79));
      vec3 rays=max((s3.rgb+s4.rgb)*.5-vec3(.031,.034,.046),vec3(0.));
      float facet=.29+.51*smoothstep(-.75,.60,q0*.8+q3*.36+q5*.18);
      reflectColor+=rays*facet*.34*rim*cityNight*nightFalloff;
     }
    }
   }
   float weight=clamp(.15+.72*waterFresnel,0.,.88);
   outgoingLight=mix(outgoingLight*(1.-.56*cityNight),reflectColor,weight);
   float sunAngle=max(dot(rr,citySun),0.),warmth=1.-.76*cityWeather;
   float nightGlow=pow(sunAngle,78.)*.122+pow(sunAngle,355.)*.34+pow(sunAngle,1135.)*.72;
   // A surface facet must face the view/sun half-angle. The longer lobe
   // along the sun track only carries energy where a crest faces that
   // angle; near-silver highlights are not a flat color sweep.
   vec3 halfSun=normalize(waterView+citySun+vec3(0.,.00001,0.));
   vec2 sunForward=citySun.xz/max(length(citySun.xz),.0001);
   vec2 sunAcross=vec2(-sunForward.y,sunForward.x);
   vec2 tilt=halfSun.xz/max(halfSun.y,.19)-slope;
   vec2 excess=vec2(dot(tilt,sunAcross),dot(tilt,sunForward));
   float anti=smoothstep(.10,1.05,footprint);
   vec2 local=excess/(vec2(.053,.076)+anti*vec2(.028,.046));
   vec2 broad=excess/vec2(.108,.165);
   float crest=.18+.82*smoothstep(-.36,.73,.62*facetWave+.38*facetOther);
   crest=mix(crest,.72,anti);
   float glint=exp(-dot(local,local)*.89)*crest*(1.-.37*anti)
      *smoothstep(.018,.053,abs(waterView.y));
   float veil=exp(-dot(broad,broad)*.90);
   float sunlight=veil*.044+glint*(.67+.59*waterFresnel);
   vec3 silver=mix(citySunTint,vec3(1.0,.985,.950),.67);
   outgoingLight+=mix(silver*sunlight,citySunTint*nightGlow*(.18+.82*riverVariation),cityNight)
     *citySunPower*warmth*(1.-.96*cityNight);
   #include <opaque_fragment>
  `);
 };
 return {mat,wave,waterNight,facadeNight,waterProbe,streetFinish,dispose(){
  const textures=new Set();
  Object.values(mat).flat().forEach(m=>{for(const k of ['map','bumpMap','roughnessMap','metalnessMap','emissiveMap'])if(m[k])textures.add(m[k]);m.dispose()});
  textures.forEach(t=>t.dispose());windMap.dispose();streetFinish.dispose();
 }};
}
