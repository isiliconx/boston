// The Charles and the sky must reflect the same light field. Work in linear
// radiance. The photographic HDR supplies structure, not a fixed direction
// for the Sun or a second, photographed horizon. A compressed low deck drifts
// across broader, higher clouds and catches the last light after sunset.
export const bostonSky=`
vec3 bostonCloud(sampler2D pano,vec3 d,float seconds){
 float h=clamp(d.y,0.,1.);
 float u=atan(d.z,d.x)*.159154943+.50;
 vec2 uv=vec2(u+seconds*.000035,.5+asin(.286+.714*h)*.318309886);
 vec3 mass=texture2D(pano,uv).rgb;
 // Near the horizon a small vertical angle covers a long way through a
 // cloud layer. Use a second, faster-moving projection of that solid angle.
 float elev=.291+.579*(h/(h+.157));
 vec3 fringe=texture2D(pano,vec2(.317-u+seconds*.000074,.5+asin(elev)*.318309886)).rgb;
 float key=.32*(1.-smoothstep(.02,.58,h));
 return mix(mass,fringe,key)+.34*key*(fringe-.28);
}
vec3 bostonSky(vec3 d,vec3 cloud,vec3 sunDir,vec3 horizon,float night,float weather,float twilight){
 float h=clamp(d.y,0.,1.);
 float e=clamp(sunDir.y,-1.,1.);
 float alignment=dot(d.xz,sunDir.xz)/max(.003,length(sunDir.xz));
 float toward=clamp(.5+.5*alignment,0.,1.);
 float beam=clamp(dot(d,sunDir),0.,1.);
 float air=exp(-h*4.35);
 float raw=max(.0,dot(cloud,vec3(.213,.715,.072)));
 float grey=clamp((raw-.088)*1.37,0.,1.);
 float white=clamp((raw-.25)*.885,0.,1.);
 float opacity=smoothstep(.135,.71,raw);
 float veil=clamp((cloud.r+.036)/(cloud.b+.05),0.,1.);
 float density=max(.0,opacity*.73+smoothstep(.55,.9,veil)*.45-.042);
 float cover=min(1.,density+weather*.71);
 float highAir=exp(-h*2.9);
 float corona=pow(beam,10.);
 vec3 blue=mix(vec3(.039,.128,.389),vec3(.40,.565,.77),air);
 blue+=vec3(.029,.051,.071)*toward*highAir;
 vec3 cumulus=vec3(.158,.218,.314)+vec3(.665,.655,.633)*grey+vec3(.450,.363,.229)*white;
 cumulus+=corona*vec3(.41,.315,.24);
 vec3 day=mix(blue,cumulus,min(1.,density));
 day+=vec3(.442,.327,.229)*corona*(1.-.74*cover);

 // Around civil twilight the horizon nearest the Sun stays luminous
 // while buildings, overhead air and the opposite shore are in blue light.
 float after=smoothstep(-.177,-.040,e);
 float dawn=1.-smoothstep(.023,.213,e);
 float golden=after*dawn;
 float light=smoothstep(-.122,.133,e);
 float bank=exp(-h*7.65);
 float wash=exp(-h*4.4);
 float litSide=pow(toward,3.);
 float peachBand=exp(-pow(abs((h-.093+.41*e)*6.2),2.));
 vec3 indigo=mix(vec3(.015,.029,.092),vec3(.062,.131,.274),light);
 vec3 dusk=mix(indigo,vec3(.206,.146,.258)+vec3(.313,.154,.078)*light,highAir);
 dusk+=vec3(.89,.195,.051)*peachBand*(.088+.59*litSide);
 dusk+=vec3(1.31,.61,.215)*bank*(.216+litSide);
 dusk+=vec3(1.61,.73,.25)*pow(beam,17.)*(.236+.89*light);
 vec3 scud=mix(vec3(.082,.072,.126),vec3(.273,.210,.247),grey);
 vec3 ember=vec3(1.27,.243,.091)*(.12+.88*litSide)*(.21+.79*grey);
 scud+=ember*(.21+.79*exp(-h*3.05))*(.91+.46*light);
 scud+=vec3(.39,.15,.067)*white*(.07+.93*litSide);
 dusk=mix(dusk,scud,min(.81,density*.75));
 dusk*=.45+.55*smoothstep(-.14,.046,e);
 vec3 sky=mix(day,dusk,max(dawn,twilight*.71));
 float evening=smoothstep(-.173,-.028,e);
 vec3 nocturne=mix(vec3(.0035,.0042,.0079),vec3(.0128,.0118,.015),highAir);
 nocturne+=vec3(.0095,.0079,.0061)*grey*(.34+.66*air);
 sky=mix(nocturne,sky,evening);
 // At the very edge, distant scattering ties the sky to the city fog.
 vec3 cloudDeck=mix(vec3(.006,.008,.012),vec3(.218,.266,.325),1.-night);
 cloudDeck*=.53+.76*grey+.067*white+.28*highAir;
 cloudDeck+=vec3(.132,.068,.056)*golden*(.08+.86*litSide)*wash;
 sky=mix(sky,cloudDeck,weather*(.83+.17*weather));
 sky=mix(sky,horizon,(1.-smoothstep(.0,.062,h))*(.50-.31*golden));
 return max(vec3(0.),sky);
}
`;
