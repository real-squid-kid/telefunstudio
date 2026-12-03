export class VariableValues {
  constructor({random=Math.random}={}){this.random=random;this.cache=new Map();}
  evaluate(definitions,{wall,timeZone,night,subpageKey,subpageNumber=1,subpageCount=1}){
    const values={};
    for(const [name,v] of Object.entries(definitions)){
      if(v.type==='constant')values[name]=v.value;
      if(v.type==='edition')values[name]=night?(v.nightText??'NIGHT'):(v.dayText??'DAY');
      if(v.type==='subpage')values[name]=`${subpageNumber}/${subpageCount}`;
      if(v.type==='time'||v.type==='date'){
        const date=new Date(wall), options={timeZone};
        if(v.type==='date')Object.assign(options,{day:'2-digit',month:'2-digit',year:'numeric'});
        else Object.assign(options,{hour:'2-digit',minute:'2-digit',hourCycle:'h23',...(v.format==='HH:mm:ss'?{second:'2-digit'}:{})});
        values[name]=new Intl.DateTimeFormat('ru-RU',options).format(date);
      }
      if(v.type==='countdown'){
        const remaining=Math.max(0,Math.floor((Date.parse(v.target)-wall)/60000));
        values[name]=remaining===0?(v.after??'0'):`${Math.floor(remaining/1440)}${v.dayLabel??' '}${String(Math.floor(remaining/60)%24).padStart(2,'0')}:${String(remaining%60).padStart(2,'0')}`;
      }
      if(v.type==='randomInteger'||v.type==='randomText'){
        const key=v.intervalSeconds?Math.floor(wall/(v.intervalSeconds*1000)):subpageKey;
        const signature=JSON.stringify(v);let cached=this.cache.get(name);
        if(!cached||cached.key!==key||cached.signature!==signature){const r=Math.max(0,Math.min(1-Number.EPSILON,this.random()));cached={key,signature,value:v.type==='randomInteger'?v.min+Math.floor(r*(v.max-v.min+1)):v.values[Math.floor(r*v.values.length)]};this.cache.set(name,cached);}
        values[name]=cached.value;
      }
    }
    for(const name of this.cache.keys())if(!Object.hasOwn(definitions,name))this.cache.delete(name);
    return values;
  }
}
