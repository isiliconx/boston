import * as T from 'three';
import {photoLayer} from './materials.js';
import {hash,rng,clamp} from './city-materials.js';
import {roadDist2} from './city-geometry.js';
import {canopyCells} from '../assets/city/woodland-data.js';

const N=48,S=384;
const recent=new Map();
// Eight-metre cells of NOAA canopy, not a made-up row of roadside trees.
// Only the horizon impostors are inferred. Surveyed crowns take precedence.
export function woodlandCells(key){
 if(recent.has(key))return recent.get(key);
 const row=canopyCells[key];
 if(!row)return null;
 const bytes=atob(row);
 if(bytes.length!==N*N/8)return null;
 const [ix,iz]=key.split(',').map(Number),out=[];
 const on=(i,j)=>i>=0&&i<N&&j>=0&&j<N?((bytes.charCodeAt(j*6+(i>>3))>>(i&7))&1):0;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  if(!on(i,j))continue;
  const I=ix*N+i,J=iz*N+j;
  const n=on(i-1,j)+on(i+1,j)+on(i,j-1)+on(i,j+1)+on(i-1,j-1)+on(i-1,j+1)+on(i+1,j-1)+on(i+1,j+1);
  const d=hash(I+771,J+7),seed=((I*352821)^(J*985371))>>>0;
  const height=7.37+5.7*d+n*.866,width=Math.min(.49*height,3.18+hash(I-269,J)*2.43+n*.29);
  const x=8*i+1.89+hash(I,J)*4.22,z=8*j+1.89+hash(J,I)*4.22;
  out.push({x,z,height,width,seed,choice:hash(I+387,J+426),density:n});
 }
 if(recent.size>=80)recent.delete(recent.keys().next().value);
 recent.set(key,out);
 return out;
}

export function groundWoodlands({key,raw,scale,roomAt,groundAt,detail,budget}){
 const cells=woodlandCells(key);
 if(!cells)return [];
 const roads=[];
 for(const [,w,,flat] of raw?.r??[]){
  const half=w/(2*scale)+2;
  for(let i=2;i<flat.length;i+=2){
   const a=[flat[i-2]/scale,flat[i-1]/scale],b=[flat[i]/scale,flat[i+1]/scale];
   roads.push([a,b,half*half,Math.min(a[0],b[0])-half,Math.max(a[0],b[0])+half,
    Math.min(a[1],b[1])-half,Math.max(a[1],b[1])+half]);
  }
 }
 const list=[];
 for(const cell of cells){
  const {x,z,width,choice}=cell;
  // Keep the same subset across visibility changes; only add detail nearer
  // the camera. Never place a trunk in a road, a building, water or a berth.
  if(choice>(detail?.89:.53)||!roomAt(x,z,Math.max(2.11,width*.56)))continue;
  if(roads.some(([a,b,margin,l,r,v,u])=>x>=l&&x<=r&&z>=v&&z<=u&&roadDist2(x,z,a,b)<margin))continue;
  list.push(cell);
 }
 return list.sort((a,b)=>a.choice-b.choice).slice(0,budget).map(c=>({...c,y:groundAt(c.x,c.z)}));
}

