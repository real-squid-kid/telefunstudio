import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateChannel, parseChannel } from '../src/engine/validation.js';
const schema = JSON.parse(readFileSync(new URL('../src/engine/channel.schema.json', import.meta.url)));
const fixture = JSON.parse(readFileSync(new URL('./fixtures/channel.json', import.meta.url)));
const copy = () => structuredClone(fixture);
test('fixture conforms to schema and semantic rules', () => assert.deepEqual(validateChannel(copy(), schema), {errors: [], warnings: []}));
test('overflow fixture blocks export',()=>{
 const invalid=JSON.parse(readFileSync(new URL('./fixtures/invalid-overflow.json',import.meta.url)));
 assert.ok(validateChannel(invalid,schema).errors.some(e=>e.includes('границ')));
});
test('invalid channels do not pass validation', () => {
  for (const change of [
    c => { c.schemaVersion = 2; },
    c => { c.broadcast.pagesPerSecond = 0; },
    c => { c.broadcast.night.end = c.broadcast.night.start; },
    c => { c.pages['100'].visibility = 'secret'; },
    c => { c.pages['100'].subpages[0].elements[0].y = 24; },
    c => { c.assets.push({id:'a',kind:'font',path:'../x',mime:'font/ttf',sha256:'a'.repeat(64)}); },
    c => { c.pages['100'].subpages[0].elements.push({type:'variable',x:0,y:4,name:'missing',width:4,fg:'w',bg:'k'}); }
  ]) { const input = copy(); change(input); assert.ok(validateChannel(input, schema).errors.length); }
});
test('missing fastext destination is a warning', () => {
  const c = copy(); c.channel.defaultFastext[0].target = '101';
  const result = validateChannel(c, schema); assert.equal(result.errors.length, 0); assert.equal(result.warnings.length, 1);
});
test('malformed, incomplete and unknown data are rejected without throwing',()=>{
 for(const value of [null, [], 1, {}, {schemaVersion:999}, {...copy(),unknown:true}])assert.ok(validateChannel(value,schema).errors.length);
 assert.equal(parseChannel('{',schema).channel,null);
 assert.ok(parseChannel(JSON.stringify(copy()),schema).channel);
});
test('semantic constraints and unsafe paths reject bad content',()=>{
 const mutations=[
  c=>{c.pages['999']=structuredClone(c.pages['100']);},
  c=>{c.pages['100'].subpages.push(structuredClone(c.pages['100'].subpages[0]));},
  c=>{c.pages['100'].nightMode='append';},
  c=>{c.channel.timeZone='invalid';},
  c=>{c.broadcast.repairMinMs=5000;},
  c=>{c.pages['100'].subpages[0].elements[0].text='e\u0301';},
  c=>{c.pages['100'].subpages[0].elements[0].text='A\tB';},
  c=>{c.variables.test={type:'randomInteger',min:5,max:1};},
  c=>{c.variables.test={type:'randomText',values:[]};},
  c=>{c.variables.test={type:'countdown',target:'2027-01-01',format:'days-hours-minutes'};},
  c=>{c.audio.tracks=['missing'];},
  c=>{c.appearance.fontId='missing';}
 ];
 for(const change of mutations){const c=copy();change(c);const before=structuredClone(c);assert.ok(validateChannel(c,schema).errors.length);assert.deepEqual(c,before);}
 for(const path of ['../x','/x','C:/x','https://x','a\\b','a/%2e%2e/x','a//x','./x','a?x']){const c=copy();c.assets=[{id:'a',kind:'font',path,mime:'font/ttf',sha256:'a'.repeat(64)}];assert.ok(validateChannel(c,schema).errors.length,path);}
});
