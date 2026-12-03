import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {migrateLegacy} from '../src/migration/legacy.js';
import {readProject,ProjectSession} from '../src/studio/project.js';
import {VariableValues} from '../src/engine/variables.js';
const schema=JSON.parse(readFileSync(new URL('../src/engine/channel.schema.json',import.meta.url)));
test('legacy migration preserves text, spaces, hidden colour and stable coordinates',()=>{
 const input={'100':{title:'INDEX',source:'Example',subpages:[['@c ABC','', '@HIDE m  SECRET','@COUNT']],nightSubpages:[['NIGHT']]},'999':{title:'END',subpages:[['CLOSED']]}};
 const before=structuredClone(input),{project,report}=migrateLegacy(input,schema);
 assert.deepEqual(input,before);assert.equal(report.concealed,1);assert.equal(report.daySubpages,2);assert.equal(report.nightSubpages,1);assert.equal(report.countdowns,1);
 const p=project.channel.pages['100'];assert.equal(p.nightMode,'append');assert.ok(p.subpages[0].elements.some(e=>e.text===' SECRET'&&e.fg==='m'&&e.conceal&&e.y===5));assert.ok(project.channel.specialModes.endOfBroadcast.enabled);assert.equal(project.channel.pages['999'],undefined);
 assert.deepEqual(new ProjectSession(readProject(JSON.stringify(project),schema),schema).diagnostics.errors,[]);
});
test('legacy overflow is rejected rather than silently truncated',()=>{assert.throws(()=>migrateLegacy({'100':{title:'INDEX',subpages:[['A'.repeat(40)]]}},schema),/не помещается/);});
test('generic system variables supply migration counter and editorial footer',()=>{const v=new VariableValues();const values=v.evaluate({counter:{type:'subpage'},footer:{type:'edition',dayText:'DAY FOOTER',nightText:'NIGHT FOOTER'},event:{type:'countdown',target:'2027-03-11T17:00:00+03:00',dayLabel:' ДН. '}},{wall:Date.parse('2027-03-10T17:00:00+03:00'),timeZone:'Europe/Moscow',night:true,subpageNumber:2,subpageCount:3});assert.equal(values.counter,'2/3');assert.equal(values.footer,'NIGHT FOOTER');assert.equal(values.event,'1 ДН. 00:00');});
