# Machview

A dark movie and TV discovery interface with saved watchlists, 47 player sources, and app-owned ads removed. The Machview identity includes a new wordmark, M icon, install icons, placeholders, share image, and a charcoal/off-white theme. Browser titles, legal copy, installation instructions, exports, and client storage use the Machview name.

## Homepage

The home page uses a compact introduction/search area and a contained split feature card. Its desktop height is 300px; the image occupies one side, and the catalog begins about 608px down a 1440px desktop viewport. Mobile uses a 170px image above concise title controls. Homepage browsing/search/watchlist links replace the floating mobile dock on this page, keeping posters unobscured.

The visual direction draws on typography and hierarchy from [Apple](https://www.apple.com/apple-tv/), restrained framing and spacing from [Vercel](https://vercel.com/), and editorial composition reviewed through [Awwwards](https://www.awwwards.com/websites/dark/). No reference assets, logos, source, or copy are reused. `DESIGN.md` records the decisions, and `brand/homepage.js`/`brand/homepage.css` are the authored page sources.

GSAP provides a short entrance; Lenis is the only smooth-scroll engine, scoped to home and destroyed on navigation. Reduced-motion preferences bypass both. Libraries are pinned and self-hosted, and the page remains usable if the optional motion layer is unavailable. The search field supports Ctrl/Cmd+K.

This project is based on a browser-delivered deployment captured on **November 26, 2026**. Original source provenance and limitations are recorded in `analysis/REPORT.md`. Service configuration is local, and the captured source's community/contact links have been removed.

This is a recovery of a deployed browser artifact. The original authored React/TypeScript project, build configuration, Git history, server code, database policies/migrations, and streaming-provider implementations were not exposed by the site. Adjacent `.js.map` and `.css.map` requests returned HTML rather than source maps.

## Run locally

Use Node.js 24 or newer and npm:

```powershell
npm ci
Copy-Item config.example.json config.local.json
# Edit config.local.json with your TMDB read access token.
npm start
```

Open **http://127.0.0.1:4173**. The local server binds only to the loopback interface and supports SPA deep links. Watchlists, history, and preferences use browser storage. Catalog requests require a TMDB API read access token. There is no account, database, or cloud-sync service.

Configuration can also be supplied through `TMDB_READ_ACCESS_TOKEN`. `config.local.json`, `.env`, and generated `dist/` are ignored by Git. A build writes the browser-facing configuration into `dist/config.js`, which loads before the application bundle. Supabase configuration and its bundled SDK have been removed.

Set `SITE_URL` (or `siteUrl` in local configuration) to your deployed origin for canonical/share metadata. The local default is the active loopback server. Optional `CONTACT_EMAIL` supplies your contact address; none is invented.

Existing guest watchlists, history, and preferences are imported into `machview-*` storage keys on first load. Existing Machview values take precedence. The source namespace is retained only in the migration helper and provenance records.

Capture-based credential recovery has been retired. The local TMDB configuration is preserved when removing the old backend. Historical investigation records contain field names and fingerprints, without literal credentials; the public build reads only its deployment environment.

## Browser-only saves

There are no sign-up, sign-in, password-reset, public list, profile, like, or cloud-sync features. Existing guest watchlists (`machview-local-bookmarks`), history (`machview-watch-history`), and player preferences keep their storage keys. The menu exposes My List, History, Settings, installation, and JSON import/export. Saving a full collection merges its titles into the local watchlist. The legacy `/auth` URL redirects to My List, and old public-list URLs show an explanatory page without contacting a backend.

Browser saves are specific to the browser and site address. JSON export/import provides backups and transfer between browsers. `npm run test:storage` checks format compatibility, persistence helpers, deduplication, history limits, and removal of the account SDK. `npm run verify` also exercises bookmark add/remove/reload, JSON import/export, collection saving, the account-free menu, and zero backend requests with synthetic movie metadata.

## Added player sources

The watch registry contains **47 sources**. The original 27 retain their order, starting with Server 1. Twenty appended entries form an expandable **Backup sources** group, which opens automatically when fallback reaches a backup. The full list is still manually selectable. The Settings registry contains the same IDs; playback always starts at Server 1.

| Provider | Official endpoint documentation |
| --- | --- |
| VidRock | https://vidrock.net/ |
| Vidora | https://vidora.ac/ |
| EmbedWave | https://embedwave.cc/docs |
| AutoEmbed | https://autoembed.me/ |

The 20 backups are BingeAPI, ScreenScape, PStream, Viduki 1–3, Vidy, VidZee, VidSpark, VidLux, VidFlix Club, SuperEmbed, VidSrc.to, CinemaOS, Mapple, VidSuper, PrimeSrc, and alternate VidRock, VidBolt, and VidSrc hosts. Existing provider IDs are deduplicated; alternate domains remain separate named mirror entries. BingeAPI's internal servers are handled inside its own player, rather than being duplicated as individual Machview sources.

`provider-additions.json` contains 24 additions: the four previous integrations above and the 20 backups. It records movie/TV templates, names, source links, evidence, and grouping. [BingeAPI](https://bingeapi.com/docs/) and [PrimeSrc](https://primesrc.me/) document their public embed routes. The remaining new templates come from the November 27 user-supplied directory of public CineShine/MovieOrca observations. Source-observed templates are labeled separately from provider documentation. PrimeSrc uses TVMaze episode numbering, which can differ from TMDB.

No recovered TMDB keys, session-ticket APIs, blocked internal APIs, opaque delivery URLs, or site-specific scraper routes were added. The existing configured TMDB credential supplies catalog data. `npm run recover` applies source additions to the captured bundle and regenerates readable copies. Fixture checks cover URL assembly, movie/TV selection, and ordered fallback through every appended backup. These checks do not establish upstream playback availability or ads inside third-party players. The sandbox remains enabled; a provider may reject that restriction.

## Ads and player isolation

The Play-triggered ad script is removed, and the Ads settings section is removed. `noAds` is always enabled, including when old saved preferences contain `noAds: false`. Playback starts with Server 1 and follows the ordered fallback described below; servers remain manually selectable. External players control their own in-player content.

Both player layouts defer external player requests until a deliberate Play or Download action. Selecting a source before Play does not load it. Every player is sandboxed without popup or top-navigation permissions and uses `no-referrer`. The page's Content Security Policy permits only same-origin scripts, blocking external ad-script injection in the parent page. The VidVault download view retains its existing download permission.

Ads rendered inside a cross-origin provider's own player, including video ads, remain controlled by that provider. The parent app cannot remove those elements or inspect their content. Actual remote playback has not been validated as ad-free.

## Ordered player fallback

Every title and TV episode starts on Server 1 (CineSrc), regardless of an older saved preferred-server value. After Play, an explicit failure from the active player advances through the watch page's server order. Repeated errors from the same attempt cannot skip servers, and messages from unrelated origins/windows or replaced frames are ignored. The last server stops with a retry action; the list never wraps automatically. Manual selection, **Try next server**, and **Try again** remain available. TV fallbacks retain the current season and episode.

CineSrc's documented `cinesrc:error` event triggers fallback ([provider event documentation](https://cinesrc.st/docs)). Common explicit player error envelopes are also recognized. Embedded pages are cross-origin, so a provider that displays an error without sending a message cannot be inspected by the parent app. An iframe load, silence, buffering, or an autoplay restriction does not prove a title is missing and does not trigger a timed switch. Those providers can be advanced manually.

The authored logic lives in `brand/player-fallback.js`; `scripts/player-fallback.cjs` applies the integration during recovery. `npm run test:player` checks ordering, exhaustion/retry, duplicate and stale signals, source/origin validation, title/episode resets, frame errors, and listener cleanup. For browser checks, `npm run qa:player` serves a copy of the built app on port 4177 and controllable player fixtures on port 4178. That harness rewrites only its in-memory test bundle and uses synthetic metadata and local iframe messages; no video providers or account services are contacted.

```powershell
npm run build
npm run test:player
npm run verify
npm run qa:home # Optional live-artwork visual/accessibility review; needs configured TMDB access.
```

`build` packages the captured frontend; it does not recreate the original development build. For static hosting, upload `dist/` and configure SPA fallback. A Cloudflare Pages `_redirects` file is included. No deployment is created by these commands.

For browser verification on another OS or browser installation, set `BROWSER_PATH` to a Chromium/Chrome/Edge executable. The verification script uses synthetic TMDB responses and blocks external iframe playback. It does not need real service credentials or download any video.

## Cloudflare Pages and SEO

The Pages project uses the private `NoseyGames/machview` repository, production branch `main`, framework preset **None**, build command `npm run build:cloudflare`, and output directory `dist`. Node 24 is selected by `.node-version`. The intended canonical origin is `https://machview.pages.dev`; set `SITE_URL` when deploying to a different production origin.

The production build deliberately ignores `config.local.json`. Configure `TMDB_READ_ACCESS_TOKEN` in Cloudflare for the catalog and title metadata; optional `CONTACT_EMAIL` supplies a contact address. No Supabase project, database credentials, or account service is needed. Without a TMDB token, browser saves remain available but catalog metadata is unconfigured. No captured service credentials are committed or automatically published.

SEO adds route-specific HTML titles/descriptions and social previews, one canonical URL per title (excluding tracking and season/episode queries), one robots directive, a canonical sitemap, crawlable navigation, proper unknown-route 404 responses, and noindex rules for search/private/shared-list pages and preview deployments. Pages advanced-mode code in `seo/worker.mjs` serves the same HTML to visitors and crawlers. Configured TMDB metadata enriches title pages and the sitemap at the edge. Structured data uses real title information and omits the captured invented review count. These are technical SEO improvements; search engines control crawling, indexing, and ranking.

`npm run test:seo` builds production assets and runs eleven deterministic SEO/Pages tests. `npm run build` retains local configuration for local development. Cloudflare Git integration rebuilds production on pushes to `main`.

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
| `provider-additions.json` | 24 added source definitions, including 20 grouped backups, URL templates, and evidence links |
| `analysis/service-inventory.json` | Recovered service field names, exposure classifications, and fingerprints; no literal values |
| `analysis/service-validation.json` | Read-only TMDB token validation and untested-service status |
| `analysis/provider-documentation.json` | Provider documentation inspection status and endpoint templates |
| `analysis/verification.json` | Static integrity checks, 48 added movie/TV URL cases, and fixture browser scenarios covering selection, automatic fallback, storage, and ad removal |
| `analysis/local-home.png` | Screenshot of the local frontend using clearly labeled synthetic metadata |
| `analysis/machview-desktop.png` | Machview desktop preview with live TMDB artwork |
| `analysis/machview-mobile.png` | Machview mobile layout with live TMDB artwork |
| `analysis/homepage-qa.json` | Desktop/mobile/reduced-motion geometry and automated accessibility findings |
| `analysis/design-review.md` | Independent visual-review scores, applied fixes, and remaining measurement limits |
| `DESIGN.md` | Reference analysis, homepage concept, layout and motion decisions |
| `brand/` | Brand direction, theme, migration helper, and newly authored assets |
| `scripts/` | Capture, recovery, build, local server, verification, and private-repository helper |

The full recovery process can be repeated with `npm run capture` followed by `npm run recover`. Captures are kept in the ignored `.capture/` directory because they preserve original service configuration. `npm run recover` needs that capture and is not required to run the already recovered frontend from a fresh clone. A later capture can represent a different deployment.

## What was verified

- The original public home page rendered and made 25 successful HTTP requests in one recorded browser session, including six TMDB requests.
- All 19 committed capture-derived assets and 11 added public assets match their recorded repository hashes.
- The original and sanitized bundle parse successfully. The readable bundle matches the runnable sanitized bundle after AST normalization that ignores source coordinates/comments and flattens associative logical-expression grouping.
- The local server served all 16 explicit route deep links and returned 404 for a missing static asset.
- The watch/settings registries contain the same 47 unique source IDs. The original 27 remain in order, and all 48 added movie/TV URL cases match their configured templates.
- The browser report records passing checks for contained feature/catalog geometry, homepage search/keyboard focus, motion lifecycle/reduced motion, branding, browser storage and JSON transfer, navigation, preferences, movie/TV source selection, automatic fallback through all 20 backups, and ad-removal controls. Catalog responses and player pages use fixtures; external video playback is blocked during these checks.
- Visual QA used live TMDB artwork on desktop, mobile and reduced-motion mobile; no horizontal overflow or automated WCAG-tagged accessibility violations were found. Unnamed inherited icon controls were fixed. This is an automated check and visual review, not a full accessibility certification or throttled performance benchmark.

Account and cloud/community features have been removed. Actual third-party video playback has not been validated. The Git repository contains no literal original service keys. The original REA semantic analysis hit its 1024 MiB worker limit; a focused analysis of extracted declarations completed, and complete-bundle syntax/provenance checks were performed separately. These historical limits are recorded in `analysis/rea-summary.json`.

Captured application content retains its original attribution. This repository does not assign a new blanket license to the captured application or its content. Embedded dependency notices and source provenance are preserved. Brand design notes and unslop design-review attribution are in `brand/BRAND.md`.
