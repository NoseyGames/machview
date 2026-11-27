const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const prettier = require('prettier');
const { parse } = require('@babel/parser');
const adPolicy=require('./ad-policy.cjs');
const brand=require('./brand.cjs');
const homepage=require('./homepage.cjs');
const accessibility=require('./home-accessibility.cjs');
const playerFallback=require('./player-fallback.cjs');
const seoPatch=require('./seo-patch.cjs');
const localOnly=require('./local-only.cjs');
const root = path.resolve(__dirname, '..');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const out = p => path.join(root, p);
const symbols = {
  GD:'Browser-only compatibility boundary', gr:'Browser-only compatibility hook',
  KD:'Browser bookmark provider', Jh:'Browser watch history',
  rs:'TMDB JSON request wrapper', Zh:'TMDB result normalizer', oj:'Catalog loader',
  Wd:'Genre discovery', c$:'Multi-search', kv:'Collection loader', lj:'Title and season details',
  _j:'Player preference hook', w7:'External player URL builder', E7:'Watch controller',
  u7:'Home page', g7:'Movies page', y7:'TV page', N7:'Bookmarks page', O7:'History page',
  L7:'Discover page', P7:'Shared list page', z7:'Collection page', b7:'Search page',
  T7:'DMCA page', k7:'Terms page', j7:'Privacy page', C7:'Install page',
  $7:'Settings page', _7:'Watch route wrapper', U7:'Authentication page', I7:'Route configuration'
};
const configuration = {r$:'tmdbReadAccessToken'};
const providers=JSON.parse(fs.readFileSync(out('provider-additions.json'),'utf8'));
if(new Set(providers.map(p=>p.id)).size!==providers.length)throw new Error('Duplicate added provider IDs');
for(const p of providers){
  if(!/^[a-z0-9-]+$/.test(p.id)||!p.name||!p.movie.startsWith('https://')||!p.tv.startsWith('https://'))throw new Error('Invalid provider configuration');
  for(const template of [p.movie,p.tv])if(/[`${}]/.test(template.replaceAll('{id}','').replaceAll('{season}','').replaceAll('{episode}','')))throw new Error('Invalid provider URL template');
}
(async () => {
  const manifest=JSON.parse(fs.readFileSync(out('.capture/manifest.json'),'utf8'));
  const files=[];
  const patches=[];
  let syntaxNodes=0;
  let moduleNodes=0;
  let functionIndex=[];
  for(const item of manifest.files) {
    let bytes=fs.readFileSync(out('.capture/public/'+item.path));
    if(sha(bytes)!==item.sha256) throw new Error('Capture identity mismatch: '+item.path);
    const rawBytes=bytes;
    if(item.path.endsWith('.js')) {
      const original=bytes.toString('utf8');
      const ast=parse(original,{sourceType:'module'});
      const edits=[];
      let serviceEdits=0;
      const modifiedProviderBindings=[];
      moduleNodes=ast.program.body.length;
      const routes=[];
      const walk=node=>{
        if(!node||typeof node!=='object')return;
        if(typeof node.type==='string')syntaxNodes++;
        if(node.type==='VariableDeclarator'&&node.id?.type==='Identifier'&&configuration[node.id.name]) {
          if(node.init?.type!=='StringLiteral') throw new Error('Configuration initializer changed: '+node.id.name);
          const field=configuration[node.id.name];
          edits.push({start:node.init.start,end:node.init.end,value:'globalThis.FLYFLIX_CONFIG.'+field});
          serviceEdits++;
          patches.push({kind:'external-service-configuration',symbol:node.id.name,field,originalUtf8Start:Buffer.byteLength(original.slice(0,node.init.start)),originalUtf8End:Buffer.byteLength(original.slice(0,node.init.end)),originalValueSha256:sha(node.init.value)});
        }
        if(node.type==='VariableDeclarator'&&['Nd','B7'].includes(node.id?.name)) {
          const array=node.id.name==='Nd'?node.init?.callee?.object:node.init;
          if(array?.type!=='ArrayExpression')throw new Error('Provider list shape changed: '+node.id.name);
          const ids=new Set(array.elements.map(e=>e.properties.find(p=>p.key?.name==='id')?.value?.value));
          const missing=providers.filter(p=>!ids.has(p.id));
          if(missing.length){
            const elements=missing.map(p=>'{id:'+JSON.stringify(p.id)+','+(node.id.name==='Nd'?'label':'name')+':'+JSON.stringify(p.name)+(p.group==='backup'?',backup:!0':'')+'}');
            const at=array.elements.length?array.elements.at(-1).end:array.start+1;
            edits.push({start:at,end:at,value:(array.elements.length?',':'')+elements.join(',')});
          }
          modifiedProviderBindings.push({binding:node.id.name,original:ids.size,added:missing.map(p=>p.id),total:ids.size+missing.length});
        }
        if(node.type==='FunctionDeclaration'&&node.id?.name==='w7') {
          const statement=node.body.body.find(n=>n.type==='SwitchStatement');
          if(!statement)throw new Error('Player builder shape changed');
          const ids=new Set(statement.cases.map(c=>c.test?.value));
          const missing=providers.filter(p=>!ids.has(p.id));
          const template=s=>'`'+s.replaceAll('{id}','${n}').replaceAll('{season}','${c}').replaceAll('{episode}','${d}')+'`';
          const cases=missing.map(p=>'case '+JSON.stringify(p.id)+':return e==="movie"?'+template(p.movie)+':'+template(p.tv)+';').join('');
          const defaultCase=statement.cases.find(c=>c.test===null);
          if(!defaultCase)throw new Error('Missing player fallback');
          if(cases)edits.push({start:defaultCase.start,end:defaultCase.start,value:cases});
        }
        if(node.type==='FunctionDeclaration'&&symbols[node.id?.name]) {
          const symbol=node.id.name;
          functionIndex.push({symbol,description:symbols[symbol],originalUtf8Start:Buffer.byteLength(original.slice(0,node.start)),originalUtf8End:Buffer.byteLength(original.slice(0,node.end)),readableFile:'recovered/index.pretty.js'});
        }
        if(node.type==='ObjectProperty'&&node.key?.name==='path'&&node.value?.type==='StringLiteral'&&node.start>900000) routes.push({path:node.value.value,originalUtf8Start:Buffer.byteLength(original.slice(0,node.value.start))});
        for(const v of Object.values(node)) {if(Array.isArray(v)){for(const child of v)walk(child)}else if(v&&typeof v==='object')walk(v)}
      };
      walk(ast);
      if(serviceEdits!==1) throw new Error('Expected the TMDB service configuration replacement');
      if(modifiedProviderBindings.length!==2)throw new Error('Expected watch and settings provider lists');
      patches.push({kind:'additional-player-integrations',providers:providers.map(p=>({id:p.id,name:p.name,documentation:p.documentation,evidence:p.evidence||'provider documentation',group:p.group||'original addition'})),lists:modifiedProviderBindings,details:'Appended public movie/TV embed templates and matching source entries. Backup entries follow the original 27 sources. Documented and source-observed endpoints are distinguished; playback availability is not established.'});
      const policy=adPolicy(ast,original);
      edits.push(...policy.edits);
      patches.push(policy.patch);
      const ordered=[...edits].sort((a,b)=>a.start-b.start);
      for(let i=1;i<ordered.length;i++)if(ordered[i].start<ordered[i-1].end)throw new Error('Overlapping recovery patches');
      let sanitized=original;
      for(const edit of edits.sort((a,b)=>b.start-a.start))sanitized=sanitized.slice(0,edit.start)+edit.value+sanitized.slice(edit.end);
      const branded=brand.javascript(sanitized);
      sanitized=branded.code;
      patches.push(branded.patch);
      const home=homepage(sanitized);
      sanitized=home.code;
      patches.push(home.patch);
      const accessible=accessibility(sanitized);
      sanitized=accessible.code;
      patches.push(accessible.patch);
      const fallback=playerFallback(sanitized);
      sanitized=fallback.code;
      patches.push(fallback.patch);
      const seo=seoPatch(sanitized);
      sanitized=seo.code;
      patches.push(seo.patch);
      const local=localOnly(sanitized);
      sanitized=local.code;
      patches.push(local.patch);
      const sanitizedAst=parse(sanitized,{sourceType:'module'});
      bytes=Buffer.from(sanitized);
      fs.mkdirSync(out('recovered'),{recursive:true});
      const pretty=await prettier.format(sanitized,{parser:'babel',printWidth:100});
      fs.writeFileSync(out('recovered/index.pretty.js'),pretty);
      for(const f of functionIndex) {
        const hit=pretty.indexOf('function '+f.symbol+'(');
        f.readableLine=hit<0?null:pretty.slice(0,hit).split('\n').length;
      }
      // These snippets are a static analysis aid, not independent modules.
      const snippetNames=['rs','Zh','oj','Wd','c$','kv','lj','w7','I7'];
      const snippets=sanitizedAst.program.body.filter(n=>n.type==='FunctionDeclaration'&&snippetNames.includes(n.id?.name)).map(n=>sanitized.slice(n.start,n.end));
      fs.writeFileSync(out('recovered/application-analysis.js'),await prettier.format('// Extracted declarations; references to shared bundle bindings remain unresolved here.\n'+snippets.join('\n'),{parser:'babel',printWidth:100}));
      fs.writeFileSync(out('analysis/routes.json'),JSON.stringify(routes,null,2)+'\n');
      const comments=(ast.comments||[]).filter(c=>/license|copyright|^!/i.test(c.value)).map(c=>original.slice(c.start,c.end));
      fs.writeFileSync(out('recovered/embedded-notices.txt'),comments.join('\n\n')+'\n');
    }
    if(item.path==='index.html') {
      let html=bytes.toString('utf8');
      html=html.replace(/<!-- Cloudflare Pages Analytics -->[\s\S]*?<!-- Cloudflare Pages Analytics -->/g,'');
      html=html.replace(/(<script type="module"[^>]*>)/,'<script src="/config.js"></script>\n    $1');
      html=html.replace('<meta charset="UTF-8" />','<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="script-src \'self\'; object-src \'none\'; base-uri \'self\'" />');
      html=brand.html(html);
      bytes=Buffer.from(html);
      patches.push({kind:'html-bootstrap',details:'Added local runtime configuration before the module; removed source-site Cloudflare analytics beacon; restricted parent scripts to the same origin with CSP.'});
    }
    if(item.path.endsWith('.css')) {
      fs.mkdirSync(out('recovered'),{recursive:true});
      fs.writeFileSync(out('recovered/styles.pretty.css'),await prettier.format(bytes.toString('utf8'),{parser:'css',printWidth:100}));
    }
    if(item.path==='site.webmanifest'){
      const webmanifest=JSON.parse(bytes.toString('utf8'));
      Object.assign(webmanifest,{id:'/',name:'Machview',short_name:'Machview',description:'Movies, shows, your next watch.',background_color:'#101010',theme_color:'#101010'});
      bytes=Buffer.from(JSON.stringify(webmanifest,null,2)+'\n');
    }
    const brandedAsset=out('brand/generated/'+item.path);
    if(fs.existsSync(brandedAsset)){
      bytes=fs.readFileSync(brandedAsset);
      patches.push({kind:'replacement-brand-asset',path:item.path,brand:'Machview'});
    }
    const dest=out('public/'+item.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);
    files.push({...item,originalSha256:sha(rawBytes),repositorySha256:sha(bytes),modified:!bytes.equals(rawBytes)});
  }
  const generatedAssets=[];
  for(const [source,dest] of [['brand/homepage.css','homepage.css'],['brand/machview.css','machview.css'],['brand/storage-migration.js','storage-migration.js'],['brand/generated/favicon.svg','favicon.svg'],['brand/generated/machview-wordmark.svg','machview-wordmark.svg'],['brand/generated/og-image.png','og-image.png'],['node_modules/gsap/dist/gsap.min.js','vendor/gsap.min.js'],['node_modules/gsap/README.md','vendor/gsap-NOTICE.txt'],['node_modules/lenis/dist/lenis.min.js','vendor/lenis.min.js'],['node_modules/lenis/dist/lenis.css','vendor/lenis.css'],['node_modules/lenis/LICENSE','vendor/lenis-LICENSE.txt']]){
    const bytes=fs.readFileSync(out(source));fs.mkdirSync(path.dirname(out('public/'+dest)),{recursive:true});fs.writeFileSync(out('public/'+dest),bytes);
    generatedAssets.push({path:dest,bytes:bytes.length,repositorySha256:sha(bytes),source});
  }
  for(const name of ['placeholder.png','placeholder-poster.png']) {
    fs.copyFileSync(out('public/placeholder-image.png'),out('public/'+name));
    patches.push({kind:'missing-asset-fallback',path:name,source:'placeholder-image.png',details:'Original requested path returned HTML; reused captured placeholder image.'});
  }
  fs.writeFileSync(out('analysis/asset-manifest.json'),JSON.stringify({origin:manifest.origin,capturedAt:manifest.capturedAt,files,generatedAssets,unavailable:manifest.failures,patches},null,2)+'\n');
  fs.writeFileSync(out('analysis/symbols.json'),JSON.stringify({originalBundleSha256:files.find(f=>f.path.endsWith('.js')).originalSha256,rangeConvention:'Zero-based UTF-8 bytes, end exclusive, in the raw original bundle',symbols:functionIndex},null,2)+'\n');
  fs.writeFileSync(out('analysis/recovery-checks.json'),JSON.stringify({parsedOriginalBundle:true,parsedSanitizedBundle:true,topLevelStatements:moduleNodes,visitedSyntaxNodes:syntaxNodes,serviceConfigurationReplacements:1,capturedFiles:files.length,sourceMapsRecovered:0},null,2)+'\n');
  console.log(JSON.stringify({capturedFiles:files.length,readableSymbols:functionIndex.length,visitedSyntaxNodes:syntaxNodes,serviceConfigurationReplacements:1},null,2));
})().catch(error=>{console.error(error);process.exitCode=1});
