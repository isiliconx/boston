# Transit data and alignment

## Sources and attribution

Transit alignment, scheduled trips and real-time reports are provided by MassDOT / MBTA. Use is governed by the [MassDOT Developers License Agreement](https://www.mass.gov/doc/developers-license-agreement-11132009/download). This is an unofficial simulation, neither an MBTA service nor a rider-information product. It makes no promise about data completeness or reliability.

- [MBTA Winter 2027 official GTFS archive](https://cdn.mbta.com/MBTA_GTFS.zip), feed D, published December 11, 2026. Snapshot validity is 2026-12-04 through 2027-04-03; actual service IDs and exceptions within that range limit which runs appear on each date. The feed label, dates and archive checksum are recorded in `data/network.json`. [MBTA GTFS documentation](https://github.com/mbta/gtfs-documentation).
- [MBTA V3 Vehicles and Alerts](https://api-v3.mbta.com/docs/swagger/index.html). Read-only public positions and alerts. Browser requests go straight to MBTA; no authentication token or server is required. A successful empty result may reflect hour of service, eligibility or freshness. [Build-time advisories](transit-advisories.md) are explicitly time-scoped.
- [MassGIS / Central Transportation Planning Staff, MBTA Rapid Transit](https://www.mass.gov/info-details/massgis-data-mbta-rapid-transit) provides surveyed/curated route grade categories, not vertical elevation or gradient. Longfellow, Lechmere and Mystic River bridge extents are approximate portions of the corresponding elevated corridors. Raw grade 6 is an open cut, 2 a street reservation, 3 mixed travel in street (Green E); Mattapan's unmixed private alignment was interpreted from line and mapping evidence rather than treating its MassGIS grade 3 as mixed traffic.
- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, via the [Geofabrik Massachusetts extract](https://download.geofabrik.de/north-america/us/massachusetts.html), December 12, 2026. The distributed rail correction database `transit-rail.json`, and the source-identified OSM alignment/position estimates used for platform sides, are available under ODbL 1.0. The extraction and generation scripts below make the rail subset and its transformation reproducible.
- MBTA employee rules, publicly hosted by the transport workers' union, verify door arrangements and announcements at core stations: [sections 6.34–6.36 (light rail) and 7.47–7.48 (heavy rail)](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf#page=211). Red Park Street's center and side platforms serve doors on both sides. Green Park Street eastbound sometimes opens both sides, depending on berth; the simulator uses the through-running example. The Mattapan PCC model always opens to the right. For other calls, annotations reflect mapped platform geometry, station layouts or local inference, not current verified dispatch directions.

## How to read the data

- **18 principal paths** consist of both directions of all four Green branches, both Red branches, full Blue and Orange, and Mattapan, including both GLX termini. **42 directional patterns** include scheduled short turns and variants such as the Green E Symphony bypass. Canonical paths include **124 distinct parent station IDs**. Paths begin with WGS84 GTFS geometry (`points`, longitude first), with distance (`d`) along it in metres. On seven patterns, the end of the trip follows the documented one-way passenger loop instead; the displaced GTFS points are retained in `turnback.priorTerminalPoints`. `stop.lon/lat` are official published coordinates, which often describe a station lobby or platform rather than the train center. `stop.d` projects these to a monotone sequence on that path. They do not represent survey-verified exact locations for the train coupler, platform midpoint or stopping mark.
- **35,008 scheduled trips** use published stop times and Boston service dates, compacted by per-route timing profile. Service hours above 24 remain attached to the previous service day. Scheduled vehicle positions between stops are smoothed synthetic interpolation, never live. The canonical Green E run has a modeled intermediate stop time at closed Symphony for simulation; the real timed trips bypass it.
- **Live positions** map reported GPS/automatic location estimates to a route, direction, stop and trip pattern. Vehicles over 120 seconds old, malformed records, non-revenue records and clearly off-line or ambiguous vehicles are withheld. Blank reported speed remains blank unless consecutive reports support an estimate or stopped status sets it to zero. Either way no lane, cab-control, train-door or block-signal state is implied by the public feed. The user can drive an independent simulation only.
- **Rail lane overlay** stores independently sourced best-effort lateral corrections at eight-metre centerline intervals. `offsets` are metres toward the train's right of the native route tangent sampled across d ±8m; `spacing` describes a best-effort offset to the opposite track at left, with plausible defaults near uncertain switches or where only one track is matched. `mask` letters 1/0 indicate fit versus fallback; `coverage` is the fraction matched. The final point is at exact path length, possibly before the next 8m multiple. The optional `power` channel contains R for third rail, O for overhead wire, or ? for unknown, directly from the matched OpenStreetMap way where available. This is not a signaling map, a certified track survey, or a model of yard, interlocking or revenue dispatch.
- Grade, track quantity, geology, station widths/levels and elevation are approximations. Platforms/tunnels rendered from the lane profile follow those source estimates. Some trip shapes end tens of metres from a stop. Lateral offsets alone cannot restore omitted longitudinal distance. Native trip markers and the explicit registrations below bound passenger runs. Non-revenue leads do not extend the playable route.

## Verification and rebuild

```sh
node qa/transit/verify.mjs
node qa/transit/verify.mjs --live
CHROMIUM_PATH=/path/to/chromium node qa/transit/browser.mjs
```

The browser smoke test checks MBTA's public HTTP response in a normal served page and from a bundled file-origin page; network data availability varies by clock/time of service. Daylight-saving transitions use the GTFS convention of elapsed seconds since twelve hours before local noon.

Rebuild the exact transformations using archived data; freshly downloading may change stop patterns, dates and counts.

```sh
python3 tools/transit-build.py --gtfs /tmp/mbta-gtfs.zip --gis /tmp/massgis-rail.geojson --download
# Optional OSM refinements require pyosmium; obtain Massachusetts PBF from Geofabrik.
python3 tools/transit-osm.py /tmp/massachusetts.osm.pbf /tmp/osm-rail.json
python3 tools/transit-platforms.py data/network.json /tmp/osm-rail.json data/network.json
python3 tools/transit-align.py data/network.json /tmp/osm-rail.json data/transit-rail.json
python3 qa/transit/verify-rail.py /tmp/osm-rail.json
# Apply the December 2026 platform and turnback corrections after measuring the first-stage fit.
python3 tools/register-haymarket.py data/network.json data/transit-rail.json
python3 tools/register-loops.py data/network.json data/transit-rail.json /tmp/leads
python3 tools/terminal-leads.py /tmp/leads
node --test test/turnbacks.test.js test/through-track.test.js test/terminal-motion.test.js
```

The lane regression test samples the half-steps between fitted points and measures distance to compatible OSM rail ways geometrically, separate from the fit's lateral crossing selection. The first-stage December fit (before registering the terminal loops or Haymarket) yields **33,650** principal route sample points, median **2.31 m → 0.02 m** and 90th-percentile **7.23 m → 0.20 m** against the OSM reference. This measures alignment/interpolation against that mapping source, not independent GPS ground truth or correct train direction at every switch. Station plan contact sheets used both OSM rail and platform geometry and official GTFS directional shapes; exact layouts should still be field-checked before claiming 1:1.

## From route shape to operating rail

- **Haymarket:** thirteen Green Line patterns shared two stop markers far along the island. The first fit could even assign different directions to the same rail. The common platform center is estimated from the corners of [OSM way 461763675](https://www.openstreetmap.org/way/461763675). The southbound approaches use ways 1451890218–219; northbound uses 1451890220–217. The published stop coordinates, trip shapes, stop times and old projected distances (`gtfsProjectionD`) are retained. A matching child stop with explicit `STOPPED_AT` and a position tightly matching the old published mark can be registered to the new berth. This is never applied to a moving train.
- **Partial services:** short trip shapes retain their own map distances and timing. The renderer borrows a longer same-branch, same-direction shape only after matching a continuous sequence of child stop IDs and platform sides. It aligns the interior and both stop marks, not just the first stop. See [the station examples](terminal-tracks.md).
- **Heath Street, 70260:** the passenger rail follows 218004436 → 375343465 → 831542199 → 9267575. It does not use the separately tagged siding. **Trolley Ashmont, 70261:** 534669377 → 831544812 → 534666390 → 506118246 → 506118247 → 100393449. The realignment restores about 92 m of omitted travel between the departing PCC and Cedar Grove. For either end, `turnback.extension` holds the rail beyond that service, *outside* map snaps and drive limits. For the original GTFS end, orient `points` away from the station, replace the first `replacedPointCount` vertices with `priorTerminalPoints`, then restore travel order. `priorD` and `priorLength` retain the old terminal and path distances. Interior stop distances shift by the change in path length only for departing patterns. No stop time or transfer ID changes.
- **Storage and loop leads:** `data/terminal-leads.json` contains a separate projected subset behind twelve boarding ends. `tools/terminal-leads.py` identifies each way in order, verifies shared node IDs and lists the XML extract windows. `tools/register-loops.py` uses two of those same windows. Provide full OSM 0.6 XML with all nodes of the named ways in `/tmp/leads/<place>.osm`. The projected track data, marked points, loop registrations and OSM-derived geometry are [© OpenStreetMap contributors, ODbL 1.0](https://www.openstreetmap.org/copyright); extracts dated 13 December 2026. A later extract may change way boundaries or IDs. Nothing in the shipped app needs a live map tile account.

The corrected centerline is resampled by horizontal arc length. The opposite-rail stem and the short single-track arm join at the same *3D* point: one side of a steep street cannot float above its pavement just because the other side approached the loop in reverse trip order. Vertical clearance is modeled, not surveyed.
