// Faceted reflections look particularly bad on 30 cm brushed-steel cabinets.
// A local analytical light field describes the gate line, dark skirting and
// long ceiling strips. Evaluate it in world space so highlights move with the
// passenger instead of baking white marks onto the front of every machine.
export function gateSheen(k,p){
 if(!p.paid)return;
 const {m}=k;
 for(const mat of [m.silver,m.fascia,m.metal,m.cladding]){
  mat.roughness=Math.max(mat.roughness,.28);
  mat.customProgramCacheKey=()=> 'hall-stainless-v1';
  mat.onBeforeCompile=shader=>{
   shader.uniforms.hallGate={value:[p.top,p.gate,p.room,p.roomHeight]};
   shader.vertexShader='varying vec3 steelPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    vec4 fixturePosition=vec4(transformed,1.0);
    #ifdef USE_INSTANCING
      fixturePosition=instanceMatrix*fixturePosition;
    #endif
    steelPosition=(modelMatrix*fixturePosition).xyz;
    #include <project_vertex>`);
   shader.fragmentShader=`
    varying vec3 steelPosition;
    uniform vec4 hallGate;
    float brushedStrip(float value,float width){
      return 1.-smoothstep(width*.16,width,abs(value));
    }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 P=steelPosition-vec3(0.,hallGate.x,-hallGate.y);
     vec3 N=inverseTransformDirection(normal,viewMatrix);
     vec3 R=reflect(normalize(steelPosition-cameraPosition),N);
     // Changes in azimuth suggest slender vertical posts between machines.
     float distortion=.009*sin(5.*P.y+P.z*1.34);
     float u=R.x*.83+R.z*.51+distortion+.034*P.x;
     float brushed=sin(413.*P.y+3.*P.z)*sin(137.*P.y+6.*P.x);
     float band=brushedStrip(R.y-.265,.31);
     float dark=brushedStrip(u+.21,.21)+.66*brushedStrip(u-.635,.147);
     vec3 stainless=vec3(.57,.60,.60);
     stainless+=vec3(.39,.39,.34)*brushedStrip(u-.01,.17);
     stainless+=vec3(.27,.27,.26)*brushedStrip(u+.52,.093);
     stainless+=vec3(.24,.19,.14)*brushedStrip(R.y+.46,.27);
     stainless+=vec3(.27,.28,.29)*brushedStrip(R.y-.84,.18);
     stainless-=vec3(.30,.30,.29)*dark;
     float projection=(hallGate.w-P.y)/max(R.y,.085);
     vec3 ceiling=P+projection*R;
     float streak=brushedStrip(min(abs(ceiling.x),abs(abs(ceiling.x)-hallGate.z*.67)),.42);
     float spec=streak*smoothstep(.14,.51,R.y)*(.64+.23*sin(ceiling.z*2.3));
     stainless+=vec3(.65,.69,.71)*spec;
     stainless-=vec3(.09,.08,.075)*band;
     float detail=(1.-smoothstep(1.25,5.,distance(cameraPosition,steelPosition)));
     float fine=brushed*.045*detail;
     float kick=mix(.56,1.,smoothstep(.04,.61,P.y));
     outgoingLight=outgoingLight*max(vec3(.26),stainless+fine)*kick+
        vec3(.031,.035,.035)*max(stainless-.43,vec3(0.));
     #include <opaque_fragment>`);
  };
 }
}
