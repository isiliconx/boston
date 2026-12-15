# Open Platforms · 11.2.1

The simplest test is North Station. Start on the **Orange Line toward Forest Hills**, step off, and look across the lower platform for the **Green Line toward Copley**. The edge beyond the columns has its own train service. Look back while you walk. The train you left can close up and go. You do not have to open a transfer picker or walk through a vestibule to reach the other track.

## Five different walks

* **North Station:** The two lower boarding edges share an island. This is not a shortcut to Oak Grove or to the northbound Green platform upstairs.
* **Kenmore:** Walk between the C/D and B boarding edges on the same directional island. Look for the mint-colored supports and overhead signs. At the B edge, the doors and the voice now agree: right side. C/D still boards from the left.
* **Park Street:** Look down the stairs from Green or walk up from Red. The sloping handrails, tile returns, cut in the deck and first treads mark a change of level. Some destinations use the same first flight. Read the sign, tap its destination or approach the corresponding part of the landing. Turn around partway up. The view back is the actual platform, not a photograph.
* **Wellington and Copley:** You can change direction across the island at Wellington. At Copley you can see the opposite platform, but there is no internal paid crossover. Follow the street exit instead. The game does not simulate buying the return fare or walking every city block.
* **Surface transfers:** At Waban and Eliot, look down the signed, yellow-edged path for the opposite train. At Brookline Hills walk under the school, and at Mattapan follow the approach to the Ashmont trolley. The terminating service is not another outbound train. Ride it through to the end of the line, then step off. The game does not model unrestricted access across the tracks.

## What changed

There are **605 game route choices** on the 181 platform sides covered by the walking audit. The game no longer builds a separate entrance for each choice.

* 44 directions at 22 platform pairs are ordinary walks to the opposite edge of one modeled deck. The four Medford branch pairs use a new alignment fitted to mapped tracks and platforms. The two East Somerville sides have only this crossing in the audited set.
* The remaining 561 signed options (348 exits and 213 boarding connections) on 179 sides occupy 410 positions. Grouping choices by the same first physical path removes 151 duplicate placements. A shared sign still lets you pick the destination. These are game counts, not an inventory of MBTA entrances.
* Some paired tracks have independent station models that cannot simply have their edges moved together. At North Station, Kenmore, Park Street, Government Center, Haymarket, Lechmere, Ruggles and Maverick, the game joins selected edges with a stretch of open platform. It draws the two runs of track, vehicles and center section from the same eye position in a common depth buffer. This keeps the services distinct and both in view. At Government Center the Blue pair and Green pair are on **separate** levels.
* Thirty signed connections at 17 surface stops now draw the two platform areas and the connecting path in the open. The far train, people, streets and trees are staged in the destination rail frame and carried forward when you reach it. A nearby view of the city covers the background until the four closest blocks have loaded. This is separate from walking across a single island. Directional plates are legible from both ends. At Union Square, watch the track to the left while walking toward the departing platform. If a train is approaching the terminal, the same cars now continue rolling as you take the last step. [Which features are reconstructions?](surface-paths.md)
* Covered entrances now use actual stair profiles, low retaining walls and railings, ceiling or deck cuts, and visible landings instead of a repeated opaque frame. Ordinary outdoor approaches continue into open air. Some passages and wall openings really do have doors or a lintel.

## How the routes were checked

The [MBTA GTFS](https://www.mbta.com/developers/gtfs) pathways tie choices to boarding stops, directed links, stairs and gates. Geometry and color come from photographs, station project documentation and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The reference notes separate **what was observed** from **what was modeled**:

* [Red and Orange entrances](exit-red-orange.md) · [Green and Blue entrances](exit-green-blue.md) · [Level fare lobbies](rear-lobbies.md)
* [Island connections](level-decks.md) · [Additional heavy rail pairs](heavy-islands.md) · [Medford branch](medford-alignment.md)
* [Surface platform evidence, including the Riverside branch and Mattapan](surface-paths.md)

The evidence is not a claim that every feature pictured is simulated. The station graph does not record every wall, stair width, surface crossing or sightline. Local joins, stairs, passage shapes, elevations and some open-air paths are reconstructions. A mapped crossing is not permission to walk anywhere across the rails. More distant station details can simplify as you look through a stairway. Live data concerns train service, not current exit openings, fare equipment, construction closures or accessibility. This is a game, not a guide to traveling on the T.

## Reproduce the checks

From a source checkout with the project dependencies and Chromium installed:

```sh
node --test test/{continuous-walk,level-decks,paid-platform,interchange-risers,medford-journey,walking,opposing}.test.js
node tools/build.mjs --qa
REQUIRE_PASSING=1 STOP='Union Square' PATH_ID='Green-D-855-1' OPENING='berth/70504' OUT=qa/journeys/union node tools/connected-walk.mjs
STOP='North Station' PATH_ID='Orange-3-0' OPENING='berth/north-forest-hills-west' OUT=qa/journeys/north node tools/connected-walk.mjs
STOP=Kenmore PATH_ID='Green-C-832-0' OPENING='berth/71151' OUT=qa/journeys/kenmore node tools/connected-walk.mjs
STOP='Park Street' PATH_ID='Red-3-0' OPENING='berth/park-green-west-bd' OUT=qa/journeys/park node tools/connected-walk.mjs
```

The replays use keyboard movement and camera controls, not a transfer menu or a scripted change to the rider's coordinates. They use deterministic train fixtures, not live traffic. The browser checks sample the routes; the graph and geometry tests cover the wider network. The QA hooks are excluded from the playable build.
