# Braking, coasting and neighboring trains

## Manual control

Neutral now cuts powered tractive effort immediately. A coasting train still responds to grade and rolling drag, so it can gain speed downhill without its motors pulling. Service and emergency brake strengths, rate limits, speed caps, and the existing stopped-train hold are unchanged. The emergency control still requires a completed stop and a deliberate reset before power can be applied.

Manual steps integrate changing effort through the timestep, including an exact speed-bound crossing before the rest of the step. The acceleration exposed to the cab and audio is the actual change in speed, not the unclamped force request. This is still forward-only simulator physics; the grade load is a rolling-stock footprint approximation, not a claim about the braking performance of actual MBTA vehicles.

## Before and after

These are repeatable simulator fixtures, not measurements on a real train:

| Scenario | Before | After |
| --- | ---: | ---: |
| Flat Red Line-style train, three seconds in Neutral after a full-power pull | +0.47 m/s | −0.10 m/s |
| Reported acceleration while pinned at 55 mph | +0.862 m/s² | 0.000 m/s² |
| Emergency-stop-distance spread over 20, 30, 60 and 144 Hz frame schedules | 0.138 m | 0.0011 m |

The stop-distance comparison is variation across frame schedules, not an assertion that both versions began braking at the same speed. A separate test includes intermittent .38-second frames, inside the game's .40-second drive-mode frame contribution limit; it compares equal simulated time, not equal browser wall time.

Drive remains disconnected from incoming live observations. Handing back to the automatic driver does not reconnect the simulation to the live train.

## Last few metres

Previously an automatic approach at Park Street could snap the last 48 cm while dropping from 0.88 m/s to zero. The driver now eases off rather than entering a fixed-distance stop box. Near the marker, the solver looks for a smooth approach whose initial velocity and acceleration match those of the moving train. For normalized time `u` the remaining speed is `v₀ (1 − u)² (1 + k u)`. Integrating this curve gives position; the duration and `k` are chosen so the train finishes at the marker with zero speed **and** zero acceleration. Brake and jerk bounds must hold throughout. A bad handoff, an overshoot or a stale observation does not force the train onto the curve. The slide begins only after the stop. A fresh live stop message remains necessary to confirm a live berth.

These are automatic **simulator** tests, not 639 observed MBTA stops. Across the 42 route patterns and 639 arrivals after the origin, with the last 8 m sampled at 24 steps/s, every automatic run reached each stop. The greatest distance covered during the final step was 0.0083 mm and the largest measured jerk during the ease-out was 0.918 m/s³. Those figures describe integration behavior, not real train precision. Park Street is also exercised with six different frame schedules.

## The second track

Simulated traffic around the passenger now uses the same clock as their ride and the arrivals board. Previously an unrelated dispatch clock could move a neighboring train during a scenic pause. Full fleet candidates are sampled once per simulated second. Up to two close trains are evaluated at render time on the service curve, using the same nominal stop window as a boarding train. Their doors no longer switch instantly between zero and one, and projection searches start at fixed locations on the track rather than moving with the camera.

Observed trains never use a synthetic schedule in place of a missing report. A stop report isn't a door sensor. Opposing door animation is modeled, and holds the estimated pose until the leaves are shut. Stale, withdrawn and newly reserved trains are excluded independently of the spatial search. In the Park Street regression a real schedule-based opposing consist is sampled 889 times as it slows, dwells and leaves; its door and position are checked on every step.

Run `node --test test/automatic-brake.test.js test/opposing.test.js test/journey-clock.test.js test/manual-physics.test.js test/driver.test.js test/grade.test.js test/live.test.js test/player-crossing.test.js test/npc-berth.test.js test/operations.test.js`.
