# Machview reconstruction and verification record

Current runtime update: Supabase, its bundled SDK, authentication, and cloud/community operations have been removed. Watchlists, history, collection saving, imports/exports, and player preferences now use browser storage. The Supabase contracts below describe the original captured application for historical reference; they are not deployment requirements. TMDB remains the catalog integration.

Original captured deployment: https://flyflix.app/

Current application identity: Machview
Capture date: November 26, 2026  
Evidence rungs: **read** for static implementation analysis; **loaded/exercised** for the original home page and the specified local fixture scenarios. These rungs do not cover live authentication or video playback.

## Recovery boundary and provenance

The captured deployment serves one application JavaScript file, one stylesheet, its HTML entry point and web manifest, and 15 image/icon files: **19 first-party files, 3,068,677 bytes** in total. The JavaScript includes the application and its bundled dependencies. The bundle is **919,672 bytes**, with SHA-256:

```
fbf25980abe438141e43104620d6c487805491ba41981ae8d23dccd51eeed3f1
```

Exact URLs and per-file hashes are in `asset-manifest.json`. Its original hashes identify the browser-decoded response bodies returned by Playwright, not encrypted wire representations. The browser received HTTP 200 HTML responses for the adjacent JavaScript/CSS map URLs and two referenced placeholder paths. Those responses are recorded as unavailable files, not claimed as recovered code.

Changes in the runnable copy are:

1. Replacing Supabase URL/key and TMDB bearer literals with `globalThis.MACHVIEW_CONFIG` fields. Original values are excluded from Git.
2. Adding `/config.js` before the application module and removing the source site's Cloudflare analytics beacon from HTML.
3. Providing `placeholder.png` and `placeholder-poster.png` as copies of the captured `placeholder-image.png`, because the original paths returned HTML.
4. Adding a static-host SPA fallback file and local packaging/verification tools.
5. Adding VidRock, Vidora, EmbedWave, and AutoEmbed to both player lists and the URL builder using `provider-additions.json`; both lists now contain 27 providers.
6. Removing the Play-triggered ad loader and Ads controls, forcing `noAds` on, starting each title/episode on Server 1 with ordered error-driven fallback, deferring player requests until deliberate interaction, and isolating every player against popup/top-navigation attempts.
7. Replacing app branding with Machview throughout UI copy, titles, metadata, PWA manifest, export names, client state, logos, icons, placeholders, and sharing image. A charcoal/off-white theme fixes the inherited font-variable loop and unifies surfaces and controls. Four original community links are removed; contact and username-alias domains are configurable.
8. Replacing the original fullscreen home backdrop with an authored introduction/search, 300px contained feature, browse links, and existing catalog rows. `brand/homepage.js` and `brand/homepage.css` preserve existing router/services. The home-scoped GSAP/Lenis layer is bypassed under reduced motion and cleaned up on navigation; inherited icon controls have accessible names, and the floating mobile dock is hidden on home where equivalent direct controls are present.

Catalog, authentication, and bookmark behavior remain as captured. Player preferences include the ad-removal policy and the new default source. The player URL builder includes the four documented additions. Local verification presses Play against synthetic iframe documents, intercepting real provider requests before external playback content loads.

## Recovered browser service configuration

`npm run config:recover` verifies the original bundle digest, parses its literal bindings, and recovers the TMDB bearer token (`r$`), Supabase public project URL (`FD`), Supabase publishable key (`qD`), and HTML Cloudflare analytics identifier. A scan of literal credential-shaped strings in the captured bundle found one JWT and one provider-key prefix; no 32–64 character hex-token literal matched that bounded scan. This does not inspect server-only configuration.

The three application configuration fields are saved to ignored `config.local.json`, preserving existing caller values. All four fields are available in ignored `.capture/service-values.json`. Values are never printed by the recovery command and are absent from the committed bundles and reports. `service-inventory.json` records field classifications, byte lengths, and SHA-256 fingerprints. The analytics identifier is not injected into the local app.

A read-only TMDB `GET /3/configuration` using the recovered token returned HTTP 200 and image configuration. `service-validation.json` records that result. Supabase project records were neither queried nor written; no claim is made that its database schema/policies support an independent deployment.

## Application structure

