import { validateElements } from './geometry.js';
import {validateTheme} from './themes.js';

// Validates the subset of draft 2020-12 used by channel.schema.json.
export function validateSchema(value, schema) {
  const errors = [];
  function visit(v, rule, path, output) {
    if (rule.$ref) return visit(v, rule.$ref.slice(2).split('/').reduce((o, key) => o[key], schema), path, output);
    const fail = message => output.push(`${path}: ${message}`);
    if (rule.anyOf && !rule.anyOf.some(r => { const e = []; visit(v, r, path, e); return !e.length; })) { fail('не соответствует допустимым вариантам'); return; }
    if (rule.const !== undefined && v !== rule.const) fail('неверное значение');
    if (rule.enum && !rule.enum.includes(v)) fail('недопустимое значение');
    if (rule.type) {
      const valid = rule.type === 'null' ? v === null : rule.type === 'array' ? Array.isArray(v) : rule.type === 'object' ? v !== null && typeof v === 'object' && !Array.isArray(v) : rule.type === 'integer' ? Number.isInteger(v) : rule.type === 'number' ? typeof v === 'number' && Number.isFinite(v) : typeof v === rule.type;
      if (!valid) { fail(`ожидался тип ${rule.type}`); return; }
    }
    if (typeof v === 'number') { if (v < rule.minimum || v > rule.maximum) fail('значение вне диапазона'); }
    if (typeof v === 'string') {
      const length = Array.from(v).length;
      if (length < rule.minLength || length > rule.maxLength) fail('недопустимая длина');
      if (rule.pattern && !new RegExp(rule.pattern, 'u').test(v)) fail('неверный формат');
    }
    if (Array.isArray(v)) {
      if (v.length < rule.minItems || v.length > rule.maxItems) fail('недопустимое число элементов');
      if (rule.items) v.forEach ( (item, i) => visit(item, rule.items, `${path}/${i}`, output));
    } else if (v !== null && typeof v === 'object') {
      if (Object.keys(v).length < rule.minProperties) fail('пустой объект');
      for (const key of rule.required ?? []) if (!Object.hasOwn(v, key)) output.push(`${path}/${key}: обязательное поле отсутствует`);
      for (const [key, val] of Object.entries(v)) {
        if (rule.propertyNames) visit(key, rule.propertyNames, `${path}/${key}`, output);
        if (rule.properties && Object.hasOwn(rule.properties, key)) visit(val, rule.properties[key], `${path}/${key}`, output);
        else if (typeof rule.additionalProperties === 'object') visit(val, rule.additionalProperties, `${path}/${key}`, output);
        else if (rule.additionalProperties === false) output.push(`${path}/${key}: неизвестное поле`);
      }
    }
    for (const part of rule.allOf ?? []) {
      if (part.if) { const e = []; visit(v, part.if, path, e); if (!e.length && part.then) visit(v, part.then, path, output); }
      else visit(v, part, path, output);
    }
  }
  visit(value, schema, '$', errors);
  return errors;
}

