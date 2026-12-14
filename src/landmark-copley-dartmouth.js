// Looking south, the street does not terminate at a tower. In these
// Boylston/Dartmouth coordinates u follows the block, v heads south.
// Heights and setbacks: municipal roof breaks already in city-world.
export function southOfSquare({mat,flat,put,facade,windows,trim,roofCap,
 glass,glassGlow,frame,terra,copper,tree,light,clock,quality}){
 const steel=mat(0x343c40,.71,.25), stone=mat(0xb18976,.91), limestone=mat(0xcbbcaa,.86),
  cornice=mat(0xc39883,.88),mullion=mat(0x4a4342,.75,.14),top=mat(0x77685d,.88);
 const low=quality==='low';
 // The grid is in metres at the actual length of each face. Using the
 // slab's edge UV (not a stretched screen quad) turns strips at the
 // chamfers, and keeps the corner view from the library continuous.
 const ribbon=mat(0x8b7168,.67,.18);
 ribbon.onBeforeCompile=shader=>{
  shader.uniforms.evening=clock;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 wFloor;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nwFloor=uv;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 wFloor; uniform float evening;')
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 fl=wFloor/vec2(1.38,3.367);
    vec2 pf=fract(fl),ff=max(fwidth(fl),vec2(.004));
    float jazz=fract(sin(dot(floor(fl),vec2(11.1,16.8)))*10571.6);
    float dark=1.-smoothstep(.23,.255+min(ff.y,.24),abs(pf.y-.52));
    float fin=1.-smoothstep(.017,.031+min(ff.x,.19),min(pf.x,1.-pf.x));
    float warm=step(.74,jazz)*.71+step(.965,jazz)*.21;
    vec3 pane=vec3(.048,.078,.115)*(.72+.38*jazz+.64*smoothstep(0.,.78,pf.y));
    float edge=1.-smoothstep(.01,.056+ff.y,abs(pf.y-.81));
    diffuseColor.rgb=mix(diffuseColor.rgb*(.70+.24*pf.y+.27*edge),pane,dark);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.037,.039),fin*.84);
    `)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     totalEmissiveRadiance+=evening*vec3(1.8,.973,.45)*warm*dark*(1.-fin);`);
 };
 ribbon.customProgramCacheKey=()=> 'fenestration-ribbon-v1';

 // 27269 and 27722: Westin Copley Place tower and mechanical penthouse.
 const w=[[-11.5,152.7],[-22.9,145.2],[-71.2,167.6],[-65.1,180.6],[-20.1,184.9],[-14.4,179.7]];
 flat(w,115.6,115.7,ribbon);
 flat(w,115.67,.83,top);
 flat([[-24.2,178.6],[-19.7,174.8],[-17.8,156.5],[-24.2,152.2],[-56.9,167.2],[-52.6,176]],120.36,4.77,top);
 function edge(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],W=Math.hypot(dx,dz);
  // Counter-clockwise in the x/z plane around the hotel, local +z outside.
  const A=facade((a[0]+b[0])/2,0,(a[1]+b[1])/2,-Math.atan2(dz,dx));
  return {A,W};
 }
 for(let i=0;i<w.length;i++){
  const {A,W}=edge(w[i],w[(i+1)%w.length]);
  for(let j=8;j<35;j++)A.b(0,j*3.367+.145,.016,W+.14,.163,.213,top);
  A.b(-W/2,70.18,0,.24,90.66,.25,mullion);
 }
 // 27078: the low corner is well in front of the tower. A cut glass entry,
 // illuminated mezzanine and narrow hotel sign face diagonally into the square.
 const podium=[[31.4,183.9],[36.6,129.1],[26.8,122.1],[-22.9,145.2],[-11.5,152.7],
  [-2.4,153.8],[-4.9,180.8],[-14.4,179.7],[-20.1,184.9],[25.4,188.9]];
 flat(podium,26.16,26.24,stone);flat(podium,26.31,.28,top);
 for(const i of [0,1,2,8,9]){
  const {A,W}=edge(podium[i],podium[(i+1)%podium.length]);
  const corner=i===1,cols=corner?5:Math.ceil(W/5.6),span=W/cols;
  for(const y of [2.84,6.08,8.78,10.92,14.12,17.76,21.35,25.89]){
   A.b(0,y,.075,W+.21,y===8.78?.54:.165,.446,y===8.78?cornice:top);
  }
  for(let j=0;j<cols;j++){
   const x=(j+.5)*span-W/2;
   A.b(x,4.36,.061,span-.04,8.39,.14,j%4===0||corner?light:glass);
   A.b(x,11.69,.069,span-.16,2.36,.16,glass);
   for(const y of [14.78,18.17,23.71]){
    if(corner&&y===18.17)continue;
    A.b(x,y,.049,span-.52,y===23.71?1.13:.65,.14,y===23.71&&j%3===1?light:glass);
    A.b(x,y,.151,.086,1.09,.08,mullion);
   }
   A.b(x-span*.5,12.9,.145,.192,25.92,.28,corner?mullion:cornice);
   for(const o of [-.285,.23])A.b(x+o*span,4.33,.173,.091,8.60,.133,steel);
   if(!low)for(const y of [2.22,4.21,7.13,11.03])A.b(x,y,.191,span,.064,.073,mullion);
  }
  if(corner){
   A.b(0,2.97,.83,6.74,.24,1.73,steel);
   A.text('WESTIN',0,18.34,.29,7.65,2.18,{font:'600 90px Georgia',color:'#faf6ed',w:512,h:124});
   for(const x of [-2.2,2.2])A.b(x,1.4,1.48,.095,2.8,.095,frame);
  }
 }
 // 27088: return along Dartmouth. Paired sash, water table and a deep roof cornice.
 // The original front still faces the plaza; the wing reaches St James.
 flat([[72.7,99.53],[88.8,100.39],[85.3,169.4],[68.6,168.3]],27.19,27.2,limestone);
 const {A:F,W:FW}=edge([72.6,99.5],[68.6,168.3]);
 for(let j=0;j<16;j++){
  const span=FW/16,x=(j-7.5)*span;
  for(const y of [3.65,9.45,13.11,16.77,20.43,24.09]){
   F.b(x,y,.24,2.42,y<5?4.48:2.34,.154,y<5?glassGlow:glass);
   F.b(x,y,.334,.118,y<5?4.48:2.34,.089,frame);
   F.b(x,y+.238,.335,2.42,.076,.11,frame);
   F.b(x,y-1.21,.329,2.68,.125,.355,trim);
  }
  F.b(x,6.44,.312,2.71,.181,.32,trim);
  F.b(x,25.88,.346,1.1,.61,.31,terra);
 }
 for(const y of [1.34,7.02,8,22.08,26.69,27.33,28.47])F.b(0,y,.297,FW+.42,.29,.72,trim);
 F.b(0,29.34,-7.66,FW+.42,2.21,16.21,roofCap);
 // Hotel, office and station blocks beyond the intersection. The middle
 // of the street stays open all the way past the station.
 const block=(u,v,w,d,h,n=0,a=-.055)=>{
  if(n===3){
   const face=facade(u,0,v,a);
   flat([[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,z])=>{
    const [u,,v]=face.p(x,0,z);return [u,v];
   }),h,h+.06,ribbon);
  }else put(u,h/2-.06,v,w,h+.17,d,windows[n].wall,a);
  put(u,h+.18,v,w+.54,.42,d+.54,top,a);
  put(u,h+1.1,v,w*.57,1.67,d*.58,roofCap,a);
 };
 block(104.6,187.2,71.4,17.8,34.2,0,-.056);
 block(-64.86,102.73,30.7,19.3,68.8,0);
 block(-45.54,103.51,8.18,13.91,62.4,0);
 const cap=facade(-64.86,0,102.73,Math.PI-.055);
 for(let i=0;i<14;i++)cap.b(0,68.8+i*.55,0,30.9-i*.95,.593,19.7-i*.83,i<4?trim:copper);
 flat([[222.5,345.2],[226,290.4],[68.5,223.3],[65.3,277.4]],27.8,27.91,windows[1].wall);
 flat([[-26.4,323.9],[32.6,296.9],[35.3,258.1],[10.2,248.8],[-2.7,254.8],
  [-18.4,248.9],[-7.4,272.4],[-31.3,283.7],[-37.5,300.1]],19.2,19.26,windows[2].wall);
 for(const row of [[-15,219,74,31,27,3],[174,243,40,43,110,3],[-95,274,107,95,46,1],
   [7,360,42,20,35.8,2],[116,380,82,46,47.8,1],[79,321,33,43,17.7,3],
   [-18,395,57,26,16,2],[22,432,28,26,16,2],[91,435,52,46,21,1],
   [119,416,27,31,26,1],[-11,486,81,47,17,2],[92,498,74,47,24,0]])block(...row);
 for(const [u,v]of [[37,134],[36,145],[34,154],[33,169],[17,124],[5,130]]){
  tree(u+2.42,v-1.94,6.71+(u%3)*.42,26830+u);
 }
 for(let n=0;n<11;n++){
  // Sidewalk planting on the visual extension of Dartmouth.
  const v=101+n*12.64;
  tree(69.51-v*.026,v,5.53+n%3*.82,27185+n);
  if(n>1)tree(52.71-v*.026,v+.61,5.7+n%4*.72,18051+n);
 }
}
