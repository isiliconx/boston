# Kenmore circulation, evidence checkpoint

The city surface, rail and circulation have separate reconstruction problems. A platform sign is not a doorway, and a bus schedule is not proof of a physical stair. This checkpoint stores the agency's directed edges, local signed station points and six entrance IDs. It deliberately does not place or render any room in the game yet.

## Agency data and topology

The source is the [MBTA Winter 2027 static GTFS snapshot](https://cdn.mbta.com/MBTA_GTFS.zip), version D (December 14, 2026 20:45:32 UTC). The retained 38 nodes and 147 choices include outdoor bus stops, and share one public stop area. Stored coordinates include co-located proxy nodes; do not draw straight segments between them or use them as surveyed wall coordinates.

- Westbound B (71151) and westbound C/D (70151) share a direction island; eastbound B (71150) and eastbound C/D (70150) share the other. Go up to their shared paid level and down the other side to reverse direction. An escalator or lift does not by itself change fare zones. The two paid platform flights have 30 risers (012, 029); lifts 971/972 and upward escalators 431/432 serve the platforms.
- North Beacon Street stairs (17 risers) are the low open brick-and-granite stair well. South stairs (25 risers) enter the side of a building under the curved cornice, next to a separate glazed elevator 948. The footage shows a blue-black metal cylinder with curved glazed corner panels and stainless doors, not a glass copy of Copley.
- The fare lobby has one directional boundary (paths 064 and 065). The short three-rise section and adjacent ramp go toward the center busway stairs (17 risers) and up-only escalator 430. Busway lift 972 has separate paid and unpaid level records despite their same map coordinate: retain this real intermediate fare boundary.
- The open busway is more like an intermodal island than a station shed. The architect describes a clipped elliptical cone, nine curved stainless trusses and shingled trapezoid glass panes. [DiMella Shaffer design](https://www.dimellashaffer.com/blog/seeing-is-believing/) · [as-built 2026 canopy](https://commons.wikimedia.org/wiki/File:Bus_shelter_structure_at_Kenmore_station_June_2026.jpg).
- [Photographed fare lobby](https://commons.wikimedia.org/wiki/File:Fare_lobby_at_Kenmore_station,_July_2019.JPG): visible stainless/glass guard, polished gray floor, low fluorescent ceiling and side ramp. [Photographed inbound escalator](https://commons.wikimedia.org/wiki/File:Inbound_escalator_at_Kenmore_station,_July_2019.JPG): mint structural piers, polished steel skirts, dark moving handrails, exposed concurrent red pipe and cable banks. [North stair](https://commons.wikimedia.org/wiki/File:North_entrance_to_Kenmore_station,_July_2019.JPG) and [south elevator and stair](https://commons.wikimedia.org/wiki/File:South_entrance_to_Kenmore_station,_July_2019.JPG).

## What still has to be established

The existing metric plans collapse the two B directions into one trace, and the four C/D directions into another. Their modeled elevations disagree. Public OSM maps four directional tracks and the loop; they are available now in the [station track sampler](kenmore-track.md), not connected to main routing. The public feed supports one platform level for all four boarding edges but does not supply engineering rail centerline heights. A constrained station fit and explicit four-track station shell are required before a player can consistently step onto both directional islands. Do not expand Copley's fitted single-direction-pair math to four tracks without a rail and switch-continuity proof. For now, this module proves fare/gate, step-free and directional topology, not production gameplay or reconstruction quality.

## Street geometry proof

The surface model can be rendered separately from running rail or the Copley build. No photographs are included in its assets. The actual tapered glass footprint, split crosswalk and carriageway island edges were traced from the 2025 MassGIS orthophoto. Nine steel trusses are on 16 ft centers. The southern foot on a short concrete plinth rises and flattens toward the higher north lip; retained photos confirmed the shape after an early version had the curve inverted. Flat glass pane rows overlap rather than using one polygon stretched around the curve. Height is an estimate informed by the engineer's section, not a survey. Landmarks/buildings around the prototype, legal vehicle turns and player-visible connections from the platform are not built yet.

```sh
node --test test/kenmore-*.test.js
node tools/kenmore-canopy-proof.mjs
```

## Continuous spatial prototype (private)

The `kenmorePreview` mode connects a single world-coordinate station box to the existing ride, timetable and doors. Paired outbound/inbound tracks are rendered independently. Both stairs, both up-moving platform escalators and the three physical entrance families use real floor volumes; the three physical lifts preserve their eligible levels. The paid zone has a single gate boundary, with visibly different lanes rather than an invisible pane. The north Beacon entrance is brick in an open grey stone well; the south Commonwealth entrance has a recessed bronze surround; the median busway has the distinct modeled tapered nine-rib glass canopy. A separate upper elevator door or street elevator cannot bypass paid control. Rendering photographs are references only and are not bundled.

The floor graph and geometry are evidence-informed reconstructions, not final shop drawings. A modern point cloud and exact heights/roof sections for public and paid rooms would further constrain quantities. No claim that the scene is already photorealistic, that the historic plan is as-built today, that the B grade is verified, or that three independent live boardable tracks are yet simultaneously simulated. The separate game walk should pass before advancing this from preview. The public site remains unchanged.
