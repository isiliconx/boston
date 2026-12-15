import {buildApron} from './open-apron.js';
import {openPlatform} from './paid-platform.js';
import * as T from 'three';
import {makeHallProfile} from './interchange-hall-profile.js';
import {interchangeArchitecture} from './interchange-hall-architecture.js';
import {createHallMaterials} from './interchange-hall-materials.js';
import {createHallSigns} from './interchange-hall-signs.js';
import {buildSurfaceHall} from './interchange-hall-surface.js';
import {createInterchangeCrowd} from './interchange-hall-crowd.js';

const UP=new T.Vector3(0,1,0);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const blend=(a,b,t)=>a+(b-a)*t;
const noise=(i,s=0)=>{let t=Math.sin(i*12.9898+s*78.233)*43758.5453;return t-Math.floor(t);};

export function createInterchangeHall({from={},option={},quality='medium',reduced=false,connection=null}={}){
  const path=makeHallProfile(from,option,connection);
  const {a,b,park,linked,k0,k1,k2,k3,limit,floor,axes}=path;
  const scene=new T.Scene();
  scene.name=(park?'Park Street':linked?a.station+' / '+b.station:b.station)+' transfer passage';
  scene.background=new T.Color(0x1b1a18);
  scene.fog=new T.FogExp2(0x24221e,.025);
  const kit=createHallMaterials(quality,{surface:path.surface,architecture:path.surface?null:path});
  const arch=path.surface?null:interchangeArchitecture(path,option,kit.mat);
  const hallWidth=arch?.width??path.hallWidth,headroom=arch?.above??path.headroom;
  const lowSeam=connection?path.cutStart??0:0,highSeam=limit-(connection?path.cutEnd??0:0);
  const awayFromSeam=(s,pad=.68)=>!connection||s>lowSeam+pad&&s<highSeam-pad;
  const {mat,materials,textures,environment}=kit,geos=new Set();
  scene.environment=environment; scene.environmentIntensity=.31;
  scene.add(new T.HemisphereLight(0xf2f2e1,0xa28e78,1.43));
  const signs=createHallSigns(scene,kit,geos);
  const shell=new Map(),instanced=new Map();
  const bGeo=new T.BoxGeometry(1,1,1),cGeo=new T.CylinderGeometry(1,1,1,quality==='low'?8:12),sGeo=new T.SphereGeometry(1,12,6);
  bGeo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(bGeo.attributes.position.count*3).fill(1),3));
  geos.add(bGeo);geos.add(cGeo);geos.add(sGeo);
  const obj=new T.Object3D();
  function instance(geometry,mat,point,scale,rotation=null,tone=null){
    if(!instanced.has(geometry))instanced.set(geometry,new Map());
    const list=instanced.get(geometry);
    if(!list.has(mat))list.set(mat,[]);
    obj.position.copy(point);obj.scale.copy(scale);
    if(typeof rotation==='number')obj.rotation.set(0,rotation,0);
    else if(rotation)obj.quaternion.copy(rotation);
    else obj.quaternion.identity();
    obj.updateMatrix();
    list.get(mat).push({matrix:obj.matrix.clone(),color:tone});
  }
  const box=(p,w,h,d,m,rotation=null,shade=null)=>instance(bGeo,m,p,V(w,h,d),rotation,shade);
  const orb=(p,x,y,z,m)=>instance(sGeo,m,p,V(x,y,z));
  function tube(a,b,r,m){
    const diff=b.clone().sub(a);
    if(diff.length()<1e-6)return;
    const q=new T.Quaternion().setFromUnitVectors(UP,diff.clone().normalize());
    instance(cGeo,m,a.clone().lerp(b,.5),V(r,diff.length(),r),q);
  }
  const p=(s,x=0,y=0)=>{const ax=axes(s);return V(ax.x+x*ax.rx,y,-s+x*ax.rz);};
  const local=(s,x=0,y=0)=>p(s,x,floor(s)+y);
  const yaw=(s)=>Math.atan2(-axes(s).dx,1);
  const angle=(s,side)=>yaw(s)-side*Math.PI*.5;
  const signPos=(s,x,y)=>local(s,x,y).toArray();

  const lampSites=path.surface?[]:[-1.75,1.2,4.15,k0+.8,(k1+k2)*.5,k3-.7,k3+2.25,limit-.43,limit+1.83]
    .filter(n=>awayFromSeam(n,.80));
  if(arch?.kind==='state'||arch?.kind==='winter'||arch?.silver||arch?.kind==='downtown'){
    const start=connection?lowSeam+1.18:2.4,end=connection?highSeam-.74:limit-2.33;
    lampSites.splice(0,lampSites.length);
    const spacing=arch.kind==='state'?2.87:arch.kind==='downtown'?3.4:arch.kind==='winter'?3.35:3.7;
    if(end-start<spacing)lampSites.push((start+end)*.5);
    else for(let t=start;t<end;t+=spacing)lampSites.push(t);
  }
  if(linked&&arch?.kind!=='winter')for(const t of [k1+2.8,k2-2.8])if(awayFromSeam(t))lampSites.push(t);
  function baked(s,h,fac=1){
    let nearby=0;
    for(const ls of lampSites)nearby=Math.max(nearby,Math.exp(-(((s-ls)/1.43)**2)));
    const base=(.78+.21*nearby)*fac;
    // Distributed occlusion around baseboards and the ceiling cove.
    const ao=Math.min(.22,Math.max(0,h)*1.06)+.78;
    return base*ao*(1-Math.max(0,h-2.27)*.08);
  }
  function quad(m,points,uvs,shades=[1,1,1,1],normals=null){
    if(!shell.has(m))shell.set(m,{position:[],color:[],uv:[],normal:[]});
    const q=shell.get(m);
    const face=normals?null:points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
    for(const i of [0,1,2,0,2,3]){
      const v=points[i],s=shades[i];
      const n=face??normals[i];
      q.position.push(v.x,v.y,v.z);q.color.push(s,s,s);q.uv.push(...uvs[i]);q.normal.push(n.x,n.y,n.z);
    }
  }
  function floorQuad(m,from,to,w1,w2,y1,y2,u=0){
    const distances=[-1,-.95,-.85,-.65,0,.65,.85,.95,1];
    for(let i=0;i<distances.length-1;i++){
      const l=distances[i],r=distances[i+1];
      const pts=[p(from,l*w1,y1),p(from,r*w1,y1),p(to,r*w2,y2),p(to,l*w2,y2)];
      const shade=(s,x)=>baked(s,1,.95-Math.pow(Math.abs(x),5.8)*.31);
      quad(m,pts,pts.map(v=>[v.x+u,-v.z]),[shade(from,l),shade(from,r),shade(to,r),shade(to,l)]);
    }
  }
  function wall(s1,s2,side,w1,w2,y1,y2,h1,h2,m,curved=false){
    const pt=(s,w,y)=>p(s,side*(w+(arch?.camber(s,side,y-floor(s))??0)),y);
    const g=[pt(s1,w1,y1),pt(s2,w2,y2),pt(s2,w2,y2+h2),pt(s1,w1,y1+h1)];
    const uv=g.map(v=>[-v.z,v.y]);
    const colors=g.map((v,i)=>{const s=i===0||i===3?s1:s2;return baked(s,v.y-floor(s),side===1?.93:1);});
    const norms=curved?g.map((v,i)=>{
      const s=i===0||i===3?s1:s2;
      const d=.012,y=v.y-floor(s);
      const at=(t,u)=>pt(t,hallWidth(t),floor(t)+u);
      const A=at(s+d,y).sub(at(s-d,y)),B=at(s,y+d).sub(at(s,y-d));
      return A.cross(B).normalize().multiplyScalar(side);
    }):null;
    if(side<0){g.reverse();uv.reverse();colors.reverse();norms?.reverse();}
    quad(m,g,uv,colors,norms);
  }
  function overhead(s1,s2,w1,w2,y1,y2,m=mat.soot){
    const t=[p(s1,-w1,y1),p(s2,-w2,y2),p(s2,w2,y2),p(s1,w1,y1)];
    quad(m,t,t.map(v=>[v.x,v.z]),[.93,.88,.88,.93]);
  }

  let externalCleanup=null;
  if(path.span)openPlatform({path,kit,signs,box,tube,quad,p,connection});
  else if(path.apron)externalCleanup=buildApron({scene,path,kit,signs,box,tube,quad,p,local,yaw});
  else if(path.surface)externalCleanup=buildSurfaceHall({scene,path,kit,geos,signs,box,orb,tube,quad,p,local,yaw});
  else {
    // Eye path follows the ramp average, but the geometry is independent:
    // each stair has a solid vertical riser, a wear strip and five grooved ribs.
    function stairs(start,end,count){
      if(end-start<.001)return;
      for(let i=0;i<count;i++){
        const f0=start+(end-start)*i/count,f1=start+(end-start)*(i+1)/count;
        const y0=floor(f0),y1=floor(f1),width0=hallWidth(f0),width1=hallWidth(f1);
        floorQuad(arch.kind==='north'?mat.rubberDeck:mat.step,f0,f1,width0,width1,y1,y1);
        const ra=p(f0,-width0,Math.min(y0,y1)),rb=p(f0,width0,Math.min(y0,y1)),rt=p(f0,width0,Math.max(y0,y1)),lt=p(f0,-width0,Math.max(y0,y1));
        quad(arch.kind==='north'?mat.rubberDeck:mat.step,[ra,rb,rt,lt],[[0,0],[2.7,0],[2.7,Math.abs(y1-y0)],[0,Math.abs(y1-y0)]],[.61,.61,.83,.83]);
        const lip=y1>y0?f0+.022:f0-.022,yt=Math.max(y0,y1)+.003,theta=yaw(lip);
        box(p(lip,0,yt),2*width0-.066,.014,.052,arch.lip,theta);
        for(let n=0;n<5;n++){
          box(p(lip+(n-2)*.008,0,yt+.008),2*width0-.093,.005,.0039,mat.runner,theta);
        }
      }
    }
    for(const flight of path.flights)stairs(flight.start,flight.end,flight.count);
    const lowBay=connection?0:1.92,highBay=connection?limit:limit-2.48;
    const polys=new Set([lowBay,highBay,
      ...[lowSeam,highSeam,...path.breaks,...arch.breaks].filter(s=>s>lowBay&&s<highBay)]);
    for(let s=lowBay;s<highBay;s+=.32)polys.add(s);
    const slices=[...polys].sort((a,b)=>a-b);
    for(let i=0;i<slices.length-1;i++){
      const s1=slices[i],s2=slices[i+1],mid=(s1+s2)*.5;
      const w1=hallWidth(s1),w2=hallWidth(s2),y1=floor(s1),y2=floor(s2),h1=headroom(s1),h2=headroom(s2);
      if(mid<lowBay||mid>highBay)continue;
      const c1=Math.max(0,...[-1,1].map(side=>arch.camber(s1,side,h1)));
      const c2=Math.max(0,...[-1,1].map(side=>arch.camber(s2,side,h2)));
      overhead(s1,s2,w1+c1+.048,w2+c2+.048,y1+h1,y2+h2,arch.soffit(mid));
      for(const side of [-1,1]){
        let low=-.060;
        for(const [high,m] of arch.layers(mid,side)){
          // Facet the painted barrel; retain straight tile coursing
          // on the opposite wall. Its vertex-color texture is not a backdrop.
          const belts=arch.curveSide(mid,side)?7:1;
          for(let t=0;t<belts;t++){
            const l=blend(low,high,t/belts),r=blend(low,high,(t+1)/belts);
            wall(s1,s2,side,w1,w2,y1+l*h1,y2+l*h2,(r-l)*h1,(r-l)*h2,m,belts>1);
          }
          low=high;
        }
      }
      if(!path.stairAt(mid))floorQuad(arch.flatMat(mid),s1,s2,w1,w2,y1,y2);
    }
    // Flush joints and header coves: the dark gaps between flights are not
    // open black planes, and the step nosings lead into a level landing.
    for(const s of [lowBay,highBay,k0,k1,k2,k3].filter((v,i,all)=>all.indexOf(v)===i)){
      if(!awayFromSeam(s,.68))continue;
      const w=hallWidth(s),y=floor(s)+headroom(s),ang=yaw(s);
      box(p(s,0,y-.087),2*w+.37,.18,.29,mat.pale,ang);
      box(p(s,0,y-.18),2*w+.35,.017,.33,mat.dull,ang);
      if(s===lowBay||s===highBay){
        for(const side of [-1,1]){
          const edge=side*(w+.105);
          box(local(s,edge,headroom(s)*.5),.23,headroom(s),.36,park?mat.cladding:mat.pale,ang);
          box(local(s,edge,.18),.28,.35,.41,mat.blackSteel,ang);
        }
      }
    }

    function mixedRail(s0,s1,side,height,r,continuous){
      if(s1-s0<.25)return;
      if(connection){s0=Math.max(s0,lowSeam+.29);s1=Math.min(s1,highSeam-.29);}
      if(s1-s0<.25)return;
      const offset=s=>arch.camber(s,side,height);
      const point=(s)=>local(s,side*(hallWidth(s)-.11+offset(s)),height);
      let prev=point(s0);
      const count=Math.ceil((s1-s0)/.30);
      for(let i=1;i<=count;i++){
        const a=blend(s0,s1,(i-1)/count),b=blend(s0,s1,i/count),next=point(b);tube(prev,next,r,mat.metal);
        const wp=(s,h)=>local(s,side*(hallWidth(s)-.003+offset(s)),height+h);
        quad(mat.contact,[wp(a,-.167),wp(b,-.167),wp(b,-.046),wp(a,-.046)],[[0,0],[1,0],[1,1],[0,1]]);
        if(i<count)orb(next,r,r,r,mat.metal);
        prev=next;
      }
      for(let i=0;i<=Math.floor((s1-s0)/.81);i++){
        const s=Math.min(s0+.13+i*.81,s1-.08);
        const q=point(s),anch=local(s,side*(hallWidth(s)-.007+offset(s)),height-.095);
        box(anch,.023,.124,.052,mat.blackSteel,yaw(s));
        tube(anch,q,.014,mat.dull);
      }
      if(!continuous){
        for(const s of [s0,s1]){
          const t=point(s);tube(t,local(s,side*(hallWidth(s)-.011+offset(s)),height),r,mat.metal);
          orb(t,r,r,r,mat.metal);
        }
      }
    }
    for(const side of [-1,1]){
      mixedRail(path.change?k0-.64:2.8,path.change?k3+.76:limit-3.05,side,arch.railHeight,.020,false);
      if((park&&path.change)||arch.kind==='government')mixedRail(k0-.15,k3+.28,side,.675,.014,false);
    }

    // Uneven utilitarian fluorescent strips, conduit bends and junction boxes.
    function strip(s,x,h,wide,sideways=false,cold=false,boost=1){
      const th=yaw(s),c=local(s,x,h),dims=sideways?[wide,.085,.20]:[.20,.085,wide];
      box(c,...dims,mat.pale,th);
      box(local(s,x,h-.048),dims[0]-.018,.022,dims[2]-.018,mat.dull,th);
      const glowing=local(s,x,h-.063);
      box(glowing,dims[0]-.046,.023,dims[2]-.044,cold?mat.tubeCool:mat.bulb,th);
      if(sideways){
        for(const q of [-1,1])tube(local(s,x+q*wide*.41,h),local(s,x+q*wide*.41,h+.19),.017,mat.dull);
      }else{
        for(const q of [-1,1])tube(local(s+q*wide*.40,x,h),local(s+q*wide*.40,x,h+.19),.015,mat.dull);
      }
      if(boost){
        const light=new T.PointLight(cold?0xeaf5ff:arch.lightTone,boost*arch.lumen,7.5,2);
        light.position.copy(local(s,x,h-.24));scene.add(light);
      }
    }
    function conduits(s1,s2,side){
      const count=Math.ceil((s2-s1)/.5);
      for(let n=0;n<4;n++){
        const rr=n===0?.041:n===1?.023:.015;
        const offset=s=>side*(hallWidth(s)-.31-.085*n),h=s=>headroom(s)-.14-.032*(n===0?0:1);
        let a=local(s1,offset(s1),h(s1));
        for(let i=1;i<=count;i++){
          const s=blend(s1,s2,i/count),b=local(s,offset(s),h(s));tube(a,b,rr,n===0?(arch.kind==='state'?mat.orangePipe:mat.pipe):n===1?mat.dull:mat.cable);a=b;
        }
      }
      for(let s=s1+.3;s<s2;s+=1.37){
        const w=hallWidth(s);box(local(s,side*(w-.41),headroom(s)-.195),.41,.023,.037,mat.dull,yaw(s));
        tube(local(s,side*(w-.43),headroom(s)-.205),local(s,side*(w-.43),headroom(s)),.012,mat.cable);
      }
    }
    for(const s of lampSites){
      if(s<=lowBay||s>=highBay)continue;
      const isFlight=path.stairAt(s);
      const themed=arch.kind==='winter'||arch.kind==='government'||arch.kind==='north'||arch.kind==='downtown'||arch.tunnelZone(s);
      const across=themed?arch.tunnelZone(s)||arch.kind==='north':!isFlight;
      const low=quality==='low'&&lampSites.length>=8;
      strip(s,themed&&arch.kind==='government'?.9:isFlight?0:(noise(s*5)>.63?-.22:.16),headroom(s)-.157,
        themed?arch.kind==='winter'?1.85:1.73:isFlight?1.31:1.73,across,arch.silver||noise(s)>.60,low&&lampSites.indexOf(s)%2?0:isFlight?1.08:.87);
    }
    const ls=connection?lowSeam+.26:lowBay+.05,le=connection?highSeam-.27:highBay-.04;
    if(le-ls>1){
      if(arch.kind!=='government'&&arch.kind!=='winter')conduits(ls,le,1);
      if(arch.kind!=='government'&&arch.kind!=='winter'&&arch.kind!=='north'&&!arch.tunnel)conduits(ls,le,-1);
    }

    // Distinct structural systems, all outside the movement box.
    // Site photographs guide finish/section; these are not traversal links.
    if(arch.tunnel){
      const ribs=arch.breaks.filter(t=>t<=arch.tunnel.lo+.01||t>=arch.tunnel.hi-.01||
        Math.abs(((a.line==='Orange'?t-arch.tunnel.lo:arch.tunnel.hi-t)/2.07)%1)<.001);
      for(let i=0;i<ribs.length;i++){
        const t=ribs[i];
        if(!awayFromSeam(t,.72))continue;
        const w=hallWidth(t),h=headroom(t),theta=yaw(t);
        box(local(t,0,h-.108),2*w+.22,.208,.114,i%4===2?mat.artOchre:mat.artBlue,theta);
      }
    }
    if(arch.kind==='north'||arch.kind==='government'||arch.kind==='winter'){
      const run=arch.kind==='north'?3.52:arch.kind==='government'?3.92:3.17;
      for(let s=lowSeam+1.53;s<highSeam-1.08;s+=run){
        const h=headroom(s),w=hallWidth(s),theta=yaw(s);
        if(arch.kind==='winter'&&arch.scope(s)<.70)continue;
        if(arch.kind==='north'){
          box(local(s,0,h-.122),w*2+.121,.241,.526,mat.pale,theta);
          box(local(s,0,h-.249),w*2+.03,.019,.513,mat.dull,theta);
        }
        for(const side of [-1,1]){
          const x=side*(w-(arch.kind==='north'?.205:.157));
          const post=(y,r,m,z0=.05)=>tube(local(s,x,z0),local(s,x,y),r,m);
          if(arch.kind==='north'||arch.kind==='winter'){
            post(.923,.152,mat.polish,.071);
            tube(local(s,x,.923),local(s,x,h-.017),.136,mat.polish);
            post(.073,.174,arch.kind==='north'?mat.blackSteel:mat.salmonInset,.009);
          }else{
            box(local(s,x,h*.5),.273,h,.225,mat.whiteColumn,theta);
            box(local(s,x,.062),.304,.127,.244,mat.blackSteel,theta);
          }
        }
        if(arch.kind==='winter'&&!path.stairAt(s)){
          // Flush muted salmon insert in the tiled concourse. Its faces
          // stay just above this flat piece, never suspended over steps.
          const t=path.pieces.find(p=>s>=p.start&&s<p.end);
          if(t&&!t.count&&s+.57<t.end&&s-.57>t.start){
            const x=.61*Math.sin(s/run*1.26);
            box(local(s,x,.002),.68,.005,.69,mat.salmonInset,theta);
            box(local(s+.075,x+.271,.0021),.125,.005,.80,mat.salmonInset,theta);
          }
        }
      }
    }
    if(arch.kind==='north'||arch.kind==='government'){
      const count=quality==='low'?4:7;
      for(const f of path.flights){
        const lo=Math.max(f.start,lowSeam+.33),hi=Math.min(highSeam-.33,f.end);
        if(hi-lo<.70)continue;
        for(const side of [-1,1]){
          // A narrow clear zone outside each rail reads as a floor slot.
          const rail=(s,y)=>local(s,side*(hallWidth(s)-.285),y);
          for(let i=0;i<=count;i++){
            const s=blend(lo,hi,i/count);
            tube(rail(s,.075),rail(s,1.015),.018,mat.meshPost);
            if(i<count){
              const t=blend(lo,hi,(i+1)/count);
              tube(rail(s,1.022),rail(t,1.022),.022,mat.polish);
              tube(rail(s,.29),rail(t,.29),.011,mat.meshPost);
              for(let k=0;k<3;k++)tube(rail(s,.461+k*.139),rail(t,.461+k*.139),.006,mat.meshPost);
            }
          }
        }
      }
      if(arch.kind==='north'){
        // Simulate light panels on the visible mezzanine soffit; use
        // side rail mezzanine wings rather than a phantom floor over the path.
        for(let s=lowSeam+2.95;s<highSeam-2.7;s+=3.5){
          const y=headroom(s)-1.01,w=hallWidth(s),theta=yaw(s);
          if(y<2.46)continue;
          for(const side of [-1,1]){
            const inlay=arch.camber(s,side,y);
            box(local(s,side*(w-.305+inlay*.5),y),.615+inlay,.236,2.72,mat.pale,theta);
            box(local(s,side*(w-.335),y-.127),.365,.027,1.01,mat.tubeCool,theta);
            const guard=(ss,yy)=>p(ss,side*(hallWidth(ss)-.61),floor(s)+yy);
            for(const off of [-1.18,-.38,.4,1.18]){
              const at=s+off;
              tube(guard(at,y+.1),guard(at,y+.93),.024,mat.meshPost);
              if(off<1.16){
                for(const ey of [.42,.69,.93])tube(guard(at,y+ey),guard(at+.80,y+ey),.012,mat.meshPost);
              }
            }
          }
        }
      }
    }

    function makeDeck(start){
      const s=start?0:limit,y=floor(s),axis=axes(s),zSign=start?1:-1;
      const near=start?lowBay+.006:highBay-.006;
      const span=10.7,width=hallWidth(near),roofY=y+(start?3.32:3.06);
      const deckMat=park?mat.paver:mat.floor;
      const endP=(X,h,Z)=>V(axis.x+X,y+h,-s+Z*zSign);
      const worldQuad=(m,points,uv='floor',shade=1)=>{
        quad(m,points,points.map(v=>uv==='floor'?[v.x,v.z]:[v.x,v.y]),[shade,shade*.97,shade,shade*.94]);
      };
      // A crosswise slice of full-width platform ends in a tactile edge;
      // the player never walks on the rail preview, even at full progress.
      worldQuad(deckMat,[p(near,-width,y),p(near,width,y),p(start?0:limit,span,y),p(start?0:limit,-span,y)]);
      worldQuad(deckMat,[endP(-span,0,0),endP(span,0,0),endP(span,0,3.39),endP(-span,0,3.39)]);
      worldQuad(mat.soot,[endP(-span,roofY-y,-2.35),endP(span,roofY-y,-2.35),endP(span,roofY-y,11.55),endP(-span,roofY-y,11.55)],'floor',.75);
      box(endP(0,-.162,3.36),span*2,.324,.25,mat.pale);
      worldQuad(mat.tactile,[endP(-span,.012,2.90),endP(span,.012,2.90),endP(span,.012,3.36),endP(-span,.012,3.36)]);
      box(endP(0,-.86,5.10),span*2,.25,3.34,mat.ballast);
      for(let i=0;i<39;i++){
        const x=-10.43+i*.55,shade=new T.Color().setScalar(.69+.29*noise(i,8));
        box(endP(x,-.665,5.12),.192,.114,2.15,mat.sleeper,0,shade);
        for(const q of [-.74,.74])box(endP(x,-.58,5.12+q),.124,.042,.28,mat.blackSteel);
      }
      for(const q of [-.74,.74]){
        box(endP(0,-.530,5.12+q),21.4,.089,.09,mat.blackSteel);
        box(endP(0,-.475,5.12+q),21.4,.028,.072,mat.metal);
      }
      box(endP(0,-.37,6.33),21.4,.12,.12,mat.dull);
      worldQuad(deckMat,[endP(-span,0,6.84),endP(span,0,6.84),endP(span,0,9.41),endP(-span,0,9.41)],'floor',.76);
      box(endP(0,-.148,6.87),span*2,.30,.30,mat.pale);
      worldQuad(mat.tactile,[endP(-span,.013,6.85),endP(span,.013,6.85),endP(span,.013,7.26),endP(-span,.013,7.26)],'floor',.82);
      const wallMaterial=park?(start?a.line:b.line)==='Red'?mat.redDark:mat.blackTile:mat.offWhite;
      worldQuad(wallMaterial,[endP(-span,-.11,9.43),endP(span,-.11,9.43),endP(span,2.31,9.43),endP(-span,2.31,9.43)],'wall',.73);
      worldQuad(mat.paint,[endP(-span,2.31,9.44),endP(span,2.31,9.44),endP(span,roofY-y,9.44),endP(-span,roofY-y,9.44)],'wall',.84);
      for(const side of [-1,1]){
        const sideX=span*side;
        const endWall=[endP(sideX,-1.02,-2.67),endP(sideX,-1.02,10.1),endP(sideX,roofY-y,10.1),endP(sideX,roofY-y,-2.67)];
        quad(mat.soot,endWall,endWall.map(v=>[v.z,v.y]),[.15,.16,.18,.20]);
        // Lateral background wings screen the junction between the transverse
        // platform and the narrower corridor, not the central aisle.
        const insideX=side*(width+.12),wing=[endP(insideX,-.06,-(start?lowBay:limit-highBay)),endP(sideX,-.06,-(start?lowBay:limit-highBay)),endP(sideX,roofY-y,-(start?lowBay:limit-highBay)),endP(insideX,roofY-y,-(start?lowBay:limit-highBay))];
        quad(mat.paint,wing,wing.map(v=>[v.x,v.y]),[.68,.68,.79,.84]);
        for(const x of [2.58,5.16,7.74,10.32]){
          const x1=side*x;
          for(const z of [1.34,8.55]){
            box(endP(x1,(roofY-y)*.5,z),.49,roofY-y,.49,mat.paint);
            box(endP(x1,.89,z),.523,1.79,.524,park?mat.cladding:mat.dull);
            box(endP(x1,.071,z),.566,.137,.566,mat.blackSteel);
            box(endP(x1,2.72,z),.63,.19,.63,mat.pale);
          }
        }
      }
      for(let x=-10.33;x<=10.4;x+=2.59){
        box(endP(x,roofY-y-.117,4.12),.27,.25,12.57,mat.pale);
        for(const z of [1.65,8.26]){
          box(endP(x+.17,roofY-y-.268,z),2.21,.082,.13,mat.dull);
          box(endP(x+.17,roofY-y-.318,z),2.12,.028,.105,mat.tubeCool);
        }
      }
      for(const z of [2.70,7.34,4.02]){
        box(endP(0,roofY-y-.20,z),21.15,.103,.19,z===4.02?mat.pipe:mat.dull);
        if(z!==4.02)box(endP(0,roofY-y-.271,z),21.10,.042,.135,mat.bulb);
      }
      for(const z of [1.72,7.96]){
        const light=new T.PointLight(0xf2f3e4,28,11,2);
        light.position.copy(endP(-.7,roofY-y-.51,z)); scene.add(light);
      }
      const routeSide=start?a:b,dir=start?Math.PI:0;
      signs.station({side:routeSide,pos:endP(.35,2.05,9.396).toArray(),yaw:dir,w:3.12});
      signs.station({side:routeSide,pos:endP(-4.48,1.98,9.39).toArray(),yaw:dir,w:2.85});
      signs.direction({side:routeSide,pos:endP(.20,2.32,1.65).toArray(),yaw:dir,arrowDir:start?'right':'left'});
      if(park&&routeSide.line==='Green'){
        if(routeSide.west){
          signs.branchGrid({pos:endP(3.0,1.49,.62).toArray(),yaw:dir,active:routeSide.branch});
          signs.track({pos:endP(-2.89,2.34,1.42).toArray(),yaw:dir,branch:routeSide.branch});
        }
        // Off-axis platform details. The elevator is set behind the columns,
        // independent of the player's stair route and never used as a door.
        const elevatorX=-4.80,elevatorZ=.22;
        box(endP(elevatorX,1.16,elevatorZ),1.99,2.32,.51,mat.cladding);
        box(endP(elevatorX,1.03,elevatorZ+.263),1.66,2.01,.024,mat.dull);
        for(const k of [-1,1]){
          box(endP(elevatorX+k*.395,1.031,elevatorZ+.283),.777,1.96,.020,mat.cladding);
          box(endP(elevatorX+k*.204,1.377,elevatorZ+.301),.076,.48,.013,mat.glass);
        }
        box(endP(elevatorX-.928,.927,elevatorZ+.275),.09,.262,.044,mat.dull);
        orb(endP(elevatorX-.928,.944,elevatorZ+.305),.018,.018,.018,mat.littleLED);
        signs.elevator({pos:endP(elevatorX,2.21,elevatorZ+.291).toArray(),yaw:dir});
        for(const slat of [0,.095,.19,.285]){
          box(endP(3.88,.461,.63+slat),2.33,.046,.072,mat.bench);
        }
        for(const xx of [2.94,4.80]){
          box(endP(xx,.226,.78),.089,.444,.292,mat.blackSteel);
          box(endP(xx,.031,.78),.164,.059,.394,mat.dull);
        }
      }
      for(const off of [-.91,.91])tube(endP(off+.20,2.55,1.65),endP(off+.20,roofY-y-.17,1.65),.013,mat.dull);
      const lightSignal=endP(-9.05,1.10,5.79);
      box(lightSignal,.21,.55,.18,mat.blackSteel);
      orb(lightSignal.clone().add(V(0,.14,-zSign*.098)),.058,.058,.019,mat.signalRed);
      tube(endP(-9.05,-.51,5.78),lightSignal,.028,mat.blackSteel);
    }
    if(!connection){makeDeck(true);makeDeck(false)}

    // Wayfinding is scene geometry, not a screen overlay. Signs on both sides
    // of the route are close enough to read before the next corner.
    const place=(s)=>Math.max(lowSeam+.95,Math.min(highSeam-.95,s));
    const forwardFits=path.change?k0-.84:k0-1.3,backwardFits=path.change?k3+.68:k3+1.3;
    let leading=place(forwardFits),trailing=place(backwardFits);
    if(Math.abs(trailing-leading)<.29){
      leading=place((lowSeam+highSeam)*.5-.48);trailing=place((lowSeam+highSeam)*.5+.48);
    }
    const climbArrow=s=>{
      const first=path.flights.find(f=>f.end>s+.22);
      return first&&first.risers<0?'down':'up';
    };
    // A single two-sided enamel panel on short landings. The black backs
    // of separate forward and return boards used to mask the far platform.
    const boards=trailing-leading<8.2?[(leading+trailing)*.5]:[leading,trailing];
    for(const s of boards.filter(s=>awayFromSeam(s,.82))){
      const h=Math.min(2.343,headroom(s)-.245);
      const forward=signPos(s-.026,0,h),backward=signPos(s+.026,0,h);
      backward[1]=forward[1];
      signs.direction({side:b,pos:forward,yaw:yaw(s),arrowDir:climbArrow(s)});
      const prior=path.flights.findLast(f=>f.start<s-.22);
      signs.direction({side:a,pos:backward,yaw:yaw(s)+Math.PI,arrowDir:prior?.risers>0?'down':'up'});
      for(const x of [-1.035,1.035]){
        tube(local(s,x,h+.166),local(s,x,headroom(s)-.03),.013,mat.blackSteel);
      }
    }
    if(option.via&&highSeam-lowSeam>4){
      const s=place(arch.winterEdge?(arch.winterEdge.start+arch.winterEdge.end)*.5:k1+(k2-k1)*.46),edge=hallWidth(s)-.063;
      signs.link({pos:signPos(s,-edge,1.75),yaw:angle(s,-1),text:option.via});
      signs.link({pos:signPos(s,edge,1.75),yaw:angle(s,1),text:option.via});
      if(arch.kind==='winter'&&awayFromSeam(s+1.42,1.2)&&!path.stairAt(s+1.42)){
        const at=s+1.42;
        signs.direction({side:b,pos:signPos(at,0,2.283),yaw:yaw(at)});
        signs.direction({side:a,pos:signPos(at,0,2.282),yaw:yaw(at)+Math.PI});
      }
    }
    if(option.access==='fare-gate'&&awayFromSeam((k1+k2)*.5)){
      const s=(k1+k2)*.5;
      for(const sign of [-1,1]){
        const x=sign*Math.max(1.0,hallWidth(s)-.30);
        box(local(s,x,.468),.287,.925,1.18,mat.cladding,yaw(s));
        box(local(s-.403,x,.802),.213,.240,.411,mat.blackSteel,yaw(s));
        box(local(s-.602,x,.877),.121,.033,.028,mat.littleLED,yaw(s));
        box(local(s+.071,x,.94),.192,.028,.175,mat.dull,yaw(s));
      }
      signs.link({pos:signPos(s-.61,0,2.27),yaw:yaw(s),text:'Fare gates / Red Line'});
    }
    const branchK=k3+1.71;
    if(park&&highSeam-lowSeam>3&&(a.line==='Green'&&a.west||b.line==='Green'&&b.west)){
      const s=place(b.line==='Green'&&b.west?Math.min(highBay-.34,branchK):Math.max(lowBay+.39,k0-1.62));
      signs.branchGrid({pos:signPos(s,hallWidth(s)-.079,1.53),yaw:angle(s,1),active:b.line==='Green'?b.branch:a.branch});
    }
    const mapAt=place(k1+1.35);
    if(park&&awayFromSeam(mapAt,1.12))signs.map({pos:signPos(mapAt,-hallWidth(mapAt)+.076,1.54),yaw:angle(mapAt,-1)});
    const notice=place(k3+.46);
    if(awayFromSeam(notice,.80))signs.placard({type:'watch',pos:signPos(notice,-hallWidth(notice)+.05,1.23),yaw:angle(notice,-1)});
    if(path.change&&awayFromSeam(k0-.41,.80)){
      signs.placard({type:'watch',pos:signPos(k0-.41,hallWidth(k0-.41)-.05,1.22),yaw:angle(k0-.41,1)});
    }

    function utility(s,side){
      const w=hallWidth(s),th=angle(s,side),x=side*(w-.062);
      box(local(s,x,1.095),.196,.446,.118,mat.dull,th);
      box(local(s,side*(w-.133),1.09),.145,.379,.051,mat.blackSteel,th);
      for(let i=0;i<9;i++)box(local(s,side*(w-.163),1.189+i*.017),.108,.004,.009,mat.dull,th);
      orb(local(s,side*(w-.171),1.035),.010,.010,.010,mat.littleLED);
      orb(local(s,side*(w-.172),.978),.016,.016,.016,mat.vermilion);
      tube(local(s,x,1.31),local(s+.08,x,headroom(s)-.15),.011,mat.dull);
      signs.placard({type:'help',pos:signPos(s,side*(w-.029),1.548),yaw:th});
    }
    if(awayFromSeam(place((k1+k2)*.5)))utility(place((k1+k2)*.5),1);
    const vent=place(Math.min(highBay-.33,k3+1.87)),w=hallWidth(vent),ang=angle(vent,-1);
    if(awayFromSeam(vent)){
      box(local(vent,-w+.025,2.047),.59,.311,.092,mat.dull,ang);
      box(local(vent,-w+.078,2.046),.545,.268,.035,mat.blackSteel,ang);
      for(let i=0;i<11;i++)box(local(vent,-w+.100,1.921+i*.024),.523,.011,.017,mat.dull,ang);
    }
    const boxS=place(lowBay+1.07),boxW=hallWidth(boxS);
    if(awayFromSeam(boxS)){
      box(local(boxS,boxW-.063,2.13),.48,.49,.119,mat.cladding,angle(boxS,1));
      for(const i of [-1,1])tube(local(boxS+i*.15,boxW-.047,2.37),local(boxS+i*.19,boxW-.063,headroom(boxS)-.13),.020,mat.dull);

    }
    const d1=k1+Math.min((k2-k1)*.19,.98);
    const d2=k1+(k2-k1)*.82;
    for(const [i,s,t] of [[1,d1,-.59],[2,d2,.63],[3,k3+.67,-.79],[4,k0-1.2,.36]]){
      if(path.stairAt(s)||!awayFromSeam(s,.31))continue;
      const root=local(s,t,.002),turn=yaw(s)+.17*(i%2?1:-1);
      box(root,.38,.004,.269,mat.dull,turn);
      for(let j=0;j<13;j++)box(local(s+(j-6)*.018,t,.006),.326,.007,.006,mat.black,turn);
      box(local(s+.027,t+.014,.007),.038,.006,.014,mat.nosing,turn);
    }
    for(let i=0;i<(quality==='low'?27:59);i++){
      const s=blend(lowBay+.13,highBay-.13,noise(i,11)),side=i%2?1:-1;
      if(path.stairAt(s)||!awayFromSeam(s,.12))continue;
      const xr=side*(hallWidth(s)-.045-noise(i,12)*.59),rt=yaw(s)+noise(i,13)*2;
      const lp=local(s,xr,.005+noise(i,16)*.002);
      const scale=.021+noise(i,15)*.042;
      box(lp,scale,.004,.67*scale,mat.step,rt,new T.Color().setScalar(1.09+noise(i,9)*.24));
    }

  }

  // Cut right through each portal. Both views use the same aperture;
  // the platform beyond is the running rail scene, never a static train.
  if(connection&&!path.span&&!path.apron)for(const [s,q,dir]of [[lowSeam,connection.start,1],[highSeam,connection.end,-1]]){
    if(!q)continue;
    const h=q.height,w=q.width*.5,width=hallWidth(s),span=Math.max(0,width-w);
    const cap=headroom(s),theta=yaw(s);
    const open=!!q.run&&(dir>0?lowSeam>0:highSeam<limit);
    const fillFor=(d)=>arch?.layers(Math.max(.01,Math.min(limit-.01,s)),d).at(-1)?.[1]??mat.offWhite;
    // The structural skin meets the opening, without another metal jamb
    // in the stair throat. For old wall-integrated mouths keep the reveal.
    if(!path.surface&&cap>h+.035){
      box(local(s,0,(cap+h)*.5),width*2+.06,cap-h+.04,.038,mat.paint,theta);
    }
    for(const d of [-1,1]){
      if(!path.surface&&span>.015){
        box(local(s,(width+w)*.5*d,h*.5),span,h,.047,open?fillFor(d):mat.offWhite,theta);
        if(!open){
          box(local(s+.023*dir,(width+w)*.5*d,.139),span,.278,.04,mat.blackTile,theta);
          box(local(s+.024*dir,(width+w)*.5*d,1.728),span,.29,.042,park?mat.redDark:mat.paint,theta);
        }
      }
      if(!open){
        box(local(s+.036*dir,(w+.049)*d,h*.5),.098,h,.118,mat.metal,theta);
        box(local(s+.103*dir,(w+.037)*d,h*.5),.032,h,.02,mat.dull,theta);
        tube(local(s+.103*dir,d*(w+.04),.72),local(s+.26*dir,d*(w+.12),.905),.021,mat.metal);
      }
    }
    if(!open){
      box(local(s+.03*dir,0,h+.041),w*2+.195,.082,.126,mat.dull,theta);
      box(local(s+.147*dir,0,h+.106),w*1.72,.051,.041,mat.pale,theta);
    }
  }
  // Material buckets turn the architecture and small repeated details into
  // a compact static draw list. All scene allocations are per passage.
  for(const [m,q] of shell){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(q.position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(q.color,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(q.uv,2));
    g.setAttribute('normal',new T.Float32BufferAttribute(q.normal,3));g.computeBoundingSphere();geos.add(g);
    scene.add(new T.Mesh(g,m));
  }
  for(const [geometry,mats] of instanced)for(const [m,list] of mats){
    const mesh=new T.InstancedMesh(geometry,m,list.length);
    list.forEach((item,i)=>{mesh.setMatrixAt(i,item.matrix);if(item.color)mesh.setColorAt(i,item.color);});
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();scene.add(mesh);
  }
  shell.clear();instanced.clear();
  const crowd=createInterchangeCrowd({scene,path,quality,reduced:reduced||!!path.span||option.access==='fare-gate'});
  const matrix=new T.Matrix4(),center=V(),look=V();
  function pose(progress=0,side=0){
    const s=path.at(progress),x=clamp(Number.isFinite(side)?side:0,-.65,.65);
    const ax=axes(s),gazeS=Math.min(s+2.15,limit+.23);
    const position=p(s,x,path.eye(s));
    center.copy(position);
    const forward=axes(gazeS);
    const dx=(forward.x-ax.x)/Math.max(.05,gazeS-s);
    const dy=(floor(gazeS)-floor(s))/Math.max(.05,gazeS-s);
    const turn=connection?clamp(Math.min(s,limit-s)/1.25):1;
    look.set(center.x+dx*turn,center.y+(dy*.23+.015)*turn-.052,center.z-1);
    matrix.lookAt(center,look,UP);
    return {position,quaternion:new T.Quaternion().setFromRotationMatrix(matrix)};
  }
  let disposed=false;
  return {scene,path,length:path.length,exposure:path.span?1.21:1,pose,people:crowd.people,update:crowd.update,dispose(){
    if(disposed)return;disposed=true;crowd.dispose();
    scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    for(const g of geos)g.dispose();
    for(const m of materials)m.dispose();
    for(const t of textures)t.dispose();
    geos.clear();materials.clear();textures.clear();
    externalCleanup?.();externalCleanup=null;
    scene.environment=null;scene.clear();
  }};
}