// Far layer for public approaches. Pull from the same projected cells as
// the running view, excluding the train, passenger and entry volumes and
// any municipal crown already present in the local scenery.
export function portalWoodlands(layout,option,profile,ground){
 const {frame,level,houses,water,roads,trees}=layout;
 const area=frame.entrance,reach=[282,324,371][level],limit=reach*reach;
 const candidates=[],tracks=[];
 for(const [lon,lat] of option.path?.points??[]){
  const x=(lon+71.06)*82200,z=(42.356-lat)*111100;
  const local=frame.toLocal(x,z);
  if(Math.abs(x-area.x)<reach+120&&Math.abs(z-area.z)<reach+120)tracks.push(local);
 }
 for(let i=Math.floor((area.x-reach)/S);i<=Math.floor((area.x+reach)/S);i++)
 for(let j=Math.floor((area.z-reach)/S);j<=Math.floor((area.z+reach)/S);j++){
  for(const c of woodlandCells(i+','+j)??[]){
   const [x,z]=frame.toLocal(i*S+c.x,j*S+c.z);
   const ds=z+profile.gate,dist=x*x+ds*ds;
   if(ds>76||dist<29*29||dist>limit||c.choice>.75||c.density<1&&dist>125*125)continue;
   if(Math.abs(x)<profile.room+9&&z>-profile.rear-9)continue;
   const r=c.width*.62;
   if(profile.id==='welln'&&x>-28&&x<96&&ds>-97)continue;
   if(profile.id==='river'&&x>-8&&x<93&&ds>-57)continue;
   if(houses.some(({b})=>x>=b[0]-r&&x<=b[2]+r&&z>=b[1]-r&&z<=b[3]+r))continue;
   if(roads.some(a=>roadDist2(x,z,a.a,a.b)<(a.width*.5+1.49)**2))continue;
   if(water.some(({b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]))continue;
   if(trees.some(([a,b])=>(x-a)**2+(z-b)**2<33))continue;
   if(tracks.some((a,k)=>k&&roadDist2(x,z,a,tracks[k-1])<(7+r)**2))continue;
   candidates.push({...c,x,z,distance:dist,order:Math.sqrt(dist)*(.85+.32*c.choice)});
  }
 }
 return candidates.sort((a,b)=>a.order-b.order).slice(0,[260,490,670][level]).map(c=>({...c,y:ground(c.x,c.z)}));
}

// Two registered seasonal layers of four original trees. Branches share
// positions in winter and summer, so leaf loss does not swap the silhouette.
let atlas;
export function woodlandAtlas(){
 if(atlas)return atlas;
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const c=canvas.getContext('2d');
 for(let kind=0;kind<4;kind++){
  const pine=kind===3,r=rng(142+kind*38171),limbs=[],clusters=[];
  const limb=(x,y,angle,len,w,depth)=>{
   const a=angle+(r()-.5)*.27;
   let u=x+Math.sin(a)*len,z=y-Math.cos(a)*len;
   if(Math.abs(u)>104)u=.68*x+.32*u;
   if(z<23)z=.7*y+.30*z;
   limbs.push([x,y,u,z,w,r()]);
   if(depth<=2)clusters.push([u,z,8+r()*9,r()]);
   if(depth<1||z<18)return;
   const spread=kind===2?.45:.65;
   limb(u,z,a*(.68+r()*.27)+spread*(.35+r()*.47),len*(.61+r()*.23),w*.62,depth-1);
   limb(u,z,a*(.65+r()*.28)-spread*(.32+r()*.48),len*(.65+r()*.2),w*.72,depth-1);
   if(depth>2&&r()<.28)limb(u,z,a*.57,len*.76,w*.51,depth-1);
  };
  if(pine){
   limbs.push([0,252,1,17,3.7,.2]);
   for(let level=0;level<17;level++){
    const y=27+level*10.8;
    for(const d of [-1,1]){
     const x=d*(15+.37*y)*(.8+r()*.32),h=y+r()*12;
     limbs.push([0,y,x,h,1.01,r()]);
     for(let j=0;j<=9;j++)clusters.push([x*j/10,y+(h-y)*j/10,11+8*r(),r()]);
    }
   }
  }else{
   const lean=kind===1?9:kind===2?-14:1.7,points=[[0,253],[-1.3,237],[lean*.3+1,214],[lean*.45,192],[lean*.50-1,170],[lean*.67,150],[lean*.93,136],[lean,123]];
   for(let i=1;i<points.length;i++){
    limbs.push([...points[i-1],...points[i],6.01-i*.635,r()]);
    if(i<2)continue;
    const side=i%2?1:-1;
    limb(...points[i],side*(1.17-i*.134+r()*.18),24+r()*15,3.72-i*.331,i===2?4:5);
    if(i===6)limb(...points[i],-.18,33+r()*3.13,1.65,5);
   }
  }
  for(const dormant of [0,1]){
   const rng2=rng(1379+kind);
   c.save();c.translate(kind*256+128,dormant*256);c.beginPath();c.rect(-125,2,250,252);c.clip();
   c.lineCap='round';c.lineJoin='round';
   const branch=(v,shade)=>{const[x,y,u,z,w,t]=v;
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(.53*x+.47*u+1.85*(t-.5),.46*y+.54*z,u,z);
    c.lineWidth=Math.max(dormant?.87:.61,w)*shade;
    c.strokeStyle=t>.67?'#665b49':t>.21?'#423c30':'#352d25';c.stroke();};
   for(const v of limbs)branch(v,1);
   for(const [x,y,size,tone] of clusters){
    const tint=clamp((224-y)/210+tone*.41-.23,0,1);
    const col=pine?[32+tint*48,47+tint*54,37+tint*41]:
     kind===1?[56+tint*61,63+tint*59,35+tint*40]:[40+tint*61,54+tint*66,32+tint*37];
    const dead=dormant&&!pine;
    const n=dead?10:18;
    for(let j=0;j<n;j++){
     const a=rng2()*6.28,d=Math.sqrt(rng2())*size;
     const xx=x+Math.sin(a)*d*.93,yy=y+Math.cos(a)*d*.79;
     const gain=.78+rng2()*.44+(y-yy)/53,h=dead?.6+rng2()*1.29:1.46+rng2()*3.52;
     c.fillStyle=dead?'rgba(86,70,51,.47)':'rgb('+col.map(u=>Math.floor(u*gain)).join(',')+')';
     c.beginPath();c.ellipse(xx,yy,h*1.16,h*.66,a,0,Math.PI*2);c.fill();
    }
   }
   if(!dormant)for(const v of limbs)if(v[4]>2.08)branch(v,.63);
   c.restore();
  }
 }
 return atlas=canvas;
}

function woodlandMaterial(){
 const map=photoLayer('woodland')?.clone()??new T.CanvasTexture(woodlandAtlas());
 map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
 map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=2;
 const leaf={value:1},fall={value:0},sun={value:.88};
 const direction={value:new T.Vector3(-.80,.54,-.27).normalize()},overcast={value:0};
 const m=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.127});
 m.onBeforeRender=(_renderer,scene)=>{
  const sky=scene.userData.citySky;
  if(sky?.solar?.value)direction.value.copy(sky.solar.value);
  overcast.value=sky?.weather?.value??0;
 };
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{leafCalendar:leaf,leafAutumn:fall,leafSun:sun,crownSun:direction,crownOvercast:overcast});
  const vary='varying vec3 crownWorld; varying vec2 crownAxis;\n';
  shader.vertexShader='attribute vec2 crownFacing;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    crownWorld=(modelMatrix*vec4(position,1.)).xyz;
    crownAxis=(mat3(modelMatrix)*vec3(crownFacing.x,0.,crownFacing.y)).xz;
  `);
  shader.fragmentShader='uniform float leafCalendar,leafAutumn,leafSun,crownOvercast; uniform vec3 crownSun;\n'+vary+shader.fragmentShader
   .replace('#include <map_fragment>',`
     vec4 warm=texture2D(map,vMapUv);
     vec4 cold=texture2D(map,vMapUv-vec2(0.,.5));
     warm.rgb*=mix(vec3(1.),vec3(1.50,.86,.51),leafAutumn*step(vMapUv.x,.75));
     vec4 sprite=mix(cold,warm,leafCalendar);

     // Keep both registered crossed sprites and their exact silhouette
     // when viewed face on. When an arm becomes edge on, suppress the
     // thin upright 'seam' instead of leaving an isolated bright spike.
     vec2 axis=normalize(crownAxis);
     vec2 crossAxis=vec2(-axis.y,axis.x);
     vec2 facing=normalize(cameraPosition.xz-crownWorld.xz+vec2(.00001));
     float side=dot(crossAxis,facing);
     float coverage=mix(.075,1.,smoothstep(.025,.155,abs(side)));
     float lateral=(fract(vMapUv.x*4.)-.5)*2.;
     float crownHeight=smoothstep(.56,.996,vMapUv.y);
     vec2 upSpan=vec2(lateral*.68,(crownHeight-.39)*1.24);
     float front=sqrt(max(.085,1.-dot(upSpan,upSpan)));
     vec2 xz=axis*upSpan.x+crossAxis*front*(side>=0.?1.:-1.);
     vec3 normal=normalize(vec3(xz.x,upSpan.y+.19,xz.y));
     float incident=max(0.,dot(normal,crownSun));
     float solar=mix(.24,incident,(1.-crownOvercast)*.83);
     float pocket=.5+.5*sin(lateral*8.4+crownHeight*11.3+crownWorld.z*.056)
         *sin(crownHeight*17.1-lateral*4.9+crownWorld.x*.034);
     float relief=.66+.38*solar+.10*pocket+.065*crownHeight;
     float luma=dot(sprite.rgb,vec3(.2126,.7152,.0722));
     // The source atlas already contains daylight values. A smaller
     // neutral component retains bark and separates heliotropic green
     // edges from the darker interior without lightening the whole tree.
     vec3 color=mix(sprite.rgb,vec3(luma),.082);
     float isFoliage=smoothstep(.006,.043,sprite.g-sprite.r)*leafCalendar;
     color*=mix(vec3(.963,.944,.921),vec3(.878,1.013,.844),isFoliage*(1.-leafAutumn*.78));
     color*=mix(vec3(.967,.984,1.013),vec3(1.075,.998,.880),solar*.58);
     diffuseColor *= vec4(color*leafSun*relief,sprite.a*coverage);
   `);
 };
 m.customProgramCacheKey=()=>'c-cap-woods-canopy-light';
 return {material:m,dispose(){map.dispose();m.dispose()},update(ordinal,night,wet){
  const day=Number.isFinite(ordinal)?ordinal:181,s=T.MathUtils.smoothstep;
  leaf.value=s(day,99,139)*(1-s(day,283,329));
  fall.value=s(day,241,293)*(1-s(day,308,329));
  sun.value=(.88-.790*night)*(1-.16*wet);
 }};

}

export function createWoodlands(){
 let material;
 const add=(group,cells)=>{
  if(!cells.length||typeof document==='undefined')return;
  // A decoder-only document (for offline validation, or a DOM without
  // full Canvas 2D) can still use the prepared pack, not draw its fallback.
  if(!photoLayer('woodland')&&typeof CanvasRenderingContext2D==='undefined')return;
  material??=woodlandMaterial();
  const positions=[],colors=[],UV=[],indices=[],orientations=[];
  for(const {x,y,z,height:h,width,seed} of cells){
   const r=rng(seed+321),k=r()<.113?3:Math.floor(r()*3),yaw=r()*3.142;
   const tint=.69+r()*.43;
   // Two crossed cutouts remain fixed in the landscape. No rotation toward
   // the passenger or screen-space morph when looking through the window.
   for(let i=0;i<2;i++){
    const a=yaw+i*Math.PI*.5,base=positions.length/3;
    const l=Math.cos(a)*width,b=Math.sin(a)*width;
    const u=k===3||i===0?k:(k+1)%3;
    const x0=u*.25+.003,x1=(u+1)*.25-.003;
    positions.push(x-l,y-.67,z-b,x+l,y-.67,z+b,x+l,y+h,z+b,x-l,y+h,z-b);
    UV.push(x0,.502,x1,.502,x1,.996,x0,.996);
    const U=Math.round(Math.cos(a)*32767),V=Math.round(Math.sin(a)*32767);
    orientations.push(U,V,U,V,U,V,U,V);
    for(const tone of [.59,.59,1.12,1.12])colors.push(tone*tint,tone*tint,tone*tint);
    indices.push(base,base+1,base+2,base,base+2,base+3);
   }
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
  geom.setAttribute('crownFacing',new T.Int16BufferAttribute(orientations,2,true));
  geom.setIndex(indices);geom.computeBoundingSphere();
  const mesh=new T.Mesh(geom,material.material);
  mesh.name='Tree cover · C-CAP 2021';mesh.userData.noCollision=true;group.add(mesh);
  return mesh;
 };
 return {add,update(ordinal,night=0,wet=0){material?.update(ordinal,night,wet)},dispose(){material?.dispose()}};
}
