# Platform Life · work in progress

**Try it:** Open **Rides & walks → Step off at Kendall/MIT**. Turn toward the windows and look past the reflections at the history panels. Select **Walk**. If you're beside an unoccupied seat, choose **Sit**. **Stand** brings you back to the aisle. Before the train leaves, use **Step off**. The next train can have a different destination.

At **Change at Park Street**, step onto the center island. Choose **Cross for Alewife** to take Red back or **Transfers** to walk upstairs to a Green train. Compare the next trains before choosing a platform. You can turn back on the stairs and the trains won't be reset.

For a night ride, try **Esplanade after dark**. Look past the reflection at the Charles/MGH exit sign. The covered section opens onto the bridge as the train pulls away.

These tours are local simulations. To try a live interchange, start from **Live only**, choose a moving vehicle and press **Ride**. Doors open for boarding only with recent evidence that a train actually stopped at the correct platform. The simulator is not a source of travel information.

## Passenger actions

| In the game | Keyboard | What happens |
| --- | --- | --- |
| Walk / Ride | G | Stand in the aisle, or leave walking mode for the passenger camera |
| Move | WASD or arrows | Move relative to the view. Hold Shift for a brisk pace. On a touchscreen drag the thumbstick. |
| Look | Drag | Turn your head. Pinch or scroll to change the field of view. |
| Sit / Stand | Y | Move into a nearby empty seat and back to a clear aisle |
| Step off / Board train | E | Walk toward a usable doorway and cross if it's open. Drag to look independently, or walk through manually. |
| Face track | R | Face the train from the platform |
| Cross for destination | I | Cross the center island at **Park Street** (Red), **Assembly** or **Malden Center** (Orange) |
| Transfers | T | Compare arrivals and walks, then choose a boarding area. On the way, T or Esc turns back. |
| Guided walk | E / Space | Stop or resume the walk. Move manually to take over. |
| Skip to approach | Button | Jump through a long **simulated** wait. There is no skip or pause on a live platform. |

You can walk inside one car, including the joint of an articulated trolley. Sealed end doors stay closed. To change cars, step onto the platform, walk to another doorway and board there if the train is still stopped. You can follow signed paths between supported platforms. These are playable reconstructions, not a complete floor plan, accessibility guide or street map. Tracks are not walkable.

A train does not hold for you. If the doors start closing during a crossing, the avatar finishes toward the nearer safe side of the doorway. It never rides away in midair or stays coupled to a train after a completed exit. Higher steps and street stops have distinct foot paths. The seat action checks the actual seat layout, space for your head and knees, and the active car's simulated occupants. Occupancy is not a real ridership count.

See [walking and steps](player-crossing.md), [seat selection](passenger-seats.md), [crowd assets and animation](people.md), [platform signs](platform-signs.md), and [island crossings](islands.md), [transfer platforms](interchanges.md) and [walkable passages](interchange-hall.md).

## Following real service

A live stop requires a current MBTA V3 `STOPPED_AT` report on the correct child stop, direction and berth. Reports at least 45 seconds old cannot authorize a passenger transfer. The broader map can still display an older position. The service layer distinguishes a position-based estimate from a confirmed stop. Traffic continues during a platform wait, including when the browser is hidden. A stale report or lost signal does **not** create an invented train.

If a stopped train loses its signal, boarding closes. **Signal lost** identifies the last known position and the age of the report. The train can remain visible for up to two minutes from the last fix. A fresh stop can reopen the doors; a fresh departure can move the train away. A newly confirmed replacement takes priority. This does not extend the real train’s stop.

The published MBTA feed describes vehicles, not individual door leaves. Berth approach, door timing and the interval between reports are modeled. A brief stop can be missed altogether when there is no fresh stop report. Disruptions can leave a platform without an eligible next train. Use the map for an unmodeled transfer, terminal turnaround, or a separate simulation. Taking the controls creates a local copy. Pausing a live ride or changing its rate also detaches it from live service. See the [service contract](platform-service.md).

## Cab

Use **Controls** or **Z** to look down at the desk. Select the moving controls themselves. The dashboard display switches between status and upcoming stops. Drag the controller up or down where fitted. The trolley's three treadles also respond to taps. The stop display, brake needles, lamps, doors, wiper position and sounds follow the same simulation state. On narrow tall phones a second bank of larger touch targets duplicates small switches.

- **W / S** add or reduce power and apply brake. **X** coasts. **Space** latches the emergency brake; press it again after stopping to reset.
- **D** operates the appropriate doors. **[ / ]** request a specific side. The wrong side is refused; power remains unavailable during a door cycle.
- **T** selects traction or neutral. **L** cycles headlamps. **K** toggles cab light. **J** switches between automatic, continuous and parked windshield wipers.
- **B** sounds the horn or trolley bell. **N** repeats the current station announcement. **A** changes between manual and automatic operation when not on foot.

This is a game controller, **not operating instruction**. The cabs use shared playable controls and fleet-specific modeling, not a reproduction of real operating procedures, logic or safety equipment. The PCC's outer left pedal is represented by a simple latched enable switch rather than a real hold-to-run pedal. The other floor controls are center brake and right power. The game also provides duplicate dashboard switches for accessibility.

