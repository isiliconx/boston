# Runtime notes

Headway is a browser simulator. It does not run a proxy, a database, a geolocation service or a traffic controller.

## Distances and coordinates

The 2D map uses east-positive X and south-positive Z, with the local origin at about 42.356° N, 71.06° W. In the 3D world Y is up and a vehicle points down local -Z. All world geometry uses meters. Train distance is the train midpoint, not its leading coupler. A station marker is a modeled berth, not a dispatch target.

The source paths retain GTFS chainage, including short quantization steps and a few reversals. The direction-specific rail trace applies a lateral correction from separately mapped railway centerlines. After filtering sharp bends, the runtime integrates the resulting curve at approximately one-meter intervals, then reparameterizes the path by distance. This removes localized speed changes caused by overspecified or reversed track points. The frame maps GTFS distances into this coordinate system for station marks, grade sections and telemetry; it supplies an inverse for overlays. Grade is an approximate profile reconstructed from terrain and infrastructure classifications. Neither projection nor the lateral corrections are a survey. Opposing trains are animated along local approximations of the second road, not a fully routed set of interlockings.

## Timing, steering and sound

The physics step is bounded at 50 ms. Acceleration, jerk, grade, drag, stock-specific traction and stopping distance are explicitly modeled. Door interlocks and stop tolerance prevent departure before boarding is complete. Advisory speeds and braking aids are simulator rules, not real cab signals or a training manual.

Automatic operation tracks the modeled speed and stop curves. A live ride applies recent observations as a bounded target rather than teleporting a moving train. It can lag a reported vehicle, especially in tunnels, at stations, after a browser stall, or when sensors update infrequently. Positions stop extrapolating on the map after 14 seconds. The extra tolerance before discarding a report is not a promise that the train is still there. A paused or driven ride is a local simulation. Seeking, reversing at a terminus and leaving a scene create no external writes.

The sound engine consumes the same velocity, acceleration, curve, train type, door state, tunnel blend, wetness and camera state as the renderer. Short stationary recordings and speech chunks decode inside the browser. The in-engine preview harness writes a per-frame trace and can reproduce the sound on an OfflineAudioContext, without recording the computer microphone or depending on real-time video capture.

## Passengers and independent service

`journey.js` coordinates the traveller, camera, doors and platform world. See [walkable paths](player-crossing.md), [seating](passenger-seats.md) and [island transfers](islands.md). The physics clock never waits on the camera or the passenger. A live platform has a wall-clock deadline and never silently converts a stale approach into a confirmed stop. [Service contracts](platform-service.md)

## Delivery

`tools/binary-packs.mjs` indexes the original encoded clips and surface maps. In the web build, the map, graphics, audio and announcement banks use relative URLs; [hosting](hosting.md) describes the server contract. `src/packs.js` coalesces requests and discards failed work so a later attempt can retry. The standalone file carries the same compressed packs as inert data instead. No cloud voice service or texture CDN is required.

## Rendering

All raster UI assets are locally embedded, including two fonts and WebGL scene previews. The geographic map is a Canvas 2D renderer that caches projected roads, water, open space and route geometry. It remains usable without 3D graphics hardware. The city, sky and rail-world assets are decompressed on demand. The GPU renderer requests WebGL 2 and streams the visible neighborhood.

The high- and medium-quality paths combine linear HDR lighting with depth-based contact shading, glare, sun shadows and a reflective skyline proxy where supported. Performance mode omits those expensive passes. A device without float render-target support falls back to the base renderer. Scene density is established when boarding. The adaptive render scale is not a guarantee of frame rate. WebGL software rasterizers are particularly slow.

On High, the car uses an oblique mirrored view for side glazing. An interior ray shows the opposite seats, riders and light strips; an exterior ray picks up the surroundings on glass and, more diffusely, body panels. The floor pass samples the visible scene in screen space, so it cannot recover objects out of frame. The water pass is separate. Prepass call and triangle counters are distinct from the main view; neither is a presented frame rate.

## Source map

- src/app.js, src/atlas.js, src/panels.js, src/styles.css: dispatch map, route picker, camera UI, captions, notices and settings.
- src/transit.js and src/traffic.js: official positions, freshness, schedule decoding and source selection.
- src/geometry.js, src/service.js: track frames and local operation.
- src/game.js and src/world.js: camera poses, browser controls, traffic, resource lifecycle and rendering.
- src/railworks.js and src/bridge-traffic.js: track sectors, catenary, right-of-way construction and bridge road traffic.
- src/train*.js, src/commuters.js, src/station*.js: stock, interiors, riders, station architecture, tunnels, art and signs.
- src/city*.js, src/materials.js, src/sky-boston.js, src/atmosphere.js and src/optics.js: terrain, mapped city, sky, rain, fog, snow and lens treatment.
- src/audio.js, src/audio-assets.js and assets/audio/: telemetry mixing, cue timing, embedded packs and supporting files.
- tools/build.mjs embeds the art and licenses, generates local gzip data packs, and outputs a normal static site plus a self-contained browser file.

## Motion checks

The optional film harness renders a 960×540, 24 fps offline camera pass through the same scene graph. It reads an expected water patch on each Longfellow frame. That is a regression guard for this exact camera move, not a pixel assertion for arbitrary weather or user-chosen angles. The regional fallback ground layer is drawn behind mapped surfaces without writing into the water depth buffer. The throttled shoreline reflection uses its own small scene before the primary multisampled pass starts. A single still can look correct even when another pose is occluded, so check both changing and held camera poses when touching these render passes.

The initially selected live marker is a vehicle identity, not simply a route. If a deliberately followed train drops out of the feed, the map releases the follow state rather than silently substituting a different train. `node tools/qa-follow.mjs` replays a controlled two-train fixture in the production browser file. This is a separate test from the real MBTA and National Weather Service checks.
