import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newProject,ProjectSession,readProject,renamePage,insertElements,newPage} from '../src/studio/project.js';
import {textElements,selection,erase,paint,line,rectangle,flood,backspacePosition} from '../src/studio/editing.js';
import {download} from '../src/studio/storage.js';
import {quantizeImage} from '../src/studio/image.js';
import {embedResource,verifyResources} from '../src/studio/resources.js';
import {builtins} from '../src/studio/templates.js';
const schema=JSON.parse(readFileSync(new URL('../src/engine/channel.schema.json',import.meta.url)));
test('new project and saved project round-trip with templates and resources',()=>{
 const p=newProject();p.templates=[{id:'one',name:'Рисунок',kind:'graphic',elements:[]}];p.resources=[{id:'a',data:'AA=='}];const s=new ProjectSession(p,schema);assert.deepEqual(s.diagnostics,{errors:[],warnings:[]});assert.deepEqual(readProject(s.serialize(),schema),p);
});
test('100 actions have independent undo and redo including settings',()=>{
 const s=new ProjectSession(newProject(),schema);for(let i=0;i<100;i++)s.transact('Заголовок',p=>p.channel.channel.header=String(i));assert.ok(s.dirty);for(let i=0;i<100;i++)s.undo();assert.equal(s.project.channel.channel.header,'teleFun');assert.equal(s.dirty,false);for(let i=0;i<100;i++)s.redo();assert.equal(s.project.channel.channel.header,'99');s.markSaved();assert.equal(s.dirty,false);
});
test('failed edits leave project and history intact',()=>{
 const s=new ProjectSession(newProject(),schema),before=s.serialize();assert.throws(()=>s.transact('Error',p=>{p.channel.channel.title='X';throw Error('fail');}));assert.equal(s.serialize(),before);assert.equal(s.undoStack.length,0);
});
test('renumber updates structured links, not editorial text',()=>{
 const p=newProject(),page=p.channel.pages['100'];page.subpages[0].elements=textElements('100',1,1);page.fastext=[{label:'A',target:'100'},null,null,null];p.channel.showcase.items=[{page:'100',subpage:'all',seconds:10}];renamePage(p,'100','101');assert.equal(p.channel.channel.indexPage,'101');assert.equal(p.channel.pages['101'].fastext[0].target,'101');assert.equal(p.channel.showcase.items[0].page,'101');assert.equal(page.subpages[0].elements[0].text,'100');assert.throws(()=>renamePage(p,'101','999'));
});
test('text wraps explicitly and rejects overflow before modifying project',()=>{
 assert.deepEqual(textElements('ABCDE',38,1).map(e=>[e.x,e.y,e.text]),[[38,1,'AB'],[38,2,'CD'],[38,3,'E']]);assert.throws(()=>textElements('AA',39,23));assert.equal(textElements('e\u0301',1,1)[0].text,'é');
});
test('rectangle copy/cut retains attributes and supports cross-page paste',()=>{
 const elements=textElements('ABCDE',1,1,{fg:'y',conceal:true});const copied=selection(elements,{x:2,y:1,width:2,height:1});assert.equal(copied.map(e=>e.text).join(''),'BC');assert.ok(copied.every(e=>e.conceal&&e.fg==='y'));assert.equal(erase(elements,{x:2,y:1,width:2,height:1}).map(e=>e.text).join(''),'ADE');const sub=newPage().subpages[0];insertElements(sub,copied.map(e=>({...e,x:e.x+5,y:e.y+5})));assert.equal(sub.elements[0].y,5);assert.throws(()=>insertElements(sub,sub.elements));
});
test('mosaic strokes, eraser, line, rectangle and flood are deterministic',()=>{
 let elements=paint([],line(0,0,3,0));assert.equal(elements.length,2);assert.equal(elements[0].mask,3);elements=paint(elements,[[0,0]],{erase:true});assert.equal(elements[0].mask,2);assert.ok(rectangle(0,0,2,2).length>=8);const filled=flood([],0,0);assert.equal(filled.points.length,80*69);assert.equal(filled.erase,false);assert.throws(()=>paint([],[[80,0]]));
});
test('image conversion uses only the canonical palette and masks',()=>{
 const pixels=new Uint8ClampedArray(2*3*4);for(let i=0;i<6;i++)pixels.set(i%2?[255,0,0,255]:[0,0,0,255],i*4);const elements=quantizeImage(pixels,2,3);assert.equal(elements[0].mask,42);assert.equal(elements[0].fg,'r');assert.equal(elements[0].bg,'k');
});
test('draft errors can be saved but cannot export; invalid file cannot open',()=>{
 const s=new ProjectSession(newProject(),schema);s.transact('Ночной режим',p=>p.channel.pages['100'].nightMode='nightOnly');assert.ok(s.diagnostics.errors.length);assert.throws(()=>s.exportChannel());assert.deepEqual(readProject(s.serialize(),schema),s.project);assert.throws(()=>readProject('{',schema));assert.throws(()=>readProject('{"schemaVersion":999}',schema));
});
test('all built-in templates can be inserted without invalid geometry',()=>{
 for(const t of builtins){const sub=newPage().subpages[0];insertElements(sub,t.kind==='graphic'?t.elements.map(e=>({...e,x:e.x+1,y:e.y+1})):t.elements);}
});
test('embedded resources verify bytes and reject corrupt data',async()=>{
 const p=newProject(),file=new File([new Uint8Array([0,1,2,3])],'a.png',{type:'image/png'});const {asset,resource}=await embedResource(file);p.channel.assets.push(asset);p.resources.push(resource);await verifyResources(p);assert.equal(resource.data,'AAECAw==');p.resources[0].data='AAAAAA==';await assert.rejects(verifyResources(p));await assert.rejects(embedResource(new File(['x'],'a.html',{type:'text/html'})));
});
test('Backspace wraps within editable rows and never erases the header',()=>{assert.deepEqual(backspacePosition({x:3,y:7}),{x:2,y:7});assert.deepEqual(backspacePosition({x:0,y:7}),{x:39,y:6});assert.equal(backspacePosition({x:0,y:1}),null);});
test('file save reports cancellation and only succeeds after writable close',async()=>{
 const original=globalThis.showSaveFilePicker;
 try{
  globalThis.showSaveFilePicker=async()=>{throw new DOMException('Cancelled','AbortError');};assert.deepEqual(await download('{}','channel.json'),{saved:false});
  let release,contents,completed=false;
  globalThis.showSaveFilePicker=async()=>({name:'saved.json',createWritable:async()=>({write:async blob=>contents=await blob.text(),close:()=>new Promise(resolve=>release=resolve)})});
  const saving=download('{"test":1}','saved.json').then(value=>{completed=true;return value;});await new Promise(resolve=>setImmediate(resolve));assert.equal(contents,'{"test":1}');assert.equal(completed,false);release();assert.deepEqual(await saving,{saved:true,name:'saved.json'});
  globalThis.showSaveFilePicker=async()=>({createWritable:async()=>({write:async()=>{},close:async()=>{throw Error('Disk error');},abort:async()=>{}})});await assert.rejects(download('{}','saved.json'),/Disk error/);
 }finally{if(original===undefined)delete globalThis.showSaveFilePicker;else globalThis.showSaveFilePicker=original;}
});
