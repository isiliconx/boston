# Network rendering pass
This is the unified game source, not a series of standalone displays. The network inventory below comes from the bundled simulator route table. Counts include alternate patterns and historical labels, are not surveyed station totals or a statement of present service. 124 unique station IDs appear across 42 paths (18 primary). Route counts overlap where lines share stations.

| Route / territory | Patterns / primary | Unique station IDs on these patterns | Individual finish work in this pass |
| --- | --- | --- | --- |
| Red, Ashmont and Braintree | 4 / 4 | 22 | Central: small cream tile, red glaze bands, staggered deck paving |
| Orange | 2 / 2 | 20 | Wellington: neutral concrete canopy/deep repeated underside ribs and warm fascia |
| Blue | 6 / 2 | 12 | Government Center Blue: gray terrazzo and exposed dark cable run, respecting the existing Scollay Under treatment |
| Green B | 6 / 2 | 32 | Shared shader and mapped street pass, not a new station rebuild |
| Green C | 6 / 2 | 28 | Coolidge Corner: rear eave material and wood-trim treatment |
| Green D, including Union Square | 8 / 2 | 25 | Waban: flush rust-colored covers; Union Square: observed twin rising wings, central canopy valley and round downlights |
| Green E, including Medford/Tufts GLX | 8 / 2 | 26 | Ball Square: ribbed canopy finish, supports, paired lights; Northeastern: cool trim and grate detail |
| Mattapan | 2 / 2 | 8 | Mattapan terminal: red butterfly roof framing and more articulated boarding ramp finishes |

**Shared by location:** In ordinary underground stations, baked vertices gather a bounded diffuse interreflection approximation from modeled light fixtures using an enclosure reflectance estimate. At Medium/High, existing area-light slots are attached to the nearest real fixed fixture positions, dimensions and orientations, rather than sliding an invisible light with the camera. Low uses only the bounded static response. This is not dynamic GI or a separate Cycles bake for every station. Park Street Green retains its prior private Photon bake.

**Shared by exterior:** See [mapped road and sidewalk material notes](network-street-finish.md). Material response persists through streamed imagery; not all geographic scenery or city meshes were remodeled. **Shared by train:** See [fleet finish notes](network-rolling-stock.md) for polished steel, painted stock, PCC, rain, weathering, and Low/Medium/High differences. No motion or door envelope change.

## Dated reference anchors, not included in the build
- [Central, southbound, August 2024](https://commons.wikimedia.org/wiki/File:Central_Southbound_MBTA_Red_Line_Platform,_August_2024.jpg): red and off-white glaze above staggered pavers. Existing station openings are not altered.
- [Wellington, April 2024](https://commons.wikimedia.org/wiki/File:Wellington_MBTA_Orange_Line_Station,_April_2024.jpg): concrete ribs, gray massing and amber beams. Geometry dimensions are illustrative.
- [Government Center Blue, November 2024](https://commons.wikimedia.org/wiki/File:Government_Center_MBTA_Blue_Line_Platform,_November_2024.jpg), [architect's photo gallery](https://www.hdrinc.com/portfolio/mbta-government-center-station): surface and ceiling service details.
- [Coolidge Corner, May 2025](https://commons.wikimedia.org/wiki/File:Coolidge_Corner_Eastbound_MBTA_Green_Line_Platform,_May_2025.jpg), [Waban, October 2026](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_train_at_Waban_station_October_2026_2.jpg), [Northeastern, January 2025](https://commons.wikimedia.org/wiki/File:Northeastern_University_Eastbound_MBTA_Green_Line_Platform,_January_2025.jpg): reference-led visible details only; no implied new paid walking paths.
- [Union Square's platform](https://commons.wikimedia.org/wiki/File:Platform_at_Union_Square_station,_March_2022.JPG) shows both wings through an oblique camera angle. Outstanding unique silhouettes: [Boston College](https://commons.wikimedia.org/wiki/File:Boston_College_Eastbound_MBTA_Green_Line_Platform,_July_2024.jpg), [Medford/Tufts opening day](https://commons.wikimedia.org/wiki/File:Medford_Tufts_MBTA_Station_Platform,_December_2022.jpg).
- Further Ball Square and Mattapan source notes are adjacent to their models. Public and personal references are not shipped in the package.

Run `node tools/build.mjs --qa` then `node tools/network-reality-proof.mjs [scene IDs...]`. Without IDs this launches each representative station serially; set `TOUCH=1` for emulated touch, `QUALITY=medium` for the specular path, or `SNAP=0` to omit expensive readback. The proof runs a simulated stationary vehicle and uses real Step off and movement controls. It does not validate current train positions or physical-phone performance. The Park Street transfer replay is separate and passes deterministic MBTA V3 fixtures through the normal client.
