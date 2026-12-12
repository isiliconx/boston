import {project,mapGeometry,railTrace,clamp,mix,tau,smooth} from './geometry.js';
import {lineOf,lineTint,routeSymbol,routeName} from './service.js';

const DEEP='#17202c',LAND='#edece7',SEA='#b9d5e1',PARK='#d5e0cc';
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
function routePath(points){
  const path=new Path2D();
  for(const p of points)path.lineTo(p.x,p.z);
  return path;
}
function region(path,flat){
  for(let i=0;i<flat.length-1;i+=2){
    const a=project(flat[i],flat[i+1]);if(i===0)path.moveTo(a.x,a.z);else path.lineTo(a.x,a.z)
  }
}
function polygons(shapes){
  const p=new Path2D();
  for(const shape of shapes)for(const ring of shape){region(p,ring);p.closePath()}
  return p;
}
export function stationIndex(network){
  const stations=new Map();
  for(const path of network.paths.filter(p=>p.primary!==false)){
    const geom=mapGeometry(path);
    path.stops.forEach((s,i)=>{
      const id=s.parentId||s.id;
      if(!stations.has(id))stations.set(id,{id,name:s.name,routes:new Set(),lines:new Set(),variants:[],terminal:false,...geom.at(s.d)});
      const station=stations.get(id);
      station.terminal||=i===0||i===path.stops.length-1;
      station.variants.push({path,index:i});station.routes.add(path.route);station.lines.add(lineOf(path.route));
    });
  }
  return [...stations.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
const principal=new Set(['Harvard','Kendall/MIT','Charles/MGH','Central','South Station','Copley','Airport','Back Bay','Ruggles','Fenway','Kenmore','North Station','Haymarket','Park Street','Government Center','State','Downtown Crossing','Chinatown','JFK/UMass','Museum of Fine Arts','Lechmere','Longwood','Quincy Center','Revere Beach','Davis','Science Park/West End']);
const priority=s=>s.terminal?10:s.lines.size>1?9:principal.has(s.name)?7:1;
function stationLabel(ctx,x,y,s,extra=false){
  ctx.beginPath();ctx.arc(x,y,s.terminal?5.4:s.lines.size>1?5.1:extra?3.7:2.75,0,tau);ctx.fillStyle='white';ctx.fill();ctx.strokeStyle=s.lines.size>1?DEEP:lineTint([...s.routes][0]);ctx.lineWidth=s.terminal?2.75:s.lines.size>1?2.35:1.9;ctx.stroke();
}
const textBox=(ctx,t,x,y,color,border,align='left')=>{
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.strokeStyle=border;ctx.lineJoin='round';ctx.lineWidth=3.8;ctx.strokeText(t,x,y);ctx.fillStyle=color;ctx.fillText(t,x,y);
};

export class Atlas{
  constructor(canvas,network,stations,callbacks={}){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});this.cb=callbacks;
    this.network=network;this.stations=stations.slice().sort((a,b)=>priority(b)-priority(a));
    this.paths=network.paths.filter(p=>p.primary!==false&&p.direction===0).map(p=>({p,line:routePath(mapGeometry(p).points)}));
    this.geometry=new Map(network.paths.map(p=>[p.id,mapGeometry(p)]));
    this.background=document.createElement('canvas');
    this.filter='All';this.data=null;this.hit=[];this.live=[];this.selection=null;
    this.screen={x:0,z:0,k:.15};this.needsBackground=true;this.last=-100;
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();this.home(false);this.bind();
    new ResizeObserver(()=>this.resize()).observe(canvas);
    document.fonts.ready.then(()=>{this.needsBackground=true;this.paint()});
  }
  get compact(){return this.width<=760}
  get center(){return [this.width*.5+(this.compact?0:174),this.height*.5-(this.compact?65:4)]}
  load(data,context,alignment){
    this.data=data;
    if(alignment){
      const make=p=>{
        const g=railTrace(p,alignment);this.geometry.set(p.id,g);
        if(!g.coords)return {p,line:routePath(g.points)};
        const line=new Path2D();line.moveTo(g.coords[0],g.coords[1]);
        for(let i=2;i<g.coords.length;i+=2)line.lineTo(g.coords[i],g.coords[i+1]);
        return {p,line};
      };
      const all=this.network.paths.filter(p=>p.primary).map(make);
      this.paths=all.filter(o=>o.p.direction===0);this.returnPaths=all.filter(o=>o.p.direction===1);
      for(const s of this.stations){
        const {path,index}=s.variants[0];
        const q=this.geometry.get(path.id).at(path.stops[index].d);s.x=q.x;s.z=q.z;
      }
      for(const p of this.network.paths)if(!p.primary&&this.live.some(v=>v.pathId===p.id))this.geometry.set(p.id,railTrace(p,alignment));
    }
    if(context){
      this.waterFar=polygons(context.water||[]);
      this.roadsFar=new Path2D();
      for(const [k,flat]of context.roads||[])region(this.roadsFar,flat);
    }
    this.water=polygons(data.water||[]);this.parks=polygons(data.parks||[]);
    this.roads=[0,1,2,3].map(()=>new Path2D());
    for(const [k,flat]of data.roads||[])if(this.roads[k])region(this.roads[k],flat);
    this.needsBackground=true;this.paint();
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.canvas;
    if(!w||!h)return;
    this.dpr=Math.min(devicePixelRatio,2);this.width=w;this.height=h;this.baseScreen=null;
    this.canvas.width=this.background.width=Math.round(w*this.dpr);
    this.canvas.height=this.background.height=Math.round(h*this.dpr);
    this.needsBackground=true;
    this.paint();
  }
  local({x,z}){return {x:(x-this.screen.x)*this.screen.k+this.width/2,y:(z-this.screen.z)*this.screen.k+this.height/2}}
  bound(){
    this.screen.k=clamp(this.screen.k,.012,3.7);
    this.screen.x=clamp(this.screen.x,-21000,14200);this.screen.z=clamp(this.screen.z,-12700,21900);
  }
  fly(center,k=this.screen.k,animate=true){
    const [cx,cy]=this.center;
    const to={x:center.x-(cx-this.width/2)/k,z:center.z-(cy-this.height/2)/k,k};
    if(!animate||this.reduced){this.screen=to;this.bound();this.needsBackground=true;this.paint();this.flight=null}
    else this.flight={to,origin:{...this.screen},time:performance.now()};
  }
  follow(active){
    this.following=!!(active&&this.selection&&!this.selection.manual);
    this.cb.follow?.(this.following);
    if(this.following)this.locator(this.selection,true);
  }
  home(animate=true){
    if(this.following)this.follow(false);
    const w=this.width-(this.compact?25:378),h=this.height-(this.compact?205:58);
    this.fly(project(-71.0778,42.355),clamp(Math.min(w/11300,h/7550),.048,.154),animate);
  }
  fit(route=this.filter){
    if(this.following)this.follow(false);
    const pts=this.stations.filter(s=>route==='All'||s.lines.has(route)||s.routes.has(route));
    const xs=pts.map(s=>s.x),zs=pts.map(s=>s.z);
    const lo=Math.min(...xs),top=Math.min(...zs),hi=Math.max(...xs),bottom=Math.max(...zs);
    const w=this.width-(this.compact?69:472),h=this.height-(this.compact?248:125);
    this.fly({x:(lo+hi)/2,z:(top+bottom)/2},clamp(Math.min(w/(hi-lo),h/(bottom-top)),.012,.34));
  }
  zoom(factor,x=this.width/2,y=this.height/2){
    if(this.following)[x,y]=this.center;
    this.flight=null;this.movedAt=performance.now();
    const k=this.screen.k,next=clamp(k*factor,.012,3.7);
    this.screen.x+=(x-this.width/2)*(1/k-1/next);
    this.screen.z+=(y-this.height/2)*(1/k-1/next);
    this.screen.k=next;this.bound();this.needsBackground=true;
  }
  pan(dx,dy){if(this.following)this.follow(false);this.flight=null;this.movedAt=performance.now();this.screen.x-=dx/this.screen.k;this.screen.z-=dy/this.screen.k;this.bound();this.needsBackground=true}
  select(v){
    if(this.following&&(v?.id!==this.selection?.id||v?.pathId!==this.selection?.pathId))this.follow(false);
    this.selection=v;
  }
  position(v){return this.geometry.get(v.pathId)?.at(v.d)}
  locator(v,zoom=false){
    const p=this.position(v);if(!p)return;
    this.fly(p,zoom?Math.max(this.screen.k,.235):this.screen.k);
  }
  filterLine(value){
    this.filter=value;this.needsBackground=true;
    if(value==='All')this.home();else this.fit(value);
  }
  update(fleet){this.live=fleet}
  firstAt(x,y){
    let best=Infinity,winner=null;
    for(const item of this.hit){
      if(item.box&&x>=item.box[0]&&x<=item.box[2]&&y>=item.box[1]&&y<=item.box[3]){
        if(best===Infinity){winner=item;best=15}
        continue;
      }
      const q=Math.hypot(item.x-x,item.y-y);
      if(q>item.r)continue;
      const score=q*(item.type==='vehicle'?.86:1);
      if(score<best){winner=item;best=score}
    }
    return winner;
  }
  bind(){
    const c=this.canvas,pt=new Map();let moved=0,down=null;
    const xy=e=>{const r=c.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
    const pair=()=>{const [a,b]=pt.values();return {gap:Math.max(3,dist(a,b)),x:(a.x+b.x)*.5,y:(a.y+b.y)*.5}};
    c.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;this.flight=null;
      c.setPointerCapture(e.pointerId);c.classList.add('dragging');
      if(!pt.size){down=xy(e);moved=0}
      pt.set(e.pointerId,xy(e));if(pt.size>1)moved=20;this.cb.hover?.(null);
    });
    c.addEventListener('pointermove',e=>{
      const pos=xy(e),prev=pt.get(e.pointerId);
      if(!prev){const target=this.firstAt(pos.x,pos.y);c.style.cursor=target?'pointer':'grab';this.cb.hover?.(target,pos);return}
      const two=pt.size===2?pair():null;pt.set(e.pointerId,pos);
      if(two){
        const next=pair();this.zoom(next.gap/two.gap,two.x,two.y);this.pan(next.x-two.x,next.y-two.y);
      }else{
        moved=Math.max(moved,dist(pos,down));if(moved>4)this.pan(pos.x-prev.x,pos.y-prev.y);
      }
    });
    const end=e=>{
      if(!pt.has(e.pointerId))return;
      pt.delete(e.pointerId);
      if(!pt.size){
        c.classList.remove('dragging');
        if(moved<=4&&e.type==='pointerup'){
          const pos=xy(e),hit=this.firstAt(pos.x,pos.y);
          if(hit)this.cb.pick?.(hit);else this.cb.blank?.();
        }
      }
    };
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(ev,end);
    c.addEventListener('pointerleave',()=>this.cb.hover?.(null));
    c.addEventListener('wheel',e=>{e.preventDefault();this.cb.hover?.(null);const pos=xy(e);this.zoom(Math.exp(clamp(-e.deltaY*(e.deltaMode===1?16:1),-140,140)*.0023),pos.x,pos.y)},{passive:false});
    c.addEventListener('dblclick',e=>{const p=xy(e);if(!this.firstAt(p.x,p.y))this.zoom(1.8,p.x,p.y)});
    c.addEventListener('keydown',e=>{
      if(e.key==='+'||e.key==='=')this.zoom(1.35);
      else if(e.key==='-')this.zoom(1/1.35);
      else if(e.key==='Home')this.home();
      else if(e.key==='ArrowUp')this.pan(0,80);
      else if(e.key==='ArrowDown')this.pan(0,-80);
      else if(e.key==='ArrowLeft')this.pan(80,0);
      else if(e.key==='ArrowRight')this.pan(-80,0);
      else return;
      e.preventDefault();
    });
  }
  drawBase(){
    const {width:w,height:h,dpr,screen:{k,x,z}}=this;
    const ctx=this.background.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle=LAND;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(w/2-x*k,h/2-z*k);ctx.scale(k,k);
    const stroke=(p,color,px)=>{ctx.strokeStyle=color;ctx.lineWidth=px/k;ctx.stroke(p)};
    if(this.data){
      if(this.waterFar){
        ctx.fillStyle=SEA;ctx.fill(this.waterFar,'evenodd');
        if(k<.09)stroke(this.roadsFar,'#fdfdf9',.88);
      }
      ctx.fillStyle=PARK;ctx.fill(this.parks,'evenodd');
      ctx.fillStyle=SEA;ctx.fill(this.water,'evenodd');stroke(this.water,'#a4c6d1',.85);
      ctx.lineCap='round';ctx.lineJoin='round';
      const unit=clamp(k*9,.72,4.6);
      if(k>.026)stroke(this.roads[2],'#fcfcf9',clamp(k*7,.48,4.2));
      stroke(this.roads[1],'#d6d6cf',unit*1.56+.4);stroke(this.roads[0],'#d5d5ce',unit*2.9+.69);
      stroke(this.roads[1],'#fffefa',unit*1.56);stroke(this.roads[0],'#fffcf5',unit*2.9);
      if(k>.081){ctx.setLineDash([4/k,2/k]);stroke(this.roads[3],'#c8c7be',.85);ctx.setLineDash([])}
    }
    ctx.lineCap='round';ctx.lineJoin='round';
    const width=clamp(3.75+8*k,3.9,7.9);
    for(const {p,line}of this.paths){
      if(this.filter!=='All'&&this.filter!==lineOf(p.route)&&this.filter!==p.route)stroke(line,'rgba(138,142,139,.48)',width*.57);
    }
    const display=k>.46&&this.returnPaths?[...this.paths,...this.returnPaths]:this.paths;
    const shown=display.filter(({p})=>this.filter==='All'||lineOf(p.route)===this.filter||p.route===this.filter);
    for(const {line}of shown)stroke(line,'rgba(255,255,255,.90)',width+3.55);
    for(const {p,line}of shown)stroke(line,lineTint(p.route),width);
    ctx.restore();
    const blocked=[],hits=[],labels=[];
    const overlaps=(x,y,a,b)=>blocked.some(v=>x<v[2]&&y<v[3]&&a>v[0]&&b>v[1]);
    for(const s of this.stations){
      if(this.filter!=='All'&&!s.lines.has(this.filter)&&!s.routes.has(this.filter))continue;
      const {x,y}=this.local(s);if(x<0||x>w||y<0||y>h)continue;
      const visible=k>.039||priority(s)>1;
      if(visible)stationLabel(ctx,x,y,s,k>.22);
      hits.push({type:'station',value:s,x,y,r:this.compact?14:10});
      if(visible)blocked.push([x-4.8,y-4.8,x+4.8,y+4.8]);
      const show=priority(s)>1||k>.116||this.filter!=='All'&&k>.049||k>.08;
      if(show)labels.push({s,x,y});
    }
    // Reserve the current train symbols before placing labels. The large
    // source GIS geometry is cached; only refresh labels as markers move.
    for(const v of [...this.live,...(this.selection?[this.selection]:[])]){
      if(this.filter!=='All'&&this.filter!==lineOf(v.route)&&this.filter!==v.route)continue;
      const q=this.position(v);if(!q)continue;
      const {x,y}=this.local(q),r=v.id===this.selection?.id?24:k>.19?13:k<.046?7:10;
      blocked.push([x-r,y-r,x+r,y+r]);
    }
    for(const {s,x,y}of labels){
      const special=s.terminal||s.lines.size>1;
      const fs=special?12.45:k>.19?12.25:11.35;
      ctx.font=(special?740:555)+' '+fs+'px Inter, Arial, sans-serif';
      const len=ctx.measureText(s.name).width;
      const pref=['Harvard','North Station','Kendall/MIT','Prudential','Fenway','Back Bay','Ruggles','Alewife','Government Center'].includes(s.name);
      const shift=11;
      const lanes=[[shift,0],[-shift-len,0],[shift,-12],[-shift-len,-12],[shift,12],[-shift-len,12],[-len/2,-21],[-len/2,21],[17,-17],[-len-17,17],[-len/2,-31],[-len/2,31]];
      if(pref)lanes.reverse();
      for(const [dx,dy]of lanes){
        const a=x+dx,b=y+dy;
        if(a<7||a+len>w-8||b<12||b>h-14||overlaps(a-3,b-8,a+len+3,b+8))continue;
        blocked.push([a-4,b-8.7,a+len+4,b+8.7]);
        textBox(ctx,s.name,a,b,special?'#172332':'#3f4b50','rgba(248,248,244,.98)');
        hits.push({type:'label',value:s,x:a+len*.5,y:b,r:0,box:[a,b-8,a+len,b+8]});
        break;
      }
    }
    if(this.data){
      const locales=(this.data.places||[]).filter(n=>!['Boston Harbor','Charles River'].includes(n[0]));
      const waterNames=[['Charles River',-71.09882,42.35538],['BOSTON HARBOR',-71.029,42.3574],['Mystic River',-71.073,42.3972]];
      for(const [text,lon,lat]of [...waterNames,...locales]){
        const {x,y}=this.local(project(lon,lat));
        if(x<0||x>w||y<0||y>h)continue;
        const water=waterNames.some(n=>n[0]===text),city=/^(Boston|Cambridge|Brookline|Somerville|Quincy|Newton|Medford|Revere|Chelsea|Malden)$/i.test(text);
        if(!city&&!water&&k<.052)continue;
        const title=water?text:text.toUpperCase();
        ctx.font=water?'italic 14px Georgia, serif':(city?'700 15px':'680 11px')+' Inter, Arial, sans-serif';
        ctx.letterSpacing=water?'.75px':city?'2.5px':'1.6px';
        const len=ctx.measureText(title).width;
        if(!overlaps(x-len/2-6,y-12,x+len/2+6,y+12)){
          blocked.push([x-len/2-6,y-10,x+len/2+6,y+10]);
          textBox(ctx,title,x,y,water?'#52889b':city?'#818781':'#99988f',water?'rgba(188,217,229,.7)':'rgba(240,240,235,.84)','center');
        }
        ctx.letterSpacing='0px';
      }
    }
    this.baseScreen={...this.screen};this.staticHit=hits;this.needsBackground=false;
    const mi=[.025,.05,.1,.25,.5,1,2,5].find(a=>a*1609.344*k>57)??5;
    this.cb.scale?.(mi*1609.344*k,mi>=.1?mi+' mi':Math.round(mi*5280)+' ft');
  }
  paint(now=performance.now()){
    if(!this.width)return;
    if(this.flight){
      const t=smooth(0,410,now-this.flight.time);
      for(const n of ['x','z','k'])this.screen[n]=mix(this.flight.origin[n],this.flight.to[n],t);
      this.bound();this.needsBackground=true;
      if(t>=1)this.flight=null;
    }
    if(!this.needsBackground&&now-this.last<70)return;
    if(!this.flight&&this.following&&this.selection){
      // Keep the vector layer cached until a train moves 1 CSS pixel.
      const pos=this.position(this.selection),[cx,cy]=this.center;
      const {x,y}=this.local(pos),dx=x-cx,dy=y-cy;
      if(Math.abs(dx)>=1||Math.abs(dy)>=1){
        this.screen.x+=dx/this.screen.k;this.screen.z+=dy/this.screen.k;
        this.bound();this.needsBackground=true;this.movedAt=0;
      }
    }
    this.last=now;
    const moving=this.needsBackground&&this.baseScreen&&(this.flight||now-this.movedAt<95);
    if(this.needsBackground&&!moving)this.drawBase();
    const {width:w,height:h,dpr,ctx,screen:{k}}=this;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(moving){
      const prior=this.baseScreen,z=k/prior.k;
      ctx.fillStyle=LAND;ctx.fillRect(0,0,w,h);
      const dx=w*.5*(1-z)+(prior.x-this.screen.x)*k,dy=h*.5*(1-z)+(prior.z-this.screen.z)*k;
      ctx.drawImage(this.background,dx,dy,w*z,h*z);
      this.hit=[];
    }else{ctx.drawImage(this.background,0,0,w,h);this.hit=this.staticHit.slice()}
    const vehicles=this.live.filter(v=>this.filter==='All'||this.filter===lineOf(v.route)||this.filter===v.route);
    if(this.selection)vehicles.push(this.selection);
    for(const v of vehicles){
      const chosen=v===this.selection;
      if(!chosen&&v.id===this.selection?.id)continue;
      const p=this.position(v);if(!p)continue;
      const {x,y}=this.local(p);
      if(x< -25||x>w+25||y< -25||y>h+25)continue;
      const tint=lineTint(v.route),small=k<.046;
      const r=chosen?14:small?5.6:k>.19?10:8.15;
      ctx.save();ctx.translate(x,y);
      if(chosen){
        ctx.beginPath();ctx.arc(0,0,21+(this.reduced?0:Math.sin(now*.003)*1.85),0,tau);
        ctx.fillStyle=tint+'37';ctx.fill();ctx.strokeStyle=tint+'93';ctx.lineWidth=1.3;ctx.stroke();
      }
      ctx.rotate(p.yaw);
      ctx.beginPath();ctx.moveTo(-4,-r+2);ctx.lineTo(0,-r-4);ctx.lineTo(4,-r+2);ctx.fillStyle=tint;ctx.fill();
      ctx.beginPath();ctx.arc(0,0,r,0,tau);
      ctx.fillStyle=chosen?DEEP:tint;
      ctx.shadowBlur=chosen?9:3;ctx.shadowColor='rgba(27,33,42,.35)';ctx.shadowOffsetY=2;
      ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
      ctx.strokeStyle='white';ctx.lineWidth=chosen?3:1.7;ctx.stroke();
      if(!chosen){
        ctx.beginPath();ctx.moveTo(0,-r*.59);ctx.lineTo(r*.49,r*.43);ctx.lineTo(0,r*.22);ctx.lineTo(-r*.49,r*.43);ctx.closePath();ctx.fillStyle='white';ctx.fill();
      }else{
        ctx.rotate(-p.yaw);ctx.fillStyle='white';ctx.beginPath();ctx.roundRect(-6,-7,12,12,2.6);ctx.fill();
        ctx.fillStyle=DEEP;ctx.fillRect(-4,-4,8,4);
        ctx.beginPath();ctx.arc(-3,2.55,.92,0,tau);ctx.arc(3,2.55,.92,0,tau);ctx.fill();
        ctx.beginPath();ctx.moveTo(-3.3,4);ctx.lineTo(-5.5,7);ctx.moveTo(3.3,4);ctx.lineTo(5.5,7);ctx.strokeStyle='white';ctx.lineWidth=1.5;ctx.stroke();
      }
      ctx.restore();this.hit.push({type:'vehicle',value:v,x,y,r:r+(this.compact?7:3)});
    }
  }
}