The bundle is a React application with React Router route elements, a query client, Supabase browser SDK code, reusable UI primitives, animation code, and lucide icons. Embedded notices explicitly identify `react-router v7.15.0` and `lucide-react v0.468.0`; no original package manifest or dependency lock was recovered. HTML and asset naming are consistent with a Vite-style output, which is an inference rather than a recovered build configuration.

`I7` contains the route table. The query client `V7` uses a 300,000 ms stale time. Names below are the shipped minified symbols; descriptive labels are analyst annotations, not claimed original source names. `symbols.json` links recovered functions to original byte ranges and readable line numbers. Authentication/bookmark providers are arrow-valued bindings and are described here separately.

| Routes | Shipped symbols | Behavior read from code |
| --- | --- | --- |
| `/` | `u7` | Hero/title information and trending catalog |
| `/movies`, `/tv` | `g7`, `y7` | Movie/TV catalog views |
| `/search` | `b7`, `c$` | Multi-search filtered to movies/TV |
| `/bookmarks`, `/history` | `N7`, `O7` | Guest or signed-in saved items/history |
| `/discover`, `/lists/:id` | `L7`, `P7` | Public lists, likes, sharing, imports |
| `/collection/:slug` | `z7`, `kv` | Curated TMDB collection and watchlist import |
| `/watch/:movieId` | `_7`, `E7`, `w7` | Metadata, seasons/episodes, external player iframe |
| `/auth` | `U7` | Sign-in, sign-up, reset, password update |
| `/settings` | `$7`, `_j` | Player layout, preferred server, auto-next preference; original Ads toggle removed |
| `/dmca`, `/terms`, `/privacy`, `/install` | `T7`, `k7`, `j7`, `C7` | Legal/instructions pages |
| `*` | `Tj` | Fallback route |

The table contains **16 explicit paths plus `*`**. Sports and games appear in HTML marketing metadata, but no sports/games paths occur in this route table. This observation does not establish that no other deployment or server route exists.

## Catalog/data integration

`n$` is the TMDB v3 API origin. `i$` builds bearer authorization headers from `r$`; `rs` fetches an API path, throws for a non-OK response, and parses JSON. The recovered local configuration replaces `r$` with a caller-supplied TMDB API read access token.

| Symbol | Client behavior |
| --- | --- |
| `oj` / `o$` | Trending, popular, top-rated, now-playing, TV and genre/regional catalogs; page query parameters |
| `Zh` | Normalizes TMDB records into the application's movie/TV object shape |
| `Wd` | `/discover/movie` or `/discover/tv`, optional genre, descending popularity |
| `c$` | `/search/multi`; keeps movie/TV results; limits to 20 |
| `kv` | `/collection/:id`; maps and sorts parts by release year |
| `lj` | Concurrent detail/images/videos/credits/recommendations; optional TV season request |

TV public IDs are suffixed `-tv`; movie public IDs are plain TMDB ID strings. Images reference TMDB image hosts. Trailer references are taken from YouTube metadata. TMDB metadata requests do not return playable video streams.

## Supabase client contract

`FD` and `qD` configure the browser client `Ae=VD(FD,qD)`. `GD` subscribes to authentication changes; `gr` reads authentication state. `U7` implements password-based sign-in/sign-up, password recovery email and password update. The captured source suffixed usernames with its original domain. Machview uses a configurable `usernameEmailDomain`, with the previous backend namespace preserved only in ignored local configuration when recovering that capture. Recovery requires an actual email address.

The following are **fields expected by the shipped client**, not a recovered or verified database schema:

| Relation | Fields used by client |
| --- | --- |
| `bookmarks` | `user_id`, `tmdb_id`, `data`, `updated_at`; upsert conflict target `user_id,tmdb_id` |
| `watch_history` | `user_id`, `public_id`, `title`, `poster_url`, `backdrop_url`, `media_type`, `season`, `episode`, `progress`, `watched_at`; upsert conflict target `user_id,public_id` |
| `shared_lists` | `id`, `user_id`, `title`, `description`, `created_at`, `updated_at`, `share_count`, `import_count`, `short_id`, `is_public` |
| `list_likes` | `list_id`, `user_id` |
| Profile join | `profiles:user_id(username,avatar_url)` |

