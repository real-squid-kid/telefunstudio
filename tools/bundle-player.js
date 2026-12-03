import {readFile} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {Script} from 'node:vm';
// Build-only packer for the named, static imports used by our player sources.
// Reject new syntax instead of silently emitting an incomplete package.
export async function bundlePlayer(entry){const modules=new Map(),output=[];
 async function visit(file){file=resolve(file);if(modules.has(file))return modules.get(file);const id=`__module${modules.size}`;modules.set(file,id);let source=await readFile(file,'utf8');const imports=[...source.matchAll(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?\s*$/gm)];for(const match of imports){const dependency=await visit(resolve(dirname(file),match[2]));source=source.replace(match[0],`const {${match[1].replace(/\bas\b/g,':')}}=${dependency};`);}
 const exports=[];source=source.replace(/^export\s+(?=(?:async\s+)?(?:function|class|const|let)\s+([A-Za-z_$][\w$]*))/gm,(_,name)=>{exports.push(name);return '';});source=source.replace(/^export\s*\{([^}]+)\};?\s*$/gm,(_,names)=>{exports.push(...names.split(',').map(s=>s.trim()));return '';});if(/^\s*(?:import|export)\s/m.test(source)||source.includes('import.meta'))throw Error(`Unsupported bundle syntax: ${relative('.',file)}`);output.push(`const ${id}=(()=>{\n${source}\nreturn {${exports.join(',')}};\n})();`);return id;
 }await visit(entry);const result=`(()=>{\n'use strict';\n${output.join('\n')}\n})();`;new Script(result);return result;
}
