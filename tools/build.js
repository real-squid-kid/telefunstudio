import {cp,mkdir,readdir,readFile,writeFile,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {bundlePlayer} from './bundle-player.js';
import {standaloneHtml} from '../src/studio/standalone.js';
const release=process.argv.includes('--release'),output=release?'release/staging':'dist';
if(release){const workspace=dirname(dirname(fileURLToPath(import.meta.url))),target=resolve(output);if(target!==resolve(workspace,'release','staging')||dirname(target)!==resolve(workspace,'release'))throw Error('Release output must stay inside workspace/release/staging');await rm(target,{recursive:true,force:true});}
async function copyFonts(destination){await cp('public/fonts',destination,{recursive:true,filter:path=>!release||!/[\\/]teletext[\\/].+\.ttf$/i.test(path)});if(release)await writeFile(destination+'/teletext/font.css','/* Owner-supplied fonts are excluded from the public package. */\n');}
await mkdir(`${output}`,{recursive:true});
for(const path of (release?['src/engine']:['src/engine','public/fonts','tests/browser','tests/viewer','tests/studio','tests/stage4','tests/stage5','tests/vendor','tests/fixtures'])){if(path.startsWith('tests/')&&!existsSync(path))continue;if(path==='public/fonts')await copyFonts(`${output}/${path}`);else await cp(path,`${output}/${path}`,{recursive:true});}
await mkdir(`${output}/viewer/app`,{recursive:true});
await cp('src/engine',`${output}/viewer/engine`,{recursive:true});
await copyFonts(`${output}/viewer/assets/fonts`);
await cp('src/viewer/index.html',`${output}/viewer/index.html`);
for(const name of ['main.js','viewer.css'])await cp(`src/viewer/${name}`,`${output}/viewer/app/${name}`);
await cp('examples/demo/channel.json',`${output}/viewer/channel.json`);
for(const name of ['LICENSE','THIRD_PARTY_NOTICES.txt','THIRD_PARTY_LICENSES.txt'])await cp(name,`${output}/viewer/${name}`);
await cp('src/viewer',`${output}/src/viewer`,{recursive:true});
if(!release&&existsSync('tests/browser'))console.log(`${output}/tests/browser/index.html`);
console.log(`Viewer: ${output}/viewer/index.html`);
await mkdir(`${output}/studio/app`,{recursive:true});
await rm(`${output}/studio/app/special-dialog.js`,{force:true});
await cp('src/engine',`${output}/studio/engine`,{recursive:true});
await copyFonts(`${output}/studio/assets/fonts`);
await cp('src/studio/index.html',`${output}/studio/index.html`);
await cp('examples/demo/channel.json',`${output}/studio/demo.json`);
await cp('public/help',`${output}/studio/help`,{recursive:true});
for(const name of ['main.js','project.js','editing.js','storage.js','dialogs.js','image.js','resources.js','unsaved.js','menus.js','toolbox.js','palette.js','element-panel.js','fastext-panel.js','settings4.js','variables-dialog.js','theme-editor.js','preview.js','templates.js','studio.css','export.js','zip.js','interchange.js','standalone.js','export-worker.js','export-client.js'])await cp(`src/studio/${name}`,`${output}/studio/app/${name}`);
await mkdir(`${output}/studio/migration`,{recursive:true});
for(const name of ['legacy.js','tti.js'])await writeFile(`${output}/studio/migration/`+name,(await readFile('src/migration/'+name,'utf8')).replaceAll('../studio/','../app/'));
console.log(`Studio: ${output}/studio/index.html`);

await cp('src/viewer',`${output}/studio/viewer`,{recursive:true});
await cp('src/showcase',`${output}/studio/showcase`,{recursive:true});
await mkdir(`${output}/showcase/app`,{recursive:true});
await cp('src/engine',`${output}/showcase/engine`,{recursive:true});
await copyFonts(`${output}/showcase/assets/fonts`);
await cp('src/showcase/index.html',`${output}/showcase/index.html`);
for(const name of ['main.js','showcase.css'])await cp(`src/showcase/${name}`,`${output}/showcase/app/${name}`);
await cp('examples/demo/channel.json',`${output}/showcase/channel.json`);
for(const name of ['LICENSE','THIRD_PARTY_NOTICES.txt','THIRD_PARTY_LICENSES.txt'])await cp(name,`${output}/showcase/${name}`);
console.log(`Showcase: ${output}/showcase/index.html`);
const components={};
async function collect(root,path=''){const out=[];for(const entry of await readdir(root+'/'+path,{withFileTypes:true})){const p=path+entry.name;if(entry.isDirectory())out.push(...await collect(root,p+'/'));else if(p!=='channel.json')out.push([p,(await readFile(root+'/'+p)).toString('base64')]);}return out;}
for(const mode of ['viewer','showcase']){await writeFile(`${output}/${mode}/app/bundle.js`,await bundlePlayer(`src/${mode}/main.js`));components[mode]=await collect(`${output}/`+mode);const files=new Map(components[mode].map(([p,b])=>[p,new Uint8Array(Buffer.from(b,'base64'))]));await writeFile(`${output}/${mode}/index.html`,await standaloneHtml(files,JSON.parse(await readFile('examples/demo/channel.json','utf8')),[],JSON.parse(await readFile('src/engine/channel.schema.json','utf8'))));await cp(`${output}/`+mode,`${output}/studio/export_components/`+mode,{recursive:true});}
await writeFile(`${output}/studio/export_components.json`,JSON.stringify(components));
