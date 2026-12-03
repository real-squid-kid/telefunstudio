export const COLUMNS = 40;
export const ROWS = 25;
export const PALETTE = Object.freeze({ k: '#000000', r: '#ff0000', g: '#00ff00', y: '#ffff00', b: '#0000ff', m: '#ff00ff', c: '#00ffff', w: '#ffffff' });

export function elementWidth(element) {
  if (element.type === 'text') return Array.from(element.text).length;
  if (element.type === 'mosaic') return 1;
  if (element.type === 'variable') return element.width;
  return 0;
}

// Returns diagnostics without modifying the input.
export function validateElements(elements) {
  const errors = [];
  const occupied = new Set();
  if (!Array.isArray(elements)) return ['Ожидался массив элементов'];
  elements.forEach((element, index) => {
    const fail = message => errors.push(`Элемент ${index + 1}: ${message}`);
    if (!element || typeof element !== 'object' || !['text', 'mosaic', 'variable'].includes(element.type)) { fail('неизвестный тип'); return; }
    if (element.type === 'text' && (typeof element.text !== 'string' || /[\r\n]/u.test(element.text) || element.text !== element.text.normalize('NFC'))) { fail('текст должен быть одной строкой в NFC'); return; }
    if (element.type === 'mosaic' && (!Number.isInteger(element.mask) || element.mask < 0 || element.mask > 63)) { fail('маска должна быть от 0 до 63'); return; }
    if (element.type === 'variable' && (typeof element.name !== 'string' || !element.name)) { fail('не указана переменная'); return; }
    if (['conceal', 'flash', 'separated'].some(key => key in element && typeof element[key] !== 'boolean')) { fail('неверный атрибут'); return; }
    const width = elementWidth(element);
    const height = element.height ?? 1;
    if (!Number.isInteger(element.x) || !Number.isInteger(element.y) || !Number.isInteger(width) || width < 1 || ![1, 2].includes(height) || element.x < 0 || element.x + width > COLUMNS || element.y < 1 || element.y + height - 1 > 23) { fail('элемент выходит за границы рабочей области'); return; }
    if (!Object.hasOwn(PALETTE, element.fg) || !Object.hasOwn(PALETTE, element.bg)) { fail('неизвестный цвет'); return; }
    if (['nightFg','nightBg'].some(key=>key in element&&!Object.hasOwn(PALETTE,element[key]))) { fail('неизвестный цвет ночной редакции'); return; }
    for (let y = element.y; y < element.y + height; y++) for (let x = element.x; x < element.x + width; x++) {
      const key = `${x},${y}`;
      if (occupied.has(key)) fail(`пересечение в ${key}`);
      occupied.add(key);
    }
  });
  return errors;
}
