# Walkable station transfers

The transfer hall is a compact, autonomous Three.js scene drawn with the
simulator's existing renderer. It is not a modal, network request, or separate
browser page. A caller constructs `createInterchangeHall({from, option, quality})`,
moves along `length` metres using normalized progress and a lateral offset, and
uses `pose(progress, offset)` for the 1.61 m walking camera. Call
`dispose()` when the player reaches or leaves the passage. The camera is
kept within a ±0.65 m aisle. The scene also gives the renderer its calibrated
exposure. Floor treads remain discrete while the camera's
eye smooths the change in grade.

At Park Street, the reconstructed lower Red berth rises to the Green deck in
two flights around a landing. When a GTFS stair count is available, the roof and
floor follow it (21 risers for the modeled Red–Green route); a same-level
cross-platform option is not presented as a change of deck, and an opposite
Green platform connection can use a lower passage. Left/right bends and
wayfinding distinguish Government Center & North from Copley & West. The
westbound directory lists Boston College, Cleveland Circle, Riverside, and
Heath Street. Other stations use their transfer data when available and a
generic modeled passage, not a claimed station survey. For a surface
connection, a separate open-air paved path reaches a sheltered platform
approach behind a continuous steel railing. The tracks run alongside it,
not across the walking route. The background track
glimpse is scenery; actual boarding remains in the existing simulator.

## Evidence and scope

- [Park Street station / elevator connections, MBTA](https://www.mbta.com/stops/place-pktrm):
  the operator separates Copley & West, Government Center & North, the Green
  Line underpass, and the Red Line center platform. The passage uses published
  GTFS level and pathway inputs where available.
- Pi.1415926535's [stairs from the lobby to southbound Red, 2021](https://commons.wikimedia.org/wiki/File:Stairs_to_southbound_Red_Line_platform_from_Park_Street_station_lobby,_July_2021.jpg):
  orange border over dark red tiles, concrete header, equipment above the
  tunnel, and an adjoining narrow path to northbound Green.
- Daderot's [stair down from westbound Green toward Alewife, 2018](https://commons.wikimedia.org/wiki/File:Stairs_to_northbound_Red_Line_platform_at_Park_Street,_February_2018.jpg):
  glossy red parapets built around a stair opening, stainless column cladding,
  and fluorescent strips under exposed service runs.
- Chad Davis's [red-tiled stairwell, 2025](https://chaddavis.photography/park-street-station-stairwell-mbta-boston/):
  extensive red square tiles, charcoal edge at the foot of the wall, paired
  steel handrails on black brackets, and textured nosings.
- Pi.1415926535's [northbound Green sub-passage entrance, 2019](https://commons.wikimedia.org/wiki/File:Stairs_to_Park_Street_sub-passage_from_Green_Line_side_platform,_December_2019.JPG)
  and Beyond My Ken's [westbound Green platform, 2017](https://commons.wikimedia.org/wiki/File:Southbound_Green_Line_platform_at_Park_Street_station,_August_2017.jpg)
  informed the open upper-deck sightline and structural palette.
- The [Fenway path station photo, December 2025](https://commons.wikimedia.org/wiki/File:Fenway_Multiuse_Path_December_2025.jpg)
  and the [MBTA Fenway flood-protection project photographs](https://static1.squarespace.com/static/555c1181e4b040f3239602f4/t/5b171ef4575d1f03d44f6e2b/1528241908403/Green%2BLine%2BFlood%2BProtection%2BProject.pdf)
  informed the open-air path and contextual rail cut. They are not a survey
  of any particular platform connection.

All visible geometry, sign plates and textures are original generated assets.
No reference pixels, private media, MBTA marks, or third-party assets are
packaged. Signs resemble visual wayfinding but are not operational advice.
Dimensions, sightlines, equipment placements, and the full walking distance
are visual reconstructions. The roughly 24–26 m Park Street Red–Green passage intentionally
compresses the official platform approach distance and upper-platform walks;
for accessibility or trip planning use the MBTA's station information.

## Transfer pedestrians

Medium and high render two original station commuters in opposite lanes on
the modeled underground stair transfers. They use Headway's existing people
pack and skinned inverse-kinematics rig. Foot contacts are set to the rendered
tread heights, with a slower pace on stairs and a smooth transition into and
across the platform bays. The transverse turns stay behind the tactile strips;
the central walking path remains reserved for the player. The distant actor
uses the lower-detail rig, and this scenery does not represent measured
ridership or passenger demand. Low and Reduce Motion omit the moving pair, as do the surface and fare-gate reconstructions.
The host calls `hall.update({dt, eye, reduced})` with simulation-frame time
in seconds. Test: `node --test test/interchange-hall*.test.js`.
