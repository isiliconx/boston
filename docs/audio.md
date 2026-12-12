# Sound of the T

A native Web Audio scene accompanies the train camera. It is silent until the player explicitly enables sound. No streaming service, voice API, recording permissions, or browser text-to-speech is used. All scheduled lines and stops can be announced offline.

## Mechanics

- **Rail**: recordings from the Red, Blue, Orange and Green lines and a Mattapan PCC. Loops are crossfaded in PCM before encoding; speed changes are smoothed at playback. Discrete paired bogie impacts supplement the running bed.
- **Curve squeal**: actual Green Line recordings, including a separate capture of the C Branch at Boylston. The mix uses estimated curvature, wheel speed, rolling stock and wetness; it does not play the sample on every stop. Boylston's tight bend can be more pronounced. The exact time and severity on a real trip vary.
- **Doors**: a real 1400-series Orange Line opening chime, locator pulse and closing signal, edited from Wellington; used on the closely related new Red/Orange fleet. An older actual Red Line chime is used only for legacy Red stock. Other kinds of chimes and mechanical operators are synthesized, not falsely labeled as recordings.
- **Traction and brakes**: separate AC inverter profiles, Type 7 chopper, and Mattapan GE DC cam-controlled character. Pitch and inverter stages follow speed and effort. Air/hardware hiss and dynamic/friction braking are blended in software with recorded Light Rail and PCC scrub. No claim is made that a modeled switching frequency, motor load, or stock assignment matches a particular physical car.
- **Space**: procedure changes indoors, outdoors, and in cab. Tunnel feed uses a short generated stereo impulse response, with spaced reflections, a shading filter, and smooth configurable attenuation. Rain is filtered by doors and tunnel state. Three nearby trains can be spatialized at once, using camera-relative pan, low-pass occlusion, distance-panning and mild real-time Doppler.
- **PA**: 3 non-cloned voices for rapid transit, current light rail, and conductor-style Mattapan delivery. The station names come from the official GTFS. Wording follows the 2023 MBTA employee rules for approaching/entering, doors, transfers, departure cues, and platform destination. It is not a recording or clone of a real MBTA announcer.

## Recording credits

Edits are time trims, fades, high-/low-pass filters, and seamless loop layering. Door chimes additionally isolate documented audible bands. The output names and exact time ranges are in [the asset manifest](../assets/audio/foley.json).

