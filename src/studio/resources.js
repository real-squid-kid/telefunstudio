export async function embedResource(file){
 const kinds={'image/png':'image','image/jpeg':'image','image/webp':'image','audio/mpeg':'audio','font/ttf':'font'};
 if(!kinds[file.type])throw Error('Поддерживаются PNG, JPEG, WebP, MP3 и TTF');if(file.size>104857600)throw Error('Ресурс превышает 100 МБ');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const id=crypto.randomUUID();let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 const extension={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','audio/mpeg':'mp3','font/ttf':'ttf'}[file.type];
 return {asset:{id,kind:kinds[file.type],path:`assets/local/${id}.${extension}`,mime:file.type,sha256,bytes:bytes.length},resource:{id,data:btoa(binary)}};
}
export async function verifyResources(project){
 for(const resource of project.resources){
  const asset=project.channel.assets.find(a=>a.id===resource.id);if(!asset)throw Error('Встроенный ресурс не описан в канале');
  const bytes=Uint8Array.from(atob(resource.data),c=>c.charCodeAt(0));if(bytes.length>104857600)throw Error('Ресурс превышает 100 МБ');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==asset.sha256.toLowerCase())throw Error('Повреждён встроенный ресурс');
 }
}
