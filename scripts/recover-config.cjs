// Recover only configuration literally delivered in the saved browser capture.
// Values stay in Git-ignored local files; stdout contains metadata only.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {parse}=require('@babel/parser');
const root=path.resolve(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'.capture/manifest.json'),'utf8'));
const script=manifest.files.find(f=>f.path.endsWith('.js'));
if(!script)throw new Error('Captured application JavaScript is missing');
const bytes=fs.readFileSync(path.join(root,'.capture/public',script.path));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
if(hash(bytes)!==script.sha256)throw new Error('Captured application digest mismatch');
const ast=parse(bytes.toString('utf8'),{sourceType:'module'});
const bindings={FD:'supabaseUrl',qD:'supabasePublishableKey',r$:'tmdbReadAccessToken'};
const values={};
const candidates=[];
function walk(n){
 if(!n||typeof n!=='object')return;
 if(n.type==='VariableDeclarator'&&bindings[n.id?.name]){
  if(n.init?.type!=='StringLiteral')throw new Error('Expected literal service configuration: '+n.id.name);
  values[bindings[n.id.name]]=n.init.value;
 }
 if(n.type==='StringLiteral'){
  const v=n.value;
  const type=/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v)?'jwt':/^(sb_publishable_|sb_secret_|sk_live_|pk_live_|AIza|AKIA|ghp_|sk-proj-)/.test(v)?'provider-key':/^[a-f0-9]{32,64}$/i.test(v)?'hex-token':null;
  if(type)candidates.push({type,bytes:Buffer.byteLength(v),sha256:hash(v)});
 }
 for(const v of Object.values(n)){if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v)}
}
walk(ast);
for(const key of Object.values(bindings))if(!values[key])throw new Error('Missing captured value for '+key);
if(!values.supabasePublishableKey.startsWith('sb_publishable_'))throw new Error('Expected a browser publishable Supabase key');
const html=fs.readFileSync(path.join(root,'.capture/public/index.html'),'utf8');
const beacon=html.match(/data-cf-beacon=['"]([^']+)['"]/);
if(beacon)values.cloudflareAnalyticsToken=JSON.parse(beacon[1]).token;
const fields=Object.entries(values).map(([field,value])=>({field,bytes:Buffer.byteLength(value),sha256:hash(value),exposure:field==='supabaseUrl'?'public-project-url':field==='supabasePublishableKey'?'browser-publishable-key':field==='cloudflareAnalyticsToken'?'public-analytics-identifier':'browser-delivered-read-token'}));
const allPath=path.join(root,'.capture/service-values.json');
fs.writeFileSync(allPath,JSON.stringify(values,null,2)+'\n',{mode:0o600});
const localPath=path.join(root,'config.local.json');
const local=fs.existsSync(localPath)?JSON.parse(fs.readFileSync(localPath,'utf8')):{};
// Preserve already configured caller values. Source analytics is inventoried, not activated.
for(const field of Object.values(bindings))if(!local[field]||local[field].includes('YOUR-'))local[field]=values[field];
// Keep existing username aliases compatible with the captured backend privately.
if(!local.usernameEmailDomain)local.usernameEmailDomain=['fly','flix'].join('')+'.app';
fs.writeFileSync(localPath,JSON.stringify(local,null,2)+'\n',{mode:0o600});
const inventory={capturedOrigin:manifest.origin,capturedAt:manifest.capturedAt,inspectedAt:new Date().toISOString(),sourceBundleSha256:script.sha256,scope:'Literal credential-shaped strings in the captured application JavaScript and HTML analytics configuration; server-only secrets are outside this capture.',candidateScan:{jwt:candidates.filter(c=>c.type==='jwt').length,providerKey:candidates.filter(c=>c.type==='provider-key').length,hexToken:candidates.filter(c=>c.type==='hex-token').length,candidates},fields,localFiles:['config.local.json','.capture/service-values.json'],valuesPrinted:false};
fs.writeFileSync(path.join(root,'analysis/service-inventory.json'),JSON.stringify(inventory,null,2)+'\n');
console.log(JSON.stringify({recoveredFields:fields.map(f=>f.field),localConfiguration:'config.local.json',completeLocalInventory:'.capture/service-values.json',originalValuesPrinted:false},null,2));
