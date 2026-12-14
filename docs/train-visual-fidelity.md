# Train visual reference notes

This pass is a procedural reconstruction. The photographs and video were used to judge proportions, materials, and visible hardware. None of their pixels or sounds ship with Headway Boston.

| Reference | Visible detail used |
|---|---|
| [Red Line 1906 interior by IliketrainsR211T, August 2024](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_1906_Interior,_August_2024.jpg) | Warm ceiling returns, glossy yellow poles, charcoal non-slip floor, pressed steel reveals, and route displays in molded cassettes rather than stickers on glass. |
| [Orange Line car 1420 interior](https://commons.wikimedia.org/wiki/File:CRRC_number_14_Orange_Line_car_1420_interior.jpg) | The orange seating, neutral liner, silver casing and work surfaces are distinct from the red car. |
| [Blue Line 0700 cab](https://commons.wikimedia.org/wiki/File:MBTA_Blue_Line_0700_operator%27s_cab.jpg) and [operator's controls](https://commons.wikimedia.org/wiki/File:MBTA_Blue_Line_0700_operator%27s_controls.jpg) | Coiled PA handset lead, satin-steel equipment cabinet and recessed latch, dark control panel, black seals behind windshield, and separate satin and rubber edges around the desk. The in-game control positions and text are still a usable approximation, not a reproduction of the real operating desk. The [modern Blue Line fronts at Aquarium](https://commons.wikimedia.org/wiki/File:MBTA_Blue_Line_Trains_at_Aquarium_(April_2025).jpg) carry the numerals on the outer windshield. The game renders them from the platform side rather than as mirrored lettering inside the cab. |
| [Type 9 interior, March 2025](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_Type_9_interior_March_2025_1.jpg) | Staggered heater perforations under the green seat shells and restrained silver edge trims. |
| [Red Line 1900 door video](https://www.youtube.com/watch?v=Jms2uF3-gj8) | Gasket and pocket depth, lower scuff plate, and multiple visibly different threshold surfaces. The existing interlocks, opening widths, door timing and motion were not changed. |

The car-local lighting separates the warm response to the ceiling diffusers from shaded door returns, the underside of the sill, and brushed kick surfaces. Grille perforations are mipmapped procedural textures rather than individual modeled holes. Exterior bodies, door clearances, walk boundaries, and the driver’s interaction mesh do not depend on the added cosmetic parts.
### The 01700-series cab

Compare [01717 approaching Kendall/MIT, July 2026](https://commons.wikimedia.org/wiki/File:Inbound_MBTA_Red_Line_1700-series_train_at_Kendall_MIT_July_2026.jpg) and [the Longfellow Bridge view, November 2019](https://commons.wikimedia.org/wiki/File:Ashmont-bound_train_on_the_Longfellow_Bridge,_November_2019.jpg). The older car now has its own raised cream cap, narrower center door glass, external handles, open steel frames around the lower lamps and a white-on-red destination roll. Its upper and lower red classification lights are distinct from the trailing markers and can stay lit with the white headlights. The driver’s single wiper pivots from above the window. The parked blade and the moving blade now agree on where it stops. In rain the dry patch follows the two blade tips, including on the first stroke, instead of clearing a generic oval all at once. Switching off lets the blade park and the glass gradually wet again.

The mesh is proportioned by eye, not built from shop drawings. This does not identify a train’s equipment when its live consist label is absent. It changes the visual model, not the dispatch logic.

### Departing lamps

Compare a departing train against the tunnel arch and wall in the [Kendall/MIT southbound reference](https://commons.wikimedia.org/wiki/File:Kendall_MIT_Southbound_MBTA_Red_Line_Platform,_June_2024.jpg). On Balanced and High, the real-time pass now estimates the local red spill from the actual moving lamp meshes, including the second, lower bank on CRRC and 01700 equipment. It does not affect the driver's headlamp setting. The photographed color and apparent spread depend on the camera and its exposure: the values are visual approximations, not measured photometry. `test/marker-light.test.js` checks that movement, culling, unloading and cab reversal affect the field.
Run `node tools/wiper-check.mjs` with a WebGL2-capable Chromium installation to compare the actual rain fragment mask with a dense raster of the moving blade at six points of the first sweep.
