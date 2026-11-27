const fs=require('node:fs'),path=require('node:path'),{parse}=require('@babel/parser');
module.exports=function localOnly(code){
  const ast=parse(code,{sourceType:'module'}),edits=[];
  const replacements=parse(fs.readFileSync(path.resolve(__dirname,'../brand/local-pages.js'),'utf8'),{sourceType:'module'}).program.body;
  const pageSource=fs.readFileSync(path.resolve(__dirname,'../brand/local-pages.js'),'utf8');
  const functions=new Map(replacements.map(node=>[node.id.name,pageSource.slice(node.start,node.end)]));
  functions.set('xn',fs.readFileSync(path.resolve(__dirname,'../brand/local-header.js'),'utf8'));
  functions.set('Jh','function Jh(){return machviewUseLocalHistory();}');
  functions.set('Ul','function Ul(){return machviewReadArray(g2);}');
  functions.set('M1','function M1(items){machviewWriteArray(g2,items);}');
  functions.set('ql','function ql(){return machviewReadArray(Eh);}');
  const counts={functions:0,provider:0,authContext:0,collectionSave:0,accountTerms:0};
  for(const node of ast.program.body){
    if(node.type==='FunctionDeclaration'&&functions.has(node.id?.name)){edits.push({start:node.start,end:node.end,value:functions.get(node.id.name)});counts.functions++;continue;}
    if(node.type==='VariableDeclaration'){
      const cloud=node.declarations.find(item=>item.id?.name==='FD'),provider=node.declarations.find(item=>item.id?.name==='GD');
      if(cloud&&provider){edits.push({start:cloud.start,end:provider.start,value:''});counts.authContext++;}
      for(const item of node.declarations){
        if(item.id?.name==='GD')edits.push({start:item.init.start,end:item.init.end,value:'({children})=>children'});
        if(item.id?.name==='gr')edits.push({start:item.init.start,end:item.init.end,value:'()=>({user:null,loading:false})'});
        if(item.id?.name==='KD'){edits.push({start:item.init.start,end:item.init.end,value:'machviewLocalBookmarks'});counts.provider++;}
      }
    }
  }
  function walk(node,scope){
    if(!node||typeof node!=='object')return;
    if(node.type==='FunctionDeclaration'){scope=node.id?.name;if(functions.has(scope))return;}
    if(scope==='z7'&&node.type==='VariableDeclarator'&&node.id?.name==='y'&&node.init?.type==='ArrowFunctionExpression'){
      edits.push({start:node.init.start,end:node.init.end,value:'async()=>{if(!l?.movies?.length)return;h(true);try{const incoming=machviewBookmarkRecords(l.movies),stored=Ul(),next=machviewMergeBookmarks(stored,incoming);M1(next);g(true);pe.success("Collection saved to your watchlist");}catch{pe.error("Your browser could not save this collection.");}finally{h(false);}}'});counts.collectionSave++;return;
    }
    if(scope==='k7'&&node.type==='CallExpression'&&node.arguments[0]?.value==='section'&&code.slice(node.start,node.end).includes('5. Accounts')){
      edits.push({start:node.start,end:node.end,value:'m.jsxs("section",{children:[m.jsx("h2",{className:"text-xl font-semibold text-white mb-3",children:"5. Browser storage"}),m.jsx("p",{children:"Watchlists, history, and preferences are saved in your browser. You can use JSON import and export to keep a backup or move saved data between browsers."})]})'});counts.accountTerms++;return;
    }
    if(scope==='vP'&&node.type==='StringLiteral'&&node.value==='/auth')edits.push({start:node.start,end:node.end,value:'"/bookmarks"'});
    for(const value of Object.values(node)){if(Array.isArray(value))value.forEach(child=>walk(child,scope));else if(value&&typeof value==='object')walk(value,scope);}
  }
  walk(ast,null);
  if(counts.functions!==functions.size||counts.provider!==1||counts.authContext!==1||counts.collectionSave!==1||counts.accountTerms!==1)throw new Error('Local-only patch inventory changed: '+JSON.stringify(counts));
  const sorted=[...edits].sort((a,b)=>a.start-b.start);for(let i=1;i<sorted.length;i++)if(sorted[i].start<sorted[i-1].end)throw new Error('Overlapping local-only changes');
  for(const edit of edits.sort((a,b)=>b.start-a.start))code=code.slice(0,edit.start)+edit.value+code.slice(edit.end);
  code=fs.readFileSync(path.resolve(__dirname,'../brand/local-state.js'),'utf8')+'\n'+code;
  const after=parse(code,{sourceType:'module'});
  const sdkStart=after.program.body.find(node=>node.type==='FunctionDeclaration'&&node.id?.name==='Mh');
  const sdkEnd=after.program.body.find(node=>node.type==='VariableDeclaration'&&node.declarations.some(item=>item.id?.name==='GD'));
  if(!sdkStart||!sdkEnd||sdkStart.start>=sdkEnd.start||!code.slice(sdkStart.start,sdkEnd.start).includes('PostgrestError'))throw new Error('SDK boundary changed');
  const sdkNodes=after.program.body.filter(node=>node.start>=sdkStart.start&&node.end<=sdkEnd.start);
  const bindings=new Set();
  for(const node of sdkNodes){if(node.id?.name)bindings.add(node.id.name);if(node.type==='VariableDeclaration')for(const item of node.declarations)if(item.id?.name)bindings.add(item.id.name);}
  const references=new Set();
  function refs(node,parent,key){
    if(!node||typeof node!=='object')return;
    if(node.type==='Identifier'&&bindings.has(node.name)){
      const property=(parent?.type==='MemberExpression'||parent?.type==='OptionalMemberExpression')&&key==='property'&&!parent.computed;
      const objectKey=['ObjectProperty','ObjectMethod','ClassMethod'].includes(parent?.type)&&key==='key'&&!parent.computed;
      if(!property&&!objectKey)references.add(node.name);
    }
    for(const [name,value] of Object.entries(node)){if(Array.isArray(value))value.forEach(child=>refs(child,node,name));else if(value&&typeof value==='object')refs(value,node,name);}
  }
  for(const node of after.program.body)if(node.end<=sdkStart.start||node.start>=sdkEnd.start)refs(node);
  if(references.size)throw new Error('SDK bindings still referenced outside its block: '+[...references].join(','));
  const removedBytes=Buffer.byteLength(code.slice(sdkStart.start,sdkEnd.start));
  code=code.slice(0,sdkStart.start)+code.slice(sdkEnd.start);
  parse(code,{sourceType:'module'});
  if(/\bAe\s*\.|@supabase|supabaseUrl|supabasePublishableKey/.test(code))throw new Error('Cloud dependency remains in runnable bundle');
  return{code,patch:{kind:'browser-only-storage',counts,removedSdkBytes:removedBytes,details:'Removed account SDK, login and cloud/community operations; retained watchlists, history, imports/exports, collection saving, and preferences in browser storage. TMDB integration unchanged.'}};
};
