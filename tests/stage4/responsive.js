import {mountViewer} from '../../viewer/app/main.js';
let viewer;
window.checkTheme=async(project)=>{
 viewer?.destroy();const root=document.querySelector('main');
 viewer=mountViewer(root,project.channel,{resources:project.resources,animate:false});
 await Promise.all([...root.querySelectorAll('img')].map(img=>img.decode()));
 const screen=root.querySelector('.screen-bezel').getBoundingClientRect(),remote=root.querySelector('.remote').getBoundingClientRect(),tv=root.querySelector('.television').getBoundingClientRect();
 if(Math.abs(screen.width/screen.height-4/3)>.02)throw Error('Screen aspect');
 if(document.documentElement.scrollWidth>innerWidth)throw Error('Horizontal overflow');
 if(innerWidth<720&&remote.top<tv.bottom-1)throw Error('Remote is not below TV');
 const theme=project.channel.themes[0];for(const hotspot of theme.hotspots){const button=root.querySelector(`[data-action="${hotspot.action}"]`).getBoundingClientRect(),surface=hotspot.surface==='tv'?tv:remote;
  if(Math.abs((button.left-surface.left)/surface.width-hotspot.rect.x)>.002||Math.abs(button.width/surface.width-hotspot.rect.width)>.002)throw Error('Hotspot position');
 }
 return true;
};
