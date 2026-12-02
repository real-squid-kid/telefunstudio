import {isNight,activeSubpages,makeSlots,slotArrived} from './broadcast.js';

export class Receiver {
  constructor(channel,{now=()=>performance.now(),wall=()=>Date.now(),random=Math.random}={}) {
    this.now=now;this.wall=wall;this.random=random;this.channel=channel;
    this.mode='text';this.number=channel.channel.indexPage;this.pending=null;this.reveal=false;this.hold=false;this.size=0;this.digits='';this.digitAt=0;
    this.started=now();this.stats={powerOns:1,requests:0,slots:0,errors:0};this.special=null;this.overrideNight=null;
    this.night=this.nightNow();this.slots=makeSlots(channel,this.night);this.epoch=now();this.checked=0;this.statsSlot=0;this.subAt=now();this.subId=null;this.damageUntil=0;this.damageIndex=-1;
    this.accept(this.number,false);
  }
  nightNow(){return this.overrideNight??isNight(this.channel,this.wall());}
  slot(){return Math.floor(Math.max(0,this.now()-this.epoch)*this.channel.broadcast.pagesPerSecond/1000);}
  available(number){return activeSubpages(this.channel.pages[number],this.night);}
  rebuild(){this.slots=makeSlots(this.channel,this.night);this.epoch=this.now();this.checked=-1;this.statsSlot=0;}
  accept(number,damage=true){
    const subs=this.available(number);if(!subs.length)return;
    this.number=number;this.subId=subs[0].id;this.frame=subs[0];this.page=this.channel.pages[number];this.pending=null;this.subAt=this.now();this.reveal=false;this.damageUntil=0;
    if(damage && this.channel.broadcast.errorProbability>0 && this.random()<this.channel.broadcast.errorProbability){
      const b=this.channel.broadcast;this.damageUntil=this.now()+b.repairMinMs+this.random()*(b.repairMaxMs-b.repairMinMs);this.damageIndex=Math.floor(this.random()*Math.max(1,this.frame.elements.length));this.stats.errors++;
    }
  }
  request(number){
    this.stats.requests++;this.digits='';this.reveal=false;this.special=null;
    if(number==='000' && this.channel.specialModes?.diagnostics){this.pending=null;this.special='diagnostics';this.specialIndex=0;return;}
    if(number==='999' && this.channel.specialModes?.endOfBroadcast?.enabled){this.pending=null;this.special='end';this.specialAt=this.now();return;}
    this.pending=number;this.checked=this.slot();
    if(this.channel.pages[number]?.visibility==='secret' && this.available(number).length)this.accept(number);
  }
  tick(){
    const now=this.now();if(this.digits && now-this.digitAt>=3000)this.digits='';
    const night=this.nightNow();
    if(night!==this.night){this.night=night;this.rebuild();this.reconcile();}
    const slot=this.slot();this.stats.slots+=Math.max(0,slot-this.statsSlot);this.statsSlot=slot;
    if(this.mode==='text' && this.pending && this.channel.pages[this.pending]?.visibility==='secret' && this.available(this.pending).length)this.accept(this.pending);
    if(this.mode==='text' && this.pending && slotArrived(this.slots,this.pending,this.checked,slot))this.accept(this.pending);
    this.checked=slot;
    if(this.special==='end' && now-this.specialAt>=this.channel.specialModes.endOfBroadcast.seconds*1000){this.special=null;this.mode='tv';}
    if(this.mode!=='text' || this.special || this.pending || this.hold)return;
    const subs=this.available(this.number);if(!subs.length)return;
    let index=Math.max(0,subs.findIndex(s=>s.id===this.subId));
    const duration=s=>(s.seconds??this.channel.broadcast.subpageSeconds)*1000;
    const total=subs.reduce((n,s)=>n+duration(s),0);
    if(now-this.subAt>=total)this.subAt+=Math.floor((now-this.subAt)/total)*total;
    while(now-this.subAt>=duration(subs[index])){this.subAt+=duration(subs[index]);index=(index+1)%subs.length;}
    if(this.subId!==subs[index].id){this.subId=subs[index].id;this.frame=subs[index];this.reveal=false;this.damageUntil=0;}
  }
  reconcile(){
    const subs=this.available(this.number);
    if(!subs.length){if(!this.pending)this.request(this.number);return;}
    const keep=subs.find(s=>s.id===this.subId)??subs[0];
    if(keep.id!==this.subId)this.subAt=this.now();
    this.subId=keep.id;this.frame=keep;this.page=this.channel.pages[this.number];
  }
  replaceChannel(channel){this.channel=channel;this.night=this.nightNow();this.rebuild();this.reconcile();}
  sub(delta){
    if(this.special==='diagnostics'){this.specialIndex=((this.specialIndex??0)+delta+4)%4;return;}
    const subs=this.available(this.number);if(!subs.length)return;
    const index=Math.max(0,subs.findIndex(s=>s.id===this.subId));
    this.frame=subs[(index+delta+subs.length)%subs.length];this.subId=this.frame.id;this.subAt=this.now();this.reveal=false;this.damageUntil=0;
  }
  navigate(delta){
    const numbers=[...new Set(this.slots)].sort();if(!numbers.length)return;
    const target=this.pending??this.number;let index=numbers.indexOf(target);
    if(index<0){const next=numbers.findIndex(n=>n>target);index=delta>0?(next<0?0:next):(next<0?numbers.length-1:(next-1+numbers.length)%numbers.length);this.request(numbers[index]);return;}
    this.request(numbers[(index+delta+numbers.length)%numbers.length]);
  }
  action(action){
    if(action==='power'){this.mode=this.mode==='off'?'text':'off';if(this.mode==='text')this.stats.powerOns++;this.special=null;this.pending=null;this.digits='';return;}
    if(this.mode==='off')return;
    if(action==='tv'){this.mode='tv';this.pending=null;this.special=null;this.digits='';return;}
    if(action==='text'){this.mode='text';this.special=null;if(!this.available(this.number).length)this.request(this.number);return;}
    if(action==='index'){this.mode='text';this.request(this.channel.channel.indexPage);return;}
    if(this.mode!=='text')return;
    if(action==='hold' && this.special==='diagnostics'){this.overrideNight=this.overrideNight===null?true:null;this.tick();return;}
    if(/^\d$/.test(action)){if(!this.digits)this.pending=null;this.digits+=action;this.digitAt=this.now();if(this.digits.length===3)this.request(this.digits);return;}
    if(action==='next')this.navigate(1);if(action==='prev')this.navigate(-1);
    if(action==='hold'){this.hold=!this.hold;this.subAt=this.now();}
    if(action==='reveal')this.reveal=!this.reveal;
    if(action==='size')this.size=(this.size+1)%3;
    if(action==='subNext')this.sub(1);if(action==='subPrev')this.sub(-1);
  }
  get elements(){return this.now()<this.damageUntil?this.frame.elements.filter((_,i)=>i!==this.damageIndex):this.frame?.elements??[];}
  get receiving(){return this.slots.length?this.slots[this.slot()%this.slots.length]:'';}
}