export function validateChannel(channel, schema) {
  const errors = validateSchema(channel, schema), warnings = [];
  if (errors.length) return { errors, warnings };
  function checkText(value, path = '$') {
    if (typeof value === 'string' && (value !== value.normalize('NFC') || /[\x00-\x1f\x7f]/u.test(value))) errors.push(`${path}: требуется текст NFC без управляющих символов`);
    if (typeof value === 'number' && !Number.isFinite(value)) errors.push(`${path}: требуется конечное число`);
    if (value && typeof value === 'object') for (const [k,v] of Object.entries(value)) checkText(v, `${path}/${k}`);
  }
  checkText(channel);
  const { pages, broadcast, assets, variables } = channel;
  const index = pages[channel.channel.indexPage];
  if (!index || index.visibility === 'secret' || ['nightOnly', 'dayOnly'].includes(index.nightMode)) errors.push('Индексная страница должна быть доступна днём и ночью');
  try { new Intl.DateTimeFormat('ru', { timeZone: channel.channel.timeZone }); } catch { errors.push('Неизвестный часовой пояс'); }
  if (broadcast.night.enabled && broadcast.night.start === broadcast.night.end) errors.push('Начало и конец ночного периода совпадают');
  if (broadcast.repairMinMs > broadcast.repairMaxMs) errors.push('Минимальное время восстановления больше максимального');
  for (const [name, variable] of Object.entries(variables)) {
    if (variable.type === 'randomInteger' && (!Number.isSafeInteger(variable.min) || !Number.isSafeInteger(variable.max) || variable.min > variable.max)) errors.push(`${name}: неверный диапазон случайного числа`);
    if (variable.type === 'randomText' && (!Array.isArray(variable.values) || !variable.values.length || variable.values.some(v => typeof v !== 'string'))) errors.push(`${name}: требуется непустой список строк`);
    if (variable.type === 'countdown' && (typeof variable.target !== 'string' || !/(?:Z|[+-]\d\d:\d\d)$/.test(variable.target) || !Number.isFinite(Date.parse(variable.target)))) errors.push(`${name}: требуется дата с часовым поясом`);
    if (variable.type === 'constant' && !['string', 'number'].includes(typeof variable.value)) errors.push(`${name}: неверная константа`);
    if (typeof variable.value === 'number' && !Number.isFinite(variable.value)) errors.push(`${name}: константа должна быть конечной`);
    if (variable.intervalSeconds !== undefined && (!Number.isFinite(variable.intervalSeconds) || variable.intervalSeconds < 1)) errors.push(`${name}: интервал должен быть не меньше секунды`);
  }
  const ids = new Set(), paths = new Set();
  for (const asset of assets) {
    if (ids.has(asset.id) || paths.has(asset.path)) errors.push(`Повтор ресурса: ${asset.id}`);
    ids.add(asset.id); paths.add(asset.path);
    if (/^(?:[a-z][a-z0-9+.-]*:|[\\/])/i.test(asset.path) || /[\\?#\x00-\x1f]/.test(asset.path) || asset.path.split('/').some(s => !s || s === '.' || s === '..' || /%/u.test(s))) errors.push(`Недопустимый путь ресурса: ${asset.path}`);
  }
  const builtins = {font: ['default', 'teletext', 'roboto-mono'], theme: ['default','dark',...(channel.themes??[]).map(t=>t.id)]};
  for (const [kind, id] of [['font', channel.appearance.fontId], ['theme', channel.appearance.themeId]]) if (!builtins[kind].includes(id) && !assets.some(a => a.id === id && a.kind === kind)) errors.push(`Неизвестный ресурс ${kind}: ${id}`);
  for (const id of channel.audio.tracks) if (!assets.some(a => a.id === id && a.kind === 'audio')) errors.push(`Неизвестный аудиоресурс: ${id}`);
  const themeIds=new Set();for(const theme of channel.themes??[]){if(themeIds.has(theme.id)||['default','dark'].includes(theme.id))errors.push(`Повтор ID темы: ${theme.id}`);themeIds.add(theme.id);const result=validateTheme(theme,assets);errors.push(...result.errors.map(e=>`${theme.name}: ${e}`));warnings.push(...result.warnings.map(e=>`${theme.name}: ${e}`));}
  const types={image:['image/png','image/jpeg','image/webp'],audio:['audio/mpeg'],font:['font/ttf','font/woff2'],qr:['image/png'],theme:['application/json']};for(const asset of assets)if(!types[asset.kind].includes(asset.mime))errors.push(`Неподдерживаемый тип ресурса: ${asset.id}`);
  const selectedFont=assets.find(a=>a.id===channel.appearance.fontId);if(selectedFont?.missingGlyphs)warnings.push(`Шрифт не содержит символы: ${selectedFont.missingGlyphs}`);
  if (assets.reduce((n,a) => n + (a.bytes ?? 0), 0) > 104857600) warnings.push('Суммарный размер ресурсов превышает 100 МБ');
  for (const [number, page] of Object.entries(pages)) {
    if (page.nightMode !== 'nightOnly' && !page.subpages.length) errors.push(`${number}: нет дневных подстраниц`);
    if (['append', 'replace', 'nightOnly'].includes(page.nightMode) && !page.nightSubpages.length) errors.push(`${number}: нет ночных подстраниц`);
    const subIds = new Set();
    for (const sub of [...page.subpages, ...page.nightSubpages]) {
      if (subIds.has(sub.id)) errors.push(`${number}: повтор ID подстраницы ${sub.id}`);
      subIds.add(sub.id);
      errors.push(...validateElements(sub.elements).map(error => `${number}/${sub.id}: ${error}`));
      for (const el of sub.elements) if (el.type === 'variable' && !Object.hasOwn(variables, el.name)) errors.push(`${number}/${sub.id}: неизвестная переменная ${el.name}`);
      for (const el of sub.elements) if (el.type === 'text' && /[^\u0020-\u007e\u0401\u0451\u0410-\u044f]/u.test(el.text)) warnings.push(`${number}/${sub.id}: символ вне базового набора`);
    }
    for (const slot of [page.fastext, ...page.subpages.map(s => s.fastext), ...page.nightSubpages.map(s => s.fastext)].flat().filter(Boolean)) if (/^[1-8][0-9]{2}$/.test(slot.target) && !pages[slot.target]) warnings.push(`${number}: отсутствует страница ${slot.target}`);
  }
  for (const slot of channel.channel.defaultFastext.filter(Boolean)) if (/^[1-8][0-9]{2}$/.test(slot.target) && !pages[slot.target]) warnings.push(`Отсутствует страница ${slot.target}`);
  if (channel.showcase.qr.enabled) { try { if (!['http:', 'https:'].includes(new URL(channel.showcase.qr.url).protocol)) throw Error(); } catch { errors.push('QR: требуется URL HTTP или HTTPS'); } }
  for (const item of channel.showcase.items) {
    const page = pages[item.page];
    if (!page) warnings.push(`Showcase: отсутствует страница ${item.page}`);
    else {
      if (page.visibility === 'secret') warnings.push(`Showcase: выбрана секретная страница ${item.page}`);
      if (item.subpage !== 'all' && ![...page.subpages, ...page.nightSubpages].some(s => s.id === item.subpage)) warnings.push(`Showcase: отсутствует подстраница ${item.subpage}`);
    }
  }
  if (channel.specialModes?.endOfBroadcast) errors.push(...validateElements(channel.specialModes.endOfBroadcast.subpage.elements));
  if (channel.specialModes?.diagnosticSubpage) errors.push(...validateElements(channel.specialModes.diagnosticSubpage.elements));
  return { errors, warnings };
}

export function parseChannel(text, schema) {
  try { const channel = JSON.parse(text); const result = validateChannel(channel, schema); return {...result, channel: result.errors.length ? null : channel}; }
  catch { return {channel: null, errors: ['Не удалось прочитать JSON канала'], warnings: []}; }
}
