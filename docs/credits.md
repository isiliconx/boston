# Asset and software credits

Transit data provided by MassDOT / MBTA. This is an unofficial work. See [the transit dataset notes](transit-data.md) and [geographic sources and terms](city.md) for source URLs, attribution, validity and data transformations. © OpenStreetMap contributors. OSM-derived track corrections and platform attributes are licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The source archive contains the corresponding data and processing scripts.

## Light and materials

The following sources are provided by [Poly Haven under CC0](https://polyhaven.com/license). The sky has been linearized, quantized and delta-encoded for local playback. Material images are local WebP conversions; additional surface response, procedural relief, weathering and lighting come from the renderer.

- [Cloud Layers](https://polyhaven.com/a/cloud_layers), Greg Zaal.
- [Asphalt 04](https://polyhaven.com/a/asphalt_04), Jenelle van Heerden and Sergej Majboroda.
- [Concrete Wall 008](https://polyhaven.com/a/concrete_wall_008), Dario Barresi and Charlotte Baglioni.
- [Gravel Floor 03](https://polyhaven.com/a/gravel_floor_03), Charlotte Baglioni.
- [Meeting house and waterfront brick, Harborwalk and slabs](daylight.md#source-and-scope), Rob Tuytel and Charlotte Baglioni.
- [Copley stone and paving](landmark-copley.md#material-provenance), material-by-material credits and conversion notes.
- [Foliage, bark and ground layers](foliage-daylight.md), source links, credits and preparation notes.

The new turf also uses [Grass 001](https://ambientcg.com/view?id=Grass001) from ambientCG, CC0. See [the turf conversion](foliage-daylight.md) for channel names and sizes.

Optional observations: [National Weather Service / KBOS](https://api.weather.gov/stations/KBOS/observations/latest). Solar position is an approximation derived from [NOAA equations](https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF).

## Architecture, people and city

- [Station surfaces, archival art and reference studies](stations.md). The historical material inside Kendall is sourced separately from the present-day study photos.
- [Animated riders](people.md) and [geographic layers](city.md), including the Massachusetts aerial imagery. These are not live photographs of passengers or current crowd counts.
- [Vehicle reference studies](train.md) and [cab and platform details](platform-life.md).

## Sound

[Recording sources, creators, license links, and editing details](audio.md) are part of this distribution. The sound pack includes CC0, CC BY 2.0 and CC BY-SA 4.0 recordings; see the per-clip table for attribution and terms. Share-alike adaptations retain the indicated license. The cue manifest identifies clips and transformations; the source archive includes the individual compressed samples. Speech is locally synthesized, not a recording or clone of a specific announcer.

## Browser software

[Three.js](https://threejs.org/) and the [meshoptimizer decoder](meshoptimizer-MIT.txt) are distributed under MIT. [Inter](https://rsms.me/inter/) and [IBM Plex Mono](https://github.com/IBM/plex) use the SIL Open Font License. See [the bundled notices](third-party.txt), which are also available in the application's Sources panel. The app embeds Latin font subsets from Fontsource. No font service or mapping SDK is loaded at runtime. Node, npm, esbuild, Playwright, Python geoprocessing utilities, FFmpeg and speech-generation tools are development tools, not required by the delivered browser file. Original simulation code and authored artwork are not a grant of rights in any third-party asset, mark or recording.
## Rush Hour preview

- [Historical ridership and coach occupancy](crowding.md): Massachusetts Bay Transportation Authority (MBTA) Fall 2025 rail demand, the December 2025 Mattapan program presentation, and optional live V3 coach reports. Trends are not individual rider records.
- [Exit walks](station-visits.md), [hall studies and visual references](visit-halls.md), [street views](fare-outlook.md) and [Coolidge Corner](coolidge-corner.md). The reference photographs are linked for study, not embedded as texture sheets or distributed footage.
- [Tree cover and offline mask](woodland.md): NOAA Office for Coastal Management, Coastal Change Analysis Program, 2021, via the Massachusetts Executive Office of Energy and Environmental Affairs. Silhouettes are original procedural artwork.
- [Street vehicles and clearance](road-traffic.md), [wheelsets](train-running.md), [thresholds](train-doors.md), [track surface](rail-surfaces.md) and [driving](manual-physics.md).
