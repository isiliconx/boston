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
    deck:canvas(512,512,(c,w,h)=>{
      const r=random(8761), pix=c.createImageData(w,h);
      for(let j=0;j<w*h;j++){
        const f=40+Math.floor(r()*88), fleck=r()<.085?r()*90:0,i=j*4;
        pix.data[i]=f+fleck;pix.data[i+1]=f+fleck;pix.data[i+2]=f+fleck+3;pix.data[i+3]=255;
      }
      c.putImageData(pix,0,0);
      for(let j=0;j<2200;j++){
        c.fillStyle=j%3?'rgba(207,201,198,.36)':'rgba(19,20,21,.66)';
        c.fillRect(r()*w,r()*h,.7+r()*2.0,.5+r()*1.5);
      }
      c.strokeStyle='rgba(1,1,1,.13)';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2);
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
    deck:st('anti-slip floor',p.deck,.87,.12,{map:t.deck,emissive:0x33322f,emissiveIntensity:.21}),
    ivory:st('interior wall liners',p.wall,.48,.02,{emissive:p.wall,emissiveIntensity:.20}),
    polymer:st('interior fixtures',p.polymer??0x667474,.6,.02,{emissive:p.polymer??0x667474,emissiveIntensity:.10}),
    seat:phys('seat inserts',p.seats,.51,.02,{clearcoat:.14,clearcoatRoughness:.4,emissive:p.seats,emissiveIntensity:.14}),
    rail:st('passenger handrails',p.rail,.32,p.rail===0xd6dad9?.56:.08,{emissive:p.rail,emissiveIntensity:.11}),
    lamps:e('interior light diffusers',p.lamps??0xfff2d7,1.7),
    indicator:e('red control indications',0xd12509,.6),
    portDoor:e('port door interlock marker',0x962811,.01),
    starDoor:e('starboard door interlock marker',0x962811,.01),
    headlight:e('leading head lamps',0xffefd8,2.0),
    taillight:e('trailing marker lamps',0xf41209,1.9),
    amber:e('annotation and markers',0xeaa018,1.35),
    dial:st('driver display surfaces',0x253641,.52,.03,{emissive:0x356575,emissiveIntensity:.37}),
  };
  const wet={value:0}, time={value:0};
  palette.glass.userData.wet=wet;
  palette.glass.userData.time=time;
  palette.glass.onBeforeCompile=shader=>{
    shader.uniforms.trainWet=wet;shader.uniforms.trainSeconds=time;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vTrainPane;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvTrainPane=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 vTrainPane;
      uniform float trainWet;
      uniform float trainSeconds;
      float trainDrop(vec2 v) {return fract(sin(dot(v,vec2(78.233,19.31)))*2395.889);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float glassAngle=abs(dot(normalize(vNormal),normalize(vViewPosition)));
        diffuseColor.a=mix(diffuseColor.a,.65,pow(1.0-glassAngle,3.0));
        if(trainWet>.003){
          vec2 grid=vTrainPane*vec2(39.,24.);
          grid.y+=trainSeconds*(.41+trainDrop(vec2(floor(grid.x),1.))*.74);
          vec2 cell=floor(grid), f=fract(grid)-.5;
          f.x+=(trainDrop(cell+1.)-.5)*.66;
          f.y+=(trainDrop(cell+4.)-.5)*.53;
          float area=1.-smoothstep(.084,.139,length(f*vec2(1.7,.58)));
          float streak=area*step(.57,trainDrop(cell+.3))*trainWet;
          diffuseColor.a=max(diffuseColor.a,streak*.58);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.52,.56),streak*.48);
        }`);
  };
  return palette;
}
function fit(c,txt,x,y,w,fontsize,font='600 sans-serif',colour='white') {
  let f=fontsize;c.font=font.replace(/ (\S+)$/, ' '+f+'px $1');
  while(c.measureText(txt).width > w && f>6) {f--;c.font=font.replace(/ (\S+)$/, ' '+f+'px $1');}
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=colour;c.fillText(txt,x,y);
}
export function trainAtlas(p,serial,headsign,branch='') {
  const rects={};
  let tex=null;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');
    const w=2048,h=1024;canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
    const tile=(key,x,y,w0,h0,draw)=>{
      c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w0,h0);c.clip();draw(w0,h0);c.restore();
      rects[key]=[(x+.55)/w,1-(y+h0-.55)/h,(x+w0-.55)/w,1-(y+.55)/h];
    };
    const led=(w,h)=> {
      c.fillStyle='#171e1e';c.fillRect(0,0,w,h);c.fillStyle='#0c0e0d';c.fillRect(6,6,w-12,h-12);
      c.save();
      const name=(branch?branch+'  ':'')+String(headsign||p.fallback).slice(0,28).toUpperCase();
      fit(c,name,w/2,h/2+1,w-24,h*.52,'700 monospace',p.heritage?'#f0e2bb':'#ffc55e');
      if(!p.heritage) {
        c.globalCompositeOperation='source-atop';c.fillStyle='rgba(11,10,5,.5)';
        for(let y=0;y<h;y+=6)c.fillRect(0,y,w,2);
        for(let x=0;x<w;x+=6)c.fillRect(x,0,1.1,h);
      }
      c.restore();
    };
    tile('destination',2,2,640,112,led);
    tile('serial',646,2,230,90,(w,h)=>fit(c,serial,w/2,h/2,w-8,h*.77,'800 sans-serif',(p.heritage||p.heavyOld?'#281f16':'#f8f6eb')));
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
    tile('map',739,121,1160,110,(w,h)=>{
      c.fillStyle='#e5e5dc';c.fillRect(0,0,w,h);c.fillStyle='#253139';c.fillRect(0,0,140,h);
      fit(c,p.routeName.toUpperCase(),70,52,122,20,'800 sans-serif');
      let color='#'+p.paint.toString(16).padStart(6,'0');
      c.fillStyle=color;c.fillRect(156,48,980,9);
      const stops=p.map, stp=980/(Math.max(stops.length-1,1));
      for(let i=0;i<stops.length;i++){
        const x=156+i*stp;c.beginPath();c.arc(x,52.5,9,0,7);c.fillStyle=color;c.fill();c.beginPath();c.arc(x,52.5,5,0,7);c.fillStyle='#fbfaf1';c.fill();
        c.textAlign='center';c.textBaseline='middle';c.font='700 18px sans-serif';c.fillStyle='#252d30';c.fillText(stops[i],x,i%2?81:22);
      }
    });
    tile('cabScreen',2,253,512,350,(w,h)=>{
      c.fillStyle='#142128';c.fillRect(0,0,w,h);
      c.fillStyle='#263943';c.fillRect(10,10,w-20,52);c.fillRect(10,278,w-20,64);
      fit(c,'TRAIN STATUS',w/2,36,w-22,30,'700 monospace','#dbeff1');
      c.font='700 26px monospace';c.textAlign='left';c.fillStyle='#95d8df';
      for(const [i,k] of ['CIRCUIT','BRAKE PIPE','TRACTION','DOOR LOOP'].entries())c.fillText(k,29,101+i*43);
      for(let i=0;i<4;i++){c.fillStyle=i===1?'#d7aa4e':'#638f76';c.fillRect(306,91+i*43,162,17);}
      fit(c,serial+'  //  LEAD',w/2,311,w-30,26,'700 monospace','#9cbfcb');
    });
    tile('dial',519,254,272,272,(w,h)=>{
      const x=w/2,y=h/2; c.beginPath();c.arc(x,y,x-1,0,7);c.fillStyle='#101918';c.fill();c.strokeStyle='#7c958f';c.lineWidth=7;c.stroke();
      c.strokeStyle='#d6e7dc';c.lineWidth=3;
      for(let i=0;i<=14;i++){
        const a=(135+i*270/14)*Math.PI/180;c.beginPath();c.moveTo(x+Math.cos(a)*111,y+Math.sin(a)*111);c.lineTo(x+Math.cos(a)*(i%2?99:87),y+Math.sin(a)*(i%2?99:87));c.stroke();
        if(i%2===0)fit(c,String(i*5),x+Math.cos(a)*69,y+Math.sin(a)*69,35,21,'650 monospace','#e5eada');
      }
      fit(c,'mph',x,y+54,70,19,'650 monospace','#c2d4cb');
    });
    tile('notice',795,254,498,252,(w,h)=>{
      c.fillStyle='#e5e3d9';c.fillRect(0,0,w,h);
      c.fillStyle='#253748';c.fillRect(0,0,w,59);fit(c,'SERVICE INFORMATION',w/2,30,w-20,26,'750 sans-serif');
      fit(c,'See route maps and station signage',w/2,98,w-36,25,'600 sans-serif','#323d41');
      fit(c,'for connections and accessibility.',w/2,137,w-36,25,'600 sans-serif','#323d41');
      fit(c,'See something? Say something.',w/2,202,w-36,24,'750 sans-serif','#16394b');
    });
    tile('speedScreen',2,614,480,372,(w,h)=>{
      c.fillStyle='#101c22';c.fillRect(0,0,w,h);
      const x=w*.50,y=h*.48,R=130;
      c.strokeStyle='#314754';c.lineWidth=7;
      c.beginPath();c.arc(x,y,R,Math.PI*.735,Math.PI*2.23);c.stroke();
      for(let j=0;j<=14;j++) {
        const a=(135+j*19.2857)*Math.PI/180;
        c.strokeStyle=j===14?'#e78d58':'#dae5d9';c.lineWidth=j%2?2:3.5;
        c.beginPath();c.moveTo(x+Math.cos(a)*R,y+Math.sin(a)*R);c.lineTo(x+Math.cos(a)*(R-(j%2?12:24)),y+Math.sin(a)*(R-(j%2?12:24)));c.stroke();
        if(j%2===0)fit(c,String(j*5),x+Math.cos(a)*91,y+Math.sin(a)*91,38,22,'650 monospace','#c3d8dc');
      }
      c.fillStyle='#36434a';c.fillRect(x-39,y+28,78,25);
      fit(c,'MPH',x,y+40,73,20,'750 monospace','#f2efd6');
      for(let j=0;j<4;j++){c.fillStyle=j%3?'#324955':'#509774';c.fillRect(22+j*111,h-52,106,27);}
      fit(c,'CAB SIGNAL / SPEED',w*.5,27,w-22,21,'700 monospace','#a6c6d4');
    });
    tile('auxScreen',488,614,297,361,(w,h)=>{
      c.fillStyle='#1f2728';c.fillRect(0,0,w,h);c.fillStyle='#12191b';c.fillRect(w*.12,h*.27,w*.77,h*.407);
      c.fillStyle='#395658';c.fillRect(w*.20,h*.31,w*.52,h*.09);
      c.fillStyle='#35584d';c.fillRect(w*.20,h*.44,w*.41,h*.022);
      c.fillStyle='#87784e';c.fillRect(w*.20,h*.51,w*.39,h*.027);
      fit(c,'RADIO / INTERCOM',w*.5,h*.17,w-17,25,'700 monospace','#b7c8c0');
      for(let j=0;j<4;j++){c.fillStyle=j===2?'#511f19':'#52615f';c.fillRect(33+j*58,h*.77,43,35);}
    });
    tile('pressure',790,613,239,239,(w,h)=>{
      const x=w*.5,y=h*.5;
      c.fillStyle='#0f1514';c.beginPath();c.arc(x,y,w*.497,0,7);c.fill();
      c.strokeStyle='#b2c8ba';c.lineWidth=2;
      for(let j=0;j<=10;j++){const a=(135+j*27)*Math.PI/180;c.beginPath();c.moveTo(x+Math.cos(a)*99,y+Math.sin(a)*99);c.lineTo(x+Math.cos(a)*85,y+Math.sin(a)*85);c.stroke();}
      fit(c,'AIR / PSI',x,y+52,120,19,'700 sans-serif','#d6dcd3');
      c.strokeStyle='#d4a253';c.lineWidth=4;c.beginPath();c.moveTo(x,y);c.lineTo(x+54,y-50);c.stroke();
    });
    tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  } else {
    for(const k of ['destination','serial','sideSerial','accessible','exit','warning','door','priority','map','cabScreen','dial','notice','speedScreen','auxScreen','pressure'])rects[k]=[0,0,1,1];
  }
  const material=new T.MeshBasicMaterial({name:'vehicle lettering',map:tex,color:tex?0xffffff:0x656768,side:T.DoubleSide,transparent:false,alphaTest:tex?.56:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  return {rects,material,texture:tex};
}
