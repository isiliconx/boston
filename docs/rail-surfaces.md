# V7: rail at human and cab eye height

This surface layer preserves the rail center, gauge, wheel tread height and
platform navigation. The railway dimensions below are visual approximations.
See the separate [wheel and truck geometry](train-running.md), [train physics](manual-physics.md)
and [street traffic](road-traffic.md) notes for motion changes.

## Field references and resulting details

- **Huntington Avenue.** The [City of Boston's Huntington corridor needs report, printed pp. 3–4](https://www.boston.gov/sites/default/files/file/2025/08/Final_Multimodal%20Needs%20and%20Opportunities%20Report.docx.pdf#page=4)
  shows the urban curve and the installed street track, and identifies boarding
  from the road southwest of Brigham Circle. [MassDOT's E branch rebuilding
  photograph, CIP Appendix B p. 45](https://www.mass.gov/doc/2022-capital-investment-program-appendix-b-programs-final/download#page=45)
  shows the street section during rail replacement. The render now cuts four
  actual narrow slots at the gauge faces; the field sides terminate almost flush
  to concrete. The bed blends to asphalt at its outer shoulders in one ribbon;
  irregular cracks, spot dampness and small aggregate read under wheel and
  window views. Values are not certified measurements. No claim is made that
  every repaired panel or joint is at its surveyed chainage.
- **Longfellow.** [MassDOT, permanent outbound track during the 2017
  rehabilitation](https://www.flickr.com/photos/massdot/37228572715/in/album-72157648218104253),
  and [CaribDigita's August 2024 overhead maintenance
  photograph](https://commons.wikimedia.org/wiki/File:Red_Line_track_maintenance_-_shut_down_(69564).jpg)
  show dark timber, pale angular stone continuous across the railway, lighter
  rectangular curb caps over runoff-stained vertical concrete and dark divider
  steel. The bridge now carries the ballast through its intertrack trough instead
  of leaving a bright asphalt stripe. Casting seams and short runoff stains
  interrupt the curb and cover surfaces. No work equipment or temporary rails
  from these photographs were recreated.
- **Red Line.** [Fletcher's in-service Park Street northbound
  photograph](https://commons.wikimedia.org/wiki/File:Northbound_Red_Line_tracks_at_Park_Street_station,_September_2023.jpg)
  shows nearly black track material and narrow bright steel rather than bright
  rail-wide bars. [The August 2024 MBTA team photograph and release excerpts](https://www.rtands.com/passenger/mbta-completes-red-line-track-work-removes-nine-speed-restrictions/)
  record running rail, hardware and floating slab work, and the [November MBTA
  release as printed in ERA Bulletin p. 8](https://erausa.org/pdf/bulletin/2020s/2024/2024-12-bulletin.pdf#page=9)
  confirms new resilient fasteners specifically between Park and Charles/MGH.
  The terrain follows the local existing slab/aggregate distinctions: dark
  shaded shoulder, recessed slab seams with interrupted pale sediment and damp
  patches, contrasting concrete plinths, and joint lines on conductor-rail cover
  boards. The running heads retain their section but now have a narrow machined
  polish lane over oxidized shoulders. Long continuously welded segments show
  occasional collars below the flush tread rather than big repeated joint
  bars; the Mattapan rendering retains smaller, more frequent bolted detail.
  Exact installed weld chainage, electrical section breaks, check rails and
  switches are not claimed or treated as gameplay inputs.

No third-party reference photograph pixels are bundled. Authored geometry and
analytic material wear reuse the game's existing licensed material maps. No new
texture downloads, extra renderer passes, shadow maps or dynamic lights.

## Verification

`node --test test/rail-surface.test.js test/road-traffic-safety.test.js`
checks real Green E frame variants, 5,000+ embedded cross-sections, flush
running geometry, continuous gauge-facing recess, draw-chunk independent joints,
rail/car clearance and curbside reservations. Extra sweeps for Mission Park
and Back of the Hill cover 3,960 mirror/bumper corners (`0.489 m` minimum
modeled clearance) and 6,496 moving actor poses while a traveler is boarding.
Heath Street is a separate terminal, not a through-lane boarding reservation.

Isolated Chromium software WebGL compares the same surveyed
chainages/cameras/heights in dry/wet and baseline/revised, plus a full-World
integration view of Hunt-ington curbside boarding. See the development QA
captures for presentation. The rear waiting pad at Mission Park still
has a cosmetic gap to the independently reconstructed GIS sidewalk; no
tested road envelope intersects it.
