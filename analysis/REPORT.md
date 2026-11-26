# Flyflix browser artifact investigation

Target: https://flyflix.app/  
Capture date: November 26, 2026  
Evidence rungs: **read** for static implementation analysis; **loaded/exercised** for the original home page and the specified local fixture scenarios. These rungs do not cover live authentication or video playback.

## Recovery boundary and provenance

The captured deployment serves one application JavaScript file, one stylesheet, its HTML entry point and web manifest, and 15 image/icon files: **19 first-party files, 3,068,677 bytes** in total. The JavaScript includes the application and its bundled dependencies. The bundle is **919,672 bytes**, with SHA-256:

```
fbf25980abe438141e43104620d6c487805491ba41981ae8d23dccd51eeed3f1
```

Exact URLs and per-file hashes are in `asset-manifest.json`. Its original hashes identify the browser-decoded response bodies returned by Playwright, not encrypted wire representations. The browser received HTTP 200 HTML responses for the adjacent JavaScript/CSS map URLs and two referenced placeholder paths. Those responses are recorded as unavailable files, not claimed as recovered code.

Changes in the runnable copy are limited to:

1. Replacing Supabase URL/key and TMDB bearer literals with `globalThis.FLYFLIX_CONFIG` fields. Original values are excluded from Git.
2. Adding `/config.js` before the application module and removing the source site's Cloudflare analytics beacon from HTML.
3. Providing `placeholder.png` and `placeholder-poster.png` as copies of the captured `placeholder-image.png`, because the original paths returned HTML.
4. Adding a static-host SPA fallback file and local packaging/verification tools.

No changes are made to catalog, authentication, bookmarks, player URL construction, or preference logic. The original frontend's optional ad-script integration remains in the recovered code; local verification never presses play and blocks external navigation.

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
| `/settings` | `$7`, `_j` | Player layout, preferred server, ads toggle, auto-next preference |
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

`FD` and `qD` configure the browser client `Ae=VD(FD,qD)`. `GD` subscribes to authentication changes; `gr` reads authentication state. `U7` implements password-based sign-in/sign-up, password recovery email and password update. A username without `@` is lowercased and suffixed with `@flyflix.app`. Recovery requires an actual email address.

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
| `flyflix-local-bookmarks` | Guest watchlist; loader/saver bindings `Ul` and `M1`; synthetic `storage` event notifies consumers |
| `flyflix-watch-history` | Guest history, deduplicated by `publicId`, newest first, maximum 20 entries |
| `flyflix-player-prefs` | Player preferences loaded/merged by `_j` |
| `flyflix-prefs` | Preference-change event |

Default preferences are `playerLayout: "default"`, `noAds: false`, `defaultServer: "cinesrc"`, `autoNextEpisode: true`. Watchlist imports accept an array or an object containing `bookmarks`/`watchlist`; history import accepts an array or `history`. Signed-in imports use the corresponding Supabase tables. Guest updates remain in local storage.

## Playback integration

`E7` determines media type from the `-tv` suffix. TV season/episode initialize from `s`/`e` query parameters or history. It obtains metadata using `lj`, updates history, and builds an iframe URL through `w7(server,type,tmdbId,season,episode,progress)`. The sixth `progress` argument is unused in the builder.

The visible provider IDs are:

```
cinesrc, vidbolt, vidstuck, moonflix, vidrift, cinezo,
flaxmovies, moviesapi, vidlove, vidfast, filmu, videasy,
vidcore, vaplayer, vares, vidking, vixsrc, vidnest,
vidgod, vidsrcsu, 1embed, vidsrcme, vidlink
```

The builder also has cases for `cinemaos`, `mapple`, `vidsuper`, and `vidvault`, which are absent from the visible provider list. URLs are assembled from provider-specific movie/TV paths with TMDB ID, season, episode, and provider options. The full builder is readable in `application-analysis.js`. The iframe gets its `src` before the play overlay is pressed; opacity controls its visibility. Pressing the overlay can insert an external ad script unless the stored `noAds` preference suppresses it.

Bounded inspection of the watch component found no player `postMessage` handler. The stored `autoNextEpisode` preference appears in defaults/settings but is not read by that component; the Videasy URL separately hardcodes auto-next options. These are static observations. Provider availability, media rights, stream extraction, and actual playback were not tested or recovered.

## Verification evidence and limits

The original site was exercised using a temporary Edge/Chromium profile. REA home scenario **`ev_1e747475b3d6abf1cbaed9a1df9e64c9ff3bf50c64c6559aefd2af716abcf311`** recorded successful home navigation, a rendered DOM/accessibility snapshot, and 25 HTTP transactions with 2xx responses, including six TMDB fetches. Some selected response bodies exceeded capture limits; that record is incomplete for network body content. A separate capture saved the first-party files without that body-size limit. Captures represent one deployment and observation window.

The complete original bundle parsed successfully with Babel: **1,356 top-level statements**, **255,549 visited syntax nodes**, and exactly three service-configuration replacements. The original and modified file identities, as well as precise modifications, are recorded in JSON manifests.

Whole-bundle REA analysis **`ev_99d667ced4cf59e1ad8fbd755b79baabe2d4e5e8a422d6dc67673bc7342a3745`** exhausted its 1024 MiB analyzer heap. It does not provide complete semantic coverage. Focused analysis **`ev_c0685fd7c3ca289d1b0b5cceb34335d055d6dfea750ce924188eb5cc6f2ef750`** parsed the extracted declarations (2,039 AST nodes, zero parse failures). Their unresolved shared bindings leave semantic relationships partial; the route recognizer returned no route candidates for the minified alias. The explicit route table was instead inventoried from syntax and inspected directly. `rea-summary.json` preserves these limitations. Complete raw REA bundles stay local and ignored by Git because they include original script/configuration captures.

`npm run verify` checked all 19 asset hashes, readable/runnable AST equivalence after coordinate/comment normalization and associative logical-chain flattening, absence of the original service credential formats in the committed bundles, all 16 explicit SPA deep links, and missing-asset 404 handling. The browser then exercised six local scenarios:

1. Home catalog rendering and navigation with synthetic TMDB metadata.
2. Movies navigation and rendering.
3. Player-setting change, storage persistence, and reload.
4. Guest bookmark loading from local storage.
5. Search result rendering.
6. Watch metadata rendering and iframe URL construction, with external playback blocked.

All six passed with zero uncaught browser exceptions. `verification.json` records the execution and `local-home.png` shows the fixture page. Actual Supabase authentication/persistence/community operations and actual video playback remain unverified. The original server source, original authored source maps/modules/types, original build pipeline, service credentials, database implementation, and third-party player implementations remain outside the recovered artifact boundary.
