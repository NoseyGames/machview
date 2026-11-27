const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const configFile=path.join(root,'config.local.json');
const cloudflare=process.argv.includes('--cloudflare');
const local=!cloudflare&&fs.existsSync(configFile)?JSON.parse(fs.readFileSync(configFile,'utf8')):{};
const configuration={
  supabaseUrl:process.env.SUPABASE_URL||local.supabaseUrl||(cloudflare?'https://machview.pages.dev/_unconfigured_supabase':'http://127.0.0.1:4173/_unconfigured_supabase'),
  supabasePublishableKey:process.env.SUPABASE_PUBLISHABLE_KEY||local.supabasePublishableKey||'unconfigured-public-client',
  tmdbReadAccessToken:process.env.TMDB_READ_ACCESS_TOKEN||local.tmdbReadAccessToken||'',
  usernameEmailDomain:process.env.USERNAME_EMAIL_DOMAIN||local.usernameEmailDomain||'users.machview.invalid',
  contactEmail:process.env.CONTACT_EMAIL||local.contactEmail||''
};
const dest=path.join(root,'dist');
fs.mkdirSync(dest,{recursive:true});
fs.cpSync(path.join(root,'public'),dest,{recursive:true});
fs.writeFileSync(path.join(dest,'config.js'),'globalThis.MACHVIEW_CONFIG = Object.freeze('+JSON.stringify(configuration,null,2)+');\n');
const siteUrl=(process.env.SITE_URL||local.siteUrl||(cloudflare?'https://machview.pages.dev':'http://127.0.0.1:'+(process.env.PORT||4173))).replace(/\/$/,'');
if(!/^https?:\/\//.test(siteUrl))throw new Error('SITE_URL must be an HTTP(S) origin');
fs.writeFileSync(path.join(dest,'index.html'),fs.readFileSync(path.join(dest,'index.html'),'utf8').replaceAll('__MACHVIEW_SITE_URL__',siteUrl));
require('./build-seo.cjs')(dest,new URL(siteUrl).origin,cloudflare);
console.log('Built Machview in dist/.');
console.log('Service configuration: TMDB '+(configuration.tmdbReadAccessToken?'configured':'missing')+', Supabase '+(configuration.supabasePublishableKey==='unconfigured-public-client'?'missing':'configured')+'.');
