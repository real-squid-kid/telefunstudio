export class AssetUrls{
 constructor(resources=[],baseURL=globalThis.location?.href??'http://localhost/'){this.resources=resources;this.baseURL=baseURL;this.cache=new Map();}
 get(channel,id){const asset=channel.assets.find(a=>a.id===id);if(!asset)throw Error(`Ресурс отсутствует: ${id}`);const resource=this.resources.find(r=>r.id===id);if(!resource){const url=new URL(asset.path,this.baseURL);if(url.origin!==new URL(this.baseURL).origin)throw Error('Ресурс другого источника');return url.href;}
  const cached=this.cache.get(id);if(cached?.hash===asset.sha256)return cached.url;if(cached)URL.revokeObjectURL(cached.url);const bytes=Uint8Array.from(atob(resource.data),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:asset.mime}));this.cache.set(id,{hash:asset.sha256,url});return url;
 }
 dispose(){for(const {url}of this.cache.values())URL.revokeObjectURL(url);this.cache.clear();}
 update(resources){this.resources=resources;const ids=new Set(resources.map(r=>r.id));for(const [id,value]of this.cache)if(!ids.has(id)){URL.revokeObjectURL(value.url);this.cache.delete(id);}}
}
export function hasTeletextFonts(){return typeof document==='undefined'||['teleFun Teletext','teleFun Teletext Double'].every(name=>[...document.fonts].some(f=>f.family.replaceAll('"','')===name&&f.status==='loaded'));}
export async function loadChannelFont(channel,urls){
 const id=channel.appearance.fontId;if(['default','teletext','roboto-mono'].includes(id))return;
 const family=`teleFunUser-${id}-${channel.assets.find(a=>a.id===id)?.sha256.slice(0,12)}`;if(document.fonts.check(`24px "${family}"`)&&[...document.fonts].some(f=>f.family===family))return;
 const font=new FontFace(family,`url("${urls.get(channel,id)}")`);await font.load();document.fonts.add(font);
}
export function channelFontOptions(channel){let id=channel.appearance.fontId;if(['default','teletext'].includes(id)&&!hasTeletextFonts())id='roboto-mono';return id==='roboto-mono'?{font:'"teleFun Roboto Mono", monospace',doubleFont:null,fontScale:0.75}:!['default','teletext'].includes(id)?{font:`"teleFunUser-${id}-${channel.assets.find(a=>a.id===id)?.sha256.slice(0,12)}", monospace`,doubleFont:null,fontScale:0.85}:{};}
