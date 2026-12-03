import {resolveFastext} from '../engine/composition.js';

const colours=['#ff0000','#00ff00','#ffff00','#00ffff'],names=['Красный','Зелёный','Жёлтый','Голубой'];
export function createFastextPanel(container,{read,onApply}={}){
 container.className='fastext-editor';const heading=document.createElement('div');heading.className='fastext-heading';
 const title=document.createElement('strong');title.textContent='Fastext';const scope=document.createElement('select');scope.dataset.ui='fastextScope';scope.setAttribute('aria-label','Уровень Fastext');for(const [value,text]of [['subpage','Подстраница'],['page','Страница'],['channel','Канал']]){const o=document.createElement('option');o.value=value;o.textContent=text;scope.append(o);}heading.append(title,scope);container.append(heading);
 const slots=document.createElement('div');slots.className='fastext-slots';container.append(slots);const controls=[];
 for(let i=0;i<4;i++){const block=document.createElement('div');block.className='fastext-slot';const label=document.createElement('input');label.dataset.fastextLabel=i;label.setAttribute('aria-label',`${names[i]}: подпись`);label.maxLength=10;label.style.backgroundColor=colours[i];label.style.color=i===0?'white':'black';
 const target=document.createElement('input');target.dataset.fastextTarget=i;target.setAttribute('aria-label',`${names[i]}: номер страницы`);target.placeholder='Номер страницы';target.inputMode='text';
 const error=document.createElement('span');error.className='field-error';error.id=`fastext-error-${crypto.randomUUID()}`;target.setAttribute('aria-describedby',error.id);
 const reset=document.createElement('button');reset.type='button';reset.textContent='Наследовать';reset.dataset.fastextReset=i;reset.onclick=()=>onApply(scope.value,i,null);
 const check=()=>{const {channel}=read(),value=target.value.trim(),format=/^([1-8][0-9]{2}|@index|@prev|@next)$/.test(value);const valid=format&&(!/^[1-8]/.test(value)||!!channel.pages[value]);error.textContent=!value?'':!format?'Номер 100–899':!valid?'Страница не найдена':'';target.setAttribute('aria-invalid',String(!!value&&!valid));return format;};
 const commit=()=>{const valid=check();onApply(scope.value,i,{label:label.value.normalize('NFC'),target:target.value.trim(),valid});};label.onchange=commit;target.oninput=commit;
 block.append(label,target,error,reset);slots.append(block);controls.push({label,target,error,reset,check});}
 scope.onchange=()=>refresh();
 function refresh(){const {channel,page,sub,drafts={},key}=read(),resolved=scope.value==='channel'?channel.channel.defaultFastext:resolveFastext(channel.channel,page,scope.value==='page'?null:sub),raw=scope.value==='channel'?channel.channel.defaultFastext:scope.value==='page'?page?.fastext:sub?.fastext;
  for(const [i,c]of controls.entries()){const slot=resolved[i],own=raw?.[i],draft=drafts[`${scope.value}/${key(scope.value)}/${i}`];c.label.value=draft?.label??slot?.label??'';c.target.value=draft?.target??(slot?.enabled===false?'':slot?.target??'');c.reset.hidden=scope.value==='channel';c.reset.disabled=own===null||own===undefined;c.label.disabled=c.target.disabled=scope.value==='subpage'&&!sub;c.check();}}
 return {refresh,focus(){container.scrollIntoView({block:'nearest'});controls[0].target.focus();}};
}
