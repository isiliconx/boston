# Landings · four walks from the T

You can keep going when the street comes into view. Start with **Rides & walks → City walks**. Each card starts you aboard a simulated train as the doors open, guides you through the station, pauses at each view, and stops at the last one. Move at any time to take over.

## Where to go

| Get off at | Use this exit | Guided distance in the street¹ | What to look for |
| :--- | :--- | ---: | :--- |
| [Park Street](landmark-common.md) · Red or Green | Exit 1, Boston Common | 205 m | Walk up to Park Street Church, follow the red brick trail to the Shaw and 54th Regiment Memorial, then look across Beacon Street at the Massachusetts State House. |
| [State](landmark-state.md) · Orange or Blue | Exit 1, Devonshire Street | 57 m | Look back at the station door set in the Old State House, then round the end of the building for the Declaration balcony and the Boston Massacre marker. Cross for a view of the lion and unicorn. |
| [Copley](landmark-copley.md) · Green **inbound** | Boylston Street at Boston Public Library | 321 m | See the library steps, cross Dartmouth Street, walk the plaza and raised grove beside the lawn, and pass the restored fountain on the way to Trinity Church. |
| [Aquarium](landmark-wharf.md) · Blue | Waterfront and New England Aquarium | 351 m | Turn past the Marriott. Look across to Central Wharf, then keep going past Chart House and Custom House Block to the compass rose. |

¹ Rounded plan lengths of the outward in-game paths between the door and the final view. Stairways, getting from the train to the street door, side paths and returns are extra. These distances are not walking directions for Boston.

The map also accepts searches like **Trinity Church**, **Shaw Memorial** and **Chart House**. Select the matching station. Its picture starts a guided trip. To choose your own platform use **Explore on foot** and look for **City walk** in the platform list. If you are already on a train, step off and follow a signed opening. At the marked gate, walk forward through its center or choose **Go outside**.

## Take control

| Control | On a city walk |
| :--- | :--- |
| WASD / thumbstick | Take over. Walk the connected sidewalks, crossings, paths and viewpoints. Drag to turn around. Hold Shift for a brisk walk. |
| E / Space | Pause the guide or have it walk you to the next view. After taking over, **Next sight** advances one stop at a time. At the last one, **To station** starts back. |
| T / Esc | Turn around. **To trains** walks you back to the same station through the same entrance. You can also walk back on your own. |
| R / E on the platform | Face the track / board a stopped train at an open door. Check the destination before boarding. |

The city guide never moves you to a new position by a cut or a load screen. It steers across the same graph that constrains a walking player. Door glass swings aside, the stair pitch changes at landings and the mix opens to the street. Look behind you. A train that leaves while you are exploring won't be waiting on your return. No real fare is charged. In simulated service you can shorten a long wait for another train on the platform.

## Take a photograph

Open the viewfinder with **O** or the camera icon. The automatic walk holds its position, but daylight, animation and service keep advancing. **24**, **35**, **50** and **85 mm** set a rectilinear angle based on a 24 mm short edge. A 3:2 screen at 24 mm reproduces the reference field; other screens keep their full aspect ratio. Drag, adjust exposure, then choose **Save PNG** or **Enter**. **Free** returns to your ordinary zoom. Close the camera to release the guide. Walk manually to take control instead.

The PNG is drawn at the game's full capture size, not a screenshot of the app controls. Its filename includes a district or reached viewpoint and, when selected, the rounded focal setting. The shutter is local and uploads nothing.

## How the station meets the street

