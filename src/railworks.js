import {makeParkGreenStationArt} from './park-green-station-art.js';
import {disposeDistrict} from './landmark-kit.js';
import {parkRailLocal,parkRailWorld} from './park-green-fit.js';
import {PARK_GREEN_RAIL} from './park-green-layout.js';
import {makeKenmoreFloors} from './kenmore-floors.js';
import {makeKenmorePlatforms} from './kenmore-platform-art.js';
import {kenmoreRailZone,kenmoreStationZone,stationTracks} from './kenmore-rail-build.js';
import {copleyShellLimits} from './copley-platform.js';
import {gravelPockets,pitch as tiePitch} from './gravel.js';
import {groveDeck,yardSpan} from './riverside-bridge.js';
import {bridgeTower} from './bridge-tower.js';
import {photoLayer} from './materials.js';
import * as T from 'three';
import {broadwaySpan} from './public-footpath.js';
import {stationScan} from './station-materials.js';
import {sectionAt,lightRail,nearestStop,clamp,tau} from './geometry.js';
import {createTunnel,createStation,stationHalfLength,platformHalfLength} from './station.js';
import {tunnelFamily} from './station-tunnel.js';
import {platformShafts} from './station-shafts.js';
import {cutStationGeometry} from './station-voids.js';
import {bridgeCurbWear,railheadWear,streetSlabWear,thirdRailGuardWear} from './rail-surface-material.js';
import {embeddedMaterialMix,embeddedStreetSection,individualRailJoints,RAIL_LOCAL_U,RAIL_TOP_REPEAT} from './rail-surface-profile.js';
import {contactInsulator,drainCover,portalBlend,railHardwareFamilies,runningRailGaugeCenter,sleeperAppearance,sleeperForms} from './rail-detail.js';
import {BRIDGE_DECK_Y,BRIDGE_MEDIAN_EDGE,BRIDGE_BIKE_EDGE,BRIDGE_CURB,BRIDGE_HALF_WIDTH,longfellowPiers,LONGFELLOW_INBOUND_TAPER} from './bridge-profile.js';

const up=new T.Vector3(0,1,0),baseBox=new T.BoxGeometry(),midpoint=new T.Vector3(),
  coarseChip=new T.PolyhedronGeometry([.96,.04,.15,.31,-.11,.94,-.79,.10,.57,-.79,.03,-.50,
    .18,.27,-.84,.19,.89,-.06,-.11,-.85,.09],[0,5,1,1,5,2,2,5,3,3,5,4,4,5,0,1,6,0,2,6,1,3,6,2,4,6,3,0,6,4],1,0),
  chipGeo=new T.OctahedronGeometry(1),trackWet={value:0};
