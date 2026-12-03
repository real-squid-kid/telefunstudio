export function setupMenus(nav){
 const menus=[...nav.querySelectorAll(':scope > details')],cleanups=[];
 const listen=(target,type,fn)=>{target.addEventListener(type,fn);cleanups.push(()=>target.removeEventListener(type,fn));};
 const closeGroups=()=>{for(const group of nav.querySelectorAll('.submenu')){group.classList.remove('is-open');group.querySelector('.submenu-trigger').setAttribute('aria-expanded','false');}};
 const close=()=>{closeGroups();for(const menu of menus){menu.open=false;menu.querySelector('summary').setAttribute('aria-expanded','false');}};
 const open=menu=>{close();menu.open=true;menu.querySelector('summary').setAttribute('aria-expanded','true');};
 const openGroup=group=>{closeGroups();group.classList.add('is-open');group.querySelector('.submenu-trigger').setAttribute('aria-expanded','true');const panel=group.querySelector('.menu-items');panel.classList.remove('opens-left');if(panel.getBoundingClientRect().right>innerWidth-5)panel.classList.add('opens-left');};
 const first=panel=>panel.querySelector(':scope > button:not(:disabled), :scope > .submenu > button');
 for(const menu of menus){const summary=menu.querySelector('summary');summary.setAttribute('aria-expanded','false');listen(summary,'click',e=>{e.preventDefault();if(menu.open)close();else open(menu);});listen(summary,'pointerenter',()=>{if(menus.some(m=>m.open))open(menu);});}
 for(const group of nav.querySelectorAll('.submenu')){const trigger=group.querySelector('.submenu-trigger');listen(group,'pointerenter',()=>openGroup(group));listen(trigger,'click',e=>{e.preventDefault();openGroup(group);});}
 for(const button of nav.querySelectorAll('.menu > .menu-items > button'))listen(button,'pointerenter',closeGroups);
 listen(document,'pointerdown',e=>{if(!nav.contains(e.target))close();});
 listen(nav,'keydown',e=>{
  const index=menus.findIndex(m=>m.contains(e.target));if(index<0)return;const group=e.target.closest('.submenu'),inSub=group&&e.target!==group.querySelector('.submenu-trigger');
  if(e.key==='Escape'){e.preventDefault();if(group&&group.classList.contains('is-open')){closeGroups();group.querySelector('.submenu-trigger').focus();}else{close();menus[index].querySelector('summary').focus();}return;}
  if(e.key==='ArrowRight'&&group&&!inSub){e.preventDefault();openGroup(group);first(group.querySelector('.menu-items'))?.focus();return;}
  if(e.key==='ArrowLeft'&&inSub){e.preventDefault();closeGroups();group.querySelector('.submenu-trigger').focus();return;}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const next=menus[(index+(e.key==='ArrowRight'?1:-1)+menus.length)%menus.length];open(next);next.querySelector('summary').focus();return;}
  if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(e.target.tagName==='SUMMARY'){if(!menus[index].open)open(menus[index]);first(menus[index].querySelector('.menu-items'))?.focus();return;}const panel=inSub?group.querySelector('.menu-items'):menus[index].querySelector('.menu-items');const buttons=[...panel.querySelectorAll(':scope > button:not(:disabled), :scope > .submenu > button')],at=buttons.indexOf(e.target);buttons[(at+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();}
 });
 return {close,destroy(){close();for(const cleanup of cleanups)cleanup();}};
}
