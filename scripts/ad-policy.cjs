// Apply the ad-removal changes to the immutable browser capture on every recovery.
module.exports=function adPolicy(ast,source){
  const edits=[];
  const counts={adLoader:0,adSettings:0,defaults:0,preferenceRead:0,preferenceWrite:0,playerSandbox:0,playerFrames:0,playButtons:0};
  const sandbox='allow-forms allow-pointer-lock allow-same-origin allow-scripts allow-presentation';
  function walk(node,scope){
    if(!node||typeof node!=='object')return;
    if(node.type==='FunctionDeclaration'&&['GE','_j','E7','$7'].includes(node.id?.name))scope=node.id.name;
    if(node.type==='VariableDeclarator'&&node.id?.name==='qE'){
      const props=node.init?.properties;
      const ads=props?.find(p=>p.key?.name==='noAds');
      const server=props?.find(p=>p.key?.name==='defaultServer');
      if(!ads||!server)throw new Error('Player defaults shape changed');
      edits.push({start:ads.value.start,end:ads.value.end,value:'!0'},{start:server.value.start,end:server.value.end,value:'"embedwave"'});
      counts.defaults++;
    }
    if(scope==='GE'&&node.type==='FunctionDeclaration'&&node.id.name==='GE'){
      edits.push({start:node.body.start,end:node.body.end,value:'{try{return {...qE,...JSON.parse(localStorage.getItem(Ej)??"{}"),noAds:!0}}catch{return qE}}'});
      counts.preferenceRead++;return;
    }
    if(scope==='_j'&&node.type==='VariableDeclarator'&&node.id?.name==='a'&&node.init?.type==='ObjectExpression'){
      const object=node.init;
      if(!object.properties.every(p=>p.type==='SpreadElement'))throw new Error('Preference update shape changed');
      edits.push({start:object.end-1,end:object.end-1,value:',noAds:!0'});
      counts.preferenceWrite++;
    }
    if(scope==='$7'&&node.type==='CallExpression'&&node.arguments?.[0]?.name==='Dd'){
      const label=node.arguments[1]?.properties?.find(p=>p.key?.name==='label');
      if(label?.value?.value==='Ads'){
        edits.push({start:node.start,end:node.end,value:'null'});counts.adSettings++;return;
      }
    }
    if(scope==='E7'&&node.type==='VariableDeclarator'&&node.id?.name==='H'&&node.init?.type==='ArrowFunctionExpression'){
      if(!source.slice(node.init.start,node.init.end).includes('143518'))throw new Error('Play handler shape changed');
      edits.push({start:node.init.start,end:node.init.end,value:'()=>{if(!j){$(!0);O(!0)}}'});
      counts.adLoader++;return;
    }
    if(scope==='E7'&&node.type==='VariableDeclarator'&&node.id?.name==='we'){
      edits.push({start:node.init.start,end:node.init.end,value:'L==="vidvault"?'+JSON.stringify(sandbox+' allow-downloads')+':'+JSON.stringify(sandbox)});
      counts.playerSandbox++;
    }
    if(scope==='E7'&&node.type==='ObjectExpression'){
      const src=node.properties.find(p=>p.key?.name==='src'&&p.value?.name==='ge');
      const sandboxProp=node.properties.find(p=>p.key?.name==='sandbox');
      if(src&&sandboxProp){
        edits.push({start:src.value.start,end:src.value.end,value:'V?ge:"about:blank"'},{start:node.properties.at(-1).end,end:node.properties.at(-1).end,value:',referrerPolicy:"no-referrer"'});
        counts.playerFrames++;
      }
      const className=node.properties.find(p=>p.key?.name==='className')?.value;
      const child=node.properties.find(p=>p.key?.name==='children')?.value;
      if(className?.type==='StringLiteral'&&className.value.includes('bg-red-600/90')&&child?.arguments?.[0]?.name==='aS'){
        edits.push({start:node.properties.at(-1).end,end:node.properties.at(-1).end,value:',"aria-label":"Play"'});
        counts.playButtons++;
      }
    }
    for(const value of Object.values(node)){if(Array.isArray(value)){for(const child of value)walk(child,scope)}else if(value&&typeof value==='object')walk(value,scope)}
  }
  walk(ast,null);
  const expected={adLoader:1,adSettings:1,defaults:1,preferenceRead:1,preferenceWrite:1,playerSandbox:1,playerFrames:2,playButtons:2};
  for(const [key,count] of Object.entries(expected))if(counts[key]!==count)throw new Error('Ad policy patch count changed for '+key+': '+counts[key]);
  return {edits,patch:{kind:'ad-removal',counts,defaultProvider:'embedwave',details:'Removed the Play-triggered ad script and Ads settings section; forced legacy noAds state on; deferred player requests until Play; sandboxed every player against popups/top navigation and set no-referrer. Parent CSP permits only same-origin scripts. Cross-origin in-player content remains provider-controlled.'}};
};
