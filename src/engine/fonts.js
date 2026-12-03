export const requiredCodepoints=[...Array.from({length:95},(_,i)=>i+32),...Array.from({length:64},(_,i)=>i+0x410),0x401,0x451];
export function inspectFont(buffer){
 const v=new DataView(buffer);const u16=p=>v.getUint16(p),u32=p=>v.getUint32(p);if(buffer.byteLength<12)throw Error('Файл шрифта повреждён');
 const count=u16(4);if(count>200)throw Error('Слишком много таблиц шрифта');let cmap;
 for(let i=0;i<count;i++){const p=12+i*16;if(String.fromCharCode(...new Uint8Array(buffer,p,4))==='cmap')cmap=u32(p+8);}
 if(cmap===undefined)throw Error('В шрифте отсутствует cmap');const tables=[];
 for(let i=0;i<u16(cmap+2);i++){const p=cmap+4+i*8;if(u16(p)===0||(u16(p)===3&&[1,10].includes(u16(p+2))))tables.push(cmap+u32(p+4));}
 function has(cp){return tables.some(t=>{if(u16(t)===12){const n=u32(t+12);if(n>100000)throw Error('Некорректный cmap');for(let i=0;i<n;i++){const p=t+16+i*12,start=u32(p),end=u32(p+4);if(cp>=start&&cp<=end)return u32(p+8)+cp-start!==0;}}if(u16(t)===4){const n=u16(t+6)/2,end=t+14,start=end+2*n+2,delta=start+2*n,range=delta+2*n;for(let i=0;i<n;i++)if(cp>=u16(start+2*i)&&cp<=u16(end+2*i)){const d=v.getInt16(delta+2*i),r=u16(range+2*i);if(!r)return ((cp+d)&65535)!==0;const g=u16(range+2*i+r+2*(cp-u16(start+2*i)));return g!==0&&((g+d)&65535)!==0;}}return false;});}
 return {missing:requiredCodepoints.filter(cp=>!has(cp)).map(cp=>String.fromCodePoint(cp))};
}
