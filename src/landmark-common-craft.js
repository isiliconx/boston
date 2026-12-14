/* Architectural close details for the Common: original geometry, not traced imagery. */
import * as T from 'three';

export function churchVestibule({B,C,Q},m){
 const {brick,granite,trim,roof,glass,dark}=m;
 const vc=-7.89,vz=-3.86,rx=3.89,rz=4.22;
 const angles=Array.from({length:17},(_,i)=>-.99+i*1.98/16);
 const vloc=(t,d=0)=>[vc-(rx+d)*Math.cos(t),vz+(rz+d)*Math.sin(t)];
 for(let i=1;i<angles.length;i++){
  const a=angles[i-1],b=angles[i],[x,z]=vloc(a),[X,Z]=vloc(b);
  const len=Math.hypot(X-x,Z-z),yaw=-Math.atan2(Z-z,X-x),t=(a+b)/2;
  for(const [height,lift,mat,dr] of [[1.76,.49,granite,.13],[5.15,3.68,brick,.04],[.13,5.18,granite,.16],[.28,6.28,trim,.36],[.13,6.48,trim,.42],[.12,6.59,trim,.37],[.24,6.73,roof,.42]]){
   const [dx,dz]=vloc(t,dr);B(dx,lift,dz,len+.091,height,.44,mat,yaw);
  }
  const from=[x,6.81,z],next=[X,6.81,Z],peak=[vc+.20,7.75,vz];
  Q(roof,next,from,peak,peak);
  for(const [yy,d,w] of [[-.12,1.12,.31],[.06,.88,.25],[.24,.64,.24],[.42,.4,.24]]){
   const [x,z]=vloc(t,d);B(x,yy,z,len+.25,.19,w,granite,yaw);
  }
 }
 for(const t of [-.86,-.515,0,.515,.86]){
  const [x,z]=vloc(t,.37);
  B(x,.61,z,.67,.26,.68,granite);
  C(x,3.438,z,.177,.222,5.39,trim,18);
  C(x,.887,z,.238,.261,.24,trim,18);
  C(x,6.053,z,.289,.181,.2,trim,18);
  B(x,6.204,z,.58,.14,.59,trim);
 }
 for(const t of [-.674,-.252,.252,.674]){
  const [x,z]=vloc(t,.223),a=-Math.PI/2+t;
  const b=(u,h,d,w,v,l,m)=>B(x+Math.cos(a)*u+Math.sin(a)*d,h,z-Math.sin(a)*u+Math.cos(a)*d,w,v,l,m,a);
  const w=Math.abs(t)>.5?.81:1.03,W=w-.12;
  b(0,3.01,.081,w+.11,2.91,.064,granite);
  b(0,3.07,.126,w,2.73,.048,dark);
  b(0,3.08,.156,W,2.58,.021,glass);
  b(0,4.466,.171,w+.25,.118,.25,trim);
  b(0,1.699,.180,w+.27,.147,.25,granite);
  for(const u of [-W*.42,-W*.14,W*.14,W*.42])b(u,3.078,.187,.034,2.58,.061,trim);
  for(let j=0;j<6;j++)b(0,1.834+j*.478,.188,W,.038,.051,trim);
  b(0,3.09,.191,W,.073,.058,trim);
 }
}

export function bronzePatina(m,v){
 m.color.set(v===2?0x4e544d:v===1?0x776c58:0x706652);
 m.emissive.set(v===2?0x4e5145:v===1?0x7e705c:0x796a55);
 m.emissiveIntensity=v===2?.16:v===1?.29:.249;
 m.roughness=.47+v*.066;m.metalness=.47-v*.05;
 // Use authored vertex positions, before the whole district's rotation and
 // translation. Discoloration therefore stays fixed to the object outdoors.
 m.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 reliefPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nreliefPoint=position;');
  sh.fragmentShader='varying vec3 reliefPoint;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat pat=sin(reliefPoint.x*15.7+sin(reliefPoint.y*4.3)*1.5)*sin(reliefPoint.y*11.7+reliefPoint.z*7.3);\nfloat rough=sin(dot(reliefPoint,vec3(45.6,39.0,24.8)))*sin(reliefPoint.y*76.0);\ndiffuseColor.rgb*=1.06+.17*pat+.047*rough;\ndiffuseColor.rgb+=vec3(.012,.020,.016)*max(0.,pat);');
 };
 m.customProgramCacheKey=()=> 'common-patina-r3';
 return m;
}