const noisy=(x)=>{const r=Math.sin(x*17.119+31.77)*4731.677;return r-Math.floor(r)};
const seedGen=seed=>()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
const cache=new Map();
function surface(name,col,rough=.78,metal=.03,recipe='',emissive=0){
  if(cache.has(name))return cache.get(name);
  const m=new T.MeshStandardMaterial({name,color:col,roughness:rough,metalness:metal,side:T.DoubleSide,emissive:col,emissiveIntensity:emissive});
  const pbr=recipe.startsWith('station_')?stationScan(recipe.slice(8)):null;
  const scan=photoLayer(recipe);
  if(pbr){
    Object.assign(m,pbr);
    const strength=recipe==='station_timber'?.60:.34;
    m.normalScale=new T.Vector2(strength,strength);
  }else if(scan){
    m.map=scan;m.bumpMap=scan;
    m.bumpScale=recipe==='ballast'?.055:recipe==='asphalt'?.017:.012;
    if(recipe==='ballast')m.color.set(name==='tunnel ballast'?0x3f3831:0x998f87);
    if(recipe==='asphalt')m.color.set(0x64666d);
  }else if(recipe){
    const canvas=document.createElement('canvas'),s=recipe==='ballast'?1024:512;
    canvas.width=canvas.height=s;
    const ctx=canvas.getContext('2d'),r=seedGen(761881);
    ctx.fillStyle='#b3b3b3';ctx.fillRect(0,0,s,s);
    if(recipe==='tunnelchips'){
      const ang=tau/7;
      ctx.fillStyle='#423b33';ctx.fillRect(0,0,s,s);
      for(let i=0;i<1750;i++){
        const x=r()*s,y=r()*s,rad=4.3+r()*9.3,t=r()*tau,v=37+r()*111;
        const corners=Array.from({length:7},(_,k)=>{const a=t+k*ang,m=rad*(.63+.46*r());return [Math.cos(a)*m,Math.sin(a)*m*.77];});
        ctx.fillStyle='rgba(10,8,6,.66)';
        ctx.beginPath();corners.forEach(([a,b],k)=>ctx[k?'lineTo':'moveTo'](x+a+1.4,y+b+1.4));ctx.closePath();ctx.fill();
        ctx.fillStyle=`rgb(${v},${v*.96},${v*.89})`;
        ctx.beginPath();corners.forEach(([a,b],k)=>ctx[k?'lineTo':'moveTo'](x+a,y+b));ctx.closePath();ctx.fill();
        const k=1+Math.floor(r()*3);
        ctx.fillStyle=`rgba(${Math.round(v+52)},${Math.round(v+43)},${Math.round(v+33)},.69)`;
        ctx.beginPath();ctx.moveTo(x+corners[k][0],y+corners[k][1]);
        ctx.lineTo(x+corners[k+1][0],y+corners[k+1][1]);ctx.lineTo(x-rad*.154,y+rad*.183);ctx.closePath();ctx.fill();
      }
    }else if(recipe==='ballast'){
      ctx.fillStyle='#454445';ctx.fillRect(0,0,s,s);
      for(let i=0;i<28000;i++){
        const x=r()*s,y=r()*s,v=80+r()*155,ang=r()*tau,a=1+r()*7,b=2+r()*5;
        ctx.save();ctx.translate(x,y);ctx.rotate(ang);
        ctx.fillStyle='rgba(10,8,8,.4)';ctx.fillRect(-a,-b+1,a*2+2,b*2+1);
        ctx.fillStyle='rgb('+v+','+(v*.96)+','+(v*.94)+')';
        ctx.beginPath();ctx.moveTo(-a,0);ctx.lineTo(-a*.6,-b);ctx.lineTo(a*.5,-b*.7);ctx.lineTo(a,b*.45);ctx.lineTo(-a*.4,b);ctx.fill();
        ctx.fillStyle='rgba(255,255,255,.32)';ctx.fillRect(-a*.48,-b*.76,a,.9);ctx.restore();
      }
    }else if(recipe==='stone'){
      for(let y=0;y<8;y++)for(let x=-1;x<4;x++){
        const u=(x+(y%2)*.5)*128,v=64*y;
        const b=138+r()*91;
        ctx.fillStyle='rgb('+b+','+b+','+(b-5)+')';ctx.fillRect(u,v,128,64);
        ctx.fillStyle='rgba(0,0,0,.48)';ctx.fillRect(u,v,128,3);ctx.fillRect(u,v,3,64);
        ctx.fillStyle='rgba(255,255,255,.65)';ctx.fillRect(u+3,v+3,124,2);
      }
    }else if(recipe==='concrete'){
      for(let i=0;i<4;i++){ctx.fillStyle='#858585';ctx.fillRect(0,i*s/4,s,2);ctx.fillRect(i*s/4,0,2,s)}
      for(let i=0;i<70;i++){ctx.fillStyle='rgba(0,0,0,.04)';ctx.fillRect(r()*s,0,r()*9,s*r())}
    }else if(recipe==='mesh'){
      ctx.clearRect(0,0,s,s);ctx.strokeStyle='#bac0ba';ctx.lineWidth=3;
      for(let i=-16;i<33;i++){
        ctx.beginPath();ctx.moveTo(i*32,0);ctx.lineTo(i*32+s,s);ctx.moveTo(i*32,0);ctx.lineTo(i*32-s,s);ctx.stroke();
      }
      m.alphaTest=.26;
    }else if(recipe==='asphalt'){
      ctx.fillStyle='#ababab';ctx.fillRect(0,0,s,s);
      for(let i=0;i<140;i++){ctx.fillStyle='rgba(0,0,0,.017)';ctx.fillRect(r()*s,0,8+r()*7,s)}
    }
    const image=ctx.getImageData(0,0,s,s);
    for(let i=0;i<image.data.length;i+=4){const b=(r()-.5)*(recipe==='ballast'?57:27);for(let c=0;c<3;c++)image.data[i+c]+=b}
    ctx.putImageData(image,0,0);
    const tex=new T.CanvasTexture(canvas);tex.anisotropy=8;tex.wrapS=tex.wrapT=T.RepeatWrapping;
    m.map=tex;
    if(recipe==='tunnelchips')tex.colorSpace=T.SRGBColorSpace;
    if(recipe!=='mesh'){m.bumpMap=tex;m.bumpScale=recipe==='tunnelchips'?.040:recipe==='ballast'?.028:.009}
  }
  const soaked=name==='tunnel ballast'||name==='crosstie tunnel'||name==='trackbed angular aggregate'||name==='tunnel drainage concrete';
  if(soaked){
    m.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= .47;\nreflectedLight.directSpecular *= .71;');
    };
    m.customProgramCacheKey=()=> 'tunnel-blackened-aggregate-v1';
  }
  cache.set(name,m);
  return m;
}
function palette(){
  const cast=surface('forged rail clips and castings',0xf4f0e5,.73,.32);
  cast.vertexColors=true;
  return {
    cast,
    plate:surface('plated',0x62605b,.59,.41,'station_iron'),
    rust:surface('rail web',0x886650,.69,.39,'station_iron'),
    steel:surface('steel',0x697174,.38,.74),
    crown:surface('running rail crown',0xc2c9c5,.21,.88),
    tie:surface('crosstie',0x716651,.89,.022,'station_timber'),
    tieC:surface('concrete tie',0x99928a,.89,.015,'concrete'),
    darkTie:surface('crosstie tunnel',0x282421,.94,.018,'station_timber'),
    darkStone:surface('tunnel ballast',0x59564e,.94,0,'tunnelchips',.020),
    stoneChip:surface('trackbed angular aggregate',0x575149,.96,.025),
    subdrain:surface('tunnel drainage concrete',0x38332e,.9,.028,'concrete',.035),
    tunnelSlab:surface('poured track slab',0x797266,.84,.017,'concrete',.045),
    plinth:surface('formed support blocks',0x8e8476,.887,.014,'concrete',.013),
    oilConcrete:surface('damp railbed',0x322c28,.33,.028,'concrete'),
    drain:surface('drain dark iron',0x242b29,.68,.48,'station_iron'),
    joint:surface('rail join',0x584d44,.73,.48,'station_iron'),
    bronze:surface('bronze',0x5a4737,.46,.4),
    iron:surface('iron',0x263337,.53,.38),
    cable:surface('ground-level lead sheath',0x38322a,.87,.07),
    bond:surface('weathered braid oxide',0x594237,.72,.20),
    bridge:surface('bridge steel',0x515a59,.58,.28),
    primer:surface('primer',0x824c42,.84),
    guard:surface('guard',0x9b9a8e,.71,.09),
    guardDark:surface('guard dark',0x32332a,.80,.045),
    contact:surface('wire',0x221d1b,.47,.32),
    stone:surface('granite',0xd9ccbc,.9,0,'stone'),
    concrete:surface('concrete',0xb1aeaa,.95,0,'concrete'),
    asphalt:surface('asphalt',0x575b5c,.89,0,'asphalt'),
    mesh:surface('mesh',0x686d6a,.72,.21,'mesh'),
    green:surface('copper green',0x518074,.55,.36),
    stripe:surface('paint white',0xeae6d8,.71),
    amber:surface('amber',0xe8ba52,.69,0,'',.14),
    lamp:surface('lamp',0xffdfb3,.74,0,'',1.45),
    red:surface('red',0xe92f28,.6,0,'',1.35),
    proceed:surface('proceed',0x34d88b,.68,0,'',1.3)
  };
}
class Batch{
  constructor(frame,shafts=[]){
    this.f=frame;this.shafts=shafts;this.boxes=new Map();
    this.strips=new Map();this.structures=new Map();this.group=new T.Group();
  }
  slab(m,start,end,cross,repeat=3,step=2,railU=null){
    this.ribbon(m,start,end,cross,repeat,step,railU,true);
  }
  matrix(mat,pos,quat,scale,geo=baseBox,color=null){
    if(!this.boxes.has(mat))this.boxes.set(mat,new Map());
    const set=this.boxes.get(mat);
    if(!set.has(geo))set.set(geo,[]);
    set.get(geo).push([new T.Matrix4().compose(pos,quat,scale),color]);
  }
  box(m,x,y,d,w,h,l,spin=0,geo=baseBox,color=null){
    const q=this.f(d).quaternion;if(spin)q.multiply(new T.Quaternion().setFromAxisAngle(up,spin));
    this.matrix(m,this.f.point(d,x,y),q,new T.Vector3(w,h,l),geo,color);
  }
  beam(m,a,b,w,h=w){
    const v=this.f.point(a[2],a[0],a[1]),u=this.f.point(b[2],b[0],b[1]);
    const axis=u.clone().sub(v),len=axis.length();if(len<.0001)return;
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize());
    this.matrix(m,midpoint.copy(v).lerp(u,.5),q,new T.Vector3(w,h,len));
  }
  ribbon(m,start,end,cross,repeat=3,step=2,railU=null,structural=false){
    const cut=structural&&this.shafts.length;
    const storage=cut?this.structures:this.strips;
    let bag=storage.get(m);
    if(!bag)storage.set(m,bag={points:[],tri:[],uv:[],mix:railU==='street'?[]:null,coords:cut?[]:null});
    const {points,tri,uv}=bag;
    let n=Math.max(1,Math.ceil((end-start)/step)),previous=0;
    for(let i=0;i<=n;i++){
      const d=start+(end-start)*i/n;
      const spacing=this.f.spacing(d),section=cross(d,spacing),index=points.length/3;
      const localRail=typeof railU==='function'?railU(d,spacing):undefined;
      const a=this.f(d),cos=Math.cos(a.yaw),sin=Math.sin(a.yaw);
      let u=0;
      for(let j=0;j<section.length;j++){
        let [x,y]=section[j];
        if(j)u+=Math.hypot(x-section[j-1][0],y-section[j-1][1]);
        points.push(a.position.x+cos*x,a.position.y+y,a.position.z-sin*x);
        if(bag.coords)bag.coords.push(x,y,d);
        if(bag.mix)bag.mix.push(embeddedMaterialMix(spacing,x,d));
        uv.push((railU==='street'?x+spacing*.5:localRail===undefined?u:x-localRail+RAIL_LOCAL_U)/repeat,d/repeat);
        if(i&&j){const k=previous+j,b=index+j;tri.push(k-1,k,b,b,b-1,k-1)}
      }
      previous=index;
    }
  }
  build(){
    for(const [mat,forms]of this.boxes)for(const [geo,instances] of forms){
      const mesh=new T.InstancedMesh(geo,mat,instances.length);
      for(let i=0;i<instances.length;i++){
        mesh.setMatrixAt(i,instances[i][0]);
        if(instances[i][1])mesh.setColorAt(i,instances[i][1]);
      }
      mesh.castShadow=geo===baseBox&&mat!==cache.get('crosstie')&&mat!==cache.get('concrete tie')&&mat!==cache.get('crosstie tunnel')&&mat!==cache.get('damp railbed');mesh.receiveShadow=true;
      mesh.computeBoundingSphere();this.group.add(mesh);
    }
    for(const [mat,bag]of [...this.strips,...this.structures]){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(bag.points,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(bag.uv,2));
      if(bag.mix)g.setAttribute('streetBlend',new T.Float32BufferAttribute(bag.mix,1));
      g.setIndex(bag.tri);g.computeVertexNormals();
      const clipped=bag.coords?cutStationGeometry(g,bag.coords,this.shafts):g;
      if(clipped!==g)g.dispose();
      if(!clipped)continue;
      const mesh=new T.Mesh(clipped,mat);mesh.receiveShadow=true;mesh.castShadow=mat!==cache.get('mesh');
      this.group.add(mesh);
    }
    return {group:this.group,dispose:()=>{for(const mesh of this.group.children){if(mesh.isInstancedMesh)mesh.dispose();else mesh.geometry.dispose()}}};
  }
}
const stepped=(start,end,period,fn,phase=0)=>{
  const a=Math.ceil((start-phase)/period),b=Math.ceil((end-phase)/period);
  for(let k=a;k<b;k++)fn(k*period+phase,k);
};
export function overhead(path,d){
  if(lightRail(path))return true;
  if(path.route!=='Blue')return false;
  const airport=path.stops.find(s=>s.name==='Airport');
  return !airport?sectionAt(path,d).type!=='tunnel':path.direction===0?d<airport.d+7:d>airport.d-7;
}
function platformNear(path,d,margin=0){
  const s=path.stops[nearestStop(path,d)];
  return Math.abs(s.d-d)<=stationHalfLength(path.route,s)+margin;
}
function railLocation(path,ss,mid,family){
  const tunnel=ss.type==='tunnel';
  const charles=path.route==='Red'&&path.stops.find(s=>s.name==='Charles/MGH');
  const park=charles&&path.stops.find(s=>s.name==='Park Street');
  // The photographed replacement resilient plates on the Red Line belong
  // to the Charles/Park approach, not the entire oldest downtown subway.
  const downtown=tunnel&&park&&mid>Math.min(charles.d,park.d)&&mid<Math.max(charles.d,park.d);
  return {slab:tunnel&&(family==='rednorth'||family==='bluecut'||downtown),downtown};
}
function trackTieWear(mat,concrete){
  if(mat.userData.trackTieWear)return mat;
  mat.userData.trackTieWear=true;
  const previous=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>oldKey+'-tie-wear-'+concrete;
  mat.onBeforeCompile=s=>{
    previous.call(mat,s);
    s.uniforms.trackWet=trackWet;
    s.vertexShader='varying vec3 sleeperPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sleeperPoint=position;');
    s.fragmentShader='uniform float trackWet; varying vec3 sleeperPoint;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float tx=abs(sleeperPoint.x),tz=sleeperPoint.z,ty=sleeperPoint.y;
      float shoulder=exp(-pow((tx-.295)*24.0,2.0));
      float endgrain=smoothstep(.396,.49,tx);
      float grime=.09*pow(1.-smoothstep(.03,.42,tx),2.);
      float hair=.035*sin(tz*153.+tx*13.+sin(tx*49.)*.43)+.023*sin(tz*222.+sin(tx*23.8)*1.84);
      diffuseColor.rgb*=${concrete?'vec3(1.04,1.02,.98)':'vec3(1.075,1.025,.97)'}*(1.-grime)*(1.-shoulder*.25)*(1.-trackWet*.17)*(1.+hair);
      diffuseColor.rgb*=mix(vec3(1.),${concrete?'vec3(.80,.74,.65)':'vec3(.81,.73,.67)'},endgrain*(1.-.34*smoothstep(.35,.5,ty)));
    `);
  };
  return mat;
}
function trackBedWear(mat,poured){
  if(mat.userData.trackBedWear)return mat;
  mat.userData.trackBedWear=true;
  const previous=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>oldKey+'-track-bed-wear-'+poured;
  mat.onBeforeCompile=s=>{
    previous.call(mat,s);
    s.uniforms.trackWet=trackWet;
    s.vertexShader='varying vec2 trackbedUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n trackbedUV=uv;');
    s.fragmentShader='uniform float trackWet; varying vec2 trackbedUV;\n'+s.fragmentShader
     .replace('#include <map_fragment>',`#include <map_fragment>
      vec2 railBed=trackbedUV*${poured?'2.62':'1.77'}-vec2(1.61,0.);
      float tx=railBed.x,td=railBed.y;
      float runoff=.54*sin(td*.119+tx*2.23)+.23*sin(td*.612-tx*3.71)+.19*sin(td*1.592+tx*9.1);
      float puddle=smoothstep(.24,.70,runoff)*exp(-pow((tx+.19)*1.9,2.));
      float pigment=exp(-pow((abs(tx)-.75)*4.31,2.))*smoothstep(-.95,.88,.81+runoff);
      float phase=td+.018*sin(tx*74.+sin(td*3.02));
      float gap=abs(fract(phase/9.63+.5)-.5)*9.63;
      float aa=min(.043,fwidth(td));
      float seam=(1.-smoothstep(.014,.035+aa,gap))*(1.-smoothstep(.09,.31,aa));
      float limeRim=exp(-abs(gap-.084)*15.2)*smoothstep(.13,.74,sin(td*.27-tx*11.7)*.43+.5);
      float crust=smoothstep(.32,.83,runoff+.22*sin(td*4.8+tx*3.7))*(.28+.72*smoothstep(.62,1.52,abs(tx)));
      float dampShoulder=smoothstep(.22,.73,runoff+.16*sin(td*.47))*smoothstep(.57,1.47,abs(tx));
      diffuseColor.rgb*=mix(vec3(1.02,.994,.943),vec3(.76,.49,.36),pigment*.64);
      diffuseColor.rgb*=1.-puddle*(.47+.19*trackWet)-seam*${poured?'.41':'.028'}-dampShoulder*${poured?'.22':'.09'};
      diffuseColor.rgb*=1.+limeRim*${poured?'.22':'.025'};
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.227,.17),crust*${poured?'.18':'.09'});
     `)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor-puddle*(.29+.24*trackWet),.29,1.);
     `);
  };
  return mat;
}
function underTrackServices(b,m,path,f,start,end,ss,downtown){
  // Rail-level drains and bundled leads only. The architectural bore owns
  // wall fixtures; these models stay below the rail tread and out of halls.
  const middle=d=>-f.spacing(d)*.5;
  const stations=path.stops.filter(s=>{
    const h=stationHalfLength(path.route,s)+9;
    return s.d+h>start&&s.d-h<end;
  }).map(s=>{
    const h=stationHalfLength(path.route,s)+9;
    return [s.d-h,s.d+h];
  });
  let cursor=start;
  const segments=[];
  for(const [a,z] of stations){
    if(a>cursor)segments.push([cursor,a]);
    cursor=Math.max(cursor,z);
  }
  if(cursor<end)segments.push([cursor,end]);
  const phase=ss.start+4.82;
  for(const [a,z] of segments){
    const x=d=>middle(d)+.019*Math.sin(d*.24);
    b.ribbon(m.subdrain,a,z,(d,s)=>{
      const c=-s*.5;
      return [[c-.21,-.430],[c-.187,-.374],[c-.142,-.374],[c-.133,-.422],
        [c+.133,-.422],[c+.142,-.374],[c+.187,-.374],[c+.21,-.43]];
    },1.32,1.29);
    for(const lane of [-.29,-.24]){
      b.ribbon(m.cable,a,z,d=>{
        const X=x(d)+lane, dip=.012*Math.sin((d+lane*37)*.47);
        return [[X-.024,-.367+dip],[X-.017,-.332+dip],[X+.017,-.334+dip],[X+.024,-.367+dip]];
      },1.4,1.39);
    }
    stepped(a+.35,z-.35,9.63,(d,k)=>{
      const at=middle(d),warm=.80+.24*noisy(k*4.13);
      b.box(m.oilConcrete,at,-.433,d,.343,.008,.67);
      b.box(m.cast,at,-.378,d,1,1,1,0,drainCover,new T.Color(warm,warm,warm*.94));
      if(k%3===0){
        b.box(m.drain,at-.42,-.342,d+.33,.274,.138,.246);
        b.box(m.bond,at-.42,-.271,d+.33,.259,.013,.229);
        b.beam(m.cable,[at-.32,-.353,d+.442],[at-.24,-.357,d+.77],.033);
        if(downtown)b.beam(m.bond,[at-.45,-.343,d+.22],[at-.25,-.323,d-.21],.027);
      }
    },phase);
    stepped(a+.1,z-.1,3.21,d=>b.box(m.iron,x(d)-.265,-.355,d,.138,.047,.068),phase);
  }
}
function buildTrack(path,f,start,end,quality,shafts,solo=false){
  const b=new Batch(f,shafts),m=palette(),light=lightRail(path),low=quality==='low';
  // The return leg of a loop or a yard turn is not a double-track
  // railway bending away in parallel. Only build the surveyed lead.
  const single=solo||f.terminalSingle&&end<=f.terminalJoin+.001||start>=f.terminalExitStart-.001;
  const ss=sectionAt(path,(start+end)*.5),tunnel=ss.type==='tunnel',paved=ss.grade===3&&ss.type==='street'||path.turnback?.stopId==='70260'&&ss.single;
  const onDeck=ss.type==='bridge'||ss.type==='viaduct';
  const longfellow=ss.type==='bridge'&&path.route==='Red'&&ss.end-ss.start>325;
  const family=tunnel?tunnelFamily(f,path.route,(start+end)*.5):'';
  const {slab,downtown}=railLocation(path,ss,(start+end)*.5,family);
  const precast=!tunnel&&path.route==='Orange'||path.route.startsWith('Green')&&ss.type==='viaduct';
  const daylightStart=ss.start>1?ss.start:-Infinity,daylightEnd=ss.end<path.length-1?ss.end:Infinity;
  const wired=overhead(path,(start+end)*.5);
  if(tunnel)b.slab(m.subdrain,start,end,(d,s)=>{
    const shift=single?0:-s;
    return [[shift-2.58,-.51],[shift-1.16,-.485],[shift*.5,-.419],[1.16,-.485],[2.58,-.51]];
  },2.55,1.13);
  else if(paved){
    const base=surface('embedded street rail slab',0x787875,.90,.018,'concrete');
    const slabMaterial=streetSlabWear(base,trackWet);
    b.slab(slabMaterial,start,end,(d,s)=>embeddedStreetSection(s,d,single),1,low?2.20:1.46,'street');
  }
  if(longfellow){
    // Bridge construction and in-service photographs both show ballast
    // between the direction pairs, not a bright paved centre strip.
    b.slab(aggregateMaterial(true),start,end,(d,s)=>{
      const x=-s*.5;return [[x-.64,-.434],[x-.33,-.429],[x,-.429+.006*Math.sin(d*.71)],[x+.34,-.430],[x+.64,-.434]];
    },1.86,1.58,(d,s)=>-s*.5);
  }
  for(const other of single?[false]:[false,true]){
    const track=d=>other?-f.spacing(d):0;
    if(tunnel){
      b.slab(trackBedWear(slab?m.tunnelSlab:m.darkStone,slab),start,end,(d,s)=>{
        const x=other?-s:0,n=d*.36;
        const cl=.021*Math.cos(n*.91+1.8)+.014*Math.sin(n*.14);
        const ag=slab?0:1;
        return [[x-1.60,-.42],[x-1.29,-.338+cl*ag],[x-.885,-.301-cl*.31*ag],[x-.32,-.307+cl*.43*ag],
          [x+.42,-.317+cl*.55*ag],[x+.892,-.297+cl*.22*ag],[x+1.28,-.322+cl*.69*ag],[x+1.60,-.423]];
      },slab?2.62:1.77,1.32);
      if(!slab&&!low)gravelPockets(start,end,other,(d,x,y,w,h,l,a,v,oxide)=>{
        const t=.41+.68*v;
        b.box(m.stoneChip,track(d)+x,y,d,w,h,l,a,chipGeo,new T.Color(t*(1+.19*oxide),t*(.95-.09*oxide),t*(.90-.12*oxide)));
      },{tunnel:true,fine:quality!=='high'});
    }
    if(!tunnel&&!paved&&!longfellow){
      // Out in the open, each track has its own shoulder and oil stain.
      // A single sheet previously left a flat monochrome expanse at islands.
      b.slab(aggregateMaterial(false),start,end,(d,s)=>{
        const x=other?-s:0,edge=-s*.5,c=.008*Math.sin(d*1.217+(other?3.46:0));
        return [[other||single?x-2.52:edge,other||single?-.80:-.323],
          [x-1.44,-.318+c],[x-1.20,-.252+c],[x-.73,-.241+c*.47],[x,-.248+c],
          [x+.73,-.241-c*.47],[x+1.20,-.252-c],[x+1.44,-.318-c],
          [other?edge:x+2.52,other?-.323:-.80]];
      },1.86,1.38,(d,s)=>other?-s:0);
    }
    if(!paved&&!tunnel&&quality==='high'){
      const rock=surface('crushed near-field stone',0x978f83,.93,.012);
      gravelPockets(start,end,other,(d,x,y,w,h,l,a,t,oxide)=>{
        const bright=.30+.65*t;
        b.box(rock,track(d)+x,y,d,w,h,l,a,coarseChip,
          new T.Color(bright*(1+.20*oxide),bright*(.92+.08*t-.11*oxide),bright*(.86+.14*t-.16*oxide)));
      },{bridge:longfellow});
    }
    if(longfellow){
      const bed=aggregateMaterial(true);
      b.slab(bed,start,end,(d,s)=>{
        const x=other?-s:0,n=d*.83+(other?2.1:0);
        const grain=.009*Math.sin(n*.88)+.009*Math.cos(n*.41);
        // Stone rises into the timber, not above it; the narrow margins
        // reveal the concrete containment curb and carry the bridge drainage.
        const outer=Math.max(1.50,Math.min(1.91,3.93-s*.5));
        const lo=other?outer:2.02,hi=other?2.02:outer;
        return [[x-lo,-.442],[x-lo+.33,-.338+grain],[x-1.23,-.248+grain],
          [x-.74,-.247+grain*.44],[x,-.256+grain*.66],[x+.74,-.246+grain*.56],
          [x+1.23,-.254+grain],[x+hi-.33,-.346+grain],[x+hi,-.442]];
      },1.86,1.32,(d,s)=>other?-s:0);
      stepped(start,end,26.2,(d,k)=>{
        const c=track(d),left=other?-1:1;
        b.box(m.drain,c+left*1.65,-.367,d,.239,.017,.48);
        if(!low)for(let i=-2;i<=2;i++)b.box(m.plate,c+left*1.65,-.351,d+i*.086,.239,.012,.018);
      },11.3);
    }
    if(!paved){
      stepped(start,end,tiePitch,(d,k)=>{
        const x=track(d),visual=sleeperAppearance(k+(other?67:0),d,{tunnel,poured:slab,bridge:longfellow,orange:precast,light});
        const a=visual.tint,day=tunnel?portalBlend(d,daylightStart,daylightEnd):0;
        const value=visual.age*(tunnel?.82+.19*day+.11*(Math.sin(d*.29+Number(other)*.9)**2):1.02);
        const tint=new T.Color(value*(.99+.075*(1-a)),value*(.97+.042*day),value*(.90+.075*a+.15*day));
        const tie=visual.concrete?m.tieC:tunnel?m.darkTie:longfellow?longfellowTimber():m.tie;
        if(!slab){
          const width=visual.concrete?2.50:2.56+(a-.5)*.16;
          b.box(trackTieWear(tie,visual.concrete),x+(a-.5)*.024,-.25,d+(a-.5)*.025,width,.169,
            visual.concrete?.261:.218+.032*a,(a-.5)*.025,low?baseBox:visual.concrete?sleeperForms.concrete:sleeperForms.wood,tint);
        }
        for(const sign of [-1,1]){
          const u=x+runningRailGaugeCenter*sign;
          if(slab)b.box(m.plinth,u,-.231,d,downtown?.32:.415,.152,downtown?.286:.33,0,low?baseBox:sleeperForms.concrete,tint);
          if(low)continue;
          const shade=.76+.34*a, hardware=new T.Color(shade*(.99+.07*day),shade,shade*(.94+.08*day));
          const set=railHardwareFamilies[visual.kind];
          b.box(m.cast,u,0,d,1,1,1,0,set.far,hardware);
          if(quality==='high')b.box(m.cast,u,0,d,1,1,1,0,set.detail,hardware);
        }
      });
    }
    for(const sign of [-1,1]){
      const rail=(d,s)=>(other?-s:0)+sign*runningRailGaugeCenter;
      const strip=(mat,cross,centerUV=false)=>b.ribbon(mat,start,end,(d,s)=>{const x=rail(d,s);return cross.map(([a,y])=>[a+x,y])},RAIL_TOP_REPEAT,1.47,centerUV?rail:null);
      if(!paved)strip(m.rust,[[-.073,-.153],[-.072,-.143],[-.021,-.125],[-.009,-.103],[-.008,-.044],[.008,-.044],[.009,-.103],[.021,-.125],[.072,-.143],[.073,-.153]]);
      strip(m.steel,[[-.029,-.049],[-.036,-.039],[-.037,-.017],[-.031,-.006],[-.025,-.002]]);
      strip(m.steel,[[.025,-.002],[.031,-.006],[.037,-.017],[.036,-.039],[.029,-.049]]);
      strip(railheadWear(m.crown,trackWet),[[-.025,-.002],[-.018,0],[.018,0],[.025,-.002]],true);
      if(!low&&!paved)individualRailJoints(start,end,ss.start,{track:+other,side:sign,welded:path.route!=='Mattapan'},({d,bolted})=>{
        const x=rail(d,f.spacing(d));
        for(const i of [-1,1]){
          if(bolted){
            b.box(m.joint,x+i*.015,-.082,d,.026,.052,.51);
            for(const t of [-.14,.14])b.box(m.rust,x+i*.032,-.085,d+t,.022,.026,.024);
          }else {
            // The crown stays flush: weathered weld collar at the web and
            // foot, not a speed-bump/gap on top of a continuous line.
            b.box(m.joint,x+i*.018,-.089,d,.016,.096,.081);
            b.box(m.joint,x+i*.038,-.126,d,.052,.025,.071);
          }
        }
      });
    }
    if(!light&&!wired){
      const contact=(d,s)=>other?-s+1.123:-1.123;
      b.ribbon(m.plate,start,end,(d,s)=>{const x=contact(d,s);return [[x-.044,.057],[x-.045,.15],[x+.045,.15],[x+.046,.057]]},1.5);
      b.ribbon(thirdRailGuardWear(tunnel?m.guardDark:longfellow?longfellowGuard():m.guard,trackWet),start,end,(d,s)=>{const x=contact(d,s);return [[x-.113,.157],[x-.113,.224],[x+.107,.225],[x+.107,.163]]},1.5);
      stepped(start,end,2.62,(d,k)=>{
        const x=contact(d,f.spacing(d));
        if(low)b.box(m.iron,x,-.04,d,.158,.253,.109);
        else {
          const a=noisy(k*7.16+(other?15:0));
          const shade=(tunnel?.47:.71)+.29*a;
          const tone=new T.Color(shade,shade*(.96+a*.035),shade*(.90+a*.072));
          b.box(m.cast,x,0,d,1,1,1,0,contactInsulator.far,tone);
          if(quality==='high')b.box(m.cast,x,0,d,1,1,1,0,contactInsulator.detail,tone);
        }
        if(!low&&tunnel&&k%5===0)b.box(m.bronze,x-.016,-.079,d+.143,.179,.099,.071);
      });
    }
    if(tunnel&&!low&&!other&&!single)underTrackServices(b,m,path,f,start,end,ss,downtown);
    if(wired){
      const h=path.route==='Mattapan'?4.69:4.73;
      const wave=d=>Math.sin(d*Math.PI/27)*.085;
      b.ribbon(m.contact,start,end,(d,s)=>{let x=(other?-s:0)+wave(d);return [[x-.013,h-.005],[x+.013,h],[x+.01,h+.027]]},1,1.45);
      if(!tunnel&&path.route!=='Mattapan'){
        const yy=d=>h+.45+.48*Math.pow(2*Math.abs(d/27-Math.floor(d/27)-.5),2);
        b.ribbon(m.contact,start,end,(d,s)=>{let x=other?-s:0;return [[x-.011,yy(d)],[x+.01,yy(d)+.025]]},1,1.1);
        stepped(start,end,5.4,d=>b.beam(m.contact,[track(d),yy(d),d],[track(d)+wave(d),h,d],.018));
      }
    }
  }
  const streetSpan=paved&&path.route==='Green-E'&&!ss.single;
  if(wired)stepped(start,end,tunnel?14:streetSpan?39.4:27,d=>{
    const s=f.spacing(d),h=path.route==='Mattapan'?4.69:4.73;
    if(tunnel){
      for(const x of solo?[0]:[0,-s])b.box(m.iron,x,h+.25,d,.04,.49,.05);
    }else if(single){
      // A single pole and cantilever keep the support out of the
      // articulated body's overhang on these much tighter curves.
      const x=path.turnback?.stopId==='70261'?
        (platformNear(path,d,6)?-2.34:2.45):f.curve(d)>0?3.95:-3.95;
      b.box(m.iron,x,2.63,d,.142,6.48,.151);
      b.box(m.iron,x/2,5.72,d,Math.abs(x)+.84,.082,.118);
      b.beam(m.iron,[x,5.08,d],[x*.67,5.72,d],.064);
      b.beam(m.iron,[x*.17,5.74,d],[0,h+.03,d],.04);
      b.box(m.iron,0,5.23,d,.047,.95,.041);
    }else if(streetSpan){
      const stop=path.stops[nearestStop(path,d)];
      const curb=stop.name==='Riverway'&&Math.abs(d-stop.d)<34?(path.direction===1?6.75:9.27):6.72;
      const lo=-s-6.9,hi=curb;
      b.box(m.iron,lo,3.62,d,.163,7.42,.192);
      b.box(m.iron,hi,3.62,d,.164,7.43,.191);
      b.box(m.iron,lo,.17,d,.229,.65,.248);
      b.box(m.iron,hi,.17,d,.229,.65,.248);
      const pts=[[lo,6.9,d],[-s,5.99,d],[-s*.5,5.81,d],[0,5.98,d],[hi,6.9,d]];
      for(let j=1;j<pts.length;j++)b.beam(m.contact,pts[j-1],pts[j],.016);
      for(const x of [-s,0])b.beam(m.contact,[x,6.0,d],[x,h+.064,d],.026);
    }else{
      const publicWalk=broadwaySpan(f,d);
      const x=publicWalk?2.08:platformNear(path,d,3)?-s/2:1.97;
      b.box(m.iron,x,2.7,d,.148,6.45,.158);
      b.box(m.iron,-s/2,5.72,d,s+4.16,.082,.118);
      for(const side of [-1,1]){
        const x0=side===-1?-s:0;
        b.beam(m.iron,[x0+.78*side,5.74,d],[x0,4.76,d],.044);
        b.box(m.iron,x0,5.23,d,.047,.95,.041);
      }
    }
  });
  if(!single&&!tunnel&&!onDeck&&ss.type!=='street'){
    const grove=yardSpan(path,f);
    if(grove)groveDeck(b,m,f,grove,start,end);
    for(const dir of [-1,1]){
      const offset=(s,w)=>dir===1?w:-s-w;
      if(ss.grade===6){
        b.ribbon(m.concrete,start,end,(d,s)=>[[offset(s,7.92),-.98],[offset(s,8.17),2.85],[offset(s,8.56),2.86]],5.2);
        stepped(start,end,4.5,d=>b.box(m.concrete,offset(f.spacing(d),8.1),1.03,d,.36,3.72,.33));
      }else{
        for(let a=start;a<end;a+=12){
          const z=Math.min(end,a+12);
          if(platformNear(path,(a+z)/2,10)||grove&&z>grove.start&&a<grove.end)continue;
          b.ribbon(m.mesh,a,z,(d,s)=>[[offset(s,3.75),-.78],[offset(s,3.75),1.26]],1.25);
          stepped(a,z,3,d=>b.box(m.bridge,offset(f.spacing(d),3.75),.27,d,.063,2.15,.064));
        }
      }
    }
  }
  stepped(start,end,187,(d,k)=>{
    if(single||streetSpan||platformNear(path,d,10))return;
    const x=tunnel?1.87:2.15;
    b.box(m.iron,x,.74,d,.083,2.34,.1);
    b.box(m.iron,x,1.93,d,.31,.74,.19);
    for(let i=0;i<3;i++){
      const y=2.142-i*.216,lit=i===(k%5===0?1:0);
      b.box(lit?(i===1?m.amber:m.proceed):m.plate,x,y,d-.112,.131,.131,.043);
      b.box(m.iron,x,y+.084,d-.17,.17,.021,.174);
    }
  },35);
  const track=b.build();
  const close=[],far=[],stones=[];
  for(const part of track.group.children){
    const geo=part.geometry;
    if(geo===coarseChip||geo===chipGeo)stones.push(part);
    if(geo.name?.startsWith('Rail fastener ')||geo===contactInsulator.far||geo===contactInsulator.detail){
      if(geo.name.endsWith('detail'))close.push(part);
      else far.push(part);
    }
  }
  let near=false;
  track.update=({eyeD})=>{
    const range=near?28:22;
    near=close.length>0&&eyeD>=start-range&&eyeD<end+range;
    for(const p of close)p.visible=near;
    for(const p of far)p.visible=!near;
    for(const p of stones)p.visible=eyeD>=start-42&&eyeD<end+44;
  };
  return track;
}
function turret(b,m,x,d,dir){
  const window=surface('Longfellow tower windows',0x2d2823,.41,.11,'',0);
  window.emissive.setHex(0xedaf68);
  const granite=longfellowGranite();
  bridgeTower(b,{
    granite,ledge:m.stone,
    mould:surface('Longfellow dressed stone',0xbfb7a8,.84,0,'concrete'),
    lip:surface('Longfellow shadowed granite',0x78766e,.94,0,'concrete'),
    metal:m.iron,window,bar:surface('Longfellow cast bronze',0x39403b,.51,.34)
  },x,d,dir);
}
const longfellowProfile=profiles=>new T.LatheGeometry(profiles.map(([r,y])=>new T.Vector2(r,y)),12);
const longfellowStem=longfellowProfile([[0,0],[.22,0],[.22,.065],[.175,.085],[.16,.21],[.137,.24],[.105,.41],[.087,.60],[.068,2.93],[.089,2.98],[.103,3.09],[.076,3.17]]);
const longfellowGlobe=longfellowProfile([[.11,0],[.165,.064],[.21,.175],[.208,.29],[.167,.366],[.102,.383],[0,.393]]);
const longfellowCap=longfellowProfile([[.205,0],[.209,.024],[.191,.069],[.143,.106],[.118,.151],[.067,.163],[.065,.215],[0,.27]]);
const longfellowLens=(points)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),4,Math.PI/4);
const longfellowGlass=longfellowLens([[.12,0],[.159,.022],[.22,.41],[0,.41]]);
const longfellowHood=longfellowLens([[.235,0],[.236,.022],[.20,.061],[.139,.116],[.128,.16],[.08,.173],[.064,.22],[0,.24]]);
const longfellowPanel=(()=>{
 const pos=[];
 const path=(p,w)=>{
  for(let i=1;i<p.length;i++){
   let [ax,az]=p[i-1],[bx,bz]=p[i],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);
   if(l<.00001)continue;
   const nx=-dz/l*w*.5,nz=dx/l*w*.5;
   for(const [u,v] of [[ax-nx,az-nz],[ax+nx,az+nz],[bx+nx,bz+nz],[ax-nx,az-nz],[bx+nx,bz+nz],[bx-nx,bz-nz]])pos.push(0,v,u);
  }
 };
 for(const y of [.28,.73])path([[-1.38,y],[1.38,y]],.055);
 for(let j=0;j<14;j++){
  let u=(j-6.5)*.19;
  path([[u,.06],[u,.91]],j%3===0?.040:.023);
  if(j%3!==1)continue;
  for(const v of [.39,.65]){
   const p=[];
   for(let k=0;k<=12;k++){
    const angle=k*Math.PI/6,r=.095*(.26+.74*k/12);
    p.push([u+r*Math.cos(angle),v+r*Math.sin(angle)]);
   }
   path(p,.018);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();return geo;
})();
const longfellowRound=new T.CylinderGeometry(1,1,1,10);
const bridgeWear={value:0}, bridgeNight={value:0};
function longfellowGranite(){
  const mat=surface('Longfellow tower granite',0xa4a198,.9,0,'concrete');
  if(mat.userData.bridgeMaterial)return mat;
  mat.userData.bridgeMaterial=true;
  mat.color.setHex(0xa4a198);mat.bumpScale=.024;
  mat.customProgramCacheKey=()=> 'longfellow-granite-ashlar';
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 granitePos;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 masonry=vec4(position,1.);
      #ifdef USE_INSTANCING
        masonry=instanceMatrix*masonry;
      #endif
      granitePos=(modelMatrix*masonry).xyz;
    `);
    s.fragmentShader='varying vec3 granitePos;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float h=granitePos.y;
      float fx=fwidth(granitePos.x),fz=fwidth(granitePos.z);
      float u=fz>fx?granitePos.z:granitePos.x;
      float row=floor((h+sin(u*.233)*.009)/.492);
      float perp=u/.824+.5*mod(row,2.);
      float ageGray=fract(sin(floor(perp)*23.742+row*7.33)*3725.34);
      float mortar=1.-smoothstep(.012,.028+fwidth(h),min(fract(h/.492),1.-fract(h/.492))*.492);
      float vMortar=1.-smoothstep(.006,.016+fwidth(u),min(fract(perp),1.-fract(perp))*.824);
      float runoff=pow(abs(sin(u*11.7)+.17*sin(h*.59+u*7.48))*.849,9.);
      float p=1.-.073*runoff+.15*ageGray-.27*max(mortar,vMortar*.87);
      diffuseColor.rgb*=p*(.87+.13*smoothstep(8.1,12.6,h));
    `);
  };
  return mat;
}
function fracturedGranite(){
  const canvas=document.createElement('canvas'),n=512;
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d'),r=seedGen(24603489);
  ctx.fillStyle='#605954';ctx.fillRect(0,0,n,n);
  const grid=32,jitter=n/grid;
  for(let iz=0;iz<grid;iz++)for(let ix=0;ix<grid;ix++){
    const x=(ix+.12+.77*r())*jitter,y=(iz+.12+.77*r())*jitter;
    const radius=6.3+6.1*r(),nit=4+Math.floor(r()*4),turn=r()*tau;
    const stones=Array.from({length:nit},(_,i)=>{
      const a=turn+(i+.27*r())*tau/nit,k=radius*(.70+.40*r());
      return [Math.cos(a)*k,Math.sin(a)*k*(.58+.31*r())];
    });
    const c=81+Math.floor(r()*88),xx=(r()-.5)*radius*.75, yy=(r()-.5)*radius*.66;
    for(const a of [x-n,x,x+n])for(const b of [y-n,y,y+n]){
      if(a<-radius||a>n+radius||b<-radius||b>n+radius)continue;
      ctx.fillStyle='rgba(19,14,13,.59)';
      ctx.beginPath();stones.forEach(([u,v],i)=>ctx[i?'lineTo':'moveTo'](a+u+1.9,b+v+2.2));ctx.closePath();ctx.fill();
      for(let k=0;k<nit;k++){
        const [u,v]=stones[k],[q,w]=stones[(k+1)%nit],bg=Math.max(27,Math.min(240,c-3.55*(v+w)+r()*17));
        ctx.fillStyle=`rgb(${bg},${bg*.96},${bg*.90})`;ctx.beginPath();ctx.moveTo(a+xx,b+yy);ctx.lineTo(a+u,b+v);ctx.lineTo(a+q,b+w);ctx.closePath();ctx.fill();
      }
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
  tex.name='procedural crushed granite fragments';return tex;
}
let sharedAggregate;
function aggregateMaterial(bridge){
  const mat=surface(bridge?'Longfellow crushed granite':'track ballast',0x76685f,.96,0,'ballast');
  mat.color.setHex(bridge?0x92908a:0x867f76);mat.bumpScale=.055;
  // The licensed aggregate scan is reused as albedo and relief. Broad
  // rust/soot dispersion is layered over its individual stone fragments.
  if(!mat.userData.bridgeMaterial){
    mat.userData.bridgeMaterial=true;
    mat.customProgramCacheKey=()=> 'graded-aggregate-rail-centered-5';
    const facets=sharedAggregate??=fracturedGranite();
    mat.bumpMap=facets;
    mat.onBeforeCompile=s=>{
      s.uniforms.bridgeWet=bridgeWear;s.uniforms.facets={value:facets};
      s.vertexShader='varying vec2 bedUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bedUV=uv;');
      s.fragmentShader='uniform float bridgeWet; uniform sampler2D facets; varying vec2 bedUV;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float p=bedUV.x*1.86-2.65, d=bedUV.y*1.86;
        float tie = exp(-pow(abs(fract(d/${tiePitch}+.5)-.5)*4.2,3.0));
        float stain=.39*exp(-pow(abs(p)*1.34,2.0));
        float shoulder=.14+.11*(sin(d*.19+p*2.35)*sin(d*.051-p*4.23));
        float rock=texture2D(facets,bedUV).r;
        float patches=texture2D(facets,bedUV*.42+vec2(.17,.9)).r-.44;
        float granular=clamp(.98+1.52*(rock-.44)+.87*patches,.29,2.02);
        float oxide=.73*exp(-pow(abs(abs(p)-.75)*5.2,2.));
        diffuseColor.rgb*=vec3(1.12,1.065,.993)*(1.-stain*.57)*(1.-tie*.42)*(1.+shoulder)*(1.-bridgeWet*.26)*granular;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.70,.62),oxide);`);
    };
  }
  return mat;
}
const longfellowTimber=()=>{
  const mat=surface('Longfellow timber ties',0x65574e,.94,.02,'station_timber');
  mat.normalScale?.set(.49,.49);
  return mat;
};
const longfellowGuard=()=>surface('Longfellow third rail protection',0x474940,.83,.015,'station_timber');
function bridgePavement(wideSide){
  const key='Longfellow Bridge asphalt '+wideSide;
  if(cache.has(key))return cache.get(key);
  const mt=surface(key,0x5c5d5e,.9,0,'asphalt');
  if(mt.map){mt.map=mt.map.clone();mt.map.colorSpace=T.SRGBColorSpace;mt.map.needsUpdate=true;mt.color.setHex(0xbcb7ae);}
  mt.customProgramCacheKey=()=> 'longfellow-road-6-'+wideSide;
  mt.onBeforeCompile=s=>{
   s.uniforms.bridgeWet=bridgeWear;s.uniforms.bridgeNight=bridgeNight;
   s.vertexShader='varying vec2 bridgeRoadUv; varying float bridgeWorldEast;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bridgeRoadUv=uv; bridgeWorldEast=(modelMatrix*vec4(position,1.)).x;');
   s.fragmentShader='uniform float bridgeWet, bridgeNight; varying vec2 bridgeRoadUv; varying float bridgeWorldEast;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float x=bridgeRoadUv.x*4.4-16.577, d=bridgeRoadUv.y*4.4;
    float edge=abs(x), outbound=step(0.,x*${wideSide.toFixed(1)});
    float taper=smoothstep(${LONGFELLOW_INBOUND_TAPER[0].toFixed(1)},${LONGFELLOW_INBOUND_TAPER[1].toFixed(1)},bridgeWorldEast);
    float wide=1.-(1.-outbound)*taper;
    float roadArea=step(${BRIDGE_MEDIAN_EDGE.toFixed(2)},edge)*(1.-step(${BRIDGE_CURB.toFixed(2)},edge));
    float wobble=.11*sin(.053*d)+.073*sin(.127*d+2.4*x);
    float tA=exp(-pow(abs(edge-5.29+wobble)*3.9,2.))+exp(-pow(abs(edge-6.81+wobble)*3.9,2.));
    float tB=exp(-pow(abs(edge-8.92+wobble)*3.9,2.))+exp(-pow(abs(edge-10.44+wobble)*3.9,2.));
    float tread=clamp(tA+tB*(1.-wide),0.,1.);
    float repair=sin(.49*x+sin(.051*d)*.4+5.0)*sin(.093*d+sin(x*.67));
    float jointU=abs(fract((d+.077*x)/40.8+.48)-.5)*40.8;
    float joint=1.-smoothstep(.019,.080,jointU);
    float colorPatch=1.-max(0.,repair-.48)*.53-joint*.28;
    float seal=exp(-pow(abs(edge-4.27)*13.,2.))+exp(-pow(abs(edge-13.20)*9.,2.));
    float drainage=exp(-pow(abs(edge-13.20)*3.7,2.))*.24+exp(-pow(abs(edge-4.33)*5.,2.))*.16;
    float pond=bridgeWet*(.31+.69*smoothstep(.23,.68,repair))*(.35+.65*max(drainage,tread*.70));
    diffuseColor.rgb*=colorPatch*(1.-.142*tread-.34*seal-drainage*.54)*(1.-pond*.37);
    float ao=fwidth(edge)*.58+.003;
    float paintW=.058;
    float gut=1.-smoothstep(paintW,paintW+ao,abs(edge-4.36));
    float lane=(1.-smoothstep(paintW,paintW+ao,abs(edge-7.88)))*smoothstep(.72,.97,1.-wide)*step(.69,fract((d+.56)/8.1));
    float edge1=mix(${BRIDGE_BIKE_EDGE.toFixed(2)}-.12,7.80,wide),edge2=11.98;
    float buf1=1.-smoothstep(paintW,paintW+ao,abs(edge-edge1));
    float buf2=1.-smoothstep(paintW,paintW+ao,abs(edge-edge2));
    float skew=(edge-edge1)*mix(.83,.62,wide);
    float hatchDist=abs(fract((d+skew+7.1)/mix(2.25,4.8,wide)+.5)-.5)*mix(2.25,4.8,wide);
    float hatch=(1.-smoothstep(.053,.053+ao,hatchDist))*smoothstep(edge1,edge1+.08,edge)*(1.-smoothstep(edge2-.08,edge2,edge));
    float wear=clamp(.91+.17*sin(d*17.22+sin(x*82.)*2.37)+.08*sin(d*3.2-x*21.7),.58,1.);
    float bikeX=edge-12.56,bikeY=(fract((d+4.)/43.+.5)-.5)*43.;
    float rFront=abs(length(vec2(bikeX,bikeY-.463))-.192),rRear=abs(length(vec2(bikeX,bikeY+.463))-.192);
    float wheelMark=1.-smoothstep(.026,.027+ao,min(rFront,rRear));
    float bar=max((1.-smoothstep(.031,.032+ao,abs(bikeX+(bikeY+.14)*.34)))*(1.-step(.37,abs(bikeY))),
       (1.-smoothstep(.039,.044+ao,abs(bikeY+.103)))*(1.-step(.152,abs(bikeX))));
    float bike=max(wheelMark,bar)*.79;
    float white=max(max(max(max(lane,buf1),buf2),hatch),bike)*wear*roadArea;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.685,.603)*(1.-pond*.34),white*.87);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.423,.09)*(1.-pond*.29),gut*wear*roadArea*.91);
    // Pool from historic hanger, in the road shader only (no per-pole lights or shadows).
    float lampD=abs(fract((d-bridgeLampPhase)/48.7+.5)-.5)*48.7;
    float pool=exp(-pow(lampD*.089,2.)-pow(abs(edge-6.99)*.258,2.))*bridgeNight*roadArea;
   `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.08*drainage-pond*.40+.12*white,.23,.97);
   `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance += vec3(1.0,.86,.668)*pool*diffuseColor.rgb*(.377+.094*bridgeWet);
   `);
   s.uniforms.bridgeLampPhase=mt.userData.lampPhase??={value:0};
   s.fragmentShader='uniform float bridgeLampPhase;\n'+s.fragmentShader;
  };
  return mt;
}
const longfellowBoatNose=new T.CylinderGeometry(.86,1,1,6);
const longfellowSpanCache=new WeakMap();
// Following the narrow elevated PCC return, rather than extruding a
// doubly-wide overpass around the 18 m bend. Width and support details
// are an interpretation of the completed Ashmont reconstruction.
function trolleyViaduct(p,f,start,end,shafts){
  const b=new Batch(f,shafts),m=palette(),mark=p.turnback.departure?0:p.stops.at(-1).d;
  const shade=surface('Ashmont girder blue grey',0x475a63,.69,.24,'station_iron');
  const fascia=surface('Ashmont concrete deck face',0xb4afa3,.89,.016,'concrete');
  const spread=d=>clamp((22-Math.abs(d-mark))/6,0,1);
  const width=(d,side)=>side<0?-2.53:2.73+spread(d)*3.95;
  b.slab(fascia,start,end,d=>{
    const a=width(d,-1),z=width(d,1);
    return [[a,-.78],[a,-.49],[a+.10,-.42],[z-.12,-.42],[z,-.49],[z,-.78]];
  },2.85,.82);
  b.slab(m.bridge,start,end,d=>[[width(d,1),-.78],[width(d,-1),-.78]],4.1,.97);
  for(const s of [-1,1]){
    b.ribbon(shade,start,end,d=>{
      const x=s*1.67;
      return [[x-s*.148,-.79],[x,-.79],[x,-1.52],[x-s*.17,-1.52],[x-s*.17,-1.59],[x+s*.17,-1.59],[x+s*.17,-1.52],[x+s*.042,-1.52],[x+s*.042,-.79]];
    },3.5,.89);
    const tx=d=>width(d,s)-s*.103;
    b.ribbon(m.concrete,start,end,d=>[[tx(d)-s*.195,-.406],[tx(d)-s*.195,-.185],[tx(d)+s*.085,-.185],[tx(d)+s*.085,-.51]],2.18,.8);
    for(const h of [.51,1.048])b.ribbon(m.steel,start,end,d=>[[tx(d)-.032,h],[tx(d)-.032,h+.035],[tx(d)+.032,h+.035],[tx(d)+.032,h]],1.25,.8);
    b.ribbon(m.mesh,start,end,d=>[[tx(d),-.1],[tx(d),1.026]],1.58,.82);
    stepped(start,end,2.39,d=>b.box(shade,tx(d),.453,d,.057,1.296,.062),mark);
    stepped(start,end,5.36,d=>{
      b.box(shade,s*1.68,-1.155,d,.178,.747,.035);
      b.box(m.plate,s*1.66,-1.05,d,.298,.04,.179);
      b.beam(shade,[s*1.52,-1.52,d],[-s*1.52,-.81,d],.087);
    },mark);
  }
  stepped(start,end,14.29,d=>{
    b.box(fascia,0,-1.87,d,4.62,.66,1.18);
    for(const s of [-1,1]){
      b.box(m.plate,s*1.66,-1.63,d,.49,.15,.65);
      b.box(fascia,s*1.25,-5.836,d,.73,7.52,.9);
      b.box(m.guard,s*1.25,-2.31,d,.77,.351,.93);
    }
  },mark+3.2);
  return b.build();
}
function buildDeck(p,f,start,end,shafts){
  if(p.turnback?.stopId==='70261')return trolleyViaduct(p,f,start,end,shafts);
  const b=new Batch(f,shafts),m=palette(),ss=sectionAt(p,(start+end)*.5);
  const long=ss.type==='bridge'&&p.route==='Red'&&ss.end-ss.start>325,lech=ss.type==='bridge'&&p.route.startsWith('Green');
  const width=long?BRIDGE_HALF_WIDTH:lech?5.36:5.22;
  const ctr=d=>-f.spacing(d)*.5;
  const span=long?48.7:lech?24:26;
  const x=(d,dir,w=width)=>ctr(d)+dir*w;
  const sectionMid=(ss.start+ss.end)*.5;
  const ext=(d,s)=>long?width:platformNear(p,d,6)?s*.5+6.94:Math.max(width,s*.5+2.32);
  const phase=long?sectionMid-span*.5:ss.start;
  if(long&&!longfellowSpanCache.has(f))longfellowSpanCache.set(f,longfellowPiers(ss,f));
  const piers=long?longfellowSpanCache.get(f):[];
  const deckAsphalt=long?bridgePavement(p.direction===0?-1:1):m.concrete;
  if(long)(deckAsphalt.userData.lampPhase??={value:0}).value=phase+15.1;
  b.slab(deckAsphalt,start,end,(d,s)=>{
    const o=ext(d,s);return [[-s*.5-o,-1.02],[-s*.5-o,BRIDGE_DECK_Y],[-s*.5+o,BRIDGE_DECK_Y],[-s*.5+o,-1.02]];
  },long?4.4:5);
  b.slab(m.bridge,start,end,(d,s)=>[[-s*.5-ext(d,s),-1.01],[-s*.5+ext(d,s),-1.01]],6);
  for(const dir of [-1,1]){
    b.ribbon(m.bridge,start,end,(d,s)=>{
      const o=-s*.5+dir*(ext(d,s)-.23);return [[o,-.86],[o,-1.62],[o-dir*.39,-1.62]]},4);
    b.ribbon(m.bridge,start,end,(d,s)=>{
      const o=-s*.5+dir*(ext(d,s)-.14);return [[o,.63],[o,.719],[o+dir*.09,.72]]},3);
    stepped(start,end,2.8,d=>b.box(m.bridge,x(d,dir,ext(d,f.spacing(d))-.14),.1,d,.071,1.34,.074));
    if(!long)b.ribbon(m.mesh,start,end,(d,s)=>{
      const o=-s*.5+dir*(ext(d,s)-.14);return [[o,-.45],[o,.69]]},1.23);
    if(long){
      const rail=(w,h)=>b.ribbon(m.bridge,start,end,(d,s)=>[[-s*.5+w*dir,h],[-s*.5+w*dir,h+.047]],1.4);
      for(const y of [0,.73])rail(15.87,y);
      stepped(start,end,2.8,d=>b.box(m.bridge,x(d,dir,15.84),-.22,d,1,1,1,0,longfellowPanel));
      const walkway=surface('Longfellow pavement precast',0xc6c1b7,.94,0,'concrete');
      const curb=bridgeCurbWear(surface('Longfellow curb concrete',0xa5a19a,.92,.013,'concrete'),trackWet);
      const galvan=surface('Longfellow galvanized steel',0x777c78,.52,.48);
      const barrier=surface('Longfellow railway fence',0x262925,.72,.19);
      const poly=surface('Longfellow cycling delineators',0xdcd9ce,.85,.002);
      const median=BRIDGE_MEDIAN_EDGE;
      b.ribbon(walkway,start,end,(d,s)=>[[-s*.5+(BRIDGE_CURB-.03)*dir,-.437],[-s*.5+BRIDGE_CURB*dir,-.251],[-s*.5+16*dir,-.254]],3.32);
      b.ribbon(curb,start,end,(d,s)=>[[-s*.5+3.91*dir,-.428],[-s*.5+3.98*dir,.094],[-s*.5+(median-.047)*dir,.096],[-s*.5+(median+.021)*dir,-.439]],2.65);
      // The dimensions are approximate, but the two-tone concrete and
      // continuous panel frame are visible in 2018 / 2024 imagery.
      b.ribbon(m.mesh,start,end,(d,s)=>[[-s*.5+4.092*dir,.118],[-s*.5+4.092*dir,1.044]],.94,1.48);
      for(const h of [.17,.54,1.032])b.ribbon(barrier,start,end,(d,s)=>[
        [-s*.5+4.052*dir,h],[-s*.5+4.123*dir,h],[-s*.5+4.123*dir,h+.043],[-s*.5+4.052*dir,h+.043]],1.1);
      stepped(start,end,2.54,d=>{
        b.box(barrier,x(d,dir,4.107),.605,d,.093,1.091,.082);
        b.box(galvan,x(d,dir,4.10),.132,d,.156,.027,.175);
      });
      b.ribbon(galvan,start,end,(d,s)=>{
        const a=-s*.5+(BRIDGE_CURB+.16)*dir;
        return [[a,.018],[a+.032*dir,.04],[a+.032*dir,.093],[a-.023*dir,.105],[a-.042*dir,.069],[a-.042*dir,.018]];
      },1.56,2.63);
        stepped(start,end,5.15,(d,k)=>{
        const a=x(d,dir,BRIDGE_CURB+.15);
        b.box(galvan,a,-.076,d,.053,.37,.084);
        if(k%2===0 && !platformNear(p,d,6)){
          const at=x(d,dir,11.69);
          b.box(barrier,at,-.426,d,.114,.018,.123);
          b.box(poly,at,-.102,d,.038,.636,.039,0,longfellowRound);
          b.box(poly,at,.202,d,.045,.036,.046,0,longfellowRound);
        }
      },phase+2.39);
      stepped(start,end,25.75,d=>{
        const at=x(d,dir,BRIDGE_CURB-.185);
        b.box(barrier,at,-.437,d,.233,.016,.489);
        for(let k=-2;k<=2;k++)b.box(galvan,at,-.424,d+k*.08,.219,.009,.019);
      },phase+9.12);
      const foot=surface('Longfellow cast bronze',0x39403b,.51,.34);
      const stoneWash=surface('Longfellow warm uplights',0xc9ad84,.80,0,'',0);
      stepped(start,end,48.70,d=>{
        if(platformNear(p,d,8))return;
        const a=x(d,dir,4.38),tip=a+dir*2.11;
        b.box(foot,a,-.37,d,1.13,1.02,1.13,0,longfellowStem);
        b.box(foot,a,4.29,d,.069,3.11,.069,0,longfellowRound);
        b.box(foot,a,5.855,d,.105,.073,.105,0,longfellowRound);
        b.beam(foot,[a,5.23,d],[tip,5.213,d],.049);
        b.beam(foot,[a,5.70,d],[tip-.137*dir,5.223,d],.013);
        b.beam(foot,[a,4.82,d],[a+dir*.74,5.227,d],.032);
        b.beam(foot,[tip,5.223,d],[tip,5.017,d],.051);
        b.box(foot,tip,4.86,d,1,1,1,0,longfellowHood);
        b.box(stoneWash,tip,4.691,d,.89,.78,.89,0,longfellowGlobe);
      },phase+15.1);
    }
    if(long||lech){
      const arch=d=>{
        if(long){
          const i=piers.findIndex(a=>d<a.d);
          if(i>0){
            const u=(d-piers[i-1].d)/(piers[i].d-piers[i-1].d);
            const curve=1-4*(u-.5)**2;
            return -5.61+4.02*curve;
          }
          return -1.57;
        }
        const t=(d-phase)/span;
        return -1.56-4.32*(2*(t-Math.floor(t))-1)**2;
      };
      const ribs=long?surface('Longfellow painted ribs',0x40494a,.60,.22):m.stone;
      if(long)ribs.emissive.setHex(0x23447a);
      for(const side of long?[.53,1.18]:[.50]){
        b.ribbon(ribs,start,end,(d,s)=>{
          const o=-s*.5+dir*(width-side),h=arch(d);
          return [[o,lech?-1.0:h],[o,h-.64],[o-dir*.27,h-.64],[o-dir*.27,h]];
        },3,.96);
      }
      if(long)stepped(start,end,2.40,d=>{
        if(d<piers[0]?.d||d>piers.at(-1)?.d)return;
        const h=arch(d);
        b.box(m.bridge,x(d,dir,width-.56),(h-.91)*.5,d,.173,-h-.91,.103);
        b.box(ribs,x(d,dir,width-.51),h-.32,d,.12,.141,.37);
      });
    }
  }
  if(long)for(const pier of piers){
    const {d,kind}=pier;
    if(d<start||d>=end)continue;
    const main=kind==='tower',bank=kind==='bank'||kind==='approach';
    const cx=ctr(d),widthTop=main?width*2+.92:width*2+.52;
    b.box(m.stone,cx,-7.17,d,widthTop,10.3,main?5.2:bank?4.8:3.99);
    b.box(m.concrete,cx,-2.044,d,widthTop+.94,.53,main?5.6:4.71);
    const foot=surface('Longfellow cast bronze',0x39403b,.51,.34);
    const lantern=surface('Longfellow opal lantern',0xe9e9dc,.49,0,'',0);
    for(const dir of [-1,1]){
      const px=x(d,dir,16.40);
      // Waterline cutwaters widen toward the river and not into the sidewalk.
      b.box(m.stone,px+dir*.62,-6.31,d,main?2.91:1.75,7.6,main?2.67:2.19,Math.PI/2,longfellowBoatNose);
      if(main){
        turret(b,m,px,d,dir);
        for(const end of [-1,1]){
          const a=px-dir*1.75,at=d+end*2.52;
          b.beam(foot,[px-dir*1.39,2.08,d+end*1.54],[a,2.51,at],.065);
          b.beam(foot,[px-dir*1.39,3.28,d+end*1.54],[a,3.50,at],.065);
          b.box(lantern,a,2.74,at,1.83,1.83,1.83,0,longfellowGlobe);
          b.box(foot,a,3.40,at,1.83,1.83,1.83,0,longfellowCap);
        }
      }else if(!bank){
        b.box(m.stone,px,-.273,d,1.72,.69,3.15);
        b.box(m.concrete,px,.071,d,1.83,.132,3.39);
        for(const end of [-1,1]){
          const at=d+end*.68,a=px+.35*dir;
          b.box(foot,a,.1,at,.80,.793,.80,0,longfellowStem);
          b.box(foot,a,2.51,at,.82,.82,.82,0,longfellowCap);
          b.box(lantern,a,2.65,at,.86,.91,.86,0,longfellowGlass);
          b.box(foot,a,3.018,at,.86,.86,.86,0,longfellowHood);
        }
      }
    }
  }
  if(!long)stepped(start,end,span,(d,k)=>{
    const cx=ctr(d),height=f.point(d).y;
    if(lech){
      b.box(m.stone,cx,-7.36,d,width*2+.46,10.6,3.31);
      b.box(m.concrete,cx,-2.0,d,width*2+.89,.47,3.76);
    }else{
      b.box(m.concrete,cx,-1.75,d,width*1.76,1.23,1.74);
      b.box(m.concrete,cx,-height*.5-1.14,d,2.13,Math.max(.23,height-.45),1.92);
    }
  },phase);
  return b.build();
}

