# South Station street envelope and lighting study

This private exterior pass replaces placeholder masses around the outdoor Dewey/South Station walk. It does not modify station collision, fare, lift, track, service, crosswalk logic, or the street path endpoints. Buildings are context and cannot be mistaken for a subway entrance. It is a stronger reconstruction, **not** a façade survey or a claim of indistinguishable photorealism.

## Geometry, with the revision dates intact

[Boston Planning Department GIS Lab's 3D Smart Model](https://www.bostonplans.org/3d-data-maps/3d-smart-model/3d-data-download) publishes these official download packages under [ODC-PDDL-1.0](https://opendatacommons.org/licenses/pddl/1-0/). Both June 24, 2026 packages are linked inside the generated JSON with their archive and exact model-entry SHA-256s. Each mesh processed here is a **Current LOD 1.5** municipal mass, generally derived from April 2011 photogrammetry. New packaging is not new façade surveying.

| Geometry in this study | City record name and model ID | Visible control |
|---|---|---|
| One Financial Center | 655 ATLANTIC AV `BOS-EV5N9-UWHMV-656CB` | Atrium plane, six-sided envelope, setbacks and penthouse |
| Federal Reserve | FRB Economic History Exhibit `BOS-HSLJV-P62Q5-ETJFG` | Two end cores, suspended bank mass, annex behind |
| 125 Summer | Lincoln Tower Building `BOS-4YAP5-MKI1F-NB88S` | Curved frontage, stepped wings and warm cladding |
| 175 Federal | `BOS-KW84I-XLKB3-GKZXF` | Narrow ground base, flared shaft, measured roof height |
| 245 Summer | `BOS-939EO-VQPPY-W80A3` | Separate lower office beside/behind the headhouse |
| 45 High | `BOS-N4NYG-SYV42-C4O4Z` | Four-piece stone street-wall envelope, not another high-rise |

`tools/export-south-city-models.py INPUT_DIR OUTPUT` uses only those downloaded archives, Node, and GDAL. Its ground and vertical reference is the pre-existing [MassGIS LiDAR](https://www.mass.gov/info-details/massgis-data-lidar-terrain-data) sill proxy (4.354 m NAVD88). City OBJ coordinates add Boston's common (731100, 2902900) US survey foot origin before the EPSG:2249 → EPSG:4326 conversion. The Z conversion uses 1200/3937 m per foot; original inclination and winding checks are retained. The catalog center and model extrema are checked against the conversion. The derived asset is only geometry/provenance, no aerials, OBJ vendor material, geotagged footage or private photos. Twenty-five overlapping local footprint shards are disabled, not deleted from the larger city dataset.

No South Station Tower geometry was substituted: the same archive labels its 2017 model from a 2016 filing *Under Construction*. That is incompatible with an as-built claim for the [Pelli Clarke & Partners / Hines tower completed September 2025](https://www.hines.com/news/hines-announces-completion-of-south-station-tower-a-new-boston-landmark). The existing handcrafted terminal and tower remain separate from those meshes. The November street-scene reference guides clusters of uneven warm and cool occupancy against unlit panes, not a record of individual tenants or a current interior. The broader skyline remains a lower-detail geographic reconstruction.

## Original materials and direct visual checks

The One Financial [architect’s lobby project](https://nelsonworldwide.com/project/one-financial-center/), [actual Harvard visitor photographs](https://kempnerinstitute.harvard.edu/app/uploads/2024/10/Loft-on-Two-One-Financial-Directions-1.pdf#page=1) and [June 2026 street photo](https://commons.wikimedia.org/wiki/File:South_Station_and_subway_entrance_June_2026.jpg) separate Atlantic’s teal glass, thin vertical mullions, readable light horizontal bands and low silver canopy from the distinct, more solid other sides. [Oxford’s 125 Summer entrance](https://www.oxfordproperties.com/lease/office/125-summer) and [Stantec’s completed repositioning](https://www.stantec.com/en/projects/united-states-projects/-/125-summer-street-lobby-repositioning) guide the warm tones and remodeled street face rather than copying a pre-renovation skin from City data. The [Boston Fed’s primary photograph](https://www.bostonfed.org/about-us/leadership-governance), [Federal Reserve Plaza](https://www.federalreserveplaza.com/content/AboutFRP_Overview.html), and [December 2024 Atlantic Avenue reference](https://commons.wikimedia.org/wiki/File:Federal_Reserve_Bank_Building,_Boston,_Massachusetts.jpg) ground the shadowed bridge, silver horizontal relief and largely solid ends. Added windows/lighting are original illustrations rather than surveyed occupancy, working office interiors, or visible photo texture.

The sky adds one camera-relative, camera-direction-sensitive draw, with subtle drift, haze, and separately matched neutral horizon fog in scene-linear light. Buildings still occlude it. It is hidden below grade. Dusk is a lighting selection, not correlated to live weather or astronomical timing. The horizon path and materials have no network dependencies.

`tools/south-city-facade-proof.mjs OUTPUT ABS_OR_RELATIVE_HTML` records matched eye angles, day and dusk, in the offline standalone browser. The close Fed and north-camera angle illustrate the suspended band; the north-camera check is an evidence angle, not an extension of walkable space. The remaining browser walks are described in [the Dewey itinerary](south-dewey-evidence.md). Runtime controls and rails are unchanged.
