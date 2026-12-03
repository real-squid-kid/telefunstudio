import {validateChannel} from './validation.js';
import {AssetUrls,loadChannelFont} from './assets.js';
export async function bootLocalPlayer(root,mount){if(location.protocol!=='file:')return false;
 try{const data=globalThis.__teleFunEmbedded;if(!data)throw Error('Повторно выгрузите полный ZIP из Studio.');const result=validateChannel(data.channel,data.schema);if(result.errors.length)throw Error(result.errors.join('\n'));await Promise.allSettled(['24px "teleFun Teletext"','48px "teleFun Teletext Double"','18px "teleFun Roboto Mono"'].map(f=>document.fonts.load(f)));const urls=new AssetUrls(data.resources);try{await loadChannelFont(data.channel,urls);}finally{urls.dispose();}mount(root,data.channel,{resources:data.resources});}
 catch(error){root.textContent=`Не удалось открыть локальный канал: ${error.message}`;}return true;
}
