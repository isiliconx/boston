import * as T from 'three';
// Analytic lighting for the continuous row of ceiling diffusers. Each car can be
// a hundred metres away from the player's eye: a single following point light
// cannot light its aisle or reflect properly in the stainless trim. Work in the
// car's own axes so articulation, curves and camera position all affect the glints.
const code=`
 varying vec3 vTrainLocal;
 varying vec3 vTrainLook;
 varying vec3 vTrainNormal;
 uniform vec4 railVolume;
 uniform vec3 railLight;
 uniform vec3 railDoor;
 uniform vec3 railSurface;
 uniform vec4 railEnv;
 uniform vec3 railMotion;
 uniform vec4 railStock;
 float railHash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1033,.1091,.137));
  a+=dot(a,a.yzx+23.31);return fract((a.x+a.y)*a.z);
 }
 float railNoise(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(railHash(i),railHash(i+vec2(1.,0.)),f.x),
    mix(railHash(i+vec2(0.,1.)),railHash(i+1.),f.x),f.y);
 }

 float detailFade(float x,float scale){
  return 1.-smoothstep(.16,.58,fwidth(x)*scale);
 }
 float dash(float z,float period,float width){
  float d=abs(fract(z/period+.5)-.5)*period;
  return 1.-smoothstep(width,width+fwidth(z)+.0001,d);
 }
`;
const response=`
 vec3 rp=vTrainLocal,rv=normalize(vTrainLook),rn=normalize(vTrainNormal);
 if(dot(rn,rv)<0.)rn=-rn;
 vec3 rr=reflect(-rv,rn);
 float rside=abs(rp.x);
 float ry=rp.y-railVolume.z;
 float ceiling=railVolume.y;
 float height=ceiling-rp.y;
 float vl=clamp(dot(rn,rv),0.,1.);
 float facing=pow(1.-vl,3.);
 float wallGap=max(0.,railVolume.x-rside);
 float spill=0.,specularStrip=0.,contour=0.,enamelStrip=0.;
 for(int ri=0;ri<2;ri++){
  float sx=railVolume.x*abs(railStock.x)*(ri==0?-1.:1.);
  vec2 v=vec2(sx-rp.x,height);
  float r2=dot(v,v)+.021;
  float cosL=dot(rn.xy,v)*inversesqrt(r2);
  float distAtt=inversesqrt(.53+r2);
  float flux=(.072+.78*max(.0,cosL))*distAtt;
  float longitudinal=1.-.086*dash(rp.z,1.36,.023);
  spill+=flux*longitudinal*mix(.52,1.,smoothstep(-.10,.19,height));
  // Distance to the image of a line light in a reflective surface.
  float t=height/max(.0001,rr.y);
  float work=abs(rp.x+t*rr.x-sx),hitZ=rp.z+rr.z*t;
  float edge=(1.-smoothstep(railVolume.w-.32,railVolume.w+.08,abs(hitZ)))*step(.0,rr.y);
  float blur=railSurface.y;
  float width=railSurface.x==2.?(.049+abs(t)*.028):(.022+abs(t)*blur*.12);
  float lobe=work/max(.005,width);
  float field=1./(1.+lobe*lobe);
  float gaps=(1.-.58*dash(hitZ,1.36,.012));
  // Diffusers are broad luminaires with two soft shoulders and a narrower
  // core. The slot geometry may be resolved, but the image broadens with
  // the physical reflector-to-lens distance.
  enamelStrip+=edge*gaps*exp(-work*work/(.0021+.00145*min(16.,t*t)));
  specularStrip+=edge*field*gaps;
  contour+=edge/(1.+25.*work*work);
 }
 float endwall=1.-.24*smoothstep(railVolume.w-1.36,railVolume.w+.09,abs(rp.z));
 float floorFade=smoothstep(-.12,.26,ry);
 float nearWall=smoothstep(.0,.43,wallGap);
 float rim=1.-smoothstep(.0,.095,abs(height));
 float occlusion=endwall*(.73+.27*nearWall)*(.63+.37*floorFade);
 // The two halves of some articulated cars have the doorway pattern mirrored.
 // On the inner wall use the handed set, retaining the symmetric nearest
 // position for ceiling reflections.
 float bill=rp.z;
 if(railStock.w>1.5&&rp.x<0.)bill=-bill;
 float doors=railStock.w>1.5?min(abs(bill-railDoor.x),min(abs(bill-railDoor.y),abs(bill-railDoor.z))):
    min(abs(abs(bill)-railDoor.x),min(abs(abs(bill)-railDoor.y),abs(abs(bill)-railDoor.z)));
 float bay=smoothstep(.64,.91,doors);
 float grain=.5+.5*sin(733.*rp.z+sin(rp.x*437.)+sin(541.*ry)*.72);
 // Long stretches of cool fluorescent platform light and periodically
 // placed service lights wash over the side of a moving carriage.
 float under=railEnv.x,night=railEnv.y,platform=railEnv.z;
 float stationMix=under*platform;
 float phase=(railMotion.x-rp.z)*.736;
 float bar=.5+.5*cos(phase);
 float pool=bar*bar*bar;
 float outsideLight=(1.-night)*(1.-under);
 float exitSide=mix(1.,smoothstep(-.68,.54,rp.x*railMotion.y),step(.05,abs(railMotion.y)));
 float doorSpill=railEnv.w*platform*(1.-smoothstep(.46,1.62,doors))*exitSide;
 float trainShadow=.055*pool*stationMix+.105*pool*pool*under*(1.-platform);
 vec3 tint=railLight+vec3(.056,.079,.103)*outsideLight;
 tint*=1.+trainShadow+.06*doorSpill;
 float interior=railSurface.x;
 float closeBay=1.-smoothstep(.035,.16,abs(rp.x)-railVolume.x+.19);
 float ledgeLine=railStock.y-.045-rp.y;
 float windowContact=abs(rn.x)*closeBay*step(0.,ledgeLine)*exp(-max(0.,ledgeLine)*19.);
 float jambDepth=abs(rn.z)*(1.-smoothstep(.14,.49,wallGap));
 float jambContact=jambDepth*(.36+.64*exp(-abs(rp.y-railStock.y)*2.8));
 float footContact=(1.-smoothstep(.015,.075,ry))*(.15+.65*smoothstep(.42,1.09,rside));
 bool crrc=railMotion.z<-.5;
 float gloss=railSurface.z;
 vec3 strip=vec3(1.08,1.035,.962)*(specularStrip*gloss+contour*gloss*.124);
 // Allow a broad white reflection of the square fluorescent housings along
 // brushed stainless, and warm/cool spill on the near sides of the handrails.
 float edgeBright=.016+.088*facing;
 vec3 bounced=diffuseColor.rgb*tint*(.066+spill*.429)*occlusion;
 float wallLamp=1.-smoothstep(.16,.678,abs(rside-railVolume.x*.70));
 float warmEdge=1.-smoothstep(.08,.63,abs(rside-railVolume.x*.57));
 vec3 finish=outgoingLight;
 if(interior>.5){
  float base=1.;
  if(interior>1.5&&interior<2.5){
   // Rubber deck. A dull worn lane down the centre, dark footprint under
   // seats and equipment; highlights are elongated towards the far bulkhead.
   float foot=1.-smoothstep(.06,1.,rside);
   float shadeSeat=smoothstep(.51,1.,rside)*bay;
   if(crrc){
    // The dark insert follows both seat banks, broken at vestibules.
    float border=railVolume.x-.693;
    float band=smoothstep(border-.019,border+.004,rside);
    shadeSeat=(.53*band+.47*smoothstep(border-.23,border+.085,rside))*smoothstep(.676,.923,doors);
   }
   float scatter=railNoise(rp.xz*vec2(4.02,2.74));
   float fine=railNoise(rp.xz*vec2(50.8,45.1));
   float dirt=.82+.174*foot-.47*shadeSeat;
   float tread=railNoise(vec2(rp.x*11.7,rp.z*10.1));
   float crossWear=1.-smoothstep(.11,.87,doors);
   float ledge=shadeSeat*(1.-smoothstep(-.015,.115,ry));
   // Waxy cross-aisle scuffs near entry and darker grime at the skirting.
   float dirtStreak=railNoise(rp.xz*vec2(7.6,26.3));
   float grime=.022*crossWear*railNoise(rp.xz*vec2(17.,5.));
   dirt*=1.-.14*ledge-.11*dirtStreak*crossWear;
   float darkFleck=railHash(floor(rp.xz*vec2(103.,109.)));
   float lightFleck=1.-smoothstep(.098,.28,length(fract(rp.xz*vec2(103.,109.))-.5));
   float small=detailFade(rp.x,123.)*detailFade(rp.z,123.);
   float broad=pow(max(.0,1.-abs(rr.x)*1.01-abs(rr.y-.16)*.48),4.);
   float seam=dash(rp.z+.30,1.52,.0013);
   float wax=clamp(.64+.33*scatter+.22*fine,0.,1.18);
   finish=(finish*.80+bounced*.95+vec3(.0061,.0060,.0057))*dirt*(1.-.15*seam*detailFade(rp.z,9.));
   finish+=strip*(.12+.19*foot)*wax*(1.-shadeSeat*.90);
   finish+=tint*.036*enamelStrip*(.23+.48*foot)*wax*(1.-shadeSeat*.90);
   finish+=vec3(.019,.018,.016)*broad*(.28+foot)*wax;
   finish+=vec3(.038,.036,.031)*doorSpill*smoothstep(.07,1.28,rside);
   finish=finish*(.792+.21*scatter+.141*fine+.066*tread-grime);
   finish+=vec3(.028,.026,.023)*lightFleck*step(.79,darkFleck)*small*(1.-.67*shadeSeat);
   if(railStock.w>.5&&railStock.w<1.5){
    // Fine longitudinal ribs in the CAF rubber aisle. At a distance the
    // derivative blends to the unpatterned effective roughness.
    float ribs=cos(rp.x*762.);
    finish*=1.+.115*ribs*detailFade(rp.x,99.);
   }
   if(crrc){
    // A broad, coloured fluorescent reflection over a waxed charcoal path.
    // Keep the grained rubber at foot distance, not coarse tar at mid-car.
    float path=1.-smoothstep(.3,.84,rside);
    float lip=pow(max(0.,1.-abs(rside-.532)*1.42),2.);
    float field=(.45+.55*path)*(.54+.28*broad+.18*lip);
    vec3 flake=vec3(.060,.071,.080)*field*(.94+.083*scatter+.06*fine);
    finish=finish*vec3(.61,.65,.684)+flake*.78*(1.-shadeSeat);
    finish+=vec3(.009,.012,.014)*(.82+.18*fine);
    finish*=.83-.49*shadeSeat;
    float floorVariation=(.93+.13*railNoise(rp.xz*vec2(1.71,1.83)));
    finish=finish*vec3(.932,.917,.873)*floorVariation;
   }
   if(railStock.z>.5)finish=finish*.73+vec3(.0027,.004,.007);
  }else{
   float lambert=1.-max(0.,-rn.y)*.11;
   float upper=smoothstep(-.26,-.055,-height);
   float slot=1.-.26*(1.-smoothstep(.0,.081,abs(height-.044)));
   float cove=(1.-smoothstep(0.,.43,abs(rside-railVolume.x*.527)))*upper;
   float cavity=mix(1.,slot,upper);
   switch(int(interior)){
    case 3:{ // moulded seats, shadowed return and narrow specular rim
     base=.66+.34*max(0.,rn.y);
     finish=finish*occlusion*.81+bounced*.86;
     finish*=base*(1.-windowContact*.156);
     float glazeVariation=.82+.18*railNoise(rp.zy*vec2(17.9,27.));
     finish*=glazeVariation+.027;
     if(railMotion.z>.5){
      // Fleet-specific moquette: woven flecks on the legacy Red seats.
      vec2 uv=vec2(rp.z,ry+.819*rside);
      vec2 st=uv*vec2(117.,139.);
      vec2 tuft=fract(st)-.5;
      float thread=railHash(floor(st));
      float nap=(.66+.53*thread)*(.88+.24*railNoise(uv*29.));
      vec3 yarn=thread>.93?vec3(.60,.41,.17):thread>.79?vec3(.11,.26,.28):thread>.63?vec3(.39,.19,.20):vec3(.102,.081,.12);
      float chenille=1.-smoothstep(.13,.38,length(tuft*vec2(.85,1.65)));
      finish=mix(finish*.84+vec3(.025,.021,.023),(finish*nap+yarn*chenille*.41),detailFade(uv.x,87.));
      finish+=strip*.074;
     }else{
      float curl=1.-smoothstep(.0,.090,abs(ry-.445));
      finish+=strip*.29+vec3(.039,.031,.026)*facing+diffuseColor.rgb*tint*.035*enamelStrip;
      if(railStock.z>.5){
       // Dark molded shells and a hard specular flick from the inboard
       // turnover. Keep navy in the deepest Blue Line shadow.
       float shallow=1.-smoothstep(.08,.23,abs(ry-.37));
       float nip=pow(max(.0,1.-abs(rr.x)*.77-abs(rr.y-.26)*.48),8.5);
       finish=finish*.84+strip*.39+vec3(.122,.175,.196)*nip*shallow;
      }
      finish+=vec3(.025,.019,.013)*curl*wallLamp;
     }
     if(crrc){
      float crest=pow(1.-vl,3.)*.069+.012*max(0.,rn.y);
      float crease=pow(max(0.,1.-abs(ry-.539)*3.9),2.)*.19;
      finish=finish*vec3(.677,.491,.49)*(1.-crease)+diffuseColor.rgb*vec3(.094,.007,.009);
      finish+=vec3(1.,.68,.61)*crest*.28+vec3(1.,.67,.58)*strip*.077;
     }else if(railStock.w>.5&&railStock.w<1.5){
      float grain=railNoise(vec2(rp.z*118.,rp.y*153.));
      finish=finish*vec3(.777,.886,.848)*(.955+.077*grain)+diffuseColor.rgb*vec3(.005,.022,.017);
     }
     break;
    }
    case 4: // tubular or folded strip
     // A narrow vinyl highlight rides on the yellow/steel tube as the eye
     // moves. The inside face sees the cream ceiling, not a flat sky probe.
     float longitudinal=pow(max(.0,1.-abs(rr.x-.42*sign(rp.x))*.74),13.);
     float swath=smoothstep(-.43,.38,rr.y)*.066;
     float warm=.107+.031*max(0.,rn.y)+.029*occlusion;
     finish=finish*.78+bounced*.89+tint*diffuseColor.rgb*warm;
     finish*=1.-.16*exp(-abs(height-.128)*13.);
     finish+=strip*(.26+.52*facing)+tint*(.005+swath+longitudinal*.127+.18*pow(abs(dot(rn,normalize(vec3(.52,.71,.21)))),18.));
     if(crrc||(railStock.w>.5&&railStock.w<1.5)){
      vec3 enamel=vec3(.667,.373,.0013);
      float gleam=.25*smoothstep(-.47,.36,rr.y)+.30*pow(1.-vl,4.);
      float body=.68+.37*max(.0,rn.y)+.24*rn.x*sign(rp.x);
      finish=finish*vec3(.535,.354,.021)+enamel*(body+.22*spill)*.363;
      finish+=strip*.049+vec3(.84,.65,.159)*(.09*longitudinal+.24*gleam);
      finish+=vec3(.94,.715,.15)*enamelStrip*.064;
     }
     if(railStock.x<0.){
      // Brushed stainless has a dark core with narrow reflected bands.
      // Shifting the eye moves these across the cross-section.
      float reflection=exp(-abs(rr.y-.49)*14.)*.16+exp(-abs(rr.y+.13)*17.)*.068;
      float bronze=pow(max(0.,1.-abs(rr.x+.31)*.96-abs(rr.y+.24)*.89),15.);
      finish=finish*.56+strip*.23+vec3(.76,.83,.874)*reflection*.61+vec3(.109,.096,.070)*bronze;
     }
     finish*=mix(.64,1.,floorFade);break;
    case 5:{
     // Warm bounced floor / seat color in satin enamel overhead panels.
     float margin=1.-smoothstep(0.,.097,abs(rside-railVolume.x*.44));
     float roll=1.-smoothstep(.0,.17,abs(rside-railVolume.x*.29));
     float shape=.81+.13*wallLamp+.12*roll-.24*margin;
     float scuff=railNoise(rp.xz*vec2(6.4,3.12));
     vec3 indirect=vec3(.145,.101,.076)*(.73+.33*warmEdge)*(.923+.126*scuff);
     finish=(finish*.214+indirect*.88)*shape;
     finish+=vec3(.025,.009,.006)*pow(1.-vl,2.)*roll+vec3(.033,.029,.022)*wallLamp;
     finish+=vec3(.010,.018,.018)*trainShadow;
     float shadowEdge=.66+.34*smoothstep(.0,.37,abs(rside-railVolume.x*.522));
     finish*=shadowEdge*endwall;
     if(railStock.z>.5)finish*=vec3(.78,.90,1.07);
     if(crrc){
      // Reflected rails thin towards the centre seam. Decrease saturation
      // where the large off-white diffusers meet the enamel.
      float soffit=1.-smoothstep(.11,.39,abs(rside-railVolume.x*.46));
      float railT=-.182/min(-.019,rr.y);
      float stripeX=abs(rp.x+rr.x*railT);
      float stripeZ=rp.z+rr.z*railT;
      float broken=.32+.68*exp(-14.*abs(fract(stripeZ/1.36+.43)-.5));
      float streak=exp(-20.*abs(stripeX-railVolume.x*.64));
      float reflected=broken*streak*step(.04,-rr.y);
      float acrylic=.027+.015*railNoise(vec2(rp.x*30.3,rp.z*.63));
      finish=finish*vec3(.78,.757,.726)+vec3(.029,.024,.021)*(.91+.38*soffit);
      finish+=vec3(.291,.131,.003)*(reflected*acrylic*13.3)+vec3(.038,.015,.007)*soffit*pow(1.-vl,2.);
      finish+=vec3(.041,.012,.010)*exp(-abs(rside-railVolume.x*.325)*1.69)*smoothstep(.06,.72,-rn.y);
      finish+=tint*enamelStrip*.037;
     }
     break;
    }
    case 6:{
     float pattern=railNoise(vec2(rp.z*6.,ry*2.5));
     float stretch=railNoise(vec2(rp.z*46.,ry*3.2));
     float vertical=.85+.129*pattern+.077*stretch;
     float kick=smoothstep(.1,.38,ry)*.22+.78;
     // Vertical strip reflections on the brushed inner leaf.
     float bars=exp(-abs(rr.z-.062)*11.)*.021+.027*exp(-abs(rr.z+.42)*14.);
     float edgeStroke=smoothstep(.08,.34,doors);
     float prints=railNoise(vec2(rp.z*11.7,ry*8.7))*.026;
     float lowerErosion=(1.-smoothstep(.11,.37,ry))*.20*railNoise(vec2(rp.z*24.3,ry*71.));
     finish=(finish*.469+bounced*.60+vec3(.036,.033,.031))*vertical*kick;
     finish*=1.-.19*edgeStroke-floorFade*prints-lowerErosion-jambContact*.29;
     finish+=strip*.18+bars+vec3(.013,.014,.015)*facing;
     finish+=tint*enamelStrip*.032;
     break;
    }
    case 7:{
     // Formed stainless insert in the saloon, not a carbody receiving the
     // outside sky contribution. Horizontal brushing catches the warm
     // fluorescent lines, with occlusion at the molded kick and reveal.
     float brushA=railNoise(vec2(rp.z*4.7,rp.y*255.));
     float brushB=railNoise(vec2(rp.z*62.,rp.y*29.));
     float hair=(.90+.13*brushA+.048*brushB);
     float steelImage=exp(-abs(rr.y-.521)*7.84)*.102+exp(-abs(rr.y-.124)*14.4)*.039;
     float strap=pow(max(0.,1.-abs(rr.x-.32*sign(rp.x))*.98),8.5)*.071*enamelStrip;
     float cd=(1.-windowContact*.42-jambContact*.29-footContact*.22);
     finish=(finish*.347+bounced*.475+vec3(.018,.016,.014)*(.65+.35*spill))*hair*cd;
     finish+=tint*steelImage*(.51+.49*brushA)*(1.-windowContact*.34)+strip*.304+tint*strap;
     break;
    }
    default:
     float wash=abs(rn.z)*smoothstep(.13,.83,ry)*smoothstep(.27,.96,rside);
     float surround=.128+.078*wash+.04*max(0.,rn.y);
     float ledgeHeight=railStock.y;
     float gap=abs(rp.y-ledgeHeight);
     float wall=abs(rn.x);
     float revealShadow=.29*wall*exp(-gap*6.8)*step(rp.y,ledgeHeight);
     float capShadow=.23*wall*exp(-abs(doors-.81)*18.1)*smoothstep(.26,1.08,ry);
     float bins=wall*(1.-smoothstep(.10,.37,ry))*.17;
     finish=(finish*(.32+.19*occlusion)+bounced*.516+diffuseColor.rgb*tint*surround*.75)*lambert*cavity;
     float recess=wall*exp(-abs(rp.y-(ceiling-.239))*8.8)*.068;
     float subtle=railNoise(vec2(rp.z*9.1,ry*5.77));
     float blank=(.93+.085*subtle), shadeEnd=.91+.09*endwall;
     finish*=(1.-revealShadow-capShadow-bins-recess-windowContact*.208-jambContact*.234-footContact*.05)*blank*shadeEnd;
     finish+=vec3(.005,.004,.003)*wash;
     finish+=tint*(cove*.179+rim*.010)+strip*.24+vec3(.010)*facing;
     finish*=1.-.089*exp(-abs(height-.145)*19.);
     if(crrc){
      float wall=abs(rn.x)*smoothstep(.10,.42,ry);
      float panel=1.-smoothstep(.13,.213,abs(height));
      float nearShell=smoothstep(.02,.43,wallGap);
      finish+=diffuseColor.rgb*(.012+.016*wall+.013*panel)*vec3(.99,.857,.702);
      finish+=tint*(.024*nearShell+.020*rim);
      // Long ceiling slots pick up the yellow of the nearest support.
      float support=dash(rp.z+railVolume.w-.43,1.36,.042);
      finish+=vec3(.096,.039,.002)*panel*wallLamp*(.52+.48*support);
     }
   }
  }
 }else{
  // Metal on either side: lamps above the platform and the horizon furnish
  // long, soft reflection strips. Fade them around the dirty lower skirt.
  float cabin=smoothstep(.0,.06,wallGap)*smoothstep(-.20,.1,ry);
  float band=exp(-pow(abs(rr.y-.22)*7.,2.))*.109+.045*exp(-pow(abs(rr.y+.13)*14.,2.));
  float reflective=smoothstep(.12,.97,abs(rn.x));
  float uneven=railNoise(vec2(rp.z*2.16,rp.y*3.1));
  float stripY=rr.y+(uneven-.5)*.118;
  float platformStrip=exp(-pow((stripY-.40)*22.,2.))*stationMix;
  float streak=max(0.,1.-abs(stripY-.16)*7.);
  band+=(platformStrip*(.17+.16*pool)+streak*.076*(.22+stationMix))*reflective;
  float dirt=(1.-smoothstep(-.2,.63,ry))*(.72+.28*sin(26.1*rp.z+sin(43.4*rp.z)));
  float scuff=sin(1230.*rp.y+3.7*sin(381.5*rp.y))*detailFade(rp.y,172.);
  finish*=1.-.16*dirt+.022*scuff;
  float rimBar=exp(-abs(rr.y-.18)*8.);
  vec3 insideTrim=tint*diffuseColor.rgb*(.23+.19*rimBar+.081*abs(rn.z));
  finish+=cabin*(strip+bounced*.64+insideTrim);
  finish+=(1.-cabin)*(band+edgeBright*.42)*gloss*vec3(.89,.94,1.)*mix(.5,1.,floorFade);
 }
 if(interior>.5){
   float cool=outsideLight*wallGap*.024;
   float inside=.89+.066*platform+.09*outsideLight;
   finish=finish*inside+vec3(.013,.018,.022)*doorSpill+vec3(.66,.82,1.)*cool;
   finish*=1.+trainShadow*.57;
 }
 outgoingLight=max(vec3(.0),finish*(1.+(grain-.5)*.016*detailFade(rp.z,118.)));
 #include <opaque_fragment>
`;

