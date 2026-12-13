# Wheel contact, articulation and inter-car joints

The cabin/boarding origin and standard rail gauge are unchanged. Each truck aligns to the rail chord between its own two axles, rather than the much longer chord across the whole coach. The alternate track has its own arc-length table; offsets on a sharp bend can otherwise put a train with the right chainage on the wrong part of the adjacent rails.

Visible wheels roll in the direction required by a stationary rail contact. Phase is a function of signed distance rather than render frames, so dropped frames, stops and reverse movement do not accumulate phase errors. Bearings and housings steer with the truck but do not spin. The treads and axle surfaces share one instanced draw per car. The instanced truck bodies reuse the two same-profile outer shapes. Stopped cars do not rewrite their pose buffers. Green low-floor casing and tire visibility end at the deck envelope in both the main and shadow views.

Inter-car drawbars join separately modeled mounting sockets. The visible connector moves with the two real end poses rather than placing two rigid coupler noses on top of each other. Articulated halves align toward their trucks on separated tracks. On shared streets the prior, road-clearance-tested body silhouette is retained, including the overhang; correction eases in only after the whole body leaves the street section. The exposed drawbar is an approximate model and can extend farther on sharp modeled alignments than actual rolling-stock draft gear would.

## Verification

- Roughly 1.03 million nominal rail-contact comparisons, both directions, on representative Red, Orange, Blue, Green D/E and Mattapan alignments: maximum lateral miss 1.22 m before, 15.4 mm after; primary track maximum 1.4 mm. Vertical residual on these nominal points was below 1 mm after correction. This measures model geometry against the same track surface used for the rail mesh, not real rail forces, wheel wear or traction.
- Passenger/door, interrupted boarding, driver and stock-envelope checks are unchanged in intent. An independent sweep of the actual articulated shell poses also keeps at least 0.321 m sampled separation from modeled Huntington road vehicles.
- Chromium/SwiftShader rendered wheel contact and distinct rolling poses with shadows, and confirmed the Type 9 wheel top no longer appears in the passenger doorway. Device frame rate was not measured.

Run `node --test test/train-running.test.js test/train-door.test.js test/player-crossing.test.js test/npc-berth.test.js`, `node --test test/road-traffic-safety.test.js`, `node tools/train-check.mjs`, and `node tools/train-boarding-check.mjs`.
