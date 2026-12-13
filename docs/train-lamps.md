# CRRC Red and Orange car ends

This pass recreates the visible shape and operation of the CRRC ends in the simulator. Dimensions are approximate measurements from images, not engineering drawings.

- [Red Line car 1904, Jack Cao](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_1904.jpg) shows the widely spaced upper/lower triple red LED banks, the comparatively inboard sealed white projectors, the amber rooftop telltale, and large pale number between the door rails.
- [Red Line CRRC at Central Square](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_number_4_cars_entering_Central_Square_station.jpg) shows both red banks and white leading beams under station lighting.
- [Orange Line at Chinatown](https://commons.wikimedia.org/wiki/File:Northbound_MBTA_Orange_Line_train_at_Chinatown_station.jpg) shows the higher lower red banks, white projectors on the line below the guard rails, the warmer field around the amber dot matrix, and the shape of the open-braced guards.
- [Orange Line production and platform reference](https://www.americanmanufacturing.org/wp-content/uploads/2020/10/MBTA-CRRC.jpg) and [WBUR exterior reference](https://www.wbur.org/news/2022/08/03/mbta-orange-line-shutdown) are context for paint, glazing, and exposed steel.

Production uses only generated geometry, materials, and a programmatically rasterized destination display. No photo pixels or agency insignia are included.

Both operating ends have the red marker banks. The white projector and small rooftop amber telltale are active at the leading end only; a trailing end has unlit projector hardware. White-projector brightness remains connected to the existing cab headlight control. The analytic scattering inside each lens is a surface shader on opaque, depth-tested geometry. The game's existing optical pass scatters the visible HDR pixels rather than adding a glow sprite that could see through a tunnel wall. At low quality, physical lenses stay visible without requiring that postprocessing pass. The train shader does not change tunnel lighting or headlight throw, which stay controlled by the existing scene lighting.

## Verification

Run `node --test test/train-lamps.test.js` and `node tools/train-check.mjs` for layout, active-end states, brightness handling, stock envelopes, and operator-facing shape regression coverage. The isolated render checks compared the two fleet faces, bright versus off headlights, a blocked line of sight, and the cab interior; the bridge scene verifies the behaviour in the game's real lighting and postprocessing.
