# Sound of the T

A native Web Audio scene accompanies the train camera. It is silent until the player explicitly enables sound. No streaming service, voice API, recording permissions, or browser text-to-speech is used. All scheduled lines and stops can be announced offline.

## Mechanics

- **Rail**: recordings from the Red, Blue, Orange and Green lines and a Mattapan PCC. Red interiors add a distinct low machinery resonance, recorded carbody texture, and distinct concrete/steel bridge impacts. Blue, Type 7/8 Green and Mattapan blend recorded pull-away textures under the speed and load models. Loops are crossfaded in PCM before encoding; speed changes are smoothed at playback.
- **Curve squeal**: actual Green Line recordings, including a separate capture of the C Branch at Boylston. The mix uses estimated curvature, wheel speed, rolling stock and wetness; it does not play the sample on every stop. Boylston's tight bend can be more pronounced. The exact time and severity on a real trip vary.
- **Doors**: a real 1400-series Orange Line opening chime, locator pulse and closing signal, edited from Wellington; used on the closely related new Red/Orange fleet. The local subway door-motion cuts add separate audible motor/roller and latch texture to older Red stock. The age or fleet of those newer audio-only door captures is not confirmed. A known older Boston chime remains in the 01800-series simulation. Blue adds recorded 0700 operator motion, while its warning tone is a modeled approximation of the CRRC comparator, not a sourced Blue closing chime. Some other kinds of chimes and mechanical operators are synthesized.
- **Traction and brakes**: separate AC inverter profiles, Type 7 chopper, and Mattapan GE DC cam-controlled character. Pitch and inverter stages follow speed and effort. Air/hardware hiss and dynamic/friction braking are blended in software with recorded Blue, Green and PCC scrub. Pressure demand drives an audible motor and unloading hiss under brake and door use. Heavy rail and light rail have separate horn profiles, with synthesized iron gong and switch sounds instead of unrelated train recordings. No claim is made that a modeled switching frequency, motor load, or stock assignment matches a particular physical car. For an exterior view of a slow, powered Red Line 1900-series departure, the simulator keeps the rising motor bands lower against the Red wheel bed and adds filtered running texture from the related CRRC 1400 Wellington sample below. That is a shared-family sound design reference, not a 1900-series recording; the onboard mix is unchanged.
- **Fleet texture**: Bombardier 01800 exterior and CAF Type 9 running beds use short, filtered passages of the exact train types. A ramp from idle into traction mixes the appropriate recording with a synthetic motor following speed and effort. The axle pair produces two impacts timed by the truck's geometry, with different resonance in open cuts, bridge decks and tunnels. The Green Line's recorded flange squeal is not played on the heavy-rail lines or PCC; straight track won't trigger it. CRRC door-close playback keeps the source clip's pitch and duration. The ~586 Hz locator tick repeats every 0.53 seconds, derived from the 1400-series field recording. Onboard door sounds follow the camera-relative opening and weaken with distance.
- **Space**: procedure changes indoors, outdoors, and in cab. Tunnel feed uses a short generated stereo impulse response, with spaced reflections, a shading filter, and smooth configurable attenuation. Rain is filtered by doors and tunnel state. Three nearby trains can be spatialized at once, plus the independently positioned selected train. Distance, direction, door state, obstruction, and Doppler shape what a person hears from the platform. A closed car largely isolates the station; opening the doorway gradually restores the near platform sound, from the door's direction and with distance, rather than switching to the outdoors mix at a camera boundary. Carriage PA, nearby footsteps and controls have a separate short stereo reflection path, while the platform retains its longer tail. Surface and underground field ambiences crossfade as the view moves through a portal; dedicated walking cues respond to distance/speed, hard stone/tile, carriage flooring, and alternating footfall.
- **Windshield**: discrete rain taps and a quiet glass bed sit in front of the driver only. The wiper sound follows the existing cab mechanism’s actual outward sweep, reversal, return and final park; auto follows rain, manual On runs even dry, and Off finishes parking. The rubber, gearmotor and park clicks are modeled, not field recordings.
- **Human presence**: the passenger camera and populated transfer halls send the audio engine a proximity level and direction from the nearby modeled people. Occupied areas get brief, quiet, non-lexical fragments from the existing CC0 station ambience (see below). Empty cabins and passages, the operator camera, and exterior cameras do not trigger this extra layer. The muffled fragments are scattered with longer silent gaps, shaded differently in the passage and the saloon, and fall back during PA announcements so platform directions stay clear. It adds spatial presence without introducing intelligible dialogue or a new recording.
- **Passenger conversations**: Ordinary two-turn exchanges and occasional short remarks, written for the game and synthesized offline with Kokoro v1.0. In a passenger view, the actors in the listener’s car supply the speaking positions. Another rider has to be nearby to answer. The sound loses level and consonant detail as you move away or the car speeds up. Camera turns change the stereo direction. Announcements suppress new lines and duck any line already playing. Cab, exterior and platform views do not reuse inside-car dialogue. From a rider glancing at a handset, remarks are quieter. Two riders both absorbed in their phones do not supply an exchange. A single nearby rider may make a short remark; there is no voice source in an empty car. Actors reading a book or moving through the aisle do not supply the scripted lines. The older diffuse sub-word bed still plays independently.
- **PA**: Four synthetic voice profiles separate the hard onboard PA, newer light rail, operator-style Mattapan, and the stationary platform loudspeaker. Full sentences bind stop and door side at common stops with a composited fallback when necessary; station and destination names are from the MBTA network. Equalization, dynamic range, location, and reflections are modeled separately for car and platform. The underlying wording is informed by the 2023 MBTA employee rules; it varies in actual service. An Orange Line onboard attention tone is a licensed field cut. The speech is not an official recording and no MBTA announcer or operator was cloned. Busy approaches now use locally generated **whole calls** where available, with stop, side, elevator and transfer information in one coherent utterance. The fallback still covers every route and station. Speaker distance and direction move with the passenger, with separate equalization and early reflections for modern, older, trolley and platform speakers. Three potentially reusable Red Line field-PA samples were evaluated but not put in the game: the verified license did not establish sufficiently clear speech, context and clean audio for those game events.

