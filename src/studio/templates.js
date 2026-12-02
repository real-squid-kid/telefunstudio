const text=(y,text,fg='w')=>({type:'text',x:1,y,text,fg,bg:'k'});
const mosaic=(x,y,mask)=>({type:'mosaic',x,y,mask,fg:'y',bg:'k'});
export const builtins=[
 {id:'blank',kind:'page',name:'Пустая',elements:[]},
 ...[['news','Новость'],['schedule','Расписание'],['notice','Объявление'],['chat','Чат']].map(([id,name])=>({id,kind:'page',name,elements:[text(1,name.toUpperCase(),'y')]})),
 {id:'index',kind:'page',name:'Оглавление',elements:[text(1,'ОГЛАВЛЕНИЕ','y')]},
 {id:'frame',kind:'graphic',name:'Рамка',elements:[...[0,1,2,3,4,5].flatMap(x=>[mosaic(x,0,3),mosaic(x,3,48)]),mosaic(0,1,21),mosaic(0,2,21),mosaic(5,1,42),mosaic(5,2,42)]},
 {id:'arrow',kind:'graphic',name:'Стрелка',elements:[mosaic(0,0,12),mosaic(1,0,63),mosaic(2,0,21)]},
 {id:'bar',kind:'graphic',name:'Полоса',elements:Array.from({length:6},(_,x)=>mosaic(x,0,63))},
 {id:'sun',kind:'graphic',name:'Солнце',elements:[mosaic(0,0,32),mosaic(1,0,48),mosaic(2,0,16),mosaic(0,1,42),mosaic(1,1,63),mosaic(2,1,21),mosaic(1,2,3)]},
 {id:'cloud',kind:'graphic',name:'Облако',elements:[mosaic(1,0,48),mosaic(0,1,62),mosaic(1,1,63),mosaic(2,1,61)]},
 {id:'diamond',kind:'graphic',name:'Ромб',elements:[mosaic(1,0,48),mosaic(0,1,42),mosaic(2,1,21),mosaic(1,2,3)]},
];
