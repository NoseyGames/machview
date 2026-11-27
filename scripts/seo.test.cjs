const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const vm=require('node:vm'),{parse}=require('@babel/parser');
const seo=require('../seo/core.cjs');
const root=path.resolve(__dirname,'..');
const template=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
test('canonical paths drop tracking, episode queries, fragments, and trailing slashes',()=>{
  assert.equal(seo.seoPath('https://example.test/watch/123-tv/?s=2&e=3#player'),'/watch/123-tv');
  assert.equal(seo.seoPath('/?utm_source=test'),'/');
});
test('private/search/shared-list pages are noindex and excluded from the sitemap',()=>{
  const paths=['/search','/settings','/bookmarks','/history','/auth','/lists/shared-list'];
  for(const path of paths)assert.equal(seo.seoRoute(path).noindex,true,path);
  const xml=seo.seoSitemap(seo.SEO_ORIGIN,[...paths,'/watch/123','/watch/123']);
  for(const path of paths)assert(!xml.includes('<loc>'+seo.SEO_ORIGIN+path+'</loc>'));
  assert.equal((xml.match(/\/watch\/123</g)||[]).length,1);
});
test('rendered HTML has one canonical and robots tag, route-specific copy, and crawlable links',()=>{
  const html=seo.seoDocument(template,seo.seoRoute('/movies'),seo.SEO_ORIGIN);
  assert(html.includes('<title>Movies to Watch | Machview</title>'));
  assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
  assert.equal((html.match(/name="robots"/g)||[]).length,1);
  assert(html.includes('<h1>Movies</h1>'));assert(html.includes('href="/tv"'));
  assert(!html.includes('name="keywords"'));assert(!html.includes('geo.region'));
  const again=seo.seoDocument(html,seo.seoRoute('/tv'),seo.SEO_ORIGIN);
  assert.equal((again.match(/id="machview-structured-data"/g)||[]).length,1);
  assert.equal((again.match(/mv-prerender-start/g)||[]).length,1);
  assert(!again.includes('<h1>Movies</h1>'));
});
test('HTML and structured data escape untrusted title text and never invent ratings',()=>{
  const meta={...seo.seoRoute('/watch/123'),title:'</title><script>alert(1)</script>',heading:'A & B',description:'"<unsafe>',entity:{'@type':'Movie','@id':seo.SEO_ORIGIN+'/watch/123#title',name:'</script><script>bad</script>'}};
  const html=seo.seoDocument(template,meta,seo.SEO_ORIGIN);
  assert(!html.includes('<script>alert(1)'));assert(!html.includes('<script>bad'));
  const graph=JSON.parse(html.match(/id="machview-structured-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
  assert.equal(graph['@graph'].find(item=>item['@type']==='Movie').name,meta.entity.name);
  assert(!html.includes('aggregateRating'));assert(!html.includes('ratingCount'));
});
test('unknown routes have a real 404 policy while valid watch/collection routes remain available',()=>{
  assert.equal(seo.seoRoute('/does-not-exist').status,404);
  assert.equal(seo.seoRoute('/watch/not-a-title').status,404);
  assert.equal(seo.seoRoute('/watch/123-tv').status,200);
  assert.equal(seo.seoRoute('/collection/123-film-series').status,200);
});
let worker;
async function loadWorker(){
  if(!worker){const code=fs.readFileSync(path.join(root,'dist/_worker.js'),'utf8');worker=(await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))).default;}
  return worker;
}
const assets={fetch:async request=>new Response(request.url.endsWith('/missing.js')?'Not found':template,{status:request.url.endsWith('/missing.js')?404:200,headers:{'Content-Type':request.url.endsWith('/missing.js')?'text/plain':'text/html'}})};
test('Pages worker serves distinct server HTML, noindex headers, true 404s, and HEAD responses',async()=>{
  const server=await loadWorker();
  const movies=await server.fetch(new Request(seo.SEO_ORIGIN+'/movies'),{ASSETS:assets});
  assert.equal(movies.status,200);assert((await movies.text()).includes('Movies to Watch | Machview'));
  const privatePage=await server.fetch(new Request(seo.SEO_ORIGIN+'/bookmarks'),{ASSETS:assets});
  assert.equal(privatePage.headers.get('X-Robots-Tag'),'noindex, follow');
  const missing=await server.fetch(new Request(seo.SEO_ORIGIN+'/missing-route'),{ASSETS:assets});assert.equal(missing.status,404);
  const head=await server.fetch(new Request(seo.SEO_ORIGIN+'/tv',{method:'HEAD'}),{ASSETS:assets});assert.equal(head.status,200);assert.equal(await head.text(),'');
  const preview=await server.fetch(new Request('https://preview.machview.pages.dev/movies'),{ASSETS:assets});assert.equal(preview.headers.get('X-Robots-Tag'),'noindex, follow');
});
test('Pages worker publishes valid robots and a sitemap containing canonical public URLs',async()=>{
  const server=await loadWorker();
  const robots=await server.fetch(new Request(seo.SEO_ORIGIN+'/robots.txt'),{ASSETS:assets});assert((await robots.text()).includes('Sitemap: '+seo.SEO_ORIGIN+'/sitemap.xml'));
  const sitemap=await server.fetch(new Request(seo.SEO_ORIGIN+'/sitemap.xml'),{ASSETS:assets});assert((await sitemap.text()).includes('<loc>'+seo.SEO_ORIGIN+'/movies</loc>'));
});
test('configured metadata produces an escaped movie preview and factual schema without review counts',async t=>{
  const server=await loadWorker();
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({title:'A & B',overview:'A factual movie synopsis.',poster_path:'/poster.jpg',backdrop_path:'/backdrop.jpg',release_date:'2026-01-01',runtime:120,genres:[{name:'Drama'}]}),{headers:{'Content-Type':'application/json'}}));
  const response=await server.fetch(new Request(seo.SEO_ORIGIN+'/watch/123?s=2'),{ASSETS:assets,TMDB_READ_ACCESS_TOKEN:'fixture-token'}),html=await response.text();
  assert(html.includes('<title>A &amp; B | Machview</title>'));
  assert(html.includes('"@type":"Movie"'));assert(html.includes('"duration":"PT120M"'));
  assert(!html.includes('ratingCount'));assert(!html.includes('fixture-token'));
  assert(html.includes('href="https://machview.pages.dev/watch/123"'));
});
test('public build never silently pulls service credentials from ignored local config',()=>{
  const code=fs.readFileSync(path.join(root,'dist/config.js'),'utf8');
  const localFile=path.join(root,'config.local.json');
  if(fs.existsSync(localFile)){
    const local=JSON.parse(fs.readFileSync(localFile,'utf8'));
    for(const key of ['tmdbReadAccessToken','supabaseUrl','supabasePublishableKey'])if(local[key]&&!process.env[{tmdbReadAccessToken:'TMDB_READ_ACCESS_TOKEN',supabaseUrl:'SUPABASE_URL',supabasePublishableKey:'SUPABASE_PUBLISHABLE_KEY'}[key]])assert(!code.includes(local[key]),'Local '+key+' leaked into public build');
  }
  assert(!code.includes('127.0.0.1'));
});
test('client navigation retains route-specific descriptions and a single canonical/robots tag',()=>{
  const file=fs.readdirSync(path.join(root,'public/assets')).find(file=>file.endsWith('.js'));
  const code=fs.readFileSync(path.join(root,'public/assets',file),'utf8');
  const node=parse(code,{sourceType:'module'}).program.body.find(node=>node.type==='FunctionDeclaration'&&node.id?.name==='$t');
  const elements=[];
  const doc={documentElement:{dataset:{siteOrigin:seo.SEO_ORIGIN}},createElement:tag=>({tag,attributes:{},setAttribute(key,value){this.attributes[key]=value;},remove(){elements.splice(elements.indexOf(this),1);}}),getElementById:()=>null,head:{appendChild(element){elements.push(element);return element;},querySelectorAll(selector){const match=selector.match(/^(meta|link)\[(name|property|rel)="([^"]+)"\]$/);return elements.filter(element=>element.tag===match[1]&&element.attributes[match[2]]===match[3]);}}};
  const location={origin:seo.SEO_ORIGIN,href:seo.SEO_ORIGIN+'/movies?utm_source=test'};
  const component=vm.runInNewContext('('+code.slice(node.start,node.end)+')',{document:doc,window:{location},E:{useEffect:fn=>fn()},URL});
  component({title:'Movies',description:'Legacy category description'});
  assert.equal(doc.head.querySelectorAll('meta[name="description"]')[0].attributes.content,seo.SEO_PAGES['/movies'].description);
  location.href=seo.SEO_ORIGIN+'/tv?category=popular';component({title:'TV Shows'});
  assert.equal(doc.head.querySelectorAll('meta[name="description"]')[0].attributes.content,seo.SEO_PAGES['/tv'].description);
  assert.equal(doc.head.querySelectorAll('link[rel="canonical"]')[0].attributes.href,seo.SEO_ORIGIN+'/tv');
  location.href=seo.SEO_ORIGIN+'/bookmarks';component({title:'Your List'});
  assert.equal(doc.head.querySelectorAll('meta[name="robots"]')[0].attributes.content,'noindex, follow');
  assert.equal(doc.head.querySelectorAll('meta[name="robots"]').length,1);
});
test('a confirmed missing TMDB title returns a noindex 404 rather than a soft 404',async t=>{
  const server=await loadWorker();
  t.mock.method(globalThis,'fetch',async()=>new Response('{}',{status:404}));
  const response=await server.fetch(new Request(seo.SEO_ORIGIN+'/watch/999999999'),{ASSETS:assets,TMDB_READ_ACCESS_TOKEN:'fixture-token'});
  assert.equal(response.status,404);assert.equal(response.headers.get('X-Robots-Tag'),'noindex, follow');
  assert((await response.text()).includes('<title>Title Not Found | Machview</title>'));
});