export function shawFigures({R,Q},m,send,height){
 const {dark,bronze,rim}=m;
 // Bronze pocket beneath the curved entablature.
 Q(dark,[-2.47,1.51,.059],[2.47,1.51,.059],[2.47,4.06,.059],[-2.47,4.06,.059]);
 for(let j=0;j<24;j++){
  const a=-2.47+j*4.94/24,b=a+4.94/24;
  const c=x=>4.08+.555*Math.sqrt(Math.max(0,1-(x/2.51)**2));
  Q(dark,[a,4.052,.060],[b,4.052,.060],[b,c(b),.060],[a,c(a),.060]);
 }
 const ell=(M,x,y,z,rx,ry,rz,a=0)=>{
  const g=new T.SphereGeometry(1,12,8).scale(rx,ry,rz).rotateZ(a).translate(x,y,z)
   .rotateY(Math.PI+.21).translate(-79.6,height,-111.8);
  send(g,M);
 };
 // Two overlapping ranks: the cuffs, packs, jaws, caps and bent legs
 // project by different amounts. The bodies flank the horse instead of
 // printing a flat and unreadable ribbon of figures.
 for(let row=0;row<2;row++)for(let i=0;i<11;i++){
  const x=-2.20+i*.427+row*.132;
  if(x>2.28||row===0&&i>=3&&i<=6)continue;
  const h=2.09+(i%3)*.085+row*.28,b=.119+(1-row)*.066,a=(i%4-1.5)*.085,m=i%3===1?rim:bronze;
  ell(m,x+.021,h+.73,b,.101,.135,.098,a);
  ell(m,x-.074,h+.682,b+.022,.075,.047,.071,.31);
  ell(rim,x-.086,h+.737,b+.016,.043,.031,.053,-.37);
  ell(rim,x-.014,h+.837,b+.028,.152,.039,.105,-.112);
  ell(m,x+.019,h+.893,b,.130,.061,.093,-.132);
  ell(m,x+.048,h+.407,b,.147,.244,.118,a-.15);
  ell(dark,x+.175,h+.396,b-.027,.104,.239,.075,-.32);
  R([x-.056,h+.551,b+.073],[x-.151,h+.337,b+.121],.053,m,8);
  R([x-.151,h+.337,b+.121],[x-.237,h+.424,b+.074],.041,m,7);
  ell(rim,x-.248,h+.424,b+.077,.051,.041,.055,-.374);
  R([x+.126,h+.528,b+.061],[x+.188,h+.307,b+.077],.049,m,7);
  R([x+.184,h+.31,b+.076],[x+.244,h+.208,b+.067],.036,m,7);
  const k=(i%4-1.5)*.099,g=h-.391,bk=b+.048;
  R([x-.024,h+.188,bk],[x-.106+k,h-.064,bk],.062,m,7);
  R([x-.106+k,h-.064,bk],[x-.157+k*1.49,g,bk],.050,m,7);
  ell(m,x-.212+k*1.48,g-.019,bk,.117,.058,.063,a*.38);
  R([x+.06,h+.185,b-.01],[x+.181-k,h-.033,b-.01],.06,m,8);
  R([x+.181-k,h-.033,b-.01],[x+.224-k*1.36,g+.039,b],.043,m,7);
  ell(m,x+.169-k*1.36,g-.002,b,.082,.046,.063,.19);
  for(let j=0;j<4;j++)ell(rim,x+.064,h+.534-j*.082,b+.115,.018,.020,.020,0);
 }
 // The horse's shoulders and quarters are rounded, with a more recessed
 // hind leg, jointed hock, individual hooves, bridle, rider and coat.
 ell(bronze,.13,2.70,.243,.69,.347,.202,.04);
 ell(rim,-.32,2.79,.243,.310,.306,.163,.14);
 ell(bronze,.57,2.67,.236,.295,.282,.169,-.241);
 ell(rim,-.468,2.99,.274,.257,.451,.140,-.488);
 ell(rim,-.768,3.243,.276,.251,.148,.128,.23);
 ell(rim,-.865,3.177,.281,.153,.105,.103,.451);
 ell(bronze,-.989,3.132,.277,.092,.074,.084,.083);
 ell(rim,-.656,3.410,.271,.049,.121,.049,.22);
 ell(bronze,-.724,3.410,.243,.041,.100,.037,.45);
 ell(dark,-.366,3.080,.271,.102,.336,.125,-.528);
 ell(dark,-.849,3.302,.350,.029,.026,.024,0);
 R([-.967,3.154,.357],[-.705,3.257,.361],.013,dark,5);
 R([-.780,3.208,.357],[-.076,3.362,.367],.015,rim,5);
 ell(bronze,.044,2.926,.362,.266,.154,.079,-.034);
 ell(rim,.083,3.207,.372,.155,.298,.122,-.049);
 ell(rim,.051,3.581,.361,.105,.122,.094,-.092);
 ell(rim,-.005,3.575,.419,.057,.037,.052,.24);
 ell(rim,.044,3.704,.367,.138,.076,.102,-.071);
 ell(rim,-.015,3.654,.391,.133,.035,.132,-.109);
 R([.025,3.346,.432],[-.082,3.248,.477],.064,bronze,8);
 R([-.085,3.246,.478],[-.275,3.332,.431],.042,rim,8);
 ell(rim,-.271,3.338,.435,.049,.047,.047,-.012);
 R([.061,3.067,.447],[.169,2.727,.509],.081,bronze,8);
 R([.169,2.728,.509],[.088,2.589,.454],.049,rim,8);
 ell(rim,.026,2.572,.478,.102,.044,.062,.12);
 for(const [x,y,X,Y,U,V,d] of [[-.32,2.566,-.43,2.299,-.65,1.926,.344],[-.2,2.65,-.18,2.19,-.28,1.85,.229],[.53,2.599,.498,2.153,.688,1.898,.286],[.594,2.643,.74,2.217,.83,1.931,.218]]){
  R([x,y,d],[X,Y,d+.023],.078,bronze,8);
  R([X,Y,d+.023],[U,V,d+.041],.053,rim,8);
  ell(rim,U-.038,V-.025,d+.045,.092,.047,.064,-.133);
 }
 R([.655,2.746,.219],[.857,2.52,.219],.09,dark,8);
 R([.857,2.521,.218],[.895,2.185,.239],.068,dark,8);
 // Winged allegory shown above the column; modeled feathers catch grazing light.
 ell(bronze,-.299,4.139,.111,.427,.125,.107,-.161);
 ell(rim,-.722,4.219,.149,.092,.077,.062,.127);
 for(let i=0;i<10;i++){
  const a=.15+i*.057;
  ell(bronze,.10+a*.37,4.23+a*.09,.104-a*.03,.32,.032,.050,.341-a*.34);
  ell(rim,.04-a*.281,4.099+a*.01,.118,.263,.023,.047,-.127-a*.389);
 }
 ell(bronze,.052,4.04,.120,.249,.078,.079,-.384);
 R([-.550,4.14,.162],[-.954,4.167,.167],.029,rim,8);
}

