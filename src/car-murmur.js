// Quiet, delexicalized human presence drawn from the licensed CC0 station
// ambience already used by the game. These are sub-word voiced fragments,
// not newly synthesized passengers, conversations or new field recordings.
// Offsets exclude the bangs and clunks elsewhere in the 15 second recording.
export const MURMUR_GRAINS=Object.freeze([
  Object.freeze([.36,.27]),Object.freeze([.64,.30]),Object.freeze([.95,.25]),
  Object.freeze([3.44,.28]),Object.freeze([5.215,.26]),Object.freeze([8.51,.25]),
  Object.freeze([9.47,.27]),Object.freeze([9.76,.22]),Object.freeze([10.26,.23])
]);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,Number.isFinite(x)?x:0));
const maxLevel=1.08;
const hallFactor=.66;

export function murmurField(state){
  const passing=state.trainId==='passage'&&state.view==='platform';
  const passenger=state.view==='passenger';
  const {level,pan}=state.murmur||{};
  if(!(level>.015&&(passenger||passing)))return {level:0,pan:0,passing:false};
  return {
    level:clamp(level,0,1)*maxLevel*(passing?hallFactor:1)/(1+.015*clamp(state.speed,0,24)),
    pan:clamp(pan,-1,1)*.57,passing
  };
}

export function createMurmurPlan(random){
  let key=null,next=Infinity,previous=-1;
  // No continuously looping bed. Short exchanges, breath-like gaps, then
  // silence of an unpredictable length. This also avoids a regular rhythm.
  return {
    take(t,field,scene,suppressed){
      if(scene!==key){key=scene;next=t+.35+random()*.90;previous=-1;}
      if(suppressed){next=Math.max(next,t+.48);return [];}
      if(!field.level||t<next)return [];
      const choose=()=>{
        let i=Math.min(MURMUR_GRAINS.length-1,Math.floor(random()*MURMUR_GRAINS.length));
        if(i===previous)i=(i+1)%MURMUR_GRAINS.length;
        previous=i;
        return MURMUR_GRAINS[i];
      };
      const group=[];
      const two=random()<.58;
      let when=t;
      for(let k=0;k<(two?2:1);k++){
        const [offset,length]=choose();
        const rate=.941+random()*.113;
        const len=length/rate;
        group.push({when,offset,length:len,rate,
          amp:(.75+random()*.27)*(k===1?.81:1),
          pan:clamp(field.pan+(random()-.5)*.31,-.72,.72),
          attack:.041,release:.112});
        when+=len+.026+random()*.153;
      }
      next=when+.72+random()*(field.passing?3.29:2.23);
      return group;
    }
  };
}
