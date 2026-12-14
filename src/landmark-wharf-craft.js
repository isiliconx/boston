// Former Gardiner warehouse. This concentrates the fine work on the two
// walls visible from the public south promenade, not the service court.
// Frame x runs along the wharf and positive z is towards the walk.
export function chartFinishing(k,m,f,panels){
 const {b,p,cyl}=f,{face}=panels;
 const trim=0xbdb6a3,louvre=0x788b8e,bead=0x444844,coping=0x999a91;
 const line=(a,c,r,t=m.iron)=>k.rod(p(...a),p(...c),r,t,6);
 const lamp=(u,y,z,reach)=>{
  const q=u-reach;
  line([u,y,z],[q+.1,y+.131,z],.018);
  line([q+.1,y+.131,z],[q,y+.099,z],.019);
  line([q,y+.099,z],[q,y-.047,z],.017);
  line([u,y-.09,z],[u-.22,y+.029,z],.012);
  cyl(q,y-.098,z,.047,.16,.12,m.iron,12);
  cyl(q,y-.162,z,.15,.128,.021,m.glow,12);
 };
 // A tall wall chimney comes through one slope, not a short vent along
 // the roof centre. Mortared caps, downspouts, eaves and cast ties.
 for(const [u,v,top] of [[.53,-2.44,12.88],[17.31,-2.9,11.36]]){
  b(u,(top+9.10)*.5,v,.622,top-9.1,.683,m.chart);
  b(u,top+.049,v,.748,.14,.804,m.chart);
  b(u,top+.133,v,.672,.043,.744,m.iron);
  b(u,top+.14,v,.39,.05,.45,bead);
 }
 for(const v of [-.057,-11.393]){
  b(12.20,8.956,v,24.86,.129,.17,bead);
  b(12.20,8.878,v,24.83,.039,.213,m.zinc);
 }
 for(const [x,v] of [[.061,.176],[12.27,.197],[24.28,.163]]){
  cyl(x,4.495,v,.049,.051,8.68,m.iron,9);
  line([x,.185,v],[x,.088,v+.215],.048);
  for(let i=0;i<5;i++)cyl(x,.57+i*1.94,v,.063,.063,.048,m.zinc,10);
 }
 for(const end of [-.074,24.44]){
  line([end,8.93,.193],[end,12.118,-5.7],.057,bead);
  line([end,12.118,-5.7],[end,8.93,-11.56],.057,bead);
 }
 // Upper west-end hoist opening and asymmetrical windows. Granite hoods
 // are broad at the head and narrow at the sill. Hinge pins are real rods.
 function endWindow(v,y,w,h,shutters){
  b(-.046,y,v,.078,h+.152,w+.162,m.iron);
  b(-.091,y,v,.027,h,w,m.darkGlass);
  b(-.151,y-h*.5-.038,v,.229,.079,w+.28,m.granitePale);
  b(-.121,y+h*.5+.091,v,.193,.16,w+.274,trim);
  for(const t of [-.49,0,.49])b(-.131,y,v+t*w,.052,h,.026,bead);
  for(let i=-1;i<=1;i++)b(-.137,y+.25*i*h,v,.041,.032,w,bead);
  if(shutters)for(const sign of [-1,1]){
   const center=v+sign*(.5*w+.253);
   b(-.127,y,center,.062,h+.061,.405,louvre);
   for(const a of [-1,1]){
    b(-.166,y,center+.172*a,.021,h,.026,coping);
    b(-.164,y+a*h*.36,center,.026,.04,.39,bead);
   }
   b(-.174,y-h*.179,center,.024,.103,.061,bead);
  }
 }
 endWindow(-5.75,10.126,1.06,1.344,true);
 for(const [v,y]of [[-1.57,4.48],[-7.21,4.48],[-9.36,4.48]]){
  endWindow(v,y,.937,1.328,true);
 }
 for(const v of [-2.1,-5.53,-8.86])lamp(-.105,8.814,v,.938);
 // Upper sashes and their grey-green timber shutters face the harbor.
 for(let i=0;i<9;i++){
  const u=(i+.5)*24.4/9;
  for(let j=1;j<=2;j++){
   const y=1.65+j*2.89;
   b(u,y,.153,.026,1.501,.047,bead);
   for(const sign of [-1,1]){
    b(u+sign*.319,y,.159,.023,1.521,.032,bead);
    b(u,y+sign*.394,.158,1.174,.029,.034,bead);
    const center=u+.816*sign;
    b(center,y,.152,.371,1.533,.042,louvre);
    for(const t of [-1,1]){
     b(center+.15*t,y,.181,.024,1.462,.015,0x7b8381);
     b(center,y+.684*t,.182,.368,.037,.023,coping);
    }
    b(center,y-.241,.195,.059,.116,.022,bead);
    b(center,y-.41,.192,.138,.019,.024,m.iron);
   }
   b(u,y-.835,.155,1.448,.094,.18,trim);
   b(u,y+.873,.143,1.341,.135,.172,trim);
  }
 }
 // The vestibule is clapboard with a recessed door, not a flat green box.
 for(let i=0;i<22;i++){
  const y=.112+i*.105;
  b(-1.26,y,-1.531,2.657,.029,.095,0x566359);
  b(-2.601,y,-3.72,.095,.029,4.246,0x566359);
 }
 b(-1.31,1.39,-1.462,1.738,1.388,.056,m.iron);
 b(-1.31,1.39,-1.409,1.613,1.27,.04,m.glass);
 for(const x of [-2.085,-1.31,-.528])b(x,1.39,-1.362,.045,1.285,.06,m.paintGreen);
 b(-1.31,1.57,-1.355,1.627,.042,.055,m.paintGreen);
 b(-2.712,1.381,-3.51,.063,1.27,.041,bead);
 b(-2.711,1.46,-3.51,.056,.041,1.71,bead);
 for(const z of [-1.613,-5.88])b(-2.609,1.218,z,.147,2.431,.156,bead);
 for(let i=0;i<7;i++)b(-2.646,2.54+i*.113,-3.728,.12,.042,4.11-i*.46,bead);
 for(const v of [-2.815,-2.62]){
  b(-2.841,1.319,v,.076,2.63,.069,bead);
  b(-2.839,.10,v,.196,.204,.19,m.zinc);
 }
 const menu=m.labelMaterial(['WATERFRONT','DINING'],'#524f43','#efeddf',38);
 b(-2.883,1.382,-2.743,.826,.70,.047,menu,-Math.PI*.5);
 // Potted shrubs in black flared tubs; iron street lamps and hanging signs.
 for(const u of [2.88,14.57,23.66]){
  const v=4.925;
  cyl(u,.086,v,.139,.183,.172,m.iron);
  cyl(u,.435,v,.065,.109,.582,m.iron);
  cyl(u,1.716,v,.036,.067,2.17,m.iron);
  cyl(u,2.849,v,.177,.054,.182,m.iron);
  cyl(u,3.177,v,.23,.177,.492,m.glow,6);
  cyl(u,3.464,v,.049,.269,.166,m.iron,6);
  cyl(u,3.60,v,.012,.067,.155,m.iron,7);
  for(let g=0;g<6;g++){
   const a=g*Math.PI/3,s=Math.sin(a),c=Math.cos(a);
   line([u+s*.182,2.94,v+c*.182],[u+s*.229,3.428,v+c*.229],.014);
  }
  if(u>5){
   b(u+.351,2.578,v,.767,.033,.031,m.iron);
   b(u+.381,2.11,v,.582,.827,.029,m.navy);
   const title=m.labelMaterial(['CHART','HOUSE'],'#f1dfba','#31343a',42,'bold');
   b(u+.371,2.108,v+.029,.524,.368,.019,title);
  }
 }
 // Eight-sided valances and radial flutes only at full and balanced detail.
 if(k.quality!=='low'){
  const letters=m.labelMaterial(['C H'],'#e9ebdd','#252832',68,'italic');
  for(const [u,v] of [[4.26,2.47],[8.43,3.30],[12.45,2.35],[16.4,3.40],[20.6,2.53]]){
   const rim=(j,rad,y)=>p(u+Math.sin(j*Math.PI*.25)*rad,y,v+Math.cos(j*Math.PI*.25)*rad);
   for(let j=0;j<8;j++){
    const a=rim(j,1.424,2.111),d=rim(j+1,1.424,2.111);
    const b0=rim(j,1.424,2.009),c=rim(j+1,1.424,2.009);
    face(m.slatedark,[a,b0,c,d]);face(m.slatedark,[d,c,b0,a]);
    if(j%2===0){
     const pts=[rim(j,1.289,2.185),rim(j+1,1.289,2.185),rim(j+1,.833,2.395),rim(j,.833,2.395)];
     face(letters,pts,[[0,0],[1,0],[1,1],[0,1]]);
    }
   }
   for(let i=0;i<3;i++){
    const a=i*2.094+.28,dx=Math.sin(a)*.417,dz=Math.cos(a)*.417;
    cyl(u+dx,.771,v+dz,.104,.104,.013,m.white,12);
    cyl(u+dx+.136,.814,v+dz+.072,.027,.024,.106,m.glass,8);
   }
  }
 }
}


