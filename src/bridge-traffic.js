import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BRIDGE_DECK_Y,BRIDGE_MEDIAN_EDGE,BRIDGE_LANE_CENTRES,BRIDGE_BIKE_EDGE,inboundLaneSplit} from './bridge-profile.js';

// MassDOT's completed rehab: one Cambridge-bound and two Boston-bound
// vehicle lanes. Deck local x bounds are authored in railworks.js.
const deckY=BRIDGE_DECK_Y, red='Red', deg=Math.PI/180;
const UP=new T.Vector3(0,1,0), Y180=new T.Quaternion().setFromAxisAngle(UP,Math.PI);
const tireQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI*.5);
const bikeBoundary=BRIDGE_BIKE_EDGE;
const wallStart=BRIDGE_MEDIAN_EDGE;
const mod=(x,n)=>(x%n+n)%n;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const mix=T.MathUtils.lerp;
const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a),0,1);return f*f*(3-2*f);};
function alea(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
const colorPicks=[0xb6b7b6,0xdeccbc,0x4b545c,0x222c33,0x3d5259,0x7a837f,0x7f4037,0x354459,0xa7a5a0,0x333631,0x785d51,0xc7c9b9,0x546855,0x526477,0xc1c5c6,0x2f373e];
const models=[
 {id:'sedan',length:4.63,width:1.86,height:1.44,wheel:.322,hub:.205,arch:-.65,nose:.43,boot:.75,hood:.84},
 {id:'crossover',length:4.84,width:1.95,height:1.70,wheel:.355,hub:.226,arch:-.61,nose:.43,boot:.32,hood:.97},
 {id:'compact',length:4.09,width:1.82,height:1.48,wheel:.313,hub:.187,arch:-.54,nose:.36,boot:.38,hood:.76},
 {id:'van',length:5.07,width:2.04,height:1.98,wheel:.347,hub:.193,arch:-.79,nose:.48,boot:.24,hood:1.13},
 {id:'pickup',length:5.40,width:2.05,height:1.85,wheel:.368,hub:.229,arch:-.70,nose:.50,boot:1.41,hood:1.10},
];
export function bridgeTrafficPlan(path, quality='high'){
  if(path?.route!==red)return null;
  const bridge=path.sections.find(s=>s.type==='bridge'&&s.end-s.start>325);
  if(!bridge)return null;
  const charles=path.stops.find(stop=>stop.name==='Charles/MGH');
  const kendall=path.stops.find(stop=>stop.name==='Kendall/MIT');
  const boston=charles&&kendall ? Math.sign(charles.d-kendall.d) : path.direction===0?1:-1;
  let start=bridge.start+.17,end=bridge.end-.17;
  // The rail dataset extends the bridge section into Charles/MGH's platform.
  // Do not drive vehicles through the side-platform mesh at that end.
  if(charles&&charles.d>start-85&&charles.d<end+85){
    if(boston===1)end=Math.min(end,charles.d-70);
    else start=Math.max(start,charles.d+70);
  }
  if(end-start<55)return null;
  const length=end-start,pad=20,span=length+pad*2;
  const rng=alea(1040317);
  const plans=[];
  for(const [n,dir,x,speed,spacing] of [
    [0,boston,BRIDGE_LANE_CENTRES[0],9.58,52],[1,boston,BRIDGE_LANE_CENTRES[1],8.96,65],[2,-boston,BRIDGE_LANE_CENTRES[2],9.81,55]
  ]){
    const count=Math.max(6,Math.trunc(span/(spacing*(quality==='low'?1.42:quality==='high'?1:1.07))));
    const pitch=span/count;
    for(let i=0;i<count;i++){
      const mix=rng();
      const model=models[mix>.97?4:mix>.91?3:mix>.69?2:mix>.40?1:0];
      const taxi=mix<.08?1:0;
      plans.push({
        origin:n*17.3+29.0+i*pitch+(rng()-.5)*pitch*.235,
        dir,lane:n,x,speed,model,taxi,
        paint:taxi?[0xccb03e,0xe7d5b2,0xffffff][Math.floor(rng()*3)]:colorPicks[Math.floor(rng()*colorPicks.length)],
        jitter:rng()*Math.PI*2, trim:rng()
      });
    }
  }
  // Feed both Boston-bound lanes from the SAME ordered stream. The
  // individual scenic cars fan out at the taper; they do not spawn there.
  const inbound=plans.filter(car=>car.lane<2).sort((a,b)=>a.origin-b.origin);
  const pitch=span/inbound.length;
  for(let i=0;i<inbound.length;i++){
    const car=inbound[i];
    car.origin=28+i*pitch+(car.trim-.5)*pitch*.12;
    car.speed=9.42;
  }
  return {start,end,length,pad,span,plans,boston,bikeBoundary,wallStart};
}
export function bridgeTrafficSample(plan,car,frame,time,wet=0){
  const h=.075*time+car.jitter; 
  const travel=mod(car.origin+time*car.speed+1.73*Math.sin(h),plan.span)-plan.pad;
  const d=car.dir===1?plan.start+travel:plan.end-travel;
  const half=car.model.length*.5+.2;
  const live=travel>=half&&travel<=plan.length-half;
  const origin=frame(d);
  const centerEast=origin.position.x-Math.cos(origin.yaw)*origin.spacing*.5;
  const extra=car.lane===1?inboundLaneSplit(centerEast):1;
  const laneOffset=mix(BRIDGE_LANE_CENTRES[0],car.x,extra)+Math.sin(car.jitter+.42*time)*.087;
  const offset=-origin.spacing*.5+car.dir*laneOffset;
  const position=new T.Vector3(offset,deckY,0).applyQuaternion(origin.quaternion).add(origin.position);
  const orientation=origin.quaternion.clone();
  if(car.dir===-1)orientation.multiply(Y180);
  return {d,position,orientation,live,wear:clamp(wet,0,1),axle:travel/car.model.wheel,offset,laneOffset};
}
function mesh(cells) {
  const xyz=[],uv=[],idx=[];
  for(const [vertices] of cells){
    const n=xyz.length/3;
    for(let i=0;i<vertices.length;i++){
      xyz.push(...vertices[i]);
      uv.push(i===1||i===2?1:0,i>=2?1:0);
    }
    if(vertices.length===3)idx.push(n,n+1,n+2);
    else idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
function loft(model){
  const {length:L,width:W,height:H,hood,boot,nose,wheel}=model;
  const mid=L*.5,A=W*.5, base=wheel*.69;
  const deck=hood+.057,glassLeftZ=-mid+nose+.79,glassRightZ=mid-boot;
  const rows=[
    [-mid,.92,.57,base+.12],[ -mid+.18,.994,hood-.23,base],
    [-mid+nose,1,hood,base],[-mid+nose+.80,1,deck,base],
    [mid-boot-.46,1,deck,base],[mid-.36,.99,hood-.031,base],[mid,.927,hood-.244,base+.09],
  ];
  const profile=([z,w,top,bottom])=>[
    [-A*w*.91,bottom,z],[-A*w,(bottom+top)*.49,z],[-A*w*.991,top-.081,z],[-A*w*.87,top,z],
    [A*w*.87,top,z],[A*w*.991,top-.081,z],[A*w,(bottom+top)*.49,z],[A*w*.91,bottom,z],
  ];
  const xs=rows.map(profile),quads=[];
  for(let i=1;i<xs.length;i++)for(let j=1;j<xs[i].length;j++)quads.push([[xs[i-1][j-1],xs[i-1][j],xs[i][j],xs[i][j-1]]]);
  for(const i of [0,xs.length-1])for(let j=1;j<xs[i].length-1;j++)quads.push([[xs[i][0],xs[i][j],xs[i][j+1]]]);
  let roofLeft=glassLeftZ+.59, roofRight=glassRightZ-(model.id==='sedan'?.57:model.id==='pickup'?.29:.29);
  const top=(sg,z)=>[sg*A*(model.id==='van'?.785:.64),H-.036,z];
  const bot=(sg,z)=>[sg*A*.89,deck-.018,z];
  const glass=[],roof=[];
  // Glazing is split into panes so pillars, trim and the side curvature remain visible.
  const sideBottom=glassLeftZ+.155, sideEnd=glassRightZ-.082;
  const sideTop=roofLeft+.042, endTop=roofRight-.022;
  for(const s of [-1,1]){
    const front=bot(s,glassLeftZ),back=bot(s,glassRightZ),r0=top(s,roofLeft),r1=top(s,roofRight);
    const ip=(u,v,t)=>u.map((x,i)=>mix(x,v[i],t));
    const along=(z)=>ip(front,back,clamp((z-glassLeftZ)/(glassRightZ-glassLeftZ),0,1));
    const ridge=(z)=>ip(r0,r1,clamp((z-roofLeft)/(roofRight-roofLeft),0,1));
    const pillarRatio=model.id==='pickup'?.53:.49;
    const divB=mix(sideBottom,sideEnd,pillarRatio),divT=mix(sideTop,endTop,pillarRatio+.01);
    for(const [u,z,V,Z] of [[sideBottom,divB-.051,sideTop,divT-.045],[divB+.046,sideEnd,divT+.052,endTop]]){
      if(z-u>.13&&Z-V>.05)glass.push([[along(u),along(z),ridge(Z),ridge(V)]]);
    }
    roof.push([[front,r0,ridge(sideTop),along(sideBottom)]],[[along(sideEnd),ridge(endTop),r1,back]],
              [[along(divB-.051),ridge(divT-.045),ridge(divT+.052),along(divB+.046)]],[[front,back,[back[0],deck-.088,back[2]],[front[0],deck-.088,front[2]]]]);
  }
  glass.push([[bot(-1,glassLeftZ),bot(1,glassLeftZ),top(1,roofLeft),top(-1,roofLeft)]],
             [[bot(1,glassRightZ),bot(-1,glassRightZ),top(-1,roofRight),top(1,roofRight)]]);
  roof.push([[top(-1,roofLeft),top(1,roofLeft),top(1,roofRight),top(-1,roofRight)]]);
  if(model.id==='pickup'){
    roof.push([[[A*.88,deck,glassRightZ],[A*.88,deck,mid-.20],[A*.88,deck+.134,mid-.18],[A*.88,deck+.134,glassRightZ+.06]]],
              [[[-A*.88,deck,glassRightZ],[-A*.88,deck,mid-.20],[-A*.88,deck+.134,mid-.18],[-A*.88,deck+.134,glassRightZ+.06]]]);
  }
  return {body:mesh(quads.concat(roof)),glass:mesh(glass),left:glassLeftZ,right:glassRightZ};
}
function sculpt() {
  const xyz=[],color=[],idx=[];
  const add=(points,indices,tone)=>{
    const off=xyz.length/3;
    for(let i=0;i<points.length;i++){
      xyz.push(...points[i]);const k=typeof tone==='function'?tone(points[i],i):tone??1;
      color.push(k,k,k);
    }
    idx.push(...indices.map(i=>i+off));
  };
  const grid=(m,n,fn,tone)=>{
    const v=[],nd=[];
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      v.push(fn(i/m,j/n));
      if(i<m&&j<n){const k=i*(n+1)+j;nd.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
    }
    add(v,nd,tone);
  };
  function poly(points,fn,tone) {
    const face=T.ShapeUtils.triangulateShape(points.map(([x,y])=>new T.Vector2(x,y)),[]);
    add(points.map(([x,y])=>fn(x,y)),face.flat(),tone);
  }
  function build(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setIndex(idx);g.computeVertexNormals();return g;
  }
  return {add,grid,poly,build};
}
const bump=(x,r,center)=>Math.sqrt(Math.max(0,1-((x-center)/r)**2));
function modernCar(p) {
  const L=p.length,W=p.width,H=p.height, A=W*.5, hh=L*.5, rim=p.wheel;
  const sedan=p.id==='sedan', pickup=p.id==='pickup', van=p.id==='van', suv=p.id==='crossover', hatch=p.id==='compact';
  const fore=-L*.286-.036, aft=L*.286+.118;
  const archRadius=rim+(sedan?.050:.061);
  const wheelCut=zc=>Math.max(bump(zc,archRadius,fore),bump(zc,archRadius,aft));
  const lipAt=(wheel,knee)=>mix(knee,rim+archRadius*wheel,smooth(.0,.20,wheel));
  const roofStyle=sedan?.055:van?.075:.053;
  const roofSculpt=sedan?.101:van?.049:.079;
  const noseBlend=sedan?.211:van?.119:.158, tailBlend=sedan?.135:van?.107:.118;
  const frontZ=-hh+p.nose+(van?.435:sedan?.97:.84);
  const rearZ=hh-p.boot-(suv?.08:hatch?.084:0);
  const frontRoofZ=frontZ+(sedan?.678:van?.423:.568);
  const rearRoofZ=rearZ-(sedan?.647:van?.122:pickup?.184:.271);
  const centerBelt=p.hood+.063, roofWide=van?.815:sedan?.729:.749;
  const body=sculpt(),glass=sculpt(),privacy=sculpt(),windscreen=sculpt(),backlite=sculpt(),dark=sculpt(),seal=sculpt(),wheelhouse=sculpt(),metal=sculpt(),white=sculpt(),redlight=sculpt(),reflect=sculpt(),mirrors=sculpt();
  function section(z){
    const t=clamp((z+hh)/L,0,1),edgeNear=Math.abs(2*t-1);
    const narrow=(t<.5?noseBlend:tailBlend)*edgeNear**6;
    const waist=narrow+.027*Math.exp(-((t-.49)**2)/.018);
    const width=A*(1-waist);
    const noseDip=(sedan?.133:.108)*(1-smooth(0,.28,t));
    const trunkDip=(sedan?.099:pickup?.022:van?.036:.070)*smooth(.77,1,t);
    const sideSlope=sedan?.055:pickup?.027:.048;
    return {t,width,edgeNear,top:centerBelt-noseDip-trunkDip+sideSlope*(t-.48),knee:rim*.66+.015*t,wheel:wheelCut(z)};
  }
  function depth(s,x0,y){
    const u=clamp((y-rim*.62)/(centerBelt-rim*.62),0,1);
    const face=(s<0?.171:.127)*smooth(.50,1,u)+(s<0?.119:.102)*(1-smooth(.0,.47,u));
    const taper=s<0?noseBlend:tailBlend;
    return taper*(Math.abs(x0)**3.2)*.97+face;
  }
  function ring(z){
    const {t,width,top,knee,wheel,edgeNear}=section(z);
    const span=top-knee,rock=Math.min(top-.084,lipAt(wheel,knee));
    const flared=wheel>.01?smooth(.01,.62,wheel):0;
    const shoulder=Math.min(top-.058,Math.max(rock+.032,knee+.73*span));
    const lip=Math.min(shoulder-.009,rock+.041+.046*(1-wheel));
    // The side sheet begins at the opened arch; no intact lower ring
    // crosses the tyre. Different radii define chamfer and shoulder.
    const side=[
      [width*(.882+.065*flared),rock],
      [width*(.922+.064*flared),Math.min(lip-.006,rock+.018)],
      [width*(.944+.046*flared),lip],
      [width*.978,Math.max(lip+.007,mix(rock,shoulder,.62))],
      [width*.979,shoulder],
      [width*.991,Math.max(shoulder+.005,top-.047)],
      [width*.966,top-.016],
      [width*.913,top+.004],
      [width*.570,top+.037],
      [0,top+.059]
    ];
    const ribbon=side.map(([x,y])=>[-x,y]).concat(side.slice(0,-1).reverse());
    return ribbon.map(([x,y])=>{
      const backstep=edgeNear**8*depth(z<0?-1:1,x/A,y);
      return [x,y,z+(z<0?1:-1)*backstep];
    });
  }
  const zs=new Set([-hh,hh]);
  for(let i=1;i<17;i++)zs.add(mix(-hh,hh,i/17));
  for(const zc of [fore,aft])for(let j=0;j<=8;j++)zs.add(zc+Math.cos(Math.PI*j/8)*(archRadius+.001));
  const rings=[...zs].sort((a,b)=>a-b).map(ring), n=rings[0].length, stripIndices=[];
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<n-1;j++){
    const a=i*n+j;stripIndices.push(a,a+1,a+n,a+1,a+n+1,a+n);
  }
  body.add(rings.flat(),stripIndices,([x,y,z])=>.89+.11*smooth(rim*.75,centerBelt,y)-.08*wheelCut(z)*(1-smooth(.63,.97,y)));
  function endFace(s,x,y,offset=0){
    return [x,y,s*(hh-depth(s,x/A,y)+offset)];
  }
  function outsideAt(side,z,y,gap=0){
    const rows=ring(z).slice(0,(n+1)*.5);
    for(let j=1;j<rows.length;j++){
      const [x0,y0,z0]=rows[j-1],[x1,y1,z1]=rows[j];
      if(y>=y0-.001&&y<=y1+.001){
        const k=clamp((y-y0)/Math.max(.00001,y1-y0),0,1);
        return [side*(-mix(x0,x1,k)+gap),y,mix(z0,z1,k)];
      }
    }
    return [side*(-rows[0][0]+gap),Math.max(y,rows[0][1]),rows[0][2]];
  }
  for(const side of [-1,1]){
    const arc=ring(side*hh).slice(0,(n+1)*.5);
    const cors=[...new Set(arc.map(([,y])=>y))].sort((a,b)=>a-b);
    function width(y) {
      for(let i=1;i<arc.length;i++){
        const [x0,y0]=arc[i-1],[x1,y1]=arc[i];
        if(y<=y1&&y1-y0>.002)return -mix(x0,x1,clamp((y-y0)/(y1-y0),0,1));
      }
      return 0;
    }
    body.grid(cors.length-1,8,(u,v)=>{
      const y=cors[Math.round((cors.length-1)*u)];
      return endFace(side,(v*2-1)*width(y),y);
    },([,y])=>mix(.79,1,smooth(.21,.69,y)));
  }
  const top=(x,t)=>{
    const f=clamp(x,-1,1),a=Math.abs(f),roofY=H-.005-roofStyle*(2*t-1)**2;
    const longitudinal=mix(frontRoofZ,rearRoofZ,t)+(t<.5?1:-1)*.060*(1-a*a)*Math.abs(2*t-1)**5;
    const w=A*roofWide*(1-.060*(2*t-1)**4+.038*Math.sin(Math.PI*t));
    return [f*w,roofY-roofSculpt*a**2.1,longitudinal];
  };
  const bottom=(x,t)=>{
    const z=mix(frontZ,rearZ,t),s=section(z),fx=clamp(x,-1,1),a=Math.abs(fx);
    const k=fx*s.width*(.934-.033*(2*t-1)**3);
    const arch=section(z).top+.037*(1-a*a);
    return [k,arch,z+(t<.5?-1:1)*.097*(1-a*a)*Math.abs(2*t-1)**6];
  };
  function house(x,t,u){
    const a=bottom(x,t),b=top(x,t);
    const inflate=(.020+.017*Math.sin(t*Math.PI))*Math.sin(u*Math.PI);
    const frontWind=-.069*Math.sin(u*Math.PI)*(1-x*x)*(1-t)**12;
    return [mix(a[0],b[0],u)+x*inflate,mix(a[1],b[1],u),mix(a[2],b[2],u)+frontWind];
  }
  body.grid(7,6,(t,x)=>top(2*x-1,t),([x,y])=>.97+.03*smooth(.5,1.6,y));
  for(const side of [-1,1]){
    const flange=side>0?1:-1;
    const sidePane=(part,t0,t1,v)=>{
      const t=mix(t0,t1,v);
      const topT=part===0?t+.065*(1-v)**2:part===1?t-.017*v*v:t-.029*v*v;
      const bottom=.105+.033*(part===2?v*v:0);
      const upper=.876-.045*(part===0?(1-v)**3:part===2?v*v:0);
      return {t,topT,bottom,upper};
    };
    const bounds=(p0,t0,t1,t,u,step=0)=>{
      const q=sidePane(p0,t0,t1,t);
      const p=house(side,mix(q.t,q.topT,u),mix(q.bottom,q.upper,u));
      p[0]+=side*step;return p;
    };
    const slots=pickup?[[.047,.477],[.527,.895]]:[[.049,.453],[.507,.76],[.796,.918]];
    for(const [i,[lo,hi]] of slots.entries()){
      const pane=i===0?glass:privacy;
      pane.grid(i===2?3:5,4,(t,u)=>bounds(i,lo,hi,t,u,-.006),([,y])=>.93+.07*smooth(centerBelt,H,y));
      for(const edge of [0,1]){
        seal.grid(5,1,(t,u)=>bounds(i,lo,hi,t,edge===0?u*.020:1-u*.020,.004),.88);
        seal.grid(1,4,(t,u)=>bounds(i,lo,hi,edge===0?t*.019:1-t*.019,u,.004),.85);
      }
    }
    // Continuous roof edge and sill, plus independent A/B/C posts. The
    // thin bright jewelry lives on the trim face, never across the pane.
    body.grid(9,2,(t,u)=>house(side,t,mix(.871,.999,u)),.96);
    body.grid(9,1,(t,u)=>house(side,t,mix(0,.109,u)),.96);
    const between=(target,a,b,kind)=>{
      target.grid(2,4,(t,u)=>{
        const z0=(a?a[1]:0)+(kind===0?0:-.017*u*u);
        const z1=(b?b[0]:1)+(kind===1?.065*u*u:0);
        const v=house(side,mix(z0,z1,t),target===seal?mix(.094,.869,u):u);
        v[0]+=side*(target===seal?.0075:.0023);
        return v;
      },kind===2?.79:.94);
    };
    between(body,null,slots[0],1);
    between(seal,slots[0],slots[1],0);
    if(!pickup)between(seal,slots[1],slots[2],2);
    between(body,slots.at(-1),null,2);
    metal.grid(9,1,(t,u)=>{
      const p=house(side,mix(.063,.922,t),.090+u*.014);
      p[0]+=side*.006;
      return p;
    },suv?.64:.40);
    // Rubber-lined wheel barrels and separated arch mouldings. The opening
    // follows the tyre centre, even where the side panel's shoulder tapers.
    for(const axle of [fore,aft]){
      wheelhouse.grid(12,2,(t,u)=>{
        const a=-.033+t*(Math.PI+.066), z=axle+archRadius*Math.cos(a),profile=section(z);
        const y=Math.max(profile.knee,rim+archRadius*Math.sin(a));
        const edge=outsideAt(side,z,y);
        return [edge[0]-side*(.009+.128*u),y+.0047*u,z];
      },([x,y])=>mix(.53,.87,smooth(rim,rim+.32,y)));
      (suv||van||pickup?seal:body).grid(12,2,(t,u)=>{
        const a=t*Math.PI,z=axle+(archRadius+.014*u)*Math.cos(a),profile=section(z);
        const y=Math.max(profile.knee,rim+(archRadius+.044*u)*Math.sin(a)+.003);
        return outsideAt(side,z,y,.015+.003*Math.sin(u*Math.PI));
      },suv?.89:.70);
    }
    // A low shadowed rocker separates the lower door skins from the road.
    seal.grid(8,1,(t,u)=>{
      const z=mix(fore+archRadius*.98,aft-archRadius*.98,t);
      const b=section(z);
      return outsideAt(side,z,b.knee+.020+u*(suv?.072:.032),.005);
    },.86);
    const seams=[mix(frontZ,rearZ,.04),mix(frontZ,rearZ,.485),mix(frontZ,rearZ,pickup?.886:.79)];
    for(const [j,z] of seams.entries()){
      const belt=section(z).top-.035;
      seal.grid(1,10,(t,v)=>{
        const dz=z+(j===0?-.183:.09)*(1-v)**3+t*.006;
        const cut=section(dz),edge=lipAt(cut.wheel,cut.knee);
        return outsideAt(side,dz,mix(edge+.02,belt-.018,v),.006);
      },.69);
      if(j>0){
        body.grid(3,2,(t,u)=>{
          const dz=mix(z-.182,z-.075,t),h=section(dz).top-.113+u*.023;
          return outsideAt(side,dz,h,.013+.009*Math.sin(t*Math.PI));
        },.86);
        metal.grid(3,1,(t,u)=>{
          const dz=mix(z-.161,z-.090,t),h=section(dz).top-.113+u*.004;
          return outsideAt(side,dz,h,.021);
        },.68);
      }
    }
    // Twin-piece curved mirror; its reflective surface sits behind its paint housing.
    const zx=frontZ+.231,b=section(zx);
    const shellC=side*(b.width+.072),wingY=b.top+.107;
    mirrors.grid(4,7,(t,u)=>{
      const q=(2*t-1),a=u*Math.PI*2, r=Math.sqrt(Math.max(0,1-q*q));
      return [shellC+.124*r*Math.cos(a),wingY+.063*r*Math.sin(a),zx+q*.095];
    },.93);
    reflect.grid(2,4,(t,u)=>{
      const q=t*2-1, a=u*2-1;
      return [shellC+.111*q,wingY+.044*a*Math.sqrt(Math.max(0,1-.65*q*q)),zx+.100-.015*q*q];
    },.72);
  }
  for(const [t,sign]of [[0,-1],[1,1]]){
    const windshield=(x,u)=>{
      const a=house(x,t,u);
      a[2]+=sign*.004;
      return a;
    };
    const pane=sign<0?windscreen:backlite;
    pane.grid(6,8,(u,x)=>windshield((2*x-1)*.97,mix(.033,.974,u)),([x,y,z])=>.87+.13*smooth(centerBelt,H,y));
    for(const r of [.025,.964])seal.grid(1,8,(u,x)=>{
      const p=windshield(2*x-1,r+u*.023);p[2]+=sign*.005;return p;
    },.87);
    for(const edge of [-1,1])seal.grid(1,7,(u,t)=>{
      const p=windshield(edge*(.956+u*.033),t);p[2]+=sign*.006;return p;
    },.86);
    if(sign<0)for(const j of [-.38,.32])seal.grid(1,5,(u,t)=>{
      const p=windshield(j+t*.38,.051+.026*t+u*.009);p[2]-=.008;return p;
    },.63);
    if(sign>0&&pickup){
      const y=section(rearZ).top+.089;
      for(const s of [-1,1])body.grid(1,4,(u,t)=>
        [s*A*(.896-u*.047),y+u*.063,mix(rearZ+.035,hh-.13,t)],.94);
    }
  }
  function face(target,sign,outline,offset,tone=1){
    const points=outline.map(([k,r])=>[k*A,r]);
    const spanX=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]));
    const spanY=Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]));
    const place=(x,y)=>endFace(sign,x,y,offset+.015);
    if(spanX<.64&&spanY<.104){target.poly(points,place,tone);return;}
    // A single coplanar polygon sinks into the rounded bumper at its middle.
    // Evaluate the same curved surface again at the new grid intersections.
    const tess=spanX>.95?5:3;
    for(const tri of T.ShapeUtils.triangulateShape(points.map(([x,y])=>new T.Vector2(x,y)),[])){
      const [a,b,c]=tri.map(i=>points[i]),verts=[],indices=[];
      for(let row=0;row<=tess;row++)for(let col=0;col<=tess-row;col++){
        const u=row/tess,v=col/tess,g=1-u-v;
        verts.push(place(a[0]*g+b[0]*u+c[0]*v,a[1]*g+b[1]*u+c[1]*v));
        const i=verts.length-1;
        if(row&&col<tess-row+1){
          const prev=i-(tess-row+2);
          indices.push(i,prev+1,prev);
          if(col<tess-row)indices.push(i,i+1,prev+1);
        }
      }
      target.add(verts,indices,tone);
    }
  }
  const topF=section(-hh).top,topR=section(hh).top;
  const ledY=topF-.110, tailY=topR-.153;
  const grilleBottom=rim*.829, grilleTop=ledY-(sedan?.091:.064);
  const grillW=sedan?.577:p.id==='compact'?.567:van?.653:.64;
  const mouthTop=grilleTop-.009,mouthBottom=grilleBottom+.024;
  face(dark,-1,[[-grillW,mouthTop-.051],[-grillW*.73,mouthBottom],[grillW*.73,mouthBottom],
    [grillW,mouthTop-.051],[grillW*.82,mouthTop+.004],[-grillW*.82,mouthTop+.004]],.019,.69);
  for(let i=0;i<4;i++){
    const y=mix(mouthBottom,mouthTop,.23+(i*.176)),dx=grillW*(.70+.122*i/3);
    metal.grid(1,7,(u,v)=>endFace(-1,mix(-dx,dx,v)*A,y+u*.009,.042),.27+.063*i);
  }
  face(metal,-1,[[-grillW*.71,mouthTop-.007],[grillW*.71,mouthTop-.007],[grillW*.70,mouthTop+.004],[-grillW*.70,mouthTop+.004]],.032,.59);
  for(const s of [-1,1]){
    const scaled=verts=>verts.map(([x,y])=>[x*s,y]);
    const front=scaled([[.37,ledY-.041],[.56,ledY-.081],[.78,ledY-.081],[.82,ledY-.019],[.75,ledY+.018],[.57,ledY+.003],[.39,ledY+.021]]);
    face(dark,-1,front,.014,.80);
    face(white,-1,scaled([[.404,ledY+.010],[.565,ledY-.011],[.757,ledY+.008],[.791,ledY-.014],[.754,ledY-.029],[.57,ledY-.031],[.404,ledY-.010]]),.017);
    face(white,-1,scaled([[.627,ledY-.061],[.681,ledY-.067],[.733,ledY-.054],[.731,ledY-.035],[.667,ledY-.039],[.632,ledY-.048]]),.019,.64);
    face(reflect,-1,scaled([[.525,ledY-.049],[.573,ledY-.055],[.619,ledY-.043],[.608,ledY-.026],[.556,ledY-.028]]),.021,.65);
    const yIntake=grilleBottom+.018;
    if(suv||van||pickup)face(dark,-1,scaled([[.678,yIntake],[.783,yIntake+.013],[.818,yIntake+.079],[.753,yIntake+.067],[.700,yIntake+.031]]),.027,.66);
    const tailed=scaled([[.39,tailY+.074],[.62,tailY+.081],[.81,tailY+.051],[.807,tailY-.04],[.73,tailY-.076],[.54,tailY-.051],[.423,tailY-.044]]);
    face(dark,1,tailed,.012,.89);
    face(redlight,1,scaled([[.421,tailY+.045],[.632,tailY+.052],[.786,tailY+.033],[.790,tailY-.025],[.747,tailY-.043],[.715,tailY-.018],[.742,tailY+.009],[.61,tailY+.024],[.421,tailY+.018]]),.015);
    face(redlight,1,scaled([[.584,tailY-.025],[.713,tailY-.046],[.709,tailY-.031],[.592,tailY-.013]]),.015,.73);
    face(white,1,scaled([[.464,tailY-.015],[.559,tailY-.019],[.550,tailY+.003],[.475,tailY+.004]]),.015,.49);
  }
  const roofTip=rearRoofZ+.096, roofRoof=top(0,.999)[1]-.014;
  if(!pickup&&!sedan){
    body.grid(2,7,(u,t)=>{
      const w=(t-.5)*2,q=top(w,.997);
      return [q[0]*.995,mix(q[1],roofRoof-.032-Math.abs(w)*.071,u),roofTip+u*.031];
    },.91);
    redlight.grid(1,6,(u,t)=>{
      const w=(t-.5)*.74;
      return [w*A,roofRoof-.032-Math.abs(w)*.062+u*.009,roofTip+.031];
    },.61);
  }
  const licenseH=tailY-.116;
  face(dark,1,[[-.28,licenseH-.087],[.28,licenseH-.087],[.27,licenseH+.064],[-.27,licenseH+.064]],.009,.95);
  // White plate lamp gives a small fill to the rear plate after dark.
  face(white,1,[[-.158,licenseH-.048],[.158,licenseH-.048],[.158,licenseH+.035],[-.158,licenseH+.035]],.013,.82);
  // Plate recess, fine Massachusetts-style neutral character blocks, and low tail lenses.
  for(let j=0;j<6;j++){
    const z=-.12+j*.047, k=.007*((j*7+3)%4);
    face(redlight,1,[[z,licenseH-.017],[z+.019,licenseH-.017],[z+.017,licenseH+.018+k],[z,licenseH+.018+k]],.014,.54);
  }
  const lowerTail=section(hh).knee+.118;
  for(const s of [-1,1]){
    face(redlight,1,[[s*.58,lowerTail],[s*.755,lowerTail],[s*.741,lowerTail+.026],[s*.587,lowerTail+.026]],.015,.43);
  }
  const tagH=grilleBottom+.043;
  face(white,-1,[[-.152,tagH-.041],[.152,tagH-.041],[.152,tagH+.035],[-.152,tagH+.035]],.023,.69);
  const belly=section(hh).knee+.088;
  face(dark,1,[[-.72,belly+.04],[-.62,belly-.04],[.62,belly-.04],[.72,belly+.04],[.54,belly+.067],[-.54,belly+.067]],.010,.80);
  // The lower diffuser catches a thin reflection beneath the darker
  // painted skin; keep it inside the existing depth of the bumper.
  face(metal,1,[[-.53,belly+.044],[.53,belly+.044],[.56,belly+.029],[-.56,belly+.029]],.013,.27);
  for(const s of [-1,1])face(metal,1,[[s*.67,belly+.034],[s*.76,belly+.035],[s*.73,belly+.017],[s*.64,belly+.019]],.016,.61);
  return {body:body.build(),glass:glass.build(),privacy:privacy.build(),windscreen:windscreen.build(),backlite:backlite.build(),dark:dark.build(),seal:seal.build(),wheelhouse:wheelhouse.build(),metal:metal.build(),
    white:white.build(),redlight:redlight.build(),reflect:reflect.build(),mirrors:mirrors.build()};
}
function wheelAlloy(){
  const b=sculpt();
  const polar=(a,r,d)=>[Math.sin(a)*r,d,Math.cos(a)*r];
  // Dark brake rotor and wheel barrel show between the machined spokes.
  b.grid(1,12,(u,t)=>polar(Math.PI*2*t,mix(.068,.442,u),.405+u*.009),.106);
  b.grid(1,16,(u,t)=>polar(Math.PI*2*t,mix(.410,.499,u),mix(.456,.482,Math.sin(u*Math.PI*.55))),.59);
  b.grid(1,16,(u,t)=>polar(Math.PI*2*t,mix(.476,.501,u),.480+.009*u),.91);
  b.grid(1,10,(u,t)=>polar(Math.PI*2*t,.168*u,.489+(1-u)*.031),.59);
  for(let j=0;j<5;j++){
    const a=j*Math.PI*2/5;
    for(const f of [-1,1]){
      b.grid(3,1,(u,v)=>{
        const radius=.144+.302*u,ang=a+(f*.25+.133*v-.069)*(.46+.47*u)+.078*u;
        return polar(ang,radius,.475+.031*Math.sin(u*Math.PI));
      },([x,y,z])=>mix(.54,.88,smooth(.477,.511,y)));
    }
    const ang=a+.35;
    b.grid(1,4,(u,t)=>{
      const r=.093,w=.021*u;
      return [Math.sin(ang)*r+Math.sin(t*Math.PI*2)*w,.530-.010*u,Math.cos(ang)*r+Math.cos(t*Math.PI*2)*w];
    },.26);
  }
  return b.build();
}

