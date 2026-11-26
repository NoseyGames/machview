// Capture only browser-delivered public files. No server source is inferred.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const runtime = process.env.FLYFLIX_TOOLCHAIN ? createRequire(path.resolve(process.env.FLYFLIX_TOOLCHAIN)) : require;
const { chromium } = runtime('playwright-core');
const root = path.resolve(__dirname, '..');
const origin = 'https://flyflix.app';
const raw = path.join(root, '.capture', 'public');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const records = new Map();
const pending = new Set();
const failures = [];
function destination(url) {
  const u = new URL(url);
  if (u.origin !== origin || u.search) return null;
  const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
  const out = path.resolve(raw, rel);
  if (!out.startsWith(raw + path.sep)) throw new Error('Invalid asset path');
  return out;
}
function save(url, body, type, status, discovery) {
  const file = destination(url);
  if (!file) return;
  const ext=path.extname(file).toLowerCase();
  if ((ext==='.map'&&!/json/.test(type)) || (ext==='.js'&&!/javascript/.test(type)) || (ext==='.css'&&!/css/.test(type)) || (/^\.(png|jpg|jpeg|ico|svg|webp)$/.test(ext)&&!/image|octet-stream/.test(type))) return;
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, body);
  records.set(url, {url, path:path.relative(raw,file).replaceAll('\\','/'), bytes:body.length, sha256:sha(body), contentType:type, status, discovery});
}
(async () => {
  fs.mkdirSync(raw,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.BROWSER_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
  const context = await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  const page = await context.newPage();
  page.on('response', response => {
    const u = new URL(response.url());
    if (u.origin !== origin || response.status() !== 200 || u.search || /[{}$]/.test(u.pathname)) return;
    if (u.pathname.endsWith('.map') && !/json/.test(response.headers()['content-type']||'')) return;
    const task = response.body().then(b=>save(response.url(),b,response.headers()['content-type']||'',response.status(),'browser-response')).catch(e=>failures.push({url:response.url(),error:e.message}));
    pending.add(task); task.finally(()=>pending.delete(task));
  });
  await page.goto(origin+'/',{waitUntil:'networkidle',timeout:45000});
  await page.screenshot({path:path.join(root,'.capture','original-home.png'),fullPage:false});
  fs.writeFileSync(path.join(root,'.capture','original-dom.html'),await page.content());
  await Promise.all([...pending]);
  const queue = new Set();
  function scan() {
    for (const item of records.values()) {
      if (!/javascript|css|html|json|manifest/.test(item.contentType) && !/\.(?:js|css|html|json|webmanifest)$/.test(item.path)) continue;
      const text=fs.readFileSync(path.join(raw,item.path),'utf8');
      const patterns=[/(?:src|href)=["']([^"']+)["']/g, /["'`](\/?assets\/[^"'`\s<>]+)["'`]/g, /["'](\/[^"'\s<>]+\.(?:png|jpg|jpeg|ico|svg|webp|webmanifest|woff2?))["']/g, /(?:from\s*|import\s*\()["'](\.[^"']+)["']/g, /url\(["']?([^)'"\s]+)["']?\)/g, /sourceMappingURL=([^\s*]+)/g];
      for(const re of patterns) for(const m of text.matchAll(re)) { try {const u=new URL(m[1],item.url); if(u.origin===origin&&!u.search&&!/[{}$]/.test(u.pathname)&&!records.has(u.href)&&!u.pathname.endsWith('/')) queue.add(u.href);}catch{}}
    }
  }
  const attempted = new Set();
  scan();
  // Check conventional adjacent source maps too; record HTML fallbacks distinctly.
  for (const item of records.values()) if (/\.(js|css)$/.test(item.path)) queue.add(item.url+'.map');
  while (queue.size) {
    const url=queue.values().next().value; queue.delete(url);
    if(attempted.has(url)||records.has(url)) continue; attempted.add(url);
    const result=await page.evaluate(async url=>{try{const r=await fetch(url);const b=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return {status:r.status,type:r.headers.get('content-type')||'',base64:btoa(s)}}catch(e){return{error:e.message}}},url);
    if(result.error||result.status!==200|| (/\.(map|png|jpe?g|ico|svg|webp)$/.test(url)&&/html/.test(result.type))){failures.push({url,status:result.status||null,contentType:result.type||null,error:result.error||'not-the-requested-file-type'});continue;}
    save(url,Buffer.from(result.base64,'base64'),result.type,result.status,'referenced-public-asset'); scan();
  }
  await Promise.all([...pending]);
  await browser.close();
  const manifest={origin,capturedAt:new Date().toISOString(),files:[...records.values()].sort((a,b)=>a.path.localeCompare(b.path)),failures};
  fs.writeFileSync(path.join(root,'.capture','manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({files:manifest.files.length,bytes:manifest.files.reduce((n,f)=>n+f.bytes,0),paths:manifest.files.map(f=>f.path),failures},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
