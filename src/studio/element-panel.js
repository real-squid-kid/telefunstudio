import {createPalette} from './palette.js';

export function showElementPanel(container,element,{rect,variables,onApply,onVariable}={}){
 container.replaceChildren();
 if(!element){const p=document.createElement('p');p.textContent=`Выделение: ${rect.width} × ${rect.height}. Выберите элемент на холсте.`;container.append(p);return;}
 const form=document.createElement('form');form.className='element-form';const controls={};
 const add=(name,label,value,{type='text',min,max,options}={})=>{const row=document.createElement('label'),title=document.createElement('span');title.textContent=label;const input=document.createElement(options?'select':'input');input.name=name;input.dataset.element=name;if(options){for(const [id,text]of options){const o=document.createElement('option');o.value=id;o.textContent=text;input.append(o);}}else input.type=type;if(type==='checkbox')input.checked=!!value;else input.value=value??'';if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;input.required=type!=='checkbox';row.append(title,input);form.append(row);controls[name]=input;return input;};
 const type=document.createElement('p');type.className='element-type';type.textContent={text:'Текст',mosaic:'Мозаика',variable:'Переменная'}[element.type];form.append(type);
 const positions=document.createElement('div');positions.className='element-position';form.append(positions);
 for(const [id,label,min,max]of [['x','X',0,39],['y','Y',1,23]]){const input=add(id,label,element[id],{type:'number',min,max});positions.append(input.parentElement);}
 if(element.type==='text')add('text','Текст',element.text);
 if(element.type==='mosaic'){add('mask','Маска',element.mask,{type:'number',min:0,max:63});add('separated','Промежутки в мозаике',element.separated,{type:'checkbox'});}
 if(element.type==='variable'){add('name','Переменная',element.name,{options:Object.keys(variables).map(name=>[name,name])});add('width','Ширина',element.width,{type:'number',min:1,max:40});add('align','Выравнивание',element.align??'left',{options:[['left','Слева'],['center','По центру'],['right','Справа']]});const edit=document.createElement('button');edit.type='button';edit.textContent='Параметры переменной…';edit.onclick=onVariable;form.append(edit);}
 const paletteHost=document.createElement('div');form.append(paletteHost);const palette=createPalette(paletteHost,{fg:element.fg,bg:element.bg});
 add('double','Двойной размер',element.height===2,{type:'checkbox'});add('flash','Моргающий',element.flash,{type:'checkbox'});add('conceal','Скрытый',element.conceal,{type:'checkbox'});
 const error=document.createElement('p');error.role='alert';error.className='field-error';const apply=document.createElement('button');apply.type='submit';apply.textContent='Применить';form.append(error,apply);
 form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;const patch={...palette.value};for(const [name,input]of Object.entries(controls))patch[name]=input.type==='checkbox'?input.checked:input.type==='number'?Number(input.value):input.value.normalize('NFC');patch.height=patch.double?2:1;delete patch.double;try{onApply(patch);}catch(e){error.textContent=e.message;}};
 container.append(form);
}
