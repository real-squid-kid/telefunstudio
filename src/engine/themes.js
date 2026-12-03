export const ACTIONS=['power','tv','text',...'1234567890','prev','next','red','green','yellow','blue','index','hold','reveal','size','subPrev','subNext'];
export const ACTION_LABELS={power:'Питание',tv:'TV',text:'TEXT',prev:'Страница −',next:'Страница +',red:'Красная',green:'Зелёная',yellow:'Жёлтая',blue:'Синяя',index:'INDEX',hold:'HOLD',reveal:'REVEAL',size:'SIZE',subPrev:'SUB−',subNext:'SUB+'};
export const rectValid=r=>r&&['x','y','width','height'].every(k=>Number.isFinite(r[k]))&&r.x>=0&&r.y>=0&&r.width>0&&r.height>0&&r.x+r.width<=1.00001&&r.y+r.height<=1.00001;
export const overlap=(a,b)=>a.x<b.x+b.width-0.00001&&a.x+a.width>b.x+0.00001&&a.y<b.y+b.height-0.00001&&a.y+a.height>b.y+0.00001;
export function validateTheme(theme,assets=[]){
 const errors=[],warnings=[];if(!theme||typeof theme!=='object')return {errors:['Тема отсутствует'],warnings};
 if(!rectValid(theme.screenRect))errors.push('Область экрана выходит за изображение');
 else if(Math.abs(theme.screenRect.width*theme.tvWidth/(theme.screenRect.height*theme.tvHeight)-4/3)>0.03)errors.push('Область экрана должна иметь пропорцию 4:3');
 for(const key of ['tvImage','remoteImage'])if(!assets.some(a=>a.id===theme[key]&&a.kind==='image'))errors.push(`Нет изображения ${key}`);
 if(!Array.isArray(theme.hotspots))return {errors:[...errors,'Нет кнопок темы'],warnings};
 for(const action of ACTIONS){const count=theme.hotspots.filter(h=>h.action===action).length;if(!count)errors.push(`Нет кнопки ${action}`);if(count>1)warnings.push(`Повтор кнопки ${action}`);}
 const ids=new Set();theme.hotspots.forEach((h,i)=>{if(ids.has(h.id))errors.push('Повтор ID кнопки');ids.add(h.id);if(!ACTIONS.includes(h.action)||!['tv','remote'].includes(h.surface)||!rectValid(h.rect))errors.push(`Некорректная кнопка ${i+1}`);else{if(h.surface==='tv'&&rectValid(theme.screenRect)&&overlap(h.rect,theme.screenRect))errors.push(`Кнопка ${h.action} перекрывает экран`);for(let j=0;j<i;j++)if(h.surface===theme.hotspots[j].surface&&rectValid(theme.hotspots[j].rect)&&overlap(h.rect,theme.hotspots[j].rect))errors.push(`Кнопки ${h.action} и ${theme.hotspots[j].action} пересекаются`);}});
 if(theme.powerIndicator&&!rectValid(theme.powerIndicator))errors.push('Индикатор выходит за изображение');return {errors,warnings};
}
export function defaultHotspots(){return ACTIONS.map((action,i)=>({id:`button-${i}`,action,surface:'remote',rect:{x:0.06+(i%3)*0.31,y:0.04+Math.floor(i/3)*0.105,width:0.26,height:0.075}}));}
export function applyDistortion(element,value){element.dataset.crt='';element.style.setProperty('--crt-amount',String(Math.max(0,Math.min(100,value))/100));}
