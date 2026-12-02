const colours=[[0,0,0],[255,0,0],[0,255,0],[255,255,0],[0,0,255],[255,0,255],[0,255,255],[255,255,255]],keys=['k','r','g','y','b','m','c','w'];
const distance=(a,b)=>a.reduce((n,v,i)=>n+(v-b[i])**2,0);
export function quantizeImage(data,width,height,{x=0,y=1,separated=false,background='k'}={}){
 const result=[],base=colours[keys.indexOf(background)];
 for(let cy=0;cy<height/3;cy++)for(let cx=0;cx<width/2;cx++){
  const pixels=Array.from({length:6},(_,bit)=>{const i=((cy*3+Math.floor(bit/2))*width+cx*2+bit%2)*4,alpha=data[i+3]/255;return [0,1,2].map(c=>data[i+c]*alpha+base[c]*(1-alpha));});
  let best={error:Infinity};for(let bg=0;bg<8;bg++)for(let fg=bg;fg<8;fg++){let error=0,mask=0;pixels.forEach((p,bit)=>{const a=distance(p,colours[bg]),b=distance(p,colours[fg]);error+=Math.min(a,b);if(b<a)mask|=1<<bit;});if(error<best.error)best={error,mask,fg,bg};}
  result.push({type:'mosaic',x:x+cx,y:y+cy,mask:best.mask,fg:keys[best.fg],bg:keys[best.bg],separated});
 }
 return result;
}
export async function importImage(file,{width,height,fit='fit',cropX=0,cropY=0,cropWidth=0,cropHeight=0,...settings}){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Поддерживаются PNG, JPEG и WebP');if(file.size>104857600)throw Error('Файл превышает 100 МБ');
 const bitmap=await createImageBitmap(file);try{
  const canvas=document.createElement('canvas');canvas.width=width*2;canvas.height=height*3;const ctx=canvas.getContext('2d');
  const sw=cropWidth||bitmap.width-cropX,sh=cropHeight||bitmap.height-cropY;
  if(cropX<0||cropY<0||sw<=0||sh<=0||cropX+sw>bitmap.width||cropY+sh>bitmap.height)throw Error('Область обрезки выходит за изображение');
  const ratio=(fit==='crop'?Math.max:Math.min)(canvas.width/sw,canvas.height/sh);const w=sw*ratio,h=sh*ratio;ctx.drawImage(bitmap,cropX,cropY,sw,sh,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
  return quantizeImage(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,settings);
 }finally{bitmap.close();}
}
export function sourcePreview(input){
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;canvas.setAttribute('aria-label','Исходное изображение');canvas.style.maxWidth='45%';
 input.addEventListener('change',async()=>{if(!input.files[0])return;try{const bitmap=await createImageBitmap(input.files[0]);try{const ctx=canvas.getContext('2d');ctx.clearRect(0,0,320,240);const ratio=Math.min(320/bitmap.width,240/bitmap.height);ctx.drawImage(bitmap,0,0,bitmap.width*ratio,bitmap.height*ratio);}finally{bitmap.close();}}catch{canvas.setAttribute('aria-label','Изображение не прочитано');}});
 return canvas;
}
