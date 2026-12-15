# Central Square street-to-platform reconstruction notes

The 11.2.1 simulation's Central fare rooms can be made persistent in the platform scene without changing any modeled route. They cannot be used as surveyed coordinates for a street extension. That is separate work.

## What the observed station is

- The station has two opposing passenger platforms under Massachusetts Avenue, each paid separately. Three street **stair** pairs are not three positions in one bank. Pinned MBTA GTFS pathways connect them to the two distinct directional berths; no internal passenger paid path is in the pinned graph. The [Society of Architectural Historians section](https://sah-archipedia.org/buildings/MA-02-017-0001) corroborates separate side platforms with a center arcade wall and street-side entry distribution. See the [City's 1980 modernization access plan reproduction](https://www.cambridgema.gov/-/media/files/cdd/planning/studies/k2c2/central/k2c2_central_20111122_pres.pdf#page=5) for historical positions only.
- Existing architectural details: paired opposite-facing stairs into a common perpendicular lower flight on the south side; pink granite bases, green-painted iron railings, MBTA pole signs; historic Prospect-side stair descends toward the east; Essex stairs descend toward the west, with two flights. The documented 1980s escalator canopy was lozenge-shaped, copper-roofed and glazed on three sides; the elevator structure was square with a hipped copper roof. Artists' inset platform ceramics, off-white tile, colorful insets at seating recesses and opening arches in the center wall are specific to Central.
- [April 2025 reference image](https://commons.wikimedia.org/wiki/File:Central_station_secondary_inbound_entrance_April_2025.jpg) shows the small south/inbound structure near the bus shelter; camera 42.364850, −71.103010 matches the Pearl location. [September 2026 middle inbound faregates](https://commons.wikimedia.org/wiki/File:MBTA_Central_station_faregates_to_inbound_platform_September_2026.jpg) and [September 2026 northwestern inbound faregates and exit turnstile](https://commons.wikimedia.org/wiki/File:MBTA_Central_station_northwestern_exit_on_the_inbound_platform_September_2026.jpg) are separate reference photos; EXIF locations are camera tags, not gate coordinates. [October 2026 outbound arrival photograph](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_1900-series_train_entering_Central_Square_station_October_2026.jpg) can verify platform elevations/apertures visually.
- Keep the [City/MBTA 2023 accessibility presentation](https://www.cambridgema.gov/-/media/files/cdd/transportation/transitcommittee/2023/11nov/20231102_tac_a_mbtacentralsquareaccessibility.pdf) labeled **proposed**. [October 2026 photos and report](https://www.cambridgeday.com/2026/10/29/mbta-delays-accessibility-improvement-project/) confirm existing structures and a later construction schedule; do not install proposed lifts into the summer reference build. Verify lift and escalator facility IDs and which street entrances share a bank against the original full current feed rather than the visit file's shortest-path subset.

## Recorded stair routes and existing build offsets

Directions 70069 = Ashmont/Braintree (south sidewalk); 70070 = Alewife (north sidewalk). Coordinates are MBTA street anchors. The row's planar gap is from the *present reconstructed* gate plane to the recorded door, not a length of any real concourse. Street rail d is the anchor projected onto that direction's metric alignment, relative to center; it is not a gate coordinate.

| Berth | Gate | Street door | Egress walkway | Stair edge/riser total | Street lat, lon | Street rail d | 11.2.1 mouth rail d | Legacy gate to door |
|---|---|---|---|---|---|---:|---:|---:|
| 70069 | 063 | inbound Mass | 052, 4.88 m | 011, 40 | 42.365190, -71.103557 | +12.0 m | -33.5 m | 47.1 m |
| 70069 | 064 | Pearl | 055, 4.88 m | 014, 31 | 42.364831, -71.102989 | +73.4 m | 0 m | 74.4 m |
| 70069 | 062 | Western | 051, 3.96 m | 010, 36 | 42.365635, -71.104304 | -66.8 m | +36.6 m | 104.5 m |
| 70070 | 066 | outbound Mass | 042, 15.85 m | 016, 33 | 42.365541, -71.103749 | +23.8 m | -33.5 m | 58.5 m |
| 70070 | 065 | Essex | 041, 6.10 m | 015, 30 | 42.364991, -71.102811 | -74.6 m | 0 m | 76.1 m |
| 70070 | 067 | Prospect | 045, 4.88 m | 019, 33 | 42.365778, -71.104131 | +64.8 m | +36.6 m | 31.6 m |

All six paid/fare nodes omit coordinates. The observed doorway is at most ~5 m laterally beyond the current platform back but can be >100 m along it from the *generated* placement. Neither scaling the straight visit corridor nor changing the street center to its end makes the result accurate. The station also has ~9.7–10.6 m between current game deck and game terrain at the actual door anchors; .171 m × the recorded risers only accounts for 5.1–6.8 m. Do not add a phantom flight to hide this. Reconcile deck, street terrain, and stairs to a single local survey datum before extending (keep the rail geometry anchored until checked against both tunnel approaches). Treat the as-built y datum and exact hidden intermediate steps as reconstructed.

## Next implementation checkpoint

1. Obtain the full current GTFS `stops.txt`, `levels.txt` and `pathways.txt` and separately lay out all physical edges and directionality (stairs, lifts, escalators; these six rows aren't the whole graph). Distinguish one entrance structure with multiple stairs from two separate fare banks. Set explicit crossing points using approved city basemap and as-existing street markings.
2. Author signed station parts in the projected x/y/z frame. Start with the paired Pearl/Essex ends and one marked Massachusetts Avenue crossing. Fit paid-side gates back from the visible stair orientation and exact street opening, blend the station deck length and trim stair voids before rendering. Use Central walk paths for topology, not navigation from every faregate to every other faregate.
3. Raycast headroom along each signed edge at ±player radius against the actual station and city meshes. Require floor/tread distances, reversible movement with no view-dependent root changes, no invisible public obstruction, real barrier animation in several lanes and no paid crossover. Prove with matched photos and a two-way station-to-street replay. Apply the same on Main and Western/Prospect after these are correct. Do not drop the 11.2.1's working paths for visual-only models.

The isolated native-room patch deliberately changes the renderer for paid-side Central visits only. It does not change either service, make gates operable, claim current accessibility status, or promise surveyed station architecture.

### Full public GTFS check, Dec 15

[Official downloadable MBTA GTFS](https://cdn.mbta.com/MBTA_GTFS.zip), Winter 2027 version D, published 2026-12-14T20:45:32+00:00. SHA-256 `13f81879d5af1de36e1ed01c0cd7563df1764c1929b8147fdfc4f9959a1c4f8c`; feed active dates 2026-12-07–2027-04-03. The six street doors, their coordinates and the six exit gate IDs above match. The full graph has 30 station nodes and 62 arcs. Regular entry gates are `cntsq-056` Western, `057` inbound Mass, `058` Pearl, `059` Essex, `060` outbound Mass, `061` Prospect (mode 6); exits `062`–`067` are distinct mode 7 paths. Removing mode 6/7 arcs yields two disjoint paid components, each platform plus its three paid sides.

| Facility | Direction | GTFS pathway IDs | Through which barrier? |
|---|---|---|---|
| Elevator 861 | Both (56 s estimate) | `012` out, `030` in | Inbound Mass gate 057/063. Between unpaid gate side and elevator base, 7.9248 m, walkway `048`/`053`. |
| Escalator 359 | Up only (32 s estimate) | `013` out | Inbound Mass gate 057/063. Between unpaid gate side and escalator base, 15.24 m, walkway `049`/`054`. |
| Elevator 860 | Both (50 s estimate) | `017` out, `034` in | Outbound Mass gate 060/066. Between unpaid gate side and elevator base, 6.096 m, walkway `038`/`043`. |
| Escalator 360 | Up only (29 s estimate) | `018` out | Outbound Mass gate 060/066. Between unpaid gate side and escalator base, 7.62 m, walkway `039`/`044`. |

Both elevator and escalator facilities share the same Mass Ave street **node** for their direction; that doesn't make the physical headhouses co-located. Facility rows have no lat/lon and travel times include walking/operating estimates; reference drawings/photos must place the separate structures. Keep live availability separate from the geometry. The 2023 design presentation pages 16–17 show the *then-existing* inbound canopy/vertical equipment and describe refurbishing it; it also identifies a previously replaced outbound escalator.
