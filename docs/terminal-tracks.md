# Where the first train comes from

A first stop on a trip is not necessarily the end of the track. A train can pull out of storage, turn around an actual loop, change ends, or approach on a longer service’s rails. The map records passenger service. An extra line of track in a 3D view does **not** add a new passenger destination or grant permission to board.

| ![A PCC approaching Ashmont beneath the glass wing canopy](../media/ashmont-pcc.jpg) | ![An orange trolley moving alongside the high boarding ramp in Milton](../media/milton-ramp.jpg) |
| :--- | :--- |
| **Ashmont · beside the low deck** | **Milton · halfway up the boarding ramp** |

Both views are from the game, not reference photographs. The foliage and sun in the first view are set for an August evening.

## Four places to try

1. **Bowdoin → Wonderland.** Walk toward the signed short platform. The train can stand with its side doors shut but the buttons enabled. Walk up, press **E**, or tap **Open door**. Only that pair opens. There are eight eligible passenger door pairs in the four-car window of the modeled six-car train, aligned to the first four cars in this reconstruction. Each door must clear both ends of the window. The rear walking surface is fenced. Time still runs while you choose a door. In the cab, release enables the local buttons, rather than opening all twelve pairs.
2. **Union Square → Riverside.** Look down the tracks in timetable mode. Empty stock comes from the running line, comes to a full stop, then changes working ends before boarding. The car bodies do not spin around. Watch the lights, destination and operator, then the doors. The 12-second handover is a compressed simulation choice. A conflicting movement can block this staged maneuver.
3. **Ashmont → Mattapan.** The PCC uses the same elevated, right-hand platform as an arriving trolley, *before* it curves away over the return viaduct. Look for the raised glass wings above the center posts, the warm strip lights and the red band on the wind screen. The route medallion on the car is a new design, not an agency seal.
4. **Heath Street → Medford/Tufts.** The car has already taken most of the tight bend when it reaches you. The concrete disc over the old ticket hut and the larger curved apron sit across the running rail. The model boards at the narrow asphalt edge. Platform use has varied; this is not a claim that every real trip uses this edge. Do not try to cross the track.

The synthetic **Explore on foot** start intentionally places you beside a train. To watch a new arrival, let the first one leave. **Skip to approach** skips empty waiting time in timetable mode, not an approach or a live movement.

## Timetable trajectories, not observations

| Physical situation | Implementation |
| --- | --- |
| Alewife, Braintree, Red Line Ashmont, Oak Grove, Forest Hills, Wonderland | One linked storage or reversing lead for the departing direction. No invented parallel turnback loop. |
| Bowdoin | A single tight non-passenger loop before the Wonderland platform. |
| Boston College, Cleveland Circle, Riverside, Medford/Tufts, Mattapan | A connected yard, loop or tail track. Where several routes are possible the sim picks one, not a particular operator’s actual decision. |
| Heath Street, trolley Ashmont | A continuing **one-way** track through the terminal, with a physical berth shared by both trip patterns. Arrival and departure are separate calls, not a guaranteed stay-aboard ride. |
| Union Square | A guarded simulated inbound reversing movement, using the working-end change described above. |
| A service that starts short, such as at Government Center, North Station, Orient Heights or Saint Mary’s Street | A same-branch, same-direction parent shape must contain the same ordered stop IDs, boarding sides and alignment through the shared interior. We use that shape for the view and retain the short trip’s identity, distances, schedule and endpoints. |

