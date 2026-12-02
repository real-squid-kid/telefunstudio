const formatters = new Map();
export function isNight(channel, wallMs) {
  const night = channel.broadcast.night;
  if (!night.enabled) return false;
  const tz = channel.channel.timeZone;
  if (!formatters.has(tz)) formatters.set(tz, new Intl.DateTimeFormat('en-GB', {timeZone:tz, hour:'2-digit', minute:'2-digit', hourCycle:'h23'}));
  const parts = formatters.get(tz).formatToParts(new Date(wallMs));
  const minute = Number(parts.find(p=>p.type==='hour').value)*60 + Number(parts.find(p=>p.type==='minute').value);
  const toMinutes = s => Number(s.slice(0,2))*60 + Number(s.slice(3));
  const start=toMinutes(night.start), end=toMinutes(night.end);
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function activeSubpages(page, night) {
  if (!page) return [];
  switch(page.nightMode) {
    case 'nightOnly': return night ? page.nightSubpages : [];
    case 'dayOnly': return night ? [] : page.subpages;
    case 'replace': return night ? page.nightSubpages : page.subpages;
    case 'append': return night ? [...page.subpages,...page.nightSubpages] : page.subpages;
    default: return page.subpages;
  }
}

// Smooth weighted round-robin: stable tie order, exact counts per cycle.
export function makeSlots(channel, night) {
  const entries = Object.entries(channel.pages).filter(([,p])=>p.visibility!=='secret' && activeSubpages(p,night).length).sort(([a],[b])=>a.localeCompare(b)).map(([number,p])=>({number,weight:p.weight,current:0}));
  const total=entries.reduce((n,p)=>n+p.weight,0), slots=[];
  for(let i=0;i<total;i++) {
    for(const entry of entries) entry.current+=entry.weight;
    const best=entries.reduce((a,b)=>a.current>=b.current?a:b);
    best.current-=total;slots.push(best.number);
  }
  return slots;
}

export function slotArrived(slots, number, after, through) {
  if (!slots.length || through<=after) return false;
  if (through-after>=slots.length) return slots.includes(number);
  for(let i=after+1;i<=through;i++) if(slots[((i%slots.length)+slots.length)%slots.length]===number) return true;
  return false;
}
