import {Receiver} from '../engine/receiver.js';
import {renderPage} from '../engine/renderer.js';
import {composeHeader,resolveFastext,flashPhase} from '../engine/composition.js';
import {ChannelLoader} from '../engine/channel-loader.js';
import {VariableValues} from '../engine/variables.js';
import {AssetUrls,loadChannelFont,channelFontOptions} from '../engine/assets.js';
import {AudioPlayer} from '../engine/audio.js';
import {applyDistortion} from '../engine/themes.js';
import {bootLocalPlayer} from '../engine/local-player.js';

const keys={ArrowUp:'next',ArrowDown:'prev',ArrowLeft:'subPrev',ArrowRight:'subNext',Home:'index',h:'hold',r:'reveal',s:'size',t:'text',v:'tv',p:'power',F1:'red',F2:'green',F3:'yellow',F4:'blue'};
const labels={power:'Питание (P)',tv:'TV (V)',text:'TEXT (T)',index:'INDEX (Home)',hold:'HOLD (H)',reveal:'REVEAL (R)',size:'SIZE (S)',subPrev:'SUB− (←)',subNext:'SUB+ (→)',prev:'Страница − (↓)',next:'Страница + (↑)',red:'Красная (F1)',green:'Зелёная (F2)',yellow:'Жёлтая (F3)',blue:'Синяя (F4)'};
const colours=['red','green','yellow','blue'];

