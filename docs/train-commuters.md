# Procedural riders · earlier implementation

This page describes the initial release. For the animated, rigged riders now in use see [People](people.md) and [Platform Life](platform-life.md).

`src/commuters.js` adds simulated ambience, **not actual passenger count, identities, or occupancy data**. Appearance and seat assignment are deterministic for a train/route, based on original geometric anatomy and cloth fibers. No downloaded photographs, faces, models, or other assets are used.

The module reads the car's dimensions, seat bays and doors. It mounts riders directly in the active car or Green articulation half, outside boarding paths. Most ride seated; a wider car can have one standing rider in an open bay. Phones, bags and a book are visible in some poses. Head, torso and shoulders move slightly when the train moves.

```js
const riders=createCommuters({train,run,quality});
riders.update({view,night,time:run.clock,door:run.door,station:run.stop});
riders.dispose(); // before disposing the train
```

A user-facing scene with the camera normally inside the first car uses two or three riders in a trolley and three to six in a heavy coach. The high setting adds one distant rider in the next car, visible in exterior views only. The individual render meshes are grouped by material so only lightweight torso/head transforms are updated. These riders have no navigation/boarding AI and do not represent measured demand.

Use `node tools/train-commuter-check.mjs` to test all 11 profiles, including safe boarding anchors, geometry bounds, camera visibility and animation/disposal. For screenshots, e.g. `CROWD=1 ONLY=0,4,6 ANGLES=passenger,human node tools/train-qa.mjs`.
