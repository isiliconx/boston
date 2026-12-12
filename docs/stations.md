# Stations and tunnels

The renderer builds a 3D environment at every rail stop supplied by the network snapshot. The station is attached to the selected trip's calibrated rail frame. Its platforms follow the measured horizontal alignment and follow the simulated track grade. Their gaps widen where the simulated trains sweep out on curves. Each rail family has its own edge and deck-height parameters.

## What is represented

- **Stations with distinctive references:** Harvard's separate platform levels (modeled as separate single-track views, including the higher outbound coffer lights); Kendall's cream and red walls, arched track divider and suggestion of the Kendall Band; Aquarium's pale segmented barrel vault and original geometric panels; Park Street's steel-clad supports, exposed utilities and yellow platform fans; the State Orange Line's tiled piers and overhead conduits; Copley's painted structure and glazed bands; South Station's near-continuous lights and original terminal-themed wall artwork; North Station's brighter steel-clad supports; Government Center's modern glass-and-tile treatment.
- **Surface references:** the curving Charles/MGH glazing, modern GLX canopies and windscreens, low Green Line B/C/E waiting platforms, Riverside and several distinct surface shelters, and Mattapan stops including mini-high boarding sections at Ashmont and Mattapan.
- **Procedural system:** other stops use plausible profiles selecting enclosed, historic tile, contemporary heavy rail, GLX, street median and trolley environments. All signs are generated; platform name and forward destination use the selected trip's data, with a nearby-stop diagram when track metadata is available. Signs are not an official sign package. Service times are not fabricated on arrival displays.
- **Tunnels:** paired heavy-rail bores and continuous shared Green Line chambers. Each is meshed along the actual path frame, with clearance adjustments, cables, apparent joints, emergency walks, portals and sparse fixtures. Portal openings in station end walls match the tunnel cross-section. These are representative construction types, not surveyed infrastructure.

The actual GTFS stop positions and the public service path do not identify every level, platform edge, curve cant, track circuit, signal, shaft, interior geometry, or switching layout. Those are approximations. The simulation's path-aligned visual models do not constitute architectural as-builts, a network of walkable concourses, or a usable transit operations reference. People are stylized, static scenery; surface structures are procedural, not photogrammetry.

## Integration and reproducibility

`src/station.js` exports `platformHalfLength(route,stop)`, `stationHalfLength(route,stop)`, `createStation({route,stop,type,frame,headsign,direction,quality})`, and `createTunnel({route,start,end,frame,portalStart,portalEnd,quality})`. A frame supplies the world position and quaternion at path distance in meters, optional track spacing in meters, and the existing optional `curve(d)` helper for clearance. The local convention is x right, y up, z negative forward. The group uses a translated origin for local GPU precision; add the group to the 3D scene without applying another track transform. Only the station shell span should suppress standard tunnel meshes; tracks must continue through the shell.

Geometries are merged by material or instanced. Procedural textures (up to 1024² structural maps and 1260×351 art panels) and PBR materials are shared where possible. Station-specific sign textures are generated on first use and disposed with the station. Each object can be disposed individually. `quality:'low'` suppresses commuters and dynamic point lighting. Sun/sky, weather and camera lighting are owned by the main scene. The station's update hook fades exterior lights in and out at night.

Standalone Chromium fixture:

```sh
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --quick
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --gallery
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --coverage
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --integrated
```

The coverage run built **341 unique route/stop/platform/environment combinations** in the working feed, with no empty/nonfinite bounds and no cabin-envelope ray hits at three points/heights on the primary track. It does not prove full end-to-end clearance for every car on every curve, and software WebGL is not physical-device performance data. Visual runs record selected screenshots in `qa/station/images`.

## Visual references

Only architectural details were consulted. Textures, models, station signs and artworks in the simulator are original. No photographs, external models, MBTA corporate roundels or copied mural art are used.

- [Harvard outbound platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:MBTA_Harvard_Station,_Upper_Platform,_August_2021.jpg)
- [Kendall/MIT southbound platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:Kendall_MIT_Southbound_MBTA_Red_Line_Platform,_June_2024.jpg)
- [Aquarium renovation (Ellenzweig, project architects)](https://www.ellenzweig.com/our-projects/massachusetts-bay-transportation-authority-2/)
- [State northbound platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:State_Northbound_MBTA_Orange_Line_Platform,_May_2024.jpg)
- [Park Street Green Line platforms (Wikimedia Commons)](https://commons.wikimedia.org/wiki/Category:Park_Street_station)
- [Copley platform photo (Miles in Transit)](https://milesintransit.com/2015/08/22/copley/)
- [Government Center rebuild (Barletta construction photography)](https://barlettaco.smugmug.com/Public-Transit-Systems/1301-MBTA-Government-Center)
- [South Station outbound platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:South_Station_Southbound_MBTA_Red_Line_Platform,_January_2025.jpg)
- [North Station platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:Northbound_MBTA_Orange_Line_train_entering_North_Station,_September_2024.jpg)
- [Charles/MGH project (MBTA)](https://www.mbta.com/projects/charlesmgh-and-longfellow-approach-viaduct-rehabilitation)
- [Charles/MGH entrance by Elkus Manfredi Architects](https://architizer.com/projects/charlesmgh-mbta-station/)
- [GLX station design open house (Mass.gov)](https://www.mass.gov/event/glx-open-house-public-meeting-03-20-2019)
- [Lechmere platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:Lechmere_MBTA_Green_Line_Station,_January_2025.jpg)
- [Boston College platform photo (Miles in Transit)](https://milesintransit.com/2016/11/21/boston-college/)
- [Ashmont trolley platform photo (Jeremiah Cox)](https://subwaynut.com/mbta/mattapan_high_speed_line/ashmont/)
- [Mattapan trolley platform (MBTA)](https://www.mbta.com/guides/subway-guide)