| Asset | Source | Creator | License |
| --- | --- | --- | --- |
| Green Line squeal | [Green Line Screech](https://freesound.org/people/jeddeo/sounds/721251/) | jeddeo | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Legacy Red door chime, Red rail running | [Boston T train doors close beep](https://freesound.org/people/itinerantmonk108/sounds/553048/) | itinerantmonk108 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Green Line rail running | [greenline3](https://freesound.org/people/Spandau/sounds/36481/) | Spandau | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Green Line Boylston squeal | [C Branch train at Boylston station](https://commons.wikimedia.org/wiki/File:C_Branch_train_at_Boylston_station.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Green Line Type 8 running | [Type 8 arriving at Cleveland Circle station](https://commons.wikimedia.org/wiki/File:Type_8_arriving_at_Cleveland_Circle_station.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Green Line Type 9 running | [Inbound train leaving Eliot station, March 2021](https://commons.wikimedia.org/wiki/File:Inbound_train_leaving_Eliot_station,_March_2021.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Green Line brake scrub | [tstopsqueal](https://freesound.org/people/Spandau/sounds/36487/) | Spandau | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Blue Line rail running | [Outbound train leaving Orient Heights station](https://commons.wikimedia.org/wiki/File:Outbound_train_leaving_Orient_Heights_station.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Orange Line rail running, CRRC door chimes | [Outbound train at Wellington station, February 2021](https://commons.wikimedia.org/wiki/File:Outbound_train_at_Wellington_station,_February_2021.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| PCC rolling and brake scrub | [Outbound streetcar arriving at Valley Road, September 2024](https://commons.wikimedia.org/wiki/File:Outbound_streetcar_arriving_at_Valley_Road,_September_2024.webm) | Pi.1415926535 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

Both edited Mattapan samples (also available as the original encoded assets `assets/audio/pcc-roll.mp3` and `assets/audio/pcc-brake.mp3`) are separately licensed under CC BY-SA 4.0. Their inclusion doesn't claim ownership over the source recordings or grant an endorsement. The code-generated runtime mix is not an official MBTA audio product.

## References

- [MBTA employee rulebook, 2023](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf): §§ 6.34–36, 7.47–48, on PA delivery and elevator directions; §§ 6 and 7 on air and doors.
- [MBTA Red / Orange Line new vehicle technical specification, 2013](https://bc.mbta.com/business_center/bidding_solicitations/pdf/MBTA%20RO%20Technical%20Specification%20October%2022%202013.pdf): § 6.04.03, door-open location tone and distinct closing behavior. The rendered tones are sourced from the actual operation shown in the Wellington recording rather than assumed from proposed procurement specs.
- [Federal Railroad Administration, intercity and urban transportation equipment study](https://railroads.dot.gov/sites/fra.dot.gov/files/fra_net/16418/1993_SAFETY%20OF%20HIGH%20SPEED%20GUIDED%20GROUND%20TRANSPORTAT%281%29.PDF#page=50): MBTA Kinki-Sharyo chopper measured near 217 Hz; Mattapan PCC GE cam-controlled DC.
- [CRRC MA supplier summary](https://www.crrcma.com/wp-content/uploads/2019/11/CRRC-MA-US-Supply-Chain-Infographic.pdf): Mitsubishi Electric propulsion, Vapor door engines.
- [US DOT/Volpe pilot noise assessment on Boston-area rapid transit](https://rosap.ntl.bts.gov/view/dot/10719/dot_10719_DS1.pdf): effects of rail, structure, braking, doors, and train speed.
- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) and [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT): local generation only. Model weights and embeddings are not distributed with the simulator.

## Reproduction and API

`src/audio-assets.js` contains supported MP3 chunks embedded as plain JavaScript strings. ~46-second chunks keep decoding fast without decoding the whole speech library; decode cache is bounded, and short field assets stay separately cached. No import loader necessary. The compiled packs, cue indices and clip assets are provided in `assets/audio/`. The speech generator expects a current MBTA GTFS ZIP and the public Kokoro v1.0 ONNX and voice style model files. Run the Python scripts from the repo root:

```sh
python tools/audio/foley.py --cache qa/audio --out assets/audio
python tools/audio/voicepack.py --gtfs MBTA_GTFS.zip --models /path/to/kokoro --cache qa/audio/pa-cache --out assets/audio
python tools/audio/embed.py
node tools/audio/tests.mjs
CHROMIUM=/path/to/chromium node tools/audio/browser.mjs
```

Foley tooling requires NumPy, SciPy, curl and FFmpeg with libmp3lame; voice-generation requires NumPy, Kokoro ONNX 0.6.1 and FFmpeg. The normal simulator build requires none of the audio-authoring dependencies.

`createAudio()` exposes `resume()`, `volume(0..1)`, `update(state)`, `announce(event)`, `dispose()` and a `ready` boolean getter. Call `resume` directly inside a user action. `update` takes speed in m/s, acceleration in m/s², local signed curvature in 1/m, tunnel/wet/door in 0..1, route, camera view, elapsed time in seconds, and muted. Optional: trainId to cancel stale PA on train switches, stock variant, station, section, doorCommand for preclose announcement, and nearby trains. Each nearby train gives id, route, variant, speed, camera-relative pan in [-1,1], distance in meters, and radialVelocity in m/s (positive if receding). `announce` takes kind, station, headsign, route, door side (-1 left, 0 both, +1 right, omit if unknown), and optional terminal flag. For depart, supply the **next** station name and the side at that next station. Sound engine creates no AudioContext while the player is browsing a silently running map.

## Verification

- `node tools/audio/tests.mjs` checks 6,048 combinations of fleet/camera/speed/acceleration/curvature/tunnel/wetness, transfer and platform-side rules, 461 encoded PA clips, and 4,220 cue references across the bundled GTFS network.
- `node tools/audio/browser.mjs` exercises user-gesture unlock, real browser MP3 decoding, room convolution, authentic CRRC and older Red chimes, Green Line squeal/approach, stereo nearby-train pass, Blue exterior processing, Mattapan interior and mute, in a 39-second stereo render with no network.
- `python tools/audio/measure.py` measures the captured sequence for finite samples, stereo effects, differential traction/standstill energy, safe output and mute leakage. The recording is mixed at a comfortable game level, not Boston tunnel sound-pressure levels.
- An independent locally run **Whisper base.en** check sampled those voices on place names, door sides, train destinations, and transfers. It prompted corrections to local name cues including Alewife, Quincy, Magoun, Wollaston and Waban. ASR is not a substitute for a rider's pronunciation check; it can spell correctly pronounced homophones differently. The state’s [MassDOT pronunciation appendix](https://www.mass.gov/doc/mts-appendices/download#page=53) and [Waban Improvement Society history](https://www.wabanimprovement.org/oldsite/waban%20early%20days/History%20and%20Tradition%20of%20Waban.htm) informed local names.

### Sample-locked montage audio

Use `node tools/audio/from-trace.mjs input.json output.wav` to render the same engine from per-frame visual telemetry. Format: `{fps:24,frames:[{route,variant,station,view,door,doorCommand,side,speed,acceleration,curve,tunnel,wet,nearby,trainId,section,events:[]}]}`. Frame time comes from index / fps. Add each PA event to the frame where it occurs, not every subsequent frame.

The CLI suspends Chromium's offline renderer at frame boundaries, feeds the production state and PA methods, and resumes it to the next boundary. Web Audio automation stays locked to within one 128-sample quantum (2.667 ms at 48 kHz). Intrinsic in-engine sound offsets like the PA speaker lead remain in place. Output is stereo 24-bit PCM at 48 kHz; sample count is the nearest integer to `frames.length / fps * 48000`. JSON on stdout reports actual timing, PA acceptance, frame and sample counts, SHA-256 hashes for the exact files, and whether global peak attenuation was applied. The browser is offline throughout. No microphone or real-time recorder is used.

`node tools/audio/verify-trace.mjs` exercises the CLI with a 15-second generated trace. Set `CHROMIUM` if your Chromium executable is not at a standard path.
