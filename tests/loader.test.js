import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ChannelLoader} from '../src/engine/channel-loader.js';
import {VariableValues} from '../src/engine/variables.js';
const schema=JSON.parse(readFileSync(new URL('../src/engine/channel.schema.json',import.meta.url)));
const demo=JSON.parse(readFileSync(new URL('../examples/demo/channel.json',import.meta.url)));
test('refresh is atomic: invalid JSON/HTTP/assets retain last valid channel',async()=>{
 let current=structuredClone(demo),mode='valid',applied=[],errors=[],calls=0;
 const loader=new ChannelLoader({url:'http://localhost/sub/channel.json',schema,onChannel:c=>applied.push(c),onError:e=>errors.push(e),fetch:async url=>{
  calls++;if(mode==='http')return new Response('',{status:500});
  if(url.endsWith('.ttf'))return new Response('',{status:404});
  return new Response(mode==='syntax'?'{':JSON.stringify(current));
 }});
 assert.equal(await loader.poll(0),true);assert.equal(applied.length,1);
 assert.equal(await loader.poll(59999),false);assert.equal(calls,1);
 mode='syntax';assert.equal(await loader.poll(60000),false);assert.equal(loader.last.channel.title,demo.channel.title);
 mode='http';assert.equal(await loader.poll(120000),false);
 mode='valid';current.assets=[{id:'x',kind:'font',path:'x.ttf',mime:'font/ttf',sha256:'0'.repeat(64)}];assert.equal(await loader.poll(180000),false);assert.equal(applied.length,1);
 current=structuredClone(demo);current.channel.title='Updated';assert.equal(await loader.poll(240000),true);assert.equal(applied.length,2);assert.equal(loader.last.channel.title,'Updated');assert.equal(errors.length,3);
});
test('refresh checks checksums and safe relative resource resolution',async()=>{
 const c=structuredClone(demo),bytes=new TextEncoder().encode('font');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 c.assets=[{id:'font',kind:'font',path:'assets/a.ttf',mime:'font/ttf',sha256:hash}];let wrong=false,urls=[];
 const loader=new ChannelLoader({url:'http://localhost/sub/channel.json',schema,fetch:async url=>{urls.push(url);return new Response(url.endsWith('channel.json')?JSON.stringify(c):(wrong?'bad':bytes));}});
 assert.equal(await loader.poll(0),true);assert.ok(urls.includes('http://localhost/sub/assets/a.ttf'));wrong=true;assert.equal(await loader.poll(60000),false);assert.equal(loader.last.assets[0].sha256,hash);
});
test('overlapping polls do not issue overlapping requests',async()=>{
 let release;let count=0;const loader=new ChannelLoader({url:'http://localhost/channel.json',schema,fetch:()=>{count++;return new Promise(resolve=>release=()=>resolve(new Response(JSON.stringify(demo))));}});
 const first=loader.poll(0);assert.equal(await loader.poll(1,true),false);release();await first;assert.equal(count,1);
});
test('variable values use injected time/random and stable refresh buckets',()=>{
 let calls=0;const values=new VariableValues({random:()=>{calls++;return 0.5;}});
 const defs={r:{type:'randomInteger',min:1,max:10},text:{type:'randomText',values:['A','B'],intervalSeconds:2},date:{type:'date'},time:{type:'time',format:'HH:mm:ss'},end:{type:'countdown',target:'2026-12-03T12:00:00+03:00'}};
 const context={wall:Date.parse('2026-12-02T12:00:00+03:00'),timeZone:'Europe/Moscow',night:false,subpageKey:'100/main/0'};
 const first=values.evaluate(defs,context);assert.equal(first.r,6);assert.equal(first.text,'B');assert.equal(first.time,'12:00:00');assert.equal(first.end,'1 00:00');values.evaluate(defs,context);assert.equal(calls,2);
 values.evaluate(defs,{...context,wall:context.wall+2000});assert.equal(calls,3);values.evaluate(defs,{...context,subpageKey:'110/main/0'});assert.equal(calls,5);
});
