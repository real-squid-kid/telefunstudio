import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {exportPackage} from '../src/studio/export.js';
import {defaultHotspots} from '../src/engine/themes.js';
import {crc32} from '../src/studio/zip.js';
import {deflateSync} from 'node:zlib';
const schema=JSON.parse(await readFile('src/engine/channel.schema.json','utf8')),channel=JSON.parse(await readFile('examples/demo/channel.json','utf8'));
channel.appearance.fontId='roboto-mono';channel.channel.showClock=false;channel.channel.showDate=false;channel.broadcast.refresh.seconds=10;const bytes=await readFile('tests/fixtures/silence.mp3'),sha256=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');channel.audio.tracks=['localmusic'];channel.assets.push({id:'localmusic',kind:'audio',path:'assets/local/test.mp3',mime:'audio/mpeg',sha256});
const project={projectVersion:1,channel,templates:[],resources:[{id:'localmusic',data:bytes.toString('base64')}]},components=JSON.parse(await readFile('dist/studio/export_components.json','utf8'));
if(process.argv[2]==='local'){
 const chunk=(type,data)=>{const head=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);head.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc32(Buffer.concat([head,data])),out.length-4);return out;},ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(1);ihdr.writeUInt32BE(1,4);ihdr[8]=8;ihdr[9]=6;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(Buffer.from([0,180,180,180,255]))),chunk('IEND',Buffer.alloc(0))]);
 for(const [id,kind,mime,data,ext]of [['localimage','image','image/png',png,'png'],['localfont','font','font/ttf',await readFile('public/fonts/roboto-mono/RobotoMono.ttf'),'ttf']]){channel.assets.push({id,kind,mime,path:`assets/local/${id}.${ext}`,sha256:Buffer.from(await crypto.subtle.digest('SHA-256',data)).toString('hex')});project.resources.push({id,data:data.toString('base64')});}
 channel.themes=[{id:'localtv',name:'Local test',tvImage:'localimage',remoteImage:'localimage',tvWidth:1,tvHeight:1,remoteWidth:1,remoteHeight:1,screenRect:{x:.1,y:.1,width:.8,height:.6},powerIndicator:{x:.9,y:.9,width:.03,height:.03},hotspots:defaultHotspots(),layout:'side'}];channel.appearance.themeId='localtv';channel.appearance.fontId='localfont';channel.audio.enabled=true;
}
await mkdir('test-results',{recursive:true});
for(const mode of ['viewer','showcase']){components[mode]=components[mode].filter(([p])=>!p.endsWith('teletext_regular.ttf')&&!p.endsWith('teletext_doublesize.ttf'));const packet=await exportPackage(project,schema,mode,components);await writeFile(`test-results/${mode}-export.zip`,packet.data);execFileSync('powershell',['-NoProfile','-Command',`Expand-Archive -LiteralPath 'test-results/${mode}-export.zip' -DestinationPath 'dist/test-packages/licensed/${mode}' -Force`],{windowsHide:true});}
