# Hosting Headway

**[Open the public game on GitHub Pages](https://isiliconx.github.io/boston/)**

This repository publishes the root of the [gh-pages branch](https://github.com/isiliconx/boston/tree/gh-pages). That branch contains only the tested web build and a .nojekyll marker. Changes to main do not replace the public game until a new build is promoted to gh-pages. This keeps experiments separate from the playable version.

The web build is static. This revision builds **16 files**: `index.html`, `assets/sim.js` and fourteen compressed binary packs. Serve them unchanged. The app unpacks the binary payloads itself, so do not label the `.bin` files as `Content-Encoding: gzip` unless the server has added a second compression layer. No server process, secret, or database is required. The source archive, QA tools, footage and offline player do not belong in the site's public document root.

## Build from a branch on another host

| Setting | Value |
| :--- | :--- |
| Production branch | `main` |
| Repository root | `.` |
| Node | 24 |
| Install | `npm ci` |
| Build | `npm run build` |
| Output directory | `dist` |
| Framework | None / Other |

For a quick preview without rebuilding, extract [Headway-Static.zip](https://github.com/isiliconx/boston/raw/refs/heads/main/release/Headway-Static.zip) and serve the directory containing `index.html`. For example, use `python3 -m http.server 4173 --bind 127.0.0.1` and visit [localhost:4173](http://127.0.0.1:4173/). Opening this index via `file://` can block the asset requests. Use the [single-file player](https://github.com/isiliconx/boston/raw/refs/heads/main/release/Headway-Play.zip) instead for offline play.

## Host options

**Cloudflare Pages.** Connect the repository with the settings above. The app needs only static hosting, no Pages Functions. [Preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/) let you try a branch without changing the main build. The largest file in this build is the 12.42 MiB aerial pack, below the [25 MiB per-file limit](https://developers.cloudflare.com/pages/platform/limits/).

**GitHub Pages.** Use a [custom Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) that publishes only `dist/`, or publish a dedicated branch whose root contains the complete output directory. The asset paths are relative, so a project URL such as `/boston/` is fine. The `docs/` folder here contains development notes, not the game.

**Vercel.** Choose the Other framework preset, set the output to `dist` and use the build command above. [Preview environments](https://vercel.com/docs/deployments/environments) work for branches, while `main` can track the public build.

## Before sharing a build

1. Load the map, open a station, and ride **Across the Charles**. Confirm the asset requests return their files, not the root HTML. Serve `.bin` packs as binary files. They hold gzip data that Headway decodes itself. Do not add a `Content-Encoding: gzip` header to the original pack bytes, which would cause browsers to decompress them before the app does.
2. Check **Live only** separately. Browsers must be allowed to connect to `https://api-v3.mbta.com` for vehicle positions and alerts. Optional weather goes to `https://api.weather.gov`. The live feed may legitimately be empty, stale, restricted or rate-limited. The timetable remains available.
3. Try a passenger and cab view with sound enabled. Return to the map and test a second route. Hardware acceleration and WebGL 2 matter far more for 3D frame rate than the choice of web host.
4. Deploy the full folder together and revalidate filenames on updates. The asset names do not have content hashes. Avoid marking them permanently immutable across builds.

The live game uses the default GitHub Pages address. No additional hosting account or custom domain is needed.
