# Park Street to Boston Common

Leave through the westbound Park Street headhouse (Boston Common, Exit 1). Turn toward the corner to see Park Street Church, then follow the inset red bricks uphill. The Shaw and 54th Regiment Memorial faces Beacon Street. From the Common's sidewalk, look across the street to the State House and its gilded dome. There are short walks toward the Visitor Center and across the park lawns. The church and State House are exterior views, not enterable buildings; the tour stays on the park side of traffic.

## What was reconstructed

| Piece | Approach |
| :--- | :--- |
| Grade and street alignment | The origin is GTFS doorway `door-pktrm-tremontw` at 42.35649, −71.062531. A crop of the existing MassGIS bare-earth DEM supplies elevation relative to the door. The headhouse landing is flattened locally; paths follow a continuous height field. Local positions use the game's 82,200 east metres and 111,100 north metres per angular degree. |
| Surrounding blocks | Road rows and building footprints were cropped from the existing survey tile packs into `src/landmark-common-data.js`. Landmark footprints and elevations frame the real crossings and sightlines, with a further low-detail survey crop supplying the skyline. Park Street has individually profiled historic façades, including Amory–Ticknor’s gables and iron balconies. Close Tremont commercial bays have divided glass, sills, fascia and awnings. The taller One Beacon Street is corrected to the published 154.5 m height and precast grid. The ordinary façades are interpretation, not exact replicas. |
| Boston Common | The concrete plaza has rounded lawn pockets, contrasting concrete repair panels and separate inset brick panels. The two-course Freedom Trail brick band follows the Park Street fence and continues uphill without segment gaps. Modeled close details include the trail medallion, mortar joints, granite parking and road edges, inset grilles, park lamps and benches, soil beds and street trees. Sod has locally anchored blades and multiple color scales. Beacon Street uses chipped markings, aggregate, tar repairs, drain grates and service covers; contact weathering is generated. Minor side paths are simplified. |
| Park Street Church | Red masonry, shallow curved portico, a grounded curved vestibule with brick infill and stone stoop, stepped glazing, clock dials, three louvered belfry stages and a tapering painted spire. The wider nave and narrow tower occupy their separate mapped footprints. |
| Shaw and 54th Regiment Memorial | Granite, bowed top cornice, a new modeled bronze low relief with two ranks and sculpted horse and rider, patina highlights, engraved front panels, brick apron and openwork granite parapet. The sculpture is an original low-relief interpretation, not a scan. The front lettering follows the [historic inscription](https://upload.wikimedia.org/wikipedia/commons/c/ce/The_State_house%2C_Boston%2C_Massachusetts_%28IA_statehousesboston00elle%29.pdf#page=23). |
| State House | Layered column bases, fluting and simplified Corinthian capitals, shuttered depths, pediment over the long portico, visible gilded standing seams, modeled flagcloth, a rusticated arcade, paired flights, planted borders and an iron gate with its hanging lantern. The Massachusetts emblem at game scale is simplified for legibility. |

## Reference views

- [MBTA GTFS](https://www.mbta.com/developers/gtfs) and [MassGIS lidar terrain](https://www.mass.gov/info-details/massgis-data-lidar-terrain-data) for the entrance and grading. [City GIS and tile provenance](city.md) for the surrounding streets and blocks.
- [Boston Common Master Plan, existing conditions](https://www.boston.gov/sites/default/files/file/2023/05/BCMP_chapter2.pdf#page=44) for the Park Street plaza, apron repairs, red brick insets and relationship of the trail to the ornamental fence. [Park Street historic district nomination](https://npgallery.nps.gov/GetAsset/7f2cce85-9912-4442-abb6-866665774a50#page=7), [Park Street façade photograph](https://commons.wikimedia.org/wiki/File:Park_Street_Boston_Massachusetts.jpg), and [SAH’s One Beacon Street entry](https://sah-archipedia.org/buildings/MA-01-BD6) with [Council on Vertical Urbanism dimensions](https://www.skyscrapercenter.com/boston/one-beacon-street/3703/) for the adjoining street faces and skyline.
- [National Park Service Freedom Trail route](https://www.nps.gov/thingstodo/walk-the-freedom-trail.htm) for the sequence and the Common-side approach. The virtual route is not an accessibility or navigation guide.
- [Westbound Park Street headhouse, July 2019](https://commons.wikimedia.org/wiki/File:Westbound_headhouse_at_Park_Street_station,_July_2019.JPG) and [Farragutful’s 2024 church photograph](https://commons.wikimedia.org/wiki/File:2024_Park_Street_Church_-_Boston_01.jpg) for the grade change, reddish nave and pale tower.
- [Rhododendrites’s Shaw Memorial approach](https://commons.wikimedia.org/wiki/File:Robert_Gould_Shaw_Memorial_2021.jpg) for the planted setting, relief silhouette and rail. [Christian David’s Common-to-State-House view](https://commons.wikimedia.org/wiki/File:Massachusetts_State_House_from_Boston_Common,_Boston,_Massachusetts.jpg), [gate close-up](https://commons.wikimedia.org/wiki/File:Massachusetts_State_House_Front_Gate.jpg) and the [Library of Congress HABS gates and stairs](https://www.loc.gov/item/ma0911/) for the layered entry. [State House at night](https://commons.wikimedia.org/wiki/File:Massachusetts_State_House_at_night.jpg) for the bright porch columns and much darker dome. [State flag specifications](https://www.mass.gov/regulations/950-cmr-3400-commonwealth-of-massachusetts-flags-arms-and-seal-specifications) for the referenced flag era.

The [Secretary of the Commonwealth history](https://www.sec.state.ma.us/divisions/cis/historical/state-house-today.htm) describes the original Corinthian columns.

No Boston reference image or video is projected into the walk. Foliage, grass and bark combine generated geometry with [licensed CC0 surface layers](foliage-daylight.md). The meeting house and paving also use [CC0 material detail](daylight.md#source-and-scope).

To render the same geometry from the authored viewpoints at walk height:

```sh
node tools/landmark-study.mjs common
```
