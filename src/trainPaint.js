import {tulipPccMaterials} from './pcc-saloon.js';
import {pccMedallion} from './pcc-trim.js';
import {routeRibbon,poster,ventLabel} from './saloon.js';
import {finishStock} from './train-finish.js';
import {fitGlazing} from './rail-glass.js';
import * as T from 'three';
function random(seed=24097) {
  return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
}
let patterns;
function getPatterns() {
  if(patterns)return patterns;
  function canvas(w,h,fn,srgb=true) {
    if(typeof document==='undefined')return null;
    const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(c);
    if(srgb)tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
    return tex;
  }
  patterns={
    steel:canvas(1024,256,(c,w,h)=>{
      const r=random(), pix=c.createImageData(w,h);
      for(let y=0;y<h;y++){
        const g=(1-y/h)*42+173+Math.sin(y/h*Math.PI)*13;
        const grain=(r()-.5)*17+Math.sin(y*.61)*3;
        for(let x=0;x<w;x++){
          const i=(y*w+x)*4;
          const n=grain+(r()-.5)*8 + Math.sin(x*.053+y)*.6;
          pix.data[i]=g+n;pix.data[i+1]=g+n+1;pix.data[i+2]=g+n+3;pix.data[i+3]=255;
        }
      }
      c.putImageData(pix,0,0);
      for(let j=0;j<570;j++){
        const x=r()*w,y=r()*h;c.strokeStyle=j%3?'rgba(247,248,252,.05)':'rgba(22,23,24,.08)';
        c.beginPath();c.moveTo(x,y);c.lineTo(x+15+r()*240,y+(r()-.5)*.8);c.stroke();
      }
    }),
    laminate:canvas(256,512,(c,w,h)=>{
      // Worn plastic laminate: fine printed walnut streaks and elongated
      // grain, not wood boards. Deterministic and entirely procedural.
      const rand=random(132382),pix=c.createImageData(w,h);
      const phase=Array.from({length:w},()=>rand()*3.14);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(x+y*w)*4,u=x+Math.sin(y*.011+x*.065)*4.5+2*Math.sin(y*.0063);
        const g=Math.sin(u*.36+Math.sin(u*.123)*.86)+.23*Math.sin(u*.96);
        const n=.85*Math.sin(y*.12+phase[x])+rand()*1.8;
        const tone=(g+.07*n)*10.9+Math.sin(u*.101)*8.4;
        pix.data[i]=89+tone;pix.data[i+1]=58+tone*.78;pix.data[i+2]=43+tone*.59;pix.data[i+3]=255;
      }
      c.putImageData(pix,0,0);
    }),
    doorSteel:canvas(384,384,(c,w,h)=>{
      // Very light mill brush. The scene highlights and the door's
      // kick-plate carry long-range variation; no repeated bands of grime.
      const r=random(31081),p=c.createImageData(w,h);
      for(let y=0;y<h;y++){
        const stroke=(r()-.5)*8;
        for(let x=0;x<w;x++){
          const i=(y*w+x)*4,g=219+stroke+(r()-.5)*5;
          p.data[i]=g;p.data[i+1]=g+1;p.data[i+2]=g+2;p.data[i+3]=255;
        }
      }
      c.putImageData(p,0,0);
    }),
    perforated:canvas(128,128,(c,w,h)=>{
      // Repeat four mill-drilled staggered rows of the seat plenum. Mips
      // average to satin gray, so the perforations don't sparkle far away.
      const r=random(8903),pixels=c.createImageData(w,h);
      for(let j=0;j<w*h;j++){
       const a=212+2*Math.sin((j/w)*.79)+(r()-.5)*7;
       pixels.data.set([a,a+1,a+1,255],j*4);
      }
      c.putImageData(pixels,0,0);
      for(let row=-1;row<=4;row++)for(let col=-1;col<=4;col++){
       const x=col*32+(row%2?16:0),y=row*32;
       const hole=(color,a,b,r0)=>{c.fillStyle=color;c.beginPath();c.arc(x+a,y+b,r0,0,Math.PI*2);c.fill();};
       hole('#c8cbca',.22,1.1,9.7);
       hole('#818482',0,-.4,8.9);
       hole('#25292a',-.30,-.84,7.5);
      }
    }),
    deck:canvas(1024,1024,(c,w,h)=>{
      // Flecked transit rubber, granular filler, dull shoe marks and small
      // hairlines. No dark tile grid: the seams are in the actual deck.
      const r=random(8761),pix=c.createImageData(w,h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const chip=r()<.035?r()*68:0,i=(x+w*y)*4;
        const grain=101+(r()-.5)*48+chip+Math.sin(y*.093+Math.sin(x*.032))*3.4;
        pix.data[i]=grain;pix.data[i+1]=grain;pix.data[i+2]=grain+.45;pix.data[i+3]=255;
      }
      c.putImageData(pix,0,0);
      for(let j=0;j<13500;j++){
        c.fillStyle=j%5===0?'#ebe6d267':j%2?'#d0cfcf3c':'#17151369';
        c.fillRect(r()*w,r()*h,.45+r()*1.9,.37+r()*2.4);
      }
      c.lineCap='round';c.globalCompositeOperation='source-over';
      for(let j=0;j<1700;j++){
        const x=r()*w,y=r()*h,len=2+Math.pow(r(),3)*42,az=r()*Math.PI*2;
        c.lineWidth=.3+r()*1.1;c.strokeStyle=j%4?'#22202517':'#ddd7c725';
        c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(az)*len,y+Math.sin(az)*len);c.stroke();
      }
      for(let j=0;j<101;j++){
        const x=r()*w,y=r()*h;
        c.lineWidth=.9+r()*2.8;c.strokeStyle=j%4?'#10121810':'#c4c1b41b';
        c.beginPath();c.arc(x,y,47+r()*155,r()*6.05,r()*Math.PI*.88);c.stroke();
      }
    }),
    grunge:canvas(512,256,(c,w,h)=>{
      const r=random(13431), pix=c.createImageData(w,h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const value=207+Math.sin((x+y*.35)*.037)*4+(r()-.5)*16;const i=(y*w+x)*4;
        pix.data[i]=value+3;pix.data[i+1]=value+2;pix.data[i+2]=value;pix.data[i+3]=255;
      }
      c.putImageData(pix,0,0);
      for(let j=0;j<510;j++){
        const x=r()*w,y=r()*h;c.fillStyle='rgba(68,59,48,.09)';
        c.fillRect(x,y,.4+r()*2,r()*65);
      }
      const grad=c.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'rgba(12,12,11,0)');grad.addColorStop(.56,'rgba(34,30,25,0)');grad.addColorStop(1,'rgba(46,32,21,.29)');
      c.fillStyle=grad;c.fillRect(0,0,w,h);
    }),
  };
  return patterns;
}
export function releaseTrainPatterns() {
  if(patterns) {for (const p of Object.values(patterns))p?.dispose();patterns=null;}
}
export function trainMaterials(p) {
  const t=getPatterns(), d=T.DoubleSide;
  const st=(name,color,roughness,metalness=0,extra={})=>new T.MeshStandardMaterial({name,color,roughness,metalness,side:d,...extra});
  const e=(name,color,l=.4)=>st(name,color,.31,.1,{emissive:color,emissiveIntensity:l});
  const phys=(name,color,roughness,metalness,extra)=>new T.MeshPhysicalMaterial({name,color,roughness,metalness,side:d,...extra});
  const crrc=p.id==='red'||p.id==='orange',blue=p.id==='blue',former=p.id==='type7';
  const panelHue=blue?0x99aab7:p.id==='type9'?0xa3aba6:p.id==='type8'?0xa9aaa3:0xa6aba4;
  const deckColor=crrc?0x8d9194:blue?0x535e78:p.id==='type9'?0x8d9087:p.id==='type8'?0xadaca4:p.deck;
  const palette={
    shell:p.metal?phys('brushed carbody',p.shell,.35,.62,{map:t.steel,bumpMap:t.steel,bumpScale:.003,envMapIntensity:1.22,anisotropy:.39,anisotropyRotation:Math.PI*.50}):
      st('brushed carbody',p.shell,.42,.04,{map:t.grunge,bumpMap:t.grunge,bumpScale:.004,envMapIntensity:.9}),
    silver:st('powder-finished trim',0x899397,.43,.42,{map:t.steel}),
    chrome:st('polished stainless fittings',0xb3bcc0,.31,.63,{envMapIntensity:1.43}),
    primer:st('weathered chassis',0x2d3032,.91,.25,{map:t.grunge}),
    rubber:st('rubber and gaskets',0x15191a,.78,.04),
    wheel:st('wheel treads',0x646766,.49,.68),
    roof:st('roof / equipment',p.roof,.64,.38,{map:t.grunge}),
    trim:st('lower car panels',p.lower,.52,p.metal?.38:.1,{map:t.grunge}),
    face:phys('cab face',p.face,.31,p.metal?.2:.06,{clearcoat:.37,clearcoatRoughness:.39}),
    paint:phys('satin line color',p.paint,.43,.09,{map:t.grunge,clearcoat:.37,clearcoatRoughness:.36,bumpMap:t.grunge,bumpScale:.0018}),
    glass:phys('glass',new T.Color(p.glass).multiplyScalar(.48),.16,.10,{envMapIntensity:1.28,transparent:true,opacity:.25,depthWrite:false,forceSinglePass:true,clearcoat:1,clearcoatRoughness:.17}),
    deck:st('anti-slip floor',deckColor,p.id==='blue'?.58:.63,.05,{map:t.deck,bumpMap:t.deck,bumpScale:.00063,emissive:0x474543,emissiveIntensity:.056}),
    ceiling:st('enamel ceiling',crrc?0xb6a89b:blue?0xa5b7c5:former?0xc3b8a4:p.wall,.33,.185,{map:t.grunge}),
    woodLaminate:st('Kinki Sharyo printed grain laminate',0xffffff,.395,.024,{map:t.laminate,bumpMap:t.laminate,bumpScale:.0012}),
    interpanel:st('service panel powdercoat',panelHue,.442,.066),
    inskirt:st('dark interior kick panels',blue?0x455365:former?0x5b5147:0x626962,.52,.15,{map:t.grunge}),
    panelShadow:st('interior captive seams',0x313839,.65,.076),
    bellowsValley:st('accordion valleys · neoprene cloth',0x33383a,.835,.025,{map:t.grunge,bumpMap:t.grunge,bumpScale:.0012}),
    bellowsCrest:st('raised accordion folds · rubberized cloth',0x555c5b,.735,.085,{map:t.grunge,bumpMap:t.grunge,bumpScale:.0017}),
    readerLED:e('contactless reader and request signal',0x168db6,.18),
    leaf:st('etched inner door leaf',p.id==='blue'?0xaeb6bc:0xa9aeaa,p.id==='blue'?.30:.405,.34,{map:t.doorSteel,bumpMap:t.doorSteel,bumpScale:.0007}),
    ivory:st('interior wall liners',p.wall,.49,.024,{emissive:p.wall,emissiveIntensity:crrc?.012:blue?.024:.039}),
    vent:st('satin brushed steel fascia',0x90908a,.395,.33,{map:t.steel,envMapIntensity:.93}),
    doorInset:phys('liner return · brushed steel',0xaaa9a1,.41,.53,{map:t.doorSteel,bumpMap:t.doorSteel,bumpScale:.00036,anisotropy:.51,anisotropyRotation:Math.PI*.5,envMapIntensity:.92}),
    wallSeam:st('warm off-white shadow seams',0x9b9685,.554,.03,{map:t.grunge}),
    perforated:st('brushed steel perforated heater',0xa5a6a1,.552,.27,{map:t.perforated,bumpMap:t.perforated,bumpScale:.00036,envMapIntensity:.91}),
    ceilingTray:st('satin overhead inspection tray',0xa7a393,.45,.195,{map:t.doorSteel}),
    lcdFace:phys('glazed saloon information panel',0x20272a,.19,.16,{clearcoat:.67,clearcoatRoughness:.28,envMapIntensity:.90}),
    endCap:st('powder-coated equipment wall',p.id==='orange'?0xb89d64:0xb7a9a1,.439,.044),
    threshold:st('abrasive door threshold',p.id==='red'||p.id==='orange'?0x405b70:0xf2bb3d,.66,.01,{map:t.grunge}),
    grip:st('silicone hand loops',crrc?0x686969:0x313032,.49,.068,{emissive:p.id==='red'||p.id==='orange'?0x353638:0x000000,emissiveIntensity:.02}),
    polymer:st('interior fixtures',p.polymer??0x667474,.6,.02,{emissive:p.polymer??0x667474,emissiveIntensity:.10}),
    seat:phys('seat inserts',p.seats,p.heavyOld||p.id==='red18'?.56:blue?.238:.31,.03,{clearcoat:p.heavyOld||p.id==='red18'?.035:.37,clearcoatRoughness:.281,emissive:p.seats,emissiveIntensity:.025}),
    rail:st('passenger handrails',p.rail,.265,p.rail===0xd6dad9?.56:.08,{emissive:p.rail,emissiveIntensity:.018}),
    lamps:e('interior light diffusers',p.lamps??(blue?0xebf6ff:former?0xffefd8:0xfff7e8),2.15),
    indicator:e('red control indications',0xd12509,.6),
    portDoor:e('port door interlock marker',0x962811,.01),
    starDoor:e('starboard door interlock marker',0x962811,.01),
    headlight:e('leading head lamps',0xffefd8,2.0),
    taillight:e('trailing marker lamps',0xf41209,1.9),
    amber:e('annotation and markers',0xeaa018,1.35),
    dial:st('driver display surfaces',0x253641,.52,.03,{emissive:0x356575,emissiveIntensity:.37}),
  };
  if(p.id==='orange')palette.seat.userData.trainSeatAccent=true;
  if(blue)Object.assign(palette,{
    releaseBezel:st('Blue Line door release blue surround',0x2276b2,.39,.18),
    releaseLens:st('Blue Line door release lens',0x6e7b83,.25,.17),
    releaseGlow:e('enabled passenger door release LEDs',0x67fd2d,1.7)
  });
  if(p.id==='pcc'){
    // Distinct paint, rolled steel and inserts, all owned by the existing
    // train template. Reuse shared pattern textures; never clone them.
    Object.assign(palette,{
      pccOrange:phys('PCC traction-orange baked enamel',0xf19432,.327,.08,{bumpMap:t.grunge,bumpScale:.0012,clearcoat:.36,clearcoatRoughness:.299,envMapIntensity:1.01}),
      pccMaroon:st('PCC oxblood painted belt',0x802e24,.4,.12),
      pccMaroonShadow:st('PCC oxblood belt lower edge',0x4f2928,.42,.09),
      pccDoorGlass:phys('PCC lower folding-door tinted glass',0x233039,.38,.18,{transparent:true,opacity:.69,depthWrite:false,envMapIntensity:.89}),
    });
    palette.roof.color.setHex(0xb2bcc6);palette.roof.roughness=.327;
    palette.roof.metalness=.43;palette.roof.map=t.steel;
    palette.roof.bumpMap=t.steel;palette.roof.bumpScale=.0009;
    palette.roof.envMapIntensity=1.3;
    palette.shell.color.setHex(0xece0bc);palette.shell.map=null;
    palette.shell.bumpScale=.0016;
  }
  fitGlazing(palette.glass,p);finishStock(palette,p);
  if(p.id==='pcc')Object.assign(palette,tulipPccMaterials());
  return palette;
}
function fit(c,txt,x,y,w,fontsize,font='600 sans-serif',colour='white') {
  let f=fontsize;c.font=font.replace(/ (\S+)$/, ' '+f+'px $1');
  while(c.measureText(txt).width > w && f>6) {f--;c.font=font.replace(/ (\S+)$/, ' '+f+'px $1');}
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=colour;c.fillText(txt,x,y);
}
// Original rasterized LED matrix. Sample the glyphs on a much smaller grid
// to keep the physical pixel pitch identical for every destination.
function crrcDestination(c,w,h,text){
  const sw=114,sh=19,gw=w/sw,gh=h/sh;
  const buffer=document.createElement('canvas');buffer.width=sw;buffer.height=sh;
  const glyph=buffer.getContext('2d',{willReadFrequently:true});
  fit(glyph,text,sw*.5,sh*.51,sw-9,14,'700 sans-serif','#ffffff');
  const mask=glyph.getImageData(0,0,sw,sh).data;
  const face=c.createLinearGradient(0,0,0,h);
  face.addColorStop(0,'#1b2027');face.addColorStop(.24,'#101216');
  face.addColorStop(.69,'#101418');face.addColorStop(1,'#171c23');
  c.fillStyle=face;c.fillRect(0,0,w,h);
  for(let y=1;y<sh-1;y++)for(let x=2;x<sw-2;x++){
    const amp=mask[(y*sw+x)*4+3]/255;
    const X=(x+.5)*gw,Y=(y+.5)*gh;
    if(amp<.060){
      c.fillStyle=(x+y)%2?'#151518':'#181819';
      c.fillRect(X-gw*.26,Y-gh*.24,gw*.52,gh*.48);
      continue;
    }
    c.fillStyle=`rgba(245,157,48,${.10+.74*amp})`;
    c.fillRect(X-gw*.40,Y-gh*.41,gw*.80,gh*.82);
    c.fillStyle=`rgba(255,202,109,${.05+.92*amp})`;
    c.fillRect(X-gw*.29,Y-gh*.29,gw*.58,gh*.58);
  }
}
function crrcDestinationMaterial(tex){
  const material=new T.MeshPhysicalMaterial({
    name:'CRRC amber matrix behind laminated headsign glass',map:tex,
    color:tex?0xfdf6ea:0x23272a,metalness:.22,roughness:.34,clearcoat:.72,
    clearcoatRoughness:.255,envMapIntensity:.68,side:T.DoubleSide,
    emissiveMap:tex,emissive:tex?0xffffff:0,emissiveIntensity:1
  });
  const night={value:0};material.userData.ledNight=night;
  material.onBeforeCompile=shader=>{
    shader.uniforms.signNight=night;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nuniform float signNight;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float a=clamp(totalEmissiveRadiance.r-.54*totalEmissiveRadiance.b-.016,0.,1.);
        totalEmissiveRadiance=vec3(1.,.376,.052)*a*(2.42+.56*signNight);
        diffuseColor.rgb*=.59;
      `);
  };
  material.customProgramCacheKey=()=>'crrc-destination-matrix';
  return material;
}
export function trainAtlas(p,serial,headsign,branch='',scale=1,path) {
  const rects={},crrc=p.id==='red'||p.id==='orange';
  const jambTags=['A1','A2','B1','B2','C1','C2','D1','D2'];
  let tex=null;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');
    const w=2048,h=1024;canvas.width=w*scale;canvas.height=h*scale;const c=canvas.getContext('2d');c.scale(scale,scale);
    const tile=(key,x,y,w0,h0,draw)=>{
      c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w0,h0);c.clip();draw(w0,h0);c.restore();
      rects[key]=[(x+.55)/w,1-(y+h0-.55)/h,(x+w0-.55)/w,1-(y+.55)/h];
    };
    const led=(w,h)=> {
      const name=(branch?branch+'  ':'')+String(headsign||p.fallback).slice(0,28).toUpperCase();
      if(crrc){crrcDestination(c,w,h,name);return;}
      if(p.id==='red17'){
        // Translucent red roller in a folded metal capsule; not an LED grid.
        const gradient=c.createLinearGradient(0,0,0,h);
        gradient.addColorStop(0,'#671317');gradient.addColorStop(.44,'#ce262d');
        gradient.addColorStop(.78,'#ad1c26');gradient.addColorStop(1,'#681319');
        c.fillStyle='#231f1e';c.fillRect(0,0,w,h);
        c.fillStyle=gradient;c.beginPath();c.roundRect(4,2,w-8,h-4,Math.round(h*.29));c.fill();
        fit(c,name,w/2,h*.54,w-29,h*.992,'900 sans-serif','#fff5e8');
        return;
      }
      if(p.id==='pcc'){
        c.fillStyle='#191e21';c.fillRect(0,0,w,h);
        const roll=c.createLinearGradient(0,0,0,h);
        roll.addColorStop(0,'#151917');roll.addColorStop(.46,'#343837');roll.addColorStop(1,'#202421');
        c.fillStyle=roll;c.fillRect(7,6,w-14,h-12);
        fit(c,'MATTAPAN–ASHMONT',w/2,h/2+1,w-24,h*.68,'700 Georgia','#ebece6');
        return;
      }
      c.fillStyle='#171e1e';c.fillRect(0,0,w,h);c.fillStyle='#0c0e0d';c.fillRect(6,6,w-12,h-12);
      c.save();
      fit(c,name,w/2,h/2+1,w-24,h*.52,'700 monospace',p.heritage?'#f0e2bb':'#ffc55e');
      if(!p.heritage) {
        c.globalCompositeOperation='source-atop';c.fillStyle='rgba(11,10,5,.5)';
        for(let y=0;y<h;y+=6)c.fillRect(0,y,w,2);
        for(let x=0;x<w;x+=6)c.fillRect(x,0,1.1,h);
      }
      c.restore();
    };
    tile('destination',2,2,640,112,led);
    tile('serial',646,2,230,90,(w,h)=>{
      if(crrc){
        const plate=c.createLinearGradient(0,0,0,h);
        plate.addColorStop(0,'#4a4b51');plate.addColorStop(1,'#313236');
        c.fillStyle=plate;c.fillRect(0,0,w,h);
        c.fillStyle='#66666a';c.fillRect(2,2,w-4,1.8);
      }
      fit(c,serial,w/2,h/2,w-(crrc?20:8),h*(crrc?.91:.77),'800 sans-serif',
        p.heritage||p.heavyOld?'#281f16':crrc?'#f5f3ee':'#f8f6eb');
    });
    tile('sideSerial',880,2,235,80,(w,h)=>{
      if(p.id==='pcc'){fit(c,serial,w/2,h/2,w-13,h*.88,'700 Georgia','#332321');return;}
      c.fillStyle=p.metal?'#253237':'#ddd9c9';c.fillRect(2,3,w-4,h-6);fit(c,serial,w/2,h/2,w-12,h*.63,'700 sans-serif',p.metal?'#fafafa':'#263b30');
    });
    if(p.id==='pcc')tile('pccMedallion',658,509,282,282,(w,h)=>pccMedallion(c,w,h));
    tile('accessible',1120,2,116,116,(w,h)=>{
      c.fillStyle='#235c90';c.roundRect(1,1,w-2,h-2,9);c.fill();
      c.strokeStyle=c.fillStyle='#fdfcff';c.lineCap='round';c.lineJoin='round';c.lineWidth=6;
      c.beginPath();c.arc(51,29,8,0,7);c.fill();
      c.beginPath();c.arc(51,71,27,.6,4.5);c.stroke();
      c.beginPath();c.moveTo(52,44);c.lineTo(56,68);c.lineTo(77,68);c.lineTo(89,94);c.lineTo(97,94);c.moveTo(55,57);c.lineTo(78,57);c.stroke();
    });
    tile('exit',1240,2,262,102,(w,h)=>{c.fillStyle='#336453';c.roundRect(4,4,w-8,h-8,8);c.fill();fit(c,'EXIT',w/2,h*.51,w-18,h*.68,'800 sans-serif','#e5ffe3');});
    tile('warning',1506,2,520,102,(w,h)=>{
      c.fillStyle='#eeead6';c.fillRect(0,0,w,h);c.fillStyle='#c52b25';c.fillRect(0,0,w,h*.4);
      fit(c,'CAUTION',w/2,h*.23,w-18,31,'800 sans-serif');
      fit(c,'DO NOT LEAN AGAINST DOOR',w/2,h*.70,w-12,26,'800 sans-serif','#292e28');
    });
    tile('door',2,121,216,110,(w,h)=>{c.fillStyle='#f5f2e7';c.fillRect(0,0,w,h);fit(c,'STAND CLEAR',w/2,h*.34,w-8,24,'800 sans-serif','#b42925');fit(c,'of moving doors',w/2,h*.71,w-8,18,'600 sans-serif','#242423');});
    tile('priority',222,121,512,126,(w,h)=>{
      c.fillStyle='#184864';c.fillRect(0,0,w,h);
      fit(c,'PRIORITY SEATING',w/2,h*.34,w-22,37,'800 sans-serif');
      fit(c,'Please offer this seat to those who need it',w/2,h*.73,w-18,23,'500 sans-serif');
    });
    tile('map',2,811,2034,207,(w,h)=>routeRibbon(c,w,h,p,branch,path));
    tile('harbor',2,252,650,223,(w,h)=>poster(c,w,h,0));
    tile('music',2,482,650,223,(w,h)=>poster(c,w,h,1));
    tile('placard',745,123,386,116,(w,h)=>ventLabel(c,w,h));
    if(p.id==='red')tile('sideLCD',659,508,369,205,(w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);
      g.addColorStop(0,'#19282b');g.addColorStop(1,'#303c47');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#943b46';c.fillRect(0,0,w,38);
      fit(c,'RED LINE',w*.5,19,w-34,22,'800 sans-serif','#e7e6db');
      fit(c,'THIS TRAIN TO',w*.5,64,w-28,17,'680 sans-serif','#9daab2');
      fit(c,String(headsign||'SERVICE').toUpperCase(),w*.5,104,w-24,32,'750 sans-serif','#caced0');
      c.strokeStyle='#a6adb0';c.lineWidth=3;
      c.beginPath();c.moveTo(w*.16,h*.757);c.lineTo(w*.857,h*.757);c.stroke();
      for(let j=0;j<6;j++){
        c.fillStyle=j===1?'#bdaba0':'#66747c';c.beginPath();c.arc(w*(.16+.696*j/5),h*.757,4.5,0,Math.PI*2);c.fill();
      }
      fit(c,'WATCH THE GAP WHEN BOARDING',w*.5,h*.943,w-25,12,'620 sans-serif','#89959b');
    });

    tile('notice',795,254,498,252,(w,h)=>{
      c.fillStyle='#e5e3d9';c.fillRect(0,0,w,h);
      c.fillStyle='#253748';c.fillRect(0,0,w,59);fit(c,'SERVICE INFORMATION',w/2,30,w-20,26,'750 sans-serif');
      fit(c,'See route maps and station signage',w/2,98,w-36,25,'600 sans-serif','#323d41');
      fit(c,'for connections and accessibility.',w/2,137,w-36,25,'600 sans-serif','#323d41');
      fit(c,'See something? Say something.',w/2,202,w-36,24,'750 sans-serif','#16394b');
    });
    if(p.id==='blue')tile('bowdoinGlyph',1490,126,116,105,(w,h)=>{
      c.fillStyle='#6e7b83';c.fillRect(0,0,w,h);
      c.fillStyle='#eff3ed';c.beginPath();c.moveTo(18,37);c.lineTo(47,9);c.lineTo(47,68);c.closePath();c.fill();
      c.beginPath();c.moveTo(98,37);c.lineTo(69,9);c.lineTo(69,68);c.closePath();c.fill();
      fit(c,'DOOR OPEN',w*.5,88,w-8,15,'800 sans-serif','#e9efed');
    });
    tile('tapHere',1662,125,108,120,(w,h)=>{
      c.fillStyle='#24536c';c.fillRect(0,0,w,h);
      c.strokeStyle='#ade4ed';c.lineWidth=3.2;
      for(const r of [7,15,23]){c.beginPath();c.arc(w*.536,h*.346,r,-.88,.88);c.stroke();}
      c.fillStyle='#d2ebec';c.fillRect(32,33,13,17);
      fit(c,'TAP HERE',w*.5,h*.68,w-11,16,'800 sans-serif','#dceff2');
      fit(c,'HOLD TO READER',w*.5,h*.848,w-7,10,'700 sans-serif','#9dd8e9');
    });
    tile('doorExit',1780,124,116,56,(w,h)=>{
      c.fillStyle='#22342e';c.fillRect(0,0,w,h);
      c.fillStyle='#92bc9c';c.fillRect(2,2,w-4,h-4);
      fit(c,'‹ EXIT ›',w*.5,h*.50,w-6,27,'900 sans-serif','#162226');
    });
    tile('cabOnly',1780,185,116,56,(w,h)=>{
      c.fillStyle='#272924';c.fillRect(0,0,w,h);
      c.strokeStyle='#b9bcae';c.strokeRect(1,1,w-2,h-2);
      fit(c,'OPERATOR ONLY',w*.5,h*.52,w-10,15,'750 sans-serif','#eeeade');
    });
    tile('verticalCaution',1903,124,57,482,(w,h)=>{
      c.fillStyle='#e8e6de';c.fillRect(0,0,w,h);
      c.fillStyle='#f0bc28';c.fillRect(0,25,w,h*.575);
      c.strokeStyle='#282818';c.lineWidth=2.4;
      c.beginPath();c.moveTo(w*.5,40);c.lineTo(w*.79,65);c.lineTo(w*.21,65);c.closePath();c.stroke();
      fit(c,'!',w*.5,55,w-7,16,'900 sans-serif','#272415');
      for(const [j,t] of Array.from('CAUTION').entries())fit(c,t,w*.5,84+j*31,w-6,31,'900 sans-serif','#211f19');
      if(crrc)
        for(const [j,t]of ['WATCH','YOUR','STEP'].entries())fit(c,t,w*.5,342+j*48,w-6,15,'800 sans-serif','#181815');
      else for(const [j,t]of Array.from('STEP').entries())fit(c,t,w*.5,323+j*43,w-6,28,'750 sans-serif','#181815');
    });
    if(crrc){
      for(const [k,id] of jambTags.entries())
        tile('jamb'+id,658+k*52,737,49,34,(w,h)=>{
          c.fillStyle='#e9e5d7';c.fillRect(1,1,w-2,h-2);
          fit(c,id,w*.5,h*.50,w-4,23,'900 sans-serif','#232323');
        });
      tile('doorGlass',1135,125,182,72,(w,h)=>{
        c.fillStyle='#ddd8c9';c.fillRect(0,0,w,h);
        c.fillStyle='#a32d2b';c.fillRect(0,2,w,7);
        fit(c,'KEEP CLEAR',w*.5,h*.50,w-11,23,'800 sans-serif','#252323');
        fit(c,'MOVING DOORS',w*.5,h*.78,w-12,15,'700 sans-serif','#4a3434');
      });
      tile('helpPoint',1322,126,159,72,(w,h)=>{
        c.fillStyle='#353b39';c.fillRect(0,0,w,h);
        fit(c,'PASSENGER',w*.5,h*.29,w-8,20,'700 sans-serif','#eee8d9');
        fit(c,'INTERCOM',w*.5,h*.71,w-9,21,'800 sans-serif','#eee8d9');
      });
    }
    tile('endNotice',1323,255,292,341,(w,h)=>{
      c.fillStyle='#d4e7da';c.fillRect(0,0,w,h);c.fillStyle='#426355';c.fillRect(0,0,w,60);
      fit(c,'EMERGENCY',w*.5,20,w-22,22,'800 sans-serif','#fafafa');
      fit(c,'INSTRUCTIONS',w*.5,43,w-22,22,'800 sans-serif','#fafafa');
      for(const [i,t]of ['Stay on the train.','Follow instructions','from the train crew.','','For assistance, use','the passenger intercom.'].entries()){
        fit(c,t,w*.5,91+i*34,w-34,19,'650 sans-serif','#183730');
      }
      fit(c,'KEEP DOOR CLOSED',w*.5,306,w-20,20,'800 sans-serif','#295545');
    });
    tile('bayArts',1622,266,129,233,(w,h)=>{
      c.fillStyle='#ede4ce';c.fillRect(0,0,w,h);
      c.fillStyle='#213644';c.fillRect(4,4,w-8,152);
      c.fillStyle='#d4a352';c.beginPath();c.arc(92,52,27,0,Math.PI*2);c.fill();
      const bars=['#748a7a','#c87953','#4a797b','#aa9b82'];
      for(let j=0;j<13;j++){
        const x=5+j*9.4,y=118-((j*37)%43);
        c.fillStyle=bars[j%bars.length];c.fillRect(x,y,9,155-y);
        if(j%5===2)c.fillRect(x+1,y-10,2,14);
      }
      c.fillStyle='#285767';c.fillRect(5,125,w-10,30);
      for(let j=0;j<19;j++){
        c.fillStyle=j%3===1?'#6b9a9c':'#9e9e8c';
        c.fillRect(8+((j*43)%104),129+((j*31)%20),8+(j*7)%13,1.4);
      }
      fit(c,'BOSTON',w*.5,172,w-8,19,'900 sans-serif','#29352f');
      fit(c,'Waterfront walks',w*.5,197,w-12,13,'650 sans-serif','#29352f');
      fit(c,'BY RAIL + ON FOOT',w*.5,218,w-12,9,'750 sans-serif','#456253');
    });
    tile('bayCourtesy',1757,266,129,233,(w,h)=>{
      c.fillStyle='#253947';c.fillRect(0,0,w,h);
      c.fillStyle='#daebed';c.fillRect(6,6,w-12,h-12);
      c.fillStyle='#aa3d36';c.fillRect(6,6,w-12,39);
      fit(c,'ON BOARD',w*.5,27,w-16,17,'850 sans-serif','#fff8e7');
      for(const [i,t] of ['Move in','from the doors.','Keep the aisle','clear.','Make space for','the next rider.'].entries()){
        fit(c,t,w*.5,69+i*25,w-18,i%2===0?13:12,'750 sans-serif','#213640');
      }
      c.fillStyle='#c23836';c.fillRect(16,h-17,w-32,3);
    });
    tile('saloonBoard',1040,620,990,106,(w,h)=>{
      c.fillStyle='#121211';c.fillRect(0,0,w,h);
      fit(c,(branch?branch+'  ':'')+String(headsign||p.fallback).toUpperCase(),w*.5,h*.51,w-48,57,'600 monospace',crrc?'#ff654b':p.id==='type8'?'#d0ea7c':p.id==='type9'?'#b8e6b7':'#f4b65f');
      c.fillStyle='#121211af';for(let i=0;i<h;i+=5)c.fillRect(0,i,w,2);for(let i=0;i<w;i+=5)c.fillRect(i,0,1,h);
    });
    tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  } else {
    for(const k of ['destination','serial','sideSerial','accessible','exit','warning','door','priority','map','placard','music','harbor','notice','verticalCaution','endNotice','saloonBoard','tapHere','doorExit','cabOnly','bayArts','bayCourtesy'])rects[k]=[0,0,1,1];
    if(p.id==='blue')rects.bowdoinGlyph=[0,0,1,1];
    if(p.id==='pcc')rects.pccMedallion=[0,0,1,1];
    if(p.id==='red')rects.sideLCD=[0,0,1,1];
    if(crrc)for(const k of ['doorGlass','helpPoint',...jambTags.map(id=>'jamb'+id)])rects[k]=[0,0,1,1];
  }
  const material=new T.MeshBasicMaterial({name:'vehicle lettering',map:tex,color:tex?0xffffff:0x656768,side:T.DoubleSide,transparent:false,alphaTest:tex?.56:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const destination=crrc?crrcDestinationMaterial(tex):p.id==='red17'?Object.assign(material.clone(),{
    name:'01700 translucent red destination roll',color:new T.Color(1.62,1.5,1.34)}):null;
  return {rects,material,destination,texture:tex,signs:[],dynamic:!!path&&!!tex};
}
