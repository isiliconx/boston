# Trackbed visual study

The rail centerlines, wheel-contact plane, speed restrictions, signal logic, and station geometry are unchanged. This pass changes what the player sees beside the tracks, not how a train operates. All new models, colors and wear patterns are original code. No private photos or downloaded reference images are embedded.

## What the public references informed

- [MassDOT's September 2017 Longfellow Bridge outbound rail construction photograph](https://www.flickr.com/photos/massdot/37228572715/) shows the heavy transverse timbers, dull exposed seat hardware and angular stone rising around the ties. It records construction, not the day-to-day condition of the finished bridge. The model uses variation in timber color and angular, partly buried stone rather than the bright unfinished materials everywhere.
- [MBTA Track Improvement Program 2023–2024](https://htv-prod-media.s3.amazonaws.com/files/track-improvement-program-v16-654ce766562f6.pdf#page=1) shows a concrete tunnel and wood-on-ballast outdoor track. The [March 11, 2024 Boston City Record](https://www.boston.gov/sites/default/files/file/2024/03/03.11.2024%20City%20Record_1.pdf#page=8) carries the MBTA contract notice distinguishing tie plates, insulators, ballast, direct fixation, and floating slab repairs. The [MBTA's November 26 update, republished by Mass Transit](https://www.masstransitmag.com/rail/maintenance/press-release/55245983/massachusetts-bay-transportation-authority-mbta-mbta-now-slow-zone-free-for-first-time-in-20-years) specifically identifies resilient replacement plates between Park Street and Charles/MGH.
- The [Massachusetts DPU Green Line Track Assessment, Figures 59–61](https://htv-prod-media.s3.amazonaws.com/files/updated-2017-12-27-protran-report-for-mbta-green-line-assessment-dpu-f-1519134667.pdf#page=36) includes close-ups of aged fasteners, worn wood, and mixed concrete and timber. This informs a restrained, deterministic mix of repairs and sleeper types, not the placement of failures or any claim about current track condition.
- [Pandrol's e-clip photographs and description](https://www.pandrol.com/en-us/products/fastening-systems/fasteners/e-clip) and [resilient baseplate illustrations](https://www.pandrol.com/wp-content/uploads/2023/06/DRS-Baseplate-EN.pdf) informed the spring loop and rail shoe silhouettes. [L.B. Foster's transit-accessory photos](https://lbfoster.com/rail/rail-products/transit-products/third-rail-accessories) informed the ribbed insulated support silhouette. These are visual analogues, not evidence that each MBTA segment uses the pictured hardware. There is no operational electrical model.

Timber sleepers carry grain, compressed rail-seat dirt and fresh replacement groups; concrete sleepers have bevels and subdued mineral stains. Close-up fasteners show a forged curved loop, its shoulder, insulation and a dark shadowed pad. Remote ones retain a much cheaper silhouette. Ballast chips remain between sleepers and below the track plane: their colors concentrate warm oxide under rail seats rather than across the whole bed. Slab beds use individual resilient shoes, different darkening from groundwater, and no decorative timber. Lower service leads, open-slot drainage covers and restrained handholes are outside station halls and between the moving envelopes. Existing tunnel wall, cabin lighting and portal meshes still own their light sources; rail-level wetness and color ease through the approach.

## Reproduce

Install project dependencies with `npm ci` and install Playwright Chromium, or set `CHROME` to a compatible local Chrome binary. Run:

```sh
node --test test/gravel.test.js test/rail-realism.test.js
node tools/rail-realism.mjs
```

The rail-only capture uses the real application engine without writing a playable/production build. It packs the versioned city/sky sources in memory if there are no local `qa/app/assets` packs. Output is isolated under `qa/film/rail6/rail-reference-qa/`. Override the stage with `FILM_STAGE`, use `RAIL_CASES=red-slab-cab,longfellow-fasteners` to limit scenes, or set `RAIL_COMPARE=1 RAIL_BASELINE_REF=<local-commit>` to compare the earlier rail sources under the same camera, route, and scene. An A/B report includes draw counts and submitted triangle estimates; capture time includes SwiftShader and PNG encoding and is not a playing frame rate. Wide exterior/cab shots are normal game camera views; the named close-detail studies only override the camera in the QA runner.
