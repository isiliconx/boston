# Reference-based outdoor platform details
These edits are used by the ordinary station renderer, not only by a showcase canvas. Neither the mapped track nor the pedestrian navigation geometry changed. They are visual reconstructions, not construction drawings.

## Ball Square · Green Line E / Medford Branch
[Hutima, first revenue service, December 12, 2022](https://commons.wikimedia.org/wiki/File:Ball_Square_MBTA_Station_Platform,_December_2022.jpg) shows an outbound Medford/Tufts train from the island next to the white/light gray flared steel canopy headers. The new roof has corrugated pan decking, pale tapered headers, rectangular gray concrete plinths at the recorded game support centers, warm parallel fluorescent fixtures, dome and surface-mount fittings, and cable feeds. Other GLX stops retain their own models. Low keeps a simpler corrugation and skips secondary lamp banks and fitting details. The reference’s snow, train, art, extra railroad infrastructure and street surroundings were not copied or rebuilt.

## Mattapan · Mattapan Trolley
[Pi.1415926535, outbound platform, August 31, 2018](https://commons.wikimedia.org/wiki/File:Outbound_platform_at_Mattapan_station,_August_2018.jpg), camera 42.267737, −71.091830 facing 247.5°, shows a sloping twin-eave (butterfly) canopy with red ribs, galvanized lower column wraps and a timber walking surface with an entry plate at the mini-high ramp. The newer model builds those elements at the already-modeled support positions, keeps the low part of the cross-section over the column, and adds linear lighting and restrained dome fittings. The outbound platform geometry is approximate and duplicated for the other modeled canopy, not surveyed. No new crossing, deployed lift or boarding method is claimed.

## Checks
Run `node --test test/station-detail-pass.test.js test/trolley-access.test.js` and `node tools/station-verify.mjs --detail-pass`. The latter uses the in-game station builder in a lightweight inspection scene at both Ball Square stop IDs and Mattapan 70276; it is not a complete drive or a survey of the reference camera pose.
