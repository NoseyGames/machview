const fs=require('node:fs'),path=require('node:path'),{parse}=require('@babel/parser');
module.exports=function seoPatch(code){
  const ast=parse(code,{sourceType:'module'}),edits=[];
  const head=ast.program.body.find(node=>node.type==='FunctionDeclaration'&&node.id?.name==='$t');
  if(!head)throw new Error('SEO component was not found');
  const seo=require('../seo/core.cjs');
  const defaults=Object.fromEntries(Object.keys(seo.SEO_PAGES).map(route=>[route,seo.seoRoute(route)]));
  edits.push({start:head.start,end:head.end,value:fs.readFileSync(path.resolve(__dirname,'../brand/seo.js'),'utf8').replace('__MACHVIEW_STATIC_SEO__',JSON.stringify(defaults))});
  let ratings=0,schemas=0;
  function walk(node,scope){
    if(!node||typeof node!=='object')return;
    if(node.type==='FunctionDeclaration')scope=node.id?.name;
    if(scope==='E7'&&node.type==='CallExpression'&&node.arguments?.[0]?.value==='script'&&node.arguments[1]?.properties?.some(item=>item.key?.name==='type'&&item.value?.value==='application/ld+json')){
      edits.push({start:node.start,end:node.end,value:'null'});schemas++;return;
    }
    if(scope==='E7'&&node.type==='ObjectProperty'&&node.key?.name==='aggregateRating'){
      // The captured page invents ratingCount:100. Do not publish unsupported review data.
      edits.push({start:node.start,end:node.end,value:'...{}'});ratings++;return;
    }
    for(const value of Object.values(node)){if(Array.isArray(value))value.forEach(child=>walk(child,scope));else if(value&&typeof value==='object')walk(value,scope);}
  }
  walk(ast,null);if(ratings!==1||schemas!==1)throw new Error('Rating schema shape changed');
  for(const edit of edits.sort((a,b)=>b.start-a.start))code=code.slice(0,edit.start)+edit.value+code.slice(edit.end);
  parse(code,{sourceType:'module'});
  return {code,patch:{kind:'seo-canonical-metadata',details:'Normalized one canonical and robots tag, excluded private/search pages from indexing, updated social previews, and removed the captured fabricated review count.'}};
};