function mask(kind){
  const size=64,data=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=((i+.5)/size-.5)*2,y=((j+.5)/size-.5)*2,index=(j*size+i)*4;
    let a;
    if(kind==='beam'){
      const spread=.40+.55*((y+1)*.5);
      const left=Math.exp(-(((x-.31)/spread)**2)*6),right=Math.exp(-(((x+.31)/spread)**2)*6);
      a=(left+right)*.44*Math.exp(-(y+.81)*1.1)*smooth(-1,-.71,y)*(1-smooth(.67,1,y));
      data[index]=221;data[index+1]=208;data[index+2]=172;
    }else if(kind==='tail'){
      const signal=Math.exp(-((x-.35)**2)*14)+Math.exp(-((x+.35)**2)*14);
      a=signal*.29*Math.exp(-(y+.68)*1.9)*smooth(-1,-.645,y)*(1-smooth(.55,1,y));
      data[index]=231;data[index+1]=48;data[index+2]=23;
    }else{
      const core=Math.exp(-((x*1.29)**6+(y*1.18)**8));
      const track=Math.exp(-((Math.abs(x)-.625)**2)*65)*Math.exp(-((Math.abs(y)-.47)**2)*74);
      const diff=Math.exp(-((x*1.31)**2+(y*1.24)**4));
      if(kind==='bridgeShadow'){
        const patch=Math.exp(-((Math.abs(x)-.667)**2)*108-((Math.abs(y)-.473)**2)*152);
        a=(.85*core+.37*track+.26*patch+.13*diff)*smooth(0,.31,1-Math.abs(x))*smooth(0,.24,1-Math.abs(y));
      }else a=(.79*core+.49*track+.23*diff)*smooth(0,.28,1-Math.abs(x))*smooth(0,.24,1-Math.abs(y));
      data[index]=3;data[index+1]=5;data[index+2]=6;
    }
    data[index+3]=Math.round(clamp(a,0,1)*255);
  }
  const tex=new T.DataTexture(data,size,size);tex.colorSpace=T.SRGBColorSpace;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex;
}
// Compound proxy (one instanced draw per distant model). Only the
// paint channels take instance color; glass and lamps retain their own colors.
function distanceCar(profile){
  const base=loft(profile), bs=base.body, ws=base.glass;
  const xyz=[],idx=[],tone=[],paint=[],light=[];
  function add(g,RGB,f=0,s=0,temporary=false){
    const n=xyz.length/3;
    xyz.push(...g.attributes.position.array);
    for(const i of g.index.array)idx.push(n+i);
    for(let j=0;j<g.attributes.position.count;j++){tone.push(...RGB);paint.push(f);light.push(s);}
    if(temporary)g.dispose();
  }
  add(bs,[.94,.95,.95],1);add(ws,[.077,.093,.106]);
  const g=new T.BoxGeometry(), H=profile.hood-.172, W=profile.width,L=profile.length;
  for(const p of [-1,1]){
    add(g.clone().scale(W*.203,.087,.047).translate(p*W*.337,H,-L*.49),[.72,.75,.77],0,1,true);
    add(g.clone().scale(W*.188,.072,.055).translate(p*W*.35,H,L*.49),[.32,.028,.023],0,.72,true);
  }
  add(g.clone().scale(W*.48,.122,.06).translate(0,H-.118,-L*.49),[.06,.053,.049],0,0,true);
  add(g.clone().scale(.28,.103,.038).translate(0,H-.115,L*.49),[.54,.50,.465],0,.12,true);
  bs.dispose();ws.dispose();g.dispose();
  const out=new T.BufferGeometry();
  out.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  out.setAttribute('color',new T.Float32BufferAttribute(tone,3));
  out.setAttribute('carPaint',new T.Float32BufferAttribute(paint,1));
  out.setAttribute('carLit',new T.Float32BufferAttribute(light,1));
  out.setIndex(idx);out.computeVertexNormals();return out;
}
const roundedTyre=()=>new T.LatheGeometry([
  [.30,-.51],[.38,-.50],[.432,-.455],[.473,-.351],[.493,-.244],
  [.50,-.158],[.501,0],[.50,.166],[.493,.242],[.473,.351],
  [.435,.457],[.382,.50],[.30,.51]
].map(([r,y])=>new T.Vector2(r,y)),20);
// Near-car glazing stays opaque for stable instancing and correct depth.
// Layer code and a local camera ray give transmission cues without sorting
// individual panes or adding a transparent pass. PBR still handles specular.
function detailSurface(mat,kind,light){
  const pane=kind==='pane',rubber=kind==='tyre';
  mat.customProgramCacheKey=()=> 'longfellow-car-surface-v2-'+kind;
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,light);
    const v=pane?`
      attribute float cabinPane;
      attribute vec3 cabinSize;
      varying float vPane;
      varying vec3 vCabSize,vCarEye;
    `:'';
    s.vertexShader='varying vec3 carPos;\n'+v+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      carPos=position;
      ${pane?`
      vPane=cabinPane;vCabSize=cabinSize;
      mat4 carWorld=modelMatrix*instanceMatrix;
      vec3 fromCar=cameraPosition-carWorld[3].xyz;
      vCarEye=vec3(dot(carWorld[0].xyz,fromCar),dot(carWorld[1].xyz,fromCar),dot(carWorld[2].xyz,fromCar))-position;
      `:''}
    `);
    const f=pane?`varying float vPane; varying vec3 vCabSize,vCarEye;`:'';
    s.fragmentShader=`uniform float carWet,carNight,carSkyReady;
      uniform sampler2D carSkyPano;
      uniform vec3 carHaze,carSun;
      varying vec3 carPos;
      ${f}
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      ${rubber?`
       float axle=abs(carPos.y);
       float r=length(carPos.xz);
       float printMask=smoothstep(.455,.492,axle)*(1.-smoothstep(.427,.452,r));
       float letter=fract(atan(carPos.x,carPos.z)*8.913+r*49.);
       float track=1.-smoothstep(.072,.202+fwidth(letter),abs(letter-.57));
       float trim=1.-smoothstep(.001,.008,abs(r-.421));
       diffuseColor.rgb*=.87+.139*trim+.09*printMask*track;
       ` : pane?'':`
       // Warm diffuse sidewalls and a subtle dusty lower rocker; avoid
       // the old height stripe, which looked like a bright plastic band.
       float lower=1.-smoothstep(.31,.59,carPos.y);
       diffuseColor.rgb*=1.-lower*(.24+.14*carWet);
       diffuseColor.rgb+=lower*vec3(.009,.007,.005)*(1.-carNight)*(.55+.25*carWet);
       `}
    `);
    if(!pane)return;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // Car local view ray intersects the cabin, not the plane itself:
      // headrests move at a different parallax from the glazing.
      vec3 see=normalize(vCarEye);
      float frontGlass=1.-step(.30,abs(vPane-2.));
      float backGlass=step(2.5,vPane);
      float tinted=1.-step(.32,abs(vPane-1.));
      float width=vCabSize.x;
      float belt=vCabSize.y;
      float roof=vCabSize.z;
      float cabinDepth=.57+.055*(roof-1.5);
      vec3 p=carPos-see*cabinDepth;
      float cabinY=(p.y-belt)/max(.26,roof-belt);
      float seatPair=1.-smoothstep(.102,.195,abs(abs(p.x)-width*.224));
      float cushion=(1.-smoothstep(.23,.44,cabinY))*seatPair;
      float headrest=(1.-smoothstep(.122,.219,abs(cabinY-.45)))*seatPair;
      float headDepth=smoothstep(.12,.32,p.z)*frontGlass+backGlass*.91+
        (1.-frontGlass-backGlass)*(1.-smoothstep(.32,.75,abs(p.z-.26)));
      vec3 through=mix(vec3(.033,.030,.026),vec3(.009,.012,.014),max(cushion*.79,headrest*headDepth*.92));
      float dash=(1.-smoothstep(.08,.27,(carPos.y-belt)/max(.26,roof-belt)))*frontGlass;
      through*=mix(1.,.53,dash);
      through*=mix(1.,.48,tinted)*mix(1.,.71,backGlass);
      through*=mix(1.18,.21,carNight);
      // Grazing angles lose view into the cabin. Reflected sky and tarmac
      // occupy different world elevations, not a stripe painted on the
      // glass; the actual sun and HDR are still reflected by the PBR lobe.
      vec3 ray=normalize(inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix));
      float facing=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      float fresnel=.04+.96*pow(1.-facing,5.);
      float sky=smoothstep(-.091,.155,ray.y);
      float sunward=pow(max(0.,dot(ray,carSun)),4.);
      vec3 horizon=mix(carHaze*.75,vec3(.235,.350,.493),smoothstep(.12,.69,ray.y)*.72);
      vec3 reflection=mix(vec3(.028,.031,.034),horizon,sky);
      reflection+=sky*sunward*vec3(.058,.040,.023)*(1.-carNight);
      float reflectionMix=clamp(.074+.078*frontGlass+.52*fresnel+.047*carWet,0.,.79);
      if(carSkyReady>.5){
        vec2 uv=vec2(atan(ray.z,ray.x)*.15915494+.5,.5+asin(.286+.714*max(0.,ray.y))*.31830989);
        vec3 clouds=texture2D(carSkyPano,uv).rgb;
        float cloudTone=smoothstep(.12,.70,dot(clouds,vec3(.211,.715,.074)));
        float opacity=.44+.45*cloudTone;
        // Resolve soft bright cloud streaks from the same HDR as the sky.
        // Subdue the second, analytic lobe below the physical specular.
        reflection*=mix(1.,opacity,sky);
      }
      outgoingLight=through*(1.-reflectionMix)+reflection*reflectionMix*mix(.74,.31,carNight)+outgoingLight*.98;
      // Fine heated backlite lines only when resolvable, with no texture.
      float q=(carPos.y+.031*abs(carPos.x))*43.;
      float pixel=fwidth(q);
      float line=(1.-smoothstep(.018,.09+pixel,abs(fract(q)-.5)))*(1.-smoothstep(.211,.59,pixel));
      outgoingLight+=vec3(.026,.010,.003)*line*backGlass*(1.-carNight);
      #include <opaque_fragment>
    `);
  };
}
function lampSurface(mat,rear,level){
  mat.customProgramCacheKey=()=>rear?'longfellow-rear-lens':'longfellow-head-lens';
  mat.onBeforeCompile=s=>{
    s.uniforms.lampAge=level;
    s.fragmentShader='uniform float lampAge;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      // The reflector, diode strip and plate share a draw. Only vertices
      // marked as LED emit fully; the reflectors are ordinary red plastic.
      float lightMask=.0;
      #ifdef USE_COLOR
      lightMask=smoothstep(.76,.994,vColor.r);
      #endif
      totalEmissiveRadiance+=lightMask*lampAge*${rear?'vec3(.82,.043,.016)':'vec3(.91,1.02,1.12)'};
    `);
  };
}
export function createBridgeTraffic({scene,path,frame,quality='high'}){
  const plan=bridgeTrafficPlan(path,quality);
  if(!plan)return {update(){},dispose(){}};
  const near=quality!=='low', group=new T.Group();
  const base=frame((plan.start+plan.end)*.5).position.clone();
  group.name='Longfellow Bridge road traffic';group.position.copy(base);
  const paint=new T.MeshPhysicalMaterial({roughness:near?.286:.34,metalness:near?.19:.23,clearcoat:.85,clearcoatRoughness:.142,side:T.DoubleSide,vertexColors:near});
  const pane=new T.MeshPhysicalMaterial({color:near?'#30383d':'#465258',roughness:near?.145:.18,metalness:near?.011:.27,clearcoat:.27,clearcoatRoughness:.11,ior:1.50,side:T.DoubleSide,vertexColors:near});
  const light={carNight:{value:0},carWet:{value:0},carSkyReady:{value:0},carSkyPano:{value:null},carHaze:{value:new T.Color(0xbfcddf)},carSun:{value:new T.Vector3(.24,.66,-.71).normalize()}};
  if(near){detailSurface(paint,'paint',light);detailSurface(pane,'pane',light)}
  const beamLevel={value:0},headLevel={value:0},tailLevel={value:0};
  const distant=near?new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.20,side:T.DoubleSide}):null;
  if(distant){
    distant.customProgramCacheKey=()=> 'longfellow car painted proxy';
    distant.onBeforeCompile=s=>{
      s.uniforms.beamLevel=beamLevel;
      s.vertexShader='attribute float carPaint, carLit; varying vec3 carProxy; varying float vehicleLight;\n'+s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        carProxy=mix(vec3(1.),instanceColor,carPaint) * color;
        vehicleLight=carLit;
      `);
      s.fragmentShader='uniform float beamLevel; varying vec3 carProxy; varying float vehicleLight;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb *= carProxy;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=carProxy * vehicleLight * beamLevel;');
    };
  }
  const walnut=new T.MeshStandardMaterial({color:'#14191b',roughness:near?.43:.67,metalness:.14,side:T.DoubleSide,vertexColors:near});
  const steel=new T.MeshStandardMaterial({color:'#aaaead',roughness:.31,metalness:.73,side:T.DoubleSide,vertexColors:near});
  const rubber=new T.MeshStandardMaterial({color:'#353535',roughness:.91,metalness:0});
  if(near)detailSurface(rubber,'tyre',light);
  const rim=new T.MeshStandardMaterial({color:'#bdc2c0',roughness:.30,metalness:.57,side:T.DoubleSide,vertexColors:near});
  const cheapRim=new T.MeshStandardMaterial({color:'#7b7b77',roughness:.54,metalness:.37});
  const glassSilver=new T.MeshPhysicalMaterial({color:'#68777a',roughness:.19,metalness:.78,clearcoat:.83,side:T.DoubleSide,vertexColors:true});
  const white=new T.MeshBasicMaterial({color:'#f0ede2',toneMapped:false,side:T.DoubleSide});
  const head=near?new T.MeshPhysicalMaterial({color:'#bfcad0',roughness:.22,metalness:.18,clearcoat:.67,clearcoatRoughness:.13,vertexColors:true,side:T.DoubleSide})
    :new T.MeshBasicMaterial({color:'#d8dfe3',toneMapped:false,side:T.DoubleSide});
  const tail=near?new T.MeshPhysicalMaterial({color:'#962b24',roughness:.27,metalness:.095,clearcoat:.71,clearcoatRoughness:.16,vertexColors:true,side:T.DoubleSide})
    :new T.MeshBasicMaterial({color:'#802929',toneMapped:false,side:T.DoubleSide});
  if(near){lampSurface(head,false,headLevel);lampSurface(tail,true,tailLevel)}
  const rearAmber=new T.MeshBasicMaterial({color:'#bc7a38',toneMapped:false});
  const shadowTx=mask('bridgeShadow'), beamTx=near?mask('beam'):null, tailTx=near?mask('tail'):null;
  const shadowMat=new T.MeshBasicMaterial({map:shadowTx,opacity:.96,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
  const beamMat=near?new T.MeshBasicMaterial({map:beamTx,opacity:0,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}):null;
  const tailMat=near?new T.MeshBasicMaterial({map:tailTx,opacity:0,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}):null;
  const box=new T.BoxGeometry(), cylinder=new T.CylinderGeometry(.5,.5,1,12), tyre=near?roundedTyre():cylinder, plane=new T.PlaneGeometry();
const floorQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2),tailFloorQ=floorQ.clone().premultiply(Y180);
  const tireAxis=new T.Vector3(0,1,0), spin=new T.Quaternion();
  const active=[], meshes=[];
  const geomSet=new Set([box,cylinder,tyre,plane]), materials=[paint,pane,walnut,steel,rubber,rim,cheapRim,white,head,tail,rearAmber,glassSilver,shadowMat,beamMat,tailMat,distant].filter(Boolean);
  const off=new T.Matrix4().makeScale(0,0,0);
  const local=new T.Matrix4(), root=new T.Matrix4(), matrix=new T.Matrix4();
  const unit=new T.Vector3(1,1,1), zero=new T.Vector3(), size=new T.Vector3(), reusable=new T.Color();
  const taxiTop=near?batch(box,white,plan.plans.length,{name:'illuminated taxi roof signs'}):null;
  const N=plan.plans.length;
  const C=new Map(), packs=new Map();
  for(const car of plan.plans){
    if(!C.has(car.model.id))C.set(car.model.id,[]);
    C.get(car.model.id).push(car);
  }
  function batch(geometry,material,n,opts={}) {
    const obj=new T.InstancedMesh(geometry,material,n);
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
    obj.frustumCulled=false;
    if(opts.priority)obj.renderOrder=opts.priority;
    obj.name=opts.name??'car detail';
    for(let i=0;i<n;i++)obj.setMatrixAt(i,off);
    group.add(obj); meshes.push(obj);
    return obj;
  }
  const shadow=batch(plane,shadowMat,N,{priority:2,name:'road contact shadows'});
  const beams=near?batch(plane,beamMat,N,{priority:3,name:'near-field headlamp pools'}):null;
  const tailCast=near?batch(plane,tailMat,N,{priority:3,name:'wet tail lamp reflections'}):null;
  const tires=batch(tyre,rubber,N*4,{name:'rolling tires'});
  const distantTyres=near?batch(cylinder,rubber,N*4,{name:'distance tire silhouettes'}):null;
  const distantHubs=near?batch(cylinder,cheapRim,N*4,{name:'distance wheel faces'}):null;
  const alloy=near?wheelAlloy():cylinder;geomSet.add(alloy);
  const rotor=near?new T.CircleGeometry(.5,12).rotateX(-Math.PI/2):null;
  if(rotor)geomSet.add(rotor);
  const alloyBack=rotor?batch(rotor,walnut,N*4,{name:'dark brake rotors'}):null;
  const hubs=batch(alloy,rim,N*4,{name:'wheel hubs'});
  for(const [id,cars] of C){
    const profile=cars[0].model, hull=near?modernCar(profile):loft(profile),L=profile.length,W=profile.width;
    // Bridge's separately instanced material bins stay at the old draw count.
    // The city compound packs these same parts in one draw per model already.
    if(near)for(const [name,layers] of [['glass',[['glass',1],['privacy',.62],['windscreen',1.10],['backlite',.80]]],
      ['dark',[['dark',.85],['seal',1.13],['wheelhouse',.70]]]]){
      const pieces=layers.map(([key,tint])=>{
        const geo=hull[key],a=geo.getAttribute('color');
        for(let i=0;i<a.array.length;i++)a.array[i]*=tint;
        if(name==='glass'){
          const paneId=['glass','privacy','windscreen','backlite'].indexOf(key);
          const n=geo.attributes.position.count,code=new Float32Array(n).fill(paneId),shape=new Float32Array(n*3);
          for(let i=0;i<n;i++)shape.set([profile.width,profile.hood+.063,profile.height],i*3);
          geo.setAttribute('cabinPane',new T.BufferAttribute(code,1));
          geo.setAttribute('cabinSize',new T.BufferAttribute(shape,3));
        }
        return geo;
      });
      hull[name]=mergeGeometries(pieces);
      for(const geo of pieces)geo.dispose();
    }
    geomSet.add(hull.body).add(hull.glass);
    const carBody=batch(hull.body,paint,cars.length,{name:id+' body'});
    const windows=batch(hull.glass,pane,cars.length,{name:id+' glass'});
    const all=[];
    const parts=(name,geometry,mat,arr,colored=false)=>{
      const inst=batch(geometry,mat,cars.length*arr.length,{name:id+' '+name});
      const matrices=arr.map(([x,y,z,w,h,l,yaw=0])=>local.compose(
        new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(UP,yaw),new T.Vector3(w,h,l)).clone());
      all.push({inst,matrices,colored});
    };
    if(near){
      const rootPart=(key,mat,colored=false)=>{
        const g=hull[key];geomSet.add(g);
        const inst=batch(g,mat,cars.length,{name:id+' '+key});
        all.push({inst,matrices:[new T.Matrix4()],colored});
      };
      rootPart('dark',walnut);rootPart('metal',steel);rootPart('white',head);rootPart('redlight',tail);
      rootPart('reflect',glassSilver);rootPart('mirrors',paint,true);
      const proxy=distanceCar(profile);geomSet.add(proxy);
      const far=batch(proxy,distant,cars.length,{name:id+' distant proxy'});
      // Initialize the instanced color attribute before the shader is compiled.
      for(let i=0;i<cars.length;i++)far.setColorAt(i,reusable.setHex(cars[i].paint));
      packs.set(id,{windows,carBody,all,far,seen:0,nearCount:0,farCount:0});
      continue;
    }
    const lampY=profile.hood-.172;
    parts('white projector lamps',box,head,[-1,1].map(s=>[s*W*.344,lampY,-L*.5-.011,W*.203,.073,.045,s*12*deg]));
    parts('rear running lamps',box,tail,[-1,1].map(s=>[s*W*.357,lampY,L*.5+.009,W*.182,.083,.048,-s*14*deg]));
    parts('lower bumpers and grilles',box,walnut,[
      [0,lampY-.129,-L*.5-.013,W*.47,.115,.055],
      [0,profile.wheel*.72,-L*.5+.011,W*.82,.086,.10],
      [0,profile.wheel*.72,L*.5-.013,W*.82,.070,.126],
      [0,profile.hood-.264,L*.5+.009,W*.31,.135,.047]
    ]);
    packs.set(id,{windows,carBody,all,seen:0});
  }
  for(const [i,car]of plan.plans.entries()){
    const pack=packs.get(car.model.id), index=pack.seen++;
    const tone=reusable.setHex(car.paint);
    pack.carBody.setColorAt(index,tone);
    for(const p of pack.all)if(p.colored)for(let j=0;j<p.matrices.length;j++)p.inst.setColorAt(index*p.matrices.length+j,tone);
    active.push({car,index,pack,i});
  }
  scene.add(group);
  let disposed=false,cachedTime=NaN,cachedD=Infinity,count=0;
  const pose=(inst,i,root,x,y,z,w,h,l,q)=>{
    local.compose(zero.set(x,y,z),q,size.set(w,h,l));matrix.multiplyMatrices(root,local);
    inst.setMatrixAt(i,matrix);
  };
  root.identity();
  const identity=new T.Quaternion();
  function update({d=(plan.start+plan.end)*.5,night=0,wet=0,time=0,occluded=false}={}){
    if(disposed)return;
    const was=group.visible;
    group.visible=!occluded&&d>plan.start-1250&&d<plan.end+1380;
    if(!group.visible)return;
    const n=clamp(night,0,1),w=clamp(wet,0,1);
    paint.roughness=mix(near?.287:.34,near?.216:.245,w);paint.clearcoatRoughness=mix(near?.143:.18,.10,w);
    pane.roughness=mix(near?.145:.181,near?.103:.13,w);
    if(near){
      light.carWet.value=w;light.carNight.value=n;
      const sky=scene.userData.citySky;
      light.carSkyReady.value=sky?.panorama?.value?1:0;
      light.carSkyPano.value=sky?.panorama?.value??null;
      if(sky?.haze?.value)light.carHaze.value.copy(sky.haze.value);
      if(sky?.solar?.value)light.carSun.value.copy(sky.solar.value);
      headLevel.value=.165+.78*n;
      tailLevel.value=.104+.72*n;
    }else{
      head.color.setRGB(.63+.37*n,.68+.31*n,.74+.26*n);
      tail.color.setRGB(.51+.46*n,.035+.048*n,.025+.047*n);
    }
    beamLevel.value=.11+n*.66;
    if(beams){beams.visible=n>.095;beamMat.opacity=smooth(.07,.85,n)*mix(.24,.68,w);}
    if(tailCast){tailCast.visible=n>.14&&w>.025;tailMat.opacity=smooth(.13,.89,n)*w*.63;}
    if(cachedTime===time&&Math.abs(cachedD-d)<2&&was)return;
    cachedTime=time;cachedD=d;count=0;
    let nearWheels=0,farWheels=0;
    for(const pack of packs.values()){pack.nearCount=0;pack.farCount=0;}
    for(const {car,index,pack,i} of active){
      const st=bridgeTrafficSample(plan,car,frame,time,w),p=car.model;
      if(st.live)root.compose(st.position.sub(base),st.orientation,unit);
      else root.copy(off);
      const highDetail=near&&Math.abs(st.d-d)<123;
      if(near){
        if(st.live&&highDetail){
          const modelIndex=pack.nearCount++,tone=reusable.setHex(car.paint);
          pack.carBody.setMatrixAt(modelIndex,root);pack.carBody.setColorAt(modelIndex,tone);
          pack.windows.setMatrixAt(modelIndex,root);
          for(const {inst,matrices,colored} of pack.all)for(let k=0;k<matrices.length;k++){
            matrix.multiplyMatrices(root,matrices[k]);
            inst.setMatrixAt(modelIndex*matrices.length+k,matrix);
            if(colored)inst.setColorAt(modelIndex*matrices.length+k,tone);
          }
        }else if(st.live){
          const modelIndex=pack.farCount++;pack.far.setMatrixAt(modelIndex,root);
          pack.far.setColorAt(modelIndex,reusable.setHex(car.paint));
        }
      }else{
        pack.carBody.setMatrixAt(index,root);pack.windows.setMatrixAt(index,root);
        for(const {inst,matrices} of pack.all)for(let k=0;k<matrices.length;k++){
          matrix.multiplyMatrices(root,matrices[k]);
          inst.setMatrixAt(index*matrices.length+k,matrix);
        }
      }
      if(taxiTop){
        if(car.taxi&&highDetail)pose(taxiTop,i,root,0,p.height+.074,-.20,.362,.142,.177,identity);
        else taxiTop.setMatrixAt(i,off);
      }
      pose(shadow,i,root,0,.014,0,p.width*1.37,p.length*1.21,1,floorQ);
      if(beams){
        pose(beams,i,highDetail?root:off,0,.019,-p.length*.5-3.71,p.width*1.76,6.93,1,floorQ);
        pose(tailCast,i,highDetail?root:off,0,.019,p.length*.5+1.33,p.width*1.25,3.11,1,tailFloorQ);
      }
      const wheelWidth=p.id==='van'?.219:.194;
      if(!near||st.live)for(const j of [-1,1])for(const s of [-1,1]){
        const x=s*(p.width*.5-wheelWidth*.383), y=p.wheel-.008, z=j*(p.length*.286)+(j>0?.118:-.036);
        spin.setFromAxisAngle(tireAxis,st.axle).premultiply(tireQ);
        if(highDetail){
          const k=nearWheels++;
          pose(tires,k,root,x,y,z,p.wheel*2,wheelWidth,p.wheel*2,spin);
          // Cylinder axis turns negative X; flip each hub so its machined face is outward.
          if(s>0)spin.setFromAxisAngle(tireAxis,-st.axle).premultiply(tireQ).premultiply(Y180);
          pose(alloyBack,k,root,x+s*(wheelWidth*.495),y,z,p.hub*2,.021,p.hub*2,spin);
          pose(hubs,k,root,x+s*(wheelWidth*.519),y,z,p.hub*2,.045,p.hub*2,spin);
        }else{
          const k=farWheels++;
          pose(distantTyres||tires,k,root,x,y,z,p.wheel*2,wheelWidth,p.wheel*2,spin);
          pose(distantHubs||hubs,k,root,x+s*(wheelWidth*.51),y,z,p.hub*2,.024,p.hub*2,spin);
        }
      }
      if(st.live)count++;
    }
    group.userData.visibleCars=count;group.userData.nearCars=nearWheels/4;
    if(near){
      for(const pack of packs.values()){
        pack.carBody.count=pack.windows.count=pack.nearCount;pack.far.count=pack.farCount;
        for(const {inst,matrices} of pack.all)inst.count=pack.nearCount*matrices.length;
      }
      tires.count=hubs.count=alloyBack.count=nearWheels;
      distantTyres.count=distantHubs.count=farWheels;
    }
    for(const instance of meshes){
      instance.instanceMatrix.needsUpdate=true;
      if(instance.instanceColor)instance.instanceColor.needsUpdate=true;
    }
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    group.removeFromParent();
    meshes.forEach(mesh=>mesh.dispose());
    materials.forEach(m=>m.dispose());
    for(const g of geomSet)g.dispose();
    shadowTx.dispose();beamTx?.dispose();tailTx?.dispose();
    group.clear();
  }
  update();
  return {update,dispose};
}

export function localRoadShapes(){
 return [models[0],models[1],models[3]].map(profile=>({profile,...loft(profile)}));
}

// Public shared kit so the same family (not a rounded placeholder) is
// recognizable on bridges, city streets, and curb parking.
export const ROAD_CAR_MODELS=Object.freeze(models.map(Object.freeze));
export const roadCarGeometry=(model,detail=true)=>detail?modernCar(model):loft(model);
export const roadTyreGeometry=roundedTyre;
export const roadAlloyGeometry=wheelAlloy;
export const roadContactTexture=()=>mask('shadow');
export const roadLightTexture=(tail=false)=>mask(tail?'tail':'beam');
