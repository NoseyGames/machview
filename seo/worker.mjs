// The shared SEO core is inlined here by scripts/build-seo.cjs.
async function seoTmdb(path, env) {
  if (!env.TMDB_READ_ACCESS_TOKEN) return null;
  try {
    const result = await fetch('https://api.themoviedb.org/3' + path, { headers: { Authorization: 'Bearer ' + env.TMDB_READ_ACCESS_TOKEN, Accept: 'application/json' }, cf: { cacheTtl: 900, cacheEverything: true }, signal: AbortSignal.timeout(5000) });
    return result.status === 404 ? { __seoNotFound: true } : result.ok ? await result.json() : null;
  } catch { return null; }
}
function seoCards(data, kind) { return (data?.results || []).filter(item => item.id && (item.title || item.name)).slice(0, 20).map(item => ({ path: '/watch/' + item.id + (kind === 'tv' ? '-tv' : ''), title: item.title || item.name, overview: item.overview || '' })); }
async function seoDetails(meta, env, origin) {
  const match = meta.path.match(/^\/watch\/(\d+)(-tv)?$/);
  if (!match) return meta;
  const kind = match[2] ? 'tv' : 'movie', data = await seoTmdb('/' + kind + '/' + match[1] + '?language=en-US', env);
  if (data?.__seoNotFound) return {...meta,status:404,noindex:true,title:'Title Not Found | Machview',heading:'Title not found',description:'This title could not be found. Explore other movies and TV shows on Machview.'};
  if (!data) return meta;
  const name = data.title || data.name;
  if (!name) return meta;
  const image = data.backdrop_path ? 'https://image.tmdb.org/t/p/w1280' + data.backdrop_path : undefined;
  const entity = { '@type': kind === 'tv' ? 'TVSeries' : 'Movie', '@id': origin + meta.path + '#title', name, url: origin + meta.path, description: data.overview || meta.description };
  if (data.poster_path) entity.image = 'https://image.tmdb.org/t/p/w500' + data.poster_path;
  const date = data.release_date || data.first_air_date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date || '')) entity.datePublished = date;
  if (kind === 'movie' && data.runtime > 0) entity.duration = 'PT' + data.runtime + 'M';
  if (data.genres?.length) entity.genre = data.genres.map(item => item.name);
  return { ...meta, title: name + ' | Machview', heading: name, description: data.overview ? data.overview.replace(/\s+/g, ' ').slice(0, 180) : meta.description, image, entity };
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = SEO_ORIGIN;
    const preview = url.hostname !== new URL(origin).hostname;
    const headers = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
    if (url.pathname.startsWith('/_unconfigured_supabase')) return new Response(JSON.stringify({error:'Account services have not been configured for this deployment.'}), {status:503,headers:{...headers,'Content-Type':'application/json','Cache-Control':'no-store'}});
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
    if (url.pathname === '/robots.txt') return new Response(request.method === 'HEAD' ? null : `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, { headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
    if (url.pathname === '/sitemap.xml') {
      const [movies, tv] = await Promise.all([seoTmdb('/trending/movie/week?language=en-US', env), seoTmdb('/trending/tv/week?language=en-US', env)]);
      return new Response(request.method === 'HEAD' ? null : seoSitemap(origin, [...seoCards(movies, 'movie'), ...seoCards(tv, 'tv')].map(item => item.path)), { headers: { ...headers, 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300', ...(preview ? { 'X-Robots-Tag': 'noindex' } : {}) } });
    }
    if (/\.[a-z0-9]+$/i.test(url.pathname)) {
      const asset = await env.ASSETS.fetch(request);
      if (url.pathname !== '/index.html' && asset.headers.get('Content-Type')?.includes('text/html')) return new Response('Not found', { status: 404, headers });
      return asset;
    }
    const path = seoPath(url.href);
    if (path !== url.pathname) { url.pathname = path; return Response.redirect(url.href, 308); }
    let meta = await seoDetails(seoRoute(path), env, origin), cards = [];
    if (['/', '/movies', '/tv'].includes(path)) cards = seoCards(await seoTmdb('/trending/' + (path === '/tv' ? 'tv' : 'movie') + '/week?language=en-US', env), path === '/tv' ? 'tv' : 'movie');
    const assetUrl = new URL(request.url); assetUrl.pathname = '/'; assetUrl.search = '';
    const asset = await env.ASSETS.fetch(new Request(assetUrl, { method: 'GET' }));
    if (!asset.ok) return asset;
    if (preview) meta = { ...meta, noindex: true };
    const html = seoDocument(await asset.text(), meta, origin, cards);
    return new Response(request.method === 'HEAD' ? null : html, { status: meta.status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': meta.noindex ? 'private, no-store' : 'public, max-age=0, s-maxage=300', 'X-Robots-Tag': meta.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large' } });
  }
};
