// Public side of a glass station. All of this work is beyond fare control;
// the real MBTA pathway is truncated BEFORE the gate. Units: metres.
import * as T from 'three';

const both=[-1,1];

// The earlier rear wall had luminous opaque rectangles in front of a tiled
// sheet. Keep clear apertures through shadow gaps and door leaves, so the
// MassGIS sight line and the station's current sky remain visible.
export function glassPortal(k,p,c,signs){
 const {m,across,box,beam,plate,tube,dot,decal,horizontal,tilt}=k;
 const {top:t,rear:z,room:w,roomHeight:h,id}=p;
 const gov=id==='gover',trim=gov?m.pale:c.beam,sill=.146,wallTop=t+h;
 const doorW=1.124,frameW=2*doorW,head=2.304;
 // Double pair of narrow leaves in an aluminum and EPDM frame. The glass
 // planes have no depth-writing front plate, including on Low.
 const exitOnly=decal('door-label',312,94,({fill,label})=>{
  fill('#174334',0,0,312,94);
  label('EXIT',156,48,74,'#eeeae1',281);
 });
 const frosted=decal('door-caution',768,38,({ctx,fill,w,h})=>{
  for(let x=7;x<w;x+=19){
   ctx.beginPath();ctx.fillStyle='#e6e6dc';
   ctx.arc(x,19,x%2?4:7,0,2*Math.PI);ctx.fill();
  }
 });
 across(m.sidelight,z,-w,w,t+head,wallTop);
 for(const d of both){
  const left=d>0?frameW:-w,right=d>0?w:-frameW;
  across(m.sidelight,z,left,right,t+sill,t+head);
  across(m.step,z,left,right,t-.07,t+sill);
  const span=right-left,n=Math.max(1,Math.round(span/1.39));
  for(let j=0;j<=n;j++){
   const x=left+j*span/n;
   box(x,t+h/2,z,.072,h,.145,trim);
   box(x+.03,t+h/2,z-.073,.017,h,.013,m.dull);
   if(j>0&&j<n){
    for(let y=2.29;y<h-.215;y+=1.837){
     tube(x,t+y,z-.145,x,t+y,z-.025,.022,m.dull);
     for(const a of both){
      beam(x,t+y,z-.133,x+a*.151,t+y+.096,z-.028,.016,.018,m.silver);
      dot(x+a*.151,t+y+.096,z-.018,.037,.037,.023,m.silver);
     }
    }
   }
  }
  if(gov){
   // Slender diagonal rods, rather than opaque masonry at City Hall Plaza.
   for(const dir of both)beam(left,t+.117+(dir>0?h-.24:0),z-.10,right,
     t+.117+(dir<0?h-.24:0),z-.10,.041,.039,m.dull);
  }
  for(const y of [sill,1.073])box((left+right)/2,t+y,z,span,.064,.114,trim);
  for(let n=0;n<2;n++){
   const x=d*(n+.5)*doorW,w=doorW-.094;
   across(m.sidelight,z-.006,x-w/2,x+w/2,t+.248,t+head-.096);
   for(const a of both){
    box(x+a*(w/2+.02),t+head*.5,z,.041,head,.089,m.silver);
    box(x+a*(w/2-.003),t+1.217,z-.024,.012,head-.34,.024,m.tar);
    box(x+a*(w/2-.102),t+.982,z-.084,.065,.065,.126,m.fascia);
   }
   box(x,t+.126,z,doorW-.019,.24,.078,m.fascia);
   box(x,t+head-.042,z,doorW-.019,.093,.08,m.silver);
   box(x,t+.984,z-.178,w-.104,.073,.071,m.dull);
   box(x,t+1.013,z-.18,w-.109,.017,.07,m.silver);
   box(x,t+2.143,z-.072,.45,.094,.132,m.lead);
   tube(x,t+2.161,z-.119,x+d*.41,t+2.229,z-.159,.018,m.dull);
   plate(x,t+1.48,z-.025,w-.008,.066,frosted);
  }
  box(d*doorW,t+2.465,z-.106,.498,.164,.127,m.ink);
  plate(d*doorW,t+2.465,z-.174,.485,.147,exitOnly);
  box(d*doorW,t+.014,z-.04,doorW*2,.026,.213,m.dull);
 }
 box(0,t+head+.008,z,w*2,.107,.131,trim);
 box(0,t+head+.124,z,frameW*2+.164,.208,.318,m.dull);
 for(const x of [0,doorW,-doorW])box(x,t+(head+h)/2,z,.061,h-head,.105,trim);
 for(let y=head+1.88;y<h-.29;y+=1.88)box(0,t+y,z,2*w,.076,.106,trim);
 for(const d of both)tube(d*1.218,t+3.156,z-.278,d*1.218,t+h,z-.278,.019,trim);
 box(0,t+2.971,z-.278,3.194,.481,.122,m.ink);
 plate(0,t+2.971,z-.341,3.162,.454,signs.exit);
 // Entry mat with perpendicular drainage ribs, a threshold grate, and a
 // small fall for runoff. Outside paths are not a second playable sidewalk.
 const matEnd=z-.147,matStart=matEnd-1.574;
 horizontal(m.tar,matStart,matEnd,-2.441,2.441,t+.006);
 for(let i=0;i<34;i++)box(0,t+.014,matStart+.031+.046*i,4.88,.009,.013,m.nosing);
 for(const d of both)box(d*2.448,t+.012,z-.934,.017,.014,1.608,m.silver);
 const outside=gov?m.sienna:m.paver;
 horizontal(outside,z+.085,z+6.72,-w-2.36,w+2.36,t+.009,t-.126);
 for(const d of both){
  for(let j=0;j<4;j++){
   const x=d*(2.89+j*1.104),s=z+1.967;
   tube(x,t-.07,s,x,t+1.014,s,.069,m.dull);
   tube(x,t+.934,s,x,t+.964,s,.072,m.silver);
   dot(x,t+1.006,s,.069,.036,.069,m.dull);
   plate(x,t-.021,s,.41,.45,m.contact,tilt(-Math.PI/2,0,0));
  }
 }
}

