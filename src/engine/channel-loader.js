import {parseChannel} from './validation.js';

export class ChannelLoader {
  constructor({url,schema,fetch:fetcher=globalThis.fetch.bind(globalThis),verifyAssets=true,onChannel=()=>{},onError=()=>{},onSuccess=()=>{}}) {
    this.url=new URL(url,globalThis.location?.href??url);this.schema=schema;this.fetch=fetcher;this.verifyAssets=verifyAssets;this.onChannel=onChannel;this.onError=onError;this.onSuccess=onSuccess;this.last=null;this.busy=false;this.due=0;
  }
  async poll(now,force=false){
    if(this.busy || (!force && (now<this.due || (this.last && !this.last.broadcast.refresh.enabled))))return false;
    this.busy=true;
    try{
      const response=await this.fetch(this.url.href,{cache:'no-store',credentials:'omit',redirect:'error'});
      if(!response.ok)throw Error(`Канал: HTTP ${response.status}`);
      const result=parseChannel(await response.text(),this.schema);
      if(result.errors.length)throw Error(result.errors.join('; '));
      if(this.verifyAssets)for(const asset of result.channel.assets){
        const url=new URL(asset.path,this.url);
        if(url.origin!==this.url.origin)throw Error('Ресурс другого источника');
        const r=await this.fetch(url.href,{cache:'no-store',credentials:'omit',redirect:'error'});
        if(!r.ok)throw Error(`Ресурс недоступен: ${asset.path}`);
        const bytes=await r.arrayBuffer();if(bytes.byteLength>104857600)throw Error('Ресурс превышает 100 МБ');
        const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
        if(hash!==asset.sha256.toLowerCase())throw Error(`Контрольная сумма: ${asset.path}`);
      }
      if(JSON.stringify(this.last)!==JSON.stringify(result.channel)){await this.onChannel(result.channel);this.last=result.channel;}
      this.onSuccess();
      return true;
    }catch(error){this.onError(error.message);return false;}
    finally{this.busy=false;this.due=now+(this.last?.broadcast.refresh.seconds??60)*1000;}
  }
}
