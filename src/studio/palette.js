import {PALETTE} from '../engine/geometry.js';
export const colourNames={k:'Чёрный',r:'Красный',g:'Зелёный',y:'Жёлтый',b:'Синий',m:'Пурпурный',c:'Голубой',w:'Белый'};

export function createPalette(container,{fg='w',bg='k',onChange=()=>{}}={}){
 const sample=document.createElement('span');sample.className='colour-sample';sample.textContent='А';sample.setAttribute('aria-label','Цвет текста и фона');
 const colours=document.createElement('div');colours.className='colour-swatches';
 container.classList.add('colour-picker');container.append(sample,colours);
 const buttons=[];
 function update(){sample.style.color=PALETTE[fg];sample.style.backgroundColor=PALETTE[bg];sample.title=`Текст: ${colourNames[fg]}; фон: ${colourNames[bg]}`;for(const b of buttons){b.dataset.foreground=String(b.dataset.colour===fg);b.dataset.background=String(b.dataset.colour===bg);b.setAttribute('aria-label',`${colourNames[b.dataset.colour]}${b.dataset.colour===fg?', текст':''}${b.dataset.colour===bg?', фон':''}`);}}
 function choose(colour,background){if(background)bg=colour;else fg=colour;update();onChange({fg,bg});}
 for(const [id,colour]of Object.entries(PALETTE)){const b=document.createElement('button');b.type='button';b.dataset.colour=id;b.style.background=colour;b.title=`${colourNames[id]}: левый щелчок — текст, правый или Shift+Enter — фон`;b.onclick=e=>choose(id,e.shiftKey);b.oncontextmenu=e=>{e.preventDefault();choose(id,true);};b.onkeydown=e=>{if(e.shiftKey&&['Enter',' '].includes(e.key)){e.preventDefault();choose(id,true);}};buttons.push(b);colours.append(b);}
 update();return {get value(){return {fg,bg};},set(value){({fg,bg}=value);update();}};
}
