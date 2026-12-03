import {readProject,ProjectSession} from '../../src/studio/project.js';
import {mountStudio} from '../../src/studio/main.js';
const results=[];const assert=(ok,message)=>{if(!ok)throw Error(message);};
try{
 const [text,schema,source]=await Promise.all([fetch('../../reference/pages_new.json').then(r=>r.text()),fetch('../../src/engine/channel.schema.json').then(r=>r.json()),fetch('../../reference/ufc2-0.6/pages.json').then(r=>r.json())]);
 const project=readProject(text,schema);assert(!new ProjectSession(project,schema).diagnostics.errors.length,'project validation');results.push('PASS: Migrated project opens in Studio without blocking errors');
 assert(Object.keys(project.channel.pages).length===29,'pages');assert(Object.values(project.channel.pages).flatMap(p=>[...p.subpages,...p.nightSubpages]).flatMap(s=>s.elements).filter(e=>e.conceal).length===48,'conceal count');results.push('PASS: 29 broadcasting pages and 48 concealed lines retained');
 await Promise.all(['24px "teleFun Teletext"','48px "teleFun Teletext Double"'].map(f=>document.fonts.load(f)));
 const ui=mountStudio(document.querySelector('#editor'),project,schema,{confirm:async()=>true,wall:()=>Date.parse('2026-12-02T09:00:00Z')});ui.selectPage('110');await ui.command('view');
 const iframe=document.querySelector('iframe');await new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(iframe.contentDocument?.querySelector('canvas')&&iframe.contentDocument.querySelector('#status')?.textContent?.includes('100')){clearInterval(timer);resolve();}else if(++n>200){clearInterval(timer);reject(Error('prototype timeout'));}},20);});
 results.push('PASS: Original prototype and migrated renderer run in real browser');
 const end=project.channel.specialModes.endOfBroadcast.subpage;source['999'].subpages[0].forEach((line,i)=>{const expected=line.replace(/^@HIDE [krgybmcw] |^@[krgybmcw] /u,'');assert((end.elements.find(e=>e.y===i+3)?.text??'')===expected,'end text');});assert(project.channel.pages['666'].visibility===source['666'].visibility,'static 666');results.push('PASS: P999 original closing text retained; P666 remains static');
}catch(error){results.push(`FAIL: ${error.message}`);}
document.querySelector('#result').textContent=results.join('\n');document.documentElement.dataset.result=results.every(s=>s.startsWith('PASS:'))?'pass':'fail';
