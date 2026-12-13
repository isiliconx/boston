import {clamp,mix,nearestStop,sectionAt,stopAfter,lightRail} from './geometry.js';
import {scheduledStopWindow,LIVE_BOARDING_MAX_AGE} from './transit.js';
import {FLEET,chooseFleet} from './trainSpec.js';
import {manualMotion,rollingDrag,approachRelease} from './physics.js';

export const MPH=2.236936292;
const gravity=9.80665;
export const LINES=['Red','Orange','Blue','Green','Mattapan'];
export const colors={Red:'#d72c3f',Orange:'#ec7913',Blue:'#126cbd',Green:'#008458',Mattapan:'#ac2540'};
export const ink={Red:'#b82332',Orange:'#9b4402',Blue:'#075da8',Green:'#006949',Mattapan:'#982037'};
export const lineOf=route=>route.split('-')[0];
export const routeName=r=>r==='Mattapan'?'Mattapan Trolley':r.includes('-')?'Green Line '+r.at(-1):r+' Line';
export const lineTint=r=>colors[lineOf(r)];
export const routeSymbol=r=>r.includes('-')?r.at(-1):r[0];
export const trainType=route=>({Red:'1900 series',Orange:'1400 series',Blue:'0700 series',Mattapan:'PCC streetcar'}[route]??'Type 7 + 8');
export const formatDistance=m=>Math.abs(m)>=1609.344*.25?(m/1609.344).toFixed(2)+' mi':Math.round(m*3.28084)+' ft';
export const metres=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m';
export const hash32=text=>{let h=0;for(let c of String(text))h=(Math.imul(h,31)+c.charCodeAt(0))|0;return h>>>0};
export const vehicleTag=v=>v.manual?'Free run':v.isScheduled?'Run '+String(100+hash32(v.id)%900):String(v.label||v.id).replace(/^#?/,'#');
export function trainLabel(v){
  if(!v.manual&&!v.isScheduled)return String(v.label||v.id);
  const n=hash32(v.id);
  if(v.route.startsWith('Green'))return String(n%4===0?3900+n%24:3600+n%100);
  return String(({Red:1900,Orange:1400,Blue:700,Mattapan:3230}[v.route]||0)+(v.route==='Mattapan'?[7,4,2,1,8][n%5]:n%70)).padStart(4,'0');
}
export function scenario(path,stopIndex=0){
  const stop=path.stops[stopIndex];
  return {id:'practice-'+path.id+'-'+stopIndex,manual:true,route:path.route,pathId:path.id,
    headsign:path.headsign,d:stop.d,speed:0,status:'STOPPED_AT',stationId:stop.parentId,stopId:stop.id};
}
export function currentStation(path,vehicle){
  const index=nearestStop(path,vehicle.d);
  const stopped=vehicle.status==='STOPPED_AT'&&Math.abs(path.stops[index].d-vehicle.d)<60;
  return {index:stopped?index:stopAfter(path,vehicle.d),stopped};
}

export function speedPlan(path,frame){
  const light=lightRail(path);
  const q=path.stops.find(s=>s.name==='JFK/UMass')?.d;
  const braintree=path.stops.some(s=>s.name==='Braintree');
  const n=Math.ceil(path.length/5)+1;
  const limits=new Float32Array(n),guide=new Float32Array(n);
  for(let i=0;i<n;i++){
    const d=i*5;
    const section=sectionAt(path,d);
    let mph=40;
    if(path.route==='Red'&&braintree&&(path.direction===0?d>q+500:d<q-500))mph=50;
    if(path.route==='Mattapan')mph=25;
    else if(light)mph=section.type==='street'?(section.grade===3?15:20):section.type==='tunnel'?25:40;
    else if(section.type==='bridge')mph=35;
    const curve=Math.abs(frame.curve(d));
    const curveV=Math.sqrt((light?1.05:1.16)/Math.max(curve,.00001));
    limits[i]=Math.min(mph,Math.max(8,Math.round(curveV*MPH/5)*5))/MPH;
    guide[i]=.965*limits[i];
  }
  // Anticipate lower caps (about 0.68 m/s²) and smooth short survey chords.
  for(let i=n-2;i>=0;i--)guide[i]=Math.min(guide[i],Math.sqrt(guide[i+1]**2+6.8));
  return d=>{const x=clamp(d/5,0,n-1.0000001),i=Math.floor(x);return {limit:limits[i],target:mix(guide[i],guide[i+1],x-i)}};
}

// The run chainage is the consist center, not the leading cab. Approximate
// the axle load of each car by its two bogie centers; length is a proxy for
// relative car mass, not a claim about live passenger load.
function gradeSamples(path,vehicle){
  const label=vehicle.carriages?.length?vehicle.carriages.join('-'):trainLabel(vehicle);
  const fleet=chooseFleet(path.route,label,vehicle.fleet),proto=FLEET[fleet];
  const numbers=String(label).match(/\d{3,5}/g)?.map(Number)||[];
  const cars=Array.from({length:proto.cars},(_,i)=>{
    if(i%2&&(fleet==='type7'||fleet==='type8')){
      const n=numbers[i];
      return FLEET[n>=3600&&n<=3719?'type7':n>=3800&&n<=3894?'type8':fleet==='type7'?'type8':'type7'];
    }
    if(proto.heavyOld&&i>0&&numbers[i]){
      const other=FLEET[chooseFleet('Red',String(numbers[i]))];
      if(other.heavyOld)return other;
    }
    return proto;
  });
  const length=cars.reduce((total,p)=>total+p.length,0);
  let front=length/2;
  return cars.flatMap(p=>{
    const center=front-p.length/2,weight=p.length/(2*length);
    front-=p.length;
    return [[center+p.wheelbase,weight],[center-p.wheelbase,weight]];
  });
}

export class Run{
  constructor(path,frame,vehicle,mode='ride',emit=()=>{}){
    this.vehicle=vehicle;
    if(frame.fromNative){path=frame.path;vehicle={...vehicle,d:frame.fromNative(vehicle.d)}}
    this.path=path;this.frame=frame;this.mode=mode;this.emit=emit;
    this.plan=speedPlan(path,frame);
    this.clock=0;this.lever=0;this.door=0;this.side=1;this.commandOpen=false;
    this.served=0;this.missed=0;this.stopErrors=[];this.secondsFast=0;this.elapsed=0;this.lastCall=-1;
    this.light=lightRail(path);this.pcc=path.route==='Mattapan';
    this.tolerance=this.pcc?4:this.light?2.4:5.7;
    this.accelFull=this.pcc?1.07:this.light?1.20:1.13;
    this.brakeFull=this.pcc?1.22:1.32;
    this.gradeSamples=gradeSamples(path,vehicle);
    this.d=clamp(vehicle.d,path.stops[0].d,path.stops.at(-1).d);
    this.live=mode==='ride'&&!vehicle.manual&&!vehicle.isScheduled;
    this.schedule=mode==='ride'&&vehicle.isScheduled&&vehicle.schedule&&Number.isFinite(vehicle.sampledAt)?vehicle.schedule:null;
    this.serviceTime=this.schedule?vehicle.sampledAt:null;
    this.dwell=0;this.terminal=false;this.ended=false;this.lostBerth=null;this.a=0;this.manualEffort=0;this.tripStart=this.d;
    const reportedIndex=path.stops.findIndex(s=>s.id===vehicle.stopId);
    const index=vehicle.status==='STOPPED_AT'&&reportedIndex>=0?reportedIndex:nearestStop(path,this.d),s=path.stops[index];
    const stopped=vehicle.status==='STOPPED_AT'&&Math.abs(this.d-s.d)<=45;
    this.next=stopped?index:stopAfter(path,this.d);
    this.speed=stopped?0:clamp(vehicle.speed??this.plan(this.d).target*.72,0,this.plan(this.d).limit);
    if(this.live)this.observe(this.vehicle);
    if(stopped){this.d=s.d;if(!this.live||this.confirmedLiveBerth)this.open(true)}
    this.limit=this.plan(this.d).limit;
    this.braking=false;this.wet=0;this.status='';this.release=null;
  }
  get stop(){return this.path.stops[this.next]}
  get remaining(){return this.stop.d-this.d}
  get docked(){return this.speed<.055&&Math.abs(this.remaining)<=this.tolerance}
  get automatic(){return this.mode==='ride'}
  get movingDoors(){return this.door>0&&this.door<1}
  get doorLabel(){return this.commandOpen?(this.door<1?'Doors opening':'Doors open'):this.door>0?'Doors closing':''}
  get brakingDistance(){return this.speed*this.speed/(this.light?1.52:1.72)+this.speed*.66}
  get interlock(){return this.door>0||this.commandOpen}
  get liveReportAge(){
    const o=this.observation;
    // The source can age while the scene compiles or the tab is backgrounded.
    // Interpolation is capped, not eligibility to board.
    if(!o||!Number.isFinite(o.updated))return Infinity;
    return Math.max(0,this.clock-o.clock,Date.now()/1000-o.updated);
  }
  get confirmedLiveBerth(){
    const obs=this.observation;
    return !!obs&&this.liveReportAge<LIVE_BOARDING_MAX_AGE&&obs.status==='STOPPED_AT'&&
      (!obs.stopId||obs.stopId===this.stop.id)&&Math.abs(obs.d-this.stop.d)<60;
  }
  get serviceWindow(){return this.schedule&&scheduledStopWindow(this.schedule,this.path,this.next)}
  syncServiceTime(epoch){if(this.schedule&&Number.isFinite(epoch))this.serviceTime=Math.max(this.serviceTime,epoch)}
  gradeLoad(at=this.d){
    let load=0;
    for(const [offset,weight] of this.gradeSamples)load+=Math.sin(this.frame.pitch(at+offset))*weight;
    return load*gravity;
  }
  tractionAt(speed=this.speed){return this.accelFull*(1-.38*clamp((speed-8)/11,0,1))*(1-this.wet*.08)}
  get launchNotch(){return clamp(Math.ceil(4*(this.gradeLoad()+.035)/this.tractionAt(0)),1,4)}
  get holdingBrakeNotch(){return clamp(Math.ceil(4*(.025-rollingDrag(this.speed)-this.gradeLoad())/this.brakeFull),1,4)}
  get message(){
    if(this.ended)return 'End of the line';
    if(this.commandOpen)return (this.terminal&&this.door===1?'Terminus · doors open':this.doorLabel)+(this.automatic&&!this.live&&!this.terminal?' · '+Math.ceil(this.dwell)+' s':'');
    if(this.door>0)return this.doorLabel;
    if(this.lever===-5)return 'Emergency brake';
    if(!this.automatic){
      if(this.speed<.055&&this.lever>0&&this.lever<this.launchNotch)return 'Uphill grade · use P'+this.launchNotch;
      if(this.speed>.055&&this.lever<0&&-this.lever<this.holdingBrakeNotch)return 'Downhill grade · use B'+this.holdingBrakeNotch;
    }
    if(this.docked)return 'On platform · open doors';
    if(this.speed>this.limit+.6)return 'Above advisory speed';
    if(this.remaining<this.brakingDistance+5&&this.speed>.4)return 'Brake for station';
    if(this.lever===0&&!this.automatic&&this.speed<.02)return 'Ready · apply power';
    if(this.braking)return 'Braking';
    if(this.a>.05)return 'Accelerating';
    return this.speed>.1?'Coasting':'Stopped';
  }
  call(kind){this.emit({kind,station:this.stop.name,headsign:this.path.headsign,route:this.path.route,side:this.stop.side})}
  open(initial=false){
    if(!this.docked||this.commandOpen||this.ended)return false;
    const reacquired=this.live&&this.lostBerth===this.stop.id;
    this.release=null;this.speed=0;this.a=0;this.lever=0;this.commandOpen=true;this.lostBerth=null;
    this.side=this.stop.side;
    this.dwell=initial?(this.light?5:8):(this.light?11:18);
    this.terminal=this.next>=this.path.stops.length-1;
    if(this.schedule&&!this.terminal)this.dwell=Math.max(0,this.serviceWindow.closeAt-this.serviceTime);
    // Recovering a stationary report isn't a second arrival. The leaves can
    // reopen, but don't replay the PA or award another station.
    if(!initial&&!reacquired){this.served++;this.stopErrors.push(Math.abs(this.remaining))}
    if(!reacquired)this.call(initial?'boarding':'arrive');
    return true;
  }
  close(force=false,advance=true){
    if(!this.commandOpen||!force&&this.door<.99)return false;
    this.commandOpen=false;this.dwell=0;
    if(advance&&!this.terminal){this.next++;this.call('depart')}
    return true;
  }
  toggleDoors(){
    if(this.automatic)this.takeControl();
    return this.commandOpen?this.close():this.open();
  }
  takeControl(){this.release=null;if(this.automatic)this.manualEffort=0;this.mode='drive';this.live=false;this.schedule=null;this.lever=0}
  handBack(){this.mode='ride';this.live=false;this.schedule=null;this.lever=0;this.manualEffort=0}
  setLever(n){
    if(this.ended)return;
    this.takeControl();
    this.lever=clamp(Math.round(n),-5,this.interlock?0:4);
  }
  observe(v){
    if(!this.live||v.pathId!==this.path.id||v.id!==this.vehicle.id)return;
    if(this.vehicle.tripId&&v.tripId&&v.tripId!==this.vehicle.tripId)return;
    if(this.observation&&v.updated<=this.observation.updated)return;
    const age=Number.isFinite(v.updated)?Math.max(0,Date.now()/1000-v.updated):Infinity;
    const raw=v.reportedD??v.d;
    this.observation={d:this.frame.fromNative?this.frame.fromNative(raw):raw,speed:v.speed,clock:this.clock-age,status:v.status,updated:v.updated,stopId:v.stopId,stationId:v.stationId,crowding:v.crowding??null};
  }
  skip(){
    if(this.next>=this.path.stops.length-1){this.ended=true;this.speed=0;return}
    this.missed++;this.emit({kind:'miss',station:this.stop.name});this.next++;
  }
  advance(seconds){
    if(!(seconds>0)||this.ended)return;
    const count=Math.ceil(seconds/.05);
    for(let i=0;i<count&&!this.ended;i++)this.step(seconds/count);
  }
  step(dt){
    this.clock+=dt;
    if(this.schedule)this.serviceTime+=dt;
    const plan=this.plan(this.d);
    this.limit=plan.limit;
    if(this.interlock){
      this.speed=0;this.a=0;this.manualEffort=0;
      if(this.automatic&&this.commandOpen&&!this.terminal){
        if(this.schedule){
          this.dwell=Math.max(0,this.serviceWindow.closeAt-this.serviceTime);
          if(this.dwell<=1e-4)this.close(true);
        }else if(this.live){
          const o=this.observation;
          if(this.liveReportAge>=LIVE_BOARDING_MAX_AGE){
            this.lostBerth=this.stop.id;
            this.close(true,false);
          }
          else if(o&&!this.confirmedLiveBerth&&
            (o.d>this.stop.d+2||o.stopId&&o.stopId!==this.stop.id||o.speed>1))this.close(true);
        }
      }
      this.door=clamp(this.door+dt*(this.commandOpen?.70:-.56),0,1);
      if(this.door===1&&(!this.schedule||this.terminal)){
        this.dwell=Math.max(0,this.dwell-dt);
        if(this.automatic&&this.dwell<=0){
          if(this.terminal)this.ended=true;
          else if(!this.live)this.close();
        }
      }else if(!this.door&&this.terminal)this.ended=true;
      return;
    }
    if(this.live&&this.liveReportAge<LIVE_BOARDING_MAX_AGE){
      const o=this.observation,targetIndex=this.path.stops.findIndex(s=>s.id===o?.stopId);
      // A signal gap closed the doors without advancing the station. Some
      // fresh Green Line reports name the next stop while the reported
      // track point still lies within a few metres of the old berth. Apply
      // that departure once, just as for an uninterrupted stream. A repeat
      // of the same stop never authorizes onward movement on its own.
      if(this.lostBerth===this.stop.id&&targetIndex>this.next&&
          o.d>=this.stop.d-this.tolerance){
        this.lostBerth=null;this.next++;this.call('depart');
      }
      // An observed train may bypass a planned stop. Do not open for the
      // static pattern when a fresh report already puts it beyond the platform.
      while(this.next<targetIndex&&o.d>this.stop.d+10)this.next++;
    }
    if(this.remaining< -this.tolerance)this.skip();
    if(this.ended)return;
    const remaining=this.remaining;
    if(remaining<this.speed*12+65&&remaining<270&&remaining>5&&this.lastCall!==this.next){this.lastCall=this.next;this.call('approach')}
    const grade=this.gradeLoad(),traction=this.tractionAt(),cap=(this.pcc?32:this.light?45:55)/MPH;
    if(this.automatic){
      const drag=rollingDrag(this.speed);
      const approach=Math.sqrt(2*.77*Math.max(0,remaining));
      let target=Math.min(plan.target,approach);
      if(this.live){
        const obs=this.observation,elapsed=clamp(this.clock-obs.clock,0,24);
        const rolling=obs.status==='STOPPED_AT'?0:obs.speed??(plan.target*.72);
        const projected=obs.d+rolling*elapsed;
        const error=projected-this.d;
        target=this.liveReportAge>=LIVE_BOARDING_MAX_AGE?0:Math.min(target*1.07,Math.max(0,rolling+error*.17));
        if(this.confirmedLiveBerth)target=Math.min(plan.target,approach);
      }else if(this.schedule&&remaining>0){
        const eta=this.serviceWindow.arrival-this.serviceTime;
        if(eta>5)target=Math.min(target,Math.max(.9,remaining/eta*1.18));
      }
      const allow=!this.live||this.confirmedLiveBerth;
      const jerk=this.light?1.25:1.07;
      if(!allow||this.release?.stop!==this.stop.id)this.release=null;
      if(allow&&remaining<=2.65){
        // Treat a train already at rest inside the live capture allowance
        // as seated in the berth. No jump just because a fresh fix arrived.
        if(!this.speed&&remaining<=(this.live?.86:.002)){
          if(Math.abs(remaining)<1e-6)this.d=this.stop.d;
          this.open();return;
        }
        if(!this.release){
          const curve=approachRelease(this.speed,this.a,remaining,jerk,this.brakeFull+grade);
          if(curve)this.release={stop:this.stop.id,d:this.d,elapsed:0,curve};
        }
        if(this.release){
          const leg=this.release,q=leg.curve.value(leg.elapsed+=dt);
          this.d=q.done?this.stop.d:leg.d+q.travel;
          this.speed=q.speed;this.a=q.a;this.braking=q.a<-.12;
          this.lever=clamp(Math.round((q.a+grade+drag)*4/this.brakeFull),-4,0);
          if(q.done)this.open();
          return;
        }
      }
      if(this.live&&!this.confirmedLiveBerth)target=Math.min(target,Math.sqrt(2*.77*Math.max(0,remaining-.82)));
      let net=remaining<=0&&this.speed>0?-this.brakeFull:(target-this.speed)*1.85;
      if(this.speed>0&&remaining>0&&remaining<=this.speed**2/1.48+.3)net=Math.min(net,-(this.speed**2)/(2*remaining));
      const effort=clamp(net+drag+grade,-this.brakeFull,traction);
      const requested=effort-drag-grade;
      this.lever=clamp(Math.round(effort/(effort<0?this.brakeFull:traction)*4),-4,4);
      this.a+=clamp(requested-this.a,-jerk*dt,jerk*dt);
      this.braking=this.a<-.12;
      const prev=this.speed;
      this.speed=clamp(this.speed+this.a*dt,0,cap);
      if(this.speed<.005&&requested<=0){this.speed=0;this.a=0}
      this.d+=.5*(prev+this.speed)*dt;
    }else{
      if(this.speed>this.limit+.5)this.secondsFast+=dt;
      const step=manualMotion({speed:this.speed,effort:this.manualEffort,notch:this.lever,
        traction,brake:this.brakeFull,grade,cap,dt,jerk:this.lever===-5?6:this.light?1.25:1.07});
      this.manualEffort=step.effort;this.a=step.acceleration;
      this.braking=this.a<-.12;this.speed=step.speed;this.d+=step.distance;
    }
    if(this.d>this.path.stops.at(-1).d+this.tolerance){
      this.d=this.path.stops.at(-1).d+this.tolerance;this.speed=0;this.a=0;
      if(!this.automatic){this.missed++;this.ended=true}
    }
  }
}
