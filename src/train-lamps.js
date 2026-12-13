// Independent meshing and shader approximations of the reference CRRC lamps.
// Distances are in metres; lateral positions are fractions of half car width.
import * as T from 'three';
import {frame,rrect} from './trainGeo.js';

const fronts=Object.freeze({
  red:Object.freeze({
    headX:.505,headY:.104,headR:.129,headColor:0xfff2dc,
    upperX:.706,upperY:.358,lowerX:.714,lowerY:.124,
    markerW:.241,markerH:.225,signW:.983,signH:.374,signY:.355,
    serialW:.466,serialH:.146,serialY:.132,idleAmber:.116
  }),
  orange:Object.freeze({
    headX:.618,headY:.180,headR:.129,headColor:0xe0eaff,
    upperX:.665,upperY:.275,lowerX:.687,lowerY:.632,
    markerW:.224,markerH:.224,signW:1.040,signH:.376,signY:.365,
    serialW:.454,serialH:.146,serialY:.188,idleAmber:.103
  })
});
export const crrcFront=p=>fronts[p.id];
export function crrcLampState(end) {
  return {head:end==='lead',markers:end==='lead'||end==='tail',amber:end==='lead'};
}
export function crrcFaceLayout(p) {
  const f=crrcFront(p),w=p.width*.5, y=p.threshold;
  return {
    left:[[-w*f.headX,y+f.headY],[-w*f.upperX,p.windowTop+f.upperY],[-w*f.lowerX,y+f.lowerY]],
    right:[[w*f.headX,y+f.headY],[w*f.upperX,p.windowTop+f.upperY],[w*f.lowerX,y+f.lowerY]],
    sign:{w:w*f.signW,h:f.signH,y:p.windowTop+f.signY},
    serial:{w:f.serialW,h:f.serialH,y:y+f.serialY},
    amber:{y:p.H-f.idleAmber}
  };
}

