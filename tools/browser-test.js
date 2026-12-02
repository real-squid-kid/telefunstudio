import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {serve} from './serve.js';
await mkdir('test-results',{recursive:true});
const profile=await mkdtemp(resolve('test-results/profile-'));
const server=await serve(resolve('dist'),0);
const port=server.address().port;
const executable=process.env.TELEFUN_BROWSER??'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const suite=process.argv[2]==='viewer'?'viewer':'browser', artifact=suite==='viewer'?'viewer':'engine';
const args=['--headless','--disable-gpu','--disable-extensions','--no-first-run','--disable-background-networking',`--user-data-dir=${profile}`,'--virtual-time-budget=5000',`--screenshot=${resolve(`test-results/${artifact}.png`)}`,'--window-size=1100,1500','--dump-dom',`http://127.0.0.1:${port}/tests/${suite}/`];
let dom='',stderr='';
try {
 await new Promise((resolve,reject)=>{
  const child=spawn(executable,args,{windowsHide:true});
  const timer=setTimeout(()=>{child.kill();reject(Error('Browser timeout'));},25000);
  child.stdout.on('data',d=>dom+=d);child.stderr.on('data',d=>stderr+=d);
  child.on('error',e=>{clearTimeout(timer);reject(e);});
  child.on('exit',code=>{clearTimeout(timer);code===0?resolve():reject(Error(`Browser exit ${code}`));});
 });
 await writeFile(`test-results/${artifact}.html`,dom);await writeFile(`test-results/${artifact}.log`,stderr);
 const match=dom.match(/<pre id="result">([\s\S]*?)<\/pre>/);
 console.log(match?.[1]??'Missing browser results');
 if(!dom.includes('data-result="pass"')) throw Error('Browser tests failed');
}finally{server.close();}