The client calls RPCs `increment_share_count({row_id})` and `increment_import_count({row_id})`. Their implementations, constraints, grants, and row-level security policies were not recovered. No production database records were queried for this investigation. A compatible Supabase backend must be supplied for signed-in/community features; no SQL migrations are presented as original source.

## Local state and imports

| Storage key / event | Behavior |
| --- | --- |
| `machview-local-bookmarks` | Guest watchlist; loader/saver bindings `Ul` and `M1`; synthetic `storage` event notifies consumers |
| `machview-watch-history` | Guest history, deduplicated by `publicId`, newest first, maximum 20 entries |
| `machview-player-prefs` | Player preferences loaded/merged by `_j` |
| `machview-prefs` | Preference-change event |

`storage-migration.js` imports the original three data keys when the corresponding Machview key is absent. It preserves current Machview values. Export filenames use `machview-*`. The migration helper is the only served compatibility file that retains the old storage-prefix literal; it is not displayed as app identity.

The original captured defaults were `playerLayout: "default"`, `noAds: false`, `defaultServer: "cinesrc"`, `autoNextEpisode: true`. The runnable copy defaults to `noAds: true` and `defaultServer: "embedwave"`. Preference reads and updates force `noAds: true` even if old storage requests otherwise; explicit saved source choices are preserved. Watchlist imports accept an array or an object containing `bookmarks`/`watchlist`; history import accepts an array or `history`. Signed-in imports use the corresponding Supabase tables. Guest updates remain in local storage.

## Playback integration

`E7` determines media type from the `-tv` suffix. TV season/episode initialize from `s`/`e` query parameters or history. It obtains metadata using `lj`, updates history, and builds an iframe URL through `w7(server,type,tmdbId,season,episode,progress)`. The sixth `progress` argument is unused in the builder.

The original captured deployment's 23 visible provider IDs were:

```
cinesrc, vidbolt, vidstuck, moonflix, vidrift, cinezo,
flaxmovies, moviesapi, vidlove, vidfast, filmu, videasy,
vidcore, vaplayer, vares, vidking, vixsrc, vidnest,
vidgod, vidsrcsu, 1embed, vidsrcme, vidlink
```

The builder also has captured cases for `cinemaos`, `mapple`, `vidsuper`, and `vidvault`, which are absent from the original visible provider list. These were retained without newly enabling them. The modified lists additionally expose `vidrock`, `vidora`, `embedwave`, and `autoembed`, for 27 unique IDs in each list.

| Added ID | Movie pattern | TV pattern | Official documentation |
| --- | --- | --- | --- |
| `vidrock` | `/movie/{id}` | `/tv/{id}/{season}/{episode}` | https://vidrock.net/ |
| `vidora` | `/movie/{id}` | `/tv/{id}/{season}/{episode}` | https://vidora.ac/ |
| `embedwave` | `/embed/movie/{id}` | `/embed/tv/{id}/{season}/{episode}` | https://embedwave.cc/docs |
| `autoembed` | `/movie/tmdb/{id}` | `/tv/tmdb/{id}-{season}-{episode}` | https://autoembed.me/ |

The four public documentation pages returned HTTP 200 during a temporary browser inspection; media requests were blocked. `provider-documentation.json` records URLs, patterns, and observation time. Existing provider availability was not comprehensively audited. All eight new movie/TV URL cases were checked against explicit expected URL fixtures. The full modified builder is readable in `application-analysis.js`. The original capture loaded the iframe before Play and could inject an external ad script. The modified app initially uses `about:blank` and requests a provider only after deliberate Play or Download. Selecting a source before Play does not load it. The external ad loader is removed entirely.

All player iframes now use a sandbox allowing scripts, same-origin, forms, pointer lock, and presentation, but no popups or top navigation. The VidVault view additionally permits downloads. Both layouts use `no-referrer`. A parent-page CSP with `script-src 'self'` blocks external script injection. The Ads settings section is removed, and legacy `noAds: false` cannot reactivate ads. Every title and episode now starts with Server 1 (CineSrc), advancing in watch-list order on an authenticated explicit error. See `player-fallback-review.md` for verification and detection limits. This behavior does not establish ad-free media playback across upstream services.

These controls remove app-owned advertising and restrict popup/redirect behavior. They do not edit cross-origin provider DOMs, suppress server-inserted video advertising, or guarantee that every provider remains ad-free. Real playback was not tested in this investigation, and sandboxing may affect providers that require popup/top-navigation capabilities.

