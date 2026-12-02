import test from 'node:test';
import assert from 'node:assert/strict';
import {fitVariable,resolveFastext,composeHeader,flashPhase} from '../src/engine/composition.js';
test('Fastext inherits each slot, with explicit disable',()=>{
 const defaults=[0,1,2,3].map(i=>({label:String(i),target:'@index'}));
 const page={fastext:[null,{enabled:false},null,null]};
 const sub={fastext:[null,null,{label:'TEST',target:'@next'},null]};
 assert.deepEqual(resolveFastext({defaultFastext:defaults},page,sub),[defaults[0],{enabled:false},sub.fastext[2],defaults[3]]);
});
test('variables fill, align and report overflow in code points',()=>{
 assert.deepEqual(fitVariable('123',2),{text:'12',overflow:true});
 assert.deepEqual(fitVariable('Я',3,'right','0'),{text:'00Я',overflow:false});
 assert.equal(fitVariable('A',4,'center').text,' A  ');
 assert.equal(fitVariable('😀',1).overflow,false);
});
test('header reserves number, date and clock and reports overflow',()=>{
 const result=composeHeader({header:'X'.repeat(80),indexPage:'100',revealHint:'?'},{},{number:'899',clock:'23:59:59',date:'02.12.26',concealed:true});
 assert.equal(Array.from(result.text).length,40);assert.ok(result.text.startsWith('899 '));assert.ok(result.text.endsWith('02.12.26 23:59:59'));assert.ok(result.overflow);
 assert.ok(result.text.includes('?'));
 const short=composeHeader({header:'TEST',indexPage:'100',revealHint:'?'},{},{concealed:true,night:true,suffix:' NITE'});
 assert.ok(short.text.includes('TEST? NITE'));
});
test('flash phase uses injected time and accessible steady state',()=>{
 for(const [t,v] of [[0,true],[999,true],[1000,false],[1499,false],[1500,true]])assert.equal(flashPhase(t),v);
 assert.ok(flashPhase(1200,true));
});
