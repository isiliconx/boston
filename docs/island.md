# Same-platform direction changes

At **Park Street on the Red Line**, get off through the left-hand doors onto the center platform. Walk across the platform or use the on-foot **To …** shortcut (**I**). Then wait for an opposite-direction Red train and board through a real open doorway. The other side of the train also opens at Park Street, but its side platform does not connect across the tracks.

Assembly and Malden Center have the same walking shortcut on their Orange Line islands. These are explicitly verified islands, not a rule for every station with left-hand doors. A change between Red and Green at Park Street is a separate, signed route between levels.

## Park Street basis

- The [MBTA employee rulebook, section 7, HR49(H)](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf) specifies both door sides and the center platform on the left in **both** Red Line directions. The [MBTA station page](https://www.mbta.com/stops/place-pktrm) also distinguishes the Red Line center deck in its elevator descriptions.
- The route model checks those facts against `place-pktrm`, directional children `70075` and `70076`, `layout:'dual'`, and the Park Red tunnel berth type. The avatar must have exited onto actual side `-1`; the stop's `side:0` describes door operation, not the player's deck.
- The two mapped plan alignments already meet at the island, but separately fitted profiles put the modeled tracks at different elevations. Both directions and branches now share one modeled rail elevation at the center, with equal/opposite 0.5% grades along the berth. The common reference is derived from the local terrain, not a surveyed track elevation. Existing approach grade/cover constraints still apply. Plan coordinates and native stop chainages are unchanged.

## Walking and service

`island.js` proves reversible overlap in world space, checking the central walking area, body clearance and obstructions in both frames, edge and floor alignment, and the actual door-mouth geometry. The convenience walk follows ordinary collision-tested navigation; it does not move anyone over track. Source geometry stays in place during the walk and doorway crossing. The same-branch reverse frame is the default display frame, but both real Red branch services can call at the same platform. Boarding remains subject to the normal confirmed stop/doors and live-report or timetable cutoff; a closing door returns the player to the same deck.

The model maps verified central doors, not every door along the platform. Measurements and test counts refer to repository fixtures, not a survey or a live-feed replay of actual door signals.
