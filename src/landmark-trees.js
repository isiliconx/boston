import * as T from 'three';
import {forestLayer,leafCluster} from './forest-appearance.js';

const tau=Math.PI*2;
const rng=s=>()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296;

// The outer branches are fine enough to let the sky through. Individual
// paired leaflets are drawn to one atlas; never billboard an entire tree.
function leafSpray(seed=2351){
 if(typeof document==='undefined')return null;
 const rand=rng(seed),canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const c=canvas.getContext('2d');
 function twig(x,y,theta,n,size){
  let a=x,b=y;
  for(let j=0;j<n;j++){
   theta+=(rand()-.5)*.59;
   let d=(.55+rand()*.85)*size;
   x+=Math.cos(theta)*d;y+=Math.sin(theta)*d;
   c.strokeStyle='#625642';c.lineWidth=Math.max(1,(n-j)*.55);
   c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke();
   if(n>5&&j>0)twig(x,y,theta+(j%2?-1:1)*(.42+rand()*.91),4,size*.45);
   for(let h=0;h<(n>4?7:12);h++){
    const t=theta+(rand()-.5)*4.72;
    const r=.4+rand()*1.07,l=18*r,L=11+rand()*20;
    c.save();c.translate(x+L*Math.cos(t),y+L*Math.sin(t));c.rotate(t);
    const lum=24+rand()*37+(1-y/512)*15;
    c.fillStyle='hsl('+(71+rand()*19)+' 32% '+lum+'%)';
    c.beginPath();c.moveTo(-l*.45,0);c.bezierCurveTo(-l*.17,-l*.42,l*.28,-l*.31,l*.76,0);c.bezierCurveTo(l*.2,l*.34,-l*.082,l*.29,-l*.45,0);c.fill();
    c.restore();
   }
   a=x;b=y;
  }
 }
 for(let i=0;i<9;i++)twig(255,282,i*tau/9-.51,8,21+rand()*6);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
}

