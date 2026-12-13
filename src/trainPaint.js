import {tulipPccMaterials} from './pcc-saloon.js';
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
  const palette={
    shell:p.metal?phys('brushed carbody',p.shell,.35,.62,{map:t.steel,bumpMap:t.steel,bumpScale:.003,envMapIntensity:1.22,anisotropy:.39,anisotropyRotation:Math.PI*.50}):
      st('brushed carbody',p.shell,.42,.04,{map:t.grunge,bumpMap:t.grunge,bumpScale:.004,envMapIntensity:.9}),
    silver:st('powder-finished trim',0xb1bcbf,.34,.49,{map:t.steel}),
    chrome:st('polished stainless fittings',0xcdd5d7,.23,.61,{envMapIntensity:1.43}),
    primer:st('weathered chassis',0x2d3032,.91,.25,{map:t.grunge}),
    rubber:st('rubber and gaskets',0x15191a,.78,.04),
    wheel:st('wheel treads',0x646766,.49,.68),
    roof:st('roof / equipment',p.roof,.64,.38,{map:t.grunge}),
    trim:st('lower car panels',p.lower,.52,p.metal?.38:.1,{map:t.grunge}),
    face:phys('cab face',p.face,.31,p.metal?.2:.06,{clearcoat:.37,clearcoatRoughness:.39}),
    paint:phys('satin line color',p.paint,.43,.09,{map:t.grunge,clearcoat:.37,clearcoatRoughness:.36,bumpMap:t.grunge,bumpScale:.0018}),
    glass:phys('glass',new T.Color(p.glass).multiplyScalar(.48),.16,.10,{envMapIntensity:1.28,transparent:true,opacity:.25,depthWrite:false,forceSinglePass:true,clearcoat:1,clearcoatRoughness:.17}),
    deck:st('anti-slip floor',p.deck,.63,.05,{map:t.deck,bumpMap:t.deck,bumpScale:.00063,emissive:0x474543,emissiveIntensity:.056}),
    ceiling:st('enamel ceiling',p.id==='red'||p.id==='orange'?0xcdbfac:p.wall,.33,.185,{map:t.grunge}),
    leaf:st('etched inner door leaf',p.id==='blue'?0xaeb6bc:0xbdc0bc,p.id==='blue'?.30:.385,.30,{map:t.doorSteel,bumpMap:t.doorSteel,bumpScale:.0007}),
    ivory:st('interior wall liners',p.wall,.48,.02,{emissive:p.wall,emissiveIntensity:.115}),
    vent:st('satin brushed steel fascia',0x9fa29d,.386,.39,{map:t.steel,envMapIntensity:1.06}),
    endCap:st('powder-coated yellow end wall',0xe7aa29,.415,.046,{emissive:0xb76b1b,emissiveIntensity:.13}),
    threshold:st('abrasive door threshold',p.id==='red'||p.id==='orange'?0x405b70:0xf2bb3d,.66,.01,{map:t.grunge}),
    grip:st('silicone hand loops',p.id==='red'||p.id==='orange'?0xc9c3b7:0x313032,.49,.068,{emissive:p.id==='red'||p.id==='orange'?0xa5a09b:0x000000,emissiveIntensity:.14}),
    polymer:st('interior fixtures',p.polymer??0x667474,.6,.02,{emissive:p.polymer??0x667474,emissiveIntensity:.10}),
    seat:phys('seat inserts',p.seats,.40,.03,{clearcoat:.14,clearcoatRoughness:.4,emissive:p.seats,emissiveIntensity:.14}),
    rail:st('passenger handrails',p.rail,.265,p.rail===0xd6dad9?.56:.08,{emissive:p.rail,emissiveIntensity:.11}),
    lamps:e('interior light diffusers',p.lamps??0xfff7e8,3.65),
    indicator:e('red control indications',0xd12509,.6),
    portDoor:e('port door interlock marker',0x962811,.01),
    starDoor:e('starboard door interlock marker',0x962811,.01),
    headlight:e('leading head lamps',0xffefd8,2.0),
    taillight:e('trailing marker lamps',0xf41209,1.9),
    amber:e('annotation and markers',0xeaa018,1.35),
    dial:st('driver display surfaces',0x253641,.52,.03,{emissive:0x356575,emissiveIntensity:.37}),
  };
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
    tile('sideSerial',880,2,235,80,(w,h)=>{c.fillStyle=p.metal?'#253237':'#ddd9c9';c.fillRect(2,3,w-4,h-6);fit(c,serial,w/2,h/2,w-12,h*.63,'700 sans-serif',p.metal?'#fafafa':'#263b30');});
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
    tile('notice',795,254,498,252,(w,h)=>{
      c.fillStyle='#e5e3d9';c.fillRect(0,0,w,h);
      c.fillStyle='#253748';c.fillRect(0,0,w,59);fit(c,'SERVICE INFORMATION',w/2,30,w-20,26,'750 sans-serif');
      fit(c,'See route maps and station signage',w/2,98,w-36,25,'600 sans-serif','#323d41');
      fit(c,'for connections and accessibility.',w/2,137,w-36,25,'600 sans-serif','#323d41');
      fit(c,'See something? Say something.',w/2,202,w-36,24,'750 sans-serif','#16394b');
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
    tile('saloonBoard',1040,620,990,106,(w,h)=>{
      c.fillStyle='#121211';c.fillRect(0,0,w,h);
      fit(c,(branch?branch+'  ':'')+String(headsign||p.fallback).toUpperCase(),w*.5,h*.51,w-48,57,'600 monospace','#f4b65f');
      c.fillStyle='#121211af';for(let i=0;i<h;i+=5)c.fillRect(0,i,w,2);for(let i=0;i<w;i+=5)c.fillRect(i,0,1,h);
    });
    tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  } else {
    for(const k of ['destination','serial','sideSerial','accessible','exit','warning','door','priority','map','placard','music','harbor','notice','verticalCaution','endNotice','saloonBoard'])rects[k]=[0,0,1,1];
    if(crrc)for(const k of ['doorGlass','helpPoint',...jambTags.map(id=>'jamb'+id)])rects[k]=[0,0,1,1];
  }
  const material=new T.MeshBasicMaterial({name:'vehicle lettering',map:tex,color:tex?0xffffff:0x656768,side:T.DoubleSide,transparent:false,alphaTest:tex?.56:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  return {rects,material,destination:crrc?crrcDestinationMaterial(tex):null,texture:tex,signs:[],dynamic:!!path&&!!tex};
}
