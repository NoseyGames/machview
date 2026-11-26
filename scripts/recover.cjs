const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const prettier = require('prettier');
const { parse } = require('@babel/parser');
const root = path.resolve(__dirname, '..');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const out = p => path.join(root, p);
const symbols = {
  GD:'Authentication context provider', gr:'Authentication context hook',
  KD:'Guest and signed-in bookmark provider', Jh:'Guest and signed-in watch history',
  rs:'TMDB JSON request wrapper', Zh:'TMDB result normalizer', oj:'Catalog loader',
  Wd:'Genre discovery', c$:'Multi-search', kv:'Collection loader', lj:'Title and season details',
  _j:'Player preference hook', w7:'External player URL builder', E7:'Watch controller',
  u7:'Home page', g7:'Movies page', y7:'TV page', N7:'Bookmarks page', O7:'History page',
  L7:'Discover page', P7:'Shared list page', z7:'Collection page', b7:'Search page',
  T7:'DMCA page', k7:'Terms page', j7:'Privacy page', C7:'Install page',
  $7:'Settings page', _7:'Watch route wrapper', U7:'Authentication page', I7:'Route configuration'
};
const configuration = {FD:'supabaseUrl',qD:'supabasePublishableKey',r$:'tmdbReadAccessToken'};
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
      moduleNodes=ast.program.body.length;
      const routes=[];
      const walk=node=>{
        if(!node||typeof node!=='object')return;
        if(typeof node.type==='string')syntaxNodes++;
        if(node.type==='VariableDeclarator'&&node.id?.type==='Identifier'&&configuration[node.id.name]) {
          if(node.init?.type!=='StringLiteral') throw new Error('Configuration initializer changed: '+node.id.name);
          const field=configuration[node.id.name];
          edits.push({start:node.init.start,end:node.init.end,value:'globalThis.FLYFLIX_CONFIG.'+field});
          patches.push({kind:'external-service-configuration',symbol:node.id.name,field,originalUtf8Start:Buffer.byteLength(original.slice(0,node.init.start)),originalUtf8End:Buffer.byteLength(original.slice(0,node.init.end)),originalValueSha256:sha(node.init.value)});
        }
        if(node.type==='FunctionDeclaration'&&symbols[node.id?.name]) {
          const symbol=node.id.name;
          functionIndex.push({symbol,description:symbols[symbol],originalUtf8Start:Buffer.byteLength(original.slice(0,node.start)),originalUtf8End:Buffer.byteLength(original.slice(0,node.end)),readableFile:'recovered/index.pretty.js'});
        }
        if(node.type==='ObjectProperty'&&node.key?.name==='path'&&node.value?.type==='StringLiteral'&&node.start>900000) routes.push({path:node.value.value,originalUtf8Start:Buffer.byteLength(original.slice(0,node.value.start))});
        for(const v of Object.values(node)) {if(Array.isArray(v)){for(const child of v)walk(child)}else if(v&&typeof v==='object')walk(v)}
      };
      walk(ast);
      if(edits.length!==3) throw new Error('Expected exactly three service configuration replacements');
      let sanitized=original;
      for(const edit of edits.sort((a,b)=>b.start-a.start))sanitized=sanitized.slice(0,edit.start)+edit.value+sanitized.slice(edit.end);
      parse(sanitized,{sourceType:'module'});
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
      const snippets=ast.program.body.filter(n=>n.type==='FunctionDeclaration'&&snippetNames.includes(n.id?.name)).map(n=>original.slice(n.start,n.end));
      fs.writeFileSync(out('recovered/application-analysis.js'),await prettier.format('// Extracted declarations; references to shared bundle bindings remain unresolved here.\n'+snippets.join('\n'),{parser:'babel',printWidth:100}));
      fs.writeFileSync(out('analysis/routes.json'),JSON.stringify(routes,null,2)+'\n');
      const comments=(ast.comments||[]).filter(c=>/license|copyright|^!/i.test(c.value)).map(c=>original.slice(c.start,c.end));
      fs.writeFileSync(out('recovered/embedded-notices.txt'),comments.join('\n\n')+'\n');
    }
    if(item.path==='index.html') {
      let html=bytes.toString('utf8');
      html=html.replace(/<!-- Cloudflare Pages Analytics -->[\s\S]*?<!-- Cloudflare Pages Analytics -->/g,'');
      html=html.replace(/(<script type="module"[^>]*>)/,'<script src="/config.js"></script>\n    $1');
      bytes=Buffer.from(html);
      patches.push({kind:'html-bootstrap',details:'Added local runtime configuration before the module; removed source-site Cloudflare analytics beacon.'});
    }
    if(item.path.endsWith('.css')) {
      fs.mkdirSync(out('recovered'),{recursive:true});
      fs.writeFileSync(out('recovered/styles.pretty.css'),await prettier.format(bytes.toString('utf8'),{parser:'css',printWidth:100}));
    }
    const dest=out('public/'+item.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);
    files.push({...item,originalSha256:sha(rawBytes),repositorySha256:sha(bytes),modified:!bytes.equals(rawBytes)});
  }
  for(const name of ['placeholder.png','placeholder-poster.png']) {
    fs.copyFileSync(out('public/placeholder-image.png'),out('public/'+name));
    patches.push({kind:'missing-asset-fallback',path:name,source:'placeholder-image.png',details:'Original requested path returned HTML; reused captured placeholder image.'});
  }
  fs.writeFileSync(out('analysis/asset-manifest.json'),JSON.stringify({origin:manifest.origin,capturedAt:manifest.capturedAt,files,unavailable:manifest.failures,patches},null,2)+'\n');
  fs.writeFileSync(out('analysis/symbols.json'),JSON.stringify({originalBundleSha256:files.find(f=>f.path.endsWith('.js')).originalSha256,rangeConvention:'Zero-based UTF-8 bytes, end exclusive, in the raw original bundle',symbols:functionIndex},null,2)+'\n');
  fs.writeFileSync(out('analysis/recovery-checks.json'),JSON.stringify({parsedOriginalBundle:true,parsedSanitizedBundle:true,topLevelStatements:moduleNodes,visitedSyntaxNodes:syntaxNodes,serviceConfigurationReplacements:3,capturedFiles:files.length,sourceMapsRecovered:0},null,2)+'\n');
  console.log(JSON.stringify({capturedFiles:files.length,readableSymbols:functionIndex.length,visitedSyntaxNodes:syntaxNodes,serviceConfigurationReplacements:3},null,2));
})().catch(error=>{console.error(error);process.exitCode=1});
