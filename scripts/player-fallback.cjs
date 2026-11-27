const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser');

module.exports = function playerFallback(code) {
  const ast = parse(code, { sourceType: 'module' });
  const player = ast.program.body.find(node => node.type === 'FunctionDeclaration' && node.id?.name === 'E7');
  if (!player) throw new Error('Watch controller binding was not found');
  const edits = [];
  const counts = { selection: 0, frames: 0, buttons: 0, serverList: 0, settings: 0 };
  const prop = (node, key) => node.properties.find(item => (item.key?.name ?? item.key?.value) === key);
  function walk(node, scope) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'FunctionDeclaration' && node.id?.name === 'E7') scope = 'E7';
    if (node.type === 'FunctionDeclaration' && node.id?.name === '$7') scope = '$7';
    if (scope === 'E7' && node.type === 'VariableDeclaration') {
      const selection = node.declarations.find(item => item.id?.type === 'ArrayPattern' && item.id.elements[0]?.name === 'L');
      if (selection) {
        edits.push({ start: selection.start, end: selection.end, value: '[mvSelection,mvSetSelection]=E.useState({sessionKey:null,id:Nd[0].id,attempt:0})' });
        edits.push({ start: node.end, end: node.end, value: '\nconst mvSessionKey=JSON.stringify([t,W,ae]); const L=mvSelection.sessionKey===mvSessionKey?mvSelection.id:Nd[0].id; const mvAttempt=mvSelection.sessionKey===mvSessionKey?mvSelection.attempt:0; const D=E.useCallback(id=>mvSetSelection(previous=>({sessionKey:mvSessionKey,id,attempt:previous.sessionKey===mvSessionKey?previous.attempt+1:1})),[mvSessionKey]);\n' });
        counts.selection++;
      }
    }
    if (scope === 'E7' && node.type === 'CallExpression' && node.arguments[0]?.value === 'iframe') {
      const properties = node.arguments[1];
      if (properties?.type !== 'ObjectExpression' || !prop(properties, 'src')) throw new Error('Player frame shape changed');
      for (const [key, value] of [['ref', 'mvFallback.frameRef'], ['onLoad', 'mvFallback.onLoad']]) {
        const item = prop(properties, key);
        if (!item) throw new Error('Missing frame ' + key);
        edits.push({ start: item.value.start, end: item.value.end, value });
      }
      edits.push({ start: properties.end - 1, end: properties.end - 1, value: ',onError:mvFallback.onError,title:"Video player","data-machview-player":true' });
      const key = node.arguments[2];
      if (!key) throw new Error('Missing frame key');
      edits.push({ start: key.start, end: key.end, value: '(' + code.slice(key.start, key.end) + ')+"-"+mvAttempt' });
      counts.frames++;
    }
    if (scope === 'E7' && node.type === 'CallExpression' && node.arguments[0]?.value === 'button') {
      const properties = node.arguments[1];
      const click = properties?.type === 'ObjectExpression' && prop(properties, 'onClick');
      if (click && code.slice(click.value.start, click.value.end).includes('D(ee.id)')) {
        edits.push({ start: click.value.start, end: click.value.end, value: '()=>mvFallback.choose(ee.id)' });
        edits.push({ start: properties.end - 1, end: properties.end - 1, value: ',"aria-pressed":L===ee.id' });
        counts.buttons++;
      }
    }
    if (scope === 'E7' && node.type === 'CallExpression' && node.callee?.type === 'MemberExpression' && node.callee.object?.name === 'Nd' && node.callee.property?.name === 'map') {
      edits.push({ start: node.start, end: node.start, value: '[m.jsxs("div",{className:"mv-player-status",children:[m.jsx("p",{role:"status","aria-live":"polite",children:mvFallback.text}),V&&m.jsx("button",{type:"button",onClick:mvFallback.exhausted?mvFallback.retry:mvFallback.next,children:mvFallback.exhausted?"Try again":"Try next server"})]}),...' });
      edits.push({ start: node.end, end: node.end, value: ']' });
      counts.serverList++;
    }
    if (scope === '$7' && node.type === 'CallExpression' && node.arguments[0]?.name === 'Dd') {
      const properties = node.arguments[1];
      if (properties?.type === 'ObjectExpression' && prop(properties, 'label')?.value?.value === 'Default Server') {
        edits.push({ start: node.start, end: node.end, value: 'm.jsx(Dd,{icon:m.jsx(dP,{size:14}),label:"Server selection",children:m.jsx(Od,{title:"Automatic",description:"Starts with Server 1 and tries the next server when the player reports a failure. You can also switch on the watch page.",last:true,control:m.jsx("span",{className:"text-xs text-white/60",children:"In order"})})})' });
        counts.settings++;
        return;
      }
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(child => walk(child, scope));
      else if (value && typeof value === 'object') walk(value, scope);
    }
  }
  walk(ast, null);
  const returnNode = player.body.body.find(node => node.type === 'ReturnStatement');
  if (!returnNode) throw new Error('Watch return was not found');
  edits.push({ start: returnNode.start, end: returnNode.start, value: 'const mvFallback=machviewUsePlayerFallback({servers:Nd,server:L,selectServer:D,active:V,source:ge,sessionKey:mvSessionKey,attempt:mvAttempt,setLoading:$});\n' });
  const expected = { selection: 1, frames: 2, buttons: 1, serverList: 1, settings: 1 };
  for (const [key, count] of Object.entries(expected)) if (counts[key] !== count) throw new Error('Player fallback patch count changed: ' + key + ' = ' + counts[key]);
  const helpers = fs.readFileSync(path.resolve(__dirname, '../brand/player-fallback.js'), 'utf8');
  for (const edit of edits.sort((a, b) => b.start - a.start)) code = code.slice(0, edit.start) + edit.value + code.slice(edit.end);
  code = helpers + '\n' + code;
  parse(code, { sourceType: 'module' });
  return { code, patch: { kind: 'ordered-player-fallback', counts, firstServer: 'cinesrc', documentation: 'https://cinesrc.st/docs', details: 'Starts each title/episode on Server 1, advances on authenticated explicit player failures or frame errors, rejects stale/duplicate events, never uses silent timeouts, and stops at the end. Manual next/retry remain available.' } };
};
