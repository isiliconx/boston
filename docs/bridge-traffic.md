# Longfellow Bridge road traffic

`createBridgeTraffic({scene,path,frame,quality})` attaches instanced, original car meshes, wheels, lamps and near-field headlight pools to the bridge deck rendered in the rail scene. It is a no-op unless the selected route traverses the Longfellow Bridge. The positions and headways are scenic simulation, not a live roadway feed.

The permanent rehabilitated layout uses two motor lanes toward Boston and one toward Cambridge. Traffic keeps to the right, determined from the order of Kendall/MIT and Charles/MGH in either direction, and leaves the marked bicycle buffer clear of vehicles. Lane centers relative to the track pair are 6.045 m and 9.68 m on the Boston-bound side, and 6.045 m only on the Cambridge-bound side. Tires are placed against the rail scene's road plane 0.443 m below rail height. The sampled road flow ends before the modeled Charles/MGH platform extends into the generated road envelope.

Medium/high vehicles use smooth generated bodywork, wraparound glass, inset front and rear fascia, shaped LED signatures, wheel arches, mirrored housings, and spoke wheels. A deeper procedural contact shadow ties the tires to the deck. The low graphics tier keeps the simpler original body and smaller traffic population. The medium/high geometry and details remain instanced; the high witness uses 38 traffic mesh batches and about 106k traffic triangles, before scene/camera culling.

Each lane uses deterministic, spaced looping traffic with invisible reset intervals outside the deck. Stable spacing is independent of render frame rate. Cars have no effect on transit, and nowhere do they leave their lane or cross the tracks. Car types and trim are generic and original rather than replicas of named brands.

**Verification:** `node qa/bridge-traffic/verify.mjs` advances the four Red paths through 601 samples apiece, testing both directions, geometric lane and road bounds, running clearance, heading, headlights, culling and disposal. A browser smoke fixture is available with `CHROMIUM=/path/to/chromium node qa/bridge-traffic/visual.mjs`.

Sources: [MassDOT completed rehabilitation](https://www.mass.gov/info-details/massachusetts-department-of-transportation-completed-projects), [STV lead designer's project sheet](https://stvinc.com/project/longfellow-bridge-rehabilitation/), and [MassDOT archived environmental review response](https://archives.lib.state.ma.us/server/api/core/bitstreams/5735ea11-507d-4169-8d4f-550e61117eb4/content#page=26).
