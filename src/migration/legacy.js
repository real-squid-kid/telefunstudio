import {newProject} from '../studio/project.js';
import {validateChannel} from '../engine/validation.js';

export function migrateLegacy(input,schema,{title='Импортированный канал',countdownTarget='2027-03-11T17:00:00+03:00',dayFooter='',nightFooter='НОЧНАЯ РЕДАКЦИЯ teleFun'}={}){
 if(!input||typeof input!=='object'||Array.isArray(input)||input.schemaVersion!==undefined)throw Error('Ожидался словарь legacy-страниц');
 const project=newProject({title}),c=project.channel;c.channel.id='legacy-channel';c.channel.header='teleFun';c.channel.defaultFastext=[{label:'НОВОСТИ',target:'110'},{label:'БИЛЕТЫ',target:'300'},{label:'FAQ',target:'600'},{label:'ДАЛЕЕ',target:'@next'}];
 c.broadcast.errorProbability=0.25;c.broadcast.night.enabled=true;c.pages={};c.variables={subpageCounter:{type:'subpage'},footer:{type:'edition',dayText:dayFooter,nightText:nightFooter}};
 const report={inputPages:Object.keys(input).length,outputPages:0,daySubpages:0,nightSubpages:0,concealed:0,countdowns:0,warnings:[],excluded:['Аномалия P666: таймер, звук и изменение текста','Фирменная диагностика заменена универсальной','Корпус прототипа заменён базовой темой']};
 const originalTexts=[],migratedTexts=[];
 for(const [number,page]of Object.entries(input)){
  if(!/^(?:[1-8][0-9]{2}|999)$/.test(number)||typeof page.title!=='string'||!Array.isArray(page.subpages)||!page.subpages.length)throw Error(`Некорректная страница ${number}`);
  if(Array.from(page.title).length>32)throw Error(`${number}: заголовок длиннее 32 знакомест; требуется решение редактора`);
  const convert=(lines,index,night)=>{
   if(!Array.isArray(lines)||lines.length>20)throw Error(`${number}: более 20 строк содержимого`);
   const elements=[{type:'text',x:0,y:1,text:(' '+page.title.padEnd(32,' ')+'  '),fg:'w',bg:'b'},{type:'variable',x:35,y:1,width:4,name:'subpageCounter',fg:'w',bg:'b'},{type:'text',x:39,y:1,text:' ',fg:'y',bg:'b'}];
   lines.forEach((line,i)=>{
    if(typeof line!=='string')throw Error(`${number}/${index+1}: строка не является текстом`);
    let text=line,fg='w',conceal=false;
    const hidden=line.match(/^@HIDE ([krgybmcw]) (.*)$/u),colour=line.match(/^@([krgybmcw]) (.*)$/u);
    if(hidden){[,fg,text]=hidden;conceal=true;report.concealed++;}else if(colour){[,fg,text]=colour;}
    if(line==='@COUNT'){c.variables.eventStart={type:'countdown',target:countdownTarget,format:'days-hours-minutes',dayLabel:' ДН. ',after:'0 ДН. 00:00'};elements.push({type:'variable',x:1,y:i+3,width:39,name:'eventStart',fg:'y',bg:'k'});report.countdowns++;return;}
    if(Array.from(text).length>39)throw Error(`${number}/${index+1}/${i+3}: текст не помещается; требуется решение редактора`);
    if(!hidden&&!colour&&line.startsWith('@'))report.warnings.push(`${number}/${index+1}/${i+3}: неизвестная директива сохранена как текст`);
    originalTexts.push({number,night,index,row:i+3,text,fg,conceal});
    if(text){elements.push({type:'text',x:1,y:i+3,text,fg,bg:'k',...(conceal?{conceal:true}:{})});migratedTexts.push({number,night,index,row:i+3,text,fg,conceal});}else migratedTexts.push({number,night,index,row:i+3,text:'',fg,conceal});
   });
   if(number!=='999')elements.push({type:'variable',x:1,y:23,width:39,name:'footer',fg:'w',nightFg:'m',bg:'k'});
   if(night)report.nightSubpages++;else report.daySubpages++;
   return {id:`${number}-${night?'night':'day'}-${index+1}`,name:`${night?'Ночная':'Основная'} ${index+1}`,elements};
  };
  const subpages=page.subpages.map((lines,i)=>convert(lines,i,false)),nightSubpages=(page.nightSubpages??[]).map((lines,i)=>convert(lines,i,true));
  if(number==='999'){
   if(subpages.length!==1||nightSubpages.length)throw Error('P999: требуется решение по нескольким экранам');
   subpages[0].fastext=Array.from({length:4},()=>({enabled:false}));c.specialModes={diagnostics:true,endOfBroadcast:{enabled:true,seconds:15,title:page.title,source:page.source??'',subpage:subpages[0]}};
  }else c.pages[number]={title:page.title,...(page.source!==undefined?{source:page.source}:{}),visibility:page.visibility??'public',nightMode:nightSubpages.length?'append':'normal',weight:1,subpages,nightSubpages};
 }
 report.outputPages=Object.keys(c.pages).length;
 const validation=validateChannel(c,schema);if(validation.errors.length)throw Error(validation.errors.join('\n'));report.warnings.push(...validation.warnings);
 if(JSON.stringify(originalTexts)!==JSON.stringify(migratedTexts))throw Error('Сравнение текстов миграции не прошло');report.textComparison='Все строки после разбора директив совпадают, включая пробелы, цвет и conceal; пустые строки сохраняют координаты';
 return {project,report};
}
