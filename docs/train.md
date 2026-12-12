# Rolling stock

The vehicles are original, runtime-generated Three.js geometry, with period-specific bodywork, cab and passenger rooms, seats, indicators, roof equipment, animated doors (including Mattapan bifold leaves) and dashboard controls, functioning Green Line articulation, and line-specific collectors. The visual references below informed shapes and colors; **no reference photograph, illustration, downloaded model, or official logo is included** in the train module. Text, paper labels, LED signs, brushed-steel grain, paint variation, and anti-slip floor textures are generated locally.

## Fleet and envelope

| Route | Rendered stock | Car length over coupling (m) | Carbody width (m) | Approx. roof above rail (m) | Doors per side | Default trainset |
|---|---|---:|---:|---:|---:|---:|
| Red | CRRC 1900 | 21.279 | 3.048 | 3.753 | 4 | 6 |
| Red | Pullman-Standard 01500/01600, UTDC 01700, Bombardier 01800 | 21.20–21.28 | 3.048 | 3.75–3.76 | 4 | 6 |
| Orange | CRRC 1400 | 19.914 | 2.819 | 3.651 | 3 | 6 |
| Blue | Siemens 0700 | 14.884 | 2.819 | 3.899 | 2 | 6 |
| Green | Kinki Sharyo Type 7 | 21.946 | 2.616 | 3.56 | 3, staggered | Type 7 + Type 8 |
| Green | AnsaldoBreda Type 8 | 22.555 | 2.616 | 3.56 | 3, staggered | Type 8 + Type 7 |
| Green | CAF Type 9 | 22.555 | 2.616 | 3.658 | 2 | 2 Type 9s |
| Mattapan | Pullman-Standard Wartime PCC | 14.021 | 2.54 | 3.302 | 2, right only | 1 |

Green dimension references differ when they include or exclude coupler protrusions. The renderer uses the NTSB fleet-report dimensions for consistency and models Green Type 7/8 compatible pairing and Type 9 as a separate family. Pole and pantograph contacts protrude above the listed roof heights.

Live labels/carriage numbers are used when their published numbers identify a fleet or carriage. Remaining numbers are illustrative and are **not** a guarantee that the feed reported the exact trainset. The current service model normally uses a six-car heavy rail train, two Green units, and one PCC. It can shorten a consist through `variant.cars`. Cab details, coach seat counts, HVAC and underfloor components, tapered steps, inter-car couplers, glazing, and other points not specified in public drawings are procedural interpretations, not engineering CAD or a certified training replica.

## Integration

```js
const t = createTrain({
  route: 'Green-D',
  label: '3914-3912',
  headsign: 'Riverside',
  variant: { detail: 'high' }
});

// For each car, parent positions and orients car.group at its center,
// measured from rail height, with -Z forward and +Y up.
// car.profile.wheelbase is half the distance between outer truck centers.
// For articulated cars, sections[0] is the front render group.
t.update({
  door: 0.7,          // fraction open
  side: 1,            // +1 vehicle right, -1 left, 0 both
  speed: 9.3,         // m/s, cab gauge
  throttle: 0.5,     // -1..1, cab handle
  articulation: [.14, .11], // relative yaw (shortest angle) in radians, by car
  overhead: true,     // Blue Line power collection mode
  time: 14.1,         // elapsed seconds since scenario start
  wet: .72            // 0..1 for glass beads and smoother wet metals
});

// t.cab and t.passenger are eye positions local to the first car.
// Before transforming to world coordinates, apply the appropriate
// front/rear section orientation to these eye offsets for Green cars.
t.dispose();
```

`variant: 'type7' | 'type8' | 'type9' | 'red15' | 'red16' | 'red17' | 'red18'` can explicitly select a class on the corresponding line. For live neighboring traffic, `variant: {detail: 'low'}` uses simpler trucks and represented passenger space without functional cab props. Static surfaces are merged by material in separately poseable or animation-relevant groups; cloned templates share mesh resources until the last user is disposed.

## Evidence

**Fleet specifications and envelope**