export function finishStock(m,p){
 const hand=p.id==='type7'||p.id==='type8';
 const d=[...new Set(hand?p.doors:p.doors.map(Math.abs))];
 const railStock={value:new T.Vector4(p.rail===0xd6dad9?-.705:.705,p.windowBottom,p.id==='blue'?1:0,hand?2:p.id==='type9'?1:0)};
 const env={value:new T.Vector4()},motion={value:new T.Vector3(0,0,p.heavyOld||p.id==='red18'?1:p.id==='red'||p.id==='orange'?-1:0)};
 m.deck.userData.railEnv=env;m.deck.userData.railMotion=motion;
 if(!p.heritage){
  // Analytic pendulum in local car axes. Only the flexible rubber loop
  // below the pin moves. All hangers keep one material batch per car.
  const dynamics=m.deck.userData.suspension={value:new T.Vector4()};
  const bounds={value:new T.Vector2(.64*p.width*.5,p.shoulder-.095-.205)};
  m.grip.customProgramCacheKey=()=>'loop-rock-v1';
  m.grip.onBeforeCompile=s=>{
   s.uniforms.loopMotion=dynamics;s.uniforms.anchor=bounds;
   s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
     uniform vec4 loopMotion;
     uniform vec2 anchor;`).replace('#include <begin_vertex>',`#include <begin_vertex>
     float depth=anchor.y-position.y;
     if(abs(abs(position.x)-anchor.x)<.094&&depth>0.&&depth<.384){
       float t=loopMotion.x;
       float phase=t*(5.62+.27*sin(position.z*2.3))+.683*position.z;
       float size=max(0.,depth-.027);
       vec2 tilt=vec2(loopMotion.y+.025*sin(phase),loopMotion.z+.016*cos(phase*.57))*loopMotion.w;
       transformed.xz+=size*tilt;
       transformed.y+=.5*size*dot(tilt,tilt);
     }`);
  };
 }
 const door={value:new T.Vector3(d[0],d[1]??d[0],d[2]??d[0])};
 const envelope={value:new T.Vector4(p.width*.5,p.shoulder-.185,p.floor,p.length*.5-.27)};
 const light={value:p.heritage?new T.Vector3(.89,.735,.52):p.id==='blue'?new T.Vector3(.62,.703,.866):
   p.heavyOld||p.id==='type7'?new T.Vector3(.946,.822,.633):p.id==='type8'?new T.Vector3(.87,.83,.764):
   p.id==='type9'?new T.Vector3(.807,.843,.79):p.id==='orange'?new T.Vector3(.841,.833,.796):new T.Vector3(.867,.831,.754)};
 for(const [key,params]of Object.entries({
  ceiling:[5,.33,.16],leaf:[6,.34,.21],endCap:[1,.4,.10],vent:[7,.345,.28],perforated:[7,.37,.18],doorInset:[7,.27,.38],wallSeam:[1,.52,.025],ceilingTray:[7,.35,.25],ivory:[1,.42,.10],polymer:[1,.55,.062],deck:[2,.54,p.id==='red18'?.46:.242],seat:[3,.315,.255],
  rail:[4,.20,.72],silver:[0,.28,.46],chrome:[0,.15,1.10],shell:[0,.37,p.metal?.41:.19],paint:[0,.45,.22],trim:[0,.42,.28]
 })){
  const material=m[key];
  if(!material)continue;
  const surface={value:new T.Vector3(...params)};
  const multicolored=material.userData.trainSeatAccent;
  const amberColor=multicolored?{value:new T.Color(0xe7ab28)}:null;
  material.customProgramCacheKey=()=>multicolored?'rolling-stock-area-v18/orange-seat':'rolling-stock-area-v18';
  material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{railEnv:env,railMotion:motion,railSurface:surface,railVolume:envelope,railLight:light,railDoor:door,railStock});
   s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    varying vec3 vTrainLocal;
    varying vec3 vTrainLook;
    varying vec3 vTrainNormal;`)
     .replace('#include <project_vertex>',`#include <project_vertex>
     vTrainLocal=position;vTrainNormal=normal;
     vTrainLook=transpose(mat3(modelViewMatrix))*(-mvPosition.xyz);`);
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+code).replace('#include <opaque_fragment>',multicolored?
    '\n vec3 cushionProfile=mix(railSurface,vec3(3.,.335,.251),vSeatAmber);\n'+response.replaceAll('railSurface','cushionProfile'):response);
   if(multicolored){
    // Match the amber plastic's old palette without a second mesh or a
    // separate set of seat positions. Preserve the orange shell defaults.
    s.uniforms.trainSeatAmberColor=amberColor;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n attribute float seatAmber; varying float vSeatAmber;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vSeatAmber=seatAmber;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n varying float vSeatAmber; uniform vec3 trainSeatAmberColor;')
      .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,trainSeatAmberColor,vSeatAmber);')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.33,vSeatAmber);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=1.-vSeatAmber;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat=mix(material.clearcoat,.34,vSeatAmber);
          material.clearcoatRoughness=min(1.,material.clearcoatRoughness+.015*vSeatAmber);
        #endif`);
   }
  };
 }
}
