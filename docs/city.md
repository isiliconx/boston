# Boston geographic scenery

The regional map and streamed 3D surface are separate. The offline snapshot contains no mapping SDK calls and does not request any map service during play.

- **Map:** `data/city-map.json` — roads are `[class, [lon,lat,...]]` (0 limited-access, 1 arterial/collector, 2 local); water and park arrays group exterior+hole rings, each flat longitude/latitude. `places` is an editorial set of map labels, not a geocoder.
- **3D:** `data/city-world.json` — keyed 384-metre tiles using local-metre axes, 0.2-metre coordinate quantization. Building records are `[heightQ, facade, hasMeasuredHeight, sourceId, polygonRings, optionalRoofRiseQ]`; road records are `[class,widthQ,bridgeFlag, polyline]` (1 coarse river deck, 2 hand-modelled deck, 3 underground). `p` = open-space rings, `w` = water, `l` = land remaining after clipping water. Exterior+hole ring arrays are local to the tile. Roads are centerline extrusions with field width where present, not surveyed lane boundaries.
- **Terrain:** `data/city-terrain.json` — MassGIS bare earth DEM resampled to about 46 m spacing, 0.1 m quantization, local plane bounds, little-endian signed heights encoded in base64. `getTerrain(data,x,z)` yields bilinearly sampled geometry y, with scene water reference at -2m, no reliable river depth or geoid/tide model. The city tapers ground toward in-game rail elevation within 15–135m of the active alignment, excluding bridges/viaducts, with clearance for train and portal structure. Coarse terrain is not evidence of an exact rail grade.
- **Rendering:** Ten original bump-mapped facade material classes, including four curtain-wall treatments with separate roughness/metalness, varied shades, and physically lit panes, seven localized landmark assemblies, time-driven building and street lighting, contemporary traffic animation on official road alignments, terrain-adjusted building bases, volumetric trees on parks and in selected streets, animated water with Fresnel, sun highlights, a roughened planar reflection of a light GIS shoreline proxy, and day/fair-weather sailing in the Charles River Basin. The 416×240 shoreline reflection pass excludes the train, vehicles, sky, and other expensive main-scene effects; it updates only when the relevant view changes, is throttled on Medium/High, and is off on Low or when away from central water. The main renderer can refresh the proxy before binding its multisampled scene target. A scene-prepass hook covers direct rendering. The distant ground fallback is color-only and does not write depth; water establishes its own depth ahead of opaque surroundings. Vegetation locations, individual facades, furniture, vehicles, traffic cycles, and landmarks' small details are illustrative. No claim of a photogrammetric or individually surveyed replica. Real roofprints cover a near-rail corridor; from beyond it only available skyline features, terrain and water remain. Heights outside Boston and Cambridge are estimated where source roofprints lack a measured height.

## Dataset credits and terms

- **Bureau of Geographic Information (MassGIS), Commonwealth of Massachusetts, Executive Office of Technology and Security Services.** [Attribution guidance](https://www.mass.gov/info-details/learn-about-massgis-data)
- [MassGIS Building Structures](https://www.mass.gov/info-details/massgis-data-building-structures-2-d), individual municipality shapefile extracts (May 2026 dataset vintage). Roofprints may differ from legal building footprints.
- [City of Boston Planning Department GIS Lab, Boston Buildings with Roof Breaks](https://data.boston.gov/dataset/boston-buildings-with-roof-breaks), official GeoJSON ZIP and `BLDG_HGT_2010` field in feet, archive member timestamp 2025-09-29. City 3D downloads use [PDDL](https://www.bostonplans.org/3d-data-maps/3d-smart-model/3d-data-download).
- [City of Cambridge GIS, BASEMAP_Buildings](https://www.cambridgema.gov/gis/gisdatadictionary/basemap/basemap_buildings), PDDL v1.0. Municipality-specific surveyed roofprints take precedence over statewide estimates; `ELEV_GL` and `TOP_GL` determine true measured edge and peak heights. Local measured PolygonZ roof vertices disambiguate the shared peak values used by some connected complexes; roof shape is synthesized, not the full photogrammetric mesh.
- [MassGIS/MassDOT Road Inventory](https://www.mass.gov/info-details/massgis-data-massgis-massdot-roads), published 2026.
- [MassGIS and EEA Protected & Recreational OpenSpace](https://www.mass.gov/info-details/massgis-data-protected-and-recreational-openspace), July 2026. Open-space designation is not a literal tree-cover map.
- [MassDEP, MassGIS and USGS Hydrography](https://www.mass.gov/info-details/massgis-data-massdep-hydrography-125000), inland water features, combined with the [MassGIS Municipalities](https://www.mass.gov/info-details/massgis-data-municipalities) coastline geometry.
- [MassGIS LiDAR terrain](https://www.mass.gov/info-details/massgis-data-lidar-terrain-data), statewide consolidated bare-earth elevation ImageServer.
- Landmark design references: [Massachusetts State House](https://www.nps.gov/places/massachusetts-state-house.htm), [Custom House landmark study](https://www.cityofboston.gov/images_documents/U.S.%20Custom%20House%20Study%20Report%20108_tcm3-43424.pdf), [Zakim / MassDOT](https://www.mass.gov/info-details/the-big-dig-tunnels-and-bridges), [Kenmore sign relocation / City of Boston](https://www.boston.gov/news/familiar-glow-returns-kenmore-square), [Prudential Center](https://s3.amazonaws.com/signatureboston/documents/PrudentialCenter.pdf), [Bunker Hill Monument](https://www.nps.gov/articles/000/bhm-by-the-numbers.htm), [MIT Great Dome](https://capitalprojects.mit.edu/projects/great-dome-building-10), and [Community Boating’s sailing area](https://www.community-boating.org/faqs/where-can-members-sail/).
- Source publication dates and archive acquisition dates are distinct. Trademarks are historical identification only; there is no endorsement.

## Reproduce

```sh
python3 -m pip install shapely==2.1.2 pyproj==3.7.2 pyshp==3.0.3 numpy Pillow
# Requires curl and gdal_translate. Bulk shapefile cache defaults to /tmp/rail-city-cache;
# allow roughly 1.5 GB temporary disk for unzipped roads/other source files.
python3 tools/city_data.py
python3 tools/city_dem.py
node tools/city_verify.mjs
CITY_CHROMIUM=/path/to/chromium node tools/city_qa.mjs
```
