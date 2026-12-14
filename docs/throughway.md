# Throughway · following the signs

**Try it without the menu.** Search Park Street and choose a Red Line platform. Look for the green **B · D** sign, walk through the opening and keep going up the stairs. At the far end, the yellow tactile strip and the people waiting by the Green Line come into view before your feet reach that platform. Turn around halfway and you can look back down to the Red Line.

Use **WASD** or the walking pad and drag to look. A short tap on an entrance or its sign guides you to it. Start moving to take over. **T** is still available as a list with serving trains and destinations. There is no need to specify a destination to enter on foot. On the same island, walk across the platform; on a shared boarding area, walk along it. You cannot walk across the rails.

## Harvard Square

Choose **Rides & walks → Walk through Harvard**. The guide steps off an Alewife-bound car and takes both ramps, including the turn on the level floor before the fare gates. Walk to take over. You can also approach from either direction on your own.

- From the main fare lobby, **up** leads to Alewife. **Down** leads toward Central, Kendall/MIT and downtown. A continuous divider separates the two ramps; you have to go around the end of it.
- The two main ramps are reconstructed from the lengths in MBTA Pathways. At Church Street the two paths to the same landing differ by 28 risers (50 and 22). The resulting modeled difference is 4.788 m, using 171 mm per riser. The floor eases into both ramp ends. The side passage and the Church Street exit are distinct from this pair.
- At **Porter** the order is reversed, with Alewife below the Boston-bound platform. See [the height model](grades.md), [platforms](harvard-platforms.md) and [signed transfer stairs](interchange-stairs.md). The [MBTA Blue Book, station schematic](https://www.cambridgema.gov/~/media/files/cdd/factsandmaps/transdata/mbta_bluebook_2009.pdf#page=25) supports the order of tracks, not a surveyed vertical alignment. The split, transition curves and track grades are models.

Reference views: [Harvard ramps from the lobby](https://commons.wikimedia.org/wiki/File:Ramps_between_platforms_at_Harvard_station_March_2021.jpg) · [Harvard platform levels](https://commons.wikimedia.org/wiki/File:Harvard_station_platforms_from_above_August_2024.jpg) · [Park Street, southbound stairs](https://commons.wikimedia.org/wiki/File:Stairs_to_southbound_Red_Line_platform_from_Park_Street_station_lobby,_July_2021.jpg) · [Park Street, westbound Green Line](https://commons.wikimedia.org/wiki/File:Park_Street_Westbound_MBTA_Green_Line_Platform,_May_2024.jpg) · [Green Line to the Park sub-passage](https://commons.wikimedia.org/wiki/File:Stairs_to_Park_Street_sub-passage_from_Green_Line_side_platform,_December_2019.JPG). Public reference photographs are not applied as backdrops.

## Try a terminus

At **Bowdoin**, look for the Wonderland buttons rather than expecting every door to open. On the trolley at **Ashmont**, watch the car round the elevated loop and pass beneath its overhead wire. At **Heath Street**, the Green Line curves past the concrete ticket hut. These are modeled from track maps and station photographs. [Where the first train comes from](terminal-tracks.md) explains the difference between a timetable maneuver and a live observation.

## What is connected

The primary-service walk audit counts **605 signed openings on 181 stop/deck pairs**: 348 modeled station visits and 257 links to distinct boarding decks. These are directional in-game choices, not a count of stations or actual street entrances. A pair of destinations that share the same boarding edge can share a sign. A separate island, a Green Line branch stop or the opposite side of the same station may have different choices.

The physical mouth, printed sign, camera, tap target, floor and collision test use one record. A crossing requires movement through its open span. Looking at a sign or walking sideways past a pillar is not an enter command. The camera is transformed through the same opening in both directions, retaining the player's tilt, zoom, lateral step, stride phase and held controls. The view beyond the frame is live WebGL, not a photograph or a transition video. The renderer draws the near station and connected space separately to fit them within a browser's graphics budget.

The timetable and live service keep running. The destination has its own berth, and the visible train and waiting people are carried into the destination view. A train can leave before you arrive. The [platform motion notes](platform-motion.md) distinguish arriving vehicles from a first live report of a train already stopped. Neither a modeled approach nor a stale position gives permission to board in live mode.

**While you walk.** A doorway is a second view of the adjoining space, with the eye translated through the door frame. The renderer clips geometry behind the threshold and limits the view to its on-screen rectangle. Step to one side, turn around or change the zoom and you see a different angle into the adjoining space.

The game prepares the far platform in small sections and matches its lighting to the view after the final step. On hardware with parallel shader compilation it also prepares the near and far clothing, hair and skin shaders before you reach a walker. Below ground, the skyline waits until a train approaches daylight. A cold first ride still needs time to prepare; a busy doorway can render more slowly than an empty corridor, especially with software graphics.

**Limits.** The game fits station interiors to survey points, recorded paths, platform clearances, reference views and observed finishes. It is not a complete building survey. Individual links can share space in reality even when they use separate openings here. Most exits end at the paid-side gates or a modeled public approach. Some lift-only links have a representative stair or corridor; the decorative lifts are not operating cars. Not all curb stops have an interior. This is a simulator, not a route or accessibility guide.

## Replay checks

Run the regular unit and platform suites with `npm run verify`. Additional checks need the Playwright package and a Chromium executable (`CHROME` if not using the default):

```sh
node tools/build.mjs --qa
node tools/connected-walk.mjs
node tools/connected-walk.mjs --tap
STOP='Park Street' PATH_ID=Red-3-0 node tools/connected-walk.mjs
node tools/harvard-tour.mjs --touch
node tools/arrival-film.mjs
node tools/live-journey.mjs --island
node tools/live-transfer.mjs
```

The connected walk uses walking input, not an assigned avatar pose. Its camera check compares both sides in the same world basis. The touch test uses a phone-sized emulated browser. The live replays supply controlled reports to the player to exercise a missing signal, changing route, identity retention and stale-boarding refusal. They do not assert that a particular real train followed those exact movements.