// Custom House Block, not the clock tower inland. Granite piers, stone
// surrounds and the low segmental arch refer to the NPS nomination photos
// (66000768). The stair, millwork and fitted doors are reconstructions.
export function customFinishing(k,m,f,mesh){
 const {p,b,cyl}=f;
 const full=k.quality!=='low';
 const rod=(a,c,r,mat=m.iron)=>k.rod(p(...a),p(...c),r,mat,6);
 const stone=m.granitePale,wall=m.granite,black=0x323735,timber=0x543e30;
 const width=71.05,step=width/27;
 // The western brick return is deliberately *not* a regular grid.
 // Two high paired openings, offset right-hand row, loading door, downpipe.
 for(const [z,ys] of [[-1.96,[1.55,4.48,7.39]],[-4.89,[10.32]],[-8.59,[1.55,4.48,7.39,10.32]],[-14.38,[1.55,4.48,7.39,10.32]],[-17.3,[1.55,4.48,7.39]]]){
  for(const y of ys){
   const h=y<2?2.63:1.64,w=1.14;
   b(-.045,y,z,.069,h+.041,w+.135,black);
   b(-.091,y,z,.031,h,w,m.darkGlass);
   b(-.149,y-.02,z,.066,.052,w,m.iron);
   b(-.14,y+h*.5+.09,z,.206,.173,w+.27,stone);
   b(-.141,y-h*.5-.05,z,.261,.093,w+.27,stone);
   if(y<2)b(-.139,y-.84,z,.067,.882,w,timber);
   if(full){
    for(const side of [-1,1]){
     b(-.128,y,z+side*w*.48,.049,h,.039,m.iron);
     b(-.121,y+h*.266*side,z,.028,.018,w,black);
    }
   }
  }
 }
 b(-.086,.212,-9.95,.147,.44,19.9,m.plinth);
 for(const [v,top] of [[-.50,12.54],[-9.84,16.89],[-19.31,12.59]]){
  b(.31,top-.54,v,.61,1.05,.54,m.brick);
  b(.31,top+.07,v,.78,.17,.69,m.chart);
  b(.31,top+.18,v,.67,.049,.58,m.zinc);
 }
 for(const s of [0,1]){
  const a=s?-19.88:-.05;
  rod([-.068,12.15,a],[-.068,16.52,-9.95],.115,m.chart);
  rod([-.086,12.25,a],[-.086,16.62,-9.95],.046,m.zinc);
  cyl(-.162,5.79,a+(s?.23:-.23),.054,.065,11.56,m.iron);
 }
 // Granite openings. The second- through fourth-storey sashes sit behind
 // their stone cheeks; no stacked opaque 'window' across the lobby arch.
 for(let i=0;i<27;i++){
  const u=step*(i+.5),shade=i%3===1;
  for(let j=1;j<=3;j++){
   const y=1.64+j*2.916,w=shade?1.162:1.048,h=j===3?1.59:1.729;
   b(u,y,.024,w+.096,h+.095,.041,black);
   b(u,y,.062,w,h,.019,(i+7*j)%11===2?m.warmGlass:(2*i+j)%7===3?m.blueGlass:m.darkGlass);
   for(const sign of [-1,1])b(u+sign*(.054+w*.5),y,.081,.132,h+.073,.202,wall);
   b(u,y+.5*h+.065,.112,w+.26,.152,.195,wall);
   b(u,y-.5*h-.043,.119,w+.292,.082,.271,stone);
   b(u,y-.052,.115,w+.02,.047,.052,m.iron);
   if(full){
    for(const t of [-1,1])b(u+t*w*.169,y,.102,.019,h,.035,black);
    for(const t of [-1,1])b(u,y+.25*t*h,.094,w,.021,.027,black);
   }
  }
  if(i===11||i===12)continue;
  const door=i%3===1;
  // Heavy pier and individual beveled base/capital at each shop return.
  const a=u-step*.5;
  for(const x of i===26?[a,width]:[a]){
   b(x,1.482,.173,.743,2.86,.395,wall);
   b(x,.166,.204,.798,.267,.451,m.plinth);
   b(x,2.857,.200,.811,.229,.453,wall);
   b(x,2.756,.209,.766,.042,.454,stone);
  }
  b(u,1.419,.043,1.866,2.781,.052,black);
  b(u,1.411,.103,1.745,2.586,.03,door?m.glass:m.darkGlass);
  b(u,2.149,.132,1.77,.065,.051,black);
  if(door){
   for(const t of [-1,1]){
    b(u+t*.795,1.10,.145,.112,2.168,.075,timber);
    b(u+t*.056,1.10,.151,.073,2.168,.061,timber);
    b(u+t*.139,1.184,.207,.027,.497,.069,m.bronze);
   }
   b(u,.187,.158,1.704,.282,.069,timber);
   b(u,.081,.246,1.856,.161,.432,stone);
  }else{
   b(u,.396,.149,1.776,.773,.126,m.plinth);
   b(u,.81,.178,1.825,.094,.214,stone);
   for(let j=-1;j<=1;j++)b(u+.447*j,1.76,.132,.032,1.87,.061,black);
  }
 }
 for(const [y,h] of [[3.157,.371],[6.02,.126],[8.967,.112],[11.692,.192],[12.057,.098]]){
  b(width*.5,y,.169,width+.211,h,.357,y===3.157?wall:stone);
  b(width*.5,y-.51*h,.22,width+.12,.034,.238,m.plinth);
 }
 // A real elliptical opening, recessed glazed lobby and individually
 // radial voussoirs. The small type runs across the glass, not a roof sign.
 const hub=step*12,r=step-.344;
 b(hub,1.44,.046,2*r+.31,2.829,.072,black);
 b(hub,1.412,.094,r*2,2.63,.024,m.glass);
 const profile=(a,t,y)=>p(hub+(r+t)*Math.sin(a),1.672+(1.071+t)*Math.cos(a),y);
 for(let j=0;j<19;j++){
  const a=Math.PI*(j/19-.5),d=Math.PI*((j+1)/19-.5);
  const left=profile(a,0,.395),right=profile(d,0,.395);
  const s=profile(a,.292,.398),t=profile(d,.292,.398);
  mesh.face(j===9?stone:wall,[left,right,t,s]);
  mesh.face(wall,[s,t,p(hub+(r+.292)*Math.sin(d),3.329,.398),p(hub+(r+.292)*Math.sin(a),3.329,.398)]);
  mesh.face(m.plinth,[left,profile(a,0,.106),profile(d,0,.106),right]);
  if(full)rod([hub+r*Math.sin(a),1.672+1.071*Math.cos(a),.408],[hub+(r+.292)*Math.sin(a),1.672+1.363*Math.cos(a),.409],.006,m.plinth);
 }
 for(const x of [hub-step,hub+step]){
  b(x,1.476,.22,.694,2.925,.47,wall);b(x,.133,.246,.784,.266,.476,m.plinth);
 }
 for(const dx of [-1.33,-.93,0,.93,1.33])b(hub+dx,1.142,.159,.044,2.269,.055,m.iron);
 for(const dx of [-.104,.104])b(hub+dx,1.137,.218,.033,.517,.069,m.zinc);
 b(hub,2.246,.179,4.186,.085,.073,black);
 const band=m.labelMaterial(['C U S T O M   H O U S E   B L O C K'],'#332f2b','#d3cdb9',59);
 b(hub,1.353,.208,4.32,.179,.022,band);
 b(hub,.058,.417,4.494,.096,.812,stone);
 // Deep slate dormers, side cheeks and flashed sill above the two wings.
 for(const [u,w] of [[6,7.01],[17.6,6.3],[52.45,8.67],[63.56,5.72]]){
  b(u,13.26,-3.088,w,1.339,3.488,wall);
  b(u,13.29,-1.329,w-.277,1.048,.069,m.darkGlass);
  for(let j=-2;j<=2;j++)b(u+j*(w-.42)/5,13.26,-1.263,.075,1.167,.101,m.iron);
  b(u,13.959,-3.081,w+.248,.104,3.856,m.zinc);
  b(u,12.679,-1.306,w+.121,.106,.38,m.zinc);
 }
 // The raised center has lettering and a small iron escape. The ties and
 // water leaders stand off the wall, catching a long shadow in late sun.
 const letters=m.labelMaterial(['CUSTOM  HOUSE  BLOCK'],'#504b41','#a79f8c',61);
 b(35.417,15.232,-2.638,11.772,.625,.094,letters);
 for(const [x,z] of [[.136,.47],[15.91,.455],[42.43,.474],[58.025,.445],[70.828,.459]]){
  cyl(x,5.899,z,.052,.069,11.83,m.iron);
  for(let j=0;j<7;j++)cyl(x,.396+j*1.809,z,.072,.073,.047,m.zinc);
  rod([x,.149,z],[x,.121,z+.203],.068);
 }
 for(const base of [3.536,6.462,9.384]){
  const a=hub-.813,c=hub+2.324,h=base+1.045;
  b((a+c)/2,base,.859,c-a,.094,1.279,m.iron);
  rod([a,base-.62,.189],[a,base,1.372],.053);
  rod([c,base-.62,.189],[c,base,1.372],.053);
  for(const x of [a,c])rod([x,h,.25],[x,h,1.473],.024);
  for(let j=0;j<=19;j++)b(a+(c-a)*j/19,base+.515,1.462,.018,1.043,.021,m.iron);
  rod([a,h,1.462],[c,h,1.462],.028);
  if(base>4){
   for(const x of [a+.242,a+.749])rod([x,base-2.933,1.536],[x,base,1.536],.021);
   for(let j=0;j<10;j++)b(a+.496,base-2.829+j*.295,1.537,.548,.026,.029,m.iron);
  }
 }
 // Farther west than the doors, keep furniture on the apron, clear of
 // the modeled pedestrian corridor and its navigable shoulders.
 for(const [u,v]of [[-2.66,.794],[-2.66,-5.689],[12.88,1.389],[46,1.39],[68,1.21]]){
  cyl(u,.091,v,.115,.137,.183,m.zinc);
  cyl(u,.565,v,.072,.089,.909,0xa89945);
  cyl(u,1.032,v,.075,.076,.067,0xe1decf);
 }
}
