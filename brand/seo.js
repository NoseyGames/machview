function $t({title,description,image,url,type="website",noindex=false}) {
  const origin = document.documentElement.dataset.siteOrigin || window.location.origin;
  const requested = new URL(url || window.location.href, window.location.origin);
  const pathname = requested.pathname === "/" ? "/" : requested.pathname.replace(/\/+$/, "");
  const staticMeta = __MACHVIEW_STATIC_SEO__[pathname];
  const canonical = origin + pathname;
  const hidden = noindex || staticMeta?.noindex || /^\/(search|bookmarks|history|settings|auth|lists)(\/|$)/.test(pathname);
  const pageTitle = staticMeta?.title || (title ? `${title} | Machview` : "Machview | Movies, TV Shows & Watchlists");
  const summary = description || staticMeta?.description || "Discover movies and TV shows, explore collections, and save a personal watchlist with Machview. Find a film or series for your next movie night.";
  const picture = image || origin + "/og-image.png";
  E.useEffect(() => {
    document.title = pageTitle;
    const set = (selector, attributes) => {
      const matches = Array.from(document.head.querySelectorAll(selector));
      const element = matches.shift() || document.head.appendChild(document.createElement(selector.startsWith("link") ? "link" : "meta"));
      matches.forEach(node => node.remove());
      for (const [key,value] of Object.entries(attributes)) element.setAttribute(key,value);
    };
    set('meta[name="description"]',{name:"description",content:summary});
    set('meta[name="robots"]',{name:"robots",content:hidden?"noindex, follow":"index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"});
    set('link[rel="canonical"]',{rel:"canonical",href:canonical});
    for (const [property,content] of Object.entries({"og:title":pageTitle,"og:description":summary,"og:image":picture,"og:image:alt":title||"Machview — movies and TV shows","og:url":canonical,"og:type":type})) set(`meta[property="${property}"]`,{property,content});
    for (const [name,content] of Object.entries({"twitter:title":pageTitle,"twitter:description":summary,"twitter:image":picture,"twitter:image:alt":title||"Machview — movies and TV shows"})) set(`meta[name="${name}"]`,{name,content});
    const structured = document.getElementById("machview-structured-data");
    if (structured) {
      try {
        const data = JSON.parse(structured.textContent);
        const webpage = data["@graph"]?.find(item=>["WebPage","CollectionPage"].includes(item["@type"]));
        if (webpage && webpage.url !== canonical) structured.remove();
      } catch { structured.remove(); }
    }
  },[pageTitle,summary,picture,canonical,type,hidden,title]);
  return null;
}
