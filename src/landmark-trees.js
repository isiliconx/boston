import * as T from 'three';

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
function trunk(low){
 const g=new T.BufferGeometry(),pos=[],uv=[],idx=[],rgba=[];
 const spec=low?[[-.016,1.73],[.04,1.03],[.211,.91],[.448,.34]]:
   [[-.021,1.81],[.012,1.297],[.047,1.087],[.105,.984],[.192,.911],[.315,.692],[.484,.29]];
 const n=low?8:11;
 for(let b=0;b<spec.length;b++){
  const [y,r]=spec[b];
  for(let j=0;j<=n;j++){
   const a=j*tau/n,p=b*(n+1)+j;
   const rad=r*(.991+.08*Math.sin(a*5+.21*b)+.065*Math.sin(a*3)-.055*Math.cos(a*2+b*.79));
   const lum=.6+.38*Math.min(1,b/2)+.1*Math.sin(a*3);
   pos.push(.0164*rad*Math.sin(a)+y*.033+.003*Math.sin(23*y),y,.0164*rad*Math.cos(a)+.002*Math.cos(16*y)-.023*y);
   uv.push(j/n,y*3.84);rgba.push(lum,lum,lum);
   if(b&&j)idx.push(p-n-2,p-n-1,p,p-n-2,p,p-1);
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(rgba,3));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
export function urbanPlanting({batch,held,rod,quality}){
 let leaf,wood;
 const dark=new T.Color(0x655236),bark=new T.Color(0x494335),gold=new T.Color(0xd3853b);
 const green=new T.Color(0xb1bd87),brown=new T.Color(0xd9954c);
 const seasonal={value:new T.Color(1,1,1)},clock={value:0};
 const low=quality==='low',fine=quality==='high';
 function tree(x,y,z,height=9,seed=0){
  if(!leaf){
   const map=fissures();
   wood=new T.MeshStandardMaterial({color:0xe0d5be,map,bumpMap:map,bumpScale:.022,roughness:.93,vertexColors:true});
   leaf=new T.MeshStandardMaterial({map:leafSpray(),color:0xa5ba78,alphaTest:.43,side:T.DoubleSide,roughness:.89});
   leaf.shadowSide=T.DoubleSide;
   // Additive screen-space shimmer is particularly distracting in foliage.
   // Sway the ends of branches instead, in world space before projection.
   leaf.onBeforeCompile=shader=>{
    shader.uniforms.breeze=clock;
    shader.fragmentShader='varying vec2 leafWarmth;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     diffuseColor.rgb*=mix(vec3(.75,.915,.85),vec3(1.35,1.085,1.09),leafWarmth.x)*(.77+.26*leafWarmth.y);
     totalEmissiveRadiance+=diffuseColor.rgb*(.064+.092*leafWarmth.y);
    `);
    shader.vertexShader='uniform float breeze;varying vec2 leafWarmth;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 tpos=instanceMatrix[3].xyz;
     leafWarmth=vec2(.46+.4*sin(tpos.x*.47+tpos.y*.08+tpos.z*.12),.39+uv.y*.8);
     transformed.x+=.019*(.62+position.y)*sin(breeze*.84+tpos.x*.73+tpos.z*.42);
     transformed.z+=.016*position.y*sin(breeze*1.29+tpos.z*.51+tpos.y);
    `);
   };
  }
  const g=held('street-leaf',()=>new T.PlaneGeometry(1,1)),e=new T.Euler(),q=new T.Quaternion();
  const random=rng((Math.round(x*100)+Math.round(z*217)+Math.round(height*521)+Math.round((+seed||0)*173))|0);
  const h=height,yaw=random()*tau,ct=Math.cos(yaw),st=Math.sin(yaw);
  const base=i=>{
   const u=h*(i*.033+.003*Math.sin(23*i)),v=h*(.002*Math.cos(16*i)-.023*i);
   return [x+u*ct+v*st,y+i*h,z+v*ct-u*st];
  };
  const j=base(.294),shade=bark.clone().lerp(dark,random());
  batch(held('street-trunk',()=>trunk(low)),wood,x,y,z,h,h,h,yaw);
  const limb=(a,b,r,slender=false)=>{
   const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),h=v.length();
   const g=held('street-limb-'+slender,()=>new T.CylinderGeometry(slender?.17:.56,1,1,slender?4:6,1,true));
   q.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
   batch(g,shade,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,h+r*.32,r,q);
  };
  const crown=.235+random()*.142;
  const arms=low?6:8;
  for(let b=0;b<arms;b++){
   const t=b*2.399963+.85*random(),out=.48+.49*random(),at=.43+b/arms*.403;
   const o=[j[0]+Math.sin(t)*h*crown*out*.56,y+at*h,j[2]+Math.cos(t)*h*crown*out*.56];
   const end=[j[0]+Math.sin(t)*h*crown*out,y+Math.min(.911,at+.099+random()*.095)*h,j[2]+Math.cos(t)*h*crown*out];
   const anchor=base(.176+.245*b/arms+.016*Math.sin(t)),girth=(.0048+.0042*random())*h;
   const knee=[anchor[0]*.58+o[0]*.42+.012*h*Math.cos(2*t),anchor[1]*.41+o[1]*.59,anchor[2]*.58+o[2]*.42+.009*h*Math.sin(t)];
   if(low)limb(anchor,o,girth);
   else{limb(anchor,knee,girth);limb(knee,o,girth*.67)}
   limb(o,end,girth*.49,true);
   if(!low&&b%2===0)limb(o,[end[0]+Math.cos(t)*h*.077,end[1]+h*.055,end[2]+Math.sin(t)*h*.078],girth*.42,true);
   for(let i=0;i<(low?6:fine?12:9);i++){
    const ang=random()*tau,l=Math.sqrt(random())*.077*h,ratio=(.235+random()*.118)*h*(low?1.163:1);
    const px=end[0]+Math.cos(ang)*l,py=end[1]+(random()-.55)*h*.134,pz=end[2]+Math.sin(ang)*l;
    const a=i*.921+t,bend=i%3===0?1.34:(random()-.44)*1.74;
    q.setFromEuler(e.set(bend,a,(random()-.5)*1.3,'YXZ'));
    batch(g,leaf,px,py,pz,ratio,ratio*(.71+random()*.46),ratio,q);
   }
  }
 }
 function update(ordinal=211,time=0){
  if(!leaf)return;
  const red=T.MathUtils.smoothstep(ordinal,262,310);
  seasonal.value.copy(green).lerp(gold,red).lerp(brown,red*.27);
  leaf.color.copy(seasonal.value);
  clock.value=time;
 }
 return {tree,update};
}
