# Kendall Square Plaza: north and east architecture

The previous city-wide extrusion treated a retail wing and the office tower behind it as the same full-height wall. It also used broad green/blue curtain-wall shaders on both buildings. The recreated buildings are now present in the persistent city instead of spawning only with the station scene. Street and train collision still use the original GIS shapes.

| Edge | MassGIS ID | Built condition recreated |
| --- | --- | --- |
| North | 91015501 | Marriott Cambridge / 50 Broadway: rose-brown brick, projecting room-window stacks, pale atrium piers, recessed clear doors and winter-garden glazing beneath a dark pitched lattice. Low plaza-facing height ~10 m, modeled occupied tower ~80 m, tallest envelope 84.4 m. |
| East | 91017772 | 245–255 Main / One Cambridge Center: plaza-facing low storefronts and narrow sloped glazing, masonry piers, canvas awnings and deep visible rooms; brick office mass behind. The west wing is ~11 m, modeled main roof ~58 m, highest envelope 61.6 m. |

MassGIS point-derived ground outlines and maximum heights use the existing
[Structures 2-D dataset](https://www.mass.gov/info-details/massgis-data-building-structures-2-d).
Roof-tier depths, intermediate heights, and details are estimated from plans
and images, not represented as a survey. The low public walkway remains on
the original plaza side of the GIS footprint. Rooms are visible through panes,
not playable shops or an expanded public easement.

Built references: [Marriott courtyard and exterior photographs](https://www.marriott.com/en-us/hotels/boscb-boston-marriott-cambridge/photos/),
[CRA’s north headhouse April 2026 opening](https://www.cambridgeredevelopment.org/projects/kendall-headhouse),
[CRA's annotated 2024 Plaza plan, p. 18](https://static1.squarespace.com/static/685741b7a86daa47be48f7da/t/6896d4221a11eb7918ed56c1/1754715173782/Kendall%2BPlaza%2BVision%2B08%2B2024_V4.pdf#page=18),
[BXP/CRA’s existing massing, p. 4](https://www.cambridgema.gov/-/media/files/cdd/transportation/transitcommittee/2023/12dec/20231207_tac_a_kendall.pdf?la=en#page=4),
[CRA's 255 Main property plan and photographs, p. 22](https://static1.squarespace.com/static/51f173a6e4b04fc573b07c0c/t/57add66de58c6256b3683b0f/1471010425326/2016-0809-MXD-IDCP_SEC_1A.pdf#page=22),
and [Safdie’s McGill archive record](https://cac.mcgill.ca/moshesafdie/fullrecord.php?ID=10902&d=1).
The Marriott exterior photographs are especially useful for the right-to-left relationship of the hotel and plaza retail but predate the outbound headhouse reconstruction. No published photo or private recording is an asset. Brick color and relief are separate generated maps; other materials are made in code. Fine details such as tenant interiors and hotel drapes are approximate.

Run the facade, navigation and roof tests with
`node --test test/kendall-plaza-buildings.test.js test/kendall-physical-routes.test.js test/kendall-public-realm.test.js`.
