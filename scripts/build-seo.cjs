const fs = require('node:fs'), path = require('node:path');
const seo = require('../seo/core.cjs');
module.exports = function buildSeo(dest, origin, cloudflare) {
  const template = fs.readFileSync(path.join(dest, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(dest, 'index.html'), seo.seoDocument(template, seo.seoRoute('/'), origin));
  fs.writeFileSync(path.join(dest, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
  fs.writeFileSync(path.join(dest, 'sitemap.xml'), seo.seoSitemap(origin));
  if (cloudflare) {
    fs.writeFileSync(path.join(dest, '404.html'), seo.seoDocument(template, seo.seoRoute('/404'), origin));
    fs.writeFileSync(path.join(dest, '_redirects'), '# Navigation and 404 responses are handled by the Pages SEO worker.\n');
    const core = fs.readFileSync(path.resolve(__dirname, '../seo/core.cjs'), 'utf8').replace(/^module\.exports = .+;\s*$/m, '');
    const worker = fs.readFileSync(path.resolve(__dirname, '../seo/worker.mjs'), 'utf8');
    fs.writeFileSync(path.join(dest, '_worker.js'), core + '\n' + worker);
    fs.writeFileSync(path.join(dest, '_routes.json'), JSON.stringify({ version: 1, include: ['/*'], exclude: ['/assets/*', '/vendor/*', '/config.js', '/storage-migration.js', '/machview.css', '/homepage.css', '/site.webmanifest', '/og-image.png', '/logo.png', '/nav-logo.png', '/placeholder-image.png', '/placeholder.png', '/placeholder-poster.png', '/icon-192.png', '/icon-512.png', '/icon-maskable.png', '/machview-wordmark.svg', '/favicon.svg', '/favicon.ico'] }, null, 2) + '\n');
  }
};
