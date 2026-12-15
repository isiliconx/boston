// Manual travel is derived from surfaces and solid obstructions in the 3D
// world, not from capsules around the guide route. Coordinates are metres.
const size=8;
const key=(x,z)=>x+':'+z;
const sq=(x)=>x*x;
const EPS=.00001;
function edgeDistance2(p,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz;
 const t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len)):0;
 return sq(p[0]-a[0]-dx*t)+sq(p[1]-a[1]-dz*t);
}
export function insideStreetPolygon(p,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i];
  if(edgeDistance2(p,a,b)<EPS*EPS)return true;
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
export const streetRect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
export function streetBand(a,b,width){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,n=[-dz*width/l,dx*width/l];
 return [[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]];
}
export function compileStreetNavigation({surfaces,solids=[],barriers=[]}){
 const cells=new Map();
 const find=(x,z)=>cells.get(key(x,z));
 const index=(sort,shape,r)=>{
  const xs=shape.map(p=>p[0]),zs=shape.map(p=>p[1]);
  const minX=Math.min(...xs)-r,maxX=Math.max(...xs)+r,minZ=Math.min(...zs)-r,maxZ=Math.max(...zs)+r;
  for(let x=Math.floor(minX/size);x<=Math.floor(maxX/size);x++)for(let z=Math.floor(minZ/size);z<=Math.floor(maxZ/size);z++){
   const k=key(x,z),cell=find(x,z)??{surfaces:[],solids:[],barriers:[]};
   cell[sort].push(shape);cells.set(k,cell);
  }
 };
 const cell=(p)=>find(Math.floor(p[0]/size),Math.floor(p[1]/size));
 for(const poly of surfaces)index('surfaces',poly,0);
 for(const poly of solids)index('solids',poly,.6);
 for(const line of barriers)for(let j=1;j<line.length;j++)index('barriers',[line[j-1],line[j]],.6);
 const supported=p=>cell(p)?.surfaces.some(poly=>insideStreetPolygon(p,poly));
 const directions=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
 function passable(p,r=.25){
  const bucket=cell(p);
  if(!bucket||!supported(p))return false;
  const r2=r*r;
  if(bucket.solids.some(poly=>insideStreetPolygon(p,poly)||poly.some((b,j)=>edgeDistance2(p,poly.at(j-1),b)<r2)))return false;
  if(bucket.barriers.some(([a,b])=>edgeDistance2(p,a,b)<sq(r+.075)))return false;
  return r<=0||directions.every(([x,z])=>supported([p[0]+x*r,p[1]+z*r]));
 }
 function move(from,to,r=.25){
  // Substeps prevent tunnelling through thin railings on a long render frame.
  // Try a tangent at oblique hits rather than pinning a rider in place.
  const x=to[0]-from[0],z=to[1]-from[1],length=Math.hypot(x,z);
  if(length<EPS)return from;
  const n=Math.ceil(length/.068),dx=x/n,dz=z/n;
  let p=from;
  for(let i=0;i<n;i++){
   let a=[p[0]+dx,p[1]+dz];
   if(passable(a,r)){p=a;continue}
   // Outside from a pre-existing guided path or the entrance datum: never
   // move the rider to a distant polygon; let them take a step onto it.
   if(!passable(p,r)&&!passable(p,0))break;
   const along=[dx,dz],len=Math.hypot(dx,dz);
   const turns=[.24,-.24,.49,-.49,.73,-.73,1.05,-1.05,1.34,-1.34];
   for(const angle of turns){
    const c=Math.cos(angle),s=Math.sin(angle);
    a=[p[0]+c*(c*along[0]-s*along[1]),p[1]+c*(s*along[0]+c*along[1])];
    if(c*len>0&&passable(a,r)){p=a;break}
   }
  }
  return p;
 }
 const clear=(from,to,r=.25)=>{
  const len=Math.hypot(to[0]-from[0],to[1]-from[1]),n=Math.max(1,Math.ceil(len/.068));
  for(let j=1;j<=n;j++)if(!passable([from[0]+(to[0]-from[0])*j/n,from[1]+(to[1]-from[1])*j/n],r))return false;
  return true;
 };
 function route(from,to){
  if(clear(from,to))return [to];
  // Guides can restart from any point in a plaza; reconnect through the
  // same surfaces as manual walking, not in a straight line through walls.
  const grid=.78,nbr=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]],open=[],memo=new Map();
  const guess=(p)=>Math.hypot(p[0]-to[0],p[1]-to[1]);
  const push=(v)=>{
   let i=open.length;open.push(v);
   while(i){const j=(i-1)>>1;if(open[j].f<=v.f)break;open[i]=open[j];i=j}open[i]=v;
  };
  const pop=()=>{
   const v=open[0],tail=open.pop();if(!open.length)return v;
   let i=0;for(;;){let j=i*2+1;if(j>=open.length)break;
    if(j+1<open.length&&open[j+1].f<open[j].f)j++;
    if(open[j].f>=tail.f)break;
    open[i]=open[j];i=j}open[i]=tail;return v;
  };
  const add=(x,z,g,parent)=>{
   const k=key(x,z),old=memo.get(k);
   if(old&&old.g<=g)return;
   const p=[x*grid,z*grid],v={x,z,p,parent,g,f:g+guess(p),k};memo.set(k,v);push(v);
  };
  const X=Math.round(from[0]/grid),Z=Math.round(from[1]/grid);
  for(let x=X-2;x<=X+2;x++)for(let z=Z-2;z<=Z+2;z++){
   const p=[x*grid,z*grid];
   if(clear(from,p))add(x,z,Math.hypot(p[0]-from[0],p[1]-from[1]),null);
  }
  for(let j=0;j<18000&&open.length;j++){
   const v=pop();if(memo.get(v.k)!==v)continue;
   if(guess(v.p)<grid*2.6&&clear(v.p,to)){
    const back=[to];for(let q=v;q;q=q.parent)back.push(q.p);
    const raw=back.reverse(),result=[];let p=from;
    for(let i=0;i<raw.length;){let e=i+1;while(e<raw.length&&clear(p,raw[e]))e++;
     p=raw[e-1];result.push(p);i=e;}
    return result;
   }
   for(const [u,w]of nbr){const x=v.x+u,z=v.z+w,p=[x*grid,z*grid];
    if(clear(v.p,p))add(x,z,v.g+grid*(u&&w?Math.SQRT2:1),v);}
  }
  return [];
 }
 return {passable,move,clear,route};
}