export function mountViewer(root,channel,options={}){
  const receiver=new Receiver(channel,options), values=new VariableValues(options);
  root.tabIndex=0;root.setAttribute('aria-label','Телетекст');
  root.innerHTML='<div class="viewer-layout"><section class="television" aria-label="Телевизор"><div class="screen-bezel"><canvas width="800" height="600" aria-label="Экран телетекста"></canvas></div><div class="tv-controls"><span class="indicator" aria-label="Включён"></span></div></section><section class="remote" aria-label="Пульт"><div class="remote-grid"></div><div class="colours"></div><div class="remote-grid secondary"></div></section></div><div class="status" role="status" aria-live="polite"></div>';
  const button=(action,label=action)=>{const b=document.createElement('button');b.type='button';b.dataset.action=action;b.textContent=label;b.title=labels[action]??label;b.setAttribute('aria-label',labels[action]??label);return b;};
  root.querySelector('.tv-controls').append(button('power','Питание'));
  const grid=root.querySelector('.remote-grid');for(const a of ['power','tv','text','1','2','3','4','5','6','7','8','9','prev','0','next'])grid.append(button(a,({power:'⏻',tv:'TV',text:'TEXT',prev:'P−',next:'P+'})[a]??a));
  for(const a of colours){const b=button(a,'');root.querySelector('.colours').append(b);}
  for(const [a,label]of [['index','INDEX'],['hold','HOLD'],['reveal','REVEAL'],['size','SIZE'],['subPrev','SUB−'],['subNext','SUB+']])root.querySelector('.secondary').append(button(a,label));
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const standardTV=[...root.querySelector('.television').childNodes],standardRemote=[...root.querySelector('.remote').childNodes],standardScreen=root.querySelector('.screen-bezel');
  const urls=new AssetUrls(options.resources??[],options.baseURL??globalThis.location.href);
  const audio=new AudioPlayer({random:options.random,resolve:id=>urls.get(channel,id),onStatus:message=>root.querySelector('.status').textContent=message});
  audio.allowed=true;
  let themeSignature='';
  function applyTheme(){
    const theme=channel.themes?.find(t=>t.id===channel.appearance.themeId),signature=JSON.stringify([theme??channel.appearance.themeId,channel.assets.filter(a=>a.kind==='image').map(a=>a.sha256)]);root.dataset.theme=channel.appearance.themeId;
    if(signature!==themeSignature&&!theme&&root.classList.contains('custom-theme')){root.querySelector('.television').replaceChildren(...standardTV);root.querySelector('.remote').replaceChildren(...standardRemote);standardScreen.append(canvas);root.classList.remove('custom-theme');root.querySelector('.viewer-layout').classList.remove('below');}
    if(signature!==themeSignature&&theme){
      const tv=root.querySelector('.television'),remote=root.querySelector('.remote');tv.replaceChildren();remote.replaceChildren();root.classList.add('custom-theme');root.querySelector('.viewer-layout').classList.toggle('below',theme.layout==='below');
      for(const [surface,element,id]of [['tv',tv,theme.tvImage],['remote',remote,theme.remoteImage]]){const image=document.createElement('img');image.src=urls.get(channel,id);image.alt=surface==='tv'?[theme.brand,theme.model].filter(Boolean).join(' '):'Пульт';element.append(image);}
      const screen=document.createElement('div');screen.className='screen-bezel';screen.append(canvas);tv.append(screen);
      const place=(element,rect)=>{for(const [key,value]of Object.entries({left:rect.x,top:rect.y,width:rect.width,height:rect.height}))element.style[key]=`${value*100}%`;};place(screen,theme.screenRect);
      const indicator=document.createElement('span');indicator.className='indicator';place(indicator,theme.powerIndicator??{x:0.94,y:0.9,width:0.012,height:0.016});tv.append(indicator);
      for(const h of theme.hotspots){const b=button(h.action,'');b.className='hotspot';place(b,h.rect);(h.surface==='tv'?tv:remote).append(b);}
    }
    themeSignature=signature;applyDistortion(root.querySelector('.screen-bezel'),channel.appearance.distortion);
    audio.configure({...channel.audio,assetRevision:channel.assets.filter(a=>a.kind==='audio').map(a=>a.sha256).join(',')});
  }
  applyTheme();
  const buffer=document.createElement('canvas');buffer.width=800;buffer.height=600;const drawing=buffer.getContext('2d');
  let sequence=[],sequenceAt=0,disposed=false,raf=0;
  function act(action){
    audio.allowed=true;
    const now=receiver.now();
    if(channel.specialModes?.diagnostics){
      if(action==='tv'){sequence=['tv'];sequenceAt=now;}
      else if(sequence.length && now-sequenceAt<=10000){const expected=['tv','red','green','blue','text'];if(action===expected[sequence.length])sequence.push(action);else sequence=[];if(sequence.length===5){receiver.mode='text';receiver.request('000');sequence=[];draw();return;}}
      else sequence=[];
    }
    if(colours.includes(action)){
      if(receiver.mode==='text'){
        if(receiver.special==='diagnostics'){receiver.specialIndex=colours.indexOf(action);}
        else {const slot=resolveFastext(channel.channel,receiver.page,receiver.frame)[colours.indexOf(action)];if(slot&&slot.enabled!==false){if(slot.target==='@index')receiver.action('index');else if(slot.target==='@next')receiver.action('next');else if(slot.target==='@prev')receiver.action('prev');else receiver.request(slot.target);}}
      }
    }else receiver.action(action);
    draw();
  }
  const click=e=>{const b=e.target.closest('button[data-action]');if(b&&root.contains(b))act(b.dataset.action);};
  const keyboard=e=>{if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select'))return;const action=/^\d$/.test(e.key)?e.key:keys[e.key]??keys[e.key.toLowerCase()];if(action){e.preventDefault();act(action);}};
  root.addEventListener('click',click);root.addEventListener('keydown',keyboard);
  function diagnostics(){
    const text=(x,y,text,fg='w')=>({type:'text',x,y,text,fg,bg:'k'});
    const i=receiver.specialIndex??0;
    if(i===0)return [text(0,1,'teleFun 1.0'),text(0,3,`ВКЛЮЧЕНИЯ: ${receiver.stats.powerOns}`),text(0,4,`ЗАПРОСЫ: ${receiver.stats.requests}`),text(0,5,`СЛОТЫ: ${receiver.stats.slots}`),text(0,6,`ОШИБКИ: ${receiver.stats.errors}`),text(0,7,`ВРЕМЯ: ${Math.floor((receiver.now()-receiver.started)/1000)} с`),text(0,9,`НОЧЬ: ${receiver.overrideNight===null?'АВТО':'ПРИНУДИТЕЛЬНО'}`),text(0,10,'HOLD: НОЧНОЙ РЕЖИМ')];
    if(i===1)return Array.from({length:23},(_,y)=>text(0,y+1,String(y+1).padStart(2,'0')+'+'.repeat(38)));
    if(i===2)return Object.keys({k:0,r:0,g:0,y:0,b:0,m:0,c:0,w:0}).map((fg,x)=>({type:'mosaic',x,y:2,mask:63,fg,bg:'k',height:2}));
    return channel.specialModes?.diagnosticSubpage?.elements??[text(0,1,'ТЕСТ ПОЛУТОНОВ')];
  }
  function draw(){
    receiver.tick();
    if(receiver.mode==='off'){ctx.fillStyle='#020403';ctx.fillRect(0,0,800,600);}
    else if(receiver.mode==='tv'){
      ['#fff','#ff0','#0ff','#0f0','#f0f','#f00','#00f','#000'].forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(i*100,0,100,450);});ctx.fillStyle='#222';ctx.fillRect(0,450,800,150);
    }else{
      const current=channel.channel;
      const date=new Intl.DateTimeFormat('ru-RU',{timeZone:current.timeZone,day:'2-digit',month:'2-digit',year:'2-digit'}).format(receiver.wall());
      const clock=new Intl.DateTimeFormat('ru-RU',{timeZone:current.timeZone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(receiver.wall());
      const concealed=receiver.available(receiver.number).some(s=>s.elements.some(e=>e.conceal));
      const displayedNumber=receiver.special==='diagnostics'?'000':receiver.special==='end'?'999':receiver.digits?receiver.digits.padEnd(3,'-'):(receiver.pending||receiver.number);
      const header=composeHeader(current,receiver.page??{},{number:displayedNumber,date:current.showDate?date:'',clock:current.showClock?clock:'',night:receiver.night,concealed,suffix:channel.broadcast.night.headerSuffix,searching:receiver.pending?receiver.receiving:''}).text;
      let elements=receiver.elements;
      if(receiver.special==='diagnostics')elements=diagnostics();
      if(receiver.special==='end')elements=channel.specialModes.endOfBroadcast.subpage.elements;
      const fastext=receiver.special==='diagnostics'?['СЕАНС','СЕТКА','ЦВЕТА',channel.specialModes?.diagnosticSubpage?'ТЕСТ':'ЯРКОСТЬ'].map(label=>({label})):resolveFastext(current,receiver.page,receiver.frame);
      const fontOptions=channelFontOptions(channel);
      renderPage(drawing,elements,{...fontOptions,size:receiver.size,night:receiver.night,header,fastext,reveal:receiver.reveal,flashVisible:flashPhase(receiver.now(),globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches),variables:values.evaluate(channel.variables,{wall:receiver.wall(),timeZone:current.timeZone,night:receiver.night,subpageKey:`${receiver.number}/${receiver.subId}/${receiver.subAt}`,subpageNumber:receiver.special?1:Math.max(1,receiver.available(receiver.number).findIndex(s=>s.id===receiver.subId)+1),subpageCount:receiver.special?1:(receiver.available(receiver.number).length||1)})});
      if(receiver.special==='diagnostics' && receiver.specialIndex===3 && !channel.specialModes?.diagnosticSubpage)for(let i=0;i<8;i++){const value=Math.round(i*255/7),zoom=receiver.size===0?1:25/13,offset=receiver.size===2?288:0;drawing.fillStyle=`rgb(${value},${value},${value})`;drawing.fillRect(i*100,(72-offset)*zoom,100,192*zoom);}
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(buffer,0,0);
    }
    root.querySelector('.indicator').classList.toggle('off',receiver.mode==='off');root.querySelector('.indicator').setAttribute('aria-label',receiver.mode==='off'?'Ожидание':'Включён');
    for(const a of ['hold','reveal','size'])root.querySelector(`[data-action=${a}]`).setAttribute('aria-pressed',String(a==='size'?receiver.size!==0:receiver[a]));
    root.dataset.mode=receiver.mode;root.dataset.page=receiver.number;root.dataset.pending=receiver.pending??'';
    audio.setActive(receiver.mode==='text');
  }
  function loop(){if(disposed)return;draw();raf=requestAnimationFrame(loop);}
  if(options.animate!==false)loop();else draw();
  return {receiver,audio,draw,action:act,replace(next,{resources}={}){if(resources)urls.update(resources);channel=next;receiver.replaceChannel(next);applyTheme();draw();},destroy(){disposed=true;cancelAnimationFrame(raf);audio.dispose();urls.dispose();root.removeEventListener('click',click);root.removeEventListener('keydown',keyboard);}};
}

async function boot(root){
  if(await bootLocalPlayer(root,mountViewer))return;
  root.textContent='Загрузка канала…';
  try{
    const schema=await (await fetch('./engine/channel.schema.json')).json();let viewer;
    const loader=new ChannelLoader({url:new URL('./channel.json',location.href).href,schema,onChannel:async channel=>{const urls=new AssetUrls();try{await loadChannelFont(channel,urls);}finally{urls.dispose();}if(viewer)viewer.replace(channel);else viewer=mountViewer(root,channel);},onSuccess:()=>{root.querySelector('.status').textContent='';},onError:message=>{const status=root.querySelector('.status');if(status)status.textContent=message;else root.textContent=message;}});
    await Promise.allSettled(['24px "teleFun Teletext"','48px "teleFun Teletext Double"','18px "teleFun Roboto Mono"'].map(font=>document.fonts.load(font)));await loader.poll(performance.now(),true);
    const timer=setInterval(()=>loader.poll(performance.now()),1000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
  }catch{root.textContent='Не удалось загрузить канал';}
}
const root=document.querySelector('[data-viewer]');if(root)boot(root);
