import {clamp} from './geometry.js';
import {isBowdoinRelease,onBowdoinMarker} from './bowdoin-doors.js';

// Interactive simulator controls, not an equipment manual. The controller
// never writes to live state: taking a train creates a local simulation.
export const cabKeys={
 '[':'left',']':'right',b:'signal',l:'headlamps',j:'wipers',n:'announce',z:'desk',k:'cabLamp',t:'enable'
};
export const descriptors={
 left:'Open left doors',right:'Open right doors',shut:'Close doors',signal:'Sound horn',
 announce:'Announce stop',emergency:'Emergency brake',enable:'Traction enable',coast:'Coast',
 brake:'Reduce power / brake',power:'Increase power',headlamps:'Headlamps',wipers:'Wipers',
 cabLamp:'Cab light',display:'Change display',lever:'Drag for power or brake',desk:'Inspect controls'
};
export const notch=n=>n===-5?'EB':n<0?'B'+-n:n>0?'P'+n:'N';
export class Driver{
 constructor(run,{sound=()=>{},notice=()=>{},announce=()=>{}}={}){
  this.run=run;this.sound=sound;this.notice=notice;this.announce=announce;
  this.traction=true;this.headlamps=2;this.cabLamp=false;this.wipers=0;this.page=0;
  this.eb=false;this.held=false;this.pressure=0;this.reservoir=111;
  this.pressed='';this.pressUntil=0;this.wiperPhase=0;this.swept=0;this.wipeExtent=0;
  this.focus=false;this.clock=0;this.motion=0;
 }
 get bell(){return this.run.light}
 get gear(){return this.traction?'F':'N'}
 get lamp(){return [0,.26,1][this.headlamps]}
 get wiperMode(){return ['Auto','On','Off'][this.wipers]}
 status(name){
  const r=this.run;
  if(name==='signal')return this.bell?'Ring bell (B)':'Sound horn (B)';
  if(name==='headlamps')return 'Headlamps · '+['Off','Dim','Bright'][this.headlamps]+' (L)';
  if(name==='wipers')return 'Wipers · '+this.wiperMode+' (J)';
  if(name==='cabLamp')return 'Cab light · '+(this.cabLamp?'On':'Off')+' (K)';
  if(name==='enable')return 'Traction · '+(this.traction?'Enabled':'Neutral');
  if(name==='emergency'&&this.eb)return r.speed<.055?'Reset emergency brake':'Emergency brake applied';
  if(name==='display')return this.page?'Show train status':'Show next stops';
  if(name==='announce')return 'Announce '+r.stop.name+' (N)';
  if(name==='lever')return 'Controller · '+notch(r.lever)+' · Drag up or down';
  return descriptors[name]||name;
 }
 reject(text){this.notice(text);return false}
 pulse(kind='switch',value,on){
  this.sound({kind,route:this.run.path.route,variant:this.run.vehicle.fleet,value,on});
 }
 clear(){
  if(this.held)this.pulse('horn',null,false);
  this.held=false;this.pressed='';this.pressUntil=0;
 }
 release(){
  if(this.held)this.pulse('horn',null,false);
  this.held=false;
 }
 resetAuto(){
  this.clear();this.traction=true;this.eb=false;this.focus=false;
 }
 lever(n){
  const r=this.run;
  if(r.automatic||r.ended||!Number.isFinite(n))return false;
  if(this.eb&&n!==-5)return this.reject(r.speed>.055?'Brake latched. Wait for a complete stop.':'Press EB to reset the brake.');
  n=clamp(Math.round(n),-5,4);
  if(n>0&&r.interlock)return this.reject(r.commandOpen?'Close doors first (D).':'Wait for the doors to finish closing.');
  if(n>0&&!this.traction)return this.reject('Traction is in neutral. Enable it with T.');
  if(n===-5)this.eb=true;
  if(n!==r.lever)this.pulse('notch',n);
  r.setLever(n);return true;
 }
 doors(which){
  const r=this.run;
  if(r.ended)return false;
  if(which==='door'&&r.commandOpen)which='shut';
  if(which==='shut'){
   if(!r.commandOpen)return this.reject('Doors already closing or closed.');
   const index=r.next;
   if(!r.toggleDoors())return this.reject('Wait until the doors finish opening.');
   this.previous=index;this.pulse('door',0);return true;
  }
  if(r.speed>.055)return this.reject('Come to a complete stop before opening doors.');
  // Manual closures advance the route immediately for the departure cue.
  // Re-open at that same marker before leaving without scoring it twice.
  const former=r.path.stops[this.previous];
  const reopen=!r.commandOpen&&!r.docked&&former&&Math.abs(r.d-former.d)<=r.tolerance&&r.next===this.previous+1;
  if(!r.docked&&!reopen)return this.reject('Stop at the station marker before opening doors.');
  const stop=reopen?former:r.stop;
  if(isBowdoinRelease(stop)&&!onBowdoinMarker(stop,r.d))return this.reject('Align with the Bowdoin stop marker before enabling the door buttons.');
  const s=which==='left'?-1:which==='right'?1:stop.side;
  if(stop.side!==0&&s!==stop.side||r.pcc&&s!==1)return this.reject('No platform on that side.');
  if(r.commandOpen){
   if(r.side===s||r.side===0)return this.reject('Doors already opening or open.');
   if(r.stop.side===0){r.side=0;this.pulse('door',1);return true}
   return false;
  }
  if(r.movingDoors||r.door>0)return this.reject('Wait for the door cycle to finish.');
  if(reopen)r.next=this.previous;
  if(!r.open(!!reopen)){if(reopen)r.next++;return this.reject('Check the stop marker.')}
  if(this.eb)r.lever=-5;
  r.side=s;this.pulse('door',1);return true;
 }
 command(name){
  const r=this.run;if(r.automatic||r.ended)return false;
  this.pressed=name;this.pressUntil=this.clock+.19;
  if(['left','right','shut','door'].includes(name))return this.doors(name);
  if(name==='power')return this.lever(r.lever+1);
  if(name==='brake')return this.lever(Math.max(-4,r.lever-1));
  if(name==='coast')return this.lever(0);
  if(name==='emergency'){
   if(this.eb){
    if(r.speed>.055)return this.reject('Brake stays latched until stopped.');
    this.eb=false;this.pulse('switch','reset');return this.lever(0);
   }
   return this.lever(-5);
  }
  if(name==='signal'){
   if(this.bell)this.pulse('bell',1);
   else if(!this.held){this.held=true;this.pulse('horn',1,true)}
   return true;
  }
  if(name==='enable'){
   if(r.lever!==0)return this.reject('Set the controller to neutral first (X).');
   this.traction=!this.traction;this.pulse('reverser',this.gear);
  }else if(name==='announce'){
   this.pulse('switch',name);
   this.announce({kind:r.commandOpen?'arrive':r.remaining<280?'approach':'depart',
    station:r.stop.name,side:r.stop.side,route:r.path.route,headsign:r.path.headsign});
  }else{
   if(name==='headlamps')this.headlamps=(this.headlamps+1)%3;
   else if(name==='wipers')this.wipers=(this.wipers+1)%3;
   else if(name==='cabLamp')this.cabLamp=!this.cabLamp;
   else if(name==='display')this.page=1-this.page;
   else if(name==='desk')this.focus=!this.focus;
   else return false;
   this.pulse('switch',name);
  }
  return true;
 }
 advance(time,wet=0){
  const dt=clamp(time-this.clock,0,.5);this.clock=time;
  const r=this.run;
  const braking=Math.max(0,-r.lever);
  const target=this.eb?70:r.interlock?38:braking*11.3;
  const prior=this.pressure;
  this.pressure+=(target-this.pressure)*(1-Math.exp(-dt*3.4));
  this.reservoir=clamp(this.reservoir+dt*(this.reservoir<110?1.1:0)-.10*Math.max(0,this.pressure-prior),80,112);
  const move=this.wipers===1||this.wipers===0&&wet>.11;
  if(move||this.wiperPhase>0){
   const prev=this.wiperPhase;
   this.wiperPhase+=dt*(this.wipers===1?.87:.66);
   // A slow frame can cross the outward stop without landing on it.
   if(prev<.5&&this.wiperPhase>=.5)this.wipeExtent=1;
   if(this.wiperPhase>=1)this.wiperPhase=move?this.wiperPhase%1:0;
   this.motion=.5-.5*Math.cos(Math.PI*2*this.wiperPhase);
   this.wipeExtent=Math.max(this.wipeExtent,this.motion);
   if(dt>0&&this.wipeExtent>0)this.swept=1;
  }else{
   this.swept=clamp(this.swept-dt*.25,0,1);
   if(!this.swept)this.wipeExtent=0;
  }
  if(this.clock>this.pressUntil)this.pressed='';
 }
}