## Walkable landmarks

The sound follows the same continuous stair and street position as the passenger. As the street entrance opens up, the outdoor mix gains high frequencies and the station's rail and ventilation beds fall away. Exterior sounds stay in place as you turn. A close car crossing left to right does not pan with the camera. Copley Square uses the positions and speeds of the rendered cars, and the fountain's splash falls off as you walk away. The other districts set infrequent pass-by sounds on local streets. The harbor uses independent sources along the edges of the wharf, intermittent wave impacts, occasional halyard strikes, gulls, and a far-off boat horn. Rain changes wind, drops, tires, and waves rather than adding a uniform hiss. Night quiets the birds and traffic.

The city foley is original browser synthesis, produced off the render thread in supported browsers. Its bird calls use the phrasing described in Cornell Lab's [House Sparrow](https://www.allaboutbirds.org/guide/House_Sparrow/sounds) and [American Herring Gull](https://www.allaboutbirds.org/guide/American_Herring_Gull/sounds) accounts, with no wildlife audio sampled. A nearby moving pedestrian can supply a short exchange from a subset of the game's existing synthetic conversation lines; nothing speaks if a walker isn't there. Stone stairs retain the original stair mix, with distinct contacts available for exterior brick, wood, and gravel. These are scene sound designs, not recordings or reproductions of a specific real-world moment.

## Recording credits

