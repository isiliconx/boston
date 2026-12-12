# Transit data and alignment

## Sources and attribution

Transit alignment, scheduled trips and real-time reports are provided by MassDOT / MBTA. Use is governed by the [MassDOT Developers License Agreement](https://www.mass.gov/doc/developers-license-agreement-11132009/download). This is an unofficial simulation, neither an MBTA service nor a rider-information product. It makes no promise about data completeness or reliability.

- [MBTA Winter 2027 official GTFS archive](https://cdn.mbta.com/MBTA_GTFS.zip), feed D, published December 11, 2026. Snapshot validity is 2026-12-04 through 2027-04-03; actual service IDs and exceptions within that range limit which runs appear on each date. The feed label, dates and archive checksum are recorded in `data/network.json`. [MBTA GTFS documentation](https://github.com/mbta/gtfs-documentation).
- [MBTA V3 Vehicles and Alerts](https://api-v3.mbta.com/docs/swagger/index.html). Read-only public positions and alerts. Browser requests go straight to MBTA; no authentication token or server is required. A successful empty result may reflect hour of service, eligibility or freshness. [Build-time advisories](transit-advisories.md) are explicitly time-scoped.
- [MassGIS / Central Transportation Planning Staff, MBTA Rapid Transit](https://www.mass.gov/info-details/massgis-data-mbta-rapid-transit) provides surveyed/curated route grade categories, not vertical elevation or gradient. Longfellow, Lechmere and Mystic River bridge extents are approximate portions of the corresponding elevated corridors. Raw grade 6 is an open cut, 2 a street reservation, 3 mixed travel in street (Green E); Mattapan's unmixed private alignment was interpreted from line and mapping evidence rather than treating its MassGIS grade 3 as mixed traffic.
- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, via the [Geofabrik Massachusetts extract](https://download.geofabrik.de/north-america/us/massachusetts.html), December 12, 2026. The distributed rail correction database `transit-rail.json`, and the source-identified OSM alignment/position estimates used for platform sides, are available under ODbL 1.0. The extraction and generation scripts below make the rail subset and its transformation reproducible.
- MBTA employee rules, publicly hosted by the transport workers' union, verify door arrangements and announcements at core stations: [sections 6.34–6.36 (light rail) and 7.47–7.48 (heavy rail)](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf#page=211). Red Park Street's center and side platforms serve doors on both sides. Green Park Street eastbound sometimes opens both sides, depending on berth; the simulator uses the through-running example. The Mattapan PCC model always opens to the right. For other calls, annotations reflect mapped platform geometry, station layouts or local inference, not current verified dispatch directions.

## How to read the data

- **18 principal paths** consist of both directions of all four Green branches, both Red branches, full Blue and Orange, and Mattapan, including both GLX termini. **42 directional patterns** include scheduled short turns and variants such as the Green E Symphony bypass. Canonical paths include **124 distinct parent station IDs**. Native WGS84 GTFS geometry is preserved in every path (`points`, longitude first), with distance (`d`) along it in metres. `stop.lon/lat` are official published coordinates, which often describe a station lobby or platform rather than the train center. `stop.d` projects these to a monotone sequence on that path. They do not represent survey-verified exact locations for the train coupler, platform midpoint or stopping mark.
- **35,008 scheduled trips** use published stop times and Boston service dates, compacted by per-route timing profile. Service hours above 24 remain attached to the previous service day. Scheduled vehicle positions between stops are smoothed synthetic interpolation, never live. The canonical Green E run has a modeled intermediate stop time at closed Symphony for simulation; the real timed trips bypass it.
- **Live positions** map reported GPS/automatic location estimates to a route, direction, stop and trip pattern. Vehicles over 120 seconds old, malformed records, non-revenue records and clearly off-line or ambiguous vehicles are withheld. Blank reported speed remains blank unless consecutive reports support an estimate or stopped status sets it to zero. Either way no lane, cab-control, train-door or block-signal state is implied by the public feed. The user can drive an independent simulation only.
- **Rail lane overlay** stores independently sourced best-effort lateral corrections at eight-metre centerline intervals. `offsets` are metres toward the train's right of the native route tangent sampled across d ±8m; `spacing` describes a best-effort offset to the opposite track at left, with plausible defaults near uncertain switches or where only one track is matched. `mask` letters 1/0 indicate fit versus fallback; `coverage` is the fraction matched. The final point is at exact path length, possibly before the next 8m multiple. The optional `power` channel contains R for third rail, O for overhead wire, or ? for unknown, directly from the matched OpenStreetMap way where available. This is not a signaling map, a certified track survey, or a model of yard, interlocking or revenue dispatch.
- Grade, track quantity, geology, station widths/levels and elevation are approximations. Platforms/tunnels rendered from the lane profile follow those source estimates. At some terminals the published trip shape anchors are tens of metres off an official stop position; native shapes, not invented straight branches, bound driving runs. The rail alignment overlay corrects lateral displacement but does not reconstruct missing terminal chainage.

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
```

The lane regression test samples the half-steps between fitted points and measures distance to compatible OSM rail ways geometrically, separate from the fit's lateral crossing selection. The December snapshot yields **33,650** principal route sample points, median **2.31 m → 0.02 m** and 90th-percentile **7.23 m → 0.20 m** against the OSM reference. This measures alignment/interpolation against that mapping source, not independent GPS ground truth or correct train direction at every switch. Station plan contact sheets used both OSM rail and platform geometry and official GTFS directional shapes; exact layouts should still be field-checked before claiming 1:1.
