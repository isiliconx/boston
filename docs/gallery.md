# Headway | Field notes

These nine browser renders show the original edition. For Platform Life, see [Charles/MGH in daylight](../media/platform-charles.jpg) and [Esplanade after dark](../media/platform-esplanade.jpg). The 3D screenshots use **High detail** with the HUD hidden at 1920 × 1080. Click an image for the original. The [gallery ZIP](https://github.com/isiliconx/boston/raw/refs/heads/main/release/Headway-Gallery.zip) includes all nine captures and a plain-text guide.

[Watch the 19-second preview with audio](https://github.com/isiliconx/boston/raw/refs/heads/main/release/Headway-Preview.mp4) · [Download the printable A2 atlas](https://github.com/isiliconx/boston/raw/refs/heads/main/media/atlas.pdf) · [Back to the simulator](../README.md)

## 01 / Across the Charles

A six-car Red Line train on the Longfellow Bridge. The stone towers and fences frame the same view in the external and cab cameras. Try the first preset in **Rides & walks**.

[![Red Line on the Longfellow Bridge](../media/01-Red-Longfellow.jpg)](../media/01-Red-Longfellow.jpg)

## 02 / Rain in the cab

The driver’s view on the same crossing. Press **1** and select rain under **Settings**.

[![Road traffic seen from the Red Line cab in rain](../media/02-Red-Cab.jpg)](../media/02-Red-Cab.jpg)

## 03 / North Station

An open Orange Line doorway, passenger poles and overhead grips. The opening chime comes from a [recording of a train at Wellington](audio.md#recording-credits).

[![The Orange Line interior viewed through open doors](../media/03-Orange-North-Station.jpg)](../media/03-Orange-North-Station.jpg)

## 04 / Aquarium

A Bowdoin-bound Siemens train arrives on the Blue Line.

[![Siemens 0700 approaching the tiled platform at Aquarium](../media/04-Blue-Aquarium.jpg)](../media/04-Blue-Aquarium.jpg)

## 05 / Commonwealth Avenue

A Type 9 pair at Boston University Central, bound for Boston College.

[![Two-car B Branch train at a surface platform](../media/05-Green-B.jpg)](../media/05-Green-B.jpg)

## 06 / Boylston

Inside a Type 7 on the C Branch. In the [four-second game recording](https://github.com/isiliconx/boston/raw/refs/heads/main/media/boylston.mp3), listen for the higher bands above the rail rumble.

[![Green seats, yellow handrails and the articulated center of a Type 7 car](../media/06-Green-C.jpg)](../media/06-Green-C.jpg)

## 07 / Huntington Avenue

A street-running E Branch cab at Brigham Circle.

[![Huntington Avenue from the Green Line cab](../media/07-Green-E.jpg)](../media/07-Green-E.jpg)

## 08 / Milton

One PCC with the doors open in the Neponset Valley. The fleet selector includes the heritage trolley separately from the Green Line cars.

[![Vintage orange-and-cream PCC at Milton](../media/08-Mattapan-PCC.jpg)](../media/08-Mattapan-PCC.jpg)

## 09 / Back to the map

A Red Line marker selected in **Timetable** mode. The vehicle count belongs to this simulated time, not a live feed snapshot.

[![Headway's interactive map of Boston with a selected Braintree-bound train](../media/09-Boston-Map.jpg)](../media/09-Boston-Map.jpg)

## Film the Kendall walk-off

Platform Life includes a separate reproducible camera test. This one uses the actual passenger path rather than an orbit or an exterior camera rail. A scripted **E** at four seconds walks the passenger to an available door. A short forward input carries them onto the platform. The camera then looks back at the car as the train closes up and leaves. The train never receives a wait or departure instruction from the capture. This is simulated service, with unrelated cross-traffic isolated for the sound check. It isn't video of the real station or of a live V3 vehicle.

```sh
node tools/build.mjs --qa
node tools/doorway-film.mjs --probe
W=1280 node tools/doorway-film.mjs --film
python3 tools/doorway-export.py
```

Use `CHROMIUM` to point to Chromium, or set `HEADWAY_CPU=1` to use software WebGL when there is no GPU. Each stage records the simulator build hash, camera positions, door commands, PA events, crowd clearance and frame-locked audio inputs. `--probe` runs the complete 408-step movement but saves only keyframes. `--film` renders every frame separately. The exporter accepts only a complete render, checks images, motion and stream lengths, renders the game’s sound at 48 kHz stereo, and writes `qa/motion/doorway-film/Headway-Kendall-Departure.mp4`. Use the same `STAGE` environment variable for both film and export to give a fresh render its own output directory. The 24 fps film is rendered offline, not a hardware benchmark.

## Rebuild the media

The game does not require the following steps. To regenerate the material for this guide, install the locked dependencies, a Playwright-compatible Chromium, FFmpeg with FFprobe, Python 3 and Poppler. The base atlas needs only Node and the installed project fonts. For the PDF set `CHROMIUM_PATH` to a Chromium executable, or use Playwright's installed Chromium.

```sh
npm ci
npx playwright install chromium
npm run build
npm run film
node tools/readme/art.mjs
node tools/readme/atlas.mjs --pdf
pdftoppm -scale-to 1800 -png -singlefile media/atlas.pdf media/atlas
python3 tools/readme/offline.py
```

- **Film:** `tools/film.mjs` renders five camera runs. `tools/preview-compose.py` replays 462 telemetry records through the audio engine, encodes the stereo mix and checks the finished file. This can take a long time on a software-only GPU.
- **Cover, sound and motion:** `tools/readme/art.mjs` uses the checked-in game captures, the game logo, local fonts and the preview. Pass `cover`, `sound` or `motion` as an argument to rebuild a single asset. The spectrogram uses a 1,024-sample Hann window on the 16 kHz mono mix, with a linear 0–6 kHz axis. The MP3 excerpt retains stereo. The silent motion strip is captioned footage from the same preview.
- **Poster:** `tools/readme/atlas.mjs` draws the nine route pairs in the [simulation network](../data/network.json). All 124 canonical station IDs appear as dots. Selected labels, a downtown inset and a core line index keep the print legible. [SVG source artwork](../media/atlas.svg) · [Print edition](../media/atlas.pdf)
- **Player:** `tools/readme/offline.py` compresses only the standalone HTML and checks its bytes. It refreshes the SHA-256 list for the downloads in `release/`. The release gallery and benchmark source snapshot are retained as original captures.

Transit data provided by MassDOT / MBTA. [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Sources and licenses](credits.md) · [Field recordings and edits](audio.md). This is a simulation, not travel information.
