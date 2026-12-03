import {readFile,writeFile,mkdir} from 'node:fs/promises';
const channel=JSON.parse(await readFile('tests/fixtures/channel.json','utf8'));
channel.channel.title='teleFun Demo';channel.channel.defaultFastext=[{label:'ГЛАВНАЯ',target:'@index'},{label:'НАЗАД',target:'@prev'},{label:'ДАЛЕЕ',target:'@next'},{label:'СПРАВКА',target:'600'}];
channel.appearance.fontId='roboto-mono';
const text=(y,text,extra={})=>({type:'text',x:1,y,text,fg:'w',bg:'k',...extra});
const sub=(id,lines)=>({id,name:id,elements:lines});
const page=(title,lines,extra={})=>({title,visibility:'public',nightMode:'normal',weight:1,subpages:[sub('main',lines)],nightSubpages:[],...extra});
channel.pages={
 '100':page('Главная',[text(1,'teleFun Demo',{fg:'y',height:2}),text(4,'110  ПОДСТРАНИЦЫ'),text(5,'200  МОЗАИКА'),text(6,'600  УПРАВЛЕНИЕ'),text(7,'700  ДОПОЛНЕНИЕ НОЧЬЮ'),text(8,'710  ЗАМЕНА НОЧЬЮ'),text(9,'720  ТОЛЬКО НОЧЬЮ'),text(10,'730  ТОЛЬКО ДНЁМ')]),
 '110':page('Подстраницы',[text(1,'ПОДСТРАНИЦА 1'),text(3,'СКРЫТЫЙ ТЕКСТ',{conceal:true,fg:'m'}),text(5,'МИГАЮЩИЙ ТЕКСТ',{flash:true,fg:'c'})],{subpages:[sub('first',[text(1,'ПОДСТРАНИЦА 1'),text(3,'СКРЫТЫЙ ТЕКСТ',{conceal:true,fg:'m'})]),sub('second',[text(1,'ПОДСТРАНИЦА 2'),text(3,'МИГАЮЩИЙ ТЕКСТ',{flash:true,fg:'c'})])]}),
 '200':page('Мозаика',Array.from({length:64},(_,mask)=>({type:'mosaic',x:mask%32,y:3+Math.floor(mask/32),mask,fg:'c',bg:'k'}))),
 '150':page('Учебный прогноз',[text(1,'ПРИМЕР ПРОГНОЗА'),text(3,'ПОНЕДЕЛЬНИК  +18 C'),text(4,'ВТОРНИК      +20 C'),text(6,'УЧЕБНЫЕ ДАННЫЕ'),{type:'mosaic',x:30,y:3,mask:63,fg:'y',bg:'k'}]),
 '300':page('Расписание',[text(1,'УЧЕБНОЕ РАСПИСАНИЕ'),text(3,'10:00  НАЧАЛО ПРОГРАММЫ'),text(4,'12:00  ПЕРЕРЫВ'),text(6,'ДО НАЧАЛА:'),{type:'variable',x:1,y:7,width:30,name:'demoCountdown',fg:'w',bg:'k'}]),
 '400':page('Алфавиты',[text(1,'КИРИЛЛИЦА И ЛАТИНИЦА'),text(3,'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'),text(4,'ABCDEFGHIJKLMNOPQRSTUVWXYZ'),text(5,'abcdefghijklmnopqrstuvwxyz'),text(6,'0123456789 .,:;!?+-=()')]),
 '500':page('Атрибуты',[text(1,'ДВОЙНАЯ ВЫСОТА',{height:2}),text(4,'СКРЫТЫЙ ТЕКСТ',{conceal:true,fg:'g'}),text(6,'МИГАЮЩИЙ ТЕКСТ',{flash:true,fg:'y'})]),
 '600':page('Управление',[text(1,'УПРАВЛЕНИЕ'),text(3,'ЦИФРЫ: НОМЕР СТРАНИЦЫ'),text(4,'P+/P-: СЛЕДУЮЩАЯ / ПРЕДЫДУЩАЯ'),text(5,'SUB+/SUB-: ПОДСТРАНИЦЫ'),text(6,'HOLD: УДЕРЖАНИЕ ПОДСТРАНИЦЫ'),text(7,'REVEAL: РАСКРЫТИЕ ТЕКСТА'),text(8,'SIZE: УВЕЛИЧЕНИЕ'),text(9,'TV: НАСТРОЕЧНАЯ ТАБЛИЦА'),text(10,'TEXT: ВОЗВРАТ К ТЕЛЕТЕКСТУ')]),
 '700':page('Дополнение',[text(1,'ДНЕВНАЯ ПОДСТРАНИЦА')],{nightMode:'append',nightSubpages:[sub('night',[text(1,'НОЧНАЯ ПОДСТРАНИЦА')])]}),
 '710':page('Замена',[text(1,'ДНЕВНАЯ РЕДАКЦИЯ')],{nightMode:'replace',nightSubpages:[sub('night',[text(1,'НОЧНАЯ РЕДАКЦИЯ')])]}),
 '720':page('Ночь',[],{nightMode:'nightOnly',subpages:[],nightSubpages:[sub('night',[text(1,'НОЧНАЯ СТРАНИЦА')])]}),
 '730':page('День',[text(1,'ДНЕВНАЯ СТРАНИЦА')],{nightMode:'dayOnly'}),
 '750':page('Вне оглавления',[text(1,'СТРАНИЦА ВНЕ ОГЛАВЛЕНИЯ')],{visibility:'unlisted'}),
 '800':page('Прямой вызов',[text(1,'СТРАНИЦА ПРЯМОГО ВЫЗОВА')],{visibility:'secret'}),
};
channel.specialModes={diagnostics:false,endOfBroadcast:{enabled:false,seconds:15,subpage:sub('end',[text(1,'ОКОНЧАНИЕ ЭФИРА')])}};
channel.variables.demoCountdown={type:'countdown',target:'2027-01-01T10:00:00+03:00',format:'days-hours-minutes',after:'ПРОГРАММА НАЧАЛАСЬ'};
await mkdir('examples/demo',{recursive:true});await writeFile('examples/demo/channel.json',JSON.stringify(channel,null,2)+'\n');
