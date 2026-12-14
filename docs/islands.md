# Opposite-direction boarding on one island

Three audited islands support a direct walk to the opposite track: Park Street on Red, Assembly and Malden Center on Orange. `src/island.js` supplies the geometry and topology checks. `src/island-journey.js` and `src/journey.js` provide playable connections. Press **I** or use the other-track button to walk across the same platform. Taking the return train requires a separate valid call on that platform with an open, reachable door. Crossing does not hold either train.

The original station stays in view during the walk. Return doors are projected into that existing station. On boarding, the game switches the camera and service to the return train, then loads the reverse-direction scenery. The two models of the same station do not line up perfectly. A small furnishing or lighting shift can be visible after entering the car. A return connection is not offered elsewhere.

Only these islands pass the initial gate:

| Station | Directions 0 ↔ 1, GTFS child stops | Evidence |
| --- | --- | --- |
| Park Street (Red) | `70075 ↔ 70076`, `place-pktrm` | [Center deck evidence and geometric checks](island.md). Both sides of the car can open. The crossing only applies when the passenger exits on the left onto the center deck. |
| Assembly (Orange) | `70278 ↔ 70279`, `place-astao` | The Somerville-filed [120 Middlesex Avenue Transportation Impact Study, June 2023](https://s3.amazonaws.com/somervillema-live/s3fs-public/2025-02/MiddlesexAve120-132_ZP24-000108_TIS_20241024.pdf#page=96) identifies the two station entrances as accessing one central island. |
| Malden Center (Orange) | `70034 ↔ 70035`, `place-mlmnl` | The City of Malden's [Malden Transit Action Plan, Part 1: Understanding Existing Conditions, September 2022, p. 30](https://www.cityofmalden.org/DocumentCenter/View/6357/Malden-TAP-Part-1-Existing-Conditions-Appendix-A#page=30) identifies the east and west faces of the Orange Line island and distinguishes the adjacent commuter-rail side platform. The rapid-transit station is elevated in reality; this audit only evaluates the game's existing `surface` model or GTFS route section type. |

Current snapshot hashes (SHA-256):

- `data/network.json`: `6156110c28176b76be1095165ec78ebc48a4c41a6d0d959bdaf479f118ef6399`
- `data/transit-rail.json`: `1a95575c743a546b734533a47653fd6b5f646b6c8298ce91c66629a749de40b5`
- `data/terminal-leads.json`: `a9aeddf080bcc15b9f5fe125c91951f15ee424c965a62445ca7ae9d259b5632d`
- `data/city-terrain.json`: `ed4f676d643e6ecb7c842156022693ce636eb09e68a74d9e96e7af45cd2329f1`

## Coordinate and collision contract

`islandMatches(network,path,stop)` returns candidate opposite-direction path/child-stop pairs only if they belong to the same explicitly documented island and the target is not an alighting-only destination. It does not select a train or create a timetable call.

`createIslandTransfer({fromFrame,fromStop,toFrame,toStop})` takes two metric frames, returns `null` if either direction lacks an audited crossing, and otherwise exposes:

- `project(pose)` and `unproject(pose)` accept `{d,x,y,yaw}`: metric chainage, signed rail-lateral offset, optional rail-relative height, and optional yaw relative to the local frame yaw. They invert the world position against the opposite frame by solving a bounded track-normal intersection. Successful results retain the exact world feet position and heading; `y` is the actual target-frame y needed to do so, not a new floor sample. `verticalOffset` is the difference from the target deck floor. Keep it during any view/frame change rather than snapping to the target floor. The maximum accepted offset is 0.10 m; tests confirm nonzero differences are preserved.
- The ±21 m central overlap is checked in both directions. The two island edge representations must agree within 7.5 cm laterally and 10 cm vertically, with local headings within 3° of antiparallel. A 25 cm body radius plus a small numerical inset is checked against **both** direction-specific navigation maps. Positions outside either walk surface, inside fixtures, on the rails, or off the berth are refused rather than corrected or teleported.
- `forward` and `reverse` contain absolute metric-chainage intervals with a sampled transverse corridor through both decks. Both audited stations have a central corridor approximately −3…+3 m in each direction. `canWalkAcross(d, back=false)` checks a specific transverse row; it does not replace normal collision checks for each walking step.
- `entry(pose,{d,side,half,edge},back=false)` accepts an actual target train door anchor in the target frame. It verifies that the exact reversible pose lies near the platform edge and within the door opening's longitudinal footprint. It checks geometry only. The caller still must check actual vehicle identity, valid fleet source and freshness, stopped status, authorized platform side, open leaf, and enough remaining dwell to cross. An occupied or stale train, alternate track, closed leaf, or release after the cutoff must not be treated as an available door.

The two Orange Line scene reconstructions do **not** place all furnishings at the same physical positions. Assembly and Malden each model 27 island fixtures per direction, but many benches, poles, and even column placements move when regenerated in the reverse frame. Typical matched columns are 0.6–0.8 m apart, an end column is about 8 m apart, and nearest same-kind benches/sign poles can be 10–19 m apart. Keep the existing visible island while switching track orientation, and consider an obstruction from either retained map as solid. Do not visually replace the island with the freshly generated opposite-direction model while the rider is standing on it. Real NPC positions and moving train bodies still need their own clearance checks. Cache each frame-pair validation; it is not a per-frame operation.

## Why other apparent islands are withheld

A common stop parent, `side: -1`, or an `island` layout tag is not enough. Porter is treated as separate platform levels; at JFK/UMass the Braintree and Ashmont opposing platforms cannot be interchanged (about 17 m between the wrong modeled edges). Andrew, Ruggles, Quincy Center, and Maverick fail the current edge geometry, despite candidate topology. The sampled GLX opposite traces frequently use the same centerline or are offset along the berth; the inferred opposite island edge can differ from the other route frame by about 7.7 m. Several additional Red/Orange candidates have much closer geometry (Davis, North Quincy, Wollaston, Savin Hill, Wellington), but either need stronger explicit primary layout evidence, a verified common traversable area/level, or proof that both directions actually use the same physical island. They should not be enabled by extrapolation.

Run `node --test test/island.test.js` to check real stop IDs and failure cases, recover original world positions and yaw after a round trip, reject incompatible or obstructed geometry, and test actual six-car Orange train door offsets in both directions.
