import {photoLayer} from './materials.js';
import * as T from 'three';
import {sectionAt,lightRail,nearestStop,clamp,tau} from './geometry.js';
import {createTunnel,createStation,stationHalfLength,platformHalfLength} from './station.js';

const up=new T.Vector3(0,1,0),baseBox=new T.BoxGeometry(),midpoint=new T.Vector3();
const seedGen=seed=>()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
const cache=new Map();
function surface(name,col,rough=.78,metal=.03,recipe='',emissive=0){
  if(cache.has(name))return cache.get(name);
  const m=new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal,side:T.DoubleSide,emissive:col,emissiveIntensity:emissive});
  const scan=photoLayer(recipe);
  if(scan){
    m.map=scan;m.bumpMap=scan;
    m.bumpScale=recipe==='ballast'?.055:recipe==='asphalt'?.017:.012;
    if(recipe==='ballast')m.color.set(0x998f87);
    if(recipe==='asphalt')m.color.set(0x64666d);
  }else if(recipe){
    const canvas=document.createElement('canvas'),s=recipe==='ballast'?1024:512;
    canvas.width=canvas.height=s;
    const ctx=canvas.getContext('2d'),r=seedGen(761881);
    ctx.fillStyle='#b3b3b3';ctx.fillRect(0,0,s,s);
    if(recipe==='ballast'){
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
    if(recipe!=='mesh'){m.bumpMap=tex;m.bumpScale=recipe==='ballast'?.028:.009}
  }
  cache.set(name,m);
  return m;
}
function palette(){
  return {
    gravel:surface('track ballast',0x837b73,.97,0,'ballast'),
    plate:surface('plated',0x494442,.56,.35),
    rust:surface('rail web',0x7e513d,.59,.44),
    steel:surface('steel',0xafb4b2,.23,.77),
    tie:surface('crosstie',0x4e4137,.91),
    tieC:surface('concrete tie',0x99928a,.92),
    bronze:surface('bronze',0x5a4737,.46,.4),
    iron:surface('iron',0x263337,.53,.38),
    bridge:surface('bridge steel',0x515a59,.58,.28),
    primer:surface('primer',0x824c42,.84),
    guard:surface('guard',0xdedcd2,.5,.27),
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
  matrix(mat,pos,quat,scale){
    if(!this.boxes.has(mat))this.boxes.set(mat,[]);
    this.boxes.get(mat).push(new T.Matrix4().compose(pos,quat,scale));
  }
  box(m,x,y,d,w,h,l,spin=0){
    const q=this.f(d).quaternion;if(spin)q.multiply(new T.Quaternion().setFromAxisAngle(up,spin));
    this.matrix(m,this.f.point(d,x,y),q,new T.Vector3(w,h,l));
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
    for(const [mat,matrices]of this.boxes){
      const mesh=new T.InstancedMesh(baseBox,mat,matrices.length);
      for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i]);
      mesh.castShadow=mat!==cache.get('crosstie')&&mat!==cache.get('concrete tie');mesh.receiveShadow=true;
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
  const profiledConcrete=path.route==='Orange'||path.route.startsWith('Green')&&ss.type==='viaduct';
  const wired=overhead(path,(start+end)*.5);
  b.ribbon(paved?m.asphalt:m.gravel,start,end,(d,s)=>[[-s-2.52,paved?-.09:-.8],[-s-1.46,paved?-.048:-.32],[1.46,paved?-.048:-.32],[2.52,paved?-.09:-.8]],4.1);
  for(const other of [false,true]){
    const track=d=>other?-f.spacing(d):0;
    if(!paved){
      stepped(start,end,.655,(d,k)=>{
        const x=track(d);b.box(profiledConcrete?m.tieC:m.tie,x,-.249,d,2.53,.168,.225);
        if(!low){
          for(const sign of [-1,1]){
            const u=x+.754*sign;b.box(m.plate,u,-.159,d,.285,.03,.19);
            if(k%2===0)for(const dir of [-1,1])b.box(m.rust,u+dir*.106,-.128,d,.044,.05,.073);
          }
        }
      });
    }
    for(const sign of [-1,1]){
      const rail=(d,s)=>(other?-s:0)+sign*.75;
      const strip=(mat,cross)=>b.ribbon(mat,start,end,(d,s)=>{const x=rail(d,s);return cross.map(([a,y])=>[a+x,y])},1.6,1.47);
      if(!paved)strip(m.rust,[[-.069,-.15],[-.066,-.134],[-.011,-.111],[-.009,-.046],[.01,-.046],[.011,-.111],[.066,-.134],[.069,-.15]]);
      strip(m.steel,[[-.031,-.046],[-.036,-.011],[-.029,0],[.029,0],[.036,-.011],[.031,-.046]]);
    }
    if(!light&&!wired){
      const contact=(d,s)=>other?-s+1.123:-1.123;
      b.ribbon(m.plate,start,end,(d,s)=>{const x=contact(d,s);return [[x-.044,.057],[x-.045,.15],[x+.045,.15],[x+.046,.057]]},1.5);
      b.ribbon(m.guard,start,end,(d,s)=>{const x=contact(d,s);return [[x-.113,.157],[x-.113,.224],[x+.107,.225],[x+.107,.163]]},1.5);
      stepped(start,end,2.62,d=>b.box(m.iron,contact(d,f.spacing(d)),-.04,d,.158,.253,.109));
    }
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
  if(wired)stepped(start,end,tunnel?14:27,d=>{
    const s=f.spacing(d),h=path.route==='Mattapan'?4.69:4.73;
    if(tunnel){
      for(const x of [0,-s])b.box(m.iron,x,h+.25,d,.04,.49,.05);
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
    if(platformNear(path,d,10))return;
    const x=tunnel?1.87:2.15;
    b.box(m.iron,x,.74,d,.083,2.34,.1);
    b.box(m.iron,x,1.93,d,.31,.74,.19);
    for(let i=0;i<3;i++){
      const y=2.142-i*.216,lit=i===(k%5===0?1:0);
      b.box(lit?(i===1?m.amber:m.proceed):m.plate,x,y,d-.112,.131,.131,.043);
      b.box(m.iron,x,y+.084,d-.17,.17,.021,.174);
    }
  },35);
  return b.build();
}
function turret(b,m,x,d){
  const base=b.f.point(d,x,0),q=b.f(d).quaternion;
  const stone=m.stone,ledge=m.concrete;
  const ring=(mat,y,r,h,rTop=r,n=12)=>{
    const g=new T.CylinderGeometry(rTop,r,h,n);g.translate(0,y,0);
    const mesh=new T.Mesh(g,mat);mesh.quaternion.copy(q);mesh.position.copy(base);mesh.castShadow=true;mesh.receiveShadow=true;b.group.add(mesh);
  };
  ring(stone,-1.5,3.2,13,2.85,8);
  ring(ledge,5.18,3.15,.46,3.1,8);
  ring(stone,6.0,2.9,1.2,2.62,8);
  ring(ledge,6.64,2.76,.2,2.73,8);
  ring(stone,7.97,2.53,2.56,2.45,8);
  ring(ledge,9.31,2.72,.3,2.79,8);
  ring(stone,10.16,2.55,1.43,2.01,8);
  ring(ledge,10.95,2.2,.22,2.21,8);
  ring(stone,11.84,1.97,1.69,1.73,8);
  ring(ledge,12.68,1.95,.2,1.99,8);
  ring(stone,13.24,1.82,1.06,1.55,8);
  ring(m.green,13.85,1.72,.22,1.75,8);
  ring(m.green,14.42,1.63,1.0,.66,8);
  ring(m.green,15.07,.71,.35,.36,8);
  ring(m.iron,15.68,.13,.95,.08,8);
  for(let i=0;i<8;i++){
    const ang=(i+.5)*Math.PI/4;
    for(const [r,y,w,h]of [[2.67,3.19,.56,1.58],[2.349,7.73,.62,1.42],[1.704,11.78,.38,.86]]){
      b.box(m.iron,x+r*Math.sin(ang),y,d-r*Math.cos(ang),w,h,.1,ang);
      b.box(ledge,x+(r+.066)*Math.sin(ang),y-h*.5,d-(r+.066)*Math.cos(ang),w+.23,.11,.28,ang);
    }
  }
}
function buildDeck(p,f,start,end){
  const b=new Batch(f),m=palette(),ss=sectionAt(p,(start+end)*.5);
  const long=ss.type==='bridge'&&p.route==='Red',lech=ss.type==='bridge'&&p.route.startsWith('Green');
  const width=long?16:lech?5.36:5.22;
  const ctr=d=>-f.spacing(d)*.5;
  const span=long?48.7:lech?24:26;
  const x=(d,dir,w=width)=>ctr(d)+dir*w;
  const sectionMid=(ss.start+ss.end)*.5;
  const ext=(d,s)=>long?width:platformNear(p,d,6)?s*.5+6.94:Math.max(width,s*.5+2.32);
  b.ribbon(long?m.asphalt:m.concrete,start,end,(d,s)=>{
    const o=ext(d,s);return [[-s*.5-o,-1.02],[-s*.5-o,-.443],[-s*.5+o,-.443],[-s*.5+o,-1.02]];
  },5);
  b.ribbon(m.bridge,start,end,(d,s)=>[[-s*.5-ext(d,s),-1.01],[-s*.5+ext(d,s),-1.01]],6);
  const phase=long?sectionMid-span*.5:ss.start;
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
      for(const y of [0,.25,.49])rail(15.87,y);
      for(const w of [4.21,7.88,11.48]){
        if(w===7.88&&dir===(p.direction===0?1:-1)){stepped(start,end,8.1,d=>b.box(m.stripe,x(d,dir,w),-.432,d,.13,.015,2.5));continue}
        b.ribbon(w===4.21?m.amber:m.stripe,start,end,(d,s)=>[[-s*.5+dir*w,-.422],[-s*.5+dir*(w+.11),-.422]],1.8);
      }
      b.ribbon(m.concrete,start,end,(d,s)=>[[-s*.5+13.22*dir,-.43],[-s*.5+13.28*dir,-.26],[-s*.5+16*dir,-.26]],4.15);
      b.ribbon(m.concrete,start,end,(d,s)=>[[-s*.5+3.93*dir,-.39],[-s*.5+4.0*dir,.12],[-s*.5+4.18*dir,.12],[-s*.5+4.23*dir,-.39]],3);
      b.ribbon(m.mesh,start,end,(d,s)=>[[-s*.5+4.1*dir,.12],[-s*.5+4.1*dir,1.08]],1.48);
      rail(4.1,1.04);stepped(start,end,2.54,d=>b.box(m.bridge,x(d,dir,4.1),.65,d,.067,1.13,.068));
      stepped(start,end,24,(d,k)=>{
        if(platformNear(p,d,4))return;
        const a=x(d,dir,13.7);
        b.box(m.iron,a,2.78,d,.115,6.18,.115);
        b.box(m.iron,a,.28,d,.23,1.16,.23);
        b.beam(m.iron,[a,5.74,d],[a-dir*1.59,6.22,d],.108);
        b.box(m.iron,a-dir*1.65,6.21,d,.66,.13,.35);
        b.box(m.lamp,a-dir*1.65,6.125,d,.5,.05,.22);
      });
    }
    if(long||lech){
      const arch=d=>{const t=(d-phase)/span;return -1.56-4.32*(2*(t-Math.floor(t))-1)**2};
      b.ribbon(lech?m.stone:m.bridge,start,end,(d,s)=>{
        const o=-s*.5+dir*(width-.5),h=arch(d);
        return [[o,lech?-1.0:h],[o,h-.79],[o-dir*.38,h-.79],[o-dir*.38,h]];
      },3,.85);
      if(long)stepped(start,end,2.22,d=>{
        const h=arch(d);b.box(m.bridge,x(d,dir,width-.54),(h-.91)*.5,d,.19,-h-.91,.16);
      });
    }
  }
  stepped(start,end,span,(d,k)=>{
    const cx=ctr(d),height=f.point(d).y;
    if(long||lech){
      b.box(m.stone,cx,-7.36,d,width*2+.46,10.6,long?4.34:3.31);
      b.box(m.concrete,cx,-2.0,d,width*2+.89,.47,long?4.73:3.76);
      if(long)for(const dir of [-1,1]){
        const px=x(d,dir,16.42);
        if(k===0||k===1)turret(b,m,px,d);
        else{
          b.box(m.stone,px,-4.79,d,1.6,9.4,3.79);
          b.box(m.stone,px,-.09,d,1.95,.53,4.19);
        }
      }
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
        route:path.route,frame,start,end,portalStart:first&&canStart,portalEnd:last&&canEnd,quality:'low'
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
  update(d,night,wet,time,initial=false){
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
    for(const c of this.active)c.entity.update?.({night,wet,time});
  }
  drop(c){
    if(!c.entity)return;
    this.scene.remove(c.entity.group);c.entity.dispose?.();c.entity=null;this.active.delete(c);
  }
  dispose(){for(const c of this.active)this.drop(c)}
}
