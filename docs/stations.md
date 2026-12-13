# Stations and tunnels

The renderer builds a 3D environment at every rail stop supplied by the network snapshot. The station is attached to the selected trip's calibrated rail frame. Its platforms use the measured horizontal alignment and the simulated track grade. Their gaps widen where the simulated trains sweep out on curves. Each rail family has its own edge and deck-height parameters.

## What is represented

- **Stations with distinctive references:** Harvard's separate platform levels (modeled as separate single-track views, including the higher outbound coffer lights); Kendall’s burgundy and cream enamel bands, independently assembled historic photograph gallery, exposed red pipework, arched track divider and suggestion of the Kendall Band; Aquarium’s segmented central vault, separate perforated platform canopies and original geometric panels; Park Street's steel-clad supports, exposed utilities and yellow platform fans; the State Orange Line's tiled piers and overhead conduits; Copley's painted structure and glazed bands; South Station's near-continuous lights and original terminal-themed wall artwork; North Station's brighter steel-clad supports; Government Center's modern glass-and-tile treatment.
- **Surface references:** Assembly’s light gray weathered pours, twin segmented tactile edges, white cylindrical canopy supports, a few flush drains and illustrative open end fencing; the curving Charles/MGH glazing, burgundy railing band, sheet-metal help cabinet and Esplanade wayfinding, modern GLX canopies and windscreens, low Green Line B/C/E waiting platforms, Riverside and several distinct surface shelters, and Mattapan stops including mini-high boarding sections at Ashmont and Mattapan.
- **Procedural system:** other stops use plausible profiles selecting enclosed, historic tile, contemporary heavy rail, GLX, street median and trolley environments. All signs are generated; platform name and forward destination use the selected trip's data, with a nearby-stop diagram when track metadata is available. Signs are not an official sign package. Service times are not fabricated on arrival displays.
- **Tunnels:** representative cross-sections now vary by corridor: Cambridge Red and downtown Orange box structures, separate round heavy-rail bores where appropriate, a shared masonry vault between Aquarium and Maverick, and the shallow Tremont Subway chamber with support steel and overhead contact troughs. Damp wall joints, braced and sagging cables, offset fixture light pools, service ledges, drains, inset-looking recesses and worn aggregate are authored procedurally. Portal openings follow the same section model. These are not surveyed infrastructure; service hardware/signs and exact changes in construction are illustrative.

The actual GTFS stop positions and the public service path do not identify every level, platform edge, curve cant, track circuit, signal, shaft, interior geometry, or switching layout. Those are approximations. The simulation's path-aligned visual models do not constitute architectural as-builts, a network of walkable concourses, or a usable transit operations reference. The station module does not populate the platform with static figures; animated passengers are controlled separately. These are photo-referenced procedural structures, not photogrammetry.

### Charles/MGH

At each end of the sheltered section, the yellow **EXITS** panel and stair pictogram sit on a white strip below the burgundy band. The adjacent steel cabinet has its own grille, help panel, mounting plate and floor anchors. These are scenery, not working emergency equipment. A cantilevered ceiling leaves clear space beside the edge. Window grids and stone panels alternate behind the signs. The lights change from recessed strips and cylindrical downlights to individual lamps along the open railings. The curved glass concourse and stairs are exterior detail, not a playable passage.

The platform narrows toward both ends. The renderer and walking code share the same widths, benches, bins, cabinets and lighting posts. The dimensions are estimates, not a measured reconstruction of the building. The navigation test walks three bands from one end to the other on all four Red Line itineraries. Sightline tests cast rays toward both faceplates in each bay and at every quality setting, to catch any prop blocking the lettering.

### Underground platform lighting and landmark interiors

Interior surface colors sample a baked estimate of illumination at modeling time. The vertex field uses the actual fixtures’ positions, orientation, tube dimensions, and warmer or cooler color, with stronger grazing near the diffusers and contact shading placed at navigable fixture footprints. A small soft white enamel highlight sits immediately beneath each modeled wall sconce at Kendall. The medium/high tiers retain the existing moving local lights for metal and glass; there are no extra live light objects per lamp, reflection passes, or third-party textures for this revision.

