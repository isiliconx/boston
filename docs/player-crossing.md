# Player walking through doors and steps

The train and platform stay in their real route frames. **E** selects and approaches a usable doorway. Walking directly into the open doorway still works. If the doors are closed, the character can use the vestibule but cannot cross the edge of a recessed stairwell. Platform free walking remains bounded by its walking spans and does not permit entry into a rail or traffic lane.

Automatic turns aim a stride ahead along the path instead of snapping ninety degrees at the last waypoint. The camera turns at no more than 2.65 radians per simulated second (152°/s), with acceleration limited to 12 radians/s². Dragging takes over the view without stopping the assisted walk. These limits are in the walking controller. Free look and turning with the train itself do not use them.

Door traversal uses one car-to-platform path, replayed in reverse when boarding. It samples the same car-local treads as the doorwell meshes: three on Type 7, two on the raised Type 8 entrance, and two on PCC. Low-floor Type 8/9 and heavy-rail doors keep their normal near-level path. The interior Type 8/9 eye-height transitions follow the shared lower deck, any intermediate tread, and upper landing, with a continuous view-height change.

The flagged Huntington Avenue curb stops use a distinct street traversal: leave the car steps, drop to the modeled asphalt surface, cross the curbside lane, then step up to the sidewalk. The same ground stages are used when boarding. This is a controlled door action, not permission for free walking out into traffic. Scheduled incoming boarding requires enough published dwell to complete the path and commit before closure.

Door timing remains with the train. An early close returns a rider along the current path unless the character is already clear to the platform side or safely inboard of the original train. On the original train an already-cleared rider can finish boarding only while stationary at that same stop; late incoming boarding is not accepted. The crossing does not delay the timetable.

## Verification

```sh
node --test test/walking.test.js test/player-crossing.test.js test/train-stair-mesh.test.js
```

These fixtures cover all 681 directional station cases for every applicable fleet, validate closed stairwell bounds, sample rendered-pose continuity and exact tread/road support, test E and movement-triggered entry, exercise boarding and alighting across all seven vehicle families (11 fleet profiles are checked for doorway reachability), and check camera movement, folding-leaf clearance and ownership across 78 interruptions. The separate browser test, `qa/people/player-curb-browser.mjs`, takes a QA HTML path and exercises real keyboard E through the modeled Type 7 steps and Fenwood Road sidewalk both ways.

In the isolated Chromium run at Fenwood Road, the player used E to step off a Type 7, then pressed E again immediately and boarded over the same road and treads. The roadway phase measured about 0.25 m below sidewalk eye level, including ordinary head movement. The maximum frame-to-frame travel was 7.6 cm per 37 ms and no browser errors were reported.
