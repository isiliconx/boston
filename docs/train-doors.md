# Passenger door and carriage details

On close views, the CRRC sliding leaves recede into a fixed jamb instead of cutting across the neighboring trim or window. The portal has rolled stainless lips, dark guide channels, a rounded inner cheek, a top roller cover, separate faces on the central rubber seal, and a grooved threshold with flush fixings. The per-side red door indications still follow the usual state. The Red and Orange cars also have yellow caution plates and a modeled passenger intercom near an end vestibule. The intercom and staff fittings are props, not extra operating controls.

The long CRRC roof ribs are geometry, not painted stripes. Blue, Green and legacy Red retain their stock-specific layouts and have the quieter threshold profile where no stairwell is present; the PCC keeps the original two-panel fold and gains visible hinge knuckles on its leading car.

**Mattapan PCC:** Each of the four panel pairs now folds into a square post where the orange skirt curves back toward the car. The return panels bridge that change in depth without widening the opening or covering the two stair treads. [Bowdoin’s short platform](terminal-tracks.md) uses a different release at every eligible pair of Blue Line doors.

## Evidence

Original detail studies, not assets in the game:

- [Red Line car 1906 interior, August 2024](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_1906_Interior,_August_2024.jpg): tall brushed cheeks, slim caution plates and red door indication hardware; older smooth simulation panels had missed the separate pieces.
- [Orange Line car 1420 interior](https://commons.wikimedia.org/wiki/File:CRRC_number_14_Orange_Line_car_1420_interior.jpg): passenger intercom, closed-door liner, glazed guard and silver sill.
- [Open Orange Line car at Forest Hills](https://commons.wikimedia.org/wiki/File:Forest_Hills_MBTA_Orange_Line_Station,_April_2024.jpg) and [at Tufts Medical Center](https://commons.wikimedia.org/wiki/File:Forest_Hills_bound_MBTA_Orange_Line_train_at_Tufts_Medical_Center_April_2025.jpg): recessed jamb channels around open leaves, exposed threshold, discrete exterior red lamps and long roof ribs.
- [Siemens Blue car interior](https://commons.wikimedia.org/wiki/File:Siemens_MBTA_Blue_Line_700_series_interior_June_2025_2.jpg), [Type 9 interior](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_Type_9_interior_March_2025_1.jpg), [01800 Red interior](https://commons.wikimedia.org/wiki/File:MBTA_01800_series_car_interior,_October_2016.jpg), and [PCC 3260 interior](https://commons.wikimedia.org/wiki/File:Interior_of_MBTA_PCC_3260_at_Mattapan_September_2026_1.jpg) establish which materials, floor/step treatment, and door construction should not be carried across from CRRC.

## Verification

The opening width, side selection, vehicle and platform datums, door interlock and traversal timing are unchanged. The pocket mask clips at the stationary jamb and is applied to the matching shadow shader. It uses one per-instance value with shared batch geometry on close-range CRRC cars only; low-detail vehicles skip the pocket shader and extra trim. Isolated Chromium checks covered closed, partial and open states, including the opposite side and a partial-open shadow pass.

Run `node --test test/train-door.test.js`, `node tools/train-check.mjs`, and `node tools/train-boarding-check.mjs` for the leaf/curb envelope and traversal checks. This is an appearance model, not a dimensional record of the actual equipment or a maintenance guide.
