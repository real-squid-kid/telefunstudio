export function resolveFastext(channel, page, subpage) {
  return Array.from({length: 4}, (_, i) => subpage?.fastext?.[i] ?? page?.fastext?.[i] ?? channel.defaultFastext[i]);
}

export function fitVariable(value, width, align = 'left', fill = ' ') {
  const chars = Array.from(String(value));
  const overflow = chars.length > width;
  const text = chars.slice(0, width).join('');
  const missing = Math.max(0, width - chars.length);
  const left = align === 'right' ? missing : align === 'center' ? Math.floor(missing / 2) : 0;
  return {text: fill.repeat(left) + text + fill.repeat(missing - left), overflow};
}

// All time and session state is supplied by the caller.
export function composeHeader(channel, page, {number, date = '', clock = '', night = false, concealed = false, suffix = '', searching = ''} = {}) {
  const right = [date, clock].filter(Boolean).join(' ');
  const prefix = `${number ?? channel.indexPage} `;
  const hint = concealed ? channel.revealHint : '';
  const tail = hint + (night ? suffix : '') + (searching ? ` ${searching}` : '');
  const title = page.header ?? channel.header;
  const room = Math.max(0, 40 - Array.from(prefix + right).length - (right ? 1 : 0));
  const chars = Array.from(title), tailChars = Array.from(tail);
  const shown = chars.slice(0, Math.max(0, room - tailChars.length)).join('') + tailChars.slice(0, room).join('');
  return {text: prefix + shown.padEnd(room, ' ') + (right ? ' ' + right : ''), overflow: chars.length + tailChars.length > room};
}

export function flashPhase(nowMs, reducedMotion = false) {
  return reducedMotion || ((nowMs % 1500) + 1500) % 1500 < 1000;
}
