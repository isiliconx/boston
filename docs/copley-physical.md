# Copley: one physical station across Boylston

Board a Green Line service that calls at Copley or start with the private **Rides & walks → Copley Square** entry to walk from a train through the station; the stairs and street aren't an alternate view. Copley's opposite platform is visible across the tracks, but there is no paid or underground crossover. To reverse, walk outside, cross Boylston at a marked crossing, use the other entrance and go through its fare bank.

- Eastbound 70154: McKim Library historic stair (44 risers) and the detached glass elevator 976, via fare controls 026/027.
- Westbound 70155: Old South stair (36 risers), adjacent upward escalator 439, detached lift 977 and the separate Dartmouth Street East stair (37 risers), via fare controls 028/029.
- Both platforms share one level in the reconstruction and are staggered along Boylston. The simplified GTFS trace collapses the two rails locally. Through-service metrics maintain standard gauge, physically separate the linear centers, fit the common height beneath street level, and leave protected surface segments unchanged.
- The station occupies the same world as the library, Old South Church and Copley Square. Cut stair openings remove actual triangles; passage walking, lifting and far-side trains remain in world coordinates. There is no viewport to switch off when the player turns.
- The green-and-concrete column arcade and the separate street structures replace generic platform posts and door blocks. The BPL glazed brick and stainless rails, westbound lobby fare cabinets, painted steel/light glass, and granite bases are based on photographs, not lifted from them.
- Entrances and road crossings use mapped coordinates. Finish placement, ceiling clearances, bent lower halls, platform elevation and dimensions are reconstructions, not a survey. The Dartmouth East roof outline is well established from aerial imagery; fine appearance is less certain. Shadows, weather, speech and NPC traffic are simulation, not recorded Boston conditions.

## Reference images and maps (not game assets)

- [MBTA GTFS](https://cdn.mbta.com/MBTA_GTFS.zip), [MassGIS 2025 aerial imagery](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery), [1958 MTA station plan](https://commons.wikimedia.org/wiki/File:Copley_station_plan,_November_1958.png) and [MBTA Better Bus project report, p. 50](https://assets.ctfassets.net/1hf11j69ure4/76UiX1C67Xwy8cw4K70Nzk/dc63d68a41ff29590d235df2c4e53033/BYPT-Report_final.pdf#page=50).
- [State Copley access project photographs and design statement](https://www.mass.gov/info-details/2013-architectural-access-board-design-awards-category-a-public-architecture#citation-copley-square-mbta-accessibility-improvements-boston-gund-partnership-), [ironwork restoration](https://deangelisiron.com/copley-station-boston-ma/), [library headhouse](https://commons.wikimedia.org/wiki/File:Copley_station_inbound_headhouse,_December_2014.JPG), [library stair](https://commons.wikimedia.org/wiki/File:Stairs_in_Copley_station_inbound_headhouse,_March_2022.JPG).
- [View across the tracks, November 2026](https://commons.wikimedia.org/wiki/File:Copley_station_looking_across_to_the_outbound_platform_November_2026.jpg), [westbound hall](https://commons.wikimedia.org/wiki/File:North_end_of_Copley_outbound_lobby,_July_2019.JPG), [fare cabinets](https://commons.wikimedia.org/wiki/File:Outbound_faregates_at_Copley_station_(1),_July_2019.JPG), [above-ground stair and escalator shelter](https://commons.wikimedia.org/wiki/File:Outbound_headhouse_at_Copley_station,_July_2019.JPG), [outbound elevator](https://commons.wikimedia.org/wiki/File:Outbound_elevator_at_Copley_station,_December_2022.jpg).

## Reproduce

```
node --test test/copley*.test.js
node tools/build.mjs --qa
node tools/copley-walk.mjs
node tools/copley-walk.mjs --inbound --fast
```

The browser proof holds movement keys in the same game a player opens. It verifies that direction changes require two separate checks and the street crossing, that the one station/street scene persists, and that movement stays within normal footstep distance at the platform boundaries.