- **Kendall/MIT:** Checker-grouted buff platform tile, ridged painted concrete fascia, a muted maroon standpipe and conduit bundle, and diagonal hangers and tube brackets. The historic panels use separately credited archival sources, a more continuous enamel face, and small caption typography. Both platform sides share one set of panel textures. The galleries' detailed sequence is an original layout, not an exact reconstruction.
- **Harvard:** The northbound platform uses recessed paired light wells, curved trackside shoulders and gray running-bond floor tile. The southbound level has a darker flat soffit, two continuous fluorescent strips, stainless cylindrical columns, and a suggestion of the stacked ramp gallery. Both directions have cast track-facing walls and continuous dark-red/ivory platform trim. The rails are still two independently simulated single-track views rather than a physically connected multilevel model.
- **Aquarium:** A layered silver collar with three shallow openings, a suspended screen grid, perforated curved panels, off-white and blue ceramic, and dark open risers with yellow nosing and glazed rails. The portals and access cores are representative; the stairs do not lead to a playable mezzanine.
- **Park Street:** Repeated transverse cable trays and overhead tubes, metallic support columns and the freestanding yellow fans, with station-geometry-based contact shading around the mounts and furniture.

## Integration and reproducibility

`src/station.js` exports `platformHalfLength(route,stop)`, `stationHalfLength(route,stop)`, `createStation({route,stop,type,frame,headsign,direction,quality})`, and `createTunnel({route,start,end,frame,portalStart,portalEnd,quality})`. `platformNavigation({route,stop,type,frame,direction})` exposes the same edge profile as the renderer and its approximate fixture collision footprints. A frame supplies the world position and quaternion at path distance in meters, optional track spacing in meters, and the existing optional `curve(d)` helper for clearance. The local convention is x right, y up, z negative forward. The group uses a translated origin for local GPU precision; add the group to the 3D scene without applying another track transform. Only the station shell span should suppress standard tunnel meshes; tracks must continue through the shell.

Public navigation uses absolute path metres for `d`, signed track-local metres for `x`, and height above the rail for floor `y`. Use `sample(d, side, x?)` to get the physical platform edge, back and floor. Positive x and side +1 are right relative to the train; the opposite track’s outside platform is explicitly named `'opposite'`. `walkSpans` returns clear intervals at the given body radius, `canStand` validates a move, and `clamp` gives a nearby valid spawn point if one exists. For world coordinates on grade, rotate `(x,y,0)` by the frame quaternion and add the frame position. A mini-high has a different floor height near the front edge; its ramps are included. Pillar, cabinet, bench, stair and windscreen collision bounds conservatively enclose local geometry. These are platform walking bounds, not a network of walkable station rooms or crossings.

Geometries are merged by material or instanced. PBR albedo, normal and ambient occlusion/roughness maps are shared, while station-specific lettering and wayfinding panels are generated and released with each station. The rail head, shoulders and web have distinct reflective materials; sleeper faces use a licensed wood relief map. Tunnel ballast mixes an original coarse aggregate texture with a limited number of instanced rock chips below the sleepers. Separate subdued lighting for soaked track material preserves texture under the headlight. Low-profile service walks, passivated clamps and baked tunnel light pools do not add dynamic light counts per loaded tunnel chunk. At medium and high detail, a few rectangular light emitters approximate the long pools and reflections cast by the lighting strips. Small point fills, weathered decals, vertex occlusion and separately drawn tactile modules retain depth where there is no dynamic shadow. The low graphics tier keeps the structural geometry and suppresses the additional local lights. Exposed paved decks use authored aggregate and wash patterns, subdued per-pour color, structural seal lines, localized contact falloff, and, at high detail, a merged shadow-casting canopy roof. The ground and every decorative seam remain at the shared pedestrian elevation; the modeled Assembly end gates attach outside the walkable interval. Clocks show Boston local time, not invented departure times. Atmospheric light and weather belong to the main scene.

Standalone Chromium fixture:

```sh
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --quick
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --gallery
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --coverage
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --walk --integrated
CHROMIUM=/path/to/chromium node tools/station-verify.mjs --tunnel
STATION_QA_DIR=qa/station/plates CHROMIUM=/path/to/chromium node tools/station-verify.mjs --plate
node --test qa/station/nav.test.mjs test/station-tunnel.test.js test/station-outdoor.test.js test/station-landmarks.test.js
```

The coverage run built **341 unique route/stop/platform/environment combinations**, checked navigation floor against the actual platform mesh, and found no invalid bounds, floor mismatches, or cabin-envelope ray hits at three sample positions/heights on the primary track. It does not prove full end-to-end clearance for every car on every curve, and software WebGL is not physical-device performance data. The navigation test covers **681 pattern stop instances and 40,120 sampled clear standing points** in the snapshot. Visual runs record selected screenshots in `qa/station/images`. The independent low-graphics, driver-height tunnel fixture uses the real track renderer, main-app-like headlight and fog, and emits six views under `qa/station/tunnel`. Landmark tests additionally exercise 24 direction/quality variants with 933 walking-height rays and 8,712 transverse carriage-envelope rays, and 16 explicit medium/high Charles/MGH drain-face intersections. The structural test samples the horizontal cross-section over both tracks across the mapped network; it is not an operational or civil safety inspection.

