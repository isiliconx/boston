import {statePathways} from './state-pathways.js';
const graph=statePathways(),edges=new Map([...graph.adjacency.values()].flat().map(p=>[p.id,p]));
const freeze=Object.freeze;
const fare=edges.get('state-131'),egress=edges.get('state-132'),toStairs=edges.get('state-124'),fromStreet=edges.get('state-128');
export const CITY_HALL_FARE_STUDY=freeze({
 // Increasing +z is toward the photographed paid lower flight.
 z:-toStairs.metres,unpaidApproach:fromStreet.metres,paidApproach:toStairs.metres,enter:fare.id,exit:egress.id,
 stairId:'state-101',sourceLanePhotoDate:'2015-08-21',fareBank:freeze([-1.12,.03,1.22]),
 serviceBay:freeze([-2.24,-1.30]),readerFront:.235,readerBack:.364,joinsStreet:false,joinsPlatform:false,representsLivePayment:false
});
export function makeCityHallFareMotion(){
 const f=CITY_HALL_FARE_STUDY;
 const gateThickness=.071;
 const service=f.serviceBay;
 const bodies=[...f.fareBank.map(x=>[x-.18,x+.18]),[-1.35,-1.27],[2.093,2.161]];
 const lanes=[{id:'reader-1',range:[-.94,-.15],tap:true},
  {id:'reader-2',range:[.21,1.04],tap:true},
  {id:'reader-3',range:[1.40,2.092],tap:true}];
 function lane(x,r){return lanes.find(l=>l.tap&&x-r>l.range[0]&&x+r<l.range[1]);}
 function fits(x,z,r,state){
  const dz=z-f.z;
  if(dz>-f.readerFront-r&&dz<f.readerBack+r&&bodies.some(([a,b])=>x+r>a&&x-r<b))return false;
  const close=Math.abs(dz)<r+gateThickness;
  if(!close)return true;
  if(!lane(x,r))return false;
  return state?.held?.id===lane(x,r)?.id&&state.held.time>=.33;
 }
 function tap(player,state){
  const laneAt=lane(player.x,.22),near=Math.abs(player.z-f.z)<=1.14;
  if(!near||!laneAt||player.z>f.z)return state;
  if(state.held?.id===laneAt.id)return state;
  return {...state,held:{id:laneAt.id,time:.01,from:'unpaid'},receipt:null};
 }
 function tick(player,state,dt,forwardZ=0){
  let {held,paid,receipt}=state;
  if(!held&&paid&&forwardZ<-.01&&player.z<f.z+.86&&player.z>f.z+.07){
   const l=lane(player.x,.22);
   if(l)held={id:l.id,time:.01,from:'paid'};
  }
  if(held){
   const z=player.z-f.z;
   if(z>.301&&!paid){paid=true;receipt=fare.id;}
   if(z<-.301&&paid){paid=false;receipt=egress.id;}
   const t=held.time+dt;
   held=t>2.45&&Math.abs(z)>.58?null:{id:held.id,time:t,from:held.from};
  }
  return {paid,held,receipt};
 }
 return {fits,tap,tick,lanes,service,bodies,initial:p=>({paid:p.z>f.z,held:null,receipt:null})};
}
