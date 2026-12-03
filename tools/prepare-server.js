import {spawnSync} from 'node:child_process';
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {workspace,resetGenerated,sha256,walkFiles} from './release-files.js';

const build=spawnSync(process.execPath,['tools/build.js'],{cwd:workspace,stdio:'inherit',windowsHide:true});
if(build.error)throw build.error;if(build.status!==0)throw Error(`Local build failed: ${build.status}`);
for(const name of ['teletext_regular.ttf','teletext_doublesize.ttf'])await readFile(resolve(workspace,'public/fonts/teletext',name));
const target=await resetGenerated('server/telefunstudio','server/telefunstudio');
await mkdir(target,{recursive:true});await cp(resolve(workspace,'dist/studio'),target,{recursive:true});
for(const name of ['LICENSE','THIRD_PARTY_NOTICES.txt','THIRD_PARTY_LICENSES.txt'])await cp(resolve(workspace,name),resolve(target,name));
const files=[];
for(const path of await walkFiles(target)){const bytes=await readFile(resolve(target,path));files.push({path:'telefunstudio/'+path,bytes:bytes.length,sha256:sha256(bytes)});}
const report=resolve(workspace,'.work/release-prep');await mkdir(report,{recursive:true});
await writeFile(resolve(report,'server-manifest.json'),JSON.stringify({url:'https://p.guau.ru/telefunstudio/',fontPolicy:'Google Fonts plus owner-supplied Teletext/Double; the latter license remains unverified',files},null,2));
console.log(`Web upload: server/telefunstudio/; ${files.length} static files. Upload this directory as /telefunstudio/. No upload performed.`);
