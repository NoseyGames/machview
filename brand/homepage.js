// Authored React page compiled into the recovered bundle's existing bindings.
function u7() {
  const navigate = en();
  const shell = E.useRef(null);
  const searchInput = E.useRef(null);
  const [query, setQuery] = E.useState("");
  const selected = E.useMemo(() => {
    const options = HE.length > 0 ? HE : wj;
    return options[Math.floor(Math.random() * options.length)];
  }, []);
  const mediaType = selected?.mediaType ?? "movie";
  const { data: feature, isError } = J$(selected?.id, mediaType);
  const publicId = mediaType === "tv" ? `${selected?.id}-tv` : selected?.id;
  const featurePath = feature && publicId ? `/watch/${publicId}` : null;
  E.useEffect(() => {
    const shortcut = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  E.useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const gsap = globalThis.gsap;
    let cleanup = () => {};
    const configure = () => {
      cleanup();
      if (reduced.matches || !gsap || !globalThis.Lenis) return;
      const lenis = new globalThis.Lenis({ duration: 0.8, smoothWheel: true, syncTouch: false, autoRaf: false });
      const tick = seconds => lenis.raf(seconds * 1000);
      const visibility = () => document.hidden ? lenis.stop() : lenis.start();
      const context = gsap.context(() => {
        gsap.fromTo(".mv-enter", { y: 12, opacity: 0.72 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.07, ease: "power3.out", clearProps: "transform,opacity" });
      }, shell);
      gsap.ticker.add(tick);
      document.addEventListener("visibilitychange", visibility);
      cleanup = () => { context.revert(); gsap.ticker.remove(tick); document.removeEventListener("visibilitychange", visibility); lenis.destroy(); cleanup = () => {}; };
    };
    configure();
    reduced.addEventListener("change", configure);
    return () => { reduced.removeEventListener("change", configure); cleanup(); };
  }, []);
  const search = event => { event.preventDefault(); const value = query.trim(); if (value) navigate(`/search?q=${encodeURIComponent(value)}`); };
  const arrow = m.jsx(Ky, { size: 17, "aria-hidden": true });
  const metadata = [feature?.releaseYear, feature?.runtime ? `${Math.floor(feature.runtime / 60)}h ${feature.runtime % 60}m` : null, feature?.genres?.[0]?.name].filter(Boolean);
  const summary = feature?.overview ? (typeof Intl.Segmenter === "function" ? Array.from(new Intl.Segmenter("en", { granularity: "sentence" }).segment(feature.overview))[0]?.segment.trim() : feature.overview) : null;
  return m.jsxs("div", {
    className: "mv-home",
    ref: shell,
    children: [
      m.jsx($t, {}),
      m.jsx("a", { href: "#mv-main", className: "mv-skip-link", children: "Skip to content" }),
      m.jsx(xn, {}),
      m.jsxs("main", { id: "mv-main", className: "mv-home-main", children: [
        m.jsxs("section", { className: "mv-home-intro mv-enter", "aria-labelledby": "mv-home-title", children: [
          m.jsxs("div", { children: [
            m.jsx("p", { className: "mv-kicker", children: "Your evening, sorted" }),
            m.jsx("h1", { id: "mv-home-title", children: "Find your next watch." }),
            m.jsx("p", { className: "mv-intro-copy", children: "A great film. A new series. Something worth staying in for." })
          ] }),
          m.jsxs("form", { role: "search", className: "mv-home-search", onSubmit: search, children: [
            m.jsx(vc, { size: 19, "aria-hidden": true }),
            m.jsx("input", { ref: searchInput, type: "search", value: query, onChange: event => setQuery(event.target.value), placeholder: "Search movies and shows", "aria-label": "Search movies and shows", autoComplete: "off" }),
            m.jsx("kbd", { "aria-hidden": true, children: navigator.platform.includes("Mac") ? "⌘ K" : "Ctrl K" }),
            m.jsx("button", { type: "submit", "aria-label": "Search", children: arrow })
          ] })
        ] }),
        m.jsxs("section", { className: "mv-feature mv-enter", "aria-label": "Featured title", children: [
          m.jsxs("div", { className: "mv-feature-copy", children: [
            m.jsxs("p", { className: "mv-feature-label", children: [m.jsx("span", { className: "mv-status-dot", "aria-hidden": true }), "In the spotlight"] }),
            m.jsx("h2", { className: "mv-feature-title", children: feature?.title || (isError ? "Make it a movie night." : "Tonight’s feature") }),
            m.jsx("p", { className: "mv-feature-meta", children: metadata.join(" · ") || "Movies and series, all in one place" }),
            m.jsx("p", { className: "mv-feature-description", children: summary || (isError ? "The featured title is taking a moment. Explore the catalog below or search for something you love." : "A little inspiration for your evening. Your featured title is on its way.") }),
            m.jsxs("div", { className: "mv-feature-actions", children: [
              featurePath ? m.jsxs(ot, { to: featurePath, className: "mv-action mv-action-primary", children: [m.jsx(l7, { size: 17, "aria-hidden": true }), "Watch now"] }) : m.jsx("button", { type: "button", className: "mv-action mv-action-primary", disabled: true, children: "Loading title" }),
              m.jsxs(ot, { to: featurePath || "/movies", className: "mv-action mv-action-secondary", children: ["View details", arrow] })
            ] })
          ] }),
          m.jsxs(ot, { to: featurePath || "/movies", className: "mv-feature-art", "aria-label": feature?.title ? `Explore ${feature.title}` : "Browse movies", children: [
            m.jsx("img", { src: feature?.backdropUrl || "/og-image.png", alt: "", loading: "eager", fetchPriority: "high", decoding: "async", onError: event => { if (!event.currentTarget.src.endsWith("/og-image.png")) event.currentTarget.src = "/og-image.png"; } }),
            m.jsxs("span", { className: "mv-art-caption", children: [m.jsx("span", { children: mediaType === "tv" ? "Featured series" : "Featured film" }), m.jsx("span", { className: "mv-art-open", children: arrow })] })
          ] })
        ] }),
        m.jsxs("div", { className: "mv-browse-bar mv-enter", children: [
          m.jsxs("nav", { "aria-label": "Browse categories", children: [m.jsx(ot, { to: "/movies", children: "Movies" }), m.jsx(ot, { to: "/tv", children: "TV shows" }), m.jsx(ot, { to: "/discover", children: "Collections" })] }),
          m.jsxs(ot, { to: "/bookmarks", className: "mv-list-link", children: [m.jsx($c, { size: 15, "aria-hidden": true }), "Your watchlist", arrow] })
        ] }),
        m.jsxs("div", { className: "mv-catalog", children: [
          m.jsx(X$, {}),
          m.jsx($l, { title: "Trending This Week", type: "trending", priority: true }),
          m.jsx($l, { title: "Trending TV Shows", type: "tvtrending" }),
          m.jsx($l, { title: "Anime", type: "anime" }),
          m.jsx($l, { title: "K-Drama", type: "kdrama" }),
          m.jsx($l, { title: "Action & Adventure", type: "action" })
        ] })
      ] })
    ]
  });
}
