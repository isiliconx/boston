// A local, approximate reflection field for the two *inner* surfaces of
// each running lane. Their opposing rail, glassy black rubber, yellow
// tread edges and the ceiling have known distances. Evaluate their broad
// reflections in the brushed metal per pixel. No reflection render target,
// city probes or reflections of other people. vShaft is not instanced.
export function brushSteel(m,shaft){
 const phase={value:0};
 const origin={value:shaft.low},spacing={value:shaft.pitch};
 m.customProgramCacheKey=()=> 'porter-skirt-2';
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{beltPhase:phase,beltOrigin:origin,beltSpacing:spacing});
  const vary='varying vec3 vShaft; varying vec2 vPanel;\n';
  s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vShaft=position;
   vPanel=uv;
  `);
  s.fragmentShader=vary+'uniform float beltPhase,beltOrigin,beltSpacing;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 inc=normalize(vShaft-cameraPosition);
   float gaze=max(.12,abs(inc.x));
   float across=1.055/gaze;
   float forward=-inc.z;
   float rise=.525*smoothstep(.62,1.72,vPanel.x-beltOrigin)*(1.-smoothstep(38.61,39.62,vPanel.x-beltOrigin));
   float seam=abs(fract((vPanel.x-beltOrigin-.941)/1.84)-.5);
   float sideHeight=vPanel.y;
   float climb=inc.y-forward*rise;
   float farHeight=sideHeight+across*climb;
   float grazing=1.-gaze;
   float mirrorDist=clamp(sideHeight/max(.055,-climb),0.,across);
   float dir=vShaft.x< -4.72?-1.:1.;
   float tread=(vPanel.x-beltOrigin+forward*mirrorDist)/beltSpacing-dir*beltPhase;
   float smear=clamp(.055+fwidth(tread)*1.24,.061,.38);
   float ripple=1.-smoothstep(.008,smear,abs(fract(tread)-.5));
   float strip=exp(-pow(abs(farHeight-.94)/.175,2.));
   float shadow=exp(-pow(abs(sideHeight-.733)/.114,2.));
   float baseFade=smoothstep(.08,.402,sideHeight);
   vec3 steelTone=vec3(.149,.151,.155)*(1.-.74*strip);
   vec3 lower=vec3(.064,.063,.062)+vec3(.083,.077,.06)*ripple;
   steelTone=mix(lower,steelTone,smoothstep(-.36,.11,farHeight));
   steelTone=mix(steelTone,vec3(.058,.048,.04),smoothstep(.98,1.65,farHeight));
   float band=exp(-pow(abs(sideHeight-.602)/.087,2.));
   float softWhite=mix(.47,.18,smoothstep(.08,.54,gaze));
   vec3 rim=vec3(.94,.967,1.)*softWhite*(.64*band+.34*baseFade);
   rim+=vec3(.076,.089,.116)*grazing*grazing;
   float roll=1.-.11*exp(-seam*48.);
   outgoingLight=roll*(.29*outgoingLight+steelTone*.45+rim*.66)*(.75+.25*baseFade-.27*shadow);
   #include <opaque_fragment>
  `);
 };
 return phase;
}
