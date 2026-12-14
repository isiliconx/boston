// Paid approaches only. Counts below model the scale of the bank, not
// current inventory, fare policy, or accessibility. 2014 is the date of
// the MBTA Blue Book equipment table, not the date of this GTFS snapshot.
// Match the AFC Gates column alone; the next two columns count vending
// machines. Avoid applying a station-wide total to each individual lobby.
const historical={
 'alfcl-058':12,'alfcl-003':3,'davis-041':10,'portr-114':12,
 'harsq-146':6,'harsq-071':11,
 'cntsq-063':7,'cntsq-066':7,'cntsq-064':3,'cntsq-062':3,'cntsq-065':3,'cntsq-067':3,
 'knncl-036':6,'knncl-040':6,'knncl-038':3,'knncl-042':3,
 'chmnl-003':8,
 'dwnxg-153':5,'dwnxg-305':8,'dwnxg-322':4,'dwnxg-301':3,
 'brdwy-043':6,'andrw-078':7,'nqncy-049':5,'nqncy-097':5,
 'qnctr-025':8,'qamnl-036':6,'brntn-078':6,'fldcr-017':7,'smmnl-007':4,
 'ogmnl-058':8,'welln-025':7,'sull-033':9,'ccmnl-007':5,
 'haecl-003':7,'haecl-166':7,
 'state-045':6,'state-047':3,'state-121':6,'state-132':3,
 'chncl-043':6,'chncl-020':5,'tumnl-041':8,'tumnl-003':3,
 'masta-062':7,'rcmnl-032':8,'jaksn-023':6,'sbmnl-007':6,'grnst-007':6,
 'boyls-012':5,'boyls-014':4,'armnl-043':6,'coecl-026':8,'coecl-028':7,
 'hymnl-025':8,'kencl-065':7,'river-005':4,'prmnl-030':6,
 'symcl-031':3,'symcl-029':3,'rbmnl-009':5,'bmmnl-007':6,'sdmnl-018':5,'wimnl-018':5,
 'aport-033':10,'aport-019':3,'aqucl-075':7,'aqucl-101':4,'bomnl-014':5
};
// Rebuilt headhouses, split concourses and ambiguous matches get
// representative proportions. Exit-only metadata always wins.
const composed={
 'pktrm-433':7,'pktrm-183':5,'pktrm-169':2,'pktrm-443':3,'pktrm-178':3,
 'sstat-024':8,'sstat-022':6,'shmnl-009':3,'shmnl-029':5,
 'asmnl-007':6,'asmnl-023':5,'asmnl-047':3,'wlsta-073':5,
 'astao-013':5,'astao-053':4,'north-106':8,'north-120':4,'north-125':4,
 'north-023':5,'north-026':4,'state-212':3,'state-226':3,
 'bbsta-179':10,'rugg-189':8,'forhl-057':8,'forhl-176':4,
 'spmnl-057':4,'spmnl-055':4,'gover-122':8,
 'wondl-135':6,'orhte-099':5,'orhte-063':3,'mvbcl-033':7,'mvbcl-023':4
};
export function bankPlan(p,o){
 if(!p.paid)return null;
 const key=o.threshold.gateId;
 const date=Object.hasOwn(historical,key)?2014:null;
 const target=historical[key]??composed[key]??(p.exitOnly?3:p.wide?8:6);
 const room=p.room,pitch=.952,extra=.255,edge=.469;
 const capacity=Math.floor(((room-edge)*2-extra)/pitch);
 const count=Math.min(target,capacity);
 const sign=['davis','harsq','dwnxg','river','bbsta','smmnl','aqucl','astao','prmnl'].includes(p.id)?-1:1;
 // One slightly broader interval. The side and exact cabinet spacing are
 // illustrative and are never used to calculate a passable path.
 const wide=sign<0?0:count-1;
 const half=(count*pitch+extra)/2;
 const spare=Math.max(0,room-half-.16);
 const booth=spare>1.58&&!p.exitOnly;
 const offset=booth?Math.min(.49,spare*.23)*-sign:0;
 const locations=Array.from({length:count+1},(_,i)=>offset-half+pitch*i+(i>wide?extra:0));
 if(p.gateway){
  // Let the architectural axis continue through an actual gap rather than
  // through the cabinet of a bank with an even number of lanes.
  const center=locations.slice(1).map((x,i)=>(x+locations[i])*.5).sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
  for(let j=0;j<locations.length;j++)locations[j]-=center;
 }
 return {locations,wide,year:date,count,target,key,booth:booth?sign:0};
}

export function boothWindow(k,p,bank){
 const d=bank.booth;
 if(!d)return;
 const {m,box,tube,plate,tilt,decal}=k;
 const {room:w,top:t,gate:g}=p;
 const edge=d*(d<0?bank.locations[0]:bank.locations.at(-1))+.163;
 const width=Math.min(w-edge-.41,2.071),x=d*(edge+.211+width/2);
 const face=g+.158,y=t+1.105;
 // Recessed glazed booth beside the bank. All objects stay on the far
 // side of the travel limit, clear of the ticket machine footpaths.
 const shell=p.old?m.ink:m.cladding;
 box(x,t+.485,g+.91,width,.969,1.518,shell);
 box(x,t+.081,g+.903,width+.018,.162,1.531,m.blackSteel);
 box(x,t+1.003,g+.863,width+.084,.076,1.642,m.metal);
 box(x,t+1.462,g+1.64,width,1.342,.043,m.lead);
 box(x,t+2.179,g+.91,width+.073,.286,1.532,shell);
 box(x,t+2.018,g+1.133,width-.204,.022,.378,m.tubeCool);
 for(const e of [-1,1]){
  const u=x+e*(width*.5-.041);
  box(u,t+1.52,g+.894,.018,.993,1.4,m.chromeGlass);
  for(const a of [face,g+1.628]){
   box(u,t+1.501,a,.087,1.115,.082,m.ink);
   box(u,t+1.501,a-.044,.051,1.109,.012,m.silver);
  }
 }
 box(x,t+1.562,face+.026,width-.142,.921,.019,m.chromeGlass);
 box(x,t+1.584,face+.048,.042,.956,.043,m.metal);
 tube(x-.103,y+.215,face-.008,x-.103,y+.215,face+.041,.104,m.dull);
 for(let i=-2;i<=2;i++)box(x-.103,y+.219+i*.022,face-.011,.117,.012,.008,m.ink);
 const display=decal('service-booth',592,102,({w,h,fill,label})=>{
  fill('#1b2226',0,0,w,h);
  label('INFORMATION',w*.5,h*.534,56,'#f2f2e5',w-42,700);
 });
 plate(x,t+2.18,face-.016,Math.min(width-.12,1.18),.193,display);
 // An empty counter: monitor, hinge, closed notebook, pad and desk mat.
 box(x,t+1.044,g+.833,width-.126,.012,.613,m.blackSteel);
 box(x+.223,t+1.066,g+.57,.226,.018,.167,m.sand,tilt(0,.161,0));
 box(x+.223,t+1.078,g+.57,.236,.009,.175,m.green,tilt(0,.161,0));
 tube(x-.244,t+1.058,g+1.03,x-.244,t+1.337,g+1.03,.035,m.dull);
 box(x-.244,t+1.381,g+.944,.403,.282,.069,m.tar,tilt(-.139,.14,0));
}
