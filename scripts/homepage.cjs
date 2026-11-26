const fs=require('node:fs'),path=require('node:path'),{parse}=require('@babel/parser');
module.exports=function homepage(code){
  const ast=parse(code,{sourceType:'module'});
  const node=ast.program.body.find(n=>n.type==='FunctionDeclaration'&&n.id?.name==='u7');
  if(!node)throw new Error('Home page binding was not found');
  const replacement=fs.readFileSync(path.resolve(__dirname,'../brand/homepage.js'),'utf8');
  parse(replacement,{sourceType:'module'});
  return {code:code.slice(0,node.start)+replacement+code.slice(node.end),patch:{kind:'contained-homepage-redesign',binding:'u7',source:'brand/homepage.js',details:'Replaced the fullscreen backdrop with a contained feature, introduction/search, browse links and the existing catalog rows. GSAP intro and a single Lenis instance are scoped to home and disabled under reduced motion.'}};
};