// These shapes are opaque surfaces, not screen overlays or particles. The
// camera sees no radiance through a platform column or from behind a nose.
// The already depth-resolved optical pass scatters the visible radiance.
function optic(material,kind,night,environment){
  const lamps=`
    float opticsDisk(vec2 at,float size,vec2 p) {
      float r=length(p-at);
      float aa=max(.006,fwidth(r)*.84);
      return 1.-smoothstep(size-aa,size+aa,r);
    }
    float opticsCapsule(vec2 p,vec2 c,vec2 h,float r) {
      vec2 q=abs(p-c)-h;
      float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
      float aa=max(.003,fwidth(d)*.84);
      return 1.-smoothstep(-aa,aa,d);
    }
  `;
  const response={
    projector:`
      float r=length(q);
      // Three separate sealed optics under a convex protective lens:
      // two across the top and one below, inset into unlit silver backing.
      float core=max(opticsDisk(vec2(-.228,.048),.246,q),opticsDisk(vec2(.228,.048),.246,q));
      core=max(core,opticsDisk(vec2(.004,-.266),.244,q));
      float hardware=max(opticsDisk(vec2(-.228,.048),.355,q),opticsDisk(vec2(.228,.048),.355,q));
      hardware=max(hardware,opticsDisk(vec2(.004,-.266),.337,q));
      float stray=exp(-5.1*r*r)*.062 + exp(-80.*(r-.85)*(r-.85))*.019;
      float rim=exp(-173.*(r-.88)*(r-.88));
      float groove=.5+.5*cos((q.x+.087*q.y)*59.);
      float tactile=(1.-smoothstep(.23,1.4,fwidth(q.x)*59.))*.033*groove;
      diffuseColor.rgb=vec3(.133,.148,.158)*(.36+rim*.57+hardware*.89+tactile+core*.54);
      totalEmissiveRadiance*=((.42+.58*pow(facing,3.8))*(.72+.49*dark))*(core*(1.-tactile*3.)+stray);
    `,
    marker:`
      float source=0.,edge=0.;
      for(int i=-1;i<=1;i++){
        vec2 c=vec2(float(i)*.510,0.);
        source=max(source,opticsCapsule(q,c,vec2(.060,.606),.072));
        edge=max(edge,opticsCapsule(q,c,vec2(.125,.652),.078));
      }
      float diode=.5+.5*cos((q.y+.013)*46.);
      diode=(1.-smoothstep(.24,1.7,fwidth(q.y)*46.))*.128*diode;
      float spill=exp(-2.66*dot(q,q))*.080;
      diffuseColor.rgb=vec3(.026,.010,.012)+vec3(.094,.007,.005)*edge;
      totalEmissiveRadiance*=((.63+.37*pow(facing,2.85))*(.76+1.12*dark))*(source*(1.-diode)+spill);
    `,
    amber:`
      float light=opticsCapsule(q,vec2(0.),vec2(.646,.215),.192);
      float scatter=opticsCapsule(q,vec2(0.),vec2(.709,.335),.235);
      diffuseColor.rgb*=.40+.62*scatter;
      totalEmissiveRadiance*=(.61+.39*pow(facing,2.7))*(.68+.63*dark)*(light+.10*scatter);
    `
  };
  material.customProgramCacheKey=()=>`crrc-optic-v4-${kind}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.crrcNight=night;
    shader.uniforms.crrcEnvironment=environment;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 crrcOpticUV;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncrrcOpticUV=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 crrcOpticUV;
      uniform float crrcNight;
      uniform vec4 crrcEnvironment;
      ${lamps}`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec2 q=crrcOpticUV*2.-1.;
        float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float dark=max(crrcNight,.92*crrcEnvironment.x);
        ${response[kind]}`);
  };
}
export function crrcOpticMaterials(m,p){
  if(m.crrcHeadOff||!crrcFront(p))return;
  const night={value:0},environment=m.deck.userData.railEnv??{value:new T.Vector4()},f=crrcFront(p);
  const lens=(name,color,options={})=>new T.MeshPhysicalMaterial({
    name,color,side:T.DoubleSide,metalness:.093,roughness:.237,
    clearcoat:.75,clearcoatRoughness:.173,envMapIntensity:.86,...options
  });
  m.headlight.emissive.setHex(f.headColor);
  m.headlight.emissiveIntensity=p.id==='orange'?8.15:7.80;
  m.headlight.roughness=.237;
  m.headlight.metalness=.093;
  optic(m.headlight,'projector',night,environment);
  m.crrcHeadOff=lens('CRRC sealed headlight lens, standby',0xa0a9ae);
  optic(m.crrcHeadOff,'projector',night,environment);
  m.crrcMarker=lens('CRRC red triple LED module',0x63110c,{emissive:0xff351b,emissiveIntensity:5.42});
  optic(m.crrcMarker,'marker',night,environment);
  m.crrcMarkerOff=lens('CRRC smoked red triple LED module, standby',0x46110c);
  optic(m.crrcMarkerOff,'marker',night,environment);
  m.crrcAmber=lens('CRRC amber rooftop cab-active lamp',0xe28b21,{emissive:0xffb43e,emissiveIntensity:5.7});
  optic(m.crrcAmber,'amber',night,environment);
  m.crrcAmberOff=lens('CRRC amber rooftop lamp, standby',0x5b451f);
  optic(m.crrcAmberOff,'amber',night,environment);
  m.crrcLensRing=lens('CRRC stamped headlight bezel',p.id==='red'?0x9b9fa1:0x797f85,
    {metalness:.62,roughness:.31,clearcoat:.38,envMapIntensity:1.2});
  m.headlight.userData.crrcNight=night;
}
export function setCrrcLampNight(m,night) {
  const u=m.headlight.userData.crrcNight;
  if(u)u.value=Number.isFinite(night)?Math.max(0,Math.min(1,night)):0;
}
function opticQuad(b,mat,P,x,y,w,h,z){
  b.quad(mat,P(x-w*.5,y-h*.5,z),P(x+w*.5,y-h*.5,z),P(x+w*.5,y+h*.5,z),P(x-w*.5,y+h*.5,z));
}
function headAssembly(b,m,p,Z,sign,x,y,lit,detail){
  const r=crrcFront(p).headR, z=Z(x,y), s=detail==='low'?14:28, orange=p.id==='orange';
  const axis=a=>[x,y,z+sign*a];
  const ring=(mat,a,c,r0,r1)=>b.rod(mat,axis(a),axis(c),r*r0,s,r*r1);
  ring(m.exteriorDark,.013,.033,1.09,1.05);
  ring(m.crrcLensRing,.033,.052,1.016,.946);
  ring(m.exteriorDark,.052,.055,.897,.854);
  // The lens sits slightly proud of a narrow dark gasket and exposed flange.
  const lens=new T.CircleGeometry(r*(orange?.830:.812),s).translate(x,y,z+sign*.058);
  b.add(lens,lit?m.headlight:m.crrcHeadOff);
  if(detail!=='low')for(const a of (orange?[0,Math.PI]:[.43,2.52,4.62])){
    const X=x+Math.cos(a)*r*.952,Y=y+Math.sin(a)*r*.952,z0=z+sign*.052;
    b.rod(m.exteriorGrey,[X,Y,z0],[X,Y,z0+sign*.006],.006,6);
  }
}
function markerAssembly(b,m,p,Z,sign,x,y,lit,detail){
  const f=crrcFront(p),w=f.markerW,h=f.markerH,steps=detail==='low'?2:5;
  const P=(X,Y,z=0)=>[X,Y,Z(X,Y)+sign*z];
  const base=rrect(x-w*.52,y-h*.53,x+w*.52,y+h*.53,p.id==='orange'?.034:.029,steps);
  b.shape(m.exteriorDark,base,[],(X,Y)=>P(X,Y,.024));
  if(detail!=='low')
    frame(b,m.exteriorGrey,x-w*.505,y-h*.505,x+w*.505,y+h*.505,.028,.009,(X,Y)=>P(X,Y,.031));
  opticQuad(b,lit?m.crrcMarker:m.crrcMarkerOff,P,x,y,w*.927,h*.923,.037);
}
export function crrcLamps(b,m,p,Z,sign,end,detail){
  const state=crrcLampState(end),layout=crrcFaceLayout(p);
  for(const [[x,y],...markers] of [layout.left,layout.right]){
    headAssembly(b,m,p,Z,sign,x,y,state.head,detail);
    for(const [x,y] of markers)markerAssembly(b,m,p,Z,sign,x,y,state.markers,detail);
  }
  const {y}=layout.amber,P=(x,Y,z)=>[x,Y,Z(x,Y)+sign*z];
  b.round(m.exteriorDark,0,y,Z(0,y)+sign*.028,.225,.080,.033,.022);
  opticQuad(b,state.amber?m.crrcAmber:m.crrcAmberOff,P,0,y,.185,.064,.049);
}