// Elm bark has staggered furrows with cool shaded edges and warm raised
// chips. Use a deterministic small albedo/bump atlas on every taper.
function fissures(){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
 const g=canvas.getContext('2d'),rand=rng(1177),bytes=g.createImageData(256,512);
 for(let y=0;y<512;y++)for(let x=0;x<256;x++){
  const t=y*.024,v=x+.77*Math.sin(t+x*.09)+1.46*Math.sin(x*.372-t*.62)+2.32*Math.sin(t*.23);
  const tone=101+8*Math.cos(v*.22)+7*Math.cos(v*1.04+t*.16)+11*Math.sin(v*.469)+28*(rand()-.47);
  const i=(y*256+x)*4;
  bytes.data.set([tone*.973,tone*.936,tone*.86,255],i);
 }
 g.putImageData(bytes,0,0);
 for(let i=0;i<760;i++){
  const a=rand()*256,b=rand()*535-34,s=6+rand()*72;
  for(let j=0;j<2;j++){
   g.lineWidth=(j?.42:.93)+(j?.94:1.73)*rand();
   g.strokeStyle=j?'rgba(239,223,203,.26)':'rgba(25,26,24,.46)';
   g.beginPath();g.moveTo(a+j,b);
   for(let k=1;k<10;k++)g.lineTo(a+j+Math.sin(a*.37+k*.53)*1.92+Math.sin(a*.112+k*.34+b*.53)*2.1,b+s*k/10);
   g.stroke();
  }
 }
 const map=new T.CanvasTexture(canvas);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=4;return map;
}
// Smoothly tapered, buttressed trunks. Profile variants taper out into
// the canopy instead of ending at the first horizontal branching ring.
function lean(i,kind){
 return [i*(kind===1?.032:.058)+.009*Math.sin(4.2*i),i*.003+Math.sin(i*4.14)*(.019+kind*.006)];
}
function trunk(low,kind){
 const g=new T.BufferGeometry(),pos=[],uv=[],idx=[],rgba=[];
 const spec=low?[[-.012,1.61],[.038,1.04],[.271,.71],[.61,.37],[.84,.11]]:
  [[-.015,1.57],[.014,1.31],[.055,1.02],[.116,.963],[.226,.806],[.33,.66],[.43,.51],[.591,.35],[.744,.219],[.847,.102],[.879,.013]];
 const n=low?8:12;
 for(let b=0;b<spec.length;b++){
  const [y,r]=spec[b],[x,z]=lean(y,kind);
  for(let j=0;j<=n;j++){
   const a=j*tau/n,p=b*(n+1)+j;
   const root=Math.exp(-Math.max(0,y)*19.5)*.18*Math.sin(a*(4+kind)+.41*kind);
   const rad=r*(.99+root+.067*Math.sin(a*5+.59*b)+.020*Math.sin(a*3)-.034*Math.cos(a*2+b*.79));
   const lum=.49+.48*T.MathUtils.smoothstep(y,-.009,.107)+.06*Math.cos(a*3-.7);
   const k=.0171+kind*.0023;
   pos.push(k*rad*Math.sin(a)+x,y,k*rad*Math.cos(a)+z);
   uv.push(j/n,y*3.46);rgba.push(lum,lum,.97*lum);
   if(b&&j)idx.push(p-n-2,p-n-1,p,p-n-2,p,p-1);
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(rgba,3));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
const step=(a,b,t)=>a+(b-a)*t;
export function urbanPlanting({batch,held,quality}){
 let leaf,wood,twigs,photographic=false;
 const low=quality==='low',fine=quality==='high',clock={value:0},season={value:0},winter={value:0};
 const q=new T.Quaternion(),q2=new T.Quaternion(),a3=new T.Vector3(),v3=new T.Vector3(),
  n3=new T.Vector3(),up=new T.Vector3(0,1,0),k3=new T.Vector3(),m3=new T.Matrix4();
 function finish(){
  const photo=forestLayer('bark',{repeat:1}),scan=forestLayer('broadleaf');photographic=Boolean(scan);
  const map=photo??fissures(),normalMap=forestLayer('bark_normal',{color:false});
  wood=new T.MeshStandardMaterial({color:photo?0xaca698:0xd5c8b7,map,normalMap,bumpMap:normalMap?null:map,bumpScale:.038,normalScale:new T.Vector2(.72,.72),roughness:.97,vertexColors:true});
  // Main forks use the bark scan too, but darker because of section width.
  twigs=new T.MeshStandardMaterial({color:photo?0x918775:0x98836b,map:map?.clone()??null,roughness:.98});
  if(twigs.map){twigs.map.repeat.set(1,1.6);twigs.map.needsUpdate=true}
  const atlas=scan??leafSpray();
  if(atlas)atlas.anisotropy=6;
  leaf=new T.MeshStandardMaterial({map:atlas,color:photographic?0xe9edd0:0xc3cca4,alphaTest:photographic?(low?.26:.31):.37,side:T.DoubleSide,roughness:.91,alphaToCoverage:fine});
  leaf.shadowSide=T.DoubleSide;
  leaf.onBeforeCompile=shader=>{
   shader.uniforms.breeze=clock;shader.uniforms.districtSeason=season;shader.uniforms.districtWinter=winter;
   shader.vertexShader='uniform float breeze;varying vec3 foliagePhase;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 tpos=instanceMatrix[3].xyz;
    float d=clamp(.25+position.y,0.,1.);
    foliagePhase=vec3(.5+.5*sin(dot(tpos,vec3(.27,.12,.19))),d,.5+.5*sin(dot(tpos,vec3(1.16,.57,1.06))));
    float wind=sin(breeze*.866+tpos.x*.085+tpos.z*.132);
    transformed.z+=d*d*(.026*wind+.017*sin(breeze*1.94+tpos.y*.56));
    transformed.x+=d*.018*sin(breeze*1.15+tpos.x*.33+tpos.z*.113);
   `);
   shader.fragmentShader='uniform float districtSeason;uniform float districtWinter;varying vec3 foliagePhase;\n'+shader.fragmentShader
    .replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if (foliagePhase.z < districtWinter*.92) discard;
    `)
    .replace('#include <map_fragment>',`
      #include <map_fragment>
      float f=foliagePhase.x;
      float autumn=smoothstep(f*.47,.62+f*.38,districtSeason);
      vec3 summer=mix(vec3(.84,.91,.89),vec3(1.06,1.025,.87),f);
      vec3 shade=mix(summer,mix(vec3(1.58,.82,.46),vec3(1.38,1.26,.47),f),autumn);
      diffuseColor.rgb*=shade*(.70+.31*foliagePhase.y+.14*foliagePhase.z);
      // Limited transmission preserves dark gaps. It is not a glow layer:
      // only the underside gets a little extra scattered green.
      totalEmissiveRadiance+=diffuseColor.rgb*(.046+(!gl_FrontFacing?.092:.023))*(.66+foliagePhase.z*.34);
    `);
  };
 }
 function tree(x,y,z,h=9,seed=0){
  if(!leaf)finish();
  const r=rng((Math.round(x*100)+Math.round(z*217)+Math.round(h*521)+Math.round((+seed||0)*173))|0);
  const yaw=r()*tau,kind=r()<.6?0:1,c=Math.cos(yaw),s=Math.sin(yaw);
  const center=i=>{const [u,v]=lean(i,kind);return [x+h*(c*u+s*v),y+i*h,z+h*(c*v-s*u)]};
  const trunkScale=h*(.85+r()*.34);
  batch(held('district-live-trunk/'+kind,()=>trunk(low,kind)),wood,x,y,z,trunkScale,h,trunkScale,yaw);
  const limb=(a,b,rad,small=false)=>{
   a3.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
   const len=a3.length();if(len<.012||rad<.0015)return;
   q.setFromUnitVectors(up,a3.divideScalar(len));
   const g=held('district-live-limb/'+small,()=>new T.CylinderGeometry(small?.30:.68,1,1,small?4:6,1,true));
   batch(g,twigs,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,rad,len+rad*.28,rad,q);
  };
  const spray=(a,b,len,rotAround,variant,width=1)=>{
   v3.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();n3.crossVectors(v3,up).normalize();
   if(n3.lengthSq()<.03)n3.set(1,0,0);
   k3.crossVectors(n3,v3).normalize();
   m3.makeBasis(n3,v3,k3);q2.setFromRotationMatrix(m3);
   q.setFromAxisAngle(up,rotAround);q2.multiply(q);
   const g=photographic?held('district-live-spray/'+variant,()=>leafCluster(variant,fine)):held('district-faux-spray',()=>new T.PlaneGeometry(1,1));
   batch(g,leaf,step(a[0],b[0],.51),step(a[1],b[1],.51),step(a[2],b[2],.51),len*width,len*.996,len,q2);
  };
  const radius=h*(kind===1?.306:.289)*(.82+r()*.39),crown=low?5:kind===0?7:7;
  for(let j=0;j<crown;j++){
   const t=yaw+j*2.399963+(r()-.5)*.59;
   const a=center(.279+j/crown*.429+(r()-.5)*.054),reach=radius*(.71+r()*.37)*(1-j/crown*.26);
   const rise=h*(.174+r()*.115)*(1.06-j/crown*.33);
   const b=[a[0]+Math.cos(t)*reach,a[1]+rise,a[2]+Math.sin(t)*reach];
   const elbow=[step(a[0],b[0],.40)-Math.sin(t)*h*.023,a[1]+rise*.49,step(a[2],b[2],.40)+Math.cos(t)*h*.023];
   const rad=h*(.0090-j/crown*.0034)*(.88+r()*.35);
   limb(a,elbow,rad);limb(elbow,b,rad*.67);
   const wings=low?2:3;
   for(let n=0;n<wings;n++){
    const f=.43+n*.196,root=[step(elbow[0],b[0],f),step(elbow[1],b[1],f),step(elbow[2],b[2],f)];
    const side=n%2?1:-1,ang=t+side*(.36+r()*.96);
    const qL=radius*(.53+r()*.58)*(1-n*.092),top=h*(.059+r()*.115);
    const fork=[root[0]+Math.cos(ang)*qL,root[1]+top,root[2]+Math.sin(ang)*qL];
    const joint=[step(root[0],fork[0],.51),step(root[1],fork[1],.65),step(root[2],fork[2],.51)];
    if(fine){limb(root,joint,rad*.42,true);limb(joint,fork,rad*.25,true)}
    else if(!low)limb(root,fork,rad*.36,true);
    for(let i=0;i<(low?2:fine?4:3);i++){
     const po=(i+.22)/3.8,T=ang+(i-1)*.471+(r()-.5)*.615;
     const start=[step(joint[0],fork[0],po),step(joint[1],fork[1],po)+(r()-.5)*h*.039,step(joint[2],fork[2],po)];
     const L=h*(.133+r()*.092)*(low?1.16:1);
     const upturn=(r()-.49)*h*.063+(i===1?h*.027:0);
     const tip=[start[0]+Math.cos(T)*L,start[1]+upturn,start[2]+Math.sin(T)*L];
     spray(start,tip,L*(photographic?1.23:1.43),r()*tau,(kind*2+(i+j+n)%2),.79+r()*.36);
    }
   }
  }
  // A few outward top sprays interrupt the old flat crown-level band.
  for(let j=0;j<(low?2:4);j++){
   const a=center(.714+j*.035),t=yaw+j*2.39996,L=h*(.161+r()*.057),v=h*(.064+r()*.068);
   const b=[a[0]+Math.cos(t)*L,a[1]+v,a[2]+Math.sin(t)*L];
   if(!low)limb(a,b,h*.00298,true);
   spray(a,b,L*1.14,r()*tau,kind*2+j%2,.96);
  }
 }
 function update(ordinal=211,time=0){
  season.value=T.MathUtils.smoothstep(ordinal,236,309);
  winter.value=Math.max(1-T.MathUtils.smoothstep(ordinal,84,137),T.MathUtils.smoothstep(ordinal,289,330));
  clock.value=time;
 }
 return {tree,update};
}
