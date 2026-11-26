const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),base='http://127.0.0.1:4176',shots=path.join(root,'.shots/home');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 fs.mkdirSync(shots,{recursive:true});
 const server=spawn(process.execPath,[path.join(root,'scripts/serve.cjs')],{cwd:root,env:{...process.env,PORT:'4176'},stdio:'pipe',windowsHide:true});
 let browser;
 const report={checkedAt:new Date().toISOString(),scope:'Built homepage with live TMDB artwork; backend records and video playback blocked',cases:[],uncaughtErrors:[]};
 try{
  for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break}catch{}await wait(100)}
  browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
  const context=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'no-preference',serviceWorkers:'block'});
  await context.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===base&&u.pathname==='/_audit.js')return route.fulfill({status:200,contentType:'text/javascript',body:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')});
   if(u.hostname.endsWith('.supabase.co')||req.resourceType()==='media'||(req.isNavigationRequest()&&u.origin!==base))return route.abort();
   return route.continue();
  });
  const page=await context.newPage();page.on('pageerror',e=>report.uncaughtErrors.push(e.message));
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.locator('.mv-feature-title').filter({hasNotText:'Tonight’s feature'}).waitFor();
  await page.locator('.mv-catalog a[href^="/watch/"]').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(800);
  await page.addScriptTag({url:base+'/_audit.js'});
  async function measure(name,file){
   const geometry=await page.evaluate(()=>{const rect=selector=>{const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();return{x,y,width,height}};return{viewport:{width:innerWidth,height:innerHeight},feature:rect('.mv-feature'),artwork:rect('.mv-feature-art'),catalog:rect('.mv-catalog'),overflowX:document.documentElement.scrollWidth>innerWidth+1,h1s:document.querySelectorAll('h1').length,font:getComputedStyle(document.body).fontFamily,motionEngine:document.documentElement.classList.contains('lenis')}});
   const audit=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return{passes:r.passes.length,incomplete:r.incomplete.map(x=>x.id),violations:r.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}});
   await page.screenshot({path:path.join(shots,file)});
   report.cases.push({name,screenshot:file,...geometry,audit});
   assert(!geometry.overflowX,name+' horizontal overflow');
   assert.equal(geometry.h1s,1);
  }
  await measure('Desktop','d-home.png');
  await page.mouse.move(0,0);await page.screenshot({path:path.join(shots,'h-feature-rest.png')});
  await page.locator('.mv-feature-art').hover();await page.waitForTimeout(650);await page.screenshot({path:path.join(shots,'h-feature-hover.png')});
  await page.mouse.move(0,0);await page.screenshot({path:path.join(shots,'h-action-rest.png')});
  await page.locator('.mv-action-primary').hover();await page.waitForTimeout(200);await page.screenshot({path:path.join(shots,'h-action-hover.png')});
  await page.mouse.move(0,0);
  await page.reload({waitUntil:'networkidle'});await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Skip to content');
  await page.screenshot({path:path.join(shots,'k-home.png')});
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(700);
  await page.addScriptTag({url:base+'/_audit.js'});
  await page.locator('h1').click();await measure('Mobile','m-home.png');
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(100);
  await measure('Reduced motion mobile','r-home.png');
  assert.equal(report.cases.at(-1).motionEngine,false);
  fs.copyFileSync(path.join(shots,'d-home.png'),path.join(root,'analysis/machview-desktop.png'));
  fs.copyFileSync(path.join(shots,'m-home.png'),path.join(root,'analysis/machview-mobile.png'));
  report.seriousOrCriticalViolations=report.cases.reduce((n,c)=>n+c.audit.violations.filter(v=>v.impact==='serious'||v.impact==='critical').length,0);
  report.passed=report.uncaughtErrors.length===0&&report.seriousOrCriticalViolations===0;
  fs.writeFileSync(path.join(root,'analysis/homepage-qa.json'),JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(path.join(shots,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({passed:report.passed,uncaughtErrors:report.uncaughtErrors,seriousOrCriticalViolations:report.seriousOrCriticalViolations,cases:report.cases.map(c=>({name:c.name,feature:c.feature,artwork:c.artwork,catalogTop:c.catalog.y,overflowX:c.overflowX,violations:c.audit.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))}))},null,2));
  if(!report.passed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
