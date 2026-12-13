# Outside the tree surveys

The game already uses measured crowns around Boston and Cambridge. Ride the D out into Newton, though, and those surveys end long before the trees do. The new fallback uses [Tree Canopy C-CAP 2021, Massachusetts Executive Office of Energy and Environmental Affairs](https://www.arcgis.com/home/item.html?id=3c51bc61182e41dbbce0ee0af3b27f1b) from [NOAA Office for Coastal Management's high-resolution Coastal Change Analysis Program](https://coast.noaa.gov/digitalcoast/data/ccaphighres.html). The [Massachusetts map service](https://tiles.arcgis.com/tiles/7iJyYTjCtKsZS1LR/arcgis/rest/services/MA_2021_CCAP_1m_Tree_Canopy/MapServer) provides the public binary layer. This is 2021 tree cover. It does not date the other scenery, say whether a tree still exists, or supply an exact trunk, species or height.

## What travels in the game

- A 465 m rail buffer selects 939 local 384 m tiles. The builder checks 257 map tiles at zoom 15, resamples to the simulator's projected metre grid, and keeps an eight-metre cell if at least four of its nine subsamples indicate canopy. These are samples of a rendered mask, not the original one-metre pixels.
- 922 nonempty tiles contain 714,367 positive **cells**, not a count of trees. Each tile is a 48 × 48 bitset, 288 raw bytes. The complete table is 364,396 bytes of source before compression. No external mapping service, key or location permission is required at runtime.
- The running environment prefers municipal survey data. Otherwise it chooses a repeatable subset of canopy cells according to distance and quality, avoids modeled roads, water, structures, rail clearances and parking bays, and removes duplicate procedural park trees. Public approaches use the same cell locations transformed through the [entrance frame](fare-outlook.md), with another exclusion for the hall, stairs and public apron. At most 260, 490 or 670 distant crowns are added to a visit, using one merged mesh.
- Each silhouette combines a pair of cutouts. Branching, foliage, inferred scale and seasonal change are original procedural artwork. The two seasons share branch positions. Close trees are **not** full scans; silhouettes can look flat when inspected from above.

## Reproduction

From the project root with Python 3, NumPy, Pillow, curl and Node dependencies installed:

```sh
python3 tools/city_woodland.py /path/to/cached-tiles --fetch
# To repeat from that cache with no network, omit --fetch.
node tools/city_woodland_atlas.mjs
node --test test/city-woodland.test.js
```

The first command uses the archived network in this checkout, not the current GTFS service. It only fetches missing source tiles and refuses to replace the table if a tile is missing or its palette changes. Ordered source fingerprint (SHA-256 of the concatenated hexadecimal per-tile SHA-256 digests sorted by x then y): `28f4aabc601d7bb3f9c8d05c2c4aea597042e552779217b6ce9ceaf329c2101f`. The second command regenerates the small WebP atlas using browser Canvas; the checked-in atlas keeps this cost out of a normal start. Pixel rasterization and WebP encoding may vary by Chromium build.
