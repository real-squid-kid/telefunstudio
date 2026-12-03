import {cp,mkdir,readdir,readFile,writeFile} from 'node:fs/promises';
import {bundlePlayer} from './bundle-player.js';
import {standaloneHtml} from '../src/studio/standalone.js';
await mkdir('dist',{recursive:true});
for(const path of ['src/engine','public/fonts','tests/browser','tests/viewer','tests/studio','tests/stage4','tests/stage5','tests/vendor','tests/fixtures']) await cp(path,`dist/${path}`,{recursive:true});
await mkdir('dist/viewer/app',{recursive:true});
await cp('src/engine','dist/viewer/engine',{recursive:true});
await cp('public/fonts','dist/viewer/assets/fonts',{recursive:true});
await cp('src/viewer/index.html','dist/viewer/index.html');
for(const name of ['main.js','viewer.css'])await cp(`src/viewer/${name}`,`dist/viewer/app/${name}`);
await cp('examples/demo/channel.json','dist/viewer/channel.json');
for(const name of ['THIRD_PARTY_NOTICES.txt','THIRD_PARTY_LICENSES.txt'])await cp(name,`dist/viewer/${name}`);
await cp('src/viewer','dist/src/viewer',{recursive:true});
console.log('Built: dist/tests/browser/index.html');
console.log('Viewer: dist/viewer/index.html');
await mkdir('dist/studio/app',{recursive:true});
await cp('src/engine','dist/studio/engine',{recursive:true});
await cp('public/fonts','dist/studio/assets/fonts',{recursive:true});
await cp('src/studio/index.html','dist/studio/index.html');
await cp('examples/demo/channel.json','dist/studio/demo.json');
for(const name of ['main.js','project.js','editing.js','storage.js','dialogs.js','image.js','resources.js','unsaved.js','menus.js','toolbox.js','settings4.js','variables-dialog.js','theme-editor.js','preview.js','templates.js','studio.css','export.js','zip.js','interchange.js','standalone.js'])await cp(`src/studio/${name}`,`dist/studio/app/${name}`);
await mkdir('dist/studio/migration',{recursive:true});
for(const name of ['legacy.js','tti.js'])await writeFile('dist/studio/migration/'+name,(await readFile('src/migration/'+name,'utf8')).replaceAll('../studio/','../app/'));
console.log('Studio: dist/studio/index.html');

await cp('src/viewer','dist/studio/viewer',{recursive:true});
await cp('src/showcase','dist/studio/showcase',{recursive:true});
await mkdir('dist/showcase/app',{recursive:true});
await cp('src/engine','dist/showcase/engine',{recursive:true});
await cp('public/fonts','dist/showcase/assets/fonts',{recursive:true});
await cp('src/showcase/index.html','dist/showcase/index.html');
for(const name of ['main.js','showcase.css'])await cp(`src/showcase/${name}`,`dist/showcase/app/${name}`);
await cp('examples/demo/channel.json','dist/showcase/channel.json');
for(const name of ['THIRD_PARTY_NOTICES.txt','THIRD_PARTY_LICENSES.txt'])await cp(name,`dist/showcase/${name}`);
console.log('Showcase: dist/showcase/index.html');
const components={};
async function collect(root,path=''){const out=[];for(const entry of await readdir(root+'/'+path,{withFileTypes:true})){const p=path+entry.name;if(entry.isDirectory())out.push(...await collect(root,p+'/'));else if(p!=='channel.json')out.push([p,(await readFile(root+'/'+p)).toString('base64')]);}return out;}
for(const mode of ['viewer','showcase']){await writeFile(`dist/${mode}/app/bundle.js`,await bundlePlayer(`src/${mode}/main.js`));components[mode]=await collect('dist/'+mode);const files=new Map(components[mode].map(([p,b])=>[p,new Uint8Array(Buffer.from(b,'base64'))]));await writeFile(`dist/${mode}/index.html`,await standaloneHtml(files,JSON.parse(await readFile('examples/demo/channel.json','utf8')),[],JSON.parse(await readFile('src/engine/channel.schema.json','utf8'))));await cp('dist/'+mode,'dist/studio/export_components/'+mode,{recursive:true});}
await writeFile('dist/studio/export_components.json',JSON.stringify(components));
