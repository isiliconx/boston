# Park Street · Exit 6, Tremont Street

This standalone offline study starts **on the paid approach**, not at a Red Line platform edge. Walk through a one-way exit gate, round the short unpaid landing, ride the moving escalator up and walk out through the glass-block kiosk to the east Tremont sidewalk in one continuous scene. There is no transfer prompt, scene load, or jump. The kiosk is exit-only, and you cannot use it to re-enter. Daylight and blue hour are selectable; street sound is synthesized and begins only after a click. This is one exit, not a reconstruction of all of Park Street, a Green Line transfer, or a claim of photorealism.

## Which exit this is

The December 14 MBTA [GTFS feed](https://cdn.mbta.com/MBTA_GTFS.zip), “Winter 2027 … version D” (SHA-256 `13f81879d5af1de36e1ed01c0cd7563df1764c1929b8147fdfc4f9959a1c4f8c`), defines the following directed edges. The package contains a reproducible 78-node/512-edge station extract, not the entire original download.

| Pathway | MBTA evidence | In this study |
|---|---|---|
| `pktrm-000` | Ashmont/Braintree Red stop `70075` to the paid Exit 6 node, a listed 79.0956 m walk | End of approach only; no asserted track or platform join |
| `pktrm-020` | Exit-only fare gate | A physical swinging gate; hardware shape is reconstructed, not surveyed |
| `pktrm-021` | 5.0292 m unpaid connection to `node-375-platform` | Walkable short lower landing; bend and wall positions are estimates |
| `pktrm-091` | Upward escalator 375, 42 s listed, to `door-pktrm-exitashbrain` (42.355976, −71.062427) | Moving treads and synchronized carry use the same continuous profile |
| `pktrm-186/187` | Distinct Exit 4 stair, 31 risers and explicitly not an entrance in reverse | Not the Exit 6 escalator and not a second modeled route |

The feed pins imply a 22.12 m horizontal separation between 375's toe and the street door. Its vertical profile is a **12.15 m reconstruction**, not a published track/platform elevation. The 42 s value governs modeled belt travel, not the device's measured maximum speed or current status. Street datum is a [MassGIS lidar DEM](https://www.mass.gov/info-details/massgis-data-lidar-terrain-data) cell, 11.738 m NAVD88, not the surveyed precise sill. A trial registration to the full-game Ashmont/Braintree track put the escalator toe outside its generated platform edge. Splicing that template in would invent an apron; continuous walkability ends at the study's signed paid approach. [Temple Place was closed in this May 2026 photo](https://commons.wikimedia.org/wiki/File:Closed_Temple_Place_exit_at_Park_Street_station,_May_2026.jpg) and is not offered as a way out.

## Visible evidence and what was drawn

- [November 17, 2026 photo of the southbound escalator](https://commons.wikimedia.org/wiki/File:Escalator_from_southbound_Red_Line_at_Park_Street_station,_November_2026.jpg): near 42.356178, −71.062237, approximately southwest, 23 mm equivalent. The actual bottom comb says **375**. Guide for the single stainless escalator and black handrails, cream grid, red side trim and exposed pipe, low concrete vault and repeated white fixtures. The geometry, materials, tread markings, and light are original.
- [March 2015 southbound exit-only kiosk](https://commons.wikimedia.org/wiki/File:Southbound_exit-only_kiosk_at_Park_Street_station,_March_2015.JPG): near 42.355929, −71.062428, north-northeast, looking at the south-facing recessed door. Guide for square glass blocks and dark frames, low granite plinth and “NOT AN ENTRANCE” sign. This is not a new as-built survey of the upper landing. There is no opaque surface blocking the upward sightline or fake background behind the glass.
- [MassGIS spring 2025 leaf-off aerial](https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery): local sidewalk, curb, paint and fence traced using Web Mercator tile 317301/387847 at z20. No ortho photo is embedded. A bounded stretch of east sidewalk is walkable. Visible nearby roadway markings do not unlock unverified crossings or a Common loop. Adjacent skyline uses the existing Common model with a separate local tree layer.
- The [Episcopal Diocese cathedral history](https://www.diomass.org/about-us/cathedral-church-st-paul) and [May 18, 2026 St. Paul photograph](https://commons.wikimedia.org/wiki/File:Cathedral_Church_of_St._Paul_in_Boston.jpg) support the neighboring six-column Ionic façade and step profile. The nave, interiors, modern pediment art, and other building doors are not offered as playable places. The frontage angle, finish and elevation remain approximations.
- Hall reflections, metal, tiny floor details, street paint, and moving-cloud haze use original procedural materials. The model is playable without network access and contains no reference thumbnails, source photos or recorded private audio. Street ambience, treads, footsteps, gate actions and vault reverb are synthesized, with no fare-acceptance beep in an exit-only route.

## Build and verification

From this source snapshot, with the repository's locked npm dependencies installed:

```sh
node tools/park-exit6-preview.mjs ./park-exit6-preview
node --test test/park-exit6.test.js
CHROME=/path/to/chromium node tools/park-exit6-check.mjs ./park-exit6-preview
CHROME=/path/to/chromium PARK_TOUCH=1 NO_PICS=1 node tools/park-exit6-check.mjs ./park-exit6-preview
```

Open the resulting HTML in a WebGL2 browser. W/A/S/D to walk; drag or use arrow keys to look. Touch arrows are available on touch devices. “Start outside” is useful for looking back at the exit, not for entering it. Tests drive real keyboard/touch events through the offline WebGL scene with 30 Hz deterministic sampling, plus reverse-door and stopped-escalator checks. The audio proof drives the browser audio gesture and verifies finite stereo offline audio at 22.05, 44.1 and 48 kHz, mechanical gate onset, no acceptance cue, mute when the escalator is stopped, and exterior wash only toward the street. Browser touch is an emulation, not a handset performance test. Audio diagnostics are not a listening comparison against a real station recording.
