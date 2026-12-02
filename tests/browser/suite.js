import {renderPage} from '../../src/engine/renderer.js';
import {PALETTE} from '../../src/engine/geometry.js';
import {composeHeader, flashPhase} from '../../src/engine/composition.js';
import {validateChannel} from '../../src/engine/validation.js';
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d', {willReadFrequently:true});
const checks=[];
function assert(ok,message) {if(!ok) throw Error(message);}
function run(name,fn) {try {fn();checks.push({name,pass:true});} catch(e){checks.push({name,pass:false,error:e.message});}}
const mosaic=(x,y,mask=63,fg='w',bg='k',extra={})=>({type:'mosaic',x,y,mask,fg,bg,...extra});
const text=(x,y,value,extra={})=>({type:'text',x,y,text:value,fg:'w',bg:'k',...extra});
const pixel=(x,y)=>[...ctx.getImageData(x,y,1,1).data].slice(0,3).join(',');
const ink=(x,y,w,h)=>{const a=ctx.getImageData(x,y,w,h).data;let n=0;for(let i=0;i<a.length;i+=4) if(a[i]||a[i+1]||a[i+2]) n++;return n;};
try {
const [schema,valid,invalid]=await Promise.all(['../../src/engine/channel.schema.json','../fixtures/channel.json','../fixtures/invalid-overflow.json'].map(async path=>{const r=await fetch(path);if(!r.ok)throw Error(path);return r.json();}));
run('Contract integration in built package',()=>{assert(validateChannel(valid,schema).errors.length===0,'valid fixture');assert(validateChannel(invalid,schema).errors.length>0,'overflow fixture');});
await Promise.all(['24px "teleFun Teletext"','48px "teleFun Teletext Double"'].map(font=>document.fonts.load(font)));
run('G02: font metrics',()=>{
 assert(document.fonts.check('24px "teleFun Teletext"'),'font load');assert(document.fonts.check('48px "teleFun Teletext Double"'),'double font load');ctx.font='24px "teleFun Teletext"';
 const width=ctx.measureText('M').width;
 for(const char of 'ABCDWim012ЁёЯя') assert(Math.abs(ctx.measureText(char).width-width)<0.02,`width ${char}`);
});
run('G01: grid edges and service rows',()=>{
 renderPage(ctx,[mosaic(0,1),mosaic(39,23)],{header:'100',fastext:[{label:'R'},{label:'G'},{label:'Y'},{label:'C'}]});
 assert(pixel(0,24)==='255,255,255','top-left');assert(pixel(799,575)==='255,255,255','bottom-right');
 assert(ink(0,0,60,24)>0,'header');for(let i=0;i<4;i++)assert(ink(i*200,576,20,24)>0,`fastext ${i}`);
});
run('G03: 64 masks x 6 blocks',()=>{
 renderPage(ctx,Array.from({length:64},(_,mask)=>mosaic(mask%32,1+Math.floor(mask/32),mask)));
 for(let mask=0;mask<64;mask++)for(let bit=0;bit<6;bit++)assert(pixel(mask%32*20+bit%2*10+5,(1+Math.floor(mask/32))*24+Math.floor(bit/2)*8+4)===((mask&(1<<bit))?'255,255,255':'0,0,0'),`mask ${mask}, bit ${bit}`);
});
run('G03: all foreground/background pairs',()=>{
 const colours=Object.keys(PALETTE);
 renderPage(ctx,colours.flatMap((fg,x)=>colours.map((bg,y)=>mosaic(x,y+1,1,fg,bg))));
 const rgb=c=>PALETTE[c].slice(1).match(/../g).map(h=>parseInt(h,16)).join(',');
 for(let x=0;x<8;x++)for(let y=0;y<8;y++){assert(pixel(x*20+5,(y+1)*24+4)===rgb(colours[x]),'fg');assert(pixel(x*20+15,(y+1)*24+4)===rgb(colours[y]),'bg');}
});
run('G03: separated',()=>{renderPage(ctx,[mosaic(0,1,63,'w','b',{separated:true})]);assert(pixel(0,24)==='0,0,255','gap');assert(pixel(5,28)==='255,255,255','block');});
run('G04: double height and fixed width',()=>{
 renderPage(ctx,[text(0,1,'Я')]);const normal=ink(0,24,20,24);
 renderPage(ctx,[text(0,1,'Я',{height:2})]);
 assert(ink(0,24,20,24)>0&&ink(0,48,20,24)>0,'both rows');assert(ink(20,24,20,48)===0,'width');assert(ink(0,72,20,24)===0,'height');assert(ink(0,24,20,48)>normal,'scaled');
});
run('SIZE renders upper and lower text with the Double font',()=>{
 const original=ctx.fillText, fonts=[];
 ctx.fillText=function(...args){fonts.push(this.font);return original.apply(this,args);};
 try{
  renderPage(ctx,[text(0,1,'Я')],{size:1});assert(ink(0,46,20,47)>0,'upper glyph');
  renderPage(ctx,[text(0,23,'Я')],{size:2});assert(ink(0,507,20,47)>0,'lower glyph');
  assert(fonts.length===2 && fonts.every(font=>font.includes('teleFun Teletext Double')),'Double font selected');
 }finally{ctx.fillText=original;}
});
run('G02: every base glyph has visible pixels',()=>{
 const points=[...Array.from({length:94},(_,i)=>i+33),...Array.from({length:64},(_,i)=>i+0x410),0x401,0x451];
 for(const cp of points)for(const height of [1,2]){renderPage(ctx,[text(0,1,String.fromCodePoint(cp),{height})]);assert(ink(0,24,20,24*height)>0,`glyph ${cp} height ${height}`);assert(ink(20,24,20,24*height)===0,`cell overflow ${cp}`);}
});
run('G05: conceal/reveal/reset',()=>{const el=mosaic(0,1,63,'r','b',{conceal:true});renderPage(ctx,[el]);assert(pixel(5,28)==='0,0,255','hidden');renderPage(ctx,[el],{reveal:true});assert(pixel(5,28)==='255,0,0','reveal');renderPage(ctx,[el]);assert(pixel(5,28)==='0,0,255','reset');});
run('G05: FLASH boundaries and reduced motion',()=>{const el=mosaic(0,1,63,'g','b',{flash:true});for(const [time,visible] of [[0,true],[999,true],[1000,false],[1499,false],[1500,true]]){renderPage(ctx,[el],{flashVisible:flashPhase(time)});assert(pixel(5,28)===(visible?'0,255,0':'0,0,255'),`phase ${time}`);}assert(flashPhase(1200,true),'reduced motion');});
run('4:3 letterbox',()=>{canvas.width=1000;renderPage(ctx,[mosaic(0,1)]);assert(pixel(99,28)==='0,0,0','left bar');assert(pixel(105,28)==='255,255,255','screen');assert(pixel(900,28)==='0,0,0','right bar');canvas.width=800;});
run('Fixed variable width',()=>{renderPage(ctx,[{type:'variable',x:0,y:1,name:'v',width:2,fg:'w',bg:'k'}],{variables:{v:'123456'}});assert(ink(0,24,40,24)>0,'value');assert(ink(40,24,40,24)===0,'fixed width');});
run('Invalid geometry is rejected',()=>{let rejected=false;try{renderPage(ctx,[mosaic(0,24)]);}catch{rejected=true;}assert(rejected,'must reject');});
run('Renderer isolates and restores Canvas state',()=>{ctx.save();ctx.translate(100,50);ctx.globalAlpha=0.1;renderPage(ctx,[mosaic(0,1)]);assert(pixel(5,28)==='255,255,255','isolated');assert(ctx.globalAlpha===0.1,'alpha restored');assert(ctx.getTransform().e===100,'transform restored');ctx.restore();});
} catch(e){checks.push({name:'Load',pass:false,error:e.message});}
const visual=[text(0,1,'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'),text(0,2,'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'),text(0,4,'ABCDEFGHIJKLMNOPQRSTUVWXYZ'),text(0,5,'abcdefghijklmnopqrstuvwxyz 0123456789'),text(0,7,'ДВОЙНАЯ ВЫСОТА / DOUBLE',{height:2,fg:'y'}),text(0,10,'СКРЫТЫЙ ТЕКСТ',{conceal:true,fg:'m'}),text(0,11,'МИГАНИЕ',{flash:true,fg:'c'}),...Array.from({length:64},(_,m)=>mosaic(m%32,14+Math.floor(m/32),m)),...Object.keys(PALETTE).map((fg,x)=>mosaic(x,17,63,fg))];
let reveal=false,visible=true;
function draw(){renderPage(ctx,visual,{header:composeHeader({header:'teleFun',indexPage:'100',revealHint:'?'},{},{concealed:true}).text,fastext:[{label:'ГЛАВНАЯ'},{label:'НАЗАД'},{label:'ДАЛЕЕ'},{label:'РУБРИКИ'}],reveal,flashVisible:visible});}
draw();document.querySelector('#reveal').onclick=()=>{reveal=!reveal;draw();};document.querySelector('#flash').onclick=()=>{visible=!visible;draw();};
document.querySelector('#result').textContent=checks.map(c=>`${c.pass?'PASS':'FAIL'}: ${c.name}${c.error?': '+c.error:''}`).join('\n');
document.documentElement.dataset.result=checks.every(c=>c.pass)?'pass':'fail';
