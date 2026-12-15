# Walk across, not through

At Davis, Broadway, North Quincy, Wollaston, Savin Hill, Wellington, Sullivan Square, Jackson Square, Stony Brook and Community College, the two serving directions use the sides of one center island. Step off, walk across the platform and wait at the other edge. The original train can leave while the next train approaches independently. No separate transfer entry or hallway is needed. Use the station's exit signs if leaving instead.

The [MBTA Pathways feed](https://www.mbta.com/developers/gtfs) identifies each pair of boarding stops and the level walk between them. These links supplement platform references; being at the same nominal level alone does not make two platforms crossable.

| Station | Walk edges in the bundled feed | Platform reference |
| --- | --- | --- |
| North Quincy | nqncy-001 / nqncy-000 | [Station architect's account and cross-section](https://www.usmodernist.org/NEA/NEA-1972-11.pdf#page=21) |
| Wollaston | wlsta-014 + wlsta-008 / wlsta-003 + wlsta-021 | [View from the footbridge after the rebuild](https://commons.wikimedia.org/wiki/File:Inbound_platform_at_Wollaston_station_from_footbridge_March_2021_(1).jpg) |
| Savin Hill | shmnl-055 / shmnl-056 | [Boston Landmarks Commission station photograph](https://commons.wikimedia.org/wiki/File:Station_head_house_and_platform,_Savin_Hill_MBTA_station_(25210206290).jpg) |
| Wellington | welln-066 / welln-067 | [Center island platform](https://commons.wikimedia.org/wiki/File:MBTA_Wellington_Station_platform_in_August_2021.jpg) |
| Davis | davis-001 / davis-000 | [Platform photograph](https://commons.wikimedia.org/wiki/File:MBTA_Davis_Station_Platform,_August_2021.jpg) |
| Broadway | brdwy-010 / brdwy-011 | [Platform and escalator](https://www.subwaynut.com/mbta/red_line/broadway/index.php) |
| Sullivan Square | sull-000 / sull-001 | [Station and platform documentation](https://commons.wikimedia.org/wiki/Category:Sullivan_Square_station) |
| Jackson Square | jaksn-004 + jaksn-017 / jaksn-001 + jaksn-019 | [Station architects](https://www.dimellashaffer.com/blog/t-square/) |
| Community College | ccmnl-028 + ccmnl-021 / ccmnl-022 + ccmnl-027 via the platform-side elevator landing | [Active west island](https://commons.wikimedia.org/wiki/File:MBTA_Community_College_station_platform_in_August_2021.jpg), [unused island](https://commons.wikimedia.org/wiki/File:Unused_platform_at_Community_College_station,_January_2013.jpg) |
| Stony Brook | sbmnl-031 + sbmnl-024 / sbmnl-023 + sbmnl-028 | [Tunnel engineer](https://www.steereengineering.com/mbta-tunnel-inspections) |


The game checks the fitted floor, rail geometry, station type, which side the doors open on and pedestrian clearances before projecting a walk between the two sides. It keeps the player in the original station frame until boarding, confirms the target train's own stop and door state, and uses that train's actual door coordinates. This removes 20 physical passage mouths, routing the same 22 directional service choices across the deck, while keeping all 24 directional exit choices. At Stony Brook and Community College, the walking route goes past the central stair and fittings before crossing. Community College uses the active west island, not the old express island. Its model platform edge follows the spacing of the independently fitted service rails through the berth, without moving those rails. At Davis, Broadway, Sullivan Square and Jackson Square a short local height fit ties the two model edges to a common rail grade. These are midpoints of the original simulated profiles, not surveyed track elevations. The tie drops out within 50 m beyond the modeled platform ends, including the camera grade stencil; street, bridge, and viaduct profiles are unchanged. At Jackson Square, only the Forest Hills side needs correction; the Oak Grove side stays on its original grade.

Other locations need a different treatment. At North Station, Orange toward Forest Hills and Green toward Copley share the lower island. The opposite directions upstairs are **not** part of that walk. The Kenmore B and C/D tracks share an island in each direction. Government Center has a Blue pair and a Green pair at different levels. Their rail frames do not always coincide in the simulation. [Open Platforms](open-platforms.md) explains how the game draws those neighboring services without changing where the trains run.

See [heavy rail islands](heavy-islands.md) and [the Medford branch](medford-alignment.md) for the additional direct walks and grade adjustments. Not every shared real-life island is treated as a direct crossing in the simulation.

No reference photographs are included in the rendered game. The simulation is not a live accessibility guide.
