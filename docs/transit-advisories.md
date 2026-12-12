# Dec. 12, 2026 MBTA service advisories

These are the dated facts available when building the Winter 2027 system, not permanent simulator rules. The **Simulated** mode should retain playable canonical stops and explicitly note known bypasses. The **Live** view should prefer current public service alerts and observed vehicles. Render headlines as text, not HTML. No shuttle buses or other bus routes are simulated.

| Route | Canonical stop/segment | Status from official MBTA V3 Alerts |
| --- | --- | --- |
| Green E | Symphony (`place-symcl`) | Closed both ways since June 6 for accessibility reconstruction, with reopening expected in 2029. Planned trips bypass it. [Official alert 1026060](https://api-v3.mbta.com/alerts/1026060). |
| Green C | Kent Street (`place-kntst`) | Permanent closure scheduled for December 14 at the 03:00 EST service-day boundary. It remains in the base static archive’s canonical route; do not present it as a current boarding stop after the effective time. [Official alert 1049737](https://api-v3.mbta.com/alerts/1049737). |
| Green C | Hawes Street (`place-hwsst`) | Inbound only bypass until December 13 at 03:00 EST. [Official alert 1044547](https://api-v3.mbta.com/alerts/1044547). |
| Green C | Summit Avenue (`place-sumav`) | Inbound only bypass until December 13 at 03:00 EST. [Official alert 1044549](https://api-v3.mbta.com/alerts/1044549). |
| Blue | Orient Heights to Bowdoin (including downtown tunnel) | Rail service suspended December 12 03:00 to December 21 03:00 EST. Rail continues Wonderland to Orient Heights. The full line remains playable in simulated mode. [Official alert 1045516](https://api-v3.mbta.com/alerts/1045516). |

The machine-readable adapter exports `fetchServiceAlerts({signal})`. An alert contains route IDs, GTFS stop and parent-station IDs, and `entities` with separate route/stop/direction associations. A null direction means not restricted by direction. `periods` are [UTC Unix start, UTC Unix end) pairs, with null for no date bound. `phase` is `current` or `upcoming` at fetch time; refresh roughly every two minutes when needed. Calls can be shared across views. An absent result or failed network request does not imply normal service.
