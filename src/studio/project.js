import {validateSchema,validateChannel} from '../engine/validation.js';
import {validateElements} from '../engine/geometry.js';
import {composeHeader} from '../engine/composition.js';
import {runtimeChannel} from './export.js';
import {hasTeletextFonts} from '../engine/assets.js';
const clone=value=>structuredClone(value);
export const uid=()=>globalThis.crypto.randomUUID();
export function newProject({title='Новый канал',header='teleFun',timeZone='Europe/Moscow',indexPage='100',fontId=hasTeletextFonts()?'teletext':'roboto-mono'}={}){
 return {projectVersion:1,templates:[],resources:[],channel:{schemaVersion:1,channel:{id:uid(),title,header,indexPage,timeZone,showDate:true,showClock:true,revealHint:'?',defaultFastext:[{label:'ГЛАВНАЯ',target:'@index'},{label:'НАЗАД',target:'@prev'},{label:'ДАЛЕЕ',target:'@next'},{label:'РУБРИКИ',target:'@index'}]},broadcast:{pagesPerSecond:4,subpageSeconds:15,errorProbability:0,repairMinMs:1200,repairMaxMs:3200,night:{enabled:false,start:'23:00',end:'08:00',headerSuffix:' NITE'},refresh:{enabled:true,seconds:60}},appearance:{themeId:'default',fontId,distortion:0},audio:{enabled:false,mode:'loop',tracks:[],volume:0.4},showcase:{items:[{page:indexPage,subpage:'all',seconds:15}],qr:{enabled:false,url:''}},variables:{},pages:{[indexPage]:newPage('Главная')},assets:[]}};
}
export function newPage(title='Страница'){return {title,visibility:'public',nightMode:'normal',weight:1,subpages:[{id:uid(),name:'Основная',elements:[]}],nightSubpages:[]};}
export function readProject(text,schema){
 let data;try{data=JSON.parse(text);}catch{throw Error('Файл не является корректным JSON');}
 if(data?.projectVersion!==undefined){
  if(data.projectVersion!==1||!Array.isArray(data.templates)||!Array.isArray(data.resources))throw Error('Неподдерживаемый формат проекта');
  const errors=validateSchema(data.channel,schema);if(errors.length)throw Error(errors.join('\n'));
  for(const t of data.templates)if(typeof t.id!=='string'||typeof t.name!=='string'||!['page','graphic'].includes(t.kind)||!Array.isArray(t.elements))throw Error('Неверный шаблон');
  for(const r of data.resources)if(typeof r.id!=='string'||typeof r.data!=='string'||r.data.length>140000000||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(r.data))throw Error('Неверный встроенный ресурс');
  if(new Set(data.resources.map(r=>r.id)).size!==data.resources.length)throw Error('Повтор ID ресурса');
  return clone(data);
 }
 const result=validateChannel(data,schema);if(result.errors.length)throw Error(result.errors.join('\n'));
 return {projectVersion:1,channel:clone(data),templates:[],resources:[]};
}
export class ProjectSession{
 constructor(project,schema){this.project=clone(project);this.schema=schema;this.undoStack=[];this.redoStack=[];this.saved=JSON.stringify(project);}
 get dirty(){return JSON.stringify(this.project)!==this.saved;}
 get diagnostics(){const c=this.project.channel,result=validateChannel(c,this.schema);if(!validateSchema(c,this.schema).length)for(const [number,page]of Object.entries(c.pages)){const concealed=[...page.subpages,...page.nightSubpages].some(s=>s.elements.some(e=>e.conceal));if(composeHeader(c.channel,page,{number,concealed,date:c.channel.showDate?'00.00.00':'',clock:c.channel.showClock?'00:00:00':'',night:c.broadcast.night.enabled,suffix:c.broadcast.night.headerSuffix}).overflow)result.warnings.push(`${number}: заголовок не помещается в служебной строке`);}return result;}
 transact(label,change){const draft=clone(this.project);change(draft);if(JSON.stringify(draft)===JSON.stringify(this.project))return;this.undoStack.push({label,project:this.project});if(this.undoStack.length>100)this.undoStack.shift();this.project=draft;this.redoStack=[];}
 undo(){const entry=this.undoStack.pop();if(!entry)return;this.redoStack.push({label:entry.label,project:this.project});this.project=entry.project;}
 redo(){const entry=this.redoStack.pop();if(!entry)return;this.undoStack.push({label:entry.label,project:this.project});this.project=entry.project;}
 markSaved(snapshot=JSON.stringify(this.project)){this.saved=snapshot;}
 serialize(){return JSON.stringify(this.project,null,2);}
 exportChannel(){const result=this.diagnostics;if(result.errors.length)throw Error(result.errors.join('\n'));return JSON.stringify(runtimeChannel(this.project),null,2);}
}
function rewriteSlots(object,from,to){if(!object)return;for(const slot of object)if(slot?.target===from)slot.target=to;}
export function renamePage(project,from,to){
 const c=project.channel;if(!/^[1-8][0-9]{2}$/.test(to))throw Error('Номер должен быть от 100 до 899');if(c.pages[to])throw Error('Номер уже занят');if(!c.pages[from])throw Error('Страница не найдена');
 c.pages[to]=c.pages[from];delete c.pages[from];if(c.channel.indexPage===from)c.channel.indexPage=to;
 rewriteSlots(c.channel.defaultFastext,from,to);
 for(const p of Object.values(c.pages)){rewriteSlots(p.fastext,from,to);for(const s of [...p.subpages,...p.nightSubpages])rewriteSlots(s.fastext,from,to);}
 for(const item of c.showcase.items)if(item.page===from)item.page=to;
 for(const t of project.templates)rewriteSlots(t.fastext,from,to);
 if(project.fastextDrafts){const drafts={};for(const [key,value]of Object.entries(project.fastextDrafts)){const parts=key.split('/');if(parts[0]!=='channel'&&parts[1]===from)parts[1]=to;drafts[parts.join('/')]=value;}project.fastextDrafts=drafts;}
}
export function insertElements(subpage,elements){const next=[...subpage.elements,...clone(elements)];const errors=validateElements(next);if(errors.length)throw Error(errors.join('\n'));subpage.elements=next;}
