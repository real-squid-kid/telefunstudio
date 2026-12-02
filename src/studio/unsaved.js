export function unsavedGuard(target,isDirty,backup=()=>{}){
 let listening=false;
 const beforeunload=event=>{
  if(!isDirty())return;
  backup();
  event.preventDefault();
  // Non-empty legacy value; browsers supply their own confirmation text.
  event.returnValue='Есть несохранённые изменения';
 };
 return {
  sync(){const dirty=isDirty();if(dirty===listening)return;listening=dirty;if(dirty)target.addEventListener('beforeunload',beforeunload);else target.removeEventListener('beforeunload',beforeunload);},
  dispose(){target.removeEventListener('beforeunload',beforeunload);listening=false;}
 };
}
