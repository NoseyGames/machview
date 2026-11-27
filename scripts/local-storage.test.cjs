const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function storage(){
  const values=new Map(),events=[];
  const context=vm.createContext({localStorage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)},window:{dispatchEvent:event=>events.push(event.type)},Event:class{constructor(type){this.type=type;}},Date,Map,Set});
  vm.runInContext(fs.readFileSync(path.join(root,'brand/local-state.js'),'utf8'),context);
  return{context,values,events};
}
const plain=value=>JSON.parse(JSON.stringify(value));
test('existing saves remain readable and corrupted/non-array storage safely falls back',()=>{
  const {context,values}=storage();values.set('watchlist','[{"id":"1","title":"Saved film"}]');
  assert.equal(context.machviewReadArray('watchlist')[0].title,'Saved film');
  for(const value of ['{broken','{}','null']){values.set('watchlist',value);assert.deepEqual(plain(context.machviewReadArray('watchlist')),[]);}
});
test('watchlist import accepts existing JSON formats and distinguishes movies from TV',()=>{
  const {context}=storage();
  const records=context.machviewBookmarkRecords({watchlist:[{id:42,title:'Film'},{id:42,title:'Show',media_type:'tv'}]});
  assert.deepEqual(plain(records.map(item=>item.publicId)),['42','42-tv']);
  assert.equal(context.machviewBookmarkRecords({bookmarks:[{tmdb_id:9,name:'Imported'}]})[0].title,'Imported');
  assert.throws(()=>context.machviewBookmarkRecords({bookmarks:[]}),/No valid/);
});
test('watchlist merge updates duplicates without removing other saved titles',()=>{
  const {context}=storage();
  assert.deepEqual(plain(context.machviewMergeBookmarks([{id:'1',title:'Old'},{id:'2',title:'Keep'}],[{id:'1',title:'Updated'},{publicId:'3-tv',title:'Show'}])).map(item=>item.title),['Updated','Keep','Show']);
});
test('history import preserves episodes/progress and keeps the newest 20 unique titles',()=>{
  const {context}=storage();
  const imported=context.machviewHistoryRecords({history:[{publicId:'1-tv',title:'Series',season:2,episode:3,progress:120,watchedAt:'2026-11-27T00:00:00Z'}]});
  assert.equal(imported[0].episode,3);assert.equal(imported[0].progress,120);
  const rows=Array.from({length:25},(_,index)=>({publicId:String(index),title:'Film '+index,watchedAt:index}));
  const merged=context.machviewMergeHistory(rows,[{publicId:'24',title:'Older duplicate',watchedAt:1}],20);
  assert.equal(merged.length,20);assert.equal(merged[0].title,'Film 24');
});
test('writes notify open views without changing existing storage namespaces',()=>{
  const {context,values,events}=storage();
  context.machviewWriteArray('machview-local-bookmarks',[{id:'1',title:'Film'}]);
  assert.equal(JSON.parse(values.get('machview-local-bookmarks'))[0].title,'Film');assert.deepEqual(events,['storage']);
});
test('the delivered application contains no account SDK, database operations, or cloud configuration',()=>{
  const code=fs.readFileSync(path.join(root,'public/assets/index-zgnjBjUh.js'),'utf8');
  assert(!/supabase|PostgrestError|GoTrueClient|shared_lists|list_likes|\.auth\.signIn/i.test(code));
  assert(!/\bAe\s*\./.test(code));
  assert(!code.includes('Sign In'));assert(!code.includes('Community Lists'));
  assert(code.includes('globalThis.MACHVIEW_CONFIG.tmdbReadAccessToken'));
});