export class RailScene{
  constructor(scene,path,frame,quality='high'){
    this.scene=scene;this.frame=frame;this.path=path;this.quality=quality;
    this.chunks=[];this.active=new Set();
    const stationZones=[],shaftCache=new Map();
    const parkStop=frame?.parkGreenTrack?path.stops.find(s=>s.parentId==='place-pktrm'):null;
    function parkLimit(s){
      let lo=parkStop.d-140,hi=parkStop.d+140;
      const point=d=>{const p=frame.point(d);return parkRailLocal(p.x,p.z)[1];};
      const direction=Math.sign(point(hi)-point(lo));
      for(let i=0;i<32;i++){
        const m=(lo+hi)*.5;
        if(direction*(point(m)-s)>0)hi=m;else lo=m;
      }
      return (lo+hi)*.5;
    }
    const parkZone=parkStop?[parkLimit(PARK_GREEN_RAIL.first),parkLimit(PARK_GREEN_RAIL.last)].sort((a,b)=>a-b):null;
    const kenmoreStop=frame?.kenmoreFitted?path.stops.find(s=>s.parentId==='place-kencl'):null;
    const kr=kenmoreRailZone(frame,kenmoreStop),ks=kenmoreStationZone(frame,kenmoreStop);
    const krTracks=kr?stationTracks(frame,kenmoreStop):[];
    // Compute lazily only for station zones actually being drawn. The
    // navigable placement is exactly the same as createStation's: never
    // reserve an assumed tunnel gap beneath a timetable stop marker.
    const shaftsFrom=(start,end)=>path.stops.flatMap(stop=>{
      if(stop===kenmoreStop||stop===parkStop||Math.abs(stop.d-(start+end)*.5)>(end-start)*.5+platformHalfLength(path.route,stop)+.6)return [];
      if(!shaftCache.has(stop)){
        const type=sectionAt(path,stop.d).type;
        shaftCache.set(stop,platformShafts(path,frame,stop,type));
      }
      return shaftCache.get(stop).filter(v=>v.high[2]>start&&v.low[2]<end);
    });
    const push=(kind,a,b,make)=>this.chunks.push({kind,a,b,make});
    const split=(kind,a,b,size,make)=>{
      if(b-a<.05)return;
      const count=Math.ceil((b-a)/size);
      for(let i=0;i<count;i++){
        const d0=a+i*(b-a)/count,d1=a+(i+1)*(b-a)/count;
        push(kind,d0,d1,()=>make(d0,d1,i===0,i===count-1));
      }
    };
    for(const stop of path.stops){
      const h=stationHalfLength(path.route,stop),type=sectionAt(path,stop.d).type;
      const [lo,hi]=stop===parkStop?parkZone:stop===kenmoreStop?ks:copleyShellLimits(frame,stop,h);
      if(type==='tunnel')stationZones.push([lo,hi]);
      if(stop===parkStop){
        push('station',lo,hi,()=>{
          const model=makeParkGreenStationArt({quality,game:true});
          const group=model.root,[x,z]=parkRailWorld(0,0),[u,v]=parkRailWorld(0,1);
          group.position.set(x,frame.point(stop.d).y+.34,z);group.rotation.y=Math.atan2(u-x,v-z);
          group.userData.station={parentId:stop.parentId,id:stop.id,d:stop.d,direction:path.direction,route:path.route,name:stop.name};
          group.userData.parkGreen=true;
          return {group,dispose(){disposeDistrict(group);}};
        });
      }else if(stop===kenmoreStop){
        const make=()=>{
          const e=makeKenmorePlatforms(makeKenmoreFloors(),{quality,activeStop:stop.id});
          e.group.userData.station={parentId:stop.parentId,id:stop.id,d:stop.d,direction:path.direction,route:path.route,name:stop.name};
          return e;
        };
        push('station',lo,hi,make);
      }else push('station',lo,hi,()=>createStation({route:path.route,stop,type,frame,quality,headsign:path.headsign,direction:path.direction}));
    }
    // A train clearing a short-turn stop can extend beyond the end of
    // the trip. Keep the real continuation, including the C portal behind
    // St Mary's. It is not an extra passenger stop or an extension to GTFS.
    const track=frame?.trackSections?{...path,sections:frame.trackSections}:path;
    const seam=frame?.returnSeam;
    const first=seam&&path.turnback?.departure?seam.spur:frame?.terminalTrackStart??frame?.trackDrawStart??-175;
    const last=seam&&!path.turnback?.departure?seam.spur:frame?.trackDrawEnd??path.length+175;
    for(let i=0;i<track.sections.length;i++){
      const s=track.sections[i],a=i===0?first:Math.max(first,s.start);
      const b=i===track.sections.length-1?last:Math.min(last,s.end);
      if(b<=a)continue;
      const rail=(lo,hi)=>split('rail',lo,hi,80,(d0,d1)=>buildTrack(track,frame,d0,d1,quality,shaftsFrom(d0,d1)));
      if(s.type==='tunnel'&&kr&&kr[0]<b&&kr[1]>a){
        rail(a,Math.max(a,kr[0]));rail(Math.min(b,kr[1]),b);
        for(const lane of krTracks)split('rail',Math.max(a,kr[0]),Math.min(b,kr[1]),52,(d0,d1)=>
          buildTrack(track,lane.frame,d0,d1,quality,[],true));
      }else if(s.type==='tunnel'&&parkZone&&parkZone[0]<b&&parkZone[1]>a){
        rail(a,Math.max(a,parkZone[0]));rail(Math.min(b,parkZone[1]),b);
      }else if(frame.terminalSingle&&a<frame.terminalJoin&&b>frame.terminalJoin){
        rail(a,frame.terminalJoin);rail(frame.terminalJoin,b);
      }else if(a<frame.terminalExitStart&&b>frame.terminalExitStart){
        rail(a,frame.terminalExitStart);rail(frame.terminalExitStart,b);
      }else rail(a,b);
      if(s.type==='bridge'||s.type==='viaduct')split('deck',a,b,110,(d0,d1)=>buildDeck(track,frame,d0,d1,shaftsFrom(d0,d1)));
      if(s.type!=='tunnel')continue;
      const tube=(from,to,canStart,canEnd)=>split('tunnel',from,to,74,(start,end,first,last)=>createTunnel({
        route:path.route,frame,start,end,portalStart:first&&canStart,portalEnd:last&&canEnd,quality
      }));
      let d=a;
      for(const [lo,hi]of stationZones){
        if(hi<=d||lo>=b)continue;
        if(lo>d)tube(d,lo,d===a,false);
        d=hi;
      }
      if(d<b)tube(d,b,d===a,true);
    }
  }
  build(c){
    c.entity=c.make();c.entity.group.userData.railSceneChunk=c.kind;this.scene.add(c.entity.group);this.active.add(c);
    return c.entity.group;
  }
  // While the passenger is still on the stairs, build at most one nearby
  // piece per frame. This rail has a detached root: it never moves the
  // original platform or changes which vehicles can open their doors.
  stageNext(d){
    if(!this.staged)this.staged=this.chunks
      .filter(c=>c.b>=d-92&&c.a<=d+92)
      .sort((a,b)=>Math.max(a.a-d,d-a.b)-Math.max(b.a-d,d-b.b));
    const c=this.staged.shift();
    return c&&!c.entity?this.build(c):null;
  }
  attach(scene){
    for(const c of this.active)scene.add(c.entity.group);
    this.scene=scene;this.staged=null;
  }
  update(d,night,wet,time,initial=false,eyeD=d,enclosed=false){
    trackWet.value=wet;
    const horizon=this.quality==='low'?340:510;
    const tunnel=sectionAt(this.path,d).type==='tunnel';
    const pending=[];
    for(const chunk of this.chunks){
      const back=chunk.kind==='deck'?790:tunnel?168:245;
      const far=chunk.kind==='deck'?950:tunnel?238:chunk.kind==='station'?350:horizon;
      if(chunk.b<d-back||chunk.a>d+far){
        if(chunk.entity&&(chunk.b<d-back-55||chunk.a>d+far+55))this.drop(chunk);
      }else if(!chunk.entity)pending.push(chunk);
    }
    pending.sort((a,b)=>Math.max(a.a-d,d-a.b)-Math.max(b.a-d,d-b.b));
    for(const c of pending){
      this.build(c);
      if(!initial&&Math.max(c.a-d,d-c.b)>165)break;
    }
    const paved=cache.get('asphalt');
    if(paved){paved.roughness=.95-.57*wet;paved.metalness=.03+.09*wet}
    if(this.path.route==='Red'){
      bridgeWear.value=wet;bridgeNight.value=night;
      for(const s of [-1,1]){
        const bridge=cache.get('Longfellow Bridge asphalt '+s);
        if(bridge){bridge.roughness=.89-.22*wet;bridge.metalness=.013+.058*wet}
      }
    }
    const lantern=cache.get('Longfellow opal lantern');
    if(lantern)lantern.emissiveIntensity=.035+1.58*night;
    const window=cache.get('Longfellow tower windows');
    if(window)window.emissiveIntensity=.001+night*.24;
    const uplights=cache.get('Longfellow warm uplights');
    if(uplights)uplights.emissiveIntensity=.005+night*1.18;
    const ribs=cache.get('Longfellow painted ribs');
    if(ribs)ribs.emissiveIntensity=night*.24;
    const rail=cache.get('running rail crown');
    if(rail)rail.roughness=.260-.073*wet-(tunnel?.018:0);
    const tunnelOil=cache.get('damp railbed');
    if(tunnelOil)tunnelOil.roughness=.40-.17*wet;
    const web=cache.get('rail web');
    if(web)web.roughness=.69-.19*wet;
    // Keep portal structures prewarmed; do not draw an entire bridge
    // (or track beyond opaque tunnel fog) through the roof of a station.
    for(const c of this.active){
      c.entity.group.visible=!enclosed||c.kind!=='deck'&&c.b>eyeD-240&&c.a<eyeD+240;
      c.entity.update?.({night,wet,time,d,eyeD});
    }
  }
  drop(c){
    if(!c.entity)return;
    this.scene.remove(c.entity.group);c.entity.dispose?.();c.entity=null;this.active.delete(c);
  }
  takeStation(id){
    const c=[...this.active].find(c=>c.kind==='station'&&c.entity?.group.userData.station?.parentId===id);
    if(!c)return null;
    const e=c.entity;c.entity=null;this.active.delete(c);return e;
  }
  adoptStation(stop,entity){
    if(!entity)return false;
    const c=this.chunks.find(c=>c.kind==='station'&&c.a<stop.d&&c.b>stop.d);
    if(!c){this.scene.add(entity.group);return false;}
    if(c.entity)this.drop(c);
    // The old group still represents both native decks. Keep its fixed
    // furniture, walls and light objects; map the new viewer chainage.
    const p=entity.group.userData.station;
    const delta=p.d;
    const from=p.direction;
    p.id=stop.id;p.d=stop.d;p.direction=this.path.direction;
    const update=entity.update;
    if(update)entity.update=state=>update({...state,d:delta+(from===this.path.direction?1:-1)*((state.d??stop.d)-stop.d)});
    c.entity=entity;this.scene.add(entity.group);this.active.add(c);
    return true;
  }
  dispose(){for(const c of this.active)this.drop(c)}
}
