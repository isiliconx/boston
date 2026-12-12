# Platform signs

The in-world boards repaint the existing modeled display faces; mounting, double-sided placement, platform clearance and emissive material stay part of the station asset. There is no extra in-world mesh or duplicate housing. An original amber matrix typeface draws the station/destination, route, and mode. There is no per-frame flicker or autonomous data request. A canvas is updated only when its displayed wording changes.

- **Onboard:** Station and line/direction, no prediction.
- **On the platform, live:** A matching trip and directional platform with a public vehicle report no more than 45 seconds old is eligible for a position-derived **LIVE EST**. No report or a lost signal shows a no-report message, not a timetable prediction.
- **On the platform, timetable:** **SIM TIMETABLE** clearly labels the saved schedule estimate.
- **Last stop:** A terminal without an onward boarding match shows no onward train.

Reference: the [MBTA/MassDOT Measuring Left-Behinds on Subway report](https://www.mass.gov/doc/measuring-left-behinds-on-subway/download#page=1) shows a hanging LED next to an Orange Line direction sign; the [MBTA accessibility guide](https://www.mass.gov/doc/mbta-access-in-motion-english/download#page=12) describes illuminated real-time displays as a platform accessibility feature. [MBTA Digital Ride](https://tid.mbta.com/work/) also uses other screen hardware, including E-Ink at some Green Line surface stations. This simulated hardware style should not be read as a catalog of the current device at every stop.
