function machviewReadArray(key) {
  try { const data=JSON.parse(localStorage.getItem(key)||"[]"); return Array.isArray(data)?data.filter(item=>item&&typeof item==="object"):[]; } catch { return []; }
}
function machviewWriteArray(key,items) {
  localStorage.setItem(key,JSON.stringify(items));
  window.dispatchEvent(new Event("storage"));
}
function machviewBookmarkRecords(input) {
  const items=Array.isArray(input)?input:input?.bookmarks||input?.watchlist;
  if(!Array.isArray(items))throw new Error("Choose a watchlist JSON file.");
  const records=items.filter(item=>item&&(item.id||item.publicId||item.tmdb_id||item.tmdbId)&&(item.title||item.name)).map(item=>{
    let id=String(item.publicId||item.id||item.tmdb_id||item.tmdbId);
    const mediaType=item.mediaType==="tv"||item.media_type==="tv"||item.type==="tv"||id.endsWith("-tv")?"tv":"movie";
    if(mediaType==="tv"&&!id.endsWith("-tv"))id+="-tv";
    return {...item,id,publicId:id,title:String(item.title||item.name).slice(0,500),description:String(item.description||item.overview||"").slice(0,2000),thumbnailUrl:item.thumbnailUrl||item.posterUrl||item.poster||item.poster_path||null,backdropUrl:item.backdropUrl||item.backdrop_path||null,mediaType,releaseYear:item.releaseYear||item.year||null};
  });
  if(!records.length)throw new Error("No valid titles found in the watchlist.");
  return records;
}
function machviewMergeBookmarks(existing,incoming) {
  const records=new Map();
  for(const item of [...existing,...incoming]){const id=String(item.publicId||item.id);records.set(id,item);}
  return Array.from(records.values());
}
function machviewHistoryRecords(input) {
  const items=Array.isArray(input)?input:input?.history;
  if(!Array.isArray(items))throw new Error("Choose a watch history JSON file.");
  const records=items.filter(item=>item&&(item.publicId||item.id)&&item.title).map(item=>{
    const time=typeof item.watchedAt==="number"?item.watchedAt:Date.parse(item.watchedAt);
    return {...item,publicId:String(item.publicId||item.id),title:String(item.title).slice(0,500),posterUrl:item.posterUrl||item.poster_url||null,backdropUrl:item.backdropUrl||item.backdrop_url||null,mediaType:item.mediaType==="tv"||String(item.publicId||item.id).endsWith("-tv")?"tv":"movie",progress:Number(item.progress)||0,watchedAt:Number.isFinite(time)?time:Date.now()};
  });
  if(!records.length)throw new Error("No valid titles found in the history.");
  return records;
}
function machviewMergeHistory(existing,incoming,limit=20) {
  const records=new Map();
  for(const item of [...existing,...incoming]){const old=records.get(item.publicId);if(!old||item.watchedAt>=old.watchedAt)records.set(item.publicId,item);}
  return Array.from(records.values()).sort((a,b)=>b.watchedAt-a.watchedAt).slice(0,limit);
}
function machviewExportJson(items,name) {
  if(!items.length)throw new Error("There are no saved titles to export.");
  const anchor=document.createElement("a");
  anchor.href="data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify(items,null,2));
  anchor.download=`machview-${name}-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(anchor);anchor.click();anchor.remove();return items.length;
}
function machviewLocalBookmarks({children}) {
  const [items,setItems]=E.useState(Ul);
  E.useEffect(()=>{const changed=()=>setItems(Ul());window.addEventListener("storage",changed);return()=>window.removeEventListener("storage",changed);},[]);
  const toggleBookmark=async item=>{
    const id=String(item.publicId||item.id),stored=Ul(),saved=stored.some(record=>String(record.publicId||record.id)===id);
    try{const next=saved?stored.filter(record=>String(record.publicId||record.id)!==id):machviewMergeBookmarks(stored,[item]);M1(next);setItems(next);pe.success(saved?"Removed from watchlist":"Saved to watchlist");}catch{pe.error("Your browser could not save this watchlist.");}
  };
  const importBookmarks=async input=>{const incoming=machviewBookmarkRecords(input),next=machviewMergeBookmarks(Ul(),incoming);M1(next);setItems(next);return incoming.length;};
  return m.jsx(p2.Provider,{value:{bookmarks:items.map(item=>String(item.publicId||item.id)),toggleBookmark,loading:false,exportBookmarks:async()=>machviewExportJson(Ul(),"watchlist"),importBookmarks},children});
}
function machviewUseLocalHistory() {
  const [history,setHistory]=E.useState(ql);
  E.useEffect(()=>{const changed=()=>setHistory(ql());window.addEventListener("storage",changed);return()=>window.removeEventListener("storage",changed);},[]);
  const add=E.useCallback(async item=>{try{const next=machviewMergeHistory(ql(),[item],Yd);machviewWriteArray(Eh,next);setHistory(next);}catch{pe.error("Your browser could not save watch history.");}},[]);
  const remove=E.useCallback(async id=>{try{const next=ql().filter(item=>item.publicId!==id);machviewWriteArray(Eh,next);setHistory(next);}catch{pe.error("Your browser could not update watch history.");}},[]);
  const importHistory=E.useCallback(async input=>{const incoming=machviewHistoryRecords(input),next=machviewMergeHistory(ql(),incoming,Yd);machviewWriteArray(Eh,next);setHistory(next);return incoming.length;},[]);
  return {history,loading:false,add,remove,exportHistory:()=>machviewExportJson(ql(),"watch-history"),importHistory};
}
