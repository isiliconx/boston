# Harvard: two tracks, two levels

Harvard does not have a conventional center island or two platforms at the
same height. The **Alewife** track and platform are upstairs. The
**Ashmont/Braintree** track and platform are downstairs, toward Central and
Kendall/MIT. The two tracks are offset, not directly above one another.

The station has two different paid-side routes:

- The **main Harvard Square fare lobby** is between the two platform levels.
  Looking from that lobby toward the trains, the right-hand ramp climbs to
  Alewife and the left-hand ramp descends toward Ashmont/Braintree.
- On the **Church Street / Harvard Yard** side, stairs join the two platforms.
  A separate flight between the Alewife platform and the Church Street lobby
  continues up from there. The path touching the main lobby is independent.

The northbound and southbound boarding spaces share dark running-bond
pavers with pale inlaid bands. A wide yellow tactile edge marks the track.
The upper deck has a dense row of recessed rectangular lights, smooth
rounded concrete over the track and a mostly uninterrupted cream tile wall.
The lower deck has a low soffit over the track next to a taller platform
aisle, stainless-clad cylinders, pendants and cross-aisle metal plenums.
The gloss, charcoal and gray tile, red banding, paving orientation and
place signs are built into the model, not projected from a photo. The two
ramps use a shared ceiling, independent sloped floors, a curving tiled divider,
cream square tile, stainless rails and the same family of paving.
The printed graphics are original abstractions. No reference picture is
embedded in the player.

## Measurements and limits

The [official MBTA GTFS documentation](https://github.com/mbta/gtfs-documentation/blob/master/reference/gtfs.md)
defines pathways and levels. The app’s bundled Winter 2027 feed identifies:

| Pathway | Meaning |
| --- | --- |
| `harsq-112 / 121` | main lobby ↔ lower track `70067`, 44.50 m between ramp node and fare gates, signed maximum grade −8.3% from lobby |
| `harsq-113 / 122` | main lobby ↔ upper track `70068`, 49.38 m between ramp node and fare gates, signed maximum grade +8.3% from lobby |
| `harsq-135 / 131` | 28 steps between platforms |
| `harsq-138 / 139` | 22 more steps from the upper platform to the Church Street lobby |

Signed maximum gradients describe the pedestrian routes. They are not
actual average heights and they are not the grades of the trains. The
simulator reconstructs a **4.788 m** upper/lower split using 28 risers at
171 mm each. Across the boarding areas both tracks are level in the model.
The upper height is tied to the existing Harvard rail profile and the lower
height is fit to it. Across both branches the separately mapped horizontal
track axes remain about **5.9–6.2 m apart** over the platform span. The
existing fitted rail profile connects each level to the adjoining tunnels.
The train-profile test checks grade and clearance across that transition.

Walkway lengths anchor the reconstruction, but exact turn-by-turn
coordinates, absolute elevations, ceiling heights, artwork, fixture counts,
busway access and the track profile outside the station are not a survey.
The bundled GTFS point for the lower ramp foot projects near the running
track; player routing uses the adjacent deck instead. All reports and
movements are in-game, not instructions to navigate the real station.

## Reference views

- [Harvard's MBTA station page](https://www.mbta.com/stops/place-harsq)
- [U.S. DOT platform cross-section, c. 1981](https://commons.wikimedia.org/wiki/File:Cross_section_of_Harvard_station_platforms.jpg)
- [The Boston Railfan: the paired ramps, March 2021](https://commons.wikimedia.org/wiki/File:Ramps_between_platforms_at_Harvard_station_March_2021.jpg)
- [4300streetcar: both platform levels from the Church Street mezzanine, August 2024](https://commons.wikimedia.org/wiki/File:Harvard_station_platforms_from_above_August_2024.jpg)
- [IliketrainsR211T: the Alewife platform, June 2024](https://commons.wikimedia.org/wiki/File:Harvard_Northbound_MBTA_Red_Line_Platform_(1),_June_2024.jpg)
- [Jeremiah Cox: the Ashmont/Braintree platform, June 2024](https://subwaynut.com/mbta/red_line/harvard/p2.php)
