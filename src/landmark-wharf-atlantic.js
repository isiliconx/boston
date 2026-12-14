// Atlantic Avenue and the landward view from Aquarium. The landscaped
// median is the Greenway between the roads, not another office building.
const direction=Math.PI*.5-.222;
function fac(k,x,z,a=direction){
 const c=Math.cos(a),s=Math.sin(a);
 const p=(u,y,v)=>[x+u*c+v*s,y,z-u*s+v*c];
 const box=(u,y,v,w,h,d,m,extra=0)=>k.box(...p(u,y,v),w,h,d,m,a+extra);
 const rail=(one,two,r,m,detail=8)=>k.rod(p(...one),p(...two),r,m,detail);
 return {p,box,rail};
}
function lowBlock(k,m,x,z,w,d,h,brick=true){
 const f=fac(k,x,z,direction),{box:b,rail}=f;
 const wall=brick?m.brick:m.granitePale,trim=brick?m.granite:m.finish;
 b(0,h*.5,-d*.5,w,h,d,wall);
 b(0,.28,.08,w+.13,.56,.37,m.plinth);
 b(0,h-.041,.08,w+.24,.22,.34,trim);
 b(0,h+.06,-d,w+.13,.183,.17,m.roof);
 const cols=Math.max(3,Math.round((w-.13)/3.61));
 for(let col=0;col<cols;col++){
  const u=-w*.5+(col+.5)*w/cols;
  for(let y=5.0;y<h-1.2;y+=2.975){
   b(u,y,.071,1.27,1.80,.092,m.darkGlass);
   b(u,y+.86,.147,1.48,.15,.17,trim);
   b(u,y-.92,.153,1.54,.115,.23,trim);
   b(u+.02,y,.159,.044,1.71,.061,m.zinc);
   b(u,y-.09,.146,1.22,.048,.064,m.zinc);
  }
  b(u,1.59,.079,2.47,2.75,.083,col%5===0?m.warmGlass:m.hotelGlass);
  b(u,2.92,.165,2.71,.101,.186,trim);
  for(const s of [-1,1])b(u+s*1.25,1.56,.143,.101,2.74,.113,trim);
  b(u,1.518,.152,.039,2.71,.063,m.zinc);
  if(col%3===0)b(u,2.08,.538,1.83,.09,.96,m.slate);
 }
 for(const h0 of [2.94,6.75,h-2.4])b(0,h0,.091,w+.11,.097,.225,trim);
 for(const u of [-w*.48,w*.48])rail([u,.18,.196],[u,h-.04,.196],.057,m.zinc);
}
function office(k,m){
 // Facing Atlantic Avenue: the measured glass face is at local x≈−89 m.
 // Light stone base, two pilasters, red members and notched pediments
 // distinguish this 200 State Street block from the Financial District towers.
 const f=fac(k,-90,5,direction),{p,box:b,rail}=f;
 const base=k.mat(0xaaa9a1,.86),spandrel=k.mat(0x827f76,.79),green=m.paintGreen;
 const red=k.mat(0x70443c,.61,.21),white=k.mat(0x94a9af,.30,.13),refl=k.mat(0x799aab,.27,.12);
 // Base occupies only the correct dense western side of the Surface Road.
 b(0,5.15,-19.0,30.37,10.30,39.5,base);
 b(2.2,27.6,-23.7,27.32,34.6,30.94,m.hotelGlass);
 b(-1.37,31.77,-17.93,21.91,43.32,34.59,m.hotelGlass);
 b(-10.63,25.31,-13.63,9.24,30.10,25.99,m.hotelGlass);
 b(9.75,28.03,-18.32,7.71,37.87,35.01,m.hotelGlass);
 // Step the south face outward above the masonry base; clearly glazed
 // ribbons are recessed in stone piers, not horizontal painted stripes.
 const pos=[[-12.39,-.412,40.02],[-8.93,-.479,46.7],[-5.53,-.344,49.91],[-2.07,.024,53.39],[1.39,.024,53.39],[4.85,.024,53.39],[8.24,-.371,47.10],[11.71,-.570,45.0]];
 for(const [i,[u,v,h]] of pos.entries()){
  b(u,(10.44+h)*.5,v-.128,3.52,h-10.44,.540,base);
  for(let y=12.37;y<h-1.02;y+=3.17){
   const frame=(y>=35.3&&i>=2&&i<=5)?red:m.zinc;
   b(u,y,v+.158,3.14,2.19,.053,(i+Math.round(y*1.7))%5===0?refl:m.hotelGlass);
   b(u,y+.98,v+.216,3.22,.077,.104,frame);
   if((i+Math.round(y*2))%4===1)b(u-.09,y-.17,v+.280,2.99,.11,.033,m.blueGlass);
   b(u,y-1.10,v+.217,3.23,.095,.092,frame);
   b(u,y,v+.217,.071,2.17,.068,m.zinc);
   if((i+Math.round(y))%3===1)b(u-.72,y-.55,v+.204,.17,.91,.039,white);
   if(i<6)b(u+1.62,y,v+.198,.065,2.29,.143,frame);
  }
 }
 for(const v of [-.279,.325])for(const U of [-14.773,13.792]){
  b(U,26.55,v,.164,33.21,.31,base);
 }
 for(let i=0;i<3;i++){
  const u=-5.4+i*3.67;
  b(u,33.93,.253,.139,31.99,.189,i===0?base:red);
 }
 function pedal(u0,u1,y,z,h,mat){
  const T=k.THREE;
  const A=p(u0,y,z),B=p(u1,y,z),D=p((u0+u1)*.5,y+h,z);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([...A,...B,...D,...D,...B,...A],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1,.5,1,1,0,0,0],2));
  g.computeVertexNormals();const obj=new T.Mesh(g,mat);obj.name='200 State · pediment';k.group.add(obj);
  rail([u0,y,z+.04],[(u0+u1)*.5,y+h,z+.04],.107,red,8);
  rail([u1,y,z+.04],[(u0+u1)*.5,y+h,z+.04],.107,red,8);
 }
 pedal(-6.42,7.54,53.29,.182,4.75,m.hotelGlass);
 pedal(-12.42,-2.95,47.91,-1.09,2.58,m.blueGlass);
 for(const u of [-5.3,-2.8,-.15,2.61,5.29]){
  const y=53.26+4.49*(1-Math.abs(u-.56)/7);
  if(y>53.6)rail([u,53.2,.254],[u,y,.254],.049,red);
 }
 // Visible lower mechanical panels on the adjacent side and real storefront
 // depth: setback glass, green corner blade, granite columns and entrances.
 for(const u of [-12.71,-8.2,-3.68,.84,5.36,9.88,13.7]){
  for(const y of [4.58,7.59]){
   b(u,y,.773,3.77,2.23,.14,spandrel);
   for(let v=-9;v<=9;v++)b(u,y+v*.091,.862,3.59,.027,.037,m.zinc);
  }
  b(u,1.71,.903,3.53,3.00,.10,u<0?m.hotelGlass:m.entranceGlass);
  b(u,1.69,1.05,.084,3.1,.126,m.zinc);
  for(const s of [-1,1])b(u+s*1.78,1.58,1.03,.147,3.19,.55,base);
  b(u,.17,1.04,3.5,.334,.143,m.zinc);
  b(u,3.23,1.04,3.61,.093,.188,m.zinc);
  b(u-.35,1.29,1.137,.46,.054,.109,m.zinc);
 }
 b(-6.25,3.41,1.42,5.97,.27,1.77,m.finish);
 b(-6.25,.182,1.16,6.24,.22,1.09,m.granite);
 b(-6.22,2.90,1.83,5.6,.71,.077,m.labelMaterial(['200 STATE'],'#e9e7d9','#475655',60));
 b(9.86,3.050,1.211,2.66,.78,.075,m.labelMaterial(['TD'],'#e5f6e3','#237145',59));
 b(12.06,3.76,1.39,.42,2.97,.13,green);
 b(12.06,5.34,1.472,.433,.11,.233,m.glow);
 for(const u of [-9.12,-3.33,7.62,11.20]){
  const [x,y,z]=p(u,.4,1.91);k.cyl(x,y,z,.43,.381,.60,m.granite,14);
  k.cyl(x,y+.59,z,.074,.258,.85,m.conifer,13);
 }
 for(let q=0;q<8;q++){
  const v=-3.71-q*4.9,bY=10.29+Math.min(0,q-7)*.055;
  b(-15.0,25.72,v,.50,34.99,4.81,m.blueGlass);
  for(let y=11.88;y<42.8;y+=3.17){
   b(-15.28,y,v,.19,2.17,4.59,q%2?refl:m.hotelGlass);
   b(-15.41,y,v,.07,.086,4.67,m.zinc);
   b(-15.41,y,v-1.1,.075,2.14,.053,m.zinc);
  }
 }
}
function streetPark(k,m){
 // Narrow planted median left/right of State Street, conservancy
 // parcels 14/15. All landscaping is scenery beyond the sky-facing walk.
 const pale=m.granitePale,walk=m.grey,earth=m.mulch;
 const park=(a)=>k.slab(a,.035,.105,walk);
 park([[-67,22],[-44,17],[-40,38],[-22,88],[-29,101],[-54,102],[-65,69],[-72,38]]);
 park([[-39,-14],[-50,-7],[-78,-44],[-111,-76],[-128,-95],[-112,-114],[-88,-98],[-61,-68],[-40,-31]]);
 const bed=(x,z,w,d,h,a=0)=>{
  k.box(x,.11+h*.5,z,w,h+.22,d,pale,a);
  k.box(x,h+.224,z,w-.29,.059,d-.3,earth,a);
 };
 for(const [x,z,w,d,h,a] of [[-50,37,8.8,20.3,.29,.27],[-47,57,10.5,17.5,.29,.32],[-40,76,9.8,16.6,.25,.23],[-35,-13,4.0,11.2,.27,.45],[-55,-32,5.82,16.16,.25,.66],[-69,-49,6.1,18.8,.16,.62],[-86,-65,7.33,16.1,.17,.6]]){
  bed(x,z,w,d,h,a);
 }
 for(const [x,z,h] of [[-35,-14,5.5],[-43,-28,6.15],[-54,-35,6.9],[-62,-47,7.2],[-78,-63,7.6],[-49,31,7.0],[-47,58,6.4],[-39,70,7.0],[-35,85,6.8],[-71,17,7.5],[-79,6,8.0]])k.tree(x,.074,z,h,x*78+z*.33);
 for(const [x,z,a] of [[-53,28,1.61],[-56,44,1.78],[-49,67,1.64],[-49,-30,2.2],[-72,-55,2.21],[-83,-70,2.10]])k.bench(x,.073,z,a);
 // Layered grasses and varied low flowering crowns break up the beds
 // at the level of traffic. Stem, seed-head and two blade pitches.
 const leaf=[0x7e774b,0x777b39,0x8e874c,0x666f3e,0x9ca071];
 for(const [cx,cz,ax,az] of [[-35,-13,1.38,4.6],[-52,-32,2.08,7.05],[-48,36,3.8,8.1],[-45,58,4.2,6.4],[-39,76,3.2,7.8]]){
  for(let i=0;i<65;i++){
   const fx=(Math.sin(i*48.16+cx)*.49),fz=(Math.cos(i*85.23+cz)*.49),x=cx+fx*ax*2,z=cz+fz*az*2;
   const size=.174+.19*Math.abs(Math.sin(i*21.89+cz)),y=.428;
   for(let j=0;j<3;j++){
    const t=i+j*2.1,c=leaf[(i*3+j)%leaf.length];
    k.rod([x,y,z],[x+Math.cos(t)*size*.61,y+size,z+Math.sin(t)*size*.57],.014,c,5);
   }
   if(i%7===0){
    k.cyl(x,y+size+.052,z,.042,.068,.105,[0xab916b,0xc1b27c,0xa68a8c][i%3],5);
   }
  }
 }
 // Rings Fountain sits on a flush square south of State Street. Use the
 // concentric dark nozzles and muted wet paving without implying operation.
 const fX=-41,fZ=88;
 k.box(fX,.105,fZ,15.22,.178,15.08,m.granite,.247);
 for(const R of [1.18,2.21,3.27,4.48,5.61])for(let j=0;j<23;j++){
  const a=j*Math.PI*2/23;
  k.cyl(fX+R*Math.sin(a),.20,fZ+R*Math.cos(a),.035,.048,.037,m.iron,7);
 }
 const x=-97.2,z=-90.4;
 const stripeA=k.mat(0xd2b06b,.76),stripeB=k.mat(0xe7deaa,.76),gold=k.mat(0xb08352,.55,.28);
 k.cyl(x,.277,z,6.32,6.47,.56,m.plinth,28);
 k.cyl(x,.665,z,5.7,5.79,.23,m.wood,28);
 k.cyl(x,3.01,z,6.21,6.26,.29,gold,32);
 k.cyl(x,4.15,z,.55,6.30,2.07,stripeA,32);
 const T=k.THREE,vertices=[];
 for(let i=0;i<16;i+=2){
  const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
  vertices.push(x+6.31*Math.cos(a),3.145,z+6.31*Math.sin(a),x+.57*Math.cos(a),5.185,z+.57*Math.sin(a),x+.57*Math.cos(b),5.185,z+.57*Math.sin(b));
  vertices.push(x+6.31*Math.cos(a),3.145,z+6.31*Math.sin(a),x+.57*Math.cos(b),5.185,z+.57*Math.sin(b),x+6.31*Math.cos(b),3.145,z+6.31*Math.sin(b));
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
 const fabric=stripeB.clone();fabric.side=T.DoubleSide;const trim=new T.Mesh(geo,fabric);trim.name='Striped Greenway carousel canopy';k.group.add(trim);
 for(let i=0;i<26;i++){
  const a=i*Math.PI*2/26,dx=Math.cos(a),dz=Math.sin(a);
  k.rod([x+dx*6.90,.025,z+dz*6.90],[x+dx*6.90,1.08,z+dz*6.90],.035,m.iron,8);
  const b=(i+1)*Math.PI*2/26;
  k.rod([x+dx*6.90,.919,z+dz*6.90],[x+Math.cos(b)*6.90,.919,z+Math.sin(b)*6.90],.03,m.iron,7);
  if(i%2===0){
   const u=x+dx*4.65,v=z+dz*4.65;
   k.rod([u,.74,v],[u,2.85,v],.029,gold,8);
   k.box(u,1.19,v,.84,.63,.46,[m.signal,m.navy,m.green,gold][(i/2)%4],-a);
   k.cyl(x+dx*6.03,2.85,z+dz*6.03,.090,.092,.11,m.glow,8);
  }
 }
 k.cyl(x,5.26,z,.118,.344,.28,gold,12);
}
function markedCrossing(k,m){
 const f=fac(k,-19.3,6.35,-.078),{box:b}=f;
 for(let j=-6;j<=6;j++){
  const u=j*.922;
  // Off-white, with thin darker interruptions like aged road paint.
  b(u,.003,-.18,.52,.008,4.95,0xc0c0aa);
  b(u+j*.012,.010,1.11+.37*Math.sin(j*1.92),.112,.007,.047,0x76776c);
 }
 for(let i=0;i<4;i++)b(-18.5-i*5.1,.004,13.7+i*.711,2.84,.008,.083,0xa6a894);
 for(const [x,z] of [[-9.7,-8.7],[-12.2,-12.33],[-12.8,-13.8],[-11,12.1],[-12.1,13.6],[-13.1,15.1]]){
  k.cyl(x,.041,z,.131,.159,.076,m.zinc,12);
  k.cyl(x,.372,z,.091,.098,.635,m.iron,12);
  k.cyl(x,.69,z,.093,.096,.071,m.zinc,10);
 }
 for(const [x,z,a] of [[-10.9,-12.0,.21],[-12.5,14.8,.21],[-64,24.1,1.69],[-72,-20.1,1.96]]){
  k.bench(x,.029,z,a);
 }
 for(const [x,z,h] of [[-10.65,-8.35,5.48],[-15.3,-16.35,6.72],[-14.5,20.88,6.4]]){
  const pad=.93;
  k.box(x,.015,z,2.14,.056,2.14,m.plinth,.21);
  k.box(x,.044,z,1.91,.027,1.91,m.mulch,.21);
  for(const s of [-1,1])for(let v=-.80;v<.82;v+=.12){
   k.box(x+v,.074,z+s*.824,.105,.023,.098,m.iron,.21);
  }
  k.tree(x,.056,z,h,x*19+z*110);
 }
 // Decaled short utility sign and curb hydrant near the two protective
 // bollard shoulders; place them well outside the foot corridor.
 for(const [x,z] of [[-12.42,-7.44],[-14.61,19.54]]){
  k.cyl(x,.322,z,.096,.118,.518,m.signal,12);
  k.cyl(x,.61,z,.081,.112,.119,m.signal,12);
  k.cyl(x,.681,z,.051,.075,.049,m.iron,11);
  k.rod([x-.146,.371,z],[x+.146,.371,z],.048,m.signal,10);
 }
 for(const [x,z] of [[-14.8,-12.8],[-11.3,17.82],[-39.5,.15],[-66.0,-10.7],[-62.3,22.2],[-86.9,12.9]])k.lamp(x,.05,z,4.07);
 for(const [x,z,name] of [[-12.55,-10.55,'ATLANTIC AVE'],[-60.44,12.03,'ROSE KENNEDY GREENWAY']]){
  const sign=m.labelMaterial([name],'#ebeddd','#426751',38);
  const f=fac(k,x,z,-.28);
  f.box(0,2.12,0,.087,4.24,.083,m.zinc);
  f.box(.71,3.74,.06,1.79,.327,.045,sign);
 }
}
function parkedStreetCar(k,m,x,z,yaw,ink){
 const {p,box:b}=fac(k,x,z,yaw),T=k.THREE;
 const dark=k.mat(0x2e3938,.72),rim=k.mat(0x8d938c,.42,.34);
 // Low rocker, smoothly changing shoulders, a windshield and separate
 // boot, not a caravan box plastered against the shop frontage.
 const body=[[-2.37,.39,.63],[-2.14,.59,.86],[-1.48,.68,.91],[-.81,.71,.94],[1.01,.69,.91],[1.64,.62,.81],[2.17,.48,.68]];
 const under=body.map(([u,y,v])=>[u,.28,v*.96]);
 const pts=[];
 function face(q){pts.push(...q[0],...q[1],...q[2],...q[0],...q[2],...q[3])}
 for(let i=1;i<body.length;i++){
  const [a,y,A]=body[i-1],[b,Y,B]=body[i];
  face([p(a,y,-A),p(a,y,A),p(b,Y,B),p(b,Y,-B)]);
  for(const v of [-1,1]){
   const f=[p(a,.28,A*v*.96),p(b,.28,B*v*.96),p(b,Y,B*v),p(a,y,A*v)];
   face(v>0?f:f.reverse());
  }
 }
 face([p(-2.37,.284,-.61),p(-2.37,.284,.61),p(-2.37,.39,.633),p(-2.37,.39,-.633)]);
 face([p(2.17,.28,.655),p(2.17,.28,-.655),p(2.17,.48,-.68),p(2.17,.48,.68)]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();
 const shell=new T.Mesh(g,ink);shell.name='Curbside parked car';shell.castShadow=true;k.group.add(shell);
 const window=[],panes=(which,u,v)=>p(u,v,which*.67);
 for(const which of [-1,1]){
  const q=[panes(which,-1.24,.715),panes(which,1.27,.703),panes(which,.53,1.266),panes(which,-.73,1.278)];
  const f=which===1?q:q.reverse();window.push(...f[0],...f[1],...f[2],...f[0],...f[2],...f[3]);
 }
 const roof=[p(-.73,1.273,-.667),p(-.73,1.273,.667),p(.54,1.263,.667),p(.54,1.263,-.667)];
 const roofGeom=new T.BufferGeometry();roofGeom.setAttribute('position',new T.Float32BufferAttribute([...roof[0],...roof[1],...roof[2],...roof[0],...roof[2],...roof[3]],3));roofGeom.computeVertexNormals();
 const rooftop=new T.Mesh(roofGeom,ink);k.group.add(rooftop);
 window.push(...p(-1.24,.715,-.67),...p(-1.24,.715,.67),...p(-.73,1.278,.67),
  ...p(-1.24,.715,-.67),...p(-.73,1.278,.67),...p(-.73,1.278,-.67),
  ...p(1.27,.703,-.67),...p(.54,1.266,-.67),...p(.54,1.266,.67),
  ...p(1.27,.703,-.67),...p(.54,1.266,.67),...p(1.27,.703,.67));
 const glassGeom=new T.BufferGeometry();glassGeom.setAttribute('position',new T.Float32BufferAttribute(window,3));glassGeom.computeVertexNormals();
 const glass=new T.Mesh(glassGeom,k.mat(0x53656a,.25,.31));k.group.add(glass);
 for(const side of [-1,1]){
  b(-2.384,.392,side*.49,.041,.108,.239,m.signal);b(2.184,.438,side*.49,.046,.113,.231,m.glow);
  b(-.690,.99,side*.693,.063,.517,.058,ink,.056);b(-.027,.985,side*.695,.048,.526,.041,dark);
  for(const u of [-1.48,1.41]){
   const a=p(u,.298,side*.817),c=p(u,.298,side*.904);
   k.rod(a,c,.298,dark,16);k.rod(c,p(u,.298,side*.921),.181,rim,13);
  }
 }
 b(2.22,.29,0,.061,.038,1.19,dark);b(-2.41,.28,0,.061,.051,1.20,dark);
 b(-2.417,.342,0,.029,.082,.207,m.finish);
}
export function atlanticStreet(k,m){
 office(k,m);streetPark(k,m);markedCrossing(k,m);
 parkedStreetCar(k,m,-35.1,26.4,-1.479,k.mat(0x464f55,.42,.19));
 parkedStreetCar(k,m,-47.2,-30.5,-1.67,k.mat(0x8a8472,.46,.14));
 // Brick townhouses and stone cornices flank the office. Their long
 // portico gradient keeps the near streets believable around the turn.
 lowBlock(k,m,-66.5,68.5,47.6,19.4,23.4);
 lowBlock(k,m,-113.9,89.1,26.7,29.25,27.1);
 lowBlock(k,m,-127.0,-49.4,24.5,19.22,14.1);
 lowBlock(k,m,-150.9,-33.3,17.0,24.93,19.1);
 lowBlock(k,m,-179.3,13.8,41.1,20.69,15.5);
 lowBlock(k,m,-168.5,-89.3,21.2,27.13,24.4);
}
