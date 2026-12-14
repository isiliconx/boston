import people from '../assets/people/people.json';
import {miniLink,esc} from './common.js';

const terrain=[
 ['MassGIS · Spring 2025 aerial imagery','https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery'],
 ['Boston Parks and Recreation · 2024 tree canopy','https://www.boston.gov/departments/parks-and-recreation/canopy-change-assessment'],
 ['Cambridge GIS · 2024 tree canopy','https://www.cambridgema.gov/gis/gisdatadictionary/environmental/environmental_treecanopy2024'],
 ['Boston streetlight locations','https://data.boston.gov/dataset/streetlight-locations'],
 ['Cambridge streetlights','https://www.cambridgema.gov/gis/gisdatadictionary/infra/infra_streetlights']
];
const kendall=[
 ['Kendall headhouse and loop · Electric Railway Journal, 1912','Kendall_Square_headhouse_and_surface_car_loop,_1912.jpg'],
 ['Kendall portal · Boston Elevated Railway, Boston Public Library, 1912','Kendall_Square_subway_portal,_1912.jpg'],
 ['Cambridge atlas · George W. and Walter S. Bromley, 1903','Cambridge,_Massachusetts,_Kendall_Square_Area,_1903.jpg'],
 ['MIT campus aerial · U.S. War Department, NARA','Massachusetts_Institute_of_Technology_campus_aerial_War_Department_1925.jpg']
];
const material=['Floor Tiles 08','Rounded Square Tiled Wall','Metal Plate 02','Wood Planks','Red Brick','Red Brick 03','Brick Pavement 04','Concrete Pavement 03',
 'Pavement 02','Stone Tile Wall','Sandstone Blocks 04','Tree Bark 03','Island Tree 02','Leafy Grass'];
const cc0=miniLink('CC0','https://creativecommons.org/publicdomain/zero/1.0/');
const by4=miniLink('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/');
const links=items=>items.map(([name,url])=>'<li>'+miniLink(name,url)+'</li>').join('');
export function visualCredits(){
 const names=people.filter(p=>p.lod==='near').map(p=>miniLink(esc(p.id[0].toUpperCase()+p.id.slice(1)),p.source));
 return '<details><summary>Street, station and people assets</summary>'+
 '<p>Reprojected aerials and canopy samples; reconstructed street lighting.</p><ul>'+links(terrain)+'</ul>'+
 '<p>Additional material scans from Poly Haven, '+cc0+': '+
 material.map(n=>miniLink(n,'https://polyhaven.com/a/'+n.toLowerCase().replaceAll(' ','_'))).join(', ')+'. Additional ground material: '+miniLink('Grass 001 · ambientCG','https://ambientcg.com/view?id=Grass001')+
 ' ('+cc0+'). Cropped and color adjusted.</p>'+
 '<p>Public-domain material in the reconstructed Kendall/MIT history panels:</p><ul>'+
 links(kendall.map(([name,file])=>[name,'https://commons.wikimedia.org/wiki/File:'+file]))+'</ul>'+
 '<p>Innerscene locomotion characters: '+names.join(', ')+' ('+cc0+'). Adapted clothing, textures, poses and motion. Crowd size and behavior are simulated, not live ridership data.</p></details>';
}
export function voiceCredits(){
 return '<details><summary>Voice synthesis</summary><p>Announcements are original simulations, not official T recordings. Produced offline with '+
 miniLink('Kyutai Pocket TTS without voice cloning','https://huggingface.co/kyutai/pocket-tts-without-voice-cloning/tree/a7056f505a4a8ca72d8b5fb1440071d6f1a35739')+
 ' ('+by4+'), then timed and filtered for the in-game loudspeakers.</p><p>'+
 miniLink('Source voice credits','https://huggingface.co/kyutai/tts-voices')+': '+
 miniLink('Voice-Zero · bill_boerst','https://github.com/OwenTyme/voice-zero')+' ('+cc0+'); '+
 miniLink('CSTR VCTK · p361 and p333 (eve and mary)','https://datashare.ed.ac.uk/handle/10283/3443')+' ('+by4+'); '+
 miniLink('Unmute Voice Donation · marius','https://unmute.sh/voice-donation')+' ('+cc0+').</p></details>';
}
