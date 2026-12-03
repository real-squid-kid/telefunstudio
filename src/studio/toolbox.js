const icons=[
 ['select','Выделение','M3 3h15v15H3z M9 9l8 3-4 2-1 4z'],
 ['text','Текст','M4 4h16 M12 4v17 M8 21h8'],
 ['eyedropper','Пипетка','M14 4l6 6 M16 2l6 6-4 4-6-6z M13 7L3 17v4h4l10-10'],
 ['pencil','Карандаш','M4 15L16 3l5 5L9 20l-7 2z M14 5l5 5 M4 15l5 5'],
 ['eraser','Ластик','M3 14L14 3l7 7-11 11H6z M8 9l7 7 M10 21h12'],
 ['fill','Заливка','M8 3l10 10-8 8-8-8L12 3 M4 13h12 M20 14l3 5a3 3 0 0 1-6 0z'],
 ['line','Линия','M3 21L21 3 M2 20h3v3H2z M19 1h3v3h-3z'],
 ['rectangle','Прямоугольник','M3 5h18v14H3z']
];
export function createToolbox(container,onChange){
 let value='select',timer;const buttons=[];const tip=document.createElement('div');tip.className='tool-tip';tip.role='tooltip';tip.id=`tip-${crypto.randomUUID()}`;tip.hidden=true;document.body.append(tip);
 const hide=()=>{clearTimeout(timer);tip.hidden=true;for(const button of buttons)button.removeAttribute('aria-describedby');};
 const schedule=(button,label)=>{hide();timer=setTimeout(()=>{if(!button.isConnected)return;const rect=button.getBoundingClientRect();tip.textContent=label;tip.style.left=`${Math.max(4,Math.min(innerWidth-140,rect.left))}px`;tip.style.top=`${rect.bottom+5}px`;tip.hidden=false;button.setAttribute('aria-describedby',tip.id);},750);};
 for(const [id,label,path]of icons){
  const button=document.createElement('button');button.type='button';button.className='tool-button';button.dataset.tool=id;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed',String(id===value));
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const shape=document.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',path);svg.append(shape);button.append(svg);
  button.onclick=()=>{value=id;for(const other of buttons)other.setAttribute('aria-pressed',String(other===button));onChange();};
  button.onpointerenter=()=>schedule(button,label);button.onfocus=()=>schedule(button,label);button.onpointerdown=()=>schedule(button,label);button.onpointerleave=hide;button.onblur=hide;button.onkeydown=e=>{if(e.key==='Escape')hide();};buttons.push(button);container.append(button);
 }
 return {get value(){return value;},get label(){return icons.find(([id])=>id===value)[1];},destroy(){hide();tip.remove();}};
}
