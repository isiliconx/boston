/**
 * Shared architectural material detail. Evaluated in metres, the stains and
 * roughness follow the stone under the player's eye instead of vibrating in
 * camera space. This module never reads a network or renders a reference photo.
 */
export const finishMicroGLSL = `
 float finishHash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
 }
 float finishNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(finishHash(i),finishHash(i+vec2(1,0)),f.x),
             mix(finishHash(i+vec2(0,1)),finishHash(i+vec2(1,1)),f.x),f.y);
 }
 float finishOctaves(vec2 p){
  return finishNoise(p)*.522+finishNoise(vec2(p.y,-p.x)*2.05+16.42)*.311
   +finishNoise(vec2(-p.x,p.y)*4.16-18.73)*.167;
 }
 // Microscopic grit should fade to its mean in the distance, not speckle.
 float finishGrain(vec2 p,float scale){
  vec2 t=p*scale;
  return (finishNoise(t)-.5)*exp(-length(fwidth(t))*1.53);
 }
 vec2 finishStone(vec2 p,vec3 at,vec3 facing,float age){
  float field=finishOctaves(p*.76+vec2(13.78,42.1));
  float pore=finishGrain(p,104.)*.136+finishGrain(p,33.)*.09+finishGrain(p,9.8)*.075;
  float vertical=finishOctaves(vec2(p.x*3.72+sin(p.y*.19)*.23,p.y*.254)+.62);
  float streak=smoothstep(.617,.794,vertical)*(.24+.76*field);
  float spread=smoothstep(.34,.74,finishOctaves(p*.193+vec2(12.2,40.6)));
  // Slow capillary soak at the foot of a facade, not a vignette on the view.
  float ground=1.-smoothstep(.09,1.98+spread*.54,max(.0,at.y));
  float salt=smoothstep(.65,.814,field)*ground*(.42+.58*spread);
  float dirty=age*mix(streak*.29+ground*spread*.344,streak*.169+spread*.187,facing.y);
  float light=1.+pore+(field-.5)*.20-dirty+salt*.078;
  return vec2(light,clamp(dirty+salt*.25,0.,.56));
 }
 vec2 physicalJoint(float x,float ab){
  // Integrate smoothed near edge with a normalized pixel footprint. This is
  // geometry-space contrast; long seam lines should stay stable in motion.
  float w=max(.002,ab);
  return vec2(smoothstep(.008-w,.018+w,x),smoothstep(.022-w,.038+w,x));
 }
 vec3 streetSetts(vec2 p,float wet){
  // 28–34 cm courses, subtly varying with real installed stone. Random
  // joints within split pairs avoid the square-checkerboard look on approach.
  p.y+=.046*sin(p.y*.843)+.073*sin(.61*p.x+.343*p.y);
  float yy=p.y/.294,row=floor(yy),co=finishHash(vec2(row,44.));
  float xx=p.x/.481+co*.93+.502*mod(row,2.);
  float group=floor(xx/2.),split=.65+.67*finishHash(vec2(group,row));
  float q=mod(xx,2.);float unit=2.*group+step(split,q);
  float normal=finishHash(vec2(unit,row)),s=finishOctaves(vec2(unit*.286,row*.377)+17.);
  float mid=finishHash(vec2(unit+4.43,row-1.23)),grain=finishGrain(p,175.)*.143+finishGrain(p,81.)*.176+finishGrain(p,17.)*.228;
  float edgeX=min(min(q,2.-q),abs(q-split))*.481,edgeY=min(fract(yy),1.-fract(yy))*.294;
  float grit=(finishNoise(p*11.8)-.5)*.0074;
  float dist=min(edgeX,edgeY)+grit;
  float aa=clamp(length(fwidth(p))*.51,.001,.063);
  vec2 bevel=physicalJoint(dist,aa);
  float gritField=finishOctaves(p*3.31+vec2(.42,15.67));
  float drainage=finishOctaves(p*.221+finishNoise(p*.36)*.28);
  vec3 lightGray=vec3(.97,.96,.928),buff=vec3(.95,.869,.737),mineral=vec3(.742,.758,.726);
  vec3 tint=mix(buff,lightGray,smoothstep(.21,.69,normal));
  tint=mix(tint,mineral,(1.-smoothstep(.13,.32,mid))*.77);
  float tone=.828+.31*normal+(s-.5)*.19;
  float dirty=(smoothstep(.47,.78,drainage)*.159+.029)*(1.-gritField*.62);
  float amp=tone+grain-dirty;
  vec3 stone=tint*amp;
  // Side-lit chipped lips are lighter than the narrow, mottled fill.
  vec3 lip=tint*(amp+.025+max(0.,grit)*3.11);
  vec3 sand=vec3(.647,.608,.522)*(.824+.265*gritField);
  vec3 color=mix(sand,mix(lip,stone,bevel.y),bevel.x);
  return color*(1.-wet*(.16+.122*drainage));
 }
`;
