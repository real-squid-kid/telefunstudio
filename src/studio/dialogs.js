export function formDialog(title,fields=[],{message='',submit='Применить',cancel=true,extra,validate}={}){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog'),form=document.createElement('form');form.method='dialog';const h=document.createElement('h2');h.textContent=title;form.append(h);
  if(message){const p=document.createElement('p');p.textContent=message;form.append(p);}
  const controls={};for(const field of fields){const label=document.createElement('label'),name=document.createElement('span');name.textContent=field.label;label.append(name);let input;
   if(field.options){input=document.createElement('select');for(const opt of field.options){const option=document.createElement('option');option.value=Array.isArray(opt)?opt[0]:opt;option.textContent=Array.isArray(opt)?opt[1]:opt;input.append(option);}}
   else input=document.createElement(field.type==='textarea'?'textarea':'input');
   input.name=field.name;if(field.type!=='textarea'&&!field.options)input.type=field.type??'text';if(field.type==='checkbox')input.checked=!!field.value;else if(field.type!=='file')input.value=field.value??'';
   for(const prop of ['min','max','step','accept','maxLength','multiple'])if(field[prop]!==undefined)input[prop]=field[prop];input.required=!!field.required;label.append(input);form.append(label);controls[field.name]=input;
  }
  if(extra)extra(form,controls);
  const actions=document.createElement('div');actions.className='dialog-actions';actions.dataset.dialogActions='';const ok=document.createElement('button');ok.type='submit';ok.textContent=submit;actions.append(ok);if(cancel){const cancelButton=document.createElement('button');cancelButton.type='button';cancelButton.textContent='Отмена';cancelButton.onclick=()=>dialog.close('cancel');actions.append(cancelButton);}form.append(actions);dialog.append(form);document.body.append(dialog);
  const readValues=()=>Object.fromEntries(fields.map(field=>{const input=controls[field.name];return [field.name,field.type==='checkbox'?input.checked:field.type==='number'?Number(input.value):field.type==='file'?(field.multiple?[...input.files]:input.files[0]):input.value];}));
  const error=document.createElement('p');error.role='alert';error.className='dialog-error';actions.before(error);
  form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity())return;if(validate){ok.disabled=true;try{const message=await validate(readValues());if(message){error.textContent=message;return;}}catch(e){error.textContent=e.message;return;}finally{ok.disabled=false;}}if(dialog.open)dialog.close('ok');};
  dialog.addEventListener('close',()=>{const values=dialog.returnValue==='ok'?readValues():null;dialog.remove();resolve(values);},{once:true});dialog.showModal();
 });
}
export const confirmDialog=async message=>!!await formDialog('Подтверждение',[],{message,submit:'Продолжить'});