## Visual references

Platform reference photos were used for visual study; the photos of current stations are not included in the project. No private reference images, MBTA corporate roundels, photographs of the user, or copies of existing mural artwork are used. Station geometry, signage and original graphic treatments were modeled independently. The textures and historical archival inserts used in the actual model are credited below.

- [Harvard northbound platform, IliketrainsR211T](https://commons.wikimedia.org/wiki/File:Harvard_Northbound_MBTA_Red_Line_Platform_(1),_June_2024.jpg), [southbound platform](https://commons.wikimedia.org/wiki/File:Lower_level_platform_at_Harvard_station_March_2021_(3).jpg), and [its inter-platform ramps](https://commons.wikimedia.org/wiki/File:Ramps_between_platforms_at_Harvard_station_March_2021.jpg). [4300streetcar's stacked platform view](https://commons.wikimedia.org/wiki/File:Harvard_station_platforms_from_above_August_2024.jpg) shows the upper and lower structures in the same view.
- [Kendall/MIT southbound platform](https://commons.wikimedia.org/wiki/File:Kendall_MIT_Southbound_MBTA_Red_Line_Platform,_June_2024.jpg), [northbound platform](https://commons.wikimedia.org/wiki/File:Kendall_MIT_Northbound_MBTA_Red_Line_Platform,_September_2024.jpg), [Tony Webster's outbound platform view](https://commons.wikimedia.org/wiki/File:Outbound_platform_at_Kendall_MIT_station,_December_2014.jpg), and [architectural history at SAH Archipedia](https://sah-archipedia.org/buildings/MA-02-017-0002). Privately supplied visual references were studied locally but are not included.
- [Aquarium renovation (Ellenzweig, project architects)](https://www.ellenzweig.com/our-projects/massachusetts-bay-transportation-authority-2/) and Pi.1415926535's [triple arch](https://commons.wikimedia.org/wiki/File:Triple_arch_from_stairs_at_Aquarium_station,_July_2019.JPG) and [east mezzanine stairs](https://commons.wikimedia.org/wiki/File:East_stairs_to_mezzanine_at_Aquarium_station,_July_2019.JPG) photographs.
- [State northbound platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:State_Northbound_MBTA_Orange_Line_Platform,_May_2024.jpg)
- [Park Street Green Line platforms (Wikimedia Commons)](https://commons.wikimedia.org/wiki/Category:Park_Street_station)
- [Copley platform photo (Miles in Transit)](https://milesintransit.com/2015/08/22/copley/)
- [Government Center rebuild (Barletta construction photography)](https://barlettaco.smugmug.com/Public-Transit-Systems/1301-MBTA-Government-Center)
- [South Station outbound platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:South_Station_Southbound_MBTA_Red_Line_Platform,_January_2025.jpg)
- [North Station platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:Northbound_MBTA_Orange_Line_train_entering_North_Station,_September_2024.jpg)
- [Assembly, MBTA sustainable design case study](https://www.mbta.com/sustainability/sustainable-design-the-mbta-capital-program) and [Assembly public platform photography](https://milesintransit.com/2016/09/14/assembly/). Used as references for pale concrete/terrazzo appearance, warning strips and canopy treatment. Exact seal lines and end barriers remain modeled approximations; photographs themselves are not embedded.
- [Charles/MGH project (MBTA)](https://www.mbta.com/projects/charlesmgh-and-longfellow-approach-viaduct-rehabilitation)
- [Open railing and canopy transition, December 2024](https://commons.wikimedia.org/wiki/File:Charles_MGH_Northbound_MBTA_Red_Line_Platform,_December_2024.jpg), [covered platform, July 2024](https://commons.wikimedia.org/wiki/File:Charles_MGH_Northbound_MBTA_Red_Line_Platform,_July_2024.jpg), [open end, June 2024](https://commons.wikimedia.org/wiki/File:Charles_MGH_Northbound_MBTA_Red_Line_Platform,_June_2024.jpg), and [glass entrance, April 2018](https://commons.wikimedia.org/wiki/File:Charles_MGH_station_headhouse,_April_2018.jpg). These images informed the geometry. No photo pixels from those references are in the scene.
- [Charles/MGH entrance by Elkus Manfredi Architects](https://architizer.com/projects/charlesmgh-mbta-station/)
- [GLX station design open house (Mass.gov)](https://www.mass.gov/event/glx-open-house-public-meeting-03-20-2019)
- [Lechmere platform (Wikimedia Commons)](https://commons.wikimedia.org/wiki/File:Lechmere_MBTA_Green_Line_Station,_January_2025.jpg)
- [Boston College platform photo (Miles in Transit)](https://milesintransit.com/2016/11/21/boston-college/)
- [Ashmont trolley platform photo (Jeremiah Cox)](https://subwaynut.com/mbta/mattapan_high_speed_line/ashmont/)
- [Mattapan trolley platform (MBTA)](https://www.mbta.com/guides/subway-guide)

### Tunnel reference photography (visual study only)

- [MBTA Red Line, Alewife to Harvard track work](https://www.mbta.com/news/2024-02-16/mbta-successfully-completes-expedited-critical-track-work-red-line-removes-8-speed), slab-like northern roadbed, side bays and cut-and-cover structure.
- [MBTA Red Line, Charles/MGH and Kendall track work](https://www.mbta.com/news/2024-11-25/red-line-now-slow-zone-free-the-first-time-least-20-years), parallel utilities and dark concrete/ballast finishes.
- [MBTA Blue Line Harbor Tunnel program](https://www.mbta.com/projects/blue-line-harbor-tunnel-infrastructure-improvements), two tracks under one lined curve, wet wall deposits and side treatment.
- [MBTA Orange Line, Wellington to Back Bay track work](https://www.mbta.com/news/2024-06-10/mbta-makes-significant-progress-expedited-critical-track-work-orange-line-removes) and [Tufts Curve](https://www.mbta.com/projects/tufts-curve-and-speed-restrictions), shallow concrete, cable trays and service walks.
- [MBTA Green Line winter track work at Boylston](https://www.mbta.com/news/2024-01-29/mbta-successfully-completes-expedited-critical-track-work-green-line-removes-16) and [public report on replacement of original overhead troughs](https://www.yahoo.com/news/articles/green-line-gone-dark-peek-101052513.html), shallow historic framing with replacement metal overhead supports rather than an unbroken brick vault.

No tunnel photographs were embedded. Tunnel walls, maintenance labels and ballast have no new external dependencies. Approximate objects are not intended to show actual equipment, emergency routing, or exact engineering chainage.

## Embedded station/track materials and archival inserts

Scanned PBR maps downsampled and converted to WebP from **Poly Haven**, [CC0](https://polyhaven.com/license), retain matched color, normal and packed AO/roughness channels. The floor and wall diffuse scans were neutralized for location-specific tints. A single grain strip was cropped from the planks to avoid painted plank seams on individual ties.

| Runtime asset prefix | Source |
| --- | --- |
| `station_floor` | [Floor Tiles 08](https://polyhaven.com/a/floor_tiles_08) |
| `station_wall` | [Rounded Square Tiled Wall](https://polyhaven.com/a/rounded_square_tiled_wall) |
| `station_iron` | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) |
| `station_timber` | [Wood Planks](https://polyhaven.com/a/wood_planks) |

The Kendall wall uses an original arrangement of four independently sourced historical photographs/map scans, excerpted in black and white to suit the platform’s enamel-panel aesthetic. The archive captions are original. Short interpretive texts also draw on [MIT Libraries’ 1916 move exhibit](https://libraries.mit.edu/exhibits/exhibit/the-great-stride-mit-moves-to-cambridge/) and [MassDOT’s Longfellow Bridge project history](https://www.mass.gov/info-details/massachusetts-department-of-transportation-completed-projects). This is not a replica of the station's installed artwork.

| Runtime asset | Public-domain archive |
| --- | --- |
| `station_archive_loop.webp` | [Kendall Square headhouse and surface-car loop, 1912](https://commons.wikimedia.org/wiki/File:Kendall_Square_headhouse_and_surface_car_loop,_1912.jpg), *Electric Railway Journal*, 1912 |
| `station_archive_portal.webp` | [Kendall Square subway portal, 1912](https://commons.wikimedia.org/wiki/File:Kendall_Square_subway_portal,_1912.jpg), Boston Elevated Railway, digitized by Boston Public Library |
| `station_archive_atlas.webp` | [Kendall Square area, 1903](https://commons.wikimedia.org/wiki/File:Cambridge,_Massachusetts,_Kendall_Square_Area,_1903.jpg), George W. and Walter S. Bromley, *Atlas of the City of Cambridge, Massachusetts* |
| `station_archive_dome.webp` | [MIT campus aerial](https://commons.wikimedia.org/wiki/File:Massachusetts_Institute_of_Technology_campus_aerial_War_Department_1925.jpg), U.S. War Department, NARA |