The [MBTA track diagrams](https://www.cambridgema.gov/~/media/files/cdd/factsandmaps/transdata/mbta_bluebook_2009.pdf#page=25) give historical context (Red pp. 25–26, trolley p. 30, Green p. 33, Orange p. 37, Blue p. 41). The current modeled rails use connected [OpenStreetMap ways](transit-data.md), including GLX. See also: [Green Line Extension planning](https://www.somervillestep.org/files/GreenLineFEIR_execsummary.pdf#page=15), [Riverside yard](https://eeaonline.eea.state.ma.us/EEA/emepa/mepacerts/2021/sc/eir/16024%20sdeir%20RiversideStationRedevelopment-Newton-converted.pdf#page=41) and [MIT field observations](https://dspace.mit.edu/bitstream/handle/1721.1/74271/813791269-MIT.pdf#page=95). None identifies a specific day’s shunting movements.

For a turnback we can actually draw beyond the stop, a completed timetable train at 70260 or 70261 closes its doors after the rider steps off, clears the platform and follows the continuation. A timer cannot erase a visible train there. At the outer limit of the rendered track, the whole consist must leave the camera frustum before it can be retired. A continuously watched car slows to a safe hold before the finite track ends. Other terminals do not yet have that outbound continuation. There is no simulated yard dispatch, continuous vehicle block assignment between trips, or complete model of all sidings.

**Live mode never substitutes any of these simulated moves for missing GPS.** A verified standing train can be present from the start; an unobserved yard move is not a license to invent its arrival. A short trip with a real through train behind it can use the mapped continuation. See [the distinction between reports and motion](platform-motion.md) and [MBTA prediction uncertainty](https://github.com/mbta/gtfs-documentation/blob/master/reference/gtfs-realtime.md#uncertainty).

## Where the low platform ends

The [T’s access guide](https://www.mbta.com/accessibility/subway-guide) distinguishes Ashmont’s staff-deployed lift from fixed high boarding points. [Valley Road](https://www.mbta.com/stops/place-valrd) has steps, not a mini-high. Visit **Milton** in either direction to see the difference. The yellow strip in front of both PCC doors stays low. Keep walking along the platform toward the front of the car: the metal ramp starts beyond the end of the regular deck. The same arrangement is modeled at Cedar Grove, Butler, Central Avenue, Capen Street and Mattapan. At Ashmont the equipment is wheeled, parked beside the glass screen and solid to walkers.

The stair and ramp heights, guardrail positions and parking place are estimates. The model suggests the equipment, not actual accessibility, staff service, outages or a complete step-free route. It never draws a bridge across the gap or lets ordinary passengers step through a raised platform. Source views: [MBTA Milton ramp](https://cdn.mbta.com/sites/default/files/styles/max_1300x1300/public/projects/mattapan-high-speed-line/photos/mattapan-line-milton-station-access-ramp.jpg?itok=LFsAB0jZ), [Butler platform](https://cdn.mbta.com/sites/default/files/styles/max_1300x1300/public/projects/mattapan-high-speed-line/photos/mattapan-line-butler-station-platform.jpg?itok=WYV4MBS9), [Cedar Grove](https://cdn.mbta.com/sites/default/files/styles/max_2600x2600/public/projects/mattapan-high-speed-line/photos/mattapan-line-cedar-grove-station-countdown-clock.jpg?itok=ulzip91G), [Mattapan roof from track level](https://cdn.mbta.com/sites/default/files/media/2018-08/mattapan-trolley-platform_0.jpg) and [from the opposite platform](https://cdn.mbta.com/sites/default/files/styles/max_1300x1300/public/projects/mattapan-high-speed-line/photos/mattapan-line-mattapan-station-platform-riders.jpg?itok=30UPOBlU).

## Evidence for station details

- **Bowdoin:** [MBTA operating rule HR21-D](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf#page=328) and [the state report on the short platform](https://archives.lib.state.ma.us/server/api/core/bitstreams/8b3fc0f2-0fde-4e01-a6fc-549871cf69a1/content#page=5) inform the local controls and platform capacity. The modeled stop marker, screen, sign placement and poster art are reconstructions. [Outbound station view](https://commons.wikimedia.org/wiki/File:Outbound_train_at_Bowdoin_station_Oct_2024.jpg).
- **Ashmont:** [MBTA renovation plan](https://onlinepubs.trb.org/onlinepubs/lrtnews/lrtv21n1.pdf#page=11), [PCC rule LR87](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf#page=272), [platform footprint](https://www.openstreetmap.org/way/534666396), [viaduct from above](https://barlettaco.com/projects/mbta-ashmont-station/), [Jeremiah Cox’s platform photographs](https://subwaynut.com/mbta/mattapan_high_speed_line/ashmont/) and [PCC 3263](https://www.transit.dot.gov/sites/fta.dot.gov/files/docs/regulations-and-guidance/asset-management/64616/transitassetroundtablesecretary.pdf#page=38). Elevation and truss spacing are modeled.
- **Heath:** [shelter footprint](https://www.openstreetmap.org/way/558299599), [platform](https://www.openstreetmap.org/way/558299598), [2016 field observations](https://milesintransit.com/2016/06/08/heath-stree/), [2022 station visit](https://www.chelseascorner.org/index.php/2022/07/24/heath-st-green-line/) and [2025 photograph](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_Type_7_train_at_Heath_Street_March_2025_1.jpg). Geometry uses the passenger loop, not the separately tagged siding. The opposite apron is visual scenery.

## Reproduce the checks

```sh
node --test test/terminal-motion.test.js test/turnbacks.test.js test/terminal-clear.test.js test/through-track.test.js test/bowdoin-doors.test.js test/union-reversal.test.js test/reverse-cab.test.js
node tools/build.mjs --qa
HOUR=14 SERVICE=Mattapan-_-0 node tools/terminal-walk.mjs
HOUR=14 SERVICE=Green-E-886-1 node tools/terminal-walk.mjs
HOUR=14 SERVICE=Blue-6-1 node tools/terminal-walk.mjs
HOUR=14 SERVICE=Green-D-855-0 node tools/terminal-walk.mjs
node tools/bowdoin-walk.mjs
node --test test/trolley-access.test.js qa/station/nav.test.mjs
HOUR=14 SERVICE=Mattapan-_-0 RAMP_STOP=70267 node tools/terminal-walk.mjs
HOUR=14 SERVICE=Mattapan-_-1 RAMP_STOP=70276 node tools/terminal-walk.mjs
```

The ramp test sends a traveler from the low deck up the incline and back at all 12 directional stops. It also casts 252 rays from head height through the platform meshes. The Milton and Mattapan browser walkthroughs use the journey’s analog movement input to climb, look back and return; the other ramp checks run against the game geometry.

The 42-pattern test uses the same clear synthetic window at each first stop: 27 variants use a terminal lead, 11 use through track, and four use a reversing movement. In 67,579 visible poses all began with the nearest nose at least 37.5 m outside the modeled station, moved, and opened only at rest. This is a **geometry and motion fixture**, not 42 live observations. The two one-way loops agree across directions to under 3 cm along their modeled passenger decks; this tests internal consistency, not the accuracy of OpenStreetMap. The browser check uses an archived departure from the real timetable. The separate Bowdoin interaction check holds the test fixture at the platform long enough to try several doors and isolates the button logic from NPC requests. Production service has no such extension.