// Use the scene's own illumination, not a pasted reflection image. Give
// the panes a cool perimeter and grazing-angle reflection from the lights
// inside the headhouse. Avoid extra texture reads or a second frame buffer.
export function lowEGlass(k,profile){
 const mat=k.m.sidelight;
 const pulse={value:new T.Vector4(profile.top,profile.roomHeight,profile.rear,profile.room)};
 mat.transparent=true;mat.depthWrite=false;mat.opacity=.086;
 mat.customProgramCacheKey=()=> 'hall-glass-v1';
 mat.onBeforeCompile=shader=>{
  shader.uniforms.hallSite=pulse;
  shader.vertexShader='varying vec3 hallGlassPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vec4 glassPosition=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    glassPosition=instanceMatrix*glassPosition;
   #endif
   hallGlassPosition=(modelMatrix*glassPosition).xyz;
   #include <project_vertex>`);
  shader.fragmentShader='varying vec3 hallGlassPosition;uniform vec4 hallSite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 P=hallGlassPosition-vec3(0.,hallSite.x,-hallSite.z);
   vec3 V=normalize(hallGlassPosition-cameraPosition);
   vec3 D=vec3(abs(abs(P.x)-hallSite.w),abs(P.y-hallSite.y),abs(P.z));
   vec3 N=D.y<min(D.x,D.z)?vec3(0.,1.,0.):D.x<D.z?vec3(1.,0.,0.):vec3(0.,0.,1.);
   float fr=pow(1.-abs(dot(V,N)),4.);
   vec3 R=reflect(V,N);
   vec3 loc=P+(hallSite.y-1.-P.y)/max(.001,R.y)*R;
   float line=min(abs(loc.x),abs(abs(loc.x)-hallSite.w*.67));
   float lights=(1.-smoothstep(.053,.27,line))*smoothstep(.05,.11,R.y)*
      smoothstep(-19.,-16.,loc.z)*(1.-smoothstep(-.15,.0,loc.z));
   float streak=.5+.5*sin(25.*P.x+sin(14.*P.z)+.27*sin(5.*P.y));
   diffuseColor.a=clamp(diffuseColor.a+.11*fr+.26*lights+.012*streak,.035,.61);
   outgoingLight+=vec3(.10,.135,.12)*fr+lights*vec3(1.55,1.59,1.43);
   #include <opaque_fragment>`);
 };
}
