import {cp,mkdir} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const path of ['src/engine','public/fonts','tests/browser','tests/fixtures']) await cp(path,`dist/${path}`,{recursive:true});
console.log('Built: dist/tests/browser/index.html');
