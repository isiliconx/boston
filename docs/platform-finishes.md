# Trackside surface and lighting pass

The yellow edge is now a small-scale molded panel, not painted dots. Each
.49 m repeat contains nine rounded, truncated domes. The geometry still
has a level physical surface: height and traction values for walking and
boarding haven't moved. Lower caps, accumulated dirt in the collars and
random wear on the crowns are part of the textured relief. Edge joints
and the granitic chamfer remain visually separate.

The tile and floor shaders combine two scales of detail. Grout bevels,
small chips, stone grains and abrasions come from procedural color and bump
maps. A second, low-frequency field based on the surface's actual world
coordinates changes color and gloss across neighbouring repeats. This
preserves the shape of the tile joints without giving every tile bay the
same plaster stain. Existing attributed public domain/CC0 maps are retained;
the added graphics and variation are generated locally.

Light is precomputed into the station mesh from the position, beam
direction, size, spread, and warm/cool bias of the actual modeled lights.
The two platform edges use the same precomputed field; the visible underside
of the lip is more heavily screened by the slab. Walls hold a short contact
shadow at their base. Furniture and structural supports remain mapped to
the feet that cast their deck occlusion. At Park Street Under, the ribbed
concrete vault, segmented diffuser housings, contact strips, and shallow
granite skirting carry distinct gloss and shadow. These light fields do
not add scene lights or draw passes.

## Visual references

- [IliketrainsR211T, Kendall/MIT southbound, June 2024](https://commons.wikimedia.org/wiki/File:Kendall_MIT_Southbound_MBTA_Red_Line_Platform,_June_2024.jpg)
- [Park Street southbound platform, July 2024](https://commons.wikimedia.org/wiki/File:Park_Street_Southbound_MBTA_Red_Line_Platform,_July_2024.jpg)
- [Park Street center platform, August 2024](https://commons.wikimedia.org/wiki/File:Park_Street_MBTA_Red_Line_Island_Platform,_August_2024.jpg)
- [United States Access Board: detectable warning surfaces](https://www.access-board.gov/ada/guides/chapter-7-communication-elements-and-features/#detectable-warnings-section-705)
- [MBTA Arts on the T](https://www.mbta.com/arts) for where installed art lives. The in-game Park graphic is original and does not reproduce the station's mosaic.
