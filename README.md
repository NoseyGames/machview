# Flyflix recovered frontend

Browser-delivered frontend recovered from **https://flyflix.app/** on **November 26, 2026**. This repository contains the complete JavaScript and CSS files captured from that deployment, with the three embedded service configuration literals replaced by local runtime configuration. It also contains readable copies, supporting images/icons, an application map, and verification results.

This is a recovery of a deployed browser artifact. The original authored React/TypeScript project, build configuration, Git history, server code, database policies/migrations, and streaming-provider implementations were not exposed by the site. Adjacent `.js.map` and `.css.map` requests returned HTML rather than source maps.

## Run locally

Use Node.js 24 or newer and npm:

```powershell
npm ci
Copy-Item config.example.json config.local.json
# Edit config.local.json with your own TMDB read access token and Supabase public configuration.
npm start
```

Open **http://127.0.0.1:4173**. The local server binds only to the loopback interface and supports SPA deep links. Without service configuration, guest storage and settings remain available; catalog requests require a TMDB API read access token, and account/community features require a compatible Supabase project.

Configuration can also be supplied through `TMDB_READ_ACCESS_TOKEN`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. Only browser-facing public configuration belongs here. `config.local.json`, `.env`, and generated `dist/` are ignored by Git. A build writes these public values into `dist/config.js`, which the browser loads before the application bundle.

```powershell
npm run build
npm run verify
```

`build` packages the captured frontend; it does not recreate the original development build. For static hosting, upload `dist/` and configure SPA fallback. A Cloudflare Pages `_redirects` file is included. No deployment is created by these commands.

For browser verification on another OS or browser installation, set `BROWSER_PATH` to a Chromium/Chrome/Edge executable. The verification script uses synthetic TMDB responses and blocks external iframe playback. It does not need real service credentials or download any video.

## Repository map

| Path | Contents |
| --- | --- |
| `public/` | Runnable captured frontend, configuration injection, icons, and images |
| `recovered/index.pretty.js` | Entire readable sanitized JavaScript bundle, including embedded dependencies |
| `recovered/styles.pretty.css` | Readable copy of the complete captured stylesheet |
| `recovered/application-analysis.js` | Selected API, player-builder, and route declarations for inspection; not independent modules |
| `recovered/embedded-notices.txt` | License/copyright comments carried by the shipped bundle |
| `analysis/REPORT.md` | Architecture, client API contracts, playback, storage, evidence, and known gaps |
| `analysis/symbols.json` | Exact original UTF-8 byte ranges and readable line numbers for 28 named functions |
| `analysis/routes.json` | 16 explicit routes and the wildcard fallback recovered from the route table |
| `analysis/asset-manifest.json` | Original/committed SHA-256 identities, captured URLs, unavailable files, and modifications |
| `analysis/verification.json` | Static integrity checks and six local browser scenarios |
| `analysis/local-home.png` | Screenshot of the local frontend using clearly labeled synthetic metadata |
| `scripts/` | Capture, recovery, build, local server, verification, and private-repository helper |

The full recovery process can be repeated with `npm run capture` followed by `npm run recover`. Captures are kept in the ignored `.capture/` directory because they preserve original service configuration. `npm run recover` needs that capture and is not required to run the already recovered frontend from a fresh clone. A later capture can represent a different deployment.

## What was verified

- The original public home page rendered and made 25 successful HTTP requests in one recorded browser session, including six TMDB requests.
- All 19 committed capture-derived assets match their recorded repository hashes.
- The original and sanitized bundle parse successfully. The readable bundle matches the runnable sanitized bundle after AST normalization that ignores source coordinates/comments and flattens associative logical-expression grouping.
- The local server served all 16 explicit route deep links and returned 404 for a missing static asset.
- A temporary browser exercised home rendering, Movies navigation, persisted settings, guest bookmark loading, search results, and watch-page player URL construction with synthetic API fixtures. No uncaught browser exceptions occurred.

Live account registration/login, password reset, Supabase persistence/community features, and actual video playback were not exercised. The repo contains no original service keys. The full REA semantic analysis hit its 1024 MiB worker limit; a focused analysis of extracted declarations completed, and complete-bundle syntax/provenance checks were performed separately. These limits are recorded in `analysis/rea-summary.json`.

Captured application content retains its original attribution. This repository does not assign a new blanket license to the recovered Flyflix application or its assets. Embedded dependency notices are preserved.
