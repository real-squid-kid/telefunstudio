import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,writeFile,readdir,readFile,cp} from 'node:fs/promises';
import {resolve} from 'node:path';
import {serve} from './serve.js';
await mkdir('test-results',{recursive:true});
const profile=await mkdtemp(resolve('test-results/profile-'));
const migration=process.argv[2]==='migration';
if(migration){await mkdir('test-results/reference-original',{recursive:true});for(const name of ['index.html','pages.json'])await cp(`reference/ufc2-0.6/${name}`,`test-results/reference-original/${name}`);for(const name of ['teletext_regular.ttf','teletext_doublesize.ttf'])await cp(`public/fonts/teletext/${name}`,`test-results/reference-original/${name}`);}
const server=await serve(resolve(migration?'.':'dist'),0);
const port=server.address().port;
const executable=process.env.TELEFUN_BROWSER??'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const suite=['viewer','studio','unload','migration','stage4'].includes(process.argv[2])?process.argv[2]:'browser', artifact=suite==='browser'?'engine':suite;
const args=['--headless','--disable-gpu','--disable-extensions','--no-first-run','--disable-background-networking',`--user-data-dir=${profile}`,'--remote-debugging-port=0','--window-size=1400,1100','about:blank'];
let dom='',stderr='';
let child,socket;
try {
 const endpoint=await new Promise((resolve,reject)=>{
  child=spawn(executable,args,{windowsHide:true});const timer=setTimeout(()=>reject(Error('Browser start timeout')),15000);
  child.stderr.on('data',d=>{stderr+=d;const match=stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
  child.on('error',e=>{clearTimeout(timer);reject(e);});
 });
 socket=new WebSocket(endpoint);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 let id=0;const pending=new Map(),events=[];
 socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.method)events.push(message);const p=pending.get(message.id);if(p){clearTimeout(p.timer);pending.delete(message.id);message.error?p.reject(Error(message.error.message)):p.resolve(message.result);}};
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const requestId=++id;const timer=setTimeout(()=>{pending.delete(requestId);reject(Error(`CDP timeout: ${method}`));},10000);pending.set(requestId,{resolve,reject,timer});socket.send(JSON.stringify({id:requestId,method,params,...(sessionId?{sessionId}:{})}));});
 let downloadPath;
 if(suite==='studio'||suite==='unload'){downloadPath=await mkdtemp(resolve('test-results/download-'));await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath});}
 let {targetId}=await send('Target.createTarget',{url:`http://127.0.0.1:${port}/${suite==='unload'?'studio':`tests/${suite}`}/`});
 let {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Runtime.enable',{},sessionId);
 if(migration)await send('Page.setBypassCSP',{enabled:true},sessionId);
 if(suite==='unload'){
  await send('Page.enable',{},sessionId);
  const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true},sessionId)).result.value;
  const until=async predicate=>{const deadline=Date.now()+10000;while(Date.now()<deadline){if(await predicate())return;await new Promise(resolve=>setTimeout(resolve,30));}throw Error('Unload scenario timeout');};
  await until(()=>evaluate('!!document.querySelector(".titlebar")'));
  const click=async selector=>{const point=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point},sessionId);await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point},sessionId);};
  await click('canvas');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'A',code:'KeyA',text:'A'},sessionId);
  const before=await evaluate('document.querySelector("canvas").toDataURL()');
  const cancelClose=async()=>{const start=events.length;const closing=send('Page.close',{},sessionId);await until(()=>events.slice(start).some(e=>e.method==='Page.javascriptDialogOpening'&&e.params.type==='beforeunload'));await send('Page.handleJavaScriptDialog',{accept:false},sessionId);await closing;};
  await cancelClose();if(await evaluate('document.querySelector("canvas").toDataURL()')!==before)throw Error('Cancel lost editor contents');console.log('PASS: Dirty tab close prompts; cancel preserves edits');
  await send('Runtime.evaluate',{expression:'window.showSaveFilePicker=async()=>({name:"project.telefun.json",createWritable:async()=>({write:async()=>{},close:async()=>{}})})'},sessionId);
  await click('.menu:first-child summary');await click('[data-command=save]');await until(async()=>!(await evaluate('document.querySelector(".titlebar").textContent.includes("*")')));
  await click('canvas');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'B',code:'KeyB',text:'B'},sessionId);await cancelClose();console.log('PASS: New changes after saving restore close confirmation');
  await send('Runtime.evaluate',{expression:'document.querySelector("[data-command=undo]").click()'},sessionId);await until(async()=>!(await evaluate('document.querySelector(".titlebar").textContent.includes("*")')));
  const start=events.length;await send('Page.close',{},sessionId);await until(async()=>!(await send('Target.getTargets')).targetInfos.some(t=>t.targetId===targetId));if(events.slice(start).some(e=>e.method==='Page.javascriptDialogOpening'))throw Error('Clean tab prompted');console.log('PASS: Undo to saved state permits closing without confirmation');
  const reopen=async()=>{
   targetId=(await send('Target.createTarget',{url:`http://127.0.0.1:${port}/studio/`})).targetId;
   sessionId=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId;
   await send('Runtime.enable',{},sessionId);await send('Page.enable',{},sessionId);
   await until(()=>evaluate('!!document.querySelector("dialog[open]")'));
   await send('Runtime.evaluate',{expression:'document.querySelector("dialog form").requestSubmit()'},sessionId);
   await until(()=>evaluate('!!document.querySelector(".titlebar")'));
  };
  await reopen();await click('canvas');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'C',code:'KeyC',text:'C'},sessionId);
  await send('Runtime.evaluate',{expression:'document.querySelector("[data-command=channel]").click()'},sessionId);await until(()=>evaluate('!!document.querySelector("dialog[open]")'));
  await send('Runtime.evaluate',{expression:'document.querySelector("dialog [name=title]").value="Backup after leaving";document.querySelector("dialog form").requestSubmit()'},sessionId);
  await until(()=>evaluate('document.querySelector(".titlebar").textContent.includes("Backup after leaving")'));
  const leaving=send('Page.close',{},sessionId),at=events.length;
  await until(()=>events.slice(at).some(e=>e.method==='Page.javascriptDialogOpening'&&e.params.type==='beforeunload'));
  await send('Page.handleJavaScriptDialog',{accept:true},sessionId);await leaving;
  await until(async()=>!(await send('Target.getTargets')).targetInfos.some(t=>t.targetId===targetId));
  await reopen();if(!await evaluate('document.querySelector(".titlebar").textContent.includes("Backup after leaving")&&document.title.endsWith("*")'))throw Error('Confirmed leaving lost dirty backup');
  console.log('PASS: Confirmed leaving preserves IndexedDB backup; reopening offers and restores unsaved work');
  await send('Browser.close');
 }else{
 const deadline=Date.now()+25000;let result;
 do{const evaluation=await send('Runtime.evaluate',{expression:'document.documentElement.dataset.result',returnByValue:true},sessionId);result=evaluation.result.value;if(result)break;if(suite==='stage4'){const gesture=await send('Runtime.evaluate',{expression:'!!document.querySelector("#native-audio-test")',returnByValue:true},sessionId);if(gesture.result.value){const point=(await send('Runtime.evaluate',{expression:'(()=>{const r=document.querySelector("#native-audio-test").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()',returnByValue:true},sessionId)).result.value;await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point},sessionId);await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point},sessionId);}}await new Promise(resolve=>setTimeout(resolve,100));}while(Date.now()<deadline);
 dom=(await send('Runtime.evaluate',{expression:'document.documentElement.outerHTML',returnByValue:true},sessionId)).result.value;
 if(downloadPath&&result==='pass'){
  let files=[];const until=Date.now()+5000;do{files=(await readdir(downloadPath)).filter(name=>name.endsWith('.telefun.json'));if(files.length)break;await new Promise(resolve=>setTimeout(resolve,50));}while(Date.now()<until);
  if(!files.length)throw Error('Native project download did not complete');const project=JSON.parse(await readFile(resolve(downloadPath,files[0]),'utf8'));if(project.projectVersion!==1||!project.resources.length)throw Error('Native download lost project resources');console.log('PASS: Native downloaded project file preserves embedded resources');
 }
 const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true},sessionId);await writeFile(`test-results/${artifact}.png`,Buffer.from(shot.data,'base64'));
 await send('Browser.close');
 await writeFile(`test-results/${artifact}.html`,dom);await writeFile(`test-results/${artifact}.log`,stderr);
 const match=dom.match(/<pre id="result">([\s\S]*?)<\/pre>/);
 console.log(match?.[1]??'Missing browser results');
 if(!dom.includes('data-result="pass"')) throw Error('Browser tests failed');
 }
}finally{socket?.close();child?.kill();server.close();}
