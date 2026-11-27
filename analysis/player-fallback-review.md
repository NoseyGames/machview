# Ordered server fallback — November 27, 2026

Evidence rung: exercised with local browser fixtures. Real provider playback availability was not tested.

Playback starts at Server 1 (CineSrc) for every title and TV episode, overriding any older preferred-server selection. Missing-title/playback error messages from the current frame advance through `Nd` in the displayed order. Source window, exact origin, current iframe URL, session, and attempt are checked before a message can advance playback. Duplicate and stale failures cannot skip entries. The end of the list stops with a retry control. Manual selection can retry a failed server, and a separate next control covers silent providers.

Server 1's adapter follows the provider's documented `cinesrc:error`, `cinesrc:play`, and `cinesrc:timeupdate` messages: https://cinesrc.st/docs. Common explicit error/playback envelopes are accepted from the authenticated active iframe for other providers. That compatibility layer does not establish that every provider emits those events. Cross-origin error-page text cannot be read by the parent; iframe load/ready, silence, buffering, and autoplay restrictions do not trigger speculative timed fallback.

Verification:

- `npm run test:player`: 11 passing regression tests covering ordering, duplicate suppression, wrong origin/source, stale frames, normal player events, playback acknowledgement, exhaustion/retry, manual selection, title/episode reset, frame errors, and cleanup.
- The actual built watch controller was served with synthetic metadata and controlled iframe origins on loopback ports 4177/4178. Test URLs replaced `w7` only in the harness's in-memory bundle. Production provider URLs/configuration were not changed by the harness.
- Browser exercise: Server 1 duplicate failure advanced once to Server 2; a second missing-title signal advanced to Server 3; playback acknowledgement retained Server 3.
- Browser exercise: manually selecting the last provider, reporting failure, and choosing Try again restarted at Server 1.
- Browser exercise: TV fallback retained season 2 / episode 3. Fullscreen mode also advanced on failure. Selecting episode 3 from episode 4 reset the active server from Server 2 to Server 1 while preserving the season.
- The production local watch page on port 4173 was refreshed and showed Server 1 selected with the player deferred until Play. `player-fallback-local.jpg` captures the updated controls. Temporary fixture servers were stopped after review.

`npm run verify` was updated to match the new settings/default and neutral page background. The full legacy verification suite was not rerun in this pass; the focused regression suite, builds, static integrity checks, and browser fixture exercise are the evidence for this change.
