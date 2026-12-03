import {mountViewer} from '../viewer/main.js';
import {mountShowcase} from '../showcase/main.js';
import {AssetUrls,loadChannelFont} from '../engine/assets.js';
import {formDialog} from './dialogs.js';
const styles=Promise.all(['../viewer/viewer.css','../showcase/showcase.css'].map(async path=>{const response=await fetch(new URL(path,import.meta.url));if(!response.ok)throw Error('Стили предпросмотра недоступны');return response.text();}));
export async function previewDialog(project,kind){
 const css=await styles,urls=new AssetUrls(project.resources);try{await loadChannelFont(project.channel,urls);}finally{urls.dispose();}let view;
 try{await formDialog(kind==='viewer'?'Предпросмотр Viewer':'Предпросмотр Showcase',[],{submit:'Закрыть',cancel:false,extra:form=>{form.classList.add('player-preview');const host=document.createElement('div');host.style.height=kind==='showcase'?'600px':'auto';const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent=css[kind==='viewer'?0:1];const root=document.createElement('main');root.style.margin='0';root.style.width='100%';root.style.height='100%';shadow.append(style,root);form.append(host);view=(kind==='viewer'?mountViewer:mountShowcase)(root,structuredClone(project.channel),{resources:structuredClone(project.resources)});}});}finally{view?.destroy();}
}
