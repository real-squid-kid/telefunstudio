import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {zipFiles} from '../src/studio/zip.js';
import {workspace,publicSourceFiles,resetGenerated,sha256} from './release-files.js';

const files=await publicSourceFiles(),destination=await resetGenerated('release/github','release/github');
await mkdir(destination,{recursive:true});
const archive=new Map(),manifest=[];
for(const {path,bytes}of files){
 const target=resolve(destination,path);await mkdir(dirname(target),{recursive:true});await cp(resolve(workspace,path),target);
 archive.set('telefunstudio/'+path,bytes);manifest.push({path,bytes:bytes.length,sha256:sha256(bytes)});
}
const {version}=JSON.parse(await readFile(resolve(workspace,'package.json'),'utf8'));
const zip=zipFiles(archive),name=`teleFun-source-${version}.zip`;
await writeFile(resolve(workspace,'release',name),zip);
await writeFile(resolve(workspace,'release/github-manifest.json'),JSON.stringify({version,files:manifest},null,2));
await writeFile(resolve(workspace,'release/github-SHA256SUMS.txt'),`${sha256(zip)}  ${name}\n`);
console.log(`GitHub source: release/github/; ${files.length} files; only the pinned Google Fonts file. Archive: release/${name}`);