Edits are time trims, fades, high-/low-pass filters, and seamless loop layering. The extra human-presence layer selects sub-word ranges of the existing ambient-boston file, with no new recording or additional download. Door chimes additionally isolate documented audible bands. The output names and exact time ranges are in [the asset manifest](../assets/audio/foley.json).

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
| Red Line carriage bed | [Red line Subway moving](https://freesound.org/people/itinerantmonk108/sounds/705144/) | itinerantmonk108 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Subway close alarm and door motion adaptation | [Subway door closing](https://freesound.org/people/itinerantmonk108/sounds/705146/) | itinerantmonk108 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Underground platform low ambience | [Subway train arriving ambiance](https://freesound.org/people/itinerantmonk108/sounds/612661/) | itinerantmonk108 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Outdoor station crowd texture | [t-station-fields1.aif](https://freesound.org/people/alienistcog/sounds/125679/) | alienistcog | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Orange onboard announcement tone (not speech) | [Processed Boston MBTA 2021 Orange Line Train Announcement Beep](https://freesound.org/people/poler125/sounds/697893/) | poler125 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Blue brake scrub | [Inbound train arriving at Orient Heights station](https://commons.wikimedia.org/wiki/File:Inbound_train_arriving_at_Orient_Heights_station.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Blue powered running and door operator motion | [Power changes at Airport station](https://commons.wikimedia.org/wiki/File:Power_changes_at_Airport_station.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Green powered running | [Inbound train leaving Boston College station](https://commons.wikimedia.org/wiki/File:Inbound_train_leaving_Boston_College_station.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| PCC powered running | [PCC streetcar near Butler station](https://commons.wikimedia.org/wiki/File:PCC_streetcar_near_Butler_station.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Bombardier 01800 running texture | [Southbound Red Line train leaving Quincy Center station, 2019](https://commons.wikimedia.org/wiki/File:Southbound_Red_Line_train_leaving_Quincy_Center_station,_2019.webm) | Byron A. Nash / Beantowndude316 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| CAF Type 9 running texture | [Type 9 MBTA Green Line Train](https://commons.wikimedia.org/wiki/File:Type_9_MBTA_Green_Line_Train.webm) | Edward Orde | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Concrete/stone steps | [Hiking Boot Footsteps on Stone](https://freesound.org/people/Fission9/sounds/521590/) | Fission9 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Tile and fabric steps | [Footsteps w Clothes Loop](https://freesound.org/people/qubodup/sounds/816018/) and its [underlying Footsteps on Tile](https://freesound.org/people/jtnewlin13/sounds/349865/) | qubodup, jtnewlin13 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Soft sole steps, filtered spring-floor playback | [concrete_10a_startassneakers_walk](https://freesound.org/people/sturmankin/sounds/272263/) | sturmankin | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

The Valley Road adaptations (`assets/audio/pcc-roll.mp3`, `assets/audio/pcc-brake.mp3`) and the CAF test-train adaptation (`assets/audio/type9-running.mp3`) are separately licensed under CC BY-SA 4.0. Their inclusion doesn't claim ownership over the source recordings or grant an endorsement. The code-generated runtime mix is not an official MBTA audio product.

## References

- [MBTA employee rulebook, 2023](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf): §§ 6.34–36, 7.47–48, on PA delivery and elevator directions; §§ 6 and 7 on air and doors.
- [MBTA Red / Orange Line new vehicle technical specification, 2013](https://bc.mbta.com/business_center/bidding_solicitations/pdf/MBTA%20RO%20Technical%20Specification%20October%2022%202013.pdf): § 6.04.03, door-open location tone and distinct closing behavior. The rendered tones are sourced from the actual operation shown in the Wellington recording rather than assumed from proposed procurement specs.
- [MBTA discussion of locator tones and the Blue Line comparator](https://www.bostonglobe.com/2023/03/24/metro/why-do-new-red-orange-line-cars-beep-so-much/): MBTA spokesperson Joseph Pesaturo describes the sound selection and fleet consistency goal.
- [Federal Railroad Administration, intercity and urban transportation equipment study](https://railroads.dot.gov/sites/fra.dot.gov/files/fra_net/16418/1993_SAFETY%20OF%20HIGH%20SPEED%20GUIDED%20GROUND%20TRANSPORTAT%281%29.PDF#page=50): MBTA Kinki-Sharyo chopper measured near 217 Hz; Mattapan PCC GE cam-controlled DC.
- [CRRC MA supplier summary](https://www.crrcma.com/wp-content/uploads/2019/11/CRRC-MA-US-Supply-Chain-Infographic.pdf): Mitsubishi Electric propulsion, Vapor door engines.
- [Measured platform acoustic parameters by distance](https://www.jask.or.kr/articles/xml/7Y5q/): a non-Boston subway field study illustrating why direct sound, early reflections and distant tails should not be treated as one uniform acoustic field. No responses from that study were used as game assets.
- [US DOT/Volpe pilot noise assessment on Boston-area rapid transit](https://rosap.ntl.bts.gov/view/dot/10719/dot_10719_DS1.pdf): effects of rail, structure, braking, doors, and train speed.
- [Kyutai Pocket TTS without voice cloning](https://huggingface.co/kyutai/pocket-tts-without-voice-cloning/tree/a7056f505a4a8ca72d8b5fb1440071d6f1a35739) (CC BY 4.0 model) and [Pocket TTS code](https://github.com/kyutai-labs/pocket-tts) (MIT); local generation only. The shipped synthetic PA is credited to Kyutai plus its source voice datasets, not to MBTA: `bill_boerst` from [Voice-Zero](https://github.com/OwenTyme/voice-zero) (CC0), `eve` and `mary` from [CSTR VCTK](https://datashare.ed.ac.uk/handle/10283/3443) (CC BY 4.0; p361 and p333 respectively), and `marius` from the [Unmute Voice Donation Project](https://unmute.sh/voice-donation) (CC0). See [Kyutai's voice source and license details](https://huggingface.co/kyutai/tts-voices). No weights, embeddings, original voice audio or private reference files are distributed.


## What the platform says

At Harvard, one **approaching** announcement can precede the display changing to **ARR**. The doors open without a second call. At Park Street heading west on Green, listen instead for **boarding**, after a train has actually opened. At JFK/UMass there are two Red Line platforms toward Alewife. The announcement names the Ashmont or Braintree platform so the destination alone need not settle the question.

- The [MBTA's published sign configuration](https://github.com/mbta/realtime_signs/blob/9f056df3cacc3152755d84b885994ccccb0c1232/priv/signs.json) gives 162 approach and 20 boarding-only matches among the game's 254 distinct stop IDs with onward service. These are boarding points, not stations. A shared stop uses the same rule across branches. Where we couldn't verify a match, we left out the automatic call. That does not imply no speakers exist there.
- The [prediction rules](https://github.com/mbta/realtime_signs/blob/9f056df3cacc3152755d84b885994ccccb0c1232/lib/pa_ess/utilities.ex#L514-L553) use a spoken lead of up to 45 seconds, or 30 on Green. The display rounds to the nearest minute until the last 30 seconds at a through stop. The [audio logic](https://github.com/mbta/realtime_signs/blob/9f056df3cacc3152755d84b885994ccccb0c1232/lib/signs/utilities/audio.ex#L51-L86) avoids repeating a routine approach on the same trip and allows a boarding call if the report went straight to boarding. See also the [JFK/UMass platform assignments](https://github.com/mbta/realtime_signs/blob/9f056df3cacc3152755d84b885994ccccb0c1232/lib/content/utilities.ex#L59-L62) and the [MIT notice](mbta-signs-MIT.txt).
- The game applies these rules to its own estimates or service clock. **BRD** and the spoken boarding call wait for a usable door. The map feed can't tell us when someone in a real station heard an announcement. We model the selected platform, not every acoustic zone, service advisory, special consist call, crew override or periodic message at the station. A timetable skip can move you inside the announcement window.
- The 55 clips use a local preset synthetic speaker. The event name `platformArrive` is retained for compatibility with older traces; in this version its line says “boarding,” not “arriving.” Standalone cue tests also cover the two special northbound track names.

To regenerate the small lookup table from the pinned public source:

```sh
curl -fL https://raw.githubusercontent.com/mbta/realtime_signs/9f056df3cacc3152755d84b885994ccccb0c1232/priv/signs.json -o signs.json
python3 tools/audio/platform-signs.py signs.json
node --test test/platform-pa.test.js test/platform-signs.test.js
```

## Passenger voice sources and authoring

The 72 short lines (32 exchanges and eight separate remarks) are fictional. [Kokoro-82M v1.0](https://huggingface.co/hexgrad/Kokoro-82M) supplies the synthetic voices ([Apache 2.0 model](https://huggingface.co/hexgrad/Kokoro-82M), [voice and training credits](https://huggingface.co/hexgrad/Kokoro-82M)), using its public preset styles `af_heart`, `af_nicole`, `af_bella`, `af_sarah`, `am_adam`, `am_echo`, `am_fenrir`, and `am_michael`. The [ONNX export and style bank](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1) come from thewh1teagle. The script uses the Kokoro ONNX interface and eSpeak NG phonemization locally. No identity cloning, private references, third-party utterance recordings, weights, presets or inference libraries ship with the game.

For an optional rebuild, use Python with `kokoro-onnx==0.4.9`, `espeakng-loader==0.2.4`, NumPy and FFmpeg. The tested INT8 model SHA-256 was `ae315a79b623f244700e4afb9246c46a26066782e049ba174bf3ba433970ee9c`; the style bank was `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`. Generate the four mono banks and cue list, then re-embed them with the other audio files:

```sh
python tools/audio/passenger-talk.py --model /path/to/kokoro-v1.0.int8.onnx --voices /path/to/voices-v1.0.bin --work qa/audio/passenger-generation
python tools/audio/embed.py
node --test test/passenger-talk.test.js
node tools/audio/verify-passenger-voices.mjs
node tools/audio/verify-passenger-casts.mjs
# After building the offline QA app:
node tools/audio/verify-passenger-world.mjs
HEADWAY_AUDIO_QA_MODE=quiet node tools/audio/verify-passenger-world.mjs
```

## Reproduction and API

`assets/audio/` provides the source MP3s and cue indices from which `src/audio-assets.js` is generated. The production build replaces that module's base64 with byte ranges into five compressed audio packs (effects and one per PA profile). The hosted player fetches each pack on first use and coalesces simultaneous requests; the single-file edition reads identical packs from inert data tags. Neither loads any sound while the map is idle. The player decodes only the selected clips or ~40-second speech chunks, with a bounded cache. To regenerate the voice assets, put the pinned model's `languages/english/model.safetensors`, `tokenizer.json`, and four matching `embeddings/<voice>.safetensors` files together in a local model folder. No model download is required by players. Run from the repo root:

```sh
python tools/audio/foley.py --cache qa/audio/field-cache --out assets/audio
python tools/audio/foley-platform.py --cache qa/audio/platform-cache --out assets/audio
python tools/audio/foley-stock.py --cache qa/audio/stock-cache --out assets/audio
python tools/audio/voicepack-pocket.py --models /path/to/pocket-model --cache qa/audio/pa-cache --out assets/audio
python tools/audio/embed.py
node tools/audio/tests.mjs
CHROMIUM=/path/to/chromium node tools/audio/browser.mjs
CHROMIUM=/path/to/chromium node tools/audio/verify-platform.mjs
CHROMIUM=/path/to/chromium node tools/audio/verify-aperture.mjs
CHROMIUM=/path/to/chromium node tools/audio/verify-wipers.mjs
```

Foley tooling requires NumPy, SciPy, curl and FFmpeg with libmp3lame. Speech authoring additionally uses Pocket TTS 4.0.1 with PyTorch CPU, PyYAML and NumPy. The normal simulator build requires none of the audio-authoring dependencies.

To regenerate the extra integrated announcement phrases, after making the base banks, run `python tools/audio/pa-interchanges.py --models /path/to/pocket-model --cache qa/audio/pa-cache --style rapid` and repeat for `light` and `pcc`, then rerun `python tools/audio/embed.py`. The phrase matrix is derived directly from the engine's route, direction, door-side, and transfer rules; unaffected base chunks keep their original PCM and key offsets. No voices or data are sent to remote synthesis services.

`createAudio()` exposes `resume()`, `volume(0..1)`, `update(state)`, `announce(event)`, `control(event)`, `dispose()` and a `ready` boolean getter. Call `resume` directly inside a user action. `update` takes speed in m/s, acceleration in m/s², local signed curvature in 1/m, tunnel/wet/door in 0..1, route, camera view, elapsed time in seconds, and muted/paused. Optional: trainId to cancel stale PA on train switches, stock variant, station, section, doorCommand for preclose announcement, and nearby trains. For walking, add `walkSpeed` in m/s, optional cumulative `stepDistance` in m, and surface `concrete|tile|rubber|metal|gravel`. For a listener outside the selected train set `trainDistance` (m), `trainPan` (−1…1) and `trainRadialVelocity` (m/s, positive if approaching). The cab may pass `wiperMode` (0 Auto, 1 On, 2 Off), `wiperPhase` (0 parked, 0.5 fully out, 1 cycle return), and optional `windshieldRain` (0..1, otherwise use `wet`). If known, `doorPan` (−1…1, camera-relative) and `doorDistance` (m, nearest active-side door) position the open-carriage aperture. Without them the active side and a near-door distance are used; unknown/dual sides remain centered. For operation, `gear` is F/N/R and `throttle` is −1…1. Each nearby train gives id, route, variant, speed, camera-relative pan in [-1,1], distance in meters, and radialVelocity in m/s (positive if receding). `announce` takes kind, station, headsign, route, door side (-1 left, 0 both, +1 right, omit if unknown), and optional terminal flag. For depart, supply the **next** station name and the side at that next station. Use `platformApproach` or `platformArrive` with route and headsign to address the station platform. `control` handles `horn`, `bell`, `switch`, `reverser`, `notch`, `door` and `compressor`. For held horn press/release send `on:true/false`; missing `on` plays a brief pulse. The sound engine creates no AudioContext while the player is browsing a silently running map.

## Verification

- `node tools/audio/verify-junction.mjs` renders complete route-specific calls in offline Chromium and checks Web Audio speaker panning against five Red, Green, Blue and Mattapan cases. Local transcription recovered the critical words for Park Street's doors, elevator side and connecting lines. The new PA is still synthesized. This is not an ear-based equivalence test against the T.
- `node tools/audio/tests.mjs` checks 8,064 combinations of fleet/camera/speed/acceleration/curvature/tunnel/wetness, transfer and platform-side rules, 811 encoded PA cues, 4,304 base network cue references, and 308 unique full-phrase/platform variants across the bundled GTFS network.
- `node tools/audio/browser.mjs` exercises user-gesture unlock, real browser MP3 decoding, room convolution, authentic CRRC and older Red chimes, Green Line squeal/approach, stereo nearby-train pass, Blue exterior processing, Mattapan interior and mute, in a 39-second stereo render with no network.
- `python tools/audio/measure.py` measures the captured sequence for finite samples, stereo effects, differential traction/standstill energy, safe output and mute leakage. The recording is mixed at a comfortable game level, not Boston tunnel sound-pressure levels.
- `python tools/audio/measure-red-departure.py baseline.wav revised.wav` checks the same Kendall/MIT departure telemetry through the old and new audio engines, over 13.0–16.7 seconds. It measures the three strongest narrow spectral bands, broadband energy, overall RMS, and the preserved rising low motor ridge. A separate 33-second exterior trace checks the moving crossfade from 5.75 to 9.75 m/s and sustained running at 18 m/s; WAV comparisons also verify insulation of onboard and other-fleet mixes.
- `node tools/audio/verify-aperture.mjs` isolates the open-door bed from a stationary car, verifies the sound follows the listener as they turn, gets fainter when they walk away, and is sealed again when doors close. It also verifies PA on both sides of the crossing, peak headroom, pause, and offline playback. Measured differences are signal comparisons, not calibrated Boston sound-pressure or reverberation measurements.
- Two matched offline Chromium runs check stationary ambience, movement, footsteps, horn press/release, cab switch, compressor, bell, platform PA and pause. The same train passes from right to left both times. The second run removes only the platform call: the edge warning from a stationary speaker overlaps the train, so channel dominance in the combined mix is not a reliable way to test the train's direction. Before the call the two levels must agree within 0.1 dB. The test also checks the effect of the voice and the direction of motion without it. These are PCM and behavior checks, not a claim of calibrated loudspeakers or a listening panel.
- `node tools/audio/packed.mjs [qa-build-directory]` checks an **existing** QA build (default `qa/app`; create it with `node tools/build.mjs --qa`). It copies the built site and single-file edition into a temporary folder, opens each in Chromium without constructing a WebGL scene, and checks the real app's packed playback against source checksums. It verifies no eager map downloads, exactly one successful request per hosted pack (plus recovery from a deliberately failed PCC request), no audio HTTP requests in the single-file player, and nonzero native PCM both from the expected selected source and at the player's final output. JSON results go to stdout. External live-feed calls are intercepted without going on the network.
- An independent locally run **Whisper base.en** check sampled speech on place names, door sides, train destinations, and transfers. It prompted corrections to local name cues including Alewife, Quincy, Magoun, Wollaston and Waban. ASR is not a substitute for a rider's pronunciation check; it can spell correctly pronounced homophones differently. The state’s [MassDOT pronunciation appendix](https://www.mass.gov/doc/mts-appendices/download#page=53) and [Waban Improvement Society history](https://www.wabanimprovement.org/oldsite/waban%20early%20days/History%20and%20Tradition%20of%20Waban.htm) informed local names.

### Headphone audition

Run `python3 tools/audio/audition.py` after `npm ci` with Chromium, FFmpeg and ffprobe available. The 42-second stereo MP3 uses the unmodified game audio engine with test inputs: an approaching Orange Line train at North Station, its doors and onboard announcements, then a cut at 0:28 to the Green Line curve at Boylston. This is synthesized gameplay with credited field layers, not a field recording or a claim that one train runs between those stations. The MP3 comment includes recording attributions. The test also emits a WAV and cue timing report under `qa/audio/`.

### Sample-locked montage audio

Use `node tools/audio/from-trace.mjs input.json output.wav` to render the same engine from per-frame visual telemetry. Format: `{fps:24,frames:[{route,variant,station,view,door,doorCommand,side,speed,acceleration,curve,tunnel,wet,nearby,trainId,section,events:[],controls:[]}]}`. Frame time comes from index / fps. Add each PA event to the frame where it occurs, not every subsequent frame.

The CLI suspends Chromium's offline renderer at frame boundaries, feeds the production state and PA methods, and resumes it to the next boundary. Web Audio automation stays locked to within one 128-sample quantum (2.667 ms at 48 kHz). Intrinsic in-engine sound offsets like the PA speaker lead remain in place. Output is stereo 24-bit PCM at 48 kHz; sample count is the nearest integer to `frames.length / fps * 48000`. JSON on stdout reports actual timing, PA acceptance, frame and sample counts, SHA-256 hashes for the exact files, and whether global peak attenuation was applied. The browser is offline throughout. No microphone or real-time recorder is used.

`node tools/audio/verify-trace.mjs` exercises the CLI with a 15-second generated trace. Set `CHROMIUM` if your Chromium executable is not at a standard path.

For a very short dwell, the next-stop announcement can be triggered before
the recorded destination has finished playing. The PA mixer now grants the
current boarding or arrival cue up to 1.65 seconds to finish, only on the
same line and for the same destination. A train change, mute, different
destination or platform announcement cancels it instead of queuing stale
information. Reproduction: the Park Street B boarding event at frame 44
and Boylston departure at frame 109 of a 24 fps capture overlap by a
fraction of a second. The second announcement should start after the
final syllable of “Boston College.”

### Station walks

The stairs and fare lobbies keep actual nearby service audible through the
same platform opening just used by the player. The sound uses the currently
instantiated passing stock, reported/simulated motion, and near end of its
physical consist. Distance includes the path back to the platform, so moving
deeper into the hall lowers both level and high frequencies; turning around
moves the opening in stereo. A 45-second-old live observation cannot produce
a new moving train sound, nor can discarded or stopped stock. Ventilation and
room murmur remain separate from the fleet; footsteps switch to stone on
stairs without changing the distance-based gait clock. This is an acoustic
approximation of the compressed hall, not a measured impulse response or a
new estimate of the real train's location.

`HEADWAY_AUDIO_QA_DIR=.tmp/passage-audio node tools/audio/verify-passage.mjs`
renders the 20-second stereo fixture and its matched room-only control
offline. It checks the departure through the opening, loss up the stairs,
reacquisition of a nearby train, fade after a stale report, and mute.