Reference studies: [MBTA Red mock-up](https://www.mbta.com/news/2018-08-14/baker-polito-administration-transportation-officials-reveal-red-line-vehicle-mock), [Blue 0700 controls](https://commons.wikimedia.org/wiki/File:MBTA_Blue_Line_0700_operator%27s_controls.jpg), [Mattapan PCC interior](https://www.railfanguides.us/ma/mattapan/IM001226.jpg), [Seashore Trolley Museum’s PCC discussion, p. 9](https://trolleymuseum.org/wp-content/uploads/sites/7/2021/04/January-March-2021-Dispatch.pdf#page=9), and [vehicle reference index](train.md#evidence). The photos were visual references, not textures.

## Photographing the ride

Press **O** or use the camera icon. On a narrow screen, hide the HUD to reveal the camera next to the restore button. Look around, zoom and tap a subject. The focus spot uses scene depth; **All sharp** returns the entire cabin to focus. Depth effects require the Balanced or High graphics path with floating-point render targets. Exposure changes in half stops.

**Save PNG** or **Enter** downloads the actual image from the render buffer, not a pre-produced image or screenshot of the controls. The shutter draws a fresh frame at the selected graphics setting’s full resolution, even if the moving preview adapted downward. This is not an enlargement. The limits are 0.79 megapixels in Performance, 1.9 in Balanced and 3.3 in High detail, subject to the window size. On desktop, hover over the shutter to see the output dimensions. The viewfinder never freezes service; the physical desk is disabled for touch-to-focus while the keyboard remains active. Close with **O** or **Esc**.

## Rebuilding the scene

- **Station:** Kendall/MIT uses a beam-and-pipe ceiling, tiled wall, burgundy strip, glazed history panels with public-domain archival material, and a worn tiled floor. The through-glass view reflects the actual opposite side of the carriage. Charles/MGH adds Esplanade wayfinding, the covered-to-daylight transition and platform details. Other stations use combinations of authored and repeated parts. [Architecture](stations.md) · [Grades](grades.md)
- **Car:** Formed seats, gasketed and recessed windows, restrained PA lettering, individual divider brackets, changing route signs, moving hand loops and detailed end walls. Blue, Orange, Red, Mattapan and Green retain 11 modeled stock profiles. The surfaces remain reconstructions, not manufacturer scans.
- **Street:** Local ground color comes from reprojected spring 2025 imagery. Vegetation and lighting use surveyed positions where available. The inventory covers 984 area tiles and all 91 outdoor station centers. This does not imply photography of every façade, exact daylight matching or unchanged street conditions. Buildings, road traffic and pedestrians are simulated. [Geography](city.md) · [Sources](credits.md)
- **Audio:** The blend includes recorded T vehicles, chimes, rail and curve sounds, with synthesized motors and brakes, platform ambience, synchronized footsteps, wipers, and offline-synthesized announcements. It is not a recording library of official MBTA announcements or a clone of an announcer. [Recordings, licenses, cue maps and sound checks](audio.md)
- **Graphics:** Performance mode favors lower-resolution, lower-density rendering and omits some lighting effects. Balanced and High add contact shading and glare on suitable WebGL 2 hardware. High adds approximations to floor reflections. The browser must support hardware acceleration for useful real-time performance in busy areas.

A peak in a half-float mirror could previously turn into a black rectangular patch over distant Blue Line cars at Aquarium. The reflection and glare shaders now reject non-finite radiance before it spreads through the blur. The optics check renders deliberate overflow and NaN tests on both grades of the photographic renderer and reads the final pixels back from WebGL.

## Reproducing the checks

Install the locked dependencies in the source tree with Node.js 24. Browser scripts accept `CHROME` or use Playwright's installed Chromium. Some specialist audio checks use `CHROMIUM` instead.

```sh
npm ci
npm run verify
npm run stations
node tools/build.mjs --qa
SEAT=1 node tools/journey-check.mjs
SEAT=1 node tools/journey-check.mjs --touch
node tools/live-journey.mjs
node tools/live-journey.mjs --island
node tools/optics-check.mjs
node tools/photo-check.mjs
node tools/photo-check.mjs --touch
node tools/audio/packed.mjs
node tools/cab-check.mjs
PATH_ID=Mattapan-_-0 STOP="Cedar Grove" node tools/cab-check.mjs --touch
node qa/transit/platform-live.mjs
```

Run `APP_URL=file://$PWD/qa/preview/Headway-Boston.html node tools/live-map-check.mjs` after a staging build to exercise the actual map in a browser. The optional network check compares the map's live-only fleet count to the reported source state. A valid empty feed should produce an empty map, not a simulated rush hour.

The live-journey checks replay controlled V3-shaped records in Chromium, not real-world events. The final command is a separate read-only public API check and its results vary. Touch emulation is not a physical handset test. Offscreen image capture tests rendering correctness and is not a hardware frame-rate benchmark.

`node tools/build.mjs --preview` produces a hook-free staging site and single-file game without replacing an earlier release. Run `node tools/serve.mjs --preview` for that site. Use `npm run build` instead to replace your local distribution. No connection is needed for the offline timetable, 3D scenery or sound.
