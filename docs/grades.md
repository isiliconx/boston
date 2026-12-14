# Station grades and driving effort

The MBTA GTFS shapes and supplemental mapped tracks fix the horizontal route, not the elevation of the top of rail. The MassGIS raster is bare-earth elevation, not a subway or bridge profile. Headway uses it as a starting point and grades the modeled guideway independently near platform berths.

- **Stations.** For underground and separated surface stops, fit a shallow tangent through the length of the modeled platform. The usual bound is 0.5%. A shallow tunnel constrained by a raised bridge or short portal can use up to 0.9% in the berth after first allowing more grade in the approach. Central, Kendall/MIT, Park Street, Kenmore, and the neighboring downtown Blue stations remain on their original horizontal alignments. Existing bridge, viaduct, and street-running heights, including Charles/MGH and streets with credible Green Line hills, are held at the native 1 m metric samples.
- **Tie-ins and clearance.** The fit balances both travel directions along a path and smooths vertical transitions against the unchanged height ties. The usual running-profile bound is 4.1% heavy rail or 4.4% light rail; tight underground approaches can use up to 4.6% where needed to protect modeled roof cover. At underground berths the approximate hall roof and bare-earth height constrain how far the rail can rise. Where those constraints and an inherited bridge/portal datum conflict, the bounded track grade is the hard limit. This does not imply surveyed crown cover, absolute levels, or identical opposing track elevations. Different directional map traces and approximate portal datums still require as-built vertical survey data to resolve.
- **Traction and braking.** Gravity is evaluated at both modeled bogie centers for every car, using car length as a proxy for relative mass. This uses the fleet dimensions/count already rendered in the game and does not infer live load. Automatic driving compensates for slope and rolling resistance up to the same available effort; manual power and brake notches retain their actual modeled effort. P1 starts at the smoothed separated platforms. On a steep street, P1 or B1 can be too weak, and the cab can recommend P2 or B2 rather than hiding the grade or stalling without an explanation.

Kendall/MIT was a regression case: the old terrain-derived grade was about +3.1% in one direction and −3.6% in the other. The fitted berth is +0.5% / −0.9%. Both Red branches clear the platform in P1 and slow in B1 in both directions. The fit improves the minimum modeled raw-terrain cover across both Kendall platforms compared with the old alignment; the raw model still does not supply full measured roof cover everywhere.

## Stacked Red Line platforms

Two independently mapped curves are not a survey of their heights. At
**Harvard**, the upper berth is northbound to Alewife; the lower is
southbound to Ashmont/Braintree. GTFS lists 28 connected stair risers.
Using 171 mm per modeled riser gives a 4.788 m separation. The passenger
ramps run in opposite directions from a shared lobby between the levels.
See the [Harvard reference study](harvard-platforms.md).

At **Porter**, the direction order reverses: 70065 toward Ashmont/Braintree
is above 70066 toward Alewife. The GTFS 22-step link gives a modeled
3.762 m separation. [MassDOT's station-depth comparison](https://www.mass.gov/doc/north-south-rail-link-presentation-june-21-2018/download#page=34)
rounds Porter to 105 ft deep. The model uses that as a design depth for
the lower boarding floor, not a surveyed platform coordinate. The upper
floor and the 117-step walk to the lobby are tied to it. This produces
level boarding zones and a continuous Porter approach no steeper than 4.1%.
Harvard and Porter's vertical anchors do not move the track coordinates
in plan. Park Street's two lines keep their separate level fit.

## References and scope

- [MassDOT/MBTA North South Rail Link Feasibility Reassessment, Chapter 5, Table 15](https://www.mass.gov/doc/chapter-5/download#page=7) gives 0.5% ideal and 1% selected maximum in stations and distinguishes station grade from approach grade. This is a **commuter/intercity tunnel design reference**, not an as-built standard for Kendall/MIT, the historic subway, or the Green Line.
- [Massachusetts Architectural Access Board, 521 CMR 18.00](https://www.mass.gov/regulations/521-CMR-1800-transportation-terminals) covers transportation terminals including rapid rail and light rail. Its platform-to-vehicle requirements are a reason to maintain a continuous modeled boarding datum, not evidence of any station's longitudinal grade.
- [Library of Congress, Historic American Engineering Record: Longfellow Bridge](https://tile.loc.gov/storage-services/master/pnp/habshaer/ma/ma1200/ma1225/data/ma1225data.pdf) documents the central subway tracks and the bridge's connection to the Cambridge subway. Headway holds its existing deck profile fixed rather than extending a nominally flat station onto the bridge.

No verified as-built top-of-rail station grade for Kendall/MIT was available in these sources. The values above describe the game, not MBTA engineering records or operating instructions.

Run `node --test test/grade.test.js test/operations.test.js test/driver.test.js test/walking.test.js test/player-crossing.test.js test/station-tunnel.test.js` for the independent geometry, traction, boarding, and structure checks.
