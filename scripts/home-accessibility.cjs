const {parse}=require('@babel/parser');
module.exports=function accessibility(code){
 const ast=parse(code,{sourceType:'module'}),edits=[];
 const counts={headerSearch:0,posterAction:0,searchPosterAction:0,mobileControls:0,mobileHome:0,mobileDock:0};
 function walk(n,scope){
  if(!n||typeof n!=='object')return;
  if(n.type==='FunctionDeclaration')scope=n.id?.name;
  if(n.type==='CallExpression'){
   const tag=n.arguments?.[0],props=n.arguments?.[1];
   if(props?.type==='ObjectExpression'){
    const list=props.properties,css=list.find(p=>p.key?.name==='className')?.value;
    const classes=css?code.slice(css.start,css.end):'';
    let label=null,expanded=null;
    if(scope==='vP'&&tag?.value==='nav'&&classes.includes('fixed bottom-6')){
      edits.push({start:props.end-1,end:props.end-1,value:',"aria-label":"Quick navigation","data-machview-dock":true'});
      counts.mobileDock++;
    }
    if(tag?.value==='button'){
     if(scope==='xn'&&classes.includes('hover:text-white/80')){label='"Open search"';counts.headerSearch++;}
     if(scope==='Po'&&classes.includes('top-2 right-2 p-1.5')){label='(r?"Remove ":"Save ")+t.title+(r?" from watchlist":" to watchlist")';counts.posterAction++;}
     if(scope==='v7'&&classes.includes('top-2 right-2 p-1.5')){label='(g?"Remove ":"Save ")+y.title+(g?" from watchlist":" to watchlist")';counts.searchPosterAction++;}
     if(scope==='vP'&&classes.includes('p-2.5 rounded-[16px]')){
      const ref=list.find(p=>p.key?.name==='ref')?.value?.name;
      if(ref==='f'){label='"Browse categories"';expanded='n'}
      if(ref==='y'){label='"Search"';expanded='a'}
      if(label)counts.mobileControls++;
     }
    }
    if(scope==='vP'&&tag?.name==='ot'&&list.find(p=>p.key?.name==='to')?.value?.value==='/'){label='"Home"';counts.mobileHome++;}
    if(label&&!list.some(p=>p.key?.value==='aria-label'))edits.push({start:props.end-1,end:props.end-1,value:',"aria-label":'+label+(expanded?',"aria-expanded":'+expanded:'')});
   }
  }
  for(const v of Object.values(n)){if(Array.isArray(v))for(const child of v)walk(child,scope);else if(v&&typeof v==='object')walk(v,scope)}
 }
 walk(ast,null);
 const expected={headerSearch:1,posterAction:1,searchPosterAction:1,mobileControls:2,mobileHome:1,mobileDock:1};
 for(const [key,n] of Object.entries(expected))if(counts[key]!==n)throw new Error('Accessible control shape changed: '+key);
 for(const e of edits.sort((a,b)=>b.start-a.start))code=code.slice(0,e.start)+e.value+code.slice(e.end);
 return{code,patch:{kind:'accessible-catalog-controls',counts,details:'Named header/mobile search and navigation controls and poster watchlist actions; added expanded state to mobile panels.'}};
};
