# Road traffic and railway clearance

Passenger cars are no longer placed on Green E's two track centerlines.
Huntington and South Huntington get a continuous outside lane in each
direction. The rendered road surface supports the tires independently of
the rail slab, including where the centerline in the road inventory and the
rail alignment are offset. In the Fenwood/Riverway curb approaches the lanes
follow the narrower street edges, with local curvature transitions. A
platform reservation begins before arrival, lets cars already inside clear,
and holds following cars upstream of the platform. The action never reduces
a car's scale, and skipping ahead while doors are active reapplies the clear
boarding corridor rather than reseeding cars between vehicle and curb.

MassGIS road ribbons support ordinary city traffic. Compatible contiguous
ways join before lane layout. Both working rail paths are indexed at about
3 m intervals and a car's **oriented mirror-to-mirror and bumper-to-bumper
footprint**, not just its center or the visible steel rail, is tested against
their conservative clearance volume. Where a way intersects that volume at
the same grade, travel stops short; nearby safe portions still operate. A
street or deck at a safely different elevation is not treated as a collision.
The model does not claim to reproduce every real intersection or traffic
signal. In particular, even where historical Huntington road traffic shared
the tram pavement, the simulator reserves the track envelope as requested.

Longfellow road traffic follows the documented Cambridge-bound lane and
Boston-bound taper. The new clearance tests check its complete vehicle
footprints against the train envelope, median and bicycle edge. Ordinary
traffic yields to conflicting local vehicles at intersections, queues at
held lane ends and does not recycle visibly near the player. Parked vehicles
are checked against both localized track and other parked vehicle footprints;
moving cars also account for those occupied spaces.

Sedan, hatchback, crossover, van and pickup use separate A/B/C posts,
weather-strip frames, curved front glass, lighter front door glazing, darker
rear privacy glass and a rear defroster. The cabin gives a subtle view-angle
dependent shading cue through an opaque shell; this is not a second
transparency pass or a navigable interior. The close body has genuine
wheel-house cutouts at the same axle centres, short recessed rubber liners,
painted or molded outer arches, matched door seams, a shadowed rocker and
open-faced spokes over a dark brake disc. Headlamp, tail and grille inserts
have layered shapes rather than a single painted block. Wheels remain on the
unchanged road datum with soft contact shadow. A lower-detail mesh takes
over at distance. Powered lamps can light the pavement after dark; parked
vehicles don't leave their headlamps on. No car photo, model, logo or
license number was imported.

Exterior design review referenced the [Toyota RAV4 official image
gallery](https://pressroom.toyota.com/album/2025-toyota-rav4/) and [design
notes](https://pressroom.toyota.com/rav4-design-adding-excitement-to-the-segment/)
for the visual separation of arch molding, lower rocker, and upper body,
and the [Honda CR-V manufacturer photo gallery](https://hondanews.com/en-US/releases/release-14a38a5c6be022c74c1207c00d09d8ef/photos/0)
for proportion, trim, and privacy-paned greenhouse references. Each vehicle
remains a generic fictional profile, not a marque replica.

The close LOD costs more geometry but does not add visible city or bridge
draw calls; the far body is unchanged. `node --test test/road-vehicle-close.test.js`
checks wheel-house clearance rays, distinct glazing channels, and mesh
budgets for all five models. Geometry/traffic safety tests still check the
complete padded mirror/bumper envelope.

## Evidence

- [MassGIS / MassDOT Road Inventory](https://www.mass.gov/info-details/massgis-data-massgis-massdot-roads)
  supplies the road centerlines used in the city tiles. This is an inventory,
  not a survey of the exact curb or parked cars on the day.
- The track alignment is the project's OSM-derived fitted rail profile; see
  `data/transit-rail.json` and the track notes for the derived dataset.
- [City of Boston Huntington / South Huntington Mobility Study, 2024](https://www.boston.gov/sites/default/files/file/2024/05/HSHMS_VirtualPresentation_2024_05_02.pptx.pdf)
  locates the Green E corridor, street stops, traffic lanes and study segment.
- [MassDOT completed Longfellow Bridge rehabilitation](https://www.mass.gov/info-details/massachusetts-department-of-transportation-completed-projects)
  documents the rebuilt Red Line and roadway/bikeway changes. Model dimensions
  follow the existing orthophoto-based deck profile.

Run `node --test test/road-traffic-safety.test.js` for mirror/bumper dimensions,
actual articulated train-body sweeps across the Green E variants, curb hold and
seek checks, Longfellow, MassGIS tile rows and parked-vehicle clearance.
