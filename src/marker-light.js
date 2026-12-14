import {Vector3,Vector4} from 'three';

// The marker belongs to a physical face, not to the route direction or
// the vehicle's GPS point. Use the actual lit lens mesh, including when a
// Green Line working end swaps. The spatial cache holds no train alive.
const ends=new WeakMap();
function lenses(car){
 let list=ends.get(car);
 if(list)return list;
 const m=car.materials;
 list=[];
 car.group.traverse(o=>{
  if(!o.isMesh||!o.material||o.isInstancedMesh)return;
  if(o.material!==m.taillight&&o.material!==m.crrcMarker&&o.material!==m.utdcClass&&o.material!==m.exteriorRedLens)return;
  const a=o.geometry.getAttribute('position');
  if(!a||a.count<3)return;
  // Separate the two end planes in case a template contains both.
  // Pick the upper bank when there are two heights on the same end.
  for(const sign of [-1,1]){
   let top=-Infinity,bottom=Infinity;
   for(let i=0;i<a.count;i++)if(sign*a.getZ(i)>.32){top=Math.max(top,a.getY(i));bottom=Math.min(bottom,a.getY(i))}
   if(!Number.isFinite(top))continue;
   let x=0,y=0,z=0,n=0;
   for(let i=0;i<a.count;i++)if(sign*a.getZ(i)>.32&&a.getY(i)>top-.34){
    x+=Math.abs(a.getX(i));y+=a.getY(i);z+=a.getZ(i);n++;
   }
   let drop=0;
   if(n&&top-bottom>.5){
    let lowerY=0,lowerN=0;
    for(let i=0;i<a.count;i++)if(sign*a.getZ(i)>.32&&a.getY(i)<bottom+.34){
     lowerY+=a.getY(i);lowerN++;
    }
    if(lowerN)drop=sign*Math.max(0,y/n-lowerY/lowerN);
   }
   if(n)list.push({mesh:o,sign,mid:new Vector3(0,y/n,z/n),spread:x/n,drop});
  }
 });
 ends.set(car,list);
 return list;
}
function exposed(o,scene){
 for(;o&&o!==scene;o=o.parent)if(!o.visible)return false;
 return o===scene;
}

export function reflectionBanks(){
 const at=new Vector3(),axis=new Vector3(),across=new Vector3();
 const banks=Array.from({length:2},()=>({origin:new Vector4(),axis:new Vector4(),across:new Vector4(),d:Infinity}));
 const uniforms={};
 for(const [i,b] of banks.entries()){
  uniforms['markerOrigin'+i]={value:b.origin};
  uniforms['markerAxis'+i]={value:b.axis};
  uniforms['markerSide'+i]={value:b.across};
 }
 let scene,view;
 function consider(car){
  if(!car?.group.visible)return;
  const m=car.materials;
  for(const entry of lenses(car)){
   const {mesh,mid,sign,spread}=entry,mat=mesh.material;
   if((mat!==m.taillight&&mat!==m.crrcMarker&&mat!==m.utdcClass)||!mat.visible||!exposed(mesh,scene))continue;
   if(!(mat.emissiveIntensity>0))continue;
   const M=mesh.matrixWorld;
   at.copy(mid).applyMatrix4(M).applyMatrix4(view);
   const d=at.lengthSq();
   if(at.z>12||d>75*75)continue;
   const b=banks[0].d>banks[1].d?banks[0]:banks[1];
   if(d>=b.d)continue;
   b.d=d;
   axis.set(0,0,sign).transformDirection(M).transformDirection(view);
   across.set(1,0,0).transformDirection(M).transformDirection(view);
   const utdc=car.profile.id==='red17',isBank=mat===m.crrcMarker||utdc;
   // The upper red bank sits close below the concrete haunch. The lower
   // legacy pair throws a smaller pool closer to the ties.
   const power=utdc?(mat===m.utdcClass?.16:.68):isBank?(sign<0?.30:1):car.profile.id==='pcc'?.19:.43;
   b.origin.set(at.x,at.y,at.z,power);
   b.axis.set(axis.x,axis.y,axis.z,spread);
   b.across.set(across.x,across.y,across.z,isBank?entry.drop:0);
  }
 }
 function train(stock){
  if(!stock?.cars?.length)return;
  consider(stock.cars[0]);
  if(stock.cars.length>1)consider(stock.cars.at(-1));
 }
 return {uniforms,update(world,camera,sources){
  for(const b of banks){b.origin.w=0;b.d=Infinity}
  if(!sources)return;
  scene=world;view=camera.matrixWorldInverse;
  train(sources.main);
  if(sources.next!==sources.main)train(sources.next);
  if(sources.back!==sources.main&&sources.back!==sources.next)train(sources.back);
  if(sources.other)for(const x of sources.other.values())train(x.train);
  scene=view=null;
 }};
}

// Reuse the resolved depth and contact-pass normals. There is no additive
// disc at a projected train position: only a real surface close to and on
// the emitting side of a lamp can catch the color. Bloom comes separately
// from the depth-tested lamp pixels themselves.
export const markerScatter=/* glsl */ `
uniform vec4 markerOrigin0,markerOrigin1,markerAxis0,markerAxis1;
uniform vec4 markerSide0,markerSide1;
float lampWash(vec3 q,vec3 spread,vec3 reflected,vec3 normal,float f){
 vec3 a=q-spread,b=q+spread;
 vec2 d=vec2(dot(a,a),dot(b,b));
 vec2 inv=inversesqrt(d+vec2(.036));
 vec2 fall=max(vec2(.0),vec2(dot(normal,-a),dot(normal,-b))*inv);
 // A diffuse red field and a shallow grazing return from glazed tiling.
 vec2 directional=smoothstep(vec2(-.28),vec2(.72),f*inv);
 vec2 glint=pow(max(vec2(0.),vec2(dot(reflected,-a),dot(reflected,-b))*inv),vec2(13.));
 vec2 energy=(.33+.67*directional)*(fall*(.76+.24*fall)+1.72*glint)/(d+vec2(.72));
 return energy.x+energy.y;
}
float markerPair(vec4 origin,vec4 axis,vec4 side,vec3 p,vec3 normal){
 if(origin.w<.001)return 0.;
 vec3 q=p-origin.xyz;
 float r=dot(q,q);
 if(r>83.)return 0.;
 float f=dot(q,axis.xyz);
 if(f<-.36)return 0.;
 vec3 spread=side.xyz*axis.w,reflected=reflect(normalize(p),normal);
 float energy=lampWash(q,spread,reflected,normal,f);
 if(abs(side.w)>.4){
  vec3 lower=q+cross(axis.xyz,side.xyz)*side.w;
  energy+=.40*lampWash(lower,spread,reflected,normal,f);
 }
 return origin.w*energy*(1.-smoothstep(22.,83.,r))*smoothstep(-.36,.13,f);
}
vec3 stationMarkerLight(vec3 color,vec3 p,vec3 normal){
 if(max(markerOrigin0.w,markerOrigin1.w)<.001||p.z< -56.||p.z>-.12)return color;
 float power=markerPair(markerOrigin0,markerAxis0,markerSide0,p,normal)+
             markerPair(markerOrigin1,markerAxis1,markerSide1,p,normal);
 float albedo=.013+.62*min(.46,color.r)+.10*min(.39,color.g);
 float strength=.008+.71*lowLight+.992*interior;
 return color+vec3(1.,.0106,.015)*albedo*(power*14.4)*min(strength,1.14)*(1.-smoothstep(42.,56.,-p.z));
}
`;
