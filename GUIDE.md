# Headway · Boston

**[Play the published build](https://isiliconx.github.io/boston/)** · In active development

To explore without waiting for a particular train, search for a station and choose **Explore on foot**. Pick a direction. A local, simulated train opens its doors there and you start stepping off. All 124 locations have platform starts. Look for the signs. Walk through an opening, or tap it or the sign for a guided walk. **T** opens a list if you want to compare arrivals or look for another way out.

**Try North Station → Orange Line toward Forest Hills.** Walk across the lower platform toward the Green Line for Copley. At **Kenmore**, try a C or D train and walk over to the B side. At **Park Street**, follow the stairs up from Red to Green. Watch the signs: you can select a destination by tapping its name when paths share a flight. [Four walks to try](docs/open-platforms.md)

**Try Rides & walks → Copley Square.** Follow the Green Line signs toward the library, climb the last right turn and step into daylight beneath the glass canopy. At Dartmouth Street, look across the plaza toward Trinity Church. Try **Old State House** for a shorter walk, **Boston Common** for a climb or **Long Wharf** for the harbor.

**Walk on your own.** Move with **WASD** or the stick. This stops the guide, not the trains. Drag to look. The small arrow points along the route. **E** or **Auto-walk** guides you to the next view. **Next sight** continues. Press **T** or choose **To trains** to retrace a route to the platform. Check the train’s destination and press **E** beside an open door. [Where to get off, which exits to use and how the walks were made](docs/landmark-walks.md)

**Take a street photo.** Press **O** or tap the camera. The guide holds your place; the street and the trains keep moving. Select **24**, **35**, **50** or **85 mm**, or pinch or scroll to frame the scene. Drag to look, change exposure, then **Save PNG** or **Enter**. The download contains only the game view, with a local filename based on the sight. Close the camera to continue.

**Try Rides & walks → Walk through Harvard.** Leave the Alewife train, walk down to the fare lobby, turn around the end of the divider and take the lower ramp to the other platform. Look up from the lobby: the ramp on your right heads up toward Alewife; the one on your left heads down for Central and Kendall/MIT. [How the passage works](docs/throughway.md)

**Try Bowdoin → Wonderland.** Look for the short platform and a lit green door button. Walk up, press **E** or tap **Open door**. One pair opens, not the whole train. If you see **No boarding**, follow the arrow to the first four cars. The clock does not stop. Try [Ashmont, Heath Street or Union Square](docs/terminal-tracks.md) for different kinds of turnback.

**Try Milton → Mattapan.** Walk toward the front of the orange trolley. Beyond the ordinary platform you can climb the metal boarding ramp and turn back for a view down the tracks. At Ashmont look for the parked boarding lift instead. You can’t operate the lift or deploy a bridge plate in this build.

**Try Rides & walks → Ride Porter’s escalator.** You step off the train, walk to the long run and ride up. Look around as another rider passes in the opposite direction. At the gates choose **Ride down** or **Take stairs**. While on the belt, **T** or **Esc** queues a turn at the next landing, and **E** or **Space** queues a pause there. Press again to cancel. You cannot stop or reverse the moving staircase. [Porter notes](docs/hall-horizon.md)

**Try Park Street → Exit 1.** The approach to Boston Common goes up 26 steps from the center island. Use **WASD** or the thumbstick to move yourself, or let the guide handle the stairs. At the marked gate keep walking straight or choose **Go outside**, then climb the last 38 steps to the Common. No fare is charged. Other station visits still turn around at the gate unless a city walk is signed. [Walk coverage and station interiors](docs/visit-halls.md)

Start **Rides & walks → Change at Park Street** for a transfer. Use **E** to step onto the Red Line center island. Walk across the island to go the other direction, or follow the green signs upstairs. **I** guides you across. On touchscreens use **Step off**, then walk or tap a sign. The train keeps going. Use **T** or **Transfers** to compare the walk with the next departure.

If you picked a sign or a listed connection, the guide starts walking to the new platform. Move with WASD or the thumbstick to take over. Use **E** or **Space** to pause or resume the guided walk, and **T** or **Esc** to turn back. These controls do not stop the trains. On arrival, check the train's destination and board at an open door with **E**. On Park Street's outer Red platforms there is no walk across the tracks: go up to Green first, then choose Red in the opposite direction.

To move through a train yourself, start **Rides & walks → Step off at Kendall/MIT**. Select **Walk** and drag to look around. Walk up to an empty cushion, tap **Sit** and then **Stand**, or use **Step off** at an open door. You can walk along the platform and board the next train. Assembly and Malden Center on Orange also have an island crossing. See [Platform Life](docs/platform-life.md) for the full sequence and limits.

Try **Last light on the Charles** for a sunset crossing or **Back Bay through the glass** for a passenger's view of the city across the river.

For a night ride, try **Rides & walks → Esplanade after dark**. Face the side window at Charles/MGH. Press **O** to frame the station sign or capture the bridge as you leave.

The fastest way to explore is **Rides & walks → Across the Charles**. The Red Line emerges into daylight on the Longfellow Bridge. Drag around the train, switch to the cab, or listen from the first car. For the tight Green Line turn, choose **The Boylston curve** and use headphones.

## Play

- **Standalone:** save **Headway-Boston.html** to your computer and open it in a current browser, not a document preview. All 3D scenery, motion, timetables and sounds are inside. Internet access is only needed for live services and optional real weather.
- **Static site:** extract the static ZIP and serve its contents from the same web origin. The relative URL structure must be preserved. For example, in the extracted folder run `python3 -m http.server 4173 --bind 127.0.0.1` and open [localhost:4173](http://127.0.0.1:4173/). Do not just double-click the multi-file build's index.html.
- **Editable source:** install Node.js 24 and run `npm start` in this directory. The first run uses npm to install the locked dependencies. The launcher builds both outputs, then serves the site on [localhost:4173](http://127.0.0.1:4173/). Ctrl+C stops the server. No API token or paid service is needed.
- Enable hardware acceleration and WebGL 2. Start with **Balanced** on desktop, **Performance** on a phone. Use **High detail** with a capable GPU. A software-only renderer is much slower. The map still works without WebGL 2.

## Map and traffic

Search by station, line, destination or car number. Select a train and use the crosshair to follow it; pan to release. Search also lists the **18 principal directions**. Click a station to pick a destination. A free run can choose the vehicle family where multiple types are available.

**Automatic** requests vehicle positions from the [MBTA V3 API](https://api-v3.mbta.com/docs/swagger/index.html). If nothing recent can be matched, a clearly labeled weekday simulation starts instead. **Live only** never invents service. Select **Timetable** to change the simulated clock. The feed can be sparse at night, inaccessible in a restricted browser, or rate-limited. A recent selection is preserved if the feed connects while you browse a simulated train. The transit source menu lets you switch explicitly.

A **load indicator** is separate from the position source. **Live · MBTA** means the reported cars have recent usable crowding; **Partly live** means a mix of reported and estimated loads. **Typical · MBTA** uses published Fall 2025 rail demand; **Modeled** is a fallback, including Mattapan's approximate split from weekday station counts. Occupancy readings expire after 45 seconds. The game estimates how many people leave and board; passengers represent a sample, not a head count. [What is known for each train](docs/crowding.md)

Vehicle positions are refreshed about every 15 seconds while visible. Bad, obviously off-route, non-revenue, ambiguous and more-than-two-minute-old reports are discarded. The map smooths between observations. Cab speed, braking and door positions are modeled, not coming from train telemetry. Driving, pausing or changing playback speed creates a separate local run. Return to the map to rejoin live service. A live passenger transfer is stricter than the map: only a matching stop report less than 45 seconds old authorizes it. The API does not give the exact door state. If a stopped train loses its signal, the platform shows its last position and report age with boarding closed. The model can disappear after two minutes without a new report. If reports stop completely, you may wait indefinitely. Switch to a simulated journey on the map for a predictable wait. Current and upcoming notices are informational, not an automatic simulation of construction reroutes.

In **Settings**, change the weather, set the light with the time slider, accelerate the solar cycle, or choose **Use Boston weather & time** to fetch the latest available [Logan Airport observation](https://api.weather.gov/stations/KBOS/observations/latest). The weather preset models conditions; it is not a complete radar scene. The live-ride clock defaults to Boston time; timetable scenes use a separate light setting. Captions are optional station and door-side cues, not a transcript.

## Controls

| Key | Action |
| --- | --- |
| Drag / wheel or pinch | Look around / zoom. Double-click to reset the view. |
| 1 / 2 / 3 / 4, C | Cab / Passenger / Exterior / Trackside, or cycle cameras |
| V | Change window side or face forward |
| G | Walk in the aisle; press again inside to return to the regular passenger camera |
| WASD / arrows, Shift | Walk relative to the camera; hold Shift for a quicker pace. Use the thumbstick on touchscreens. |
| Y | Sit in a vacant nearby seat, or stand up |
| E | Step off or board at an open door. You can also walk through manually. |
| R / I | Face the train / change sides of a supported island |
| T | On a platform, choose a connection or an exit walk. During a walk, turn back. |
| E or Space | During a transfer or exit visit, pause or resume guidance. At a marked city gate, go outside. At a viewpoint, continue. At other gates, start back. |
| Q / E | Shift exterior focus, or move the fixed passenger view when not at open doors |
| A | Alternate between automatic riding and manual driving |
| W / S, ↑ / ↓ | Add power or brake by one notch |
| X, Space | Coast / emergency brake. Use Space again when stopped to reset. |
| D, [ / ] | Open or close doors; choose left or right explicitly |
| Z | Inspect the cab. Click or tap controls, or drag the main handle where fitted. |
| B / N / T | Horn or bell / repeat announcement / traction or neutral |
| L / K / J | Headlamps / cab lamp / automatic, on or parked wipers |
| P / M / H / F | Pause (except live platform) / sound / hide HUD / fullscreen |
| O / Enter | Open the viewfinder / save the current frame as PNG |
| Esc | Close the viewfinder, dismiss a panel or return to the map |

**Photograph your ride:** use the camera icon (on narrow screens, hide the HUD first), or press **O**. Drag to look and pinch or scroll to zoom. In Balanced and High on supported devices, tap the scene to focus on a surface or choose **All sharp**. The + and − controls adjust exposure in half stops. **Save PNG** exports the actual WebGL frame without overlays, at the current rendering resolution. The image stays on your device. The viewfinder doesn't pause service. If you're driving, use the keyboard or close the viewfinder to operate the desk.
| / | Search the map |

**First drive:** select Kendall/MIT, choose Braintree, and press Drive. Let the doors finish opening; press D to close them. When the interlock clears, press W to start. The number next to your speed is a modeled speed advisory. Use the brake-distance estimate, stop at the station mark and open the doors. A hands the controls back to the automatic driver. The buttons work without a keyboard.

## What is real and what is reconstructed

- **Coverage:** 124 distinct parent station IDs; Red to Ashmont and Braintree, Orange, Blue, Green B/C/D/E including Union Square and Medford/Tufts, and the Mattapan Trolley, in both directions. The snapshot includes 42 directional service patterns and 35,008 scheduled trips. The standard map and practice routes are not a list of today's open stations. In particular, Symphony is modeled for exploration although the captured scheduled through services bypass it.
- **Street walks:** [Four public exits](docs/landmark-walks.md) lead outdoors. The scenery, foot traffic and sound are modeled. There are no enterable museums, shops or churches.
- **Walking:** 348 reversible [exit walks](docs/station-visits.md) at 80 stations. The station data specifies the paths and stair counts. Turns, distances and structures are reconstructed, as are the [views outside](docs/fare-outlook.md). Other locations, including simple curb stops, do not gain imaginary lobbies.
- **Track scale:** meter-scale motion over MBTA trip shapes refined with OpenStreetMap rail centerlines, MassGIS infrastructure types and terrain. Grades, station marks, vertical profiles, additional tracks, turnouts, tunnel construction, and signals are estimates. There is no exact yard or interlocking model.
- **Fleet:** modern and legacy Red 01500–01900 family profiles, Orange 1400, Siemens Blue 0700, Green Types 7, 8 and 9, and the Mattapan PCC. Published vehicle labels inform the choice when available. The selected consist, mixed classes and car numbers are best-effort interpretations. Historical choices are for practice, not evidence that each vehicle is currently in service.
- **Scenery:** geographically located footprints and streets, targeted station models and original repeated construction systems. PBR surfaces, reflected skylines, generated furniture and riders are game assets, not photographic scans. Nearby traffic is illustrative; the simulation is not a dispatch twin or guaranteed replica of any specific trip.
- **Sound:** original recordings of trains on the T, including Green Line curve squeal and specific door signals, mixed with generated traction, braking, reverberation and non-cloned announcements. Not every signal is a recording and the PA voices are not official MBTA audio.

## Developer commands

| Command | Result |
| --- | --- |
| `node tools/build.mjs --preview` | Isolated production-style build in `qa/preview/` |
| `python3 tools/package.py --preview` | Package that isolated build as verified standalone, static and source ZIPs |
| `node tools/doorway-film.mjs --probe` | After the QA build, sample the [Kendall/MIT walk-off](docs/gallery.md#film-the-kendall-walk-off) in the real game camera and check door timing and clearance |
| `npm run build` | Writes `dist/` and `release/Headway-Boston.html` |
| `npm run preview` | Serves a previously built static release |
| `npm run verify` | Physics, stop timing, vehicles, audio, city, transit, bridge and platform checks |
| `npm run verify:platform` | Street scenes, platform geometry, crowd paths and interrupted step crossings |
| `npm run stations` | Browser geometry checks across route, station and platform variants |
| `npm run qa` | Builds a diagnostic app and exercises desktop map controls in Playwright |
| `node tools/qa.mjs mobile` | Runs phone-size map tests after the diagnostic build |
| `node tools/transfer-check.mjs` | Take a Red-to-Green trip in the diagnostic app. Also try `--island`, `--touch` or `--deck`. |
| `node tools/live-transfer.mjs` | Check live boarding against repeatable V3-shaped reports, without contacting the agency |
| `node tools/qa.mjs drive` | Exercises a drive from Kendall, a camera change and map return |
| `node tools/qa.mjs live` | Uses the real HTTP feed and optional Logan observation |
| `node tools/release-check.mjs` | Smoke-tests the production file, without debug hooks |
| `npm run film` | Renders the optional silent WebGL frames, records telemetry, mixes the matching in-engine sound, and encodes an MP4 |

Browser checks require a Chromium executable: install with `npx playwright install chromium`, or set the CHROME and CHROMIUM variables to the executable path. The optional film also needs Python 3, FFmpeg and FFprobe and can take a long time on CPU graphics. The underlying GIS and audio-generation pipelines are separate: normal builds consume the included prepared inputs.

## Attribution and technical notes

**Transit data provided by MassDOT / MBTA.** [License terms](https://www.mass.gov/doc/developers-license-agreement-11132009/download). **[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**. The corrected rail alignment database and OSM-derived attributes are available in the source archive under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The in-app **Sources** panel includes data, recording, graphics, font and library notices.

- [Transit data](docs/transit-data.md), [snapshot advisories](docs/transit-advisories.md), [geographic scenery](docs/city.md), [bridge traffic](docs/bridge-traffic.md)
- [Vehicle models](docs/train.md), [riders](docs/people.md), [stations](docs/stations.md), [recordings and PA](docs/audio.md)
- [Runtime](docs/engineering.md), [additional credits](docs/credits.md)

Independent simulation. Not affiliated with or endorsed by the MBTA, MassDOT or the data and recording contributors. Do not use this as a real-world operating guide or source of travel information.
