import {trolleyAccess} from './trolley-access.js';
import {streetPlatformLayout} from './station-street-layout.js';
import {CANOPY_HALF,CHARLES_HALF} from './charles-layout.js';
// Station-specific visual references and known geometry caveats are linked in docs/stations.md.
export const routeColor = {Red:'#c92b36',Orange:'#ea8334',Blue:'#1786bc',Mattapan:'#bb202d'};
export function lineColor(route) {return routeColor[route]??'#18865c'}
export function lightRail(route){return route==='Mattapan'||route.startsWith('Green')}
export function gaugeEnvelope(route){
  if(route==='Red')return {edge:1.61,height:1.22,boreY:5.24};
  if(route==='Orange'||route==='Blue')return {edge:1.481,height:1.105,boreY:5.24};
  if(route==='Mattapan')return {edge:1.36,height:.22,boreY:5.24};
  return {edge:1.405,height:.34,boreY:5.24};
}
const s=(wall,floor,column,kind,details={})=>({wall,floor,column,kind,...details});
const known=new Map([
  ['harvard',s('#d9c69b','#666770','#929892','atrium',{wallTex:'glaze',floorTex:'harvardTile',floorU:1.82,floorD:1.95,roof:7.6,single:true,trim:'cream',harvard:'lower'})],
  ['porter',s('#a17554','#9c9487','#98705e','atrium',{wallTex:'brick',floorTex:'paver',roof:7.4,stair:true,single:true,trim:'cream',architecture:'porter'})],
  ['davis',s('#c38864','#a08873','#9b6957','brick',{wallTex:'brick',floorTex:'paver',roof:5.4,architecture:'davis'})],
  ['alewife',s('#aa8266','#a19480','#756c61','old',{wallTex:'brick',floorTex:'paver',stair:true,architecture:'alewife'})],
  ['central',s('#d3c8af','#92877d','#9e3a37','old',{wallTex:'smalltile',floorTex:'broadwayPaver',floorU:1.85,floorD:1.76,architecture:'central',referenceFinish:'central'})],
  ['kendallmit',s('#d5cbb8','#c3ac92','#ab3a31','kendall',{wallTex:'glaze',floorTex:'kendallTile',feature:'band',roof:5.23,width:4.34,floorU:1.72,floorD:1.72})],
  ['charlesmgh',s('#c4ac87','#a6a397','#55595b','charles',{shelter:'cantilever',roof:4.26,canopy:CANOPY_HALF/CHARLES_HALF})],
  ['parkstreet-red',s('#c8c4b7','#918b82','#a53336','old',{wallTex:'smalltile',floorTex:'paver',roof:5.1,extra:true,stair:true,parkLevel:'red'})],
  ['parkstreet-green',s('#c7c5b8','#a99f92','#a1a7a2','park',{wallTex:'glaze',floorTex:'brick',floorU:1.72,floorD:1.16,roof:5.55,extra:true,stair:true,parkLevel:'green'})],
  ['downtowncrossing-red',s('#c7bda8','#827971','#a64340','old',{wallTex:'smalltile',floorTex:'paver',roof:5.5,extra:true,stair:true,architecture:'dtxRed'})],
  ['downtowncrossing-orange',s('#d6cec1','#979084','#a2a899','old',{wallTex:'smalltile',floorTex:'paver',roof:5.1,extra:true,stair:true,architecture:'dtxOrange'})],
  ['southstation',s('#dad5c8','#ac9784','#8a8884','south',{wallTex:'glaze',floorTex:'paver',roof:5.5,extra:true,stair:true})],
  ['broadway',s('#d5c8aa','#9e8879','#a34542','old',{wallTex:'smalltile',floorTex:'broadwayPaver',floorU:1.67,floorD:1.67,roof:5.1,architecture:'broadway'})],
  ['jfkumas',s('#a5a59a','#877f73','#696d69','canopy',{shelter:'rib',canopy:.86})],
  ['jfk',s('#a5a59a','#877f73','#696d69','canopy',{shelter:'rib',canopy:.86})],
  ['ashmont-red',s('#c1b5a2','#918b84','#44545f','topside',{roof:5.6,shelter:'peak',canopy:.91})],
  ['mattapan-mattapan',s('#d5b696','#99948b','#545e58','trolley',{shelter:'rib',canopy:.62,width:3.26,trolleyTerminal:true})],
  ['capenstreet',s('#babeb5','#857e71','#676c63','trolley',{shelter:'small',canopy:.3})],
  ['valleyroad',s('#babeb5','#918673','#76766b','trolley',{shelter:'none',canopy:.0})],
  ['centralavenue',s('#a9aaa0','#99928a','#6f665a','trolley',{shelter:'small',canopy:.3})],
  ['milton',s('#ada8a0','#999285','#666c64','trolley',{shelter:'small',canopy:.45})],
  ['butler',s('#ada8a0','#999285','#666c64','trolley',{shelter:'small',canopy:.27})],
  ['cedargrove',s('#ada8a0','#999285','#666c64','trolley',{shelter:'small',canopy:.3})],
  ['aquarium',s('#dbd6cf','#ae8976','#345d75','aquarium',{roof:7.55,wallTex:'smalltile',floorTex:'aquariumPaver',floorU:2.04,floorD:1.98,curve:true,stair:true,glass:true})],
  ['state-orange',s('#c1b299','#8d7c6e','#ce672f','state',{wallTex:'smalltile',floorTex:'paver',roof:5.5,stair:true,single:true})],
  ['state-blue',s('#d6cdb8','#94958f','#527b87','old',{wallTex:'smalltile',floorTex:'paver',roof:5.3,stair:true,architecture:'stateBlue'})],
  ['bowdoin',s('#e4e3df','#8c8a82','#d2c4ad','bowdoin',{wallTex:'concrete',floorTex:'terrazzo',floorU:1.58,floorD:1.58,roof:5.4,extra:true,architecture:'bowdoin'})],
  ['maverick',s('#d5d2c6','#a5aaa5','#8e9b9c','modern',{roof:5.9,wallTex:'glaze',floorTex:'paver',stair:true,architecture:'maverick'})],
  ['wonderland',s('#bec2bf','#969b9a','#626b6d','canopy',{shelter:'peak',canopy:.95,roof:5.43,stair:true})],
  ['airport',s('#bfc5c3','#afb4ad','#5b6870','canopy',{shelter:'peak',canopy:.94,roof:5.53})],
  ['orientheights',s('#c9c5bb','#a09e91','#3f4f5c','canopy',{shelter:'slant',canopy:.82})],
  ['reverebeach',s('#bdc3c1','#9b9d97','#344c67','canopy',{shelter:'rib',canopy:.82})],
  ['southwestcorridor',s('#bdb296','#8d8c83','#66726c','canopy',{shelter:'slant',canopy:.76})],
  ['foresthills',s('#adab9e','#8f8a7d','#555c58','canopy',{shelter:'rib',canopy:.9,roof:6.39})],
  ['rouggles',s('#c9c7b9','#908b83','#645e50','canopy',{shelter:'peak',canopy:.92,roof:5.22})],
  ['ruggles',s('#b9b1a1','#8a8478','#5b574e','canopy',{shelter:'peak',canopy:.93,roof:6.3})],
  ['assembly',s('#d3d0bc','#ada89b','#d8d5c9','canopy',{outdoorPaving:'assembly',endFence:true,columnRound:true,shelter:'slant',roof:4.72,canopy:.75})],
  ['northstation',s('#d4d0c4','#c2bfb4','#9b9e9c','north',{wallTex:'glaze',floorTex:'paver',roof:6.02,stair:true,extra:true})],
  ['haymarket-green',s('#bfae99','#948c7e','#7c6553','old',{wallTex:'glaze',floorTex:'paver',roof:5.5,architecture:'hayGreen'})],
  ['haymarket-orange',s('#d9cdbb','#8f8375','#815c47','modern',{wallTex:'glaze',floorTex:'paver',roof:5.9,architecture:'hayOrange'})],
  ['governmentcenter-green',s('#e2e1d6','#a9a69e','#777f7b','gov',{wallTex:'glaze',floorTex:'paver',roof:6.7,stair:true,glass:true})],
  ['governmentcenter-blue',s('#dad9ce','#a09d94','#80918e','govblue',{wallTex:'smalltile',floorTex:'terrazzo',floorU:2.20,floorD:2.13,roof:5.5,stair:true,architecture:'govBlue',referenceFinish:'govBlue'})],
  ['copley',s('#d6d1bd','#949185','#356749','historic',{wallTex:'glaze',floorTex:'concrete',roof:5.27,feature:'mosaic',stair:true,architecture:'copley'})],
  ['arlington',s('#b7c5a9','#939482','#477b65','historic',{wallTex:'glaze',floorTex:'paver',roof:5.2,feature:'mosaic',architecture:'arlington'})],
  ['boylston',s('#afab95','#837970','#455f4f','historic',{wallTex:'smalltile',floorTex:'paver',roof:5.13,feature:'mosaic',vintage:true,architecture:'boylston'})],
  ['hynesconventioncenter',s('#c5b7aa','#a08f82','#547461','historic',{wallTex:'smalltile',floorTex:'paver',roof:5.07,architecture:'hynes'})],
  ['kenmore',s('#cbcfc0','#a4a398','#708e7d','modern',{wallTex:'glaze',floorTex:'paver',roof:5.55,extra:true,stair:true,architecture:'kenmore'})],
  ['chinatown',s('#a37767','#8d8275','#875647','old',{wallTex:'brick',floorTex:'paver',stair:true,architecture:'chinatown'})],
  ['backbay',s('#bcb2a2','#988d80','#926b54','old',{wallTex:'glaze',floorTex:'paver',stair:true,architecture:'backBay'})],
  ['andrew',s('#cec3ae','#938677','#8e3e39','old',{wallTex:'smalltile',floorTex:'brick',stair:true,architecture:'andrew'})],
  ['shawmut',s('#ded1b4','#a9a194','#9d785e','old',{wallTex:'smalltile',floorTex:'paver',stair:true,architecture:'shawmut'})],
  ['tuftsmedicalcenter',s('#b8a08a','#9b8271','#876854','old',{wallTex:'glaze',floorTex:'paver',stair:true,architecture:'tuftsMed'})],
  ['jacksonsquare',s('#b6aa91','#a39c88','#7f7866','old',{wallTex:'glaze',floorTex:'paver',stair:true,architecture:'jackson'})],
  ['stonybrook',s('#adae9c','#929a84','#707c6e','old',{wallTex:'glaze',floorTex:'paver',stair:true,architecture:'stony'})],
  ['prudential',s('#ddddd1','#a7a497','#657068','old',{wallTex:'glaze',floorTex:'paver',stair:true,architecture:'prudential'})],
  ['symphony',s('#d6cfbb','#9a9080','#607451','old',{wallTex:'glaze',floorTex:'paver',stair:true,architecture:'symphony'})],
  ['scienceparkwestend',s('#b9bdb5','#969890','#5c6c68','topside',{shelter:'slant',canopy:.6})],
  ['lechmere',s('#c7caca','#a5a5a1','#525d64','glx',{shelter:'slant',canopy:.83,roof:4.95,stair:true})],
  ['unionsquare',s('#c6cbca','#a7aaa6','#586365','glx',{shelter:'slant',canopy:.67,roof:4.8})],
  ['eastsomerville',s('#c5ccc9','#abaeab','#576366','glx',{shelter:'slant',canopy:.65,roof:4.76})],
  ['gilmansquare',s('#c6c8c5','#a9a9a5','#556268','glx',{shelter:'slant',canopy:.66,roof:4.82,stair:true})],
  ['magounsquare',s('#c7ccc7','#adafaa','#586169','glx',{shelter:'slant',canopy:.67,roof:4.82,stair:true})],
  ['ballsquare',s('#c5ccca','#a9a9a5','#969694','glx',{shelter:'slant',canopy:.68,roof:4.8,stair:true,ballSquare:true})],
  ['medfordtufts',s('#c6c9c3','#a9a9a2','#59646d','glx',{shelter:'slant',canopy:.68,roof:4.94,stair:true})],
  ['bostoncollege',s('#c4c8ba','#a9a29a','#475c52','tram',{shelter:'small',canopy:.48,terminal:true})],
  ['clevelandcircle',s('#c2c5b7','#98978e','#566b5e','tram',{shelter:'small',canopy:.42,terminal:true})],
  ['heathstreet',s('#bebeb2','#a6a197','#556d61','tram',{shelter:'small',canopy:.53,terminal:true})],
  ['riverside',s('#c1c1b8','#999a92','#56645b','canopy',{shelter:'rib',canopy:.72,terminal:true})],
  ['fenway',s('#c1c5bb','#999b91','#536e61','tram',{shelter:'small',canopy:.47})],
  ['reservoir',s('#bcc0b7','#9b978a','#51655c','tram',{shelter:'small',canopy:.66})],
  ['newtoncentre',s('#c1b59d','#908b81','#716b57','historicSurface',{shelter:'small',canopy:.62})]
]);
const sourceKey=stop=>stop.name.toLowerCase().replace(/[^a-z]/g,'');
export function profile(route,stop,type,direction,headsign='') {
  const key=sourceKey(stop);
  if(route==='Green-E'&&type==='street'&&
      (key==='fenwoodroad'||key==='missionpark'||key==='riverway'||key==='backofthehill')){
    const inbound=direction===1;
    // Approximate actual sidewalks outside the modeled car lane. Heath
    // Street's dedicated terminal loop is not a through-street curb stop.
    const curbEdge={fenwoodroad:inbound?4.80:4.25,missionpark:inbound?5.58:5.40,
      riverway:inbound?5.65:8.25,backofthehill:inbound?5.27:5.28}[key];
    return s('#b2b0a7','#a8a59d','#454e50','curbside',{
      single:true,street:true,width:2.7,height:(key==='missionpark'||key==='backofthehill')?.104:.092,
      streetEdge:curbEdge,curbApron:key==='missionpark'?1.23:0,bareCurb:key==='backofthehill',canopy:0,curbNoParking:key==='fenwoodroad',
      shelter:(key==='fenwoodroad'&&inbound||key==='missionpark'&&!inbound)?'small':'none'
    });
  }
  if(key==='harvard'&&(String(stop.id)==='70068'||(!stop.id&&(direction===1||/alewife/i.test(headsign)))))return s('#d9c69b','#666770','#a39d89','atrium',{wallTex:'glaze',floorTex:'harvardTile',floorU:1.82,floorD:1.95,roof:6.04,single:true,trim:'cream',harvard:'upper'});
  if(key==='porter')return {...known.get(key),porterLevel:(String(stop.id)==='70066'||!stop.id&&direction===1)?'lower':'upper'};
  if(route==='Mattapan'&&key==='ashmont')return s('#cac4b3','#938f82','#406965','trolley',{shelter:'butterfly',canopy:.94,width:4.6,single:true,ashmontPcc:true,trolleyAccess:'mobile'});
  if(route==='Green-E'&&key==='heathstreet')return s('#cabda6','#938778','#495e4b','tram',{shelter:'none',canopy:0,width:2.9,single:true,heathLoop:true,streetLayout:{paving:'asphalt'}});
  const model=known.get(key+'-'+route.split('-')[0].toLowerCase())??known.get(key);
  if(model&&route==='Mattapan')return {...model,trolleyAccess:trolleyAccess(stop.name)};
  if(model) return model;
  if(type==='tunnel') return s('#c3bca9','#92877b','#69736b','old',{wallTex:'smalltile',floorTex:'paver',roof:lightRail(route)?5.45:5.24,stair:true});
  if(route==='Mattapan')return s('#bbbcb1','#918a7c','#667064','trolley',{shelter:'small',canopy:.4});
  if(lightRail(route)){
    const streetLayout=type==='street'?streetPlatformLayout(route,stop):null;
    return s('#c2c7bb','#a7a49a','#506b62','tram',{shelter:'small',canopy:.35,streetLayout});
  }
  return s('#b6b8aa','#9b998d','#596769','canopy',{shelter:'rib',canopy:.65});
}
export function platformHalfLength(route,stop) {
  const n=sourceKey(stop);
  if(route==='Mattapan')return /ashmont|mattapan/.test(n)?15:10.5;
  if(route==='Red')return n==='harvard'?69:n==='charlesmgh'?CHARLES_HALF:67;
  if(route==='Orange')return 63;
  if(route==='Blue')return 48;
  if(/parkstreet|governmentcenter|kenmore|lechmere|unionsquare|tufts|station|gilmansquare|magounsquare|ballsquare|eastsomerville/.test(n))return 39;
  if(/bostoncollege|clevelandcircle|heathstreet/.test(n))return 24;
  return 27;
}
export function stationHalfLength(route,stop) {
  const n=sourceKey(stop);
  return platformHalfLength(route,stop)+(n==='aquarium'||n==='harvard'?12:7);
}
