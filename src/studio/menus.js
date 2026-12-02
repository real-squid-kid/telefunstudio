export function setupMenus(nav){
 const menus=[...nav.querySelectorAll('details')],cleanups=[];
 const close=()=>{for(const menu of menus){menu.open=false;menu.querySelector('summary').setAttribute('aria-expanded','false');}};
 const open=menu=>{close();menu.open=true;menu.querySelector('summary').setAttribute('aria-expanded','true');};
 const listen=(target,type,fn)=>{target.addEventListener(type,fn);cleanups.push(()=>target.removeEventListener(type,fn));};
 for(const menu of menus){const summary=menu.querySelector('summary');summary.setAttribute('aria-expanded','false');
  listen(summary,'click',e=>{e.preventDefault();if(menu.open)close();else open(menu);});
  listen(summary,'pointerenter',()=>{if(menus.some(m=>m.open))open(menu);});
 }
 listen(document,'pointerdown',e=>{if(!nav.contains(e.target))close();});
 listen(nav,'keydown',e=>{const index=menus.findIndex(m=>m.contains(e.target));if(e.key==='Escape'){e.preventDefault();close();menus[index]?.querySelector('summary').focus();}else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const next=menus[(index+(e.key==='ArrowRight'?1:-1)+menus.length)%menus.length];open(next);next.querySelector('summary').focus();}else if(e.key==='ArrowDown'&&menus[index]?.open){e.preventDefault();menus[index].querySelector('button:not(:disabled)')?.focus();}});
 return {close,destroy(){close();for(const cleanup of cleanups)cleanup();}};
}
