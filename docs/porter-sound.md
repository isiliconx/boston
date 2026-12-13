# Porter’s escalator sound

Porter’s long incline is not another train sound. Each escalator has a low,
continuous rolling sound that follows its shaft. Two small, separate taps
are localized to the end plates as the treads go into and out of sight.
The upper drive head is more audible at the fare mezzanine. At the other end
it leaves only a slight low rumble transmitted along the inclined frame.
The existing station room acoustics supply reflections.

The machinery has a stable pitch while the passenger stands on the same tread.
Turning the camera moves the staircase and its landings across the stereo
field. The soft tread clatter is independent of footfalls and is not restarted
when the rider steps on, pauses or leaves the moving tread. Near the landings
the clatter uses the renderer’s existing tread period, and the initial phase
comes from the same local clock. Normal-speed audio continues smoothly across
uneven render frames. It is not an assertion of sustained phase lock to a
paused or fast-forwarded view.

The implementation uses three locally synthesized mono loops at 16 kHz,
750 KiB of decoded sample memory, allocated upon approaching Porter’s
modeled shaft. No added media downloads or permanent voices outside the
station. The machinery fades as the player moves out of range, respects game
mute, and is disconnected when leaving the ride. It backs off while an
announcement is playing; it does not trigger conversations or speech.

## Basis and limits

- [Cambridge Fire Department’s Porter station exercise](https://www.cambridgema.gov/news/detail?path=%2Fsitecore%2Fcontent%2Fhome%2Fcfd%2Fnews%2F2025%2F08%2Fmbtaportertrainingexerciseaug7%2C2025)
  describes the unusually long escalator to the ticket mezzanine. The three
  modeled belts follow the official directed Porter pathways used by the
  station visit. Ninety seconds per belt is the simulation’s setting.
- [Otis’ commercial escalator component diagram](https://www.otis.com/documents/256045/35445641/Brochure%2BCommercial%2Bescalators%2B2015.pdf/cf8cde9f-1dbd-a349-0fc9-06008b8f72f0?t=1596805764490#page=5)
  informs the separation into drive machinery, track and rollers, and comb
  plates. It does not identify the make or service state of the Porter
  machinery. The mix is a procedural reconstruction, not a field recording
  or a claim about the sound of any specific real escalator.

## Reproduction

- `node --test test/porter-sound.test.js test/passage-acoustics.test.js`
  verifies lane positions, direction, source distance, tread period,
  continuous and transient layers, and sound graph lifetimes.
- `HEADWAY_AUDIO_QA_DIR=.tmp/porter-audio node tools/audio/verify-porter.mjs`
  compares the production Web Audio mix with and without the machinery on an
  isolated Chromium rendering. The fixture uses the in-game Porter shaft
  and extends the corridor only for its out-of-range control.
- `HEADWAY_AUDIO_QA_DIR=.tmp/porter-audio node tools/audio/verify-porter-realtime.mjs`
  uses a live Chromium AudioContext and meters the production output between
  irregular renderer updates, after a user gesture, with no remote audio or
  microphone.
- `APP_URL=/path/to/qa/app/Headway-Boston.html node tools/audio/verify-porter-world.mjs`
  checks the Porter model and the `World` acoustic feed during both directions
  of the ride. It uses the QA build and programmatic ride timing; it does not
  change the published app.
