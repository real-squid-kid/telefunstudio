import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
export function serve(root = process.cwd(), port = 8765) {
  const base=resolve(root);
  const server=http.createServer(async(req,res)=>{
    try {
      const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const file=resolve(base,'.'+path+(path.endsWith('/')?'index.html':''));
      if(!file.startsWith(base+sep)) throw Error('path');
      const data=await readFile(file);
      const hashes=extname(file)==='.html'?[...data.toString('utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' '):'';
      const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.ttf':'font/ttf'}[extname(file)]??'application/octet-stream';
      res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store','Content-Security-Policy':`default-src 'self'; script-src 'self' ${hashes}; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' blob: data:; media-src 'self' blob:; img-src 'self' blob: data:; object-src 'none'; base-uri 'self'`});res.end(data);
    }catch{res.writeHead(404);res.end('Not found');}
  });
  return new Promise(resolve=>server.listen(port,'127.0.0.1',()=>resolve(server)));
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 await serve(process.argv[2]??process.cwd());console.log('http://127.0.0.1:8765/tests/browser/');
}