Only four doors have both a checked return connection and a modeled exterior in this build. The [MBTA pathways](https://www.mbta.com/developers/gtfs) are read separately for the [platform-to-gate route](station-visits.md) and the part **beyond** fare control. An ordinary transfer or exit-only path cannot turn into a street link just because it is nearby. A count mismatch disables the extension.

| Portal | Eligible directional stop IDs | Stairs after fare control |
| :--- | :--- | ---: |
| `door-pktrm-tremontw` | 70075, 70076, 70196–70200 | 38 |
| `door-state-devonshire` | 70022, 70023, 70041, 70042 | None |
| `door-coecl-bpl` | 70154 | 44 |
| `door-aqucl-atlantic` | 70043, 70044 | 61 |

The dimensions of a riser, division into flights, corridor bends, exterior finishes, precise grade at the curb and how the gate moves are artistic reconstructions. Counts are not a complete building survey. Copley’s outbound platform is separate. There is no invented passage across those tracks.

### From references to geometry

* **Common.** [Park Street's September 2017 main entrance](https://commons.wikimedia.org/wiki/File:Westbound_headhouse_at_Park_Street_station,_September_2017.jpg) informed the granite piers, glass and colored band. [Walking footage from 2017](https://commons.wikimedia.org/wiki/File:Walking_through_the_crowd_in_Boston_8_19_17.webm) provided moving references for shade, lamps, and sightlines, not an estimate of ordinary foot traffic.
* **State.** Compare the [Devonshire door, March 2025](https://commons.wikimedia.org/wiki/File:MBTA_State_station_Old_State_House_entrance_March_2025.jpg) with the [National Park Service tour](https://www.nps.gov/media/video/view.htm?id=A3CC9DCE-51B9-4988-A596-4D8BEAD636D8) of the east gable and balcony. The brick building is the station entrance, not a freestanding attraction beside another station kiosk.
* **Copley.** [Inside the turn](https://commons.wikimedia.org/wiki/File:Stairs_in_Copley_station_inbound_headhouse,_March_2022.JPG), [outside the canopy](https://commons.wikimedia.org/wiki/File:Copley_station_inbound_headhouse,_December_2014.JPG) and [OUT lettering](https://commons.wikimedia.org/wiki/File:OUT_lettering_at_Copley_inbound_headhouse,_March_2022.JPG) informed the stair bend, tile, cast-iron details and shelter. The [completed park](https://www.sasaki.com/voices/building-the-future-of-copley-square/) and [August 2026 street-level view](https://commons.wikimedia.org/wiki/File:Copley_Square_Park_August_2026_1.jpg) supersede older images of the former lawn. The Dartmouth viewpoint uses the latter camera location; the playable field of view depends on the screen.
* **Waterfront.** [The 2019 landing](https://commons.wikimedia.org/wiki/File:Long_Wharf_headhouse_at_Aquarium_station,_July_2019.JPG) and [the aerial geometry](https://commons.wikimedia.org/wiki/File:Aerial_view_of_east_headhouses_at_Aquarium_station,_March_2016.jpg) show the sloped glazed roof, brick spine and the orientation of the opening.

The individual district notes linked above cover plans, maps, street-level video, monument studies, illumination and approximations. Reference photographs and film frames are not included in the game. The four new selection pictures are model renders. The game reuses its [geographic context](city.md), sky and people assets. New street effects are described in the [audio notes](audio.md#walkable-landmarks).

## Scope

These are outdoor reconstructions along selected paths, not an open-world city, enterable historical buildings, or an accessibility guide. Traffic, bystanders, harbor activity and lighting are modeled. Live train reports, when available in an ordinary ride, do not supply street activity or door positions. Guided cards use simulated service in August light, not today’s local time or weather. Gate and street conditions do not reflect closures. Some distant windows and massing repeat. The lower detail settings reduce the number of pedestrians and façade details.

## Reproduce a walk

After installing the locked dependencies, build an instrumented local copy:

```sh
node tools/build.mjs --qa
node tools/landmark-walk.mjs state --board
node tools/landmark-walk.mjs common --manual --quick
node tools/landmark-walk.mjs copley --touch --quick --photo
node tools/landmark-walk.mjs wharf --quick
```

The browser runner uses Playwright Chromium. Set `CHROME` to a local Chrome executable if needed. It advances the real journey in 1/30-second steps and renders checkpoints. It does not write the rider's position. **--board** continues on the platform until a later train opens its doors and tries to board it. **--manual** interrupts the guide with W, then uses E at each stop. **--photo** tests four focal settings and checks a real PNG download. **--touch** uses a phone-sized emulated screen, not a performance test on a physical handset. The source distribution also contains `tools/landmark-study.mjs` for independent architectural viewpoints. An instrumented copy is never shipped as the playable build.
