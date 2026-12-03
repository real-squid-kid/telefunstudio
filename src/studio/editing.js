import {elementWidth} from '../engine/geometry.js';
export function cells(elements){return elements.flatMap(e=>e.type==='text'?Array.from(e.text).map((text,i)=>({...e,x:e.x+i,text})):structuredClone(e));}
const intersects=(e,r)=>e.x<r.x+r.width&&e.x+elementWidth(e)>r.x&&e.y<r.y+r.height&&e.y+(e.height??1)>r.y;
export function selection(elements,r){return cells(elements).filter(e=>intersects(e,r)).map(e=>({...e,x:e.x-r.x,y:e.y-r.y}));}
export function erase(elements,r){return cells(elements).filter(e=>!intersects(e,r));}
export function backspacePosition({x,y}){if(x>0)return {x:x-1,y};if(y>1)return {x:39,y:y-1};return null;}
export function textElements(text,x,y,attributes={}){
 const elements=[];let row=y;
 for(const line of text.normalize('NFC').replace(/\r\n?/g,'\n').split('\n')){
  const chars=Array.from(line);const width=40-x;if(width<1)throw Error('Курсор вне сетки');
  if(!chars.length){row++;continue;}
  for(let i=0;i<chars.length;i+=width){if(row+(attributes.height??1)-1>23)throw Error('Текст не помещается на странице');elements.push({type:'text',x,y:row,text:chars.slice(i,i+width).join(''),fg:'w',bg:'k',...attributes});row+=attributes.height??1;}
 }
 return elements;
}
export function line(x0,y0,x1,y1){const points=[],dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let err=dx+dy;while(true){points.push([x0,y0]);if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}return points;}
export function rectangle(x0,y0,x1,y1){const l=Math.min(x0,x1),r=Math.max(x0,x1),t=Math.min(y0,y1),b=Math.max(y0,y1);return [...line(l,t,r,t),...line(r,t,r,b),...line(r,b,l,b),...line(l,b,l,t)];}
export function paint(elements,points,{fg='w',bg='k',separated=false,height=1,flash=false,conceal=false,erase:falseErase=false}={}){
 const next=structuredClone(elements);
 for(const [mx,my] of points){if(mx<0||mx>=80||my<0||my>=69)throw Error('Рисунок выходит за границы');const x=Math.floor(mx/2),y=1+Math.floor(my/3),bit=1<<((my%3)*2+mx%2);let cell=next.find(e=>e.type==='mosaic'&&e.x===x&&e.y===y);
  if(!cell){if(falseErase)continue;cell={type:'mosaic',x,y,mask:0,fg,bg,separated};next.push(cell);}cell.mask=falseErase?cell.mask&~bit:cell.mask|bit;Object.assign(cell,{fg,bg,separated,height,flash,conceal});
 }
 return next;
}
export function flood(elements,mx,my){
 const occupied=new Set();for(const e of elements)if(e.type==='mosaic')for(let bit=0;bit<6;bit++)if(e.mask&(1<<bit))occupied.add(`${e.x*2+bit%2},${(e.y-1)*3+Math.floor(bit/2)}`);
 const target=occupied.has(`${mx},${my}`),seen=new Set(),pending=[[mx,my]],points=[];
 while(pending.length){const [x,y]=pending.pop(),key=`${x},${y}`;if(x<0||x>=80||y<0||y>=69||seen.has(key))continue;seen.add(key);if(occupied.has(key)!==target)continue;points.push([x,y]);pending.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);}
 return {points,erase:target};
}
