// Import legacy browser data once; all new writes use the Machview namespace.
(() => {
  try {
    for (const suffix of ["local-bookmarks", "watch-history", "player-prefs"]) {
      const key = "machview-" + suffix;
      const legacy = localStorage.getItem("flyflix-" + suffix);
      if (localStorage.getItem(key) === null && legacy !== null) localStorage.setItem(key, legacy);
    }
  } catch {
    // Browsers with storage disabled can still browse the catalog.
  }
})();
