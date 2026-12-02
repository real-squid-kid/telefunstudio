import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeSlots,isNight,activeSubpages,slotArrived} from '../src/engine/broadcast.js';
import {Receiver} from '../src/engine/receiver.js';
import {validateChannel} from '../src/engine/validation.js';
const demo=JSON.parse(readFileSync(new URL('../examples/demo/channel.json',import.meta.url)));
const schema=JSON.parse(readFileSync(new URL('../src/engine/channel.schema.json',import.meta.url)));
const copy=()=>structuredClone(demo);
function setup(channel=copy(),random=()=>0.5){let mono=0,wall=Date.parse('2026-12-02T12:00:00+03:00');const receiver=new Receiver(channel,{now:()=>mono,wall:()=>wall,random});return {receiver,channel,advance(ms){mono+=ms;wall+=ms;receiver.tick();},setWall(s){wall=Date.parse(s);receiver.tick();}};}
test('neutral demonstration validates',()=>assert.deepEqual(validateChannel(copy(),schema),{errors:[],warnings:[]}));
test('B01: 29 pages at 4 slots/sec have a 7.25 second cycle',()=>{
 const c=copy();c.pages=Object.fromEntries(Array.from({length:29},(_,i)=>[String(100+i),structuredClone(c.pages['100'])]));
 const slots=makeSlots(c,false);assert.equal(slots.length,29);assert.equal(slots.length/c.broadcast.pagesPerSecond,7.25);assert.equal(new Set(slots).size,29);
 const t=setup(c);t.receiver.request('128');t.advance(7249);assert.equal(t.receiver.number,'128');assert.equal(t.receiver.pending,null);
});
test('B02: weights have exact counts and stable fair distribution',()=>{
 const c=copy();c.pages={'100':c.pages['100'],'110':c.pages['110'],'200':c.pages['200']};[1,2,3].forEach((w,i)=>c.pages[['100','110','200'][i]].weight=w);
 const slots=makeSlots(c,false);assert.deepEqual(['100','110','200'].map(n=>slots.filter(s=>s===n).length),[1,2,3]);assert.deepEqual(makeSlots(c,false),slots);assert.notEqual(slots.slice(0,3).join(','),'200,200,200');
});
test('B03/B04: missing page searches indefinitely, update resolves it',()=>{
 const t=setup();t.receiver.request('555');const frame=t.receiver.frame;
 for(let i=0;i<4;i++){t.advance(t.receiver.slots.length/4*1000);assert.equal(t.receiver.pending,'555');assert.equal(t.receiver.frame,frame);}
 const updated=copy();updated.pages['555']=structuredClone(updated.pages['100']);t.receiver.replaceChannel(updated);t.advance(5000);assert.equal(t.receiver.number,'555');assert.equal(t.receiver.pending,null);
});
test('new digit input cancels prior search, expires after 3 seconds',()=>{
 const t=setup();t.receiver.request('555');t.receiver.action('1');assert.equal(t.receiver.pending,null);t.advance(3000);assert.equal(t.receiver.digits,'');
 for(const d of '110')t.receiver.action(d);assert.equal(t.receiver.pending,'110');t.advance(5000);assert.equal(t.receiver.number,'110');
});
test('B05: temporary reception damage repairs immutable content',()=>{
 const c=copy();Object.assign(c.broadcast,{errorProbability:1,repairMinMs:1200,repairMaxMs:3200});const before=structuredClone(c);const t=setup(c,()=>0);
 t.receiver.request('110');t.advance(250);assert.ok(t.receiver.elements.length<t.receiver.frame.elements.length);assert.equal(t.receiver.stats.errors,1);t.advance(1200);assert.deepEqual(t.receiver.elements,t.receiver.frame.elements);assert.deepEqual(c,before);
});
test('B06: 15 second subpages, HOLD, manual SUB and reveal reset',()=>{
 const t=setup();t.receiver.request('800');assert.equal(t.receiver.number,'800');t.receiver.request('110');t.advance(250);assert.equal(t.receiver.subId,'first');
 t.receiver.action('reveal');t.advance(15000);assert.equal(t.receiver.subId,'second');assert.equal(t.receiver.reveal,false);
 t.receiver.action('hold');t.advance(60000);assert.equal(t.receiver.subId,'second');t.receiver.action('subNext');assert.equal(t.receiver.subId,'first');
 t.receiver.action('hold');t.advance(15000);assert.equal(t.receiver.subId,'second');
 for(let i=1;i<=3;i++){t.receiver.action('size');assert.equal(t.receiver.size,i%3);}
});
test('B07: Moscow night boundaries and daytime intervals',()=>{
 const c=copy();for(const [time,night] of [['22:59:59',false],['23:00:00',true],['07:59:59',true],['08:00:00',false]])assert.equal(isNight(c,Date.parse(`2026-12-02T${time}+03:00`)),night,time);
 c.broadcast.night.enabled=false;assert.equal(isNight(c,Date.parse('2026-12-02T23:30:00+03:00')),false);
 c.broadcast.night={enabled:true,start:'12:00',end:'14:00'};assert.equal(isNight(c,Date.parse('2026-12-02T13:00:00+03:00')),true);
});
test('B08: all edition modes and ID preservation',()=>{
 const c=copy();assert.equal(activeSubpages(c.pages['700'],false).length,1);assert.equal(activeSubpages(c.pages['700'],true).length,2);
 assert.equal(activeSubpages(c.pages['710'],true)[0].id,'night');assert.equal(activeSubpages(c.pages['720'],false).length,0);assert.equal(activeSubpages(c.pages['730'],true).length,0);
 const t=setup(c);t.receiver.request('700');t.advance(5000);const id=t.receiver.subId;t.setWall('2026-12-02T23:00:00+03:00');assert.equal(t.receiver.subId,id);
 t.receiver.request('710');t.advance(5000);assert.equal(t.receiver.subId,'night');t.setWall('2026-12-03T08:00:00+03:00');assert.equal(t.receiver.subId,'main');
});
test('B09: visibility and direct secret lookup',()=>{
 const t=setup();assert.ok(t.receiver.slots.includes('750'));assert.ok(!t.receiver.slots.includes('800'));
 t.receiver.request('800');assert.equal(t.receiver.number,'800');assert.equal(t.receiver.pending,null);t.receiver.action('next');assert.notEqual(t.receiver.pending,'800');
});
test('B11: TV/TEXT/power/INDEX states and disabled reserved numbers',()=>{
 const t=setup();for(const a of ['tv','power','power','text'])t.receiver.action(a);assert.equal(t.receiver.mode,'text');assert.equal(t.receiver.stats.powerOns,2);
 t.receiver.request('999');t.advance(30000);assert.equal(t.receiver.pending,'999');t.receiver.action('index');t.advance(5000);assert.equal(t.receiver.number,'100');assert.equal(t.receiver.pending,null);
});
test('B12: skipped frames find arriving slots without iterating elapsed cycles',()=>{
 const t=setup();t.receiver.request('200');t.advance(8*60*60*1000);assert.equal(t.receiver.number,'200');assert.equal(t.receiver.pending,null);
 assert.equal(slotArrived([], '100',0,100000000),false);
});
test('empty broadcast is safe and searches remain pending',()=>{
 const c=copy();Object.values(c.pages).forEach(p=>p.visibility='secret');const t=setup(c);t.receiver.request('555');t.advance(9999999);assert.equal(t.receiver.pending,'555');assert.equal(t.receiver.receiving,'');
});
test('removed current page retains last screen and starts search',()=>{
 const t=setup();t.receiver.request('110');t.advance(250);const frame=t.receiver.frame;const c=copy();delete c.pages['110'];t.receiver.replaceChannel(c);assert.equal(t.receiver.frame,frame);assert.equal(t.receiver.pending,'110');
});
test('B13: enabled local diagnostics and end-of-broadcast timer',()=>{
 const c=copy();c.specialModes.diagnostics=true;c.specialModes.endOfBroadcast.enabled=true;const t=setup(c);
 t.receiver.request('000');assert.equal(t.receiver.special,'diagnostics');assert.ok(!t.receiver.slots.includes('000'));
 t.receiver.request('999');assert.equal(t.receiver.special,'end');t.advance(14999);assert.equal(t.receiver.mode,'text');t.advance(1);assert.equal(t.receiver.mode,'tv');
 t.receiver.action('text');assert.equal(t.receiver.special,null);t.receiver.request('666');t.advance(120000);assert.equal(t.receiver.pending,'666');
});
