import catalogue from '../assets/audio/passenger-talk.json' with {type:'json'};

export const passengerTalkBanks=Object.freeze([0,1,2,3].map(i=>'passenger-talk-'+i));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sq=x=>x*x;

export function passengerTalkField(state={}){
 const {talk}=state.murmur||{};
 if(state.view!=='passenger'||!talk?.candidates?.length)
  return {scene:null,willing:0,speakers:[]};
 const speed=clamp(Math.abs(state.speed)||0,0,34);
 const velocity=Math.min(speed/24,1);
 return {
  scene:String(state.trainId??'')+'/'+String(talk.car),speed,
  willing:talk.candidates.length,
  // Wheels and air almost always mask the consonants of a distant passenger.
  // Nearby speech is still audible at speed because it is already close.
  speakers:talk.candidates.map(p=>{
   const near=1/(1+sq(p.distance/2.85));
   return {...p,pan:.83*clamp(p.pan,-1,1),
    cutoff:(2320+2200*near)*(1-velocity*(.34-.16*near))*(p.handset?.9:1),
    gain:(.18+.63*near)*(1-.28*velocity)*Math.max(.52,1-.059*p.distance)*(p.handset?.78:1)};
  })
 };
}

function partners(first,speakers){
 return speakers.filter(p=>p.id!==first.id&&!(p.handset&&first.handset)&&
   sq(p.x-first.x)+sq(p.z-first.z)+sq(p.y-first.y)<27&&
   sq(p.x-first.x)+sq(p.z-first.z)>.23);
}

// One exchange at a time. The second speaker is picked at the beginning
// but their turn is negotiated at its actual start (never prequeued under
// a live announcement, mute, viewpoint change or actor leaving the car).
export function createPassengerTalkPlan(random,bank=catalogue){
 let scene=null,due=Infinity,reply=null;
 const rotations=new Map(),cast=new Map();
 let lastPair=-1,lastSolo=-1,lastVoice=-1;
 const initial=n=>n>1?2.8+random()*3.5:6.7+random()*7.1;
 const rest=n=>n>1?8.5+random()*8.4:19+random()*23;
 function shuffle(bag,previous){
  for(let n=bag.length-1;n>0;n--){
   const j=Math.min(n,Math.floor(random()*(n+1)));
   [bag[n],bag[j]]=[bag[j],bag[n]];
  }
  if(bag[0]===previous&&bag.length>1)[bag[0],bag[1]]=[bag[1],bag[0]];
  return bag;
 }
 function choice(first,second,speed=0){
  const a=cast.get(first.id)||'',b=second?cast.get(second.id)||'':'';
  const register=v=>v?.slice(0,2)||'';
  const tag=(second?'pair':'solo/'+(first.seated?'sit':'stand')+'/'+(speed<4.2?'slow':'rolling'))+'/'+register(a)+'/'+register(b);
  const bankList=second?bank.pairs:bank.solos.map(c=>[c]);
  const fit=v=>{
   const fits=(expected,actual)=>!expected||!actual||register(expected)===register(actual);
   const situation=v[0]?.[4];
   const plausible=second||(!first.seated||situation!=='standing')&&(speed<4.2||situation!=='slow');
   return plausible&&fits(a,v[0]?.[3])&&fits(b,v[1]?.[3]);
  };
  let bag=rotations.get(tag);
  const last=second?lastPair:lastSolo;
  if(!bag?.length){
   bag=shuffle(bankList.map((_,i)=>i).filter(i=>fit(bankList[i])),last);
   rotations.set(tag,bag);
  }
  if(!bag.length)return null;
  let pick=0,score=-1;
  for(let i=0;i<bag.length;i++){
   const pair=bankList[bag[i]];
   // Keep an actor's vocal register once heard. Prefer its exact preset
   // when that line hasn't been used in this rotation. No voice inference
   // from the actor's appearance or outfit.
   const fitScore=(a&&pair[0]?.[3]===a?1:0)+(b&&pair[1]?.[3]===b?1:0)-(last===bag[i]&&bag.length>1?3:0);
   if(fitScore>score){pick=i;score=fitScore}
  }
  const index=bag.splice(pick,1)[0];
  const pair=bankList[index];
  function remember(person,voice){
   if(!person||!voice||cast.has(person.id))return;
   cast.set(person.id,voice);
   if(cast.size>180)cast.delete(cast.keys().next().value);
  }
  remember(first,pair[0]?.[3]);remember(second,pair[1]?.[3]);
  if(second)lastPair=index;else lastSolo=index;
  return pair;
 }
 function turn(cue,speaker,answer=false,solo=false){
  const rate=.97+.065*random(),accent=(.92+random()*.16)*(solo?.82:1);
  return {bank:cue[0],offset:cue[1],length:cue[2]/rate,rate,accent,speaker:speaker.id,answer};
 }
 return {
  interrupt(t){reply=null;due=Math.max(due,t+1.2+random()*1.75)},
  delay(seconds){due+=clamp(seconds,0,.95)},
  step(t,field,suppressed=false){
   const {scene:key,speakers,willing}=field;
   if(scene!==key){scene=key;reply=null;lastVoice=-1;due=t+initial(willing)}
   if(key===null||!bank.pairs.length||!bank.solos.length)return null;
   if(suppressed){reply=null;due=Math.max(due,t+1.1);return null}
   if(t<due)return null;
   if(reply){
    const answer=reply;reply=null;
    const listener=speakers.find(p=>p.id===answer.partner&&p.distance<=9.3);
    const original=speakers.find(p=>p.id===answer.original);
    if(t>due+1.1||!listener||!original||!partners(original,[listener]).length){
     due=t+rest(willing);return null;
    }
    const line=turn(answer.cue,listener,true);due=t+line.length+rest(willing);
    return line;
   }
   let pool=speakers.filter(p=>p.distance<8.2&&p.id!==lastVoice);
   if(!pool.length)pool=speakers.filter(p=>p.distance<8.2);
   if(!pool.length){due=t+3.4;return null}
   const hosts=pool.map(p=>[p,partners(p,speakers)]).filter(p=>p[1].length);
   let first=pool[0],second;
   if(hosts.length){
    const host=hosts[Math.min(hosts.length-1,Math.floor(random()*Math.min(4,hosts.length)))];
    first=host[0];
    second=host[1][Math.min(host[1].length-1,Math.floor(random()*Math.min(3,host[1].length)))];
   }
   lastVoice=first.id;
   const exchange=second&&choice(first,second);
   if(exchange){
    const [lead,response]=exchange;
    const line=turn(lead,first);
    due=t+line.length+.22+random()*.41;
    reply={cue:response,partner:second.id,original:first.id};
    return line;
   }
   if(first.distance>6.6||random()<.18){due=t+rest(1);return null}
   const take=choice(first,null,field.speed);
   if(!take){due=t+rest(1);return null}
   const line=turn(take[0],first,false,true);due=t+line.length+rest(1);
   return line;
  }
 };
}
