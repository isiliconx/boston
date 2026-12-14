import * as T from 'three';
import {bostonSky} from './sky-light.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {clamp,mix,smooth,tau} from './geometry.js';

const C=hex=>new T.Color(hex);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const vertexShader=`
varying vec3 ray;
void main(){
  ray=position;
  vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position=p.xyww;
}`;
const fragmentShader=`
varying vec3 ray;
uniform sampler2D panorama;
uniform vec3 solar;
uniform vec3 haze;
uniform vec2 urbanDirection;
uniform float night;
uniform float weather;
uniform float hazeAmount;
uniform float t;
uniform float twilight;
${bostonSky}
float starSeed(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1033,.1091,.137));
 a+=dot(a,a.yzx+23.31);return fract((a.x+a.y)*a.z);
}
void main(){
 vec3 d=normalize(ray);
 float h=clamp(d.y,0.,1.);
 vec3 cloud=bostonCloud(panorama,d,t);
 vec3 sky=bostonSky(d,cloud,solar,haze,night,weather,twilight);
 // Warm street glow is concentrated over Boston rather than on an
 // equirectangular band that follows the player's orientation.
 float cityBearing=dot(normalize(d.xz+vec2(.00001)),urbanDirection)*.5+.5;
 float dome=exp(-h*(4.1+weather*2.1))*(.16+.84*pow(max(.001,cityBearing),1.67));
 vec3 sodium=mix(vec3(.020,.014,.012),vec3(.052,.036,.029),weather);
 float l=clamp(dot(cloud,vec3(.21,.72,.07)),0.,1.);
 sky+=sodium*dome*night*(.76+.94*l);
 vec2 uv=vec2(atan(d.z,d.x),asin(clamp(h,0.,1.)))*329.;
 vec2 cell=floor(uv);
 float star=step(.9988,starSeed(cell))*(1.-smoothstep(.005,.36,length(fract(uv)-.5)));
 sky+=star*vec3(.13,.156,.184)*smoothstep(.37,.82,h)*night*night*(1.-weather);
 sky=mix(sky,haze,hazeAmount*(.20+.34*exp(-h*2.)));
 // Apparent diameter ~0.53 degrees. Halo width and colour track air
 // mass; the disk is separate from the low-frequency reflection field.
 float dotSun=clamp(dot(d,solar),0.,1.);
 float angle=length(d-solar);
 float aa=max(.00012,min(.0024,fwidth(angle)*.58));
 float disc=1.-smoothstep(.00463-aa,.00463+aa,angle);
 float nearHorizon=1.-smoothstep(-.013,.235,solar.y);
 float direct=smoothstep(-.045,.015,solar.y)*(1.-smoothstep(.17,.87,weather));
 vec3 colour=mix(vec3(1.,.905,.786),vec3(1.,.395,.123),nearHorizon);
 float light=(pow(dotSun,75.)*.29+pow(dotSun,620.)*.66+pow(dotSun,3721.)*1.24);
 sky+=colour*light*direct*(1.-.38*l);
 sky+=mix(colour,vec3(1.,.826,.49),.55)*disc*44.*direct*(1.-.67*l);
 float lunar=length(d-normalize(vec3(-solar.x,.45,-solar.z)));
 sky+=vec3(.785,.865,1.)*(.068*exp(-lunar*lunar*441.)+
   .84*(1.-smoothstep(.0042-aa,.0042+aa,lunar)))*night*(1.-weather)*(1.-.74*l);
 gl_FragColor=vec4(mix(haze,sky,smoothstep(-.03,.010,d.y)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function makeHdr(buffer,quality){
  const rgb=new Uint8Array(buffer);
  const packed=rgb[0]===72&&rgb[1]===87&&rgb[2]===83&&rgb[3]===49;
  let data,width,height;
  if(packed){
    width=2048;height=1024;
    data=new Uint16Array(width*height*4);
    const lut=new Uint16Array(256),one=T.DataUtils.toHalfFloat(1);
    for(let i=0;i<256;i++)lut[i]=T.DataUtils.toHalfFloat((i/255)**2*1.75);
    let a=4,b=0;
    for(let y=0;y<height;y++){
      let r=0,g=0,bl=0;
      for(let x=0;x<width;x++){
        r=(r+rgb[a++])&255;g=(g+rgb[a++])&255;bl=(bl+rgb[a++])&255;
        data[b++]=lut[r];data[b++]=lut[g];data[b++]=lut[bl];data[b++]=one;
      }
    }
  }else{
    ({data,width,height}=new HDRLoader().parse(buffer));
    const top=T.DataUtils.toHalfFloat(1.75);
    for(let i=0;i<data.length;i++)if(data[i]>top)data[i]=top;
  }
  const texture=(pixels,w,h)=>{
    const tex=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType);
    tex.colorSpace=T.LinearSRGBColorSpace;tex.flipY=true;tex.wrapS=T.RepeatWrapping;
    tex.mapping=T.EquirectangularReflectionMapping;
    tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
    return tex;
  };
  const sky=texture(data,width,height);
  // Generate a smaller reflection source. PMREM beyond 128/256-pixel cubes
  // costs more than it adds on brushed steel, glass or matte subway materials.
  const q=quality==='low'?8:quality==='medium'?4:2,w=width/q,h=height/q;
  const envData=new Uint16Array(w*h*4);
  let j=0;
  for(let y=q>>1;y<height;y+=q)for(let x=q>>1;x<width;x+=q){
   let k=(y*width+x)*4;
   envData[j++]=data[k++];envData[j++]=data[k++];envData[j++]=data[k++];envData[j++]=data[k];
  }
  return {sky,env:texture(envData,w,h)};
}

const particleVertex=`
attribute vec3 origin;
attribute float tail;
uniform float t;
uniform float snow;
uniform vec3 eye;
varying float alpha,streak;
void main(){
 float w=mix(38.,52.,snow);
 float h=mix(23.,22.,snow);
 vec3 p=origin;
 float speed=mix(15.+p.x*4.,1.8+p.x*1.2,snow);
 p.x=fract(p.x-.038*t+sin(8.*p.z+t)*.026*snow);
 p.z=fract(p.z+t*.016+cos(p.x*4.+t)*.022*snow);
 p.y=fract(p.y-t*speed/h);
 vec3 world=(p-.5)*vec3(w,h,w);
 world.y+=3.;
 float dist=length(world);
 alpha=(1.-smoothstep(w*.18,w*.49,dist))*smoothstep(.88,2.76,dist);
 streak=tail;
 float drag=.14+.21*fract(origin.x*55.76+origin.z*31.719);
 world.y+=tail*mix(drag,.01,snow);
 world.x+=tail*.098*drag;world.z+=tail*.052*drag;
 gl_Position=projectionMatrix*viewMatrix*vec4(world+eye,1.);
 gl_PointSize=clamp(29./max(2.,dist),1.,5.);
}`;
const particleFragment=`
varying float alpha,streak;
uniform float snow;
uniform float fade;
void main(){
 float opacity=alpha*mix(.102,.67,snow)*fade;
 opacity*=mix(.38+.62*sin(streak*3.14159),1.,snow);
 #ifdef FLAKES
 opacity*=1.-smoothstep(.15,.5,length(gl_PointCoord-.5));
 #endif
 gl_FragColor=vec4(mix(vec3(.58,.62,.65),vec3(.976),snow),opacity);
}`;
function makeWeather(scene){
  const n=4000,seed=new Float32Array(n*6),tail=new Float32Array(n*2);
  for(let i=0;i<n;i++){
    for(let j=0;j<3;j++)seed[i*6+j]=seed[i*6+j+3]=Math.random();
    tail[i*2+1]=1;
  }
  const uniforms={t:{value:0},snow:{value:0},eye:{value:V()},fade:{value:1}};
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(seed,3));
  g.setAttribute('origin',g.attributes.position);g.setAttribute('tail',new T.BufferAttribute(tail,1));
  const mat=defines=>new T.ShaderMaterial({uniforms,defines,vertexShader:particleVertex,fragmentShader:particleFragment,transparent:true,depthWrite:false});
  const rain=new T.LineSegments(g,mat({})),flakes=new T.Points(g,mat({FLAKES:1}));
  rain.frustumCulled=flakes.frustumCulled=false;
  scene.add(rain,flakes);
  return {
    update(eye,clock,weather,visibility){
      uniforms.eye.value.copy(eye);uniforms.t.value=clock;
      uniforms.snow.value=Number(weather==='snow');uniforms.fade.value=visibility;
      rain.visible=weather==='rain'&&visibility>.01;flakes.visible=weather==='snow'&&visibility>.01;
    },
    dispose(){g.dispose();rain.material.dispose();flakes.material.dispose();scene.remove(rain,flakes)}
  };
}

// Quantize only the two coordinates across the solar beam, never the sun
// direction itself. Anchoring shadow texels to the track keeps platform
// railings and brick ledges from shimmering on every step.
const eastAcross=V(),upAcross=V(),worldUp=V(0,1,0);
export function snapSolarTarget(sun,origin,solar){
 const map=sun.shadow,step=(map.camera.right-map.camera.left)/map.mapSize.x;
 if(Math.abs(solar.y)>.99995)eastAcross.set(1,0,0);else eastAcross.crossVectors(worldUp,solar).normalize();
 upAcross.crossVectors(solar,eastAcross).normalize();
 const alongX=origin.dot(eastAcross),alongY=origin.dot(upAcross);
 const point=sun.target.position.copy(origin);
 point.addScaledVector(eastAcross,Math.round(alongX/step)*step-alongX);
 point.addScaledVector(upAcross,Math.round(alongY/step)*step-alongY);
 sun.position.copy(point).addScaledVector(solar,(map.camera.near+map.camera.far)*.5);
}

export class Atmosphere{
  constructor(scene,renderer,hdrBuffer,quality,shared=null){
    this.scene=scene;this.renderer=renderer;
    this.borrowed=!!shared;
    const sources=shared??makeHdr(hdrBuffer,quality);this.env=sources.env;this.panorama=sources.sky;
    const uniforms={
      panorama:{value:this.panorama},solar:{value:V()},haze:{value:C(0xd2deee)},
      night:{value:0},weather:{value:0},t:{value:0},twilight:{value:0},hazeAmount:{value:0},urbanDirection:{value:new T.Vector2(1,0)}
    };
    scene.userData.citySky=uniforms;
    this.sky=new T.Mesh(new T.BoxGeometry(1,1,1),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.BackSide,depthWrite:false}));
    this.sky.frustumCulled=false;this.sky.renderOrder=-40;
    this.sky.scale.setScalar(5000);
    scene.add(this.sky);
    scene.environment=this.env;
    const sun=this.sun=new T.DirectionalLight(0xffead6,2.4);
    this.ambient=new T.HemisphereLight(0xe9f3ff,0x777065,1.3);
    this.platform=new T.PointLight(0xffefdc,0,22,1.45);
    this.cabin=new T.PointLight(0xe4efff,0,10,1.65);
    this.lamp=new T.SpotLight(0xffe2c2,0,128,.46,.61,1.29);
    this.interiors=[this.cabin,this.platform];
    scene.add(this.ambient,sun,sun.target,this.cabin,this.lamp,this.lamp.target,this.platform);
    this.weather=makeWeather(scene);
    this.useQuality(quality);
    scene.fog=new T.Fog(0xd6e3eb,140,2900);
    scene.background=C(0x161d27);
    this.lastShadow=-10;
    this.lastShadowOrigin=V(0,0,0);
    this.lastSolar=V(0,0,0);
  }
  useQuality(quality){
    const sun=this.sun;
    this.renderer.shadowMap.enabled=sun.castShadow=quality!=='low';
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate=false;
    const size=quality==='high'?2048:1024;
    if(sun.shadow.map&&size!==sun.shadow.mapSize.x){
      sun.shadow.map.dispose();sun.shadow.map=null;
    }
    sun.shadow.mapSize.setScalar(size);this.lastShadow=-Infinity;
    this.renderer.shadowMap.needsUpdate=true;
    Object.assign(sun.shadow.camera,{left:-39,right:39,bottom:-39,top:39,near:.7,far:582});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias=-.000047;sun.shadow.normalBias=.026;
  }
  update({hour,weather,clock,eye,lead,front,tunnel,platform,view,solarPosition}){
    const {scene,sun,ambient,sky,renderer,cabin,lamp}=this;
    const solar=V(solarPosition.x,solarPosition.y,solarPosition.z);
    const night=solarPosition.night,day=1-night;
    const twilight=(1-smooth(.012,.24,Math.abs(solar.y)))*smooth(-.154,-.012,solar.y);
    const late=smooth(-.154,-.016,solar.y)*(1-smooth(-.016,.072,solar.y));
    const wet=weather==='rain'?1:weather==='snow'?.58:0;
    const overcast=weather==='clear'?0:weather==='clouds'?.62:weather==='mist'?.78:.93;
    const u=sky.material.uniforms;
    u.solar.value.copy(solar);u.night.value=night;u.twilight.value=twilight;
    u.t.value=clock;u.weather.value=overcast;u.hazeAmount.value=weather==='mist'?1:0;
    u.urbanDirection.value.set(-635-eye.x,258-eye.z).normalize();
    const urban=T.MathUtils.smoothstep(4200-Math.hypot(eye.x+635,eye.z-258),0,4200);
    const nocturne=C(0x202735).lerp(C(0x3a332d),urban*.84).lerp(C(0x47362e),urban*overcast*.26);
    const haze=C(0xcbdff1).lerp(C(0xa6afbb),overcast).lerp(C(0xffb386),twilight*(.75-.63*overcast))
      .lerp(nocturne,night).lerp(C(0x8b6386),late*(.42-.28*overcast));
    u.haze.value.copy(haze);sky.position.copy(eye);
    sky.visible=tunnel<.995;
    scene.fog.color.copy(haze).lerp(C(0x11161b),tunnel);
    const hazy=weather==='mist'||weather==='snow';
    scene.fog.near=mix(hazy?17:90,26,tunnel);
    scene.fog.far=mix(weather==='mist'?420:weather==='snow'?620:weather==='rain'?1400:mix(4800,4150,night),164+tunnel*26,tunnel);
    const origin=view==='platform'||view==='passenger'?eye:lead;
    snapSolarTarget(sun,origin,solar);
    sun.intensity=(1.87+1.54*smooth(0,.48,solar.y))*smooth(-.018,.061,solar.y)*(1-.96*overcast)*(1-.985*tunnel);
    sun.color.copy(C(0xfff6e9)).lerp(C(0xffcca0),(1-smooth(.073,.43,solar.y))*.92).lerp(C(0xff9345),twilight);
    ambient.color.copy(C(0xe1ecff)).lerp(C(0xabc5ef),twilight*.72).lerp(C(0x85a4d8),night).lerp(C(0xbbb8b0),tunnel);
    ambient.groundColor.copy(C(0xb6a891)).lerp(C(0x656777),night).lerp(C(0x5c5f61),tunnel);
    ambient.intensity=mix((1.045-.028*overcast)*day+.32*night,.24+platform*.56,tunnel);
    scene.environmentIntensity=mix(.697-.577*night-.16*overcast*day-.076*twilight,.087+.18*platform,tunnel);
    scene.environmentRotation.y=(hour-12)/24*tau;
    lamp.position.copy(lead);lamp.position.y+=1.65;
    lamp.target.position.copy(front);lamp.target.position.y+=.36;
    lamp.intensity=(105+610*night+815*tunnel)*(1-.42*platform);
    cabin.position.copy(eye);cabin.position.y+=.44;
    cabin.intensity=view==='passenger'?.96+.44*tunnel:view==='cab'?.31:.0;
    this.platform.position.copy(lead);this.platform.position.y+=4.12;this.platform.intensity=platform*(2+11*tunnel+9*night);
    renderer.toneMappingExposure=mix(1.0+night*.19,1.22,tunnel);
    if(renderer.shadowMap.enabled&&(clock-this.lastShadow>.09||clock<this.lastShadow||this.lastShadowOrigin.distanceToSquared(origin)>12||this.lastSolar.distanceToSquared(solar)>.00004)){
      renderer.shadowMap.needsUpdate=true;this.lastShadow=clock;
      this.lastShadowOrigin.copy(origin);this.lastSolar.copy(solar);
    }
    this.weather.update(eye,clock,weather,1-tunnel);
    return {night,wet};
  }
  dispose(){
    this.scene.environment=null;delete this.scene.userData.citySky;if(!this.borrowed){this.env.dispose();this.panorama.dispose()}
    this.sky.material.dispose();this.sky.geometry.dispose();this.weather.dispose();this.sun.shadow.dispose();
  }
}
