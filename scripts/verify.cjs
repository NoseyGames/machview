const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {parse}=require('@babel/parser');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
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
  const obj={};for(const key of Object.keys(value).sort())if(!excluded.has(key))obj[key]=normalized(value[key]);return obj;
}
const nap=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'analysis/asset-manifest.json'),'utf8'));
  for(const f of manifest.files)assert.equal(sha(fs.readFileSync(path.join(root,'public',f.path))),f.repositorySha256,f.path);
  report.checks.push({name:'Captured repository asset hashes',passed:true,files:manifest.files.length});
  const js=manifest.files.find(f=>f.path.endsWith('.js'));
  const code=fs.readFileSync(path.join(root,'public',js.path),'utf8');
  const pretty=fs.readFileSync(path.join(root,'recovered/index.pretty.js'),'utf8');
  const a=sha(JSON.stringify(normalized(parse(code,{sourceType:'module'}))));
  const b=sha(JSON.stringify(normalized(parse(pretty,{sourceType:'module'}))));
  assert.equal(a,b,'Readable and runnable JavaScript ASTs differ');
  report.checks.push({name:'Readable bundle AST matches runnable sanitized bundle',passed:true,normalizedAstSha256:a});
  const credentials=/eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}|sb_publishable_[A-Za-z0-9_-]+|https:\/\/[A-Za-z0-9]+\.supabase\.co/;
  assert(!credentials.test(code));assert(!credentials.test(pretty));
  report.checks.push({name:'Original service credentials excluded from committed bundles',passed:true});
  const child=spawn(process.execPath,[path.join(root,'scripts/serve.cjs')],{cwd:root,env:{...process.env,PORT:'4174'},stdio:'pipe',windowsHide:true});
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
    const movie={id:299534,title:'Recovery Fixture',name:'Recovery Fixture',original_title:'Recovery Fixture',overview:'Synthetic catalog metadata for local verification.',release_date:'2026-01-01',first_air_date:'2026-01-01',poster_path:'/fixture.svg',backdrop_path:'/fixture.svg',vote_average:8.1,vote_count:25,media_type:'movie',runtime:120,adult:false,genres:[{id:28,name:'Action'}],production_countries:[],spoken_languages:[],seasons:[{id:1,season_number:1,episode_count:2,name:'Season 1'}],number_of_seasons:1,number_of_episodes:2,status:'Released'};
    const fixtureSvg='<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="#181818"/><text x="640" y="360" text-anchor="middle" fill="#e50914" font-family="sans-serif" font-size="48">RECOVERY FIXTURE</text></svg>';
    await context.route('**/*',async route=>{
      const u=new URL(route.request().url());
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
      if(route.request().isNavigationRequest())return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Playback not exercised</title><p>External playback excluded from local verification.</p>'});
      return route.abort();
    });
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base,{waitUntil:'networkidle'});
    await page.getByRole('heading',{name:'Trending This Week'}).waitFor();
    await page.getByRole('link',{name:'Recovery Fixture Recovery Fixture',exact:true}).first().waitFor();
    report.browser.scenarios.push({name:'Home renders catalog fixture and navigation',passed:true});
    await page.screenshot({path:path.join(root,'analysis/local-home.png')});
    await page.getByRole('link',{name:'Movies',exact:true}).click();
    await page.waitForURL(base+'/movies');
    await page.getByRole('heading',{name:'Movies',exact:true}).waitFor();
    report.browser.scenarios.push({name:'Movies navigation and catalog rendering',passed:true});
    await page.goto(base+'/settings',{waitUntil:'networkidle'});
    const toggle=page.getByRole('switch').first();
    const before=await toggle.getAttribute('aria-checked');await toggle.click();
    assert.notEqual(await toggle.getAttribute('aria-checked'),before);
    await page.reload({waitUntil:'networkidle'});
    assert.notEqual(await page.getByRole('switch').first().getAttribute('aria-checked'),before);
    report.browser.scenarios.push({name:'Player setting changes and persists across reload',passed:true});
    await page.evaluate(()=>localStorage.setItem('flyflix-local-bookmarks',JSON.stringify([{id:'299534',publicId:'299534',title:'Recovery Fixture',description:'Synthetic bookmark fixture',thumbnailUrl:'/placeholder-image.png',backdropUrl:'/placeholder-image.png',mediaType:'movie',releaseYear:2026}])));
    await page.goto(base+'/bookmarks',{waitUntil:'networkidle'});
    await page.getByRole('link',{name:'Recovery Fixture Recovery Fixture',exact:true}).first().waitFor();
    report.browser.scenarios.push({name:'Guest bookmarks load from local storage',passed:true});
    await page.goto(base+'/search?q=Recovery',{waitUntil:'networkidle'});
    await page.getByText('Recovery Fixture',{exact:true}).first().waitFor();
    report.browser.scenarios.push({name:'Search consumes fixture response',passed:true});
    await page.goto(base+'/watch/299534',{waitUntil:'networkidle'});
    await page.getByRole('heading',{name:'Recovery Fixture',exact:true}).first().waitFor();
    assert((await page.locator('iframe').count())>0);
    const playerSource=await page.locator('iframe').first().getAttribute('src');
    assert(playerSource&&playerSource.includes('299534'));
    report.browser.scenarios.push({name:'Watch page assembles external player URL; external playback blocked',passed:true,playerOrigin:new URL(playerSource).origin});
    assert.equal(errors.length,0,'Uncaught browser exceptions: '+errors.join('; '));
    report.browser.uncaughtErrors=errors;
    report.browser.blockedExternalOrigins=[...blockedOrigins].sort();
    report.browser.browserVersion=browser.version();
  } finally {
    if(browser)await browser.close();
    child.kill();
  }
}
run().then(()=>{report.passed=true;report.finishedAt=new Date().toISOString();fs.writeFileSync(path.join(root,'analysis/verification.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))}).catch(error=>{report.passed=false;report.failure=error.message;fs.writeFileSync(path.join(root,'analysis/verification.json'),JSON.stringify(report,null,2)+'\n');console.error(error);process.exitCode=1});
