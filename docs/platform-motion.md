# Seeing a train arrive

The sim separates the movement you see from the evidence that permits boarding. A live train keeps its original vehicle and trip identity: a map fix is neither a brake application nor a door sensor. In live mode no train is supplied from the timetable.

| Situation | Presentation | Boarding |
| --- | --- | --- |
| A fresh verified stop is already occupied when the platform view initializes | That train is already present. Nothing rewinds to replay an approach no one saw. | The reported berth still needs a fresh fix; the door motion is modeled. |
| The next train is reported while you are waiting | Its consist rolls toward the stop with its doors shut. On a through track, if the first usable report is already at the stop, the distance traversed on screen is visual interpolation, not a measurement of where the train was. A true terminal can remain forecast-only instead. | Only after the mesh is physically at rest and the matching stop report is less than 45 seconds old. A subsequent departure immediately removes permission. A short or missed real dwell may therefore never be boardable. |
| Timetable mode | A train uses the archived call's approach and departure clock. It can roll up behind the previous train with separation; its clock continues while the track is occupied. | The call's closing and departure times never extend. Trains can pass a platform without a playable opening if the visible run-in runs late. |
| Missing reports | The last verified stationary berth can remain visible with shut doors up to the position cutoff. A train with no reliable berth is not kept indefinitely. A freshly confirmed replacement can supersede it. | No boarding from a gap, stale fix, or prediction. |

The nose and rear positions matter. During a rolling approach the staging point is outside the central platform area. If the berth is occupied, the front of the next train stays behind the footprint of the occupied consist with an additional buffer. With evidence of genuine onward movement the outgoing train closes its leaves and drives well beyond the platform before its model is removed. A confirmed terminal berth is not animated onto invented rails.

If the scheduled call has a clear run, its cruise and brake phases share one distance integral. The speed curve eases into and out of braking. Sampling this form, instead of continually chasing a position prediction, keeps the moment of rest aligned with the service clock at different simulation rates. An occupied track, a late report or a speed constraint takes priority over that fit. This models motion; it does not reconstruct recorded brake settings.

At a center island, selecting the other direction changes the boarding side, not the existence of either train. Both sides continue to update. At vertically stacked Red Line stations such as Harvard and Porter, the opposing consist uses its own mapped direction and rail elevation instead of a parallel offset from the player's deck.

## Origin arrivals and closing moves

A clear scheduled call can follow mapped rails ahead of or behind the trip shape. At a terminus the eligible movements are a **modeled** lead, loop or guarded reverse, not a guessed vehicle identity. A seek into an already occupied dwell can show a standing train. A late first report at a live terminal with no observed approach does not trigger a fictional pullout. On the two measured one-way passenger loops, even a train at its final stop leaves on its own wheels instead of expiring on a 24-second timer. See [the station-by-station model and checks](terminal-tracks.md).

## Reproduce the Harvard arrival

After installing the development dependencies and Chromium, run:

```sh
node tools/build.mjs --qa
node tools/arrival-film.mjs
```

The camera steps off an Alewife-bound train, walks to a safe waiting point and follows the next **scheduled** train. It skips the empty wait before the first frame. The test starts with a single [platform approach call](audio.md#what-the-platform-says) and tracks all 768 positions at 24 samples per second, checking consist identity, the stopping point, door state and boarding. It also checks the head joints of nearby standing passengers so a sudden crouch during a turn cannot slip through the movement test. By default just a selection of frames is saved. To reproduce every shot and the game's audio from the same run:

```sh
OUT=qa/journeys/harvard-arrival WIDTH=960 QUALITY=medium node tools/arrival-film.mjs --frames
node tools/audio/from-trace.mjs qa/journeys/harvard-arrival/trace.json qa/journeys/harvard-arrival/audio.wav
```

This is an offline replay, not a live observation or a measurement of display frame rate. The model follows the published service clock but has no recorded vehicle positions or sampled platform audio for this particular trip.