// Local material coordinates follow the scene under a parent transform.
// Noise at independent scales avoids repeating checkerboards and leaves the
// meshed roads and topography exactly where the GIS placed them.
export function groundWeathering(m,kind){
 const base=String.raw`
  varying vec3 finishPoint;
  float groundRand(vec2 p){
    p=fract(p*vec2(.1031,.1030));
    p+=dot(p,p.yx+33.33);
    return fract((p.x+p.y)*p.x);
  }
  float groundNoise(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(groundRand(i),groundRand(i+vec2(1,0)),f.x),
               mix(groundRand(i+vec2(0,1)),groundRand(i+vec2(1,1)),f.x),f.y);
  }
  float fineGrit(vec2 p,float frequency){
   return (groundNoise(p*frequency)-.5)*(1.-smoothstep(.33,1.25,max(length(dFdx(p)),length(dFdy(p)))*frequency));
  }
 `;
 const finish={
  sod:String.raw`
   vec2 p=finishPoint.xz;
   float perlinA=groundNoise(p*.139+vec2(19,202));
   float perlinB=groundNoise(p*.624+vec2(35,7));
   float worn=groundNoise(p*2.2+vec2(8,-11));
   float rough1=groundNoise(p*6.84); float fine=fineGrit(p,35.);
   float blade=fineGrit(p*vec2(.66,1.88),134.);
   float swath=groundNoise(p*vec2(.32,.12)+vec2(6.1,14.5));
   float mixshade=.63+.49*perlinA+.37*perlinB+.13*(worn-.5)+.17*fine+.39*blade+.08*(swath-.5);
   diffuseColor.rgb*=mixshade;
   vec3 living=vec3(.052,.126,.024);
   vec3 roots=vec3(.138,.111,.068);
   float moss=smoothstep(.12,.81,.61*perlinB+.3*perlinA+.09*worn);
   diffuseColor.rgb=mix(diffuseColor.rgb,living,moss*.306);
   float bare=smoothstep(.67,.90,perlinB*.68+rough1*.2+worn*.12);
   diffuseColor.rgb=mix(diffuseColor.rgb,roots,bare*.34);
  `,
  road:String.raw`
   vec2 p=finishPoint.xz;
   float paveAge=groundNoise(p*.414)*.56+groundNoise(p*1.43)*.32+groundNoise(p*3.9)*.12;
   float tarmac=groundNoise(p*vec2(.065,.071)+vec2(3,-5));
   float chip=fineGrit(p,43.)*.40+fineGrit(p,116.)*.34;
   float rut=sin(finishPoint.z*.84+finishPoint.x*.346);
   float soot=smoothstep(.32,.65,paveAge)*.13+.055*tarmac;
   float mixshade=.76+.40*paveAge-soot+chip+rut*.022;
   diffuseColor.rgb*=mixshade;
   diffuseColor.rgb+=vec3(.013,.009,.004)*max(0.,paveAge-.38);
  `,
  path:String.raw`
   vec2 p=finishPoint.xz;
   float damp=groundNoise(p*.45+6.9)*.63+groundNoise(p*1.72)*.26+groundNoise(p*5.3)*.11;
   float chipped=fineGrit(p,45.)*.18+fineGrit(p,109.)*.14;
   float dirt=1.-smoothstep(.14,.42,damp);
   diffuseColor.rgb*=.80+.24*damp+chipped-.07*dirt;
   diffuseColor.rgb += dirt*vec3(.001,.0005,-.002);
  `,
  paint:String.raw`
   vec2 p=finishPoint.xz;
   float wearing=groundNoise(p*11.)*.61+groundNoise(p*1.42)*.24+groundNoise(p*37.)*.15;
   float fine=fineGrit(p,96.);
   float fade=smoothstep(.22,.59,wearing);
   float rut=.67+.25*groundNoise(p*.73);
   vec3 aggregate=vec3(.084,.077,.071);
   diffuseColor.rgb=mix(aggregate,diffuseColor.rgb,fade*clamp(rut+.17*fine,0.,1.));
  `
 }[kind];
 m.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 finishPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinishPoint=position;');
  sh.fragmentShader=base+sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n'+finish);
 };
 m.customProgramCacheKey=()=> 'common-wear-'+kind+'-4';
 return m;
}
