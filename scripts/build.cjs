const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const configFile=path.join(root,'config.local.json');
const local=fs.existsSync(configFile)?JSON.parse(fs.readFileSync(configFile,'utf8')):{};
const configuration={
  supabaseUrl:process.env.SUPABASE_URL||local.supabaseUrl||'http://127.0.0.1:4173/_unconfigured_supabase',
  supabasePublishableKey:process.env.SUPABASE_PUBLISHABLE_KEY||local.supabasePublishableKey||'unconfigured-public-client',
  tmdbReadAccessToken:process.env.TMDB_READ_ACCESS_TOKEN||local.tmdbReadAccessToken||''
};
const dest=path.join(root,'dist');
fs.mkdirSync(dest,{recursive:true});
fs.cpSync(path.join(root,'public'),dest,{recursive:true});
fs.writeFileSync(path.join(dest,'config.js'),'globalThis.FLYFLIX_CONFIG = Object.freeze('+JSON.stringify(configuration,null,2)+');\n');
console.log('Built recovered frontend in dist/.');
console.log('Service configuration: TMDB '+(configuration.tmdbReadAccessToken?'configured':'missing')+', Supabase '+(configuration.supabasePublishableKey==='unconfigured-public-client'?'missing':'configured')+'.');
