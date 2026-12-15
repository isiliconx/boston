# Heavy-rail island walks: local track fits

These additional island pairs use the direct walking model. Other locations may use an open platform join or a separate circulation path. Mapping references are public feature IDs and support the physical topology. Numerical heights/clearances are in the model's metric datum, not survey elevations.

| Station | Directional stop pair | OSM platform | Verified running ways near island |
| --- | --- | --- | --- |
| JFK/UMass, Braintree | 70095 / 70096 | [534680288](https://www.openstreetmap.org/way/534680288) | 534675394 / 534690442 |
| JFK/UMass, Ashmont | 70085 / 70086 | [534680287](https://www.openstreetmap.org/way/534680287) | 1500902918 / 1500902919 |
| Quincy Center | 70101 / 70102 | [760850681](https://www.openstreetmap.org/way/760850681) | 188473498 / 188473500 |
| Quincy Adams | 70103 / 70104 | [534690469](https://www.openstreetmap.org/way/534690469) | 520409983 / 520409987 |
| Massachusetts Avenue | 70012 / 70013 | [762909703](https://www.openstreetmap.org/way/762909703) | 89534629 / 88625311 |
| Back Bay | 70014 / 70015 | [236579332](https://www.openstreetmap.org/way/236579332) | 296579042 / 296579043 |
| Green Street | 70002 / 70003 | [1486766571](https://www.openstreetmap.org/way/1486766571) | 9267561 / 682368516 |
| Roxbury Crossing | 70008 / 70009 | [1487051615](https://www.openstreetmap.org/way/1487051615) | 301739705 / 682368505 |

Limits of the direct fit: the following locations now use the [open platform join](open-platforms.md) instead of moving the rail frames together.
- Ruggles has two independently mapped tracks along its Orange island [769481997](https://www.openstreetmap.org/way/769481997), but existing modeled routes overlap near the stop. A local platform-width change cannot correct coincident trains.
- Maverick's already-mapped two rails [236582588](https://www.openstreetmap.org/way/236582588) and [236582590](https://www.openstreetmap.org/way/236582590) are widely curved across its [island](https://www.openstreetmap.org/way/236592607). There is only one qualifying straight slot/door per direction under a width-only prototype; this is not a robust alternate boarding path.
- Government Center's [lower Blue island](https://www.openstreetmap.org/way/236589740) is unrelated to Green. Its existing station model requires a much larger re-fit: rough bounded width/height attempt yields a small corridor only in one direction after re-centering and >5% fitted approach grade in the fallback prototype.

Widths at qualified stations are sampled from the already-fitted pair with matched azimuth and longitudinal projections, not generic measured widths or a move of running tracks. Preserve the two independently reconstructed track plans. Quincy Center, Quincy Adams and Roxbury use their original simulated pair midpoints, with the specific up-to-0.66m allowance and 2.5% approach-grade limit; only all-surface spans are eligible. Green Street ties the paired modeled surface spans asymmetrically, leaving the existing transition to the northern covered bore exactly unchanged. Back Bay never raises either rail: its lower fitted datum avoids reducing modeled roof cover. This does not claim a survey-grade common height or modify the cover geometry.
