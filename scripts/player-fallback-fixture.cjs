// Local browser fixture: no video provider or account service requests are made.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { parse } = require('@babel/parser');
const root = path.resolve(__dirname, '../dist');
const bundle = fs.readdirSync(path.join(root, 'assets')).find(file => file.endsWith('.js'));
let code = fs.readFileSync(path.join(root, 'assets', bundle), 'utf8');
const builder = parse(code, { sourceType: 'module' }).program.body.find(node => node.type === 'FunctionDeclaration' && node.id?.name === 'w7');
code = code.slice(0, builder.body.start) + '{return "http://127.0.0.1:4178/player?provider="+encodeURIComponent(t)+"&type="+e+"&id="+n+"&season="+r+"&episode="+a;}' + code.slice(builder.body.end);
code = code.replace('https://api.themoviedb.org/3', 'http://127.0.0.1:4177/_fixture/tmdb');
const movie = { id: 299534, title: 'Fallback test title', name: 'Fallback test title', overview: 'Local player fixture. No video streams are loaded.', release_date: '2026-01-01', first_air_date: '2026-01-01', poster_path: null, backdrop_path: null, runtime: 120, vote_average: 8, vote_count: 25, genres: [{ id: 28, name: 'Action' }], production_countries: [], spoken_languages: [], seasons: [{ id: 1, season_number: 2, episode_count: 3, name: 'Season 2' }], number_of_seasons: 2, number_of_episodes: 3, status: 'Released' };
const json = (res, data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:4177');
  if (url.pathname === '/_fixture/controls.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    return res.end('addEventListener("DOMContentLoaded",()=>{const panel=document.createElement("aside");panel.style="position:fixed;bottom:8px;right:8px;z-index:9999;background:#242423;padding:8px;border:1px solid #777;display:flex;gap:8px";for(const [label,signal] of [["Fixture: title unavailable","failure"],["Fixture: playback started","success"],["Fixture: duplicate failure","duplicate"]]){const button=document.createElement("button");button.textContent=label;button.style="padding:8px;color:#101010;background:#e5e1d8";button.onclick=()=>document.querySelector("iframe[data-machview-player]")?.contentWindow.postMessage({fixture:signal},"http://127.0.0.1:4178");panel.append(button)}document.body.append(panel)});');
  }
  if (url.pathname.startsWith('/_fixture/tmdb')) {
    const p = url.pathname;
    return json(res, p.endsWith('/credits') ? { cast: [], crew: [] } : p.endsWith('/images') ? { logos: [], backdrops: [], posters: [] } : p.endsWith('/videos') ? { results: [] } : p.includes('/season/') ? { episodes: [{ id: 1, episode_number: 3, name: 'Fixture episode', overview: '', runtime: 25, still_path: null }] } : /\/(movie|tv)\/\d+$/.test(p) ? movie : { page: 1, total_pages: 1, results: [movie] });
  }
  if (url.pathname.startsWith('/_fixture/supabase')) return json(res, { error: 'Account services disabled in fixture.' }, 503);
  if (url.pathname === '/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end('globalThis.MACHVIEW_CONFIG={supabaseUrl:"http://127.0.0.1:4177/_fixture/supabase",supabasePublishableKey:"fixture",tmdbReadAccessToken:"fixture",usernameEmailDomain:"fixture.invalid"};'); }
  if (url.pathname === '/assets/' + bundle) { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); return res.end(code); }
  let file = path.resolve(root, '.' + url.pathname);
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  if (!path.extname(url.pathname)) file = path.join(root, 'index.html');
  if (file === path.join(root, 'index.html')) { res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(file, 'utf8').replace('</head>', '<script src="/_fixture/controls.js"></script></head>')); }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(4177, '127.0.0.1', () => console.log('Fallback fixture app: http://127.0.0.1:4177/watch/299534'));
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:4178'), provider = url.searchParams.get('provider');
  const failure = provider === 'cinesrc' ? { type: 'cinesrc:error', error: 'Title not found' } : { type: 'PLAYER_EVENT', data: { event: 'not_found' } };
  const success = provider === 'cinesrc' ? { type: 'cinesrc:play' } : { type: 'PLAYER_EVENT', data: { event: 'playing' } };
  res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
  res.end('<!doctype html><html lang="en"><title>Local player fixture</title><style>body{background:#181817;color:#f0efeb;font:16px system-ui;padding:24px}button{padding:12px;margin:8px}</style><h1>Local player fixture</h1><p id="provider"></p><button id="failure">Report title unavailable</button><button id="success">Report playback started</button><button id="duplicate">Report duplicate failure</button><script>document.querySelector("#provider").textContent=new URL(location.href).searchParams.get("provider");const failure=' + JSON.stringify(failure) + ',success=' + JSON.stringify(success) + ';const send=kind=>{parent.postMessage(kind==="success"?success:failure,"http://127.0.0.1:4177");if(kind==="duplicate")parent.postMessage(failure,"http://127.0.0.1:4177")};document.querySelector("#failure").onclick=()=>send("failure");document.querySelector("#success").onclick=()=>send("success");document.querySelector("#duplicate").onclick=()=>send("duplicate");addEventListener("message",event=>{if(event.source===parent&&event.origin==="http://127.0.0.1:4177"&&["failure","success","duplicate"].includes(event.data?.fixture))send(event.data.fixture)});</script></html>');
}).listen(4178, '127.0.0.1', () => console.log('Local player message fixture ready.'));
