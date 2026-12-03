export async function draftStore(){
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('telefun-studio',1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 const request=(mode,action)=>new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),store=tx.objectStore('drafts');let result;const r=action(store);r.onsuccess=()=>result=r.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
 const journalKey='telefun-studio-recovery';
 const journal=()=>{try{return localStorage.getItem(journalKey);}catch{return null;}};
 const clearJournal=serialized=>{try{if(journal()===serialized)localStorage.removeItem(journalKey);}catch{}};
 return {
  async read(){const pending=journal();if(pending){try{const value=JSON.parse(pending);await request('readwrite',s=>s.put(value,'current'));clearJournal(pending);return value;}catch{}}return request('readonly',s=>s.get('current'));},
  write(value){const serialized=JSON.stringify(value);try{localStorage.setItem(journalKey,serialized);}catch{}const writing=request('readwrite',s=>s.put(value,'current'));return writing.then(()=>clearJournal(serialized));},
  close:()=>db.close()
 };
}
export function draftSnapshot(session,filename){return {draftVersion:1,project:session.serialize(),saved:session.saved,filename};}
export function decodeDraft(value){return typeof value==='string'?{project:value,saved:null,filename:'project.telefun.json'}:value?.draftVersion===1&&typeof value.project==='string'?value:null;}
export async function download(text,name,type='application/json'){
 if(typeof globalThis.showSaveFilePicker==='function'){
  try{
   const extension=type==='application/zip'?'.zip':type==='application/octet-stream'?'.tti':'.json';
   const handle=await globalThis.showSaveFilePicker({suggestedName:name,types:[{description:extension.slice(1).toUpperCase(),accept:{[type]:[extension]}}]});
   const writable=await handle.createWritable();try{await writable.write(new Blob([text],{type}));await writable.close();}catch(error){await writable.abort?.();throw error;}
   return {saved:true,name:handle.name};
  }catch(error){if(error.name==='AbortError'||error.name==='NotAllowedError')return {saved:false};if(!['SecurityError','NotSupportedError'].includes(error.name))throw error;}
 }
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 return {saved:false,requested:true};
}
