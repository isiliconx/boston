// The ordinary low deck is still where passengers step through both PCC
// doors. An accessible boarding point is a separate place along the rail.
// Extents are modeled, not a surveyed ramp profile or a boarding authority.
const HIGH=new Set(['cedargrove','butler','milton','centralavenue','capenstreet','mattapan']);
export function trolleyAccess(name){
 const key=name.toLowerCase().replace(/[^a-z]/g,'');
 return HIGH.has(key)?'ramp':key==='ashmont'?'mobile':'low';
}
export const trolleyRamp=Object.freeze({
 rise:.56,ramp:6.84,landing:2.07,width:1.42,offset:.138,rail:.066
});
export function miniHighRange(begin,end,deck){
 const sign=deck?.opposite?-1:1;
 const toe=sign===1?end:begin;
 const high=toe+sign*trolleyRamp.ramp,tip=high+sign*trolleyRamp.landing;
 return {...trolleyRamp,toe,high,tip,sign};
}
export function rampFloor(mini,d){
 return mini.rise*Math.max(0,Math.min(1,mini.sign*(d-mini.toe)/mini.ramp));
}
export function liftBay(deck,at,d0){
 const d=d0+13.632;
 return {d,x:deck.back(d,at(d))-deck.side*.905,width:1.155,length:1.99,height:1.386};
}