- MBTA, [Red/Orange Line New Vehicle Technical Specification (VE-10-036)](https://bc.mbta.com/business_center/bidding_solicitations/pdf/MBTA%20RO%20Technical%20Specification%20October%2022%202013.pdf), T2-3–T2-6, T3-7, T5. CRRC, [MBTA Orange & Red Line Metro Car Project](https://www.crrcma.com/mbta-orange-red-line-metro-car-project/), construction, materials and on-car information displays.
- MBTA, [2010 Blue Book](https://www.cambridgema.gov/-/media/files/cdd/factsandmaps/transdata/mbta_bluebook_2010.pdf), fleet table: dimensions for Siemens 0700 and preceding Red Line fleets. Earlier Red Line stock details also cross-checked against [MBTA heavy-rail employee rulebook §7](https://local589.com/wp-content/uploads/2024/09/MBTA_Employee-Rulebook_2023.pdf) and [Massachusetts State Auditor fleet notes](https://www.mass.gov/info-details/massachusetts-bay-transportation-authority-finding-3).
- NTSB, [Mechanical Group factual report RRD25FR007](https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=pdf&FileName=RRD25FR007+Mechanical+Factual+Somerville+MA-Rel.pdf&ID=19002172), pp. 4–6, Green Line Type 7/8/9 fleet dimensions, compatibility and side drawings. CAF, [MBTA Green Line contracts](https://www.cafmobility.com/en/press-room/us-city-boston-approves-102-lrv-contract-caf-group/), Type 9 maker.
- MBTA PCC fleet facts: [Seashore Trolley Museum #3127 collection record](https://collections.trolleymuseum.org/items/219), plus [IFB 36F-22 PCC specification](https://govtribe.com/file/government-file/ifb-36f-22-spec-dot-eeqa-909-dot-pdf), 46-foot length. [Massachusetts DPU line/fleet descriptions](https://www.mass.gov/doc/appendix-b-mbta-system-description/download) cross-check the Green and Mattapan coverage.

**Appearance and equipment placement references only**

- CRRC Red: [1904 front](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_1904.jpg), MBTA [official driver-cab mock-up](https://www.mbta.com/news/2018-08-14/baker-polito-administration-transportation-officials-reveal-red-line-vehicle-mock), and WCVB [2019 new-car tour](https://www.wcvb.com/article/all-aboard-touring-the-mbtas-new-red-line-trains/29724736) for as-built desk arrangement.
- CRRC Orange: MBTA [2021 operator photo](https://cdn.mbta.com/sites/default/files/styles/max_1300x1300/public/media/2021-04/2021-greening-orange-line.jpg?itok=BGLfbNbO) and [interior reference](https://commons.wikimedia.org/wiki/File:New_Orange_Line_Train_Interior_04.jpg).
- Siemens Blue: [operator-control photo](https://commons.wikimedia.org/wiki/File:MBTA_Blue_Line_0700_operator%27s_controls.jpg), [John Pellegrino interior photo](https://photos.nerail.org/s/?p=150766), [Wonderland vehicle face](https://www.wcvb.com/article/nearly-entire-mbta-blue-line-speed-restricted-why/43354020).
- Green Type 7: [3675 street-running](https://commons.wikimedia.org/wiki/File:Outbound_train_on_South_Huntington_Avenue_(2),_September_2022.JPG). Type 8: [3828 at Fenwood Road](https://commons.wikimedia.org/wiki/File:Outbound_train_at_Fenwood_Road,_September_2022.jpg). Type 9: [3914 at Union Square](https://www.flickr.com/photos/devonchhoeun/52804524352/) and [March 2025 interior](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_Type_9_interior_March_2025_1.jpg).
- PCC: [3087 at Capen Street](https://commons.wikimedia.org/wiki/File:Outbound_streetcar_at_Capen_Street_station,_May_2012.jpg), [3260 cabin in 2026](https://commons.wikimedia.org/wiki/File:Interior_of_MBTA_PCC_3260_at_Mattapan_September_2026_1.jpg).
- Older Red: [Pullman at Charles/MGH](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_Pullman_Charles_MGH_(51977148858)_(cropped).jpg), [UTDC 01746](https://commons.wikimedia.org/wiki/File:1700_series_stock_on_MBTA_Red_Line.jpg), [Bombardier 01866](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_Bombardier_Charles_MGH_Station_(51976063347)_(cropped).jpg).

## Verification

- `node tools/train-check.mjs`: assembly, serial classification, train composition, sided door opening, both articulation halves, collector, camera envelope, terrain clearance, reduced-detail template and disposal checks. This does not verify exact track tracking, which belongs to the route/scene system.
- `CHROME_PATH=/path/to/chromium node tools/train-qa.mjs`: renders exterior reference frames. Use `FULL=1` for operator, passenger, platform-side door and curved articulation views; `NIGHT=1 WET=1` enables the night and weather test case. Default local test uses Playwright and SwiftShader. This stage intentionally has neutral surroundings (track, platform and empty catenary structures) to reveal rolling-stock geometry and shading faults separately from the full Boston scene.
