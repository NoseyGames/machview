const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),base='http://127.0.0.1:4175';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
  const server=spawn(process.execPath,[path.join(root,'scripts/serve.cjs')],{cwd:root,env:{...process.env,PORT:'4175'},stdio:'pipe',windowsHide:true});
  let browser;
  const result={capturedAt:new Date().toISOString(),application:'Machview',scope:'Desktop home page with live TMDB metadata; provider playback and Supabase requests blocked',tmdbResponses:0};
  try{
    for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break}catch{}await wait(100)}
    browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
    const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const request=route.request(),u=new URL(request.url());
      if(u.hostname.endsWith('.supabase.co')||request.resourceType()==='media'||(request.isNavigationRequest()&&u.origin!==base))return route.abort();
      return route.continue();
    });
    const page=await context.newPage();page.on('response',response=>{if(new URL(response.url()).hostname==='api.themoviedb.org'&&response.ok())result.tmdbResponses++});
    await page.goto(base,{waitUntil:'networkidle',timeout:45000});
    await page.getByRole('img',{name:'Machview',exact:true}).waitFor();
    await page.locator('a[href^="/watch/"]').first().waitFor();
    await page.evaluate(()=>document.fonts.ready);
    if(/flyflix/i.test(await page.locator('body').innerText()))throw new Error('Legacy branding remained in the live page');
    await page.screenshot({path:path.join(root,'analysis/machview-desktop.png')});
    result.title=await page.title();result.brandVisible=true;result.liveCatalogRendered=result.tmdbResponses>0;
    if(!result.liveCatalogRendered)throw new Error('Live catalog did not load');
    fs.writeFileSync(path.join(root,'analysis/brand-preview.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result,null,2));
  }finally{if(browser)await browser.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
