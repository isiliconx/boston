import * as T from 'three';
import {createTrees} from './city-trees.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const rnd=(i,j=1)=>{const k=Math.sin(i*12.9898+j*42.8323)*7538.55;return k-Math.floor(k);};

/** Open-air station walkway, fully separated from running rails. */
export function buildSurfaceHall({scene,path,kit,geos,signs,box,orb,tube,quad,p,local,yaw}){
  const {mat,standard}=kit,{a,b,limit,axes}=path;
  scene.name=b.station+' surface transfer walkway';
  scene.background=new T.Color(0x9fb1bf);
  scene.fog=new T.FogExp2(0xb0bfc7,.022);
  const skyGeo=new T.SphereGeometry(92,24,16);geos.add(skyGeo);
  const skyMaterial=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{haze:{value:new T.Color(0xc5cfd1)},zenith:{value:new T.Color(0x637e9f)}},
    vertexShader:'varying vec3 skyDir; void main(){skyDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 skyDir; uniform vec3 haze,zenith;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec3 d=normalize(skyDir);
        float y=max(d.y,0.);
        vec2 p=d.xz/max(.19,y+.21)*2.4;
        float cloud=smoothstep(.52,.77,n(p)*.56+n(p*2.34)*.26+n(p*4.4)*.11+n(p*7.7)*.07);
        vec3 c=mix(haze,zenith,pow(y,.61));
        c=mix(c,vec3(.79,.79,.76),cloud*smoothstep(.02,.29,y)*.31);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  kit.materials.add(skyMaterial);
  const sky=new T.Mesh(skyGeo,skyMaterial);sky.position.z=-limit*.54;sky.renderOrder=-100;
  scene.add(sky);
  scene.environmentIntensity=.19;
  const daylight=new T.DirectionalLight(0xffeed0,2.40);
  daylight.position.set(-8,14,8);scene.add(daylight);
  const cement=standard({color:0x958f82,roughness:.89}), old=standard({color:0x6e665b,roughness:.96}),
    brick=standard({color:0x91715d,roughness:.92}), sidewalk=mat.step, asphalt=mat.soot, soil=standard({color:0x554939,roughness:1}),
    treeBark=standard({color:0x524a3f,roughness:.92}), forest=[0x4e6046,0x626f46,0x536044,0x68784e,0x395c48].map(color=>standard({color,roughness:1})),
    windowFrame=standard({color:0x574e46,roughness:.54}), eyeGlass=standard({color:0x82979b,roughness:.28,metalness:.28}),
    canopy=standard({color:0x253b37,roughness:.66,metalness:.21});
  const UV=(v)=>[v.x,-v.z];
  function pavement(m,points,shades=[1,1,1,1]){quad(m,points,points.map(UV),shades);}
  const xOff=(s)=>2.12+.14*Math.cos(s*.22),span=limit+28;
  pavement(asphalt,[V(-85,-.49,38),V(85,-.49,38),V(85,-.49,-97),V(-85,-.49,-97)],[.90,.83,.80,.87]);
  for(let s=-4;s<limit+6;s+=.38){
    const e=s+.38,fW=xOff(s),eW=xOff(e),points=[p(s,-fW,.005),p(s,fW,.005),p(e,eW,.005),p(e,-eW,.005)];
    const sw=(s,x)=>Math.max(.72,1-.06*Math.cos(s*.56)**2-Math.max(0,Math.abs(x)-1.4)*.16);
    pavement(sidewalk,points,[sw(s,fW),sw(s,-fW),sw(e,-eW),sw(e,eW)]);
    for(const side of [-1,1]){
      const pp=[p(s,side*(fW-.09),.017),p(e,side*(eW-.09),.017),p(e,side*(eW+.22),.017),p(s,side*(fW+.22),.017)];
      pavement(mat.floor,pp,[.75,.77,.74,.73]);
    }
  }
  for(let s=-4;s<limit+6;s+=1.48){
    box(local(s,0,.009),2*xOff(s)-.55,.009,.014,mat.runner,yaw(s),new T.Color().setScalar(.95+rnd(s)*.19));
  }
  // Continuous green-painted rail and welded vertical steel infill. The
  // connected route leads to the platform entrance before any yellow edge.
  for(let s=-4;s<limit+6;s+=.174){
    const r=-1,z=xOff(s);
    tube(local(s,r*(z-.048),.263),local(s,r*(z-.048),1.020),.0121,canopy);
  }
  for(let s=-4;s<limit+6;s+=.61){
    for(const y of [.255,1.057]){
      const s2=s+.612,t1=local(s,-xOff(s)+.03,y),t2=local(s2,-xOff(s2)+.03,y);
      tube(t1,t2,y>1?.028:.017,canopy);
    }
  }
  for(let s=-4;s<limit+6;s+=1.17){
    const x=-xOff(s)+.007;
    box(local(s,x,.56),.064,1.102,.064,canopy,yaw(s));
    box(local(s,x,.023),.148,.046,.148,cement,yaw(s));
    box(local(s,x,1.114),.078,.025,.075,canopy,yaw(s));
  }
  // Afternoon light and support pole silhouettes are softly baked in
  // addition to the sun, irrespective of global renderer shadow settings.
  for(let s=0;s<limit+5;s+=1.17){
    const x=-xOff(s)+.05;
    const pts=[local(s-.068,x,.008),local(s+.018,x,.008),local(s+.83,x+.76,.008),local(s+.73,x+.76,.008)];
    quad(mat.contact,pts,[[0,0],[0,1],[1,1],[1,0]]);
  }
  for(let s=-5;s<limit+8;s+=1.36){
    const s2=s+1.367,w=xOff(s)+.18,w2=xOff(s2)+.18,h=.58+.05*Math.sin(s*.18);
    const pts=[p(s,w,-.08),p(s2,w2,-.08),p(s2,w2,h),p(s,w,h)];
    quad(mat.paint,pts,pts.map(v=>[-v.z,v.y]),[.71,.71,.89,.90]);
    const mid=(s+s2)*.5;
    box(local(mid,xOff(mid)+.282,h+.026),.267,.083,1.373,cement,yaw(mid));
    box(local(mid,xOff(mid)+1.43,h+.01),2.21,.095,1.39,soil,yaw(mid));
  }
  for(let s=-3;s<limit+8;s+=2.71){
    for(let i=0;i<6;i++){
      const x=xOff(s)+.57+rnd(i,s)*1.10,ss=s+(rnd(i+.7,s)-.5)*1.2;
      const r=.17+rnd(i+1.1,s)*.18;
      for(let j=0;j<5;j++){
        const rr=r*(.53+rnd(i+j,s)*.30);
        orb(local(ss+(rnd(j+1,i)-.5)*r*.85,x+(rnd(j,i)-.5)*r,.53+r*(.77+.40*rnd(j,s))),rr*1.42,rr*.72,rr,forest[(i+j)%forest.length]);
      }
    }
  }
  // Track view to the left only, grade-separated by the fixed path fence.
  for(const gx of [-7.7,-4.72]){
    box(V(gx,-.34,-limit*.48),1.99,.25,span-1,mat.ballast);
    for(let s=-6;s<limit+17;s+=.54){
      box(V(gx,-.190,-s),1.99,.077,.166,mat.sleeper);
      for(const x of [-.721,.721])box(V(gx+x,-.141,-s),.236,.024,.120,mat.blackSteel);
    }
    for(const x of [-.721,.721]){
      box(V(gx+x,-.128,-limit*.48),.074,.091,span-1,mat.blackSteel);
      box(V(gx+x,-.073,-limit*.48),.068,.021,span-1,mat.metal);
      tube(V(gx+x,4.2,5),V(gx+x,4.2,-limit-14),.01,mat.cable);
    }
  }
  const shades=[-.009,.003,.012,0];
  for(let s=-7;s<limit+11;s+=4.46){
    tube(V(-9.8,-.21,-s),V(-9.8,5.9,-s),.064,mat.dull);
    tube(V(-9.8,5.55,-s),V(-3.35,4.82,-s-.13),.025,mat.blackSteel);
    tube(V(-9.8,5.12,-s),V(-6.26,4.86,-s),.026,mat.dull);
    for(let i=0;i<4;i++){
      const x=[-8.42,-6.98,-5.44,-4.0][i];
      tube(V(x,4.2,-s+shades[i]),V(x,4.95,-s),.012,mat.dull);
    }
  }
  pavement(mat.paver,[V(-12.68,.015,5),V(-8.89,.015,5),V(-8.89,.015,-limit-14),V(-12.68,.015,-limit-14)],[.84,.87,.76,.80]);
  pavement(mat.tactile,[V(-9.325,.019,5),V(-8.89,.019,5),V(-8.89,.019,-limit-14),V(-9.325,.019,-limit-14)],[.91,.89,.82,.86]);
  const shelter1=limit-6.40,shelter2=limit+3.61,roof=(s)=>3.33+.19*Math.sin((s-shelter1)*.13);
  for(const side of [-1,1]){
    for(let s=shelter1+.32;s<shelter2;s+=2.95){
      const x=1.815*side;
      box(local(s,x,roof(s)/2),.119,roof(s),.117,canopy,yaw(s));
      box(local(s,x,.15),.189,.292,.183,cement,yaw(s));
      tube(local(s,x,2.54),local(s,x*.6,3.16),.026,canopy);
    }
  }
  for(let s=shelter1;s<shelter2;s+=.65){
    const y=roof(s);
    box(local(s,0,y),4.32,.105,.664,canopy,yaw(s));
    box(local(s,0,y-.061),4.14,.034,.063,mat.dull,yaw(s));
    for(const side of [-1,1])box(local(s,side*2.16,y-.055),.08,.262,.667,canopy,yaw(s));
  }
  for(let s=shelter1+1.1;s<shelter2;s+=3.46){
    box(local(s,.25,3.17),1.46,.064,.123,mat.dull,yaw(s));
    box(local(s,.25,3.123),1.38,.031,.091,mat.bulb,yaw(s));
  }
  for(const s of [-.85,limit-2.33]){
    const isFrom=s<0,choice=isFrom?a:b;
    signs.station({side:choice,pos:local(s,1.41,2.27).toArray(),yaw:yaw(s)+(isFrom?Math.PI:0),w:2.37});
    if(!isFrom)signs.direction({side:choice,pos:local(s+.78,-.16,2.855).toArray(),yaw:yaw(s),arrowDir:'up'});
    else signs.direction({side:b,pos:local(2.4,0,2.32).toArray(),yaw:yaw(2.4),arrowDir:'up'});
    for(const x of (isFrom?[.29,2.51]:[.32,2.51]))box(local(s,x,1.055),.052,2.11,.059,canopy,yaw(s));
  }
  for(const x of [-1.12,1.12])box(local(2.4,x,1.292),.062,2.58,.063,canopy,yaw(2.4));
  for(const s of [8.35,limit-.25]){
    const x=1.61;
    for(const off of [-.19,0,.19]){
      box(local(s,x+off,.468),.12,.038,1.48,mat.bench,yaw(s));
      box(local(s,x+.245,.79+off*.43),.065,.083,1.48,mat.bench,yaw(s));
    }
    for(const off of [-.61,.61]){
      box(local(s+off,x,.23),.443,.438,.07,canopy,yaw(s));
      tube(local(s+off,x+.20,.29),local(s+off,x+.20,.89),.023,canopy);
    }
  }
  let trees=null;
  if(typeof document!=='undefined'){
    trees=createTrees();
    const planted=[];
    for(let i=0;i<10;i++){
      const s=-5+i*4.15,root=local(s,5.37+rnd(i,6)*2.21,.56),h=4.62+rnd(i,3)*2.20;
      planted.push([root.x,root.z,h,87845+i,.36,1.58+rnd(i,4)*.83]);
    }
    trees.add(scene,planted,'near');
  }else{
    for(let i=0;i<10;i++){
      const s=-5+i*4.15,x=5.72+rnd(i,6)*2.61,h=2.81+rnd(i,3)*2.20;
      const root=local(s,x,.54),top=local(s-.44,x+.19,h);tube(root,top,.09,treeBark);
      orb(top,1.36,1.03,1.28,forest[i%forest.length]);
    }
  }
  // Low-rise blocks, stepped parapets and recessed window frames are
  // context beyond the fenced right-of-way, not reachable scenery.
  for(let i=0;i<4;i++){
    const s=-8.35+i*10.54,x=11.87+rnd(i)*2.17,h=6.4+rnd(i,3)*3.4;
    box(V(x,h*.5,-s),6.12,h,8.82,brick);
    const f=V(x-3.067,0,0),facade=[V(f.x,0,-s+4.405),V(f.x,0,-s-4.405),V(f.x,h,-s-4.405),V(f.x,h,-s+4.405)];
    quad(mat.brick,facade,facade.map(v=>[v.z+1.26*i,v.y]),[.74,.74,.91,.96]);
    box(V(x,h,-s),6.35,.245,9.04,cement);
    box(V(x,h-.63,-s),6.31,.102,9.03,old);
    for(let floor=1;floor<=3;floor++)for(let w=0;w<4;w++){
      const z=-s-3.13+w*2.04,yy=1.12+floor*h*.224,xx=x-3.071;
      if(yy+.650>h-.79)continue;
      box(V(xx-.028,yy,z),.059,1.16,.944,windowFrame);
      box(V(xx-.067,yy+.035,z),.052,1.00,.772,eyeGlass);
      box(V(xx-.101,yy+.035,z),.031,1.04,.045,old);
      box(V(xx-.086,yy-.57,z),.165,.08,1.065,cement);
    }
  }
  for(let i=0;i<6;i++){
    const x=-21.0+rnd(i,6)*3.6,s=-2+i*11.5,h=5.0+rnd(i,5)*7.26;
    box(V(x,h*.5-.5,-s),6.7,h,9.0,brick);
    const xx=x+3.358,facade=[V(xx,-.5,-s-4.48),V(xx,-.5,-s+4.48),V(xx,h-.5,-s+4.48),V(xx,h-.5,-s-4.48)];
    quad(mat.brick,facade,facade.map(v=>[-v.z-.88*i,v.y]),[.68,.70,.88,.94]);
    box(V(x,h-.57,-s),7.0,.18,9.27,cement);
    for(let j=0;j<3;j++)for(let k=0;k<4;k++){
      const z=-s-3.15+k*2.09,y=1.64+j*h*.224,xx=x+3.38;
      box(V(xx,y,z),.078,1.07,1.02,windowFrame);
      box(V(xx+.069,y+.035,z),.032,.91,.877,eyeGlass);
      box(V(xx+.079,y-.60,z),.163,.074,1.11,cement);
    }
  }
  // An overpass beyond the transfer core locates the walk within the rail cut.
  const bridgeZ=-(limit+17.8);
  box(V(-1.07,4.57,bridgeZ),43.0,.78,4.13,cement);
  box(V(-1.07,5.21,bridgeZ+1.83),43.0,.54,.17,old);
  for(const x of [-13.82,2.34,11.4]){
    box(V(x,2.06,bridgeZ),.68,4.9,3.22,cement);
    box(V(x,3.88,bridgeZ),1.03,.51,3.87,old);
  }
  return ()=>trees?.dispose();
}
