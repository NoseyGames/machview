const {parse}=require('@babel/parser');
const rename=text=>text.replaceAll('FLYFLIX','MACHVIEW').replaceAll('Flyflix','Machview').replaceAll('flyflix','machview');
exports.rename=rename;
exports.javascript=function(code){
  const ast=parse(code,{sourceType:'module'}),edits=[];
  let communities=0,contacts=0,images=0,aliases=0;
  function walk(n){
    if(!n||typeof n!=='object')return;
    if(n.type==='CallExpression'&&n.arguments?.[0]?.value==='a'){
      const props=n.arguments[1]?.properties;
      const href=props?.find(p=>p.key?.name==='href')?.value;
      if(href?.type==='StringLiteral'&&href.value.startsWith('https://discord.gg/')){edits.push({start:n.start,end:n.end,value:'null'});communities++;return;}
      if(href?.type==='StringLiteral'&&href.value==='mailto:dmca@flyflix.app'){
        edits.push({start:n.start,end:n.end,value:'globalThis.MACHVIEW_CONFIG.contactEmail?m.jsx("a",{href:"mailto:"+globalThis.MACHVIEW_CONFIG.contactEmail,className:"text-white hover:underline",children:globalThis.MACHVIEW_CONFIG.contactEmail}):m.jsx("span",{children:"the site administrator"})'});contacts++;return;
      }
    }
    if(n.type==='StringLiteral'&&n.value==='https://flyflix.app/og-image.png'){
      edits.push({start:n.start,end:n.end,value:'new URL("/og-image.png",window.location.origin).href'});images++;return;
    }
    if(n.type==='TemplateLiteral'&&n.quasis.some(q=>q.value.raw==='@flyflix.app')){
      if(n.expressions.length!==1)throw new Error('Username alias shape changed');
      const expression=code.slice(n.expressions[0].start,n.expressions[0].end);
      edits.push({start:n.start,end:n.end,value:'`${'+expression+'}@${globalThis.MACHVIEW_CONFIG.usernameEmailDomain||"users.machview.invalid"}`'});aliases++;return;
    }
    for(const v of Object.values(n)){if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v)}
  }
  walk(ast);
  if(communities!==4||contacts!==1||images!==1||aliases!==1)throw new Error('Branding patch inventory changed: '+JSON.stringify({communities,contacts,images,aliases}));
  for(const e of edits.sort((a,b)=>b.start-a.start))code=code.slice(0,e.start)+e.value+code.slice(e.end);
  code=rename(code).replaceAll('Watch Movies, TV Shows, Sports & Play Games','Movies, shows, your next watch').replaceAll('Machview is your all-in-one entertainment hub. Stream movies and TV shows, watch live sports, and play browser games, all in one place.','Find your next watch. Browse movies and shows, build your list, and settle in with Machview.').replace(/e50914/gi,'9ce5d2').replaceAll('#141414','#080a0c').replaceAll('#181818','#11151a').replaceAll('#1a1a1a','#151a20').replaceAll('#1a1313','#11191a');
  return {code,patch:{kind:'machview-branding',applicationName:'Machview',removedCommunityLinks:communities,configuredContactLinks:contacts,relativeShareImage:true,usernameAliasConfigured:true,storagePrefix:'machview-',accent:'#9ce5d2',background:'#080a0c'}};
};
exports.html=function(html){
  html=rename(html).replaceAll('Watch Movies, TV Shows, Sports &amp; Play Games','Movies, shows, your next watch').replaceAll('Machview is your all-in-one entertainment hub. Stream movies and TV shows, watch live sports, and play browser games, all in one place.','Find your next watch. Browse movies and shows, build your list, and settle in with Machview.').replace(/https:\/\/machview\.app/g,'__MACHVIEW_SITE_URL__');
  html=html.replace(/<meta name="keywords"[^>]*>/,'<meta name="keywords" content="machview, movies, tv shows, watchlist, cinema" />');
  html=html.replace(/<link href="https:\/\/fonts.googleapis.com\/css2[^>]*>/,'<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap" rel="stylesheet" />');
  html=html.replace('<meta name="viewport"','<meta name="theme-color" content="#080a0c" />\n    <meta name="color-scheme" content="dark" />\n    <meta name="application-name" content="Machview" />\n    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n    <meta name="viewport"');
  html=html.replace('<script src="/config.js"></script>','<script src="/config.js"></script>\n    <script src="/storage-migration.js"></script>\n    <script src="/vendor/gsap.min.js"></script>\n    <script src="/vendor/lenis.min.js"></script>');
  html=html.replace('</head>','    <link rel="stylesheet" href="/vendor/lenis.css" />\n    <link rel="stylesheet" href="/machview.css" />\n    <link rel="stylesheet" href="/homepage.css" />\n  </head>');
  return html;
};
