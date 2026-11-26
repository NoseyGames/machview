# Machview — the watch room

Brief: Redesign the home page so a fullscreen image no longer dominates. The page must remain a useful movie/TV browser, retain Machview's dark identity, and draw high-level craft references from Apple, Vercel, and Awwwards without copying their assets or layouts.

Concepts considered: a screening schedule (strong organization, too much invented programming); a poster wall (art-led, but repeats the image-dominance problem); a watch room (one contained recommendation beside calm controls, catalog close at hand). The watch room best fits the existing discovery app and the requested reduction in hero prominence.

Idea: A quiet place to choose what to watch tonight.
Metaphor: A screening-room control surface with one preview monitor.
Signature: A contained movie still, precise title metadata, and an arrow that advances slightly on interaction.
Emotion: Immediate orientation and an easy decision.
Motion verb: Settle into place.
Screenshot: Header, introduction/search, contained feature, and the start of the catalog in one desktop viewport.

System: Geist for display and UI; graphite background #080a0c, surface #11151a, raised #191f25, primary ink #edf1f3, muted #adb6be, small teal signal #9ce5d2. A 12-column desktop grid resolves into one content column on mobile. Outer edges 24–56px desktop and 16px mobile, 8px controls, 16px feature/card corners, 1px neutral borders.

Sequence: navigation → compact heading/search → bounded split feature → category/watchlist links → continue watching and existing catalog rows. Desktop feature height is 300px, with the image confined to one side. Mobile stacks a 170px image and concise detail panel, bringing catalog navigation into the first view. No `vh` hero or full-page background image.

Motion: GSAP handles a short, scoped entrance on home. Lenis is the sole smooth-scroll engine, driven by the GSAP ticker, with native touch behavior and teardown on navigation. Reduced-motion preferences bypass both and show complete content immediately. At rest the screen is deliberately still; movie artwork, hover/focus feedback, and the catalog carry the experience. No Three.js or decorative shader is justified for this browsing task.

Assets: Existing live TMDB title metadata and movie artwork are reused as catalog content. No Apple, Vercel or Awwwards images, logos, source or copy are reused. Their sites were inspected for spacing, hierarchy, crop restraint and interaction principles. Fonts/brand assets stay as previously authored. GSAP and Lenis are pinned and self-hosted with their notices.

Applied skills: Awwwards quality workflow and editorial-tech composition. Existing React/router/query services are retained, with an authored homepage function rather than a framework migration. Validation covers feature dimensions, catalog position, search/keyboard focus, mobile layout, reduced motion, scrolling cleanup, and the prior player/ads regressions.

Reference observations: Apple supplied the hierarchy/legibility reference, rather than the full-screen media treatment the owner rejected. Vercel supplied a restrained grid, quiet controls and intentional negative space. The Awwwards directory supplied examples of controlled media tiles and editorial cropping. Sources: https://www.apple.com/apple-tv/, https://vercel.com/, https://www.awwwards.com/websites/dark/. Reference captures remain in the ignored capture directory.

QA revisions: the first visual review identified excess space above the feature actions, unnamed inherited icon controls, and the floating mobile dock covering posters. Actions now group with the feature copy, icon controls have action names/expanded state, focused/touch watchlist buttons stay visible, and the home page relies on its direct browse/search controls instead of the overlay dock. A second audit found no WCAG-tagged violations in the tested desktop/mobile/reduced-motion states. Performance budgets were not benchmarked and no award or recognition is claimed.
