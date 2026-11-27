const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {parse}=require('@babel/parser');
const {chromium}=require('playwright-core');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const providerAdditions=JSON.parse(fs.readFileSync(path.join(root,'provider-additions.json'),'utf8'));
const backups=providerAdditions.filter(provider=>provider.group==='backup');
const providerUrl=(provider,type,id,season=1,episode=1)=>provider[type].replaceAll('{id}',String(id)).replaceAll('{season}',String(season)).replaceAll('{episode}',String(episode));
const report={startedAt:new Date().toISOString(),checks:[],browser:{mode:'local frontend with synthetic API fixtures; external playback blocked',scenarios:[]}};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const excluded=new Set(['start','end','loc','extra','leadingComments','trailingComments','innerComments','comments','errors']);
function normalized(value){
  if(Array.isArray(value))return value.map(normalized);
  if(!value||typeof value!=='object')return value;
  // Parentheses can regroup associative logical chains without changing evaluation order.
  if(value.type==='LogicalExpression'){
    const operands=[];
    const collect=n=>{if(n.type==='LogicalExpression'&&n.operator===value.operator){collect(n.left);collect(n.right)}else operands.push(normalized(n))};
    collect(value);return {type:'LogicalExpression',operator:value.operator,operands};
  }
  const obj={};for(const key of Object.keys(value).sort())if(!excluded.has(key)){
    // Prettier removes optional quotes around JSON-generated property names.
    // For noncomputed keys, {"title":x} and {title:x} have the same meaning.
    if(key==='key'&&value.type==='ObjectProperty'&&!value.computed&&['Identifier','StringLiteral'].includes(value.key?.type))obj[key]={type:'StaticPropertyName',name:value.key.name??value.key.value};
    else obj[key]=normalized(value[key]);
  }return obj;
}
const nap=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'analysis/asset-manifest.json'),'utf8'));
  for(const f of manifest.files)assert.equal(sha(fs.readFileSync(path.join(root,'public',f.path))),f.repositorySha256,f.path);
  for(const f of manifest.generatedAssets||[])assert.equal(sha(fs.readFileSync(path.join(root,'public',f.path))),f.repositorySha256,f.path);
  report.checks.push({name:'Captured and generated repository asset hashes',passed:true,capturedFiles:manifest.files.length,generatedFiles:manifest.generatedAssets?.length||0});
  const js=manifest.files.find(f=>f.path.endsWith('.js'));
  const code=fs.readFileSync(path.join(root,'public',js.path),'utf8');
  const pretty=fs.readFileSync(path.join(root,'recovered/index.pretty.js'),'utf8');
  const a=sha(JSON.stringify(normalized(parse(code,{sourceType:'module'}))));
  const b=sha(JSON.stringify(normalized(parse(pretty,{sourceType:'module'}))));
  assert.equal(a,b,'Readable and runnable JavaScript ASTs differ');
  report.checks.push({name:'Readable bundle AST matches runnable sanitized bundle',passed:true,normalizedAstSha256:a});
  const credentials=/eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}|sb_publishable_[A-Za-z0-9_-]+|https:\/\/[A-Za-z0-9]+\.supabase\.co/;
  assert(!credentials.test(code));assert(!credentials.test(pretty));
  assert(!/flyflix/i.test(code));
  const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
  assert(!/flyflix|discord\.gg/i.test(html));
  const webmanifest=JSON.parse(fs.readFileSync(path.join(root,'public/site.webmanifest'),'utf8'));
  assert.equal(webmanifest.name,'Machview');assert.equal(webmanifest.short_name,'Machview');assert.equal(webmanifest.theme_color,'#101010');
  report.checks.push({name:'Machview identity replaces source branding in application, metadata, and install manifest',passed:true});
  report.checks.push({name:'Original service credentials excluded from committed bundles',passed:true});
  assert(!/supabase|PostgrestError|shared_lists|list_likes/i.test(code));
  assert(!/\bAe\s*\./.test(code));
  report.checks.push({name:'Browser-only application contains no account SDK, database client, or cloud list operations',passed:true});
  const parsed=parse(code,{sourceType:'module'});
  const declarations=parsed.program.body.filter(n=>n.type==='VariableDeclaration').flatMap(n=>n.declarations);
  const defaults=declarations.find(n=>n.id?.name==='qE').init;
  const preferenceDefaults=vm.runInNewContext('('+code.slice(defaults.start,defaults.end)+')',{}, {timeout:1000});
  assert.equal(preferenceDefaults.noAds,true);assert.equal(preferenceDefaults.defaultServer,'cinesrc');
  assert(!code.includes('klaxonsdimmy.com'));assert(!code.includes('Suppress Ads'));
  assert(fs.readFileSync(path.join(root,'public/index.html'),'utf8').includes("script-src 'self'"));
  report.checks.push({name:'Ad-loader domain and opt-in control removed; noAds enforced, Server 1 default, parent scripts restricted to same origin',passed:true});
  const watch=declarations.find(n=>n.id?.name==='Nd').init.callee.object.elements;
  const settings=declarations.find(n=>n.id?.name==='B7').init.elements;
  const ids=a=>a.map(o=>o.properties.find(p=>p.key?.name==='id').value.value);
  assert.equal(watch.length,47);assert.equal(settings.length,47);
  assert.equal(new Set(ids(watch)).size,47);assert.equal(new Set(ids(settings)).size,47);
  assert.deepEqual(ids(watch).slice(0,27),['cinesrc','vidbolt','vidstuck','moonflix','vidrift','cinezo','flaxmovies','moviesapi','vidlove','vidfast','filmu','videasy','vidcore','vaplayer','vares','vidking','vixsrc','vidnest','vidgod','vidsrcsu','1embed','vidsrcme','vidlink','vidrock','vidora','embedwave','autoembed']);
  assert.equal(backups.length,20);
  assert.deepEqual(ids(watch).slice(27),backups.map(provider=>provider.id));
  assert.deepEqual([...ids(watch)].sort(),[...ids(settings)].sort());
  const builder=parsed.program.body.find(n=>n.type==='FunctionDeclaration'&&n.id?.name==='w7');
  const playerUrl=vm.runInNewContext('('+code.slice(builder.start,builder.end)+')',{}, {timeout:1000});
  for(const provider of providerAdditions)for(const type of ['movie','tv'])assert.equal(playerUrl(provider.id,type,'123',2,3),providerUrl(provider,type,'123',2,3),provider.id+' '+type);
  report.checks.push({name:'47 unique sources retain the original 27 in order and append 20 backups; every added movie/TV URL matches its template',passed:true,backupProviders:backups.map(provider=>provider.id),urlCases:providerAdditions.length*2});
  const child=spawn(process.execPath,[path.join(root,'scripts/serve.cjs')],{cwd:root,env:{...process.env,PORT:'4174',SITE_URL:'http://127.0.0.1:4174',TMDB_READ_ACCESS_TOKEN:'verification-fixture-token'},stdio:'pipe',windowsHide:true});
  let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
  const base='http://127.0.0.1:4174';
  let browser;
  try{
    let ready=false;
    for(let i=0;i<60;i++){try{if((await fetch(base)).status===200){ready=true;break}}catch{}await nap(100)}
    assert(ready,'Local server did not start: '+logs);
    const routes=JSON.parse(fs.readFileSync(path.join(root,'analysis/routes.json'),'utf8'));
    for(const r of routes){if(r.path==='*')continue;const route=r.path.replace(':id','example').replace(':slug','example').replace(':movieId','299534');assert.equal((await fetch(base+route)).status,200,route)}
    assert.equal((await fetch(base+'/missing.js')).status,404);
    report.checks.push({name:'SPA deep links and missing-asset handling',passed:true,routes:routes.length-1});
    browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
    const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
    const blockedOrigins=new Set();
    const backendRequests=[];
    let externalAdScriptRequests=0;
    const movie={id:299534,title:'Recovery Fixture',name:'Recovery Fixture',original_title:'Recovery Fixture',overview:'Synthetic catalog metadata for local verification.',release_date:'2026-01-01',first_air_date:'2026-01-01',poster_path:'/fixture.svg',backdrop_path:'/fixture.svg',vote_average:8.1,vote_count:25,media_type:'movie',runtime:120,adult:false,genres:[{id:28,name:'Action'}],production_countries:[],spoken_languages:[],seasons:[{id:1,season_number:1,episode_count:2,name:'Season 1'}],number_of_seasons:1,number_of_episodes:2,status:'Released'};
    const fixtureSvg='<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="#17252c"/><circle cx="960" cy="250" r="160" fill="#658e91"/><path d="M0 610 180 340 350 610 650 270 900 610 1100 380 1280 630V720H0Z" fill="#0c171d"/><path d="M0 665 320 535 600 670 840 510 1280 680V720H0Z" fill="#080e12"/></svg>';
    await context.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(/supabase|\/auth\/v1|\/rest\/v1|\/realtime\/v1/.test(u.href))backendRequests.push(u.origin+u.pathname);
      if(u.hostname==='ads.example.test'){externalAdScriptRequests++;return route.fulfill({status:200,contentType:'text/javascript',body:'globalThis.unwantedAdLoaded=true;'});}
      if(u.origin===base)return route.continue();
      if(u.hostname==='api.themoviedb.org'){
        let data;
        if(u.pathname.endsWith('/images'))data={logos:[],backdrops:[],posters:[]};
        else if(u.pathname.endsWith('/credits'))data={cast:[],crew:[]};
        else if(u.pathname.includes('/season/'))data={episodes:[{id:1,episode_number:1,name:'Fixture episode',overview:'',air_date:'2026-01-01',runtime:25,still_path:null}]};
        else if(/\/collection\/\d+$/.test(u.pathname))data={id:1,name:'Fixture Collection',overview:'Synthetic collection',poster_path:null,backdrop_path:null,parts:[movie]};
        else if(/\/(movie|tv)\/\d+$/.test(u.pathname))data=movie;
        else if(u.pathname.includes('/genre/'))data={genres:movie.genres};
        else if(u.pathname.endsWith('/videos'))data={results:[]};
        else data={page:1,total_pages:1,total_results:1,results:[movie]};
        return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
      }
      if(u.hostname==='image.tmdb.org')return route.fulfill({status:200,contentType:'image/svg+xml',body:fixtureSvg});
      blockedOrigins.add(u.origin);
      if(route.request().isNavigationRequest()){
        const signal=u.hostname==='cinesrc.st'?{type:'cinesrc:error',error:'Fixture missing title'}:u.hostname==='bingeapi.st'?{source:'bingeapi_player',event:'error',info:'No sources for fixture title'}:{type:'PLAYER_EVENT',data:{event:'not_found'}};
        return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Playback not exercised</title><p>External playback excluded from local verification.</p><button id="fixture-fail">Report fixture failure</button><script>document.querySelector("#fixture-fail").onclick=()=>parent.postMessage('+JSON.stringify(signal)+',"'+base+'");</script>'});
      }
      return route.abort();
    });
    const page=await context.newPage();
    // Assert visible UI readiness; background catalog work is not a page-load boundary.
    page.setDefaultNavigationTimeout(15000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const parentScriptRequests=[];
    page.on('request',request=>{if(request.resourceType()==='script'&&request.frame()===page.mainFrame())parentScriptRequests.push(request.url());});
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{localStorage.setItem('flyflix-local-bookmarks',JSON.stringify([{id:'legacy-fixture',publicId:'legacy-fixture',title:'Saved before Machview',mediaType:'movie'}]));localStorage.removeItem('machview-local-bookmarks');});
    await page.reload({waitUntil:'domcontentloaded'});
    const migrated=await page.evaluate(()=>JSON.parse(localStorage.getItem('machview-local-bookmarks')||'[]'));
    assert(migrated.some(item=>item.id==='legacy-fixture'));
    report.browser.scenarios.push({name:'Legacy saved watchlist migrates to Machview storage',passed:true});
    assert((await page.title()).includes('Machview'));
    await page.getByRole('img',{name:'Machview',exact:true}).waitFor();
    assert(!/flyflix/i.test(await page.locator('body').innerText()));
    assert.equal(await page.locator('a[href*="discord.gg"]').count(),0);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(16, 16, 16)');
    await page.getByRole('heading',{name:'Trending This Week'}).waitFor();
    await page.getByRole('link',{name:'Recovery Fixture Recovery Fixture',exact:true}).first().waitFor();
    report.browser.scenarios.push({name:'Home renders catalog fixture and navigation',passed:true});
    await page.screenshot({path:path.join(root,'analysis/local-home.png')});
    const featureBox=await page.locator('.mv-feature').boundingBox();
    const artworkBox=await page.locator('.mv-feature-art').boundingBox();
    const catalogBox=await page.locator('.mv-catalog').boundingBox();
    assert(featureBox.height<=360&&featureBox.height>=250,'Desktop feature exceeds the contained layout');
    assert(artworkBox.width<1440*0.6,'Featured image dominates the viewport width');
    assert(catalogBox.y<800,'Catalog is pushed below the desktop first screen');
    assert.equal(await page.locator('h1').count(),1);
    assert(!await page.evaluate(()=>document.documentElement.classList.contains('lenis')),'Reduced motion should bypass smooth scrolling');
    await page.keyboard.press('Control+k');
    assert.equal(await page.getByRole('searchbox',{name:'Search movies and shows'}).evaluate(el=>el===document.activeElement),true);
    await page.getByRole('searchbox',{name:'Search movies and shows'}).fill('Recovery');
    await page.getByRole('searchbox',{name:'Search movies and shows'}).press('Enter');
    await page.waitForURL(base+'/search?q=Recovery');
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.waitForFunction(()=>document.documentElement.classList.contains('lenis'));
    await page.locator('header nav').getByRole('link',{name:'Movies',exact:true}).click();
    await page.waitForURL(base+'/movies');
    await page.waitForFunction(()=>!document.documentElement.classList.contains('lenis'),null,{timeout:5000});
    assert(!await page.evaluate(()=>document.documentElement.classList.contains('lenis')),'Homepage scrolling engine was not destroyed on navigation');
    await page.emulateMedia({reducedMotion:'reduce'});
    report.browser.scenarios.push({name:'Contained desktop feature leaves the catalog in view; homepage search and keyboard shortcut work; motion respects preferences and cleans up on navigation',passed:true,featureHeight:featureBox.height,artworkWidth:artworkBox.width,catalogTop:catalogBox.y});
    await page.getByRole('heading',{name:'Movies',exact:true}).waitFor();
    report.browser.scenarios.push({name:'Movies navigation and catalog rendering',passed:true});
    await page.goto(base+'/settings',{waitUntil:'domcontentloaded'});
    assert.equal(await page.getByText('Suppress Ads',{exact:true}).count(),0);
    assert.equal(await page.getByRole('switch').count(),2);
    const toggle=page.getByRole('switch').first();
    const before=await toggle.getAttribute('aria-checked');await toggle.click();
    assert.notEqual(await toggle.getAttribute('aria-checked'),before);
    await page.reload({waitUntil:'domcontentloaded'});
    assert.notEqual(await page.getByRole('switch').first().getAttribute('aria-checked'),before);
    report.browser.scenarios.push({name:'Player setting changes and persists across reload',passed:true});
    await page.getByText('Server selection',{exact:true}).waitFor();
    await page.getByText('Starts with Server 1 and tries the next server when the player reports a failure. You can also switch on the watch page.',{exact:true}).waitFor();
    assert.equal(await page.locator('select').count(),0);
    report.browser.scenarios.push({name:'Settings explains automatic ordered server selection instead of offering a conflicting preferred server',passed:true});
    await page.evaluate(()=>localStorage.setItem('machview-local-bookmarks',JSON.stringify([{id:'299534',publicId:'299534',title:'Recovery Fixture',description:'Synthetic bookmark fixture',thumbnailUrl:'/placeholder-image.png',backdropUrl:'/placeholder-image.png',mediaType:'movie',releaseYear:2026}])));
    await page.goto(base+'/bookmarks',{waitUntil:'domcontentloaded'});
    await page.getByRole('link',{name:'Recovery Fixture Recovery Fixture',exact:true}).first().waitFor();
    report.browser.scenarios.push({name:'Guest bookmarks load from local storage',passed:true});
    await page.getByRole('button',{name:'Remove Recovery Fixture from watchlist',exact:true}).click();
    await page.getByRole('heading',{name:'Your list is empty',exact:true}).waitFor();
    await page.goto(base+'/movies',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Save Recovery Fixture to watchlist',exact:true}).first().click();
    await page.locator('header nav').getByRole('link',{name:'My List',exact:true}).click();
    await page.getByRole('link',{name:'Recovery Fixture Recovery Fixture',exact:true}).first().waitFor();
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('link',{name:'Recovery Fixture Recovery Fixture',exact:true}).first().waitFor();
    await page.getByRole('button',{name:'Import / Export',exact:true}).click();
    const exported=page.waitForEvent('download');
    await page.getByRole('button',{name:'Export Watch List',exact:true}).click();
    const download=await exported;
    assert(JSON.parse(fs.readFileSync(await download.path(),'utf8')).some(item=>item.title==='Recovery Fixture'));
    await page.getByRole('button',{name:'Import / Export',exact:true}).click();
    const chooserOpened=page.waitForEvent('filechooser');
    await page.getByRole('button',{name:'Import Watch List',exact:true}).click();
    await (await chooserOpened).setFiles({name:'watchlist.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([{id:'777',publicId:'777',title:'Imported local title',mediaType:'movie'}]))});
    await page.getByRole('link',{name:'Imported local title Imported local title',exact:true}).waitFor();
    report.browser.scenarios.push({name:'Browser-only watchlist adds/removes titles, persists after reload, exports JSON, and imports JSON',passed:true});
    await page.getByRole('button',{name:'Menu',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Sign In',exact:true}).count(),0);
    await page.getByRole('link',{name:'History',exact:true}).click();
    await page.getByRole('heading',{name:'Watch History',exact:true}).waitFor();
    await page.evaluate(()=>{localStorage.setItem('machview-watch-history',JSON.stringify([{publicId:'299534',title:'History fixture',mediaType:'movie',watchedAt:Date.now()}]));window.dispatchEvent(new Event('storage'));});
    await page.getByRole('button',{name:'Import / Export',exact:true}).click();
    const historyExported=page.waitForEvent('download');
    await page.getByRole('button',{name:'Export History',exact:true}).click();
    const historyDownload=await historyExported;
    assert.equal(JSON.parse(fs.readFileSync(await historyDownload.path(),'utf8'))[0].title,'History fixture');
    await page.getByText('Exported 1 watch history item!',{exact:true}).waitFor();
    await page.goto(base+'/discover',{waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:'Discover collections',exact:true}).waitFor();
    assert.equal(await page.getByText('Community Lists',{exact:true}).count(),0);
    const collection=declarations.find(item=>item.id?.name==='Qd').init;
    const collectionList=vm.runInNewContext('('+code.slice(collection.start,collection.end)+')',{}, {timeout:1000});
    await page.goto(base+'/collection/'+collectionList[0].slug,{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Save All to Watchlist',exact:true}).click();
    await page.getByRole('button',{name:'Saved to Watchlist',exact:true}).waitFor();
    await page.goto(base+'/auth',{waitUntil:'domcontentloaded'});await page.waitForURL(base+'/bookmarks');
    assert.equal(backendRequests.length,0,'Unexpected account/database request');
    report.browser.scenarios.push({name:'Account-free menu, collection saving, Discover, and legacy auth redirect work without backend requests',passed:true});
    await page.goto(base+'/search?q=Recovery',{waitUntil:'domcontentloaded'});
    await page.getByText('Recovery Fixture',{exact:true}).first().waitFor();
    report.browser.scenarios.push({name:'Search consumes fixture response',passed:true});
    await page.evaluate(()=>{const prefs=JSON.parse(localStorage.getItem('machview-player-prefs')||'{}');localStorage.setItem('machview-player-prefs',JSON.stringify({...prefs,playerLayout:'default',noAds:false}));});
    await page.goto(base+'/watch/299534',{waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:'Recovery Fixture',exact:true}).first().waitFor();
    assert((await page.locator('iframe').count())>0);
    assert.equal(await page.locator('iframe').first().getAttribute('src'),'about:blank');
    await page.getByRole('button',{name:'Play',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('iframe')?.src.includes('299534'));
    const playerSource=await page.locator('iframe').first().getAttribute('src');
    assert(playerSource&&playerSource.includes('299534'));
    assert.equal(new URL(playerSource).origin,'https://cinesrc.st');
    report.browser.scenarios.push({name:'Watch page assembles external player URL; external playback blocked',passed:true,playerOrigin:new URL(playerSource).origin});
    const assertFramePolicy=async()=>{
      const frame=page.locator('iframe').first();const policy=await frame.getAttribute('sandbox');
      assert(policy&&policy.includes('allow-scripts')&&policy.includes('allow-same-origin'));
      assert(!/allow-popups|allow-top-navigation/.test(policy));
      assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer');
    };
    await assertFramePolicy();
    assert(parentScriptRequests.every(url=>new URL(url).origin===base),'Unexpected parent script request after Play');
    let cspBlocked=false;
    try{await page.addScriptTag({url:'https://ads.example.test/loader.js'});}catch{cspBlocked=true}
    assert(cspBlocked);assert.equal(externalAdScriptRequests,0);
    report.browser.scenarios.push({name:'Legacy noAds:false cannot restore the ad loader; Play injects no external script; CSP blocks an injected external script',passed:true});
    assert.equal(await page.locator('details.mv-player-backups').evaluate(element=>element.open),false);
    for(const provider of providerAdditions){
      if(provider.group==='backup'&&!await page.locator('details.mv-player-backups').evaluate(element=>element.open))await page.locator('details.mv-player-backups > summary').click();
      await page.getByRole('button',{name:provider.name,exact:true}).click();
      await page.waitForFunction(expected=>document.querySelector('iframe')?.src===expected,playerUrl(provider.id,'movie','299534',1,1));
      await assertFramePolicy();
    }
    report.browser.scenarios.push({name:'Movie watch page selects all 24 added sources, with 20 backups in an expandable group',passed:true});
    await page.getByRole('button',{name:'AutoEmbed',exact:true}).click();
    for(const provider of backups){
      await page.frameLocator('iframe[data-machview-player]').getByRole('button',{name:'Report fixture failure',exact:true}).click();
      await page.waitForFunction(expected=>document.querySelector('iframe')?.src===expected,playerUrl(provider.id,'movie','299534',1,1));
      assert.equal(await page.locator('details.mv-player-backups').evaluate(element=>element.open),true);
      assert.equal(await page.getByRole('button',{name:provider.name,exact:true}).getAttribute('aria-pressed'),'true');
    }
    await page.frameLocator('iframe[data-machview-player]').getByRole('button',{name:'Report fixture failure',exact:true}).click();
    await page.getByRole('button',{name:'Try again',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('iframe')?.src.startsWith('https://cinesrc.st/'));
    assert.equal(await page.locator('details.mv-player-backups').evaluate(element=>element.open),false);
    report.browser.scenarios.push({name:'Player errors advance through every appended backup, open the group automatically, stop at the end, and retry Server 1',passed:true});
    await page.goto(base+'/watch/299534-tv?s=2&e=3',{waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:'Recovery Fixture',exact:true}).first().waitFor();
    assert.equal(await page.locator('iframe').first().getAttribute('src'),'about:blank');
    await page.getByRole('button',{name:'Play',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('iframe')?.src.includes('/tv/'));
    for(const provider of providerAdditions){
      if(provider.group==='backup'&&!await page.locator('details.mv-player-backups').evaluate(element=>element.open))await page.locator('details.mv-player-backups > summary').click();
      await page.getByRole('button',{name:provider.name,exact:true}).click();
      await page.waitForFunction(expected=>document.querySelector('iframe')?.src===expected,playerUrl(provider.id,'tv','299534',2,3));
      await assertFramePolicy();
    }
    report.browser.scenarios.push({name:'TV watch page selects all 24 added sources and retains season/episode in every URL',passed:true});
    await page.evaluate(()=>{const prefs=JSON.parse(localStorage.getItem('machview-player-prefs')||'{}');localStorage.setItem('machview-player-prefs',JSON.stringify({...prefs,playerLayout:'fullscreen',noAds:false}));});
    await page.goto(base+'/watch/299534',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Play',exact:true}).waitFor();
    assert.equal(await page.locator('iframe').first().getAttribute('src'),'about:blank');
    await page.getByRole('button',{name:'Play',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('iframe')?.src.includes('299534'));
    await assertFramePolicy();
    const playerFrame=await (await page.locator('iframe').first().elementHandle()).contentFrame();
    assert(playerFrame,'Fixture player frame did not load');
    await playerFrame.waitForURL(url=>url.href.includes('299534'),{waitUntil:'domcontentloaded',timeout:10000});
    const isolation=await playerFrame.evaluate(()=>{
      const popupBlocked=window.open('https://ads.example.test/popup')===null;
      let topNavigationBlocked=false;try{window.top.location.href='https://ads.example.test/redirect'}catch{topNavigationBlocked=true}
      return {popupBlocked,topNavigationBlocked};
    });
    assert.equal(isolation.popupBlocked,true);assert.equal(isolation.topNavigationBlocked,true);
    assert(page.url().startsWith(base));
    report.browser.scenarios.push({name:'Fullscreen Play defers provider loading; player sandbox blocks popup and top navigation attempts',passed:true});
    for(const route of ['/auth','/install','/terms','/privacy','/dmca','/settings']){
      await page.goto(base+route,{waitUntil:'domcontentloaded'});
      assert((await page.title()).includes('Machview'),route+' title');
      assert(!/flyflix/i.test(await page.locator('body').innerText()),route+' body');
      assert.equal(await page.locator('a[href*="flyflix"],a[href*="discord.gg"]').count(),0);
    }
    report.browser.scenarios.push({name:'Auth, installation, legal, and settings pages contain Machview identity with no legacy community/contact links',passed:true});
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{const prefs=JSON.parse(localStorage.getItem('machview-player-prefs')||'{}');localStorage.setItem('machview-player-prefs',JSON.stringify({...prefs,playerLayout:'default'}));});
    await page.goto(base+'/watch/299534',{waitUntil:'domcontentloaded'});
    await page.locator('details.mv-player-backups > summary').click();
    assert.equal(await page.getByRole('button',{name:'BingeAPI',exact:true}).isVisible(),true);
    assert.equal(await page.getByRole('button',{name:'VidSrc mirror',exact:true}).isVisible(),true);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile backup controls overflow horizontally');
    assert.equal(await page.locator('iframe').first().getAttribute('src'),'about:blank','Opening backup choices must not load a player before Play');
    report.browser.scenarios.push({name:'Mobile backup group expands within 390px and does not load a player before Play',passed:true});
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.getByRole('img',{name:'Machview',exact:true}).waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile page overflows horizontally');
    await page.screenshot({path:path.join(root,'analysis/machview-mobile.png')});
    report.browser.scenarios.push({name:'Machview mobile home fits a 390px viewport',passed:true});
    assert.equal(errors.length,0,'Uncaught browser exceptions: '+errors.join('; '));
    report.browser.uncaughtErrors=errors;
    assert.equal(backendRequests.length,0,'Unexpected account/database request');
    report.browser.backendRequests=backendRequests;
    report.browser.blockedExternalOrigins=[...blockedOrigins].sort();
    report.browser.browserVersion=browser.version();
  } finally {
    if(browser)await browser.close();
    child.kill();
  }
}
run().then(()=>{report.passed=true;report.finishedAt=new Date().toISOString();fs.writeFileSync(path.join(root,'analysis/verification.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))}).catch(error=>{report.passed=false;report.failure=error.message;fs.writeFileSync(path.join(root,'analysis/verification.json'),JSON.stringify(report,null,2)+'\n');console.error(error);process.exitCode=1});
