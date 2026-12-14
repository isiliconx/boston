# Passenger interiors

The same car that opens its doors contains the aisle, seats, ventilation and
trim you can see inside. A few small pieces are modeled differently on each
fleet. A Green Line fare reader is fixed beside the step well, for example,
not on the door that passes it. It is scenery, not a payment interface.

| Fleet | What to look for |
| --- | --- |
| Red and Orange, CRRC | The warm two-row diffusers, dark graphite aisle, marks where shoes cross the entrance, and different service panel and seat colours. The continuous ventilation recess softens and darkens across a lens joint. Read the route card, or look for the painted safety label and screws at a panel edge. |
| Blue, Siemens | Narrow longitudinal banks with dark navy molded seats, a polished curved edge, cool light, and a narrow kick panel under the seats. Above the bank, there are both route and locally composed arts cards. |
| Red, Bombardier 01800 | Longitudinal contoured banks with flecked upholstery rather than red plastic. The windowsill and door panel are satin steel; the inset upholstery breaks the lamp image reflected from the floor. |
| Green, Type 7 | Stainless handrails, dark loops, and dark walnut-print laminate on the operator's partition. The wood is a printed, sealed panel, not a plank texture. |
| Green, Type 8 Breda | Gray rubber, slit HVAC housing, stainless railwork and yellow edging at the raised ends. The small green exit card is under the destination board. |
| Green, Type 9 CAF | Deep green molded seats, ribbed dark rubber where the camera is close, and yellow bent guardrails beside the doorway. Turn around at the sealed bellows to see its sill and compression strips. |
| Mattapan, PCC | Dark bottle-green shells, warm lamp shades and thin chrome rings. The lamps still pick out warm spots on the carriage, not one even orange tint. |

The seats on Blue and 01800 use the same row decisions for the meshes, the
NPCs and the player’s **Sit** action. The right-hand Blue clear bay is in the
end seating area instead of occupying half the central row. The dimensions of
this bay, the fit-out details, and the amount of wear are reconstructions. These are not inventory seat counts:
the [MBTA 2010 Blue Book](https://www.cambridgema.gov/-/media/files/cdd/factsandmaps/transdata/mbta_bluebook_2010.pdf#page=18)
lists 35 seats per Siemens car, while the rendered count depends on the
modeled end layout and clearances.
Several fleets have had interior changes over their service lives; not every
car carries the same finish. Newspaper and advert graphics are newly drawn.

The light response is still calculated in the railcar's local space. A thin
sill and edge detach it from the side liner, so a platform light or the lamp
inside can read differently each side of the trim. In tunnels, the low lamp
reflection remains while outside lighting falls away; at speed each overhead
light patch moves with world position, not a fixed screen overlay. The
molded seats, rails, kick panels and step edges share material batches. The
nearest detail level retains screws and handles that distant stock omits.

### Visual references

Used for proportion, finish, equipment placement and visible signs, not as
runtime images or copied decals.

- [CRRC MA, Red Line vehicle](https://www.crrcma.com/product/red-line-transit-vehicle-for-bostons-mbta/) and [IliketrainsR211T, Red Line car 1906](https://commons.wikimedia.org/wiki/File:MBTA_Red_Line_1906_Interior,_August_2024.jpg).
- [Edward Orde, Orange Line CRRC car](https://commons.wikimedia.org/wiki/File:New_Orange_Line_Train_Interior_08.jpg).
- [4300streetcar, Siemens Blue cabin](https://commons.wikimedia.org/wiki/File:Siemens_MBTA_Blue_Line_700_series_interior_June_2025_2.jpg).
- [Pi.1415926535, 01800 interior](https://commons.wikimedia.org/wiki/File:MBTA_01800_series_car_interior,_October_2016.jpg).
- 4300streetcar's [rebuilt Type 7 3600 cab surround](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_Type_7_interior_front_view_March_2025.jpg), [Type 8 cabin](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_Type_8_interior_September_2026_2.jpg), and [Type 9 cabin](https://commons.wikimedia.org/wiki/File:MBTA_Green_Line_Type_9_interior_March_2025_1.jpg).
- [MBTA, onboard contactless equipment and use](https://www.mbta.com/news/2024-07-09/new-ways-pay-mbta-announces-contactless-payments-accepted-onboard-buses-green-line) and [APTA RT-VIM-S-021-10, Type 9 exit locator photograph, PDF p. 27](https://www.apta.com/wp-content/uploads/APTA-RT-VIM-S-021-10_R2.pdf#page=27).
- [4300streetcar, PCC #3260](https://commons.wikimedia.org/wiki/File:Interior_of_MBTA_PCC_3260_at_Mattapan_September_2026_1.jpg).

### Verification

`node --test test/train-saloon.test.js` checks player and commuter seating
alignment, mount clearance at step wells and door openings and exclusion of
fittings on low-detail consists. Existing seat raycasts, door clearance,
train-stair mesh and boarding tests also exercise the new furniture.
