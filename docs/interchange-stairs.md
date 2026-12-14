# Stairs on platform-to-platform walks

The [MBTA GTFS pathway graph](interchanges.md) supplies signed stair counts for many connections. A positive count goes up in the recorded walking direction; a negative count goes down. This reconstruction keeps the route's order, every recorded integer riser and the level landings between edges. A long edge can be split into more than one flight in the model. Its recorded count does not change.

| Connection | Recorded or reconstructed vertical change |
| --- | --- |
| Harvard, southbound platform to Alewife platform | `harsq-135`: +28 risers; returning uses `harsq-131`: −28. Nominal 171 mm risers give the same 4.788 m deck separation as the station geometry. |
| Porter, Alewife platform to Ashmont/Braintree platform | The shortest selected route uses escalator `portr-128`; the reverse uses elevator `portr-121`. The walkable reconstruction uses the separately recorded stair alternatives `portr-046` / `portr-043` (±22), not a claim that those two machines are stairs. Nominal deck separation: 3.762 m. |
| Park Street, Red to Green | `pktrm-072` or `pktrm-074`: +21; reverse −21. The Park Street stairs keep their existing 174 mm rise. |
| Park Street, west Green platform to east Green platform | The observed pathway sequence descends 19 then climbs 20. Tread heights are adjusted by a few millimetres per flight to reconcile the same terminal level, without losing a riser. |
| Downtown Crossing Orange to Park Street westbound Green | −35, +34, −20, +21 in order. Intermediate landings are distinct rather than one dip. |
| State Blue platforms and Hynes | State's cited Blue platform pair retains +14, +17, −17, −14. The cited Hynes direction retains +19, +8, −27. NPC footsteps and the visible stair meshes use the same individual treads. |

Counts do not establish exact tread depth, riser height, flight breaks, turns or measured platform elevations. The treads have a modeled 302 mm run. For unknown vertical connectors the walk can show short estimated stairs, not a guessed accessibility ramp. If an input identifies a ramp and its slope, that segment remains a slope and gains no made-up stair count. Lift/escalator availability, platform-to-platform travel time and exact corridor footprint should not be inferred from these views.

`node --test test/interchange-risers.test.js` checks signed totals for 271 directed options from primary route patterns, straight portal tangents and continuous floor/eye motion. It also raycasts every stair tread in two multi-flight scenes and checks the number of planted commuter footsteps.
