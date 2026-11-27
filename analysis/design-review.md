# Homepage design review

November 27, 2026: a focused neutral-palette pass replaced the blue-tinted surfaces, cool grays, and teal logo/control colors with charcoal, warm gray, and off-white. The contained feature and catalog remain in place. Introductory labels are simpler, heading tracking is looser, and the decorative feature dot and image zoom are removed. The five-line direction and palette are recorded in `../brand/BRAND.md`.

This pass was built and exercised in the local browser. At 1440 × 960 the feature remained 300px tall, the catalog began at approximately 610px, and there was no horizontal overflow. At 390 × 844 the artwork remained 170px tall with no horizontal overflow. Keyboard focus on Search had a visible 2px off-white outline. The browser viewport override was reset after review. New captures are `machview-neutral-desktop.jpg` and `machview-neutral-mobile.jpg`. The current palette pass did not rerun the full automated accessibility or playback suites.

The homepage was reviewed by two independent screenshot-only critics using the Awwwards skill's evidence-based rubric. These are informal design assessments, not Awwwards recognition.

The first pass identified inaccessible inherited icon controls, excessive separation above the feature actions, weak feature hover feedback, and a mobile overlay dock covering posters. Those findings led to accessible action names, a tighter 300px feature, clearer arrow/button hover fills, and direct home navigation in place of the overlay dock.

The second review scored Design 7.2, Usability 7.1, Creativity 6.0, and Content 7.0 (weighted 6.91). It recognized the contained split layout, deliberate mobile stack, visible search, hover treatments, lack of overflow/errors, and improved automated accessibility results. It described the composition as familiar streaming-service design rather than a novel showcase.

Final refinements made after that review: the mobile watchlist destination has a visible text label, and the feature uses the source synopsis's first complete sentence instead of displaying the beginning of a long paragraph. Category controls are navigation links to separate routes, not in-place filters, so they do not invent a selected filter state on home. Those two final refinements were visually and automatically rechecked, but not independently rescored.

The earlier automated visual audit reported zero WCAG-tagged violations, no horizontal overflow, and zero uncaught browser errors on desktop, mobile, and reduced-motion mobile. Image-dependent contrast checks include incomplete items requiring human judgment. Performance and real video playback were not benchmarked; no throttled LCP/CLS/FPS claim is made.

Evidence: `homepage-qa.json`, `verification.json`, `machview-desktop.png`, and `machview-mobile.png`. Detailed keyboard/hover/reduced-motion captures remain in the ignored `.shots/` directory.
