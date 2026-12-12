# Experimental alighting · earlier implementation

This page records an earlier experiment. For the current ride, crossing logic and animated transfers see [Platform Life](platform-life.md), [walking](player-crossing.md) and [People](people.md).

An opt-in single-rider scene. It is **off by default**, and no World or Game code enables it. Enable only from an explicit QA/session selection:

```js
createCommuters({train, run, quality: 'medium', boarding: true});
```

The separate motion module uses a named heavy-rail station whitelist and checks the rendered threshold against the actual platform surface, route direction, gap width, longitudinal fit and grade. The person is already inside the lead vehicle. They step onto the platform during a sufficiently long automatic, simulated dwell, walk beyond the tactile strip, then remain in world coordinates while the train departs. Live ride sessions, manually controlled approaches, Green/Mattapan and reduce-motion arrivals do not start a transfer. It does not change door interlocks or the player's controls.

Mechanical checks in `node tools/train-boarding-check.mjs` validated 18 Orange/Blue path/station pairs and 90 interruptions, including just-opened, mid-crossing, and skipped frames during closure. Kendall/MIT does not meet the current conservative geometry gate. Boarding from the platform into the car, multiple-person flows, navigation around platform furniture at arbitrary stations, and use on every stop are not implemented.

The movement uses world-space planted footsteps and an inverse-kinematic leg solve. `qa/train-boarding/render.mjs` reproduces the small Chromium sequence using actual train + Forest Hills station assets.
