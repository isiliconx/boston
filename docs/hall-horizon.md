# Porter, the Northwest Extension and glazed entrances

## The long way up

Select **Rides & walks → Ride Porter’s escalator**. You start on a simulated Red Line train, walk through the open doors and follow the platform route to the moving steps. Drag to look into the other lanes. The blue and cream folds overhead carry a locomotive. Look down at the metal strip *between* the moving rubber rails to find a few small bronze gloves. Listen for the drive getting louder near the top. At the gate, choose **Ride down** or **Take stairs**. The original train does not wait.

You can also enter **Porter** from the map or a passing train, step off, and choose **T → Explore exits**. Choose **Fare lobby** for the stairs or **Escalator to fare lobby** for the ride. If you go up on foot you can still ride down. The deeper Alewife-bound platform has an additional 22 steps before the long climb.

While moving on a belt, **T** or **Esc** schedules a turn **at the landing**, and **E** or **Space** schedules a pause there. Use the same key again to cancel. Selecting the other action replaces the first one. You may look around, but steering into the next lane, walking through a divider, freezing the belt and reversing the escalator are not available. A passenger can only join at a landing. That rule belongs to the simulator, not a set of instructions for using real equipment.

### Recorded and modeled

The [MBTA GTFS feed](https://www.mbta.com/developers/gtfs) used for the [station graph](station-visits.md) includes these records in `pathways.txt`:

| Path | Record | In the scene |
| --- | --- | --- |
| `portr-041` / `portr-040` | +117 / −117 risers | Fixed stair, including intermediate landing slabs |
| `portr-130` | 510, up, 90 s | Player’s ascending run |
| `portr-131` | 511, up, 90 s | Adjacent ascending run, used by commuters |
| `portr-132` | 509, down, 90 s | Descending run |
| `portr-114` | Paid to unpaid | Stop on the paid side |

Down at the tracks, Porter's southbound boarding deck is above the
Alewife deck, the reverse of Harvard's arrangement. The modeled split is
3.762 m from the 22-riser GTFS connection. The barrel lining, weathered
panel joints, clay-gray floor squares, and curved industrial lamps take
their character from [Hutima's upper platform photo](https://commons.wikimedia.org/wiki/File:MBTA_Porter_Station,_Upper_Platform_Train_2,_August_2021.jpg)
and [4300streetcar's outbound view](https://commons.wikimedia.org/wiki/File:Porter_Station_outbound_platform_south_end_Mar_2025_1.jpg).
A [view of the lower end of the long stairs](https://commons.wikimedia.org/wiki/File:Bottom_of_the_long_stairway_at_Porter_station_September_2026.jpg)
shows the upper deck's tiled lobby. These photos are references, not player
textures. The old glassed-in view-only stairs don't duplicate a playable
platform opening. [How the rail elevations are modeled](grades.md#stacked-red-line-platforms)

The 90 seconds are **on the long belt**, not a prediction of the whole walk. They are simulation time. The lanes are our reconstruction, not a report of current escalator availability, speed, maintenance, accessibility, swapping directions or elevator status. This option is a local substitution for one stair flight on each of the two paired visit routes, **not** another route in the 348-walk inventory. The additional 22 steps aren't replaced.

We use 17.1 cm rise and 29.2 cm stair run here. The level entry and exit, curved transitions, number of treads, aluminum skirts and handrail clearances are estimates, not surveyed dimensions. Each of three loops shows 109 tread centers. A visitor steps onto the next free **phase**, not the seam between two treads. The eye and the 327 rendered treads use the same shaft clock, pitch and height curve. Being carried doesn't increase walking distance or trigger footsteps. Other riders use their own steps and finish at a landing rather than teleporting back to the bottom. They are scene characters, not evidence of entries or exits.

At Balanced or High, the metal has a local reflection model for the passing stair noses and the opposite rail. This inexpensive approximation does not show a second image of every passenger or trace rays through the whole station. The [sound of the machinery](porter-sound.md) is generated, not a field recording.

### Reference notebook

The [September 2026 staircase photograph](https://commons.wikimedia.org/wiki/File%3APorter_station_stairs_and_escalators_September_2026.jpg) shows the black vertical ribs, the low tiled parapet, the repeated yellow lines and the three straight escalators beside a broken flight of stairs. [SAH Archipedia’s station account](https://sah-archipedia.org/buildings/MA-02-017-0003) identifies the rail motif and the lower outbound platform. [Mags Harries’ account of *Glove Cycle*](https://www.magsharries.com/glove-cycle-pa) describes how the installation moves between the entrances and trains. The graphic, little cast shapes and their positions in the game are original interpretations, not scans or photographs of the installation.

| Site | Reference and observation | In the model |
| --- | --- | --- |
| Alewife | [West mezzanine](https://commons.wikimedia.org/wiki/File%3AAlewife_platform_from_west_mezzanine_%282%29%2C_November_2019.jpg), [older turnstile view](https://commons.wikimedia.org/wiki/File%3ATurnstiles_in_Alewife_station%2C_August_2005.jpg) | Deeper, broad concrete bays and heavier suspended strips. |
| Davis | [Fare gates](https://commons.wikimedia.org/wiki/File%3AFaregates_at_Davis_station%2C_December_2018.JPG), [mezzanine](https://commons.wikimedia.org/wiki/File%3ADavis_station_from_mezzanine_March_2021.jpg) and [station walk](https://milesintransit.com/2015/01/24/davis/) | Lower, cooler grid, red-brown staggered floor, smaller recessed fixtures. |
| Porter | [Fare mezzanine](https://commons.wikimedia.org/wiki/File%3APorter_station_fare_mezzanine_September_2026.jpg), [ceiling and approach](https://commons.wikimedia.org/wiki/File%3APorter_station_mezzanine_November_2026_1.jpg) | Concrete forms, wide light well, rectangular brick-colored tiles with variation and the flag above the fare line. |
| Charles/MGH | [Station photographs](https://milesintransit.com/2014/12/09/charlesmg/) | Oblique metal framing, glazed return panels, gray slab floor and higher crossing members. |
| Ashmont | [North lobby](https://commons.wikimedia.org/wiki/File%3ANorth_fare_lobby_of_Ashmont_station%2C_September_2026.jpg) | Deep daylight section and angular roof structure for the paid Red entrance. The Mattapan public walk remains ungated. |
| Assembly | [Gate photograph](https://commons.wikimedia.org/wiki/File:MBTA_Assembly_station_faregates_May_2026.jpg) and [station context](https://www.chelseascorner.org/index.php/2023/03/20/assembly-orange-line/) | Higher steel and glass envelope, mullion strips and transverse bracing. |
| Wollaston | [Walkthrough](https://milesintransit.com/2019/08/16/wollaston-2/) | The fare hall is under the rail structure. Its pale ceiling and terrazzo do not open onto a fictional city window. |
| Prudential | [Station walk](https://milesintransit.com/2014/01/22/prudentia/) | Enclosed connection to the center, low ceiling, red stripe, panels and scuffed floor. No street-level panorama behind the gates. |

Photos are visual guides. No source photographs or footage are included. Signs, dimensions and visible surroundings are interpretations. These studies do not recreate every side corridor or every separate architectural era.

## Tests

```sh
node --test test/hall-families.test.js test/fare-banks.test.js test/porter-*.test.js
node tools/build.mjs --qa
node tools/porter-tour.mjs --touch
PATH_ID=Red-3-0 STOP=Porter node tools/visit-check.mjs --escalator
PATH_ID=Red-3-1 STOP=Porter node tools/visit-check.mjs --touch --escalator
```

The scene tests cast rays at actual Three.js meshes, including beneath a moving passenger. Browser checks cover the scenic card, manual exit selection, a queued turn and cancellation, the return to the correct platform and boarding a later train.
