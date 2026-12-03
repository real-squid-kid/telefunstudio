import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {lstat,readdir,readFile,rm} from 'node:fs/promises';
import {dirname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const workspace=dirname(dirname(fileURLToPath(import.meta.url)));
export const googleFontHash='66a80e79d17e4c7cabd162e2916578a4cc08fd19eef6e2a643305eae9c567b2b';
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const roots=['src','public','tools','examples'];
const rootFiles=['.gitignore','.gitattributes','package.json','README.md','LICENSE','THIRD_PARTY_NOTICES.txt','THIRD_PARTY_LICENSES.txt'];
const localHelpers=new Set(['tools/browser-test.js','tools/prepare-export-tests.js','tools/release-test.py','tools/test-requirements.txt','tools/soak.js']);

export function isPublicSource(path){
 if(rootFiles.includes(path))return true;
 if(!roots.includes(path.split('/')[0])||localHelpers.has(path))return false;
 if(/(^|\/)(?:tests|docs|reference|server|release|dist|test-results|node_modules|__pycache__|\.agents|\.codex|\.claude|\.cursor|\.work)(\/|$)/i.test(path))return false;
 if(/\.(?:md|pyc|log|tmp|bak|swp)$/i.test(path)||/(^|\/)AGENTS(?:\.|$)/i.test(path))return false;
 if(/\.(?:ttf|otf|ttc|woff2?|eot)$/i.test(path))return path==='public/fonts/roboto-mono/RobotoMono.ttf';
 return true;
}

export async function walkFiles(root,prefix=''){
 const paths=[];
 for(const entry of (await readdir(root,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  if(entry.isSymbolicLink())throw Error(`Symbolic link is not a release file: ${prefix+entry.name}`);
  if(entry.isDirectory())paths.push(...await walkFiles(resolve(root,entry.name),prefix+entry.name+'/'));
  else if(entry.isFile())paths.push(prefix+entry.name);
 }
 return paths;
}

export async function publicSourceFiles(){
 let paths;
 if(existsSync(resolve(workspace,'.git'))){
  paths=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:workspace,encoding:'utf8'}).split('\0').filter(Boolean);
 }else{
  paths=[...rootFiles];for(const root of roots)if(existsSync(resolve(workspace,root)))paths.push(...await walkFiles(resolve(workspace,root),root+'/'));
 }
 const files=[];
 for(const path of [...new Set(paths)].filter(isPublicSource).sort()){
  const file=resolve(workspace,path);if(!existsSync(file))continue;
  const info=await lstat(file);if(!info.isFile()||info.isSymbolicLink())throw Error(`Expected a regular release file: ${path}`);
  const bytes=await readFile(file);auditPublicFile(path,bytes);files.push({path,bytes});
 }
 for(const required of rootFiles)if(!files.some(f=>f.path===required))throw Error(`Public source is incomplete: ${required}`);
 return files;
}

export function auditPublicFile(path,bytes){
 const data=Buffer.from(bytes),signature=data.subarray(0,4).toString('hex');
 const isFont=/\.(?:ttf|otf|ttc|woff2?|eot)$/i.test(path)||['00010000','4f54544f','74746366','774f4646','774f4632'].includes(signature);
 if(isFont&&sha256(data)!==googleFontHash)throw Error(`Unapproved font in public source: ${path}`);
 if(/\.(?:html|css|js|json)$/i.test(path)){
  const text=data.toString('utf8');
  for(const match of text.matchAll(/data:(?:font\/[^;,]+|application\/(?:x-font-ttf|font-woff));base64,([A-Za-z0-9+/=]+)/g)){
   const font=Buffer.from(match[1],'base64');
   // Short synthetic byte sequences in encoder tests are not font programs.
   if(font.length>=12&&sha256(font)!==googleFontHash)throw Error(`Unapproved embedded font: ${path}`);
  }
 }
}

// Every recursive removal is confined to an explicit generated directory.
export async function resetGenerated(path,expected){
 const target=resolve(workspace,path),allowed=resolve(workspace,expected);
 if(target!==allowed||!target.startsWith(workspace+sep)||target===workspace)throw Error('Unsafe generated output path');
 if(existsSync(target)){const info=await lstat(target);if(info.isSymbolicLink()||!info.isDirectory())throw Error(`Unsafe generated output: ${target}`);}
 await rm(target,{recursive:true,force:true});
 return target;
}
