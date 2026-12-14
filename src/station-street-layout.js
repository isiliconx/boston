// Station equipment plans only. No platform berth, elevation or alignment
// adjustments: the imported railway is an earlier track/service snapshot.
// B: firsthand photo sets linked in docs/stations.md.
// C: Brookline/MBTA March 2026 sheets 15, 17–24, adapted within the existing deck.
const fittings={
 'Green-B/bostonuniversitycentral':{barrier:'campusIron'},
 'Green-B/blandfordstreet':{outbound:'none',shelterBench:false,barrier:'low',paving:'asphalt'},
 'Green-B/packardscorner':{outbound:'none',shelterBench:false,barrier:'splitWall',paving:'asphalt'},
 'Green-B/griggsstreet':{outbound:'none',shelterBench:false,barrier:'splitWall',paving:'asphalt',junction:[.82]},
 'Green-B/allstonstreet':{outbound:'none',shelterBench:false,barrier:'allstonMetal',paving:'asphalt',junction:[.88]},
 'Green-B/warrenstreet':{outbound:'none',shelterBench:false,barrier:'splitWall',paving:'asphalt'},
 'Green-B/washingtonstreet':{barrier:'pickets',junction:[.10,.90]},
 'Green-B/sutherlandroad':{inbound:'none',outbound:'none',barrier:'low',paving:'asphalt'},
 'Green-B/chiswickroad':{inbound:'none',outbound:'none',barrier:'low',paving:'asphalt',junction:[.13]},
 'Green-B/chestnuthillavenue':{inbound:'none',outbound:'none',barrier:'narrowApron',paving:'asphalt',junction:[.16]},
 'Green-B/southstreet':{inbound:'none',outbound:'none',barrier:'low',paving:'asphalt',junction:[.86]},
 'Green-C/hawesstreet':{inbound:'none',outbound:'none',barrier:'beacon',lawn:[[.16,.41]],junction:[.09,.91],call:.74,panel:.32},
 'Green-C/kentstreet':{barrier:'low',paving:'asphalt',junction:[.91]},
 'Green-C/saintpaulstreet':{barrier:'beacon',lawn:[[.34,.81]],junction:[.12,.91],call:.66,panel:.90},
 'Green-C/summitavenue':{barrier:'beacon',lawn:[[.39,.81]],junction:[.10,.90],call:.76,panel:.14},
 'Green-C/brandonhall':{barrier:'beacon',lawn:[[.31,.61]],junction:[.13,.89],call:.79,panel:.82},
 'Green-C/tappanstreet':{barrier:'beacon',lawn:[[.14,.35],[.65,.86]],junction:[.09,.92],call:.72,panel:.88},
 'Green-C/deanroad':{barrier:'beacon',lawn:[[.53,.81]],junction:[.11,.92],call:.71,panel:.16},
 'Green-C/englewoodavenue':{barrier:'beacon',lawn:[[.11,.40],[.64,.89]],junction:[.07,.90],call:.81,panel:.18,stagger:true},
};
export function streetPlatformLayout(route,stop){
  return fittings[route+'/'+stop.name.toLowerCase().replace(/[^a-z]/g,'')]??null;
}
export function shelterForDeck(p,deck,direction){
  const actual=deck.opposite?1-direction:direction;
  return p.streetLayout?.[actual===1?'inbound':'outbound']??p.shelter;
}

export function sparePlatform(p,deck,direction){
  return p.streetLayout?.paving==='asphalt'&&shelterForDeck(p,deck,direction)==='none';
}
