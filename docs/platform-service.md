# Passenger platform service

[Platform announcements](audio.md#what-the-platform-says) follow the sign configuration for that boarding point. **ARR** means approaching; only **BRD** means the boarding window is open. The source line on the sign distinguishes an estimate from the simulated timetable.

Passenger movement and train movement are separate. Leaving a train never alters its clock or holds its doors. Returning through its open doorway is subject to its existing local or observed departure, not special boarding logic. A new ride can begin only after the player reaches a safe doorway on another train whose boarding window is still open.

For what happens between reports and as a train rolls into sight, see [train motion at the platform](platform-motion.md).

## What counts as the next train

A platform is identified by the GTFS parent station, physical boarding stop ID and direction. Two branches can share a platform (Red at Kendall/MIT; Green on much of the central subway) without sharing their eventual itinerary. A different platform or a trip ending at this stop is not a boarding match. At termini where trains leave on the other track, switching direction requires choosing that separate track; the simulator should not put an opposing-direction train through the waiting rider's platform.

- **Live:** public MBTA V3 positions are the only source for vehicle identity. The active train has to report `STOPPED_AT` at the matching platform before the boarding window can open. Forecasts are approximate distance estimates, not predictions published by MBTA. Boarding uses a 45-second freshness ceiling, tighter than the map's two-minute threshold. A plainly reported departure closes the doors; loss of tracking closes the boarding window without inventing a departing vehicle. No timetable fallback supplies a live passenger's next train. Live reports describe position/status, not exact real doors, gap, or authorized right of way.
- **Timetable/scenic:** the waiting service looks beyond the currently drawn fleet into the saved MBTA schedule, including service-day rollover. A scenario train runs independently; the following service comes from the archive. Most published arrival and departure times are rounded to the same minute. Stops use a short modeled visual dwell before that scheduled departure rather than extending it to await the player. For adjacent stops given the same minute, a minor within-minute offset resolves the otherwise simultaneous calls.
- **Driver control:** taking control detaches from observations/timetable authority. The traction interlock stays local. It does not affect any live service.

### Brief reporting gaps

The authority to board and the visible model have different lifetimes. The platform closes boarding on loss of a valid stop, including at the exact 45-second boundary. If a train was actually observed at the berth, the player can still see the last known position, with the report age and **boarding closed** on the HUD. There is no timetable fallback. An unconfirmed approach does not get this extended hold.

- Fresh evidence that the same train is still there can reopen its doors. That is not a second scored station or a repeated arrival announcement.
- If a new report identifies the next stop, the train can move off even if the reported track point has advanced by only a few metres. The game does not invent a departure across the gap itself.
- A different verified train at the berth supersedes a stale one. The last known position expires at a report age of 120 seconds, even without a replacement. When the feed misses an entire departure the old train can still disappear.
- `node tools/live-journey.mjs` and `node tools/live-journey.mjs --island` exercise loss and restoration of the original train, an incoming train losing its signal, expiry, and a fresh transfer in the browser. These are deterministic replays, not observations of specific live departures.

### Optional test against a recorded sample of public reports

`node qa/transit/platform-gaps.mjs --capture .tmp/feed.ndjson 81` makes at most 81 anonymous requests to the public MBTA vehicle endpoint. It starts polls at least 15 seconds apart and **deliberately** drops responses taking over 11.5 seconds. The app has a longer timeout; this stress test is not a network-uptime benchmark. Use a fresh output name. The local file is excluded from source and distribution archives.

`node qa/transit/platform-gaps.mjs --replay .tmp/feed.ndjson` runs offline. Replay the same file before and after a service change for a fair comparison. It checks eligible boarding windows at quarter-second steps, rejects a transfer at the exact expiry boundary, and exercises the same ride handoff as the game. Only stops reported during the sample can be checked. A report received just before the sample ends may not leave enough time for an opening.

A second pass tests what happens to the original train after a passenger steps off. It takes one example per train, trip and reported stop, allows four seconds to exit and requires at least two minutes of later sample coverage. A departure counts as moving while visible when the train model has not been discarded and has advanced more than two metres at over 0.5 m/s. The test calls the game’s service logic without rendering bodies or drawing frames. It does not infer actual door states or passenger behavior.

In one timeout-heavy test on December 12, 2026 (4:07–4:27 pm Boston time), 50 of 81 polls returned 3,159 vehicle observations. In version 7.1, 362 of 416 simulated exits moved while still visible, 43 were removed before moving and 11 were unresolved. That version refused all 455 attempted expired transfers.

On the same recording under 8.1, 361 of 416 moved while visible, 44 were removed before moving, and 11 were unresolved. All 394 eligible expired transfers were refused. The motion audit logged 470 rolling entries, 345 of which reached a playable stop. A service call can depart before the shown train has time to reach the berth; this version does not rush it to the marker to manufacture a boarding. The test uses the service logic, not rendered pixels or actual passenger counts.

For an old recording only, append `--legacy-71` after the replay filename. This example required 22 exact child-stop registrations at Haymarket, 214 rebased distances, and 10 proportional position estimates on the replaced ends of simplified shapes, where the saved record lacks raw coordinates. The displacement comparison is not an estimate of real-world reliability. No raw observation log is distributed.

## Integration

Use `Traffic.platformInputs()` to get fresh raw positions and both epoch clocks in seconds. Keep a station session pinned to the initiating source even if the map switches source. `new PlatformService({network,timetable,alignment}).wait({run,stop,mode,departedId,now,scheduleNow})` records the scene berth. Call `wait.update({fleet,dt,now,scheduleNow,occupied})` while the passenger is on the platform; pass `occupied` until the original consist clears the boarding area. The reported `d` is a metric location along the old scene frame for the visual consist; the candidate vehicle uses native GTFS chainage on its own path.

The returned `canBoard` never means automatically board. Capture `wait.board()` only once the player physically crosses the right doorway, and call `boardRun(transition,newFrame,emit)` to preserve doors/dwell and switch to the chosen route with the berth reprojected onto the new metric frame. `next` carries the route, destination, platform index, direction and source-labeled estimate for the platform HUD. Use the complete source name rather than implying that a simulated door is a live device.

The opposing-traffic renderer anchors proximity and audio around the player's `eyeD`, not around their departed train. Pass the candidate vehicle's ID in `excludedIds` so it cannot be drawn twice. In a live wait, explicitly use `source:'live'` or pass the raw live fleet.

### Terminal turnbacks are a separate maneuver

For terminal leads, physical approaches, Union Square and both one-way loops, see [Where the first train comes from](terminal-tracks.md). The table below describes the remaining **cross-direction walking** and vehicle-assignment questions, not how a first departure now appears.

The calibrated metric frames show why a terminus is not simply the same platform with the travel direction flipped. These are model measurements rather than survey-grade elevations.

| Arrival stop | Reverse movement | What a later walking/turnback model needs |
| --- | --- | --- |
| Forest Hills / Oak Grove | Same terminal GTFS stop ID, departure rail about 13.0 m / 10.5 m to the opposite side | Cross the actual island walkway and animate a different track with the opposite direction. The shared ID does not guarantee the same doorway. |
| Alewife / Braintree | Same GTFS stop ID, reverse rail about 13.4 m / 7.6 m away | Separate track berths, facing the other way without changing the camera underneath the passenger. |
| Wonderland / Orient Heights | Different direction-specific side-platform IDs, rails about 4 m apart | Use the station entrance, stairs or footbridge, not the rail right-of-way, to reach the other side. |
| Bowdoin / Riverside | Distinct boarding IDs; arrival/dispatch rail anchors in this model nearly coincide | A mapped loop or turnback maneuver, not a parallel track invented from the current frame. |
| Boston College / Mattapan | Separate arrival/boarding IDs at loops; exact stop positions differ along the traces | Follow mapped terminal walkways and approach/departure berth direction, retaining same-train identity only when actually reported. |

`canWait:false` means no modeled onward boarding platform match in that direction. Treat it as an end-of-line transition to the map or a separately selected departure, not a generated reverse-direction train.

## Regression checks

```sh
node --test test/platform-service.test.js test/live.test.js test/operations.test.js
node qa/transit/verify.mjs --live
```