Bounded inspection of the watch component found no player `postMessage` handler. The stored `autoNextEpisode` preference appears in defaults/settings but is not read by that component; the Videasy URL separately hardcodes auto-next options. These are static observations. Provider availability, media rights, stream extraction, and actual playback were not tested or recovered.

## Verification evidence and limits

The original site was exercised using a temporary Edge/Chromium profile. REA home scenario **`ev_1e747475b3d6abf1cbaed9a1df9e64c9ff3bf50c64c6559aefd2af716abcf311`** recorded successful home navigation, a rendered DOM/accessibility snapshot, and 25 HTTP transactions with 2xx responses, including six TMDB fetches. Some selected response bodies exceeded capture limits; that record is incomplete for network body content. A separate capture saved the first-party files without that body-size limit. Captures represent one deployment and observation window.

The complete original bundle parsed successfully with Babel: **1,356 top-level statements**, **255,549 visited syntax nodes**, and exactly three service-configuration replacements. The original and modified file identities, as well as precise modifications, are recorded in JSON manifests.

Whole-bundle REA analysis **`ev_99d667ced4cf59e1ad8fbd755b79baabe2d4e5e8a422d6dc67673bc7342a3745`** exhausted its 1024 MiB analyzer heap. It does not provide complete semantic coverage. Focused analysis **`ev_c0685fd7c3ca289d1b0b5cceb34335d055d6dfea750ce924188eb5cc6f2ef750`** parsed the extracted declarations (2,039 AST nodes, zero parse failures). Their unresolved shared bindings leave semantic relationships partial; the route recognizer returned no route candidates for the minified alias. The explicit route table was instead inventoried from syntax and inspected directly. `rea-summary.json` preserves these limitations. Complete raw REA bundles stay local and ignored by Git because they include original script/configuration captures.

`npm run verify` checks 19 capture-derived and 11 generated asset hashes, readable/runnable AST equivalence after coordinate/comment normalization and associative logical-chain flattening, absence of the original branding/service credential formats/ad-loader domain in the application bundle, Machview metadata/install identity, matching 27-provider registries, all eight new movie/TV URL cases, all 16 explicit SPA deep links, and missing-asset 404 handling. The browser scenarios cover:

1. Home catalog rendering and navigation with synthetic TMDB metadata.
2. Movies navigation and rendering.
3. Player-setting change, storage persistence, and reload.
4. All added provider options appear in Settings and the preferred provider persists.
5. Guest bookmark loading from local storage.
6. Search result rendering.
7. Watch metadata rendering and iframe URL construction, with external playback blocked.
8. Movie-page switching across all four added providers.
9. TV-page switching across all four added providers while preserving season/episode.
10. Legacy ad preferences, no external script requests when Play is pressed, and CSP rejection of an injected external script.
11. Fullscreen deferred Play and attempted popup/top navigation from a sandboxed fixture player.
12. Importing a saved watchlist from the previous storage namespace.
13. Machview branding and removal of old community/contact links across auth, installation, legal, and settings pages.
14. Mobile home rendering without horizontal overflow at 390px.
15. Contained home geometry, catalog visibility, direct search/keyboard shortcut, reduced-motion bypass and smooth-scroll teardown after navigation.

All 15 scenarios passed with zero uncaught browser exceptions. `verification.json` records the most recent run and `local-home.png` shows the desktop fixture. Separate production-page visual QA used live TMDB artwork while blocking provider playback and backend records; current desktop/mobile screenshots are `machview-desktop.png` and `machview-mobile.png`. `homepage-qa.json` records a 300px desktop feature, catalog starting near y=608, a 170px mobile image, no horizontal overflow and no automated WCAG-tagged violations across desktop/mobile/reduced-motion states. Some image-dependent contrast checks remained incomplete; no full accessibility certification or throttled performance claim is made. The test server uses fixture service configuration even when recovered local values are present, and intercepts external providers before loading playback content. Actual Supabase authentication/persistence/community operations and actual video playback remain unverified. The original server source, original authored source maps/modules/types, original build pipeline, server-only service secrets, database implementation, and third-party player implementations remain outside the recovered artifact boundary.
