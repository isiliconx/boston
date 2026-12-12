# Passenger platform service

Passenger movement and train movement are separate. Leaving a train never alters its clock or holds its doors. Returning through its open doorway is subject to its existing local or observed departure, not special boarding logic. A new ride can begin only after the player reaches a safe doorway on another train whose boarding window is still open.

## What counts as the next train

A platform is identified by the GTFS parent station, physical boarding stop ID and direction. Two branches can share a platform (Red at Kendall/MIT; Green on much of the central subway) without sharing their eventual itinerary. A different platform or a trip ending at this stop is not a boarding match. At termini where trains leave on the other track, switching direction requires choosing that separate track; the simulator should not put an opposing-direction train through the waiting rider's platform.

- **Live:** public MBTA V3 positions are the only source for vehicle identity. The active train has to report `STOPPED_AT` at the matching platform before the boarding window can open. Forecasts are approximate distance estimates, not predictions published by MBTA. Boarding uses a 45-second freshness ceiling, tighter than the map's two-minute threshold. A plainly reported departure closes the doors; loss of tracking closes the boarding window without inventing a departing vehicle. No timetable fallback supplies a live passenger's next train. Live reports describe position/status, not exact real doors, gap, or authorized right of way.
- **Timetable/scenic:** the waiting service looks beyond the currently drawn fleet into the saved MBTA schedule, including service-day rollover. A scenario train runs independently; the following service comes from the archive. Most published arrival and departure times are rounded to the same minute. Stops use a short modeled visual dwell before that scheduled departure rather than extending it to await the player. For adjacent stops given the same minute, a minor within-minute offset resolves the otherwise simultaneous calls.
- **Driver control:** taking control detaches from observations/timetable authority. The traction interlock stays local. It does not affect any live service.

## Integration

Use `Traffic.platformInputs()` to get fresh raw positions and both epoch clocks in seconds. Keep a station session pinned to the initiating source even if the map switches source. `new PlatformService({network,timetable,alignment}).wait({run,stop,mode,departedId,now,scheduleNow})` records the scene berth. Call `wait.update({fleet,dt,now,scheduleNow,occupied})` while the passenger is on the platform; pass `occupied` until the original consist clears the boarding area. The reported `d` is a metric location along the old scene frame for the visual consist; the candidate vehicle uses native GTFS chainage on its own path.

The returned `canBoard` never means automatically board. Capture `wait.board()` only once the player physically crosses the right doorway, and call `boardRun(transition,newFrame,emit)` to preserve doors/dwell and switch to the chosen route with the berth reprojected onto the new metric frame. `next` carries the route, destination, platform index, direction and source-labeled estimate for the platform HUD. Use the complete source name rather than implying that a simulated door is a live device.

The opposing-traffic renderer anchors proximity and audio around the player's `eyeD`, not around their departed train. Pass the candidate vehicle's ID in `excludedIds` so it cannot be drawn twice. In a live wait, explicitly use `source:'live'` or pass the raw live fleet.

### Terminal turnbacks are a separate maneuver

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
