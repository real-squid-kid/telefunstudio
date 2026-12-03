import {exportPackage} from './export.js';
self.onmessage=async({data:{id,project,schema,mode,components}})=>{try{self.postMessage({id,progress:'Проверка ресурсов…'});const packet=await exportPackage(project,schema,mode,components,message=>self.postMessage({id,progress:message}));self.postMessage({id,packet},[packet.data.buffer]);}catch(error){self.postMessage({id,error:error.message});}};
self.postMessage({ready:true});
