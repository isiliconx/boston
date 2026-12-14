# Turf, verges and paved ground

The running view no longer treats every uncovered place on the terrain grid as pale concrete. The renderer uses three independent layers:

- The [NOAA C-CAP high-resolution cover study](https://www.coast.noaa.gov/digitalcoast/data/ccaphighres.html) classified impervious surfaces in Massachusetts in 2021. Its [public impervious GeoTIFF](https://ocmgeodatastor1.blob.core.windows.net/ccap/bulk_download/C-CAP_High-Resolution_Data/Initial_C-CAP_High-Resolution_Land_Cover_Layers/Impervious/CONUS/index.html) supplies this build's pavement mask. The crop covers 1,649 game tiles close to the transit network. Four source samples per 6 m cell give four levels of hard cover instead of a single hard boundary.
- The [original MassGIS spring 2025 aerial texture](city.md#photographic-surface-and-corridor-recreation) supplies broad tonal variations, but the game limits its contrast on the base terrain. This keeps spring-brown lawns from turning white, and prevents light roofs and overhead vehicles from becoming prominent markings underfoot. Ground beside a road can remain green while the road and sidewalk keep their own geometry and materials.
- [NOAA-derived tree canopy](woodland.md) changes the low ground from open grass to darker leaf litter and patchier, taller cover. Deterministic grain at several physical scales breaks up large surfaces without repeating at each city tile. A separate short-scale pattern breaks up and slightly lifts shaded leaf litter where canopy is dense and the hard-surface mask permits it; open turf and concrete keep their existing treatment. Mapped park boundaries help suggest maintained lawn, but the impervious data still overrides them at parking areas and large paved paths.

On Balanced and High, short individual grass tufts break the edges of a few near surfaces. They are chosen from the same coverage map, outside mapped roads, rail clearances and nearby structures. The existing CC0 [Asphalt 04](https://polyhaven.com/a/asphalt_04) scan gives near hardstanding its aggregate. Faded patches and hairline repairs are procedural. The game calendar warms leaf litter in the fall and takes the green down in winter; rain darkens both dust and soil. Water, sidewalks, platform slabs, parking, rails and their elevations are not moved; there are no new navigable surfaces. The engine uses a shared texture and one instanced grass mesh per eligible terrain tile. The Performance tier uses the same surface treatments without blades. Through-gate views use the same projected ground data and palette, on a small atlas registered to the entrance. Those outlooks keep their own geometry and do not stream the whole 3D city.

This is a reconstruction, not a survey of every blade, flower bed, small path or current parcel. The impervious map predates the orthophoto. Some hard surfaces have changed since 2021. A porous cell can be bare dirt, garden, turf or natural shore; those distinctions are modeled in the shader rather than asserted as a new surveyed layer. Separate MassGIS water polygons govern the river and coast.

## Rebuild the map from public data

Requires GDAL, NumPy and Pillow. The following command range-reads the published COG into a local Boston crop; it does not download or redistribute the statewide GeoTIFF. This is not required to run or build the published game.

```sh
url='https://ocmgeodatastor1.blob.core.windows.net/ccap/bulk_download/C-CAP_High-Resolution_Data/Initial_C-CAP_High-Resolution_Land_Cover_Layers/Impervious/CONUS/ma_2021_ccap_v2_hires_impervious.tif'
GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR gdalwarp \
  -te -71.26087591240876 42.19700810081008 -70.98058394160584 42.43895229522953 \
  -r near -t_srs EPSG:4326 -ts 7680 8960 -ot Byte -srcnodata 255 -dstnodata 255 \
  -ovr AUTO -co COMPRESS=DEFLATE -co ZLEVEL=6 -co TILED=YES -wm 72 \
  "/vsicurl/$url" boston-hardscape.tif
python3 tools/city_ground_cover.py boston-hardscape.tif
node --test test/city-earth.test.js
```

A matched daylight, autumn and rainy-night camera set uses the normal 3D engine:

```sh
CHECK_GL=1 CITY6_STAGE=ground node qa/city/realism/r6-city-render.mjs "$(cat qa/city/realism/ground-scenes.json)"
STATIONS='waban river welln lech' QUALITY=medium node tools/visit-scenes.mjs --outlook
```
