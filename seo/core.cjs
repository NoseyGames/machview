const SEO_ORIGIN = 'https://machview.pages.dev';
const SEO_PAGES = {
  '/': { title: 'Machview | Movies, TV Shows & Watchlists', heading: 'Find your next watch', description: 'Discover movies and TV shows, explore collections, and save a personal watchlist with Machview. Find a film or series for your next movie night.' },
  '/movies': { title: 'Movies to Watch | Machview', heading: 'Movies', description: 'Explore movies on Machview. Browse trending films, discover different genres, read title details, and keep the films you want to watch in your personal list.' },
  '/tv': { title: 'TV Shows & Series | Machview', heading: 'TV shows', description: 'Find TV shows and series on Machview. Explore trending shows, browse seasons and episodes, and save the series you want to watch next.' },
  '/discover': { title: 'Discover Movies & TV Collections | Machview', heading: 'Discover', description: 'Explore movie and TV collections on Machview. Discover related titles and genres, find something new, and build a watchlist for later.' },
  '/install': { title: 'Install Machview | Movies & TV on Your Home Screen', heading: 'Install Machview', description: 'Add Machview to your home screen for quick access to movies, TV shows, and your watchlist. See installation instructions for your device.' },
  '/terms': { title: 'Terms of Service | Machview', heading: 'Terms of Service', description: 'Read the terms of service for using Machview.' },
  '/privacy': { title: 'Privacy Policy | Machview', heading: 'Privacy Policy', description: 'Read how Machview handles information, browser storage, and third-party services.' },
  '/dmca': { title: 'Copyright & DMCA | Machview', heading: 'Copyright & DMCA', description: 'Read copyright and DMCA information for Machview.' }
};
const SEO_NAV = [['/', 'Home'], ['/movies', 'Movies'], ['/tv', 'TV shows'], ['/discover', 'Collections'], ['/bookmarks', 'Your watchlist']];
const SEO_INDEX_ROUTES = ['/', '/movies', '/tv', '/discover', '/install'];
function seoEscape(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function seoJson(value) { return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }
function seoPath(input) { const path = new URL(input, SEO_ORIGIN).pathname; return path === '/' ? '/' : path.replace(/\/+$/, ''); }
function seoRoute(input) {
  const path = seoPath(input);
  if (SEO_PAGES[path]) return { ...SEO_PAGES[path], path, status: 200, noindex: !SEO_INDEX_ROUTES.includes(path) };
  if (/^\/watch\/\d+(?:-tv)?$/.test(path)) return { path, status: 200, noindex: false, title: 'Movie & TV Details | Machview', heading: 'Movie and TV details', description: 'Explore this title on Machview. Read the synopsis, discover related titles, and save it to your watchlist.' };
  if (/^\/collection\/[a-zA-Z0-9-]+$/.test(path)) return { path, status: 200, noindex: false, title: 'Movie Collection | Machview', heading: 'Movie collection', description: 'Explore the titles in this movie collection on Machview and save films to your personal watchlist.' };
  const labels = { '/search': 'Search', '/bookmarks': 'Your Watchlist', '/history': 'Watch History', '/settings': 'Settings', '/auth': 'Sign In' };
  if (labels[path] || /^\/lists\/[a-zA-Z0-9_-]+$/.test(path)) return { path, status: 200, noindex: true, title: (labels[path] || 'Shared Watchlist') + ' | Machview', heading: labels[path] || 'Shared watchlist', description: 'Your Machview movies, TV shows, preferences, and saved lists.' };
  return { path, status: 404, noindex: true, title: 'Page Not Found | Machview', heading: 'Page not found', description: 'This page could not be found. Browse movies and TV shows on Machview.' };
}
function seoGraph(meta, origin) {
  const canonical = origin + meta.path;
  const graph = [
    { '@type': 'Organization', '@id': origin + '/#organization', name: 'Machview', url: origin + '/', logo: origin + '/icon-512.png' },
    { '@type': 'WebSite', '@id': origin + '/#website', name: 'Machview', url: origin + '/', publisher: { '@id': origin + '/#organization' }, inLanguage: 'en' },
    { '@type': meta.path === '/movies' || meta.path === '/tv' || meta.path === '/discover' ? 'CollectionPage' : 'WebPage', '@id': canonical + '#webpage', url: canonical, name: meta.title, description: meta.description, isPartOf: { '@id': origin + '/#website' }, inLanguage: 'en' }
  ];
  if (meta.entity) { graph.push(meta.entity); graph[2].mainEntity = { '@id': meta.entity['@id'] }; }
  if (meta.path !== '/' && !meta.noindex) graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Machview', item: origin + '/' }, { '@type': 'ListItem', position: 2, name: meta.heading, item: canonical }] });
  return { '@context': 'https://schema.org', '@graph': graph };
}
function seoBody(meta, cards = []) {
  const nav = SEO_NAV.map(([href, label]) => `<a href="${href}">${seoEscape(label)}</a>`).join(' ');
  const titles = cards.length ? `<section aria-label="Titles"><h2>Explore titles</h2><ul>${cards.map(item => `<li><a href="${seoEscape(item.path)}">${seoEscape(item.title)}</a>${item.overview ? `<p>${seoEscape(item.overview)}</p>` : ''}</li>`).join('')}</ul></section>` : '';
  return `<header><div style="padding:16px 32px"><a href="/" aria-label="Machview"><img src="/machview-wordmark.svg" alt="Machview" width="180" height="36"></a></div></header><main class="mv-home-main"><h1>${seoEscape(meta.heading)}</h1><p class="mv-intro-copy">${seoEscape(meta.description)}</p><nav class="mv-browse-bar" aria-label="Browse Machview">${nav}</nav>${titles}<noscript><p>Enable JavaScript to search, manage your watchlist, and use the interactive player.</p></noscript></main>`;
}
function seoDocument(source, meta, origin, cards = []) {
  const canonical = origin + meta.path, image = meta.image || origin + '/og-image.png';
  const robots = meta.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  let html = source.replace(/<html\b[^>]*>/i, `<html lang="en" data-site-origin="${seoEscape(origin)}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\b[^>]*(?:name|property)=["'](?:description|robots|keywords|geo\.[^"']+|revisit-after|rating|language|og:[^"']+|twitter:[^"']+)["'][^>]*>/gi, '')
    .replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, '')
    .replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');
  const head = `<title>${seoEscape(meta.title)}</title>
<meta name="description" content="${seoEscape(meta.description)}">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${seoEscape(canonical)}">
<meta property="og:type" content="${meta.entity?.['@type'] === 'Movie' ? 'video.movie' : meta.entity?.['@type'] === 'TVSeries' ? 'video.tv_show' : 'website'}">
<meta property="og:site_name" content="Machview">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${seoEscape(meta.title)}">
<meta property="og:description" content="${seoEscape(meta.description)}">
<meta property="og:url" content="${seoEscape(canonical)}">
<meta property="og:image" content="${seoEscape(image)}">
<meta property="og:image:alt" content="${seoEscape(meta.image ? meta.heading : 'Machview — movies, TV shows, and watchlists')}">
${meta.image ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${seoEscape(meta.title)}">
<meta name="twitter:description" content="${seoEscape(meta.description)}">
<meta name="twitter:image" content="${seoEscape(image)}">
<meta name="twitter:image:alt" content="${seoEscape(meta.heading)}">
<script id="machview-structured-data" type="application/ld+json">${seoJson(seoGraph(meta, origin))}</script>`;
  html = html.replace('</head>', head + '\n</head>');
  const body = `<!--mv-prerender-start-->${seoBody(meta, cards)}<!--mv-prerender-end-->`;
  if (html.includes('<!--mv-prerender-start-->')) html = html.replace(/<!--mv-prerender-start-->[\s\S]*?<!--mv-prerender-end-->/, body);
  else html = html.replace('<div id="root"></div>', `<div id="root">${body}</div>`);
  return html;
}
function seoSitemap(origin, paths = []) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + [...new Set([...SEO_INDEX_ROUTES, ...paths])].filter(path => !seoRoute(path).noindex && seoRoute(path).status === 200).map(path => `<url><loc>${seoEscape(origin + seoPath(path))}</loc></url>`).join('') + '</urlset>\n';
}
module.exports = { SEO_ORIGIN, SEO_PAGES, SEO_INDEX_ROUTES, seoEscape, seoJson, seoPath, seoRoute, seoGraph, seoDocument, seoSitemap };
