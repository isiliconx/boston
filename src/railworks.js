import {gravelPockets,pitch as tiePitch} from './gravel.js';
import {bridgeTower} from './bridge-tower.js';
import {photoLayer} from './materials.js';
import * as T from 'three';
import {stationScan} from './station-materials.js';
import {sectionAt,lightRail,nearestStop,clamp,tau} from './geometry.js';
import {createTunnel,createStation,stationHalfLength,platformHalfLength} from './station.js';
import {tunnelFamily} from './station-tunnel.js';
import {BRIDGE_DECK_Y,BRIDGE_MEDIAN_EDGE,BRIDGE_BIKE_EDGE,BRIDGE_CURB,BRIDGE_HALF_WIDTH,longfellowPiers,LONGFELLOW_INBOUND_TAPER} from './bridge-profile.js';

const up=new T.Vector3(0,1,0),baseBox=new T.BoxGeometry(),midpoint=new T.Vector3(),
  tieBox=baseBox.clone(),coarseChip=new T.OctahedronGeometry(1),chipGeo=new T.IcosahedronGeometry(1,0);
const noisy=(x)=>{const r=Math.sin(x*17.119+31.77)*4731.677;return r-Math.floor(r)};
const seedGen=seed=>()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
const cache=new Map();
function surface(name,col,rough=.78,metal=.03,recipe='',emissive=0){
  if(cache.has(name))return cache.get(name);
  const m=new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal,side:T.DoubleSide,emissive:col,emissiveIntensity:emissive});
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
  return {
    plate:surface('plated',0x62605b,.59,.41,'station_iron'),
    rust:surface('rail web',0x866852,.68,.47,'station_iron'),
    steel:surface('steel',0x777e7f,.33,.78),
    crown:surface('running rail crown',0xbeccc9,.21,.90),
    tie:surface('crosstie',0x716651,.89,.022,'station_timber'),
    tieC:surface('concrete tie',0x99928a,.89,.015,'concrete'),
    darkTie:surface('crosstie tunnel',0x282421,.94,.018,'station_timber'),
    darkStone:surface('tunnel ballast',0x59564e,.94,0,'tunnelchips',.020),
    stoneChip:surface('trackbed angular aggregate',0x575149,.96,.025),
    subdrain:surface('tunnel drainage concrete',0x38332e,.9,.028,'concrete',.035),
    tunnelSlab:surface('poured track slab',0x797266,.84,.017,'concrete',.045),
    wetPatch:surface('subway efflorescence',0x26221d,.69,.018,'concrete',.024),
    oilConcrete:surface('damp railbed',0x322c28,.33,.028,'concrete'),
    drain:surface('drain dark iron',0x242b29,.68,.48,'station_iron'),
    trackOil:surface('tie pitch',0x242721,.88,.04),
    joint:surface('rail join',0x584d44,.73,.48,'station_iron'),
    bronze:surface('bronze',0x5a4737,.46,.4),
    iron:surface('iron',0x263337,.53,.38),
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
  constructor(frame){this.f=frame;this.boxes=new Map();this.strips=new Map();this.group=new T.Group()}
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
  ribbon(m,start,end,cross,repeat=3,step=2){
    let bag=this.strips.get(m);
    if(!bag)this.strips.set(m,bag={points:[],tri:[],uv:[]});
    const {points,tri,uv}=bag;
    let n=Math.max(1,Math.ceil((end-start)/step)),previous=0;
    for(let i=0;i<=n;i++){
      const d=start+(end-start)*i/n;
      const section=cross(d,this.f.spacing(d)),index=points.length/3;
      const a=this.f(d),cos=Math.cos(a.yaw),sin=Math.sin(a.yaw);
      let u=0;
      for(let j=0;j<section.length;j++){
        let [x,y]=section[j];
        if(j)u+=Math.hypot(x-section[j-1][0],y-section[j-1][1]);
        points.push(a.position.x+cos*x,a.position.y+y,a.position.z-sin*x);
        uv.push(u/repeat,d/repeat);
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
      mesh.castShadow=geo===baseBox&&mat!==cache.get('crosstie')&&mat!==cache.get('concrete tie')&&mat!==cache.get('crosstie tunnel')&&mat!==cache.get('tie pitch');mesh.receiveShadow=true;
      mesh.computeBoundingSphere();this.group.add(mesh);
    }
    for(const [mat,bag]of this.strips){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(bag.points,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(bag.uv,2));g.setIndex(bag.tri);g.computeVertexNormals();
      const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;mesh.castShadow=mat!==cache.get('mesh');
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
function buildTrack(path,f,start,end,quality){
  const b=new Batch(f),m=palette(),light=lightRail(path),low=quality==='low';
  const ss=sectionAt(path,(start+end)*.5),tunnel=ss.type==='tunnel',paved=ss.grade===3&&ss.type==='street';
  const onDeck=ss.type==='bridge'||ss.type==='viaduct';
  const longfellow=ss.type==='bridge'&&path.route==='Red'&&ss.end-ss.start>325;
  const family=tunnel?tunnelFamily(f,path.route,(start+end)*.5):'';
  const slab=tunnel&&(family==='rednorth'||family==='bluecut');
  const profiledConcrete=!tunnel&&path.route==='Orange'||path.route.startsWith('Green')&&ss.type==='viaduct'||slab;
  const wired=overhead(path,(start+end)*.5);
  if(tunnel)b.ribbon(m.subdrain,start,end,(d,s)=>[[-s-2.58,-.51],[-s-1.16,-.485],[-s*.5,-.419],[1.16,-.485],[2.58,-.51]],2.55,1.13);
  else if(paved)b.ribbon(m.asphalt,start,end,(d,s)=>[[-s-2.52,-.09],[-s-1.46,-.048],[1.46,-.048],[2.52,-.09]],4.1);
  for(const other of [false,true]){
    const track=d=>other?-f.spacing(d):0;
    if(tunnel){
      b.ribbon(slab?m.tunnelSlab:m.darkStone,start,end,(d,s)=>{
        const x=other?-s:0,n=d*.36;
        const cl=.021*Math.cos(n*.91+1.8)+.014*Math.sin(n*.14);
        const ag=slab?0:1;
        return [[x-1.60,-.42],[x-1.29,-.338+cl*ag],[x-.885,-.301-cl*.31*ag],[x-.32,-.307+cl*.43*ag],
          [x+.42,-.317+cl*.55*ag],[x+.892,-.297+cl*.22*ag],[x+1.28,-.322+cl*.69*ag],[x+1.60,-.423]];
      },slab?2.62:1.77,1.32);
      if(!slab)stepped(start,end,low?.88:.66,(d,k)=>{
        // Discontinuous coarse aggregate over the photo-mapped ballast.
        // Keep chips below the sleepers, including at curves and section edges.
        const center=track(d),s=other?25.7:0;
        for(let j=0;j<(low?3:5);j++){
          const a=noisy(k*11+j*1.713+s),c=noisy(k*5.37+j*7.21+s),dye=noisy(k*16.27+j*11.82+s);
          const x=center+(a-.5)*2.68,z=d+(c-.5)*.46;
          if(z<start||z>end)continue;
          const q=f(z).quaternion.multiply(new T.Quaternion().setFromAxisAngle(up,a*9.77));
          const rt=.024+.051*dye,yt=.013+.032*c;
          const tint=.34+.60*noisy(k*78.7+j*16.6+s);
          b.matrix(m.stoneChip,f.point(z,x,-.300+.011*Math.sin(d*.27)),q,new T.Vector3(rt,yt,rt*(.55+.78*a)),chipGeo,new T.Color(tint,tint*(.98+.05*a),tint*(.95+.08*c)));
        }
      },.118);
      stepped(start,end,7.9,(d,k)=>{
        const r=noisy(k*1.93+(other?33:0)),x=track(d);
        if(slab){
          b.box(m.wetPatch,x,-.302,d,2.89,.007,.036);
          b.box(m.subdrain,x+.18,-.286,d,.84,.020,.087);
        }
        if(r<.60)b.box(m.oilConcrete,x+(r-.4)*.61,-.306,d,.34+r*.73,.009,1.02+r*.84,(r-.5)*.19);
      },1.96);
    }
    if(!tunnel&&!paved&&!longfellow){
      // Out in the open, each track has its own shoulder and oil stain.
      // A single sheet previously left a flat monochrome expanse at islands.
      b.ribbon(aggregateMaterial(false),start,end,(d,s)=>{
        const x=other?-s:0,edge=-s*.5,c=.008*Math.sin(d*1.217+(other?3.46:0));
        return [[other?x-2.52:edge,other?-.80:-.323],
          [x-1.44,-.318+c],[x-1.20,-.252+c],[x-.73,-.241+c*.47],[x,-.248+c],
          [x+.73,-.241-c*.47],[x+1.20,-.252-c],[x+1.44,-.318-c],
          [other?edge:x+2.52,other?-.323:-.80]];
      },1.86,1.38);
    }
    if(!paved&&!tunnel&&quality==='high'){
      const rock=surface('crushed near-field stone',0x978f83,.93,.012);
      gravelPockets(start,end,other,(d,x,y,w,h,l,a,t)=>{
        const bright=.17+.68*t;
        b.box(rock,track(d)+x,y,d,w,h,l,a,coarseChip,
          new T.Color(bright,bright*(.92+.08*t),bright*(.86+.14*t)));
      });
    }
    if(longfellow){
      const bed=aggregateMaterial(true);
      b.ribbon(bed,start,end,(d,s)=>{
        const x=other?-s:0,n=d*.83+(other?2.1:0);
        const grain=.009*Math.sin(n*.88)+.009*Math.cos(n*.41);
        // Stone rises into the timber, not above it; the narrow margins
        // reveal the concrete containment curb and carry the bridge drainage.
        const outer=Math.max(1.50,Math.min(1.91,3.93-s*.5));
        const lo=other?outer:2.02,hi=other?2.02:outer;
        return [[x-lo,-.442],[x-lo+.33,-.338+grain],[x-1.23,-.248+grain],
          [x-.74,-.247+grain*.44],[x,-.256+grain*.66],[x+.74,-.246+grain*.56],
          [x+1.23,-.254+grain],[x+hi-.33,-.346+grain],[x+hi,-.442]];
      },1.86,1.32);
      stepped(start,end,26.2,(d,k)=>{
        const c=track(d),left=other?-1:1;
        b.box(m.drain,c+left*1.65,-.367,d,.239,.017,.48);
        if(!low)for(let i=-2;i<=2;i++)b.box(m.plate,c+left*1.65,-.351,d+i*.086,.239,.012,.018);
      },11.3);
    }
    if(!paved){
      stepped(start,end,tiePitch,(d,k)=>{
        const x=track(d),a=noisy(k+(other?21:0)),br=.73+.26*a;
        const p=tunnel?.67+.29*(.5+.5*Math.cos(d*.41+Math.sin(d*.17)+(other?2.4:0))):1;
        const tint=low&&!tunnel?null:new T.Color().setRGB(br*p,br*p*(.98+.045*a),br*p*(.94+.066*a));
        b.box(profiledConcrete?m.tieC:tunnel?m.darkTie:longfellow?longfellowTimber():m.tie,x+(a-.5)*.025,-.249,d+(a-.5)*.029,2.53+(a-.5)*.12,.168,.205+.038*a,
          (a-.5)*.021,low?baseBox:tieBox,tint);
        if(!low){
          for(const sign of [-1,1]){
            const u=x+.75*sign;b.box(m.plate,u,-.153,d,.232,.023,.192);
            for(const dir of [-1,1]){
              b.box(profiledConcrete?m.joint:m.rust,u+dir*.082,-.129,d+dir*.021,.043,.038,.077,dir*.17);
              if(k%2===0)b.box(m.iron,u+dir*.094,-.109,d+dir*.018,.033,.016,.028);
            }
          }
          if(tunnel&&k%3===0)b.box(m.trackOil,x+(.8*a-.4),-.162,d,1.15+.35*a,.002,.082+.03*a);
        }
      });
    }
    for(const sign of [-1,1]){
      const rail=(d,s)=>(other?-s:0)+sign*.75;
      const strip=(mat,cross)=>b.ribbon(mat,start,end,(d,s)=>{const x=rail(d,s);return cross.map(([a,y])=>[a+x,y])},1.6,1.47);
      if(!paved)strip(m.rust,[[-.073,-.153],[-.072,-.143],[-.021,-.125],[-.009,-.103],[-.008,-.044],[.008,-.044],[.009,-.103],[.021,-.125],[.072,-.143],[.073,-.153]]);
      strip(m.steel,[[-.029,-.049],[-.036,-.039],[-.037,-.017],[-.031,-.006],[-.025,-.002]]);
      strip(m.steel,[[.025,-.002],[.031,-.006],[.037,-.017],[.036,-.039],[.029,-.049]]);
      strip(m.crown,[[-.025,-.002],[-.018,0],[.018,0],[.025,-.002]]);
      if(!low&&!paved)stepped(start,end,38.6,d=>{
        const x=rail(d,f.spacing(d));
        for(const i of [-1,1]){
          b.box(m.joint,x+i*.015,-.082,d,.026,.052,.51);
          for(const t of [-.14,.14])b.box(m.rust,x+i*.032,-.085,d+t,.022,.026,.024);
        }
      });
    }
    if(!light&&!wired){
      const contact=(d,s)=>other?-s+1.123:-1.123;
      b.ribbon(m.plate,start,end,(d,s)=>{const x=contact(d,s);return [[x-.044,.057],[x-.045,.15],[x+.045,.15],[x+.046,.057]]},1.5);
      b.ribbon(tunnel?m.guardDark:longfellow?longfellowGuard():m.guard,start,end,(d,s)=>{const x=contact(d,s);return [[x-.113,.157],[x-.113,.224],[x+.107,.225],[x+.107,.163]]},1.5);
      stepped(start,end,2.62,(d,k)=>{
        const x=contact(d,f.spacing(d));
        b.box(m.iron,x,-.04,d,.158,.253,.109);
        if(tunnel&&k%5===0)b.box(m.bronze,x-.016,-.079,d+.143,.179,.099,.071);
      });
    }
    if(tunnel&&!low&&!other)stepped(start,end,11.7,d=>{
      // Damped inboard service trough; below floating track gauge.
      const x=f.spacing(d)>5.8?-1.21:-1.42;
      b.box(m.drain,x,-.269,d,.176,.043,.832);
      for(let k=-3;k<=3;k++)b.box(m.plate,x,-.242,d+k*.104,.192,.011,.036);
    });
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
  const streetSpan=paved&&path.route==='Green-E';
  if(wired)stepped(start,end,tunnel?14:streetSpan?39.4:27,d=>{
    const s=f.spacing(d),h=path.route==='Mattapan'?4.69:4.73;
    if(tunnel){
      for(const x of [0,-s])b.box(m.iron,x,h+.25,d,.04,.49,.05);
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
      const x=platformNear(path,d,3)?-s/2:1.97;
      b.box(m.iron,x,2.7,d,.148,6.45,.158);
      b.box(m.iron,-s/2,5.72,d,s+4.16,.082,.118);
      for(const side of [-1,1]){
        const x0=side===-1?-s:0;
        b.beam(m.iron,[x0+.78*side,5.74,d],[x0,4.76,d],.044);
        b.box(m.iron,x0,5.23,d,.047,.95,.041);
      }
    }
  });
  if(!tunnel&&!onDeck&&ss.type!=='street'){
    for(const dir of [-1,1]){
      const offset=(s,w)=>dir===1?w:-s-w;
      if(ss.grade===6){
        b.ribbon(m.concrete,start,end,(d,s)=>[[offset(s,7.92),-.98],[offset(s,8.17),2.85],[offset(s,8.56),2.86]],5.2);
        stepped(start,end,4.5,d=>b.box(m.concrete,offset(f.spacing(d),8.1),1.03,d,.36,3.72,.33));
      }else{
        for(let a=start;a<end;a+=12){
          const z=Math.min(end,a+12);
          if(platformNear(path,(a+z)/2,10))continue;
          b.ribbon(m.mesh,a,z,(d,s)=>[[offset(s,3.75),-.78],[offset(s,3.75),1.26]],1.25);
          stepped(a,z,3,d=>b.box(m.bridge,offset(f.spacing(d),3.75),.27,d,.063,2.15,.064));
        }
      }
    }
  }
  stepped(start,end,187,(d,k)=>{
    if(streetSpan||platformNear(path,d,10))return;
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
  const near=track.group.children.find(m=>m.geometry===coarseChip);
  if(near)track.update=({eyeD})=>{near.visible=eyeD>=start-40&&eyeD<end+40};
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
  mat.color.setHex(bridge?0x81776b:0x867f76);mat.bumpScale=.055;
  // The licensed aggregate scan is reused as albedo and relief. Broad
  // rust/soot dispersion is layered over its individual stone fragments.
  if(!mat.userData.bridgeMaterial){
    mat.userData.bridgeMaterial=true;
    mat.customProgramCacheKey=()=> 'graded-aggregate-4';
    const facets=sharedAggregate??=fracturedGranite();
    mat.bumpMap=facets;
    mat.onBeforeCompile=s=>{
      s.uniforms.bridgeWet=bridgeWear;s.uniforms.facets={value:facets};
      s.vertexShader='varying vec2 bedUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bedUV=uv;');
      s.fragmentShader='uniform float bridgeWet; uniform sampler2D facets; varying vec2 bedUV;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float p=bedUV.x*1.86, d=bedUV.y*1.86;
        float tie = exp(-pow(abs(fract(d/${tiePitch}+.5)-.5)*4.2,3.0));
        float stain=.39*exp(-pow(abs(p-2.10)*1.34,2.0));
        float shoulder=.14+.11*(sin(d*.19+p*2.35)*sin(d*.051-p*4.23));
        float rock=texture2D(facets,bedUV).r;
        float patches=texture2D(facets,bedUV*.42+vec2(.17,.9)).r-.44;
        float granular=clamp(.98+1.52*(rock-.44)+.87*patches,.29,2.02);
        float oxide=.73*exp(-pow(abs(abs(p-2.1)-.75)*5.2,2.));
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
function buildDeck(p,f,start,end){
  const b=new Batch(f),m=palette(),ss=sectionAt(p,(start+end)*.5);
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
  b.ribbon(deckAsphalt,start,end,(d,s)=>{
    const o=ext(d,s);return [[-s*.5-o,-1.02],[-s*.5-o,BRIDGE_DECK_Y],[-s*.5+o,BRIDGE_DECK_Y],[-s*.5+o,-1.02]];
  },long?4.4:5);
  b.ribbon(m.bridge,start,end,(d,s)=>[[-s*.5-ext(d,s),-1.01],[-s*.5+ext(d,s),-1.01]],6);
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
      const curb=surface('Longfellow curb concrete',0xa5a19a,.92,.013,'concrete');
      const galvan=surface('Longfellow galvanized steel',0x777c78,.52,.48);
      const barrier=surface('Longfellow railway fence',0x404642,.72,.19);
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
    const stationZones=[];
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
      if(type==='tunnel')stationZones.push([stop.d-h,stop.d+h]);
      push('station',stop.d-h,stop.d+h,()=>createStation({route:path.route,stop,type,frame,quality,headsign:path.headsign,direction:path.direction}));
    }
    for(let i=0;i<path.sections.length;i++){
      const s=path.sections[i],a=i===0?-175:s.start,b=i===path.sections.length-1?path.length+175:s.end;
      split('rail',a,b,80,(d0,d1)=>buildTrack(path,frame,d0,d1,quality));
      if(s.type==='bridge'||s.type==='viaduct')split('deck',a,b,110,(d0,d1)=>buildDeck(path,frame,d0,d1));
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
  update(d,night,wet,time,initial=false,eyeD=d,enclosed=false){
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
      c.entity=c.make();this.scene.add(c.entity.group);this.active.add(c);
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
    if(rail)rail.roughness=.224-.088*wet-(tunnel?.018:0);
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
  dispose(){for(const c of this.active)this.drop(c)}
}
