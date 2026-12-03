import { COLUMNS, ROWS, PALETTE, elementWidth, validateElements } from './geometry.js';
import { fitVariable } from './composition.js';

// The caller supplies variable values and flash phase, keeping the renderer deterministic.
export function renderPage(ctx, elements, options = {}) {
  const errors = validateElements(elements);
  if (errors.length) throw new RangeError(errors.join('; '));
  const { width = ctx.canvas.width, height = ctx.canvas.height, reveal = false, flashVisible = true, variables = {}, font = '"teleFun Teletext", monospace', doubleFont = '"teleFun Teletext Double", monospace', fontScale = 1, size = 0, header = '', fastext = [] } = options;
  if (![0, 1, 2].includes(size)) throw new RangeError('Неизвестный режим SIZE');
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new RangeError('Размер экрана должен быть положительным');
  const screenWidth = Math.min(width, height * 4 / 3), screenHeight = screenWidth * 3 / 4;
  const left = (width - screenWidth) / 2, top = (height - screenHeight) / 2;
  const cw = screenWidth / COLUMNS, baseCh = screenHeight / ROWS;
  const zoom = size === 0 ? 1 : 25 / 13;
  const ch = baseCh * zoom, offset = size === 2 ? 12 * ch : 0;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PALETTE.k;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(left, top);
  ctx.beginPath(); ctx.rect(0, 0, screenWidth, screenHeight); ctx.clip();
  const service = [];
  if (header) service.push({type: 'text', x: 0, y: 0, text: Array.from(header).slice(0, 40).join(''), fg: 'w', bg: 'k'});
  ['r', 'g', 'y', 'c'].forEach((fg, i) => {
    const label = Array.from(fastext[i]?.label ?? '').slice(0, 10).join('');
    if (label) service.push({type: 'text', x: i * 10, y: 24, text: label, fg, bg: 'k'});
  });
  for (const element of [...service, ...elements]) {
    const count = elementWidth(element), h = (element.height ?? 1) * ch;
    const x = element.x * cw, y = element.y * ch - offset;
    ctx.fillStyle = PALETTE[options.night ? (element.nightBg??element.bg) : element.bg];
    ctx.fillRect(x, y, count * cw, h);
    if ((element.conceal && !reveal) || (element.flash && !flashVisible)) continue;
    ctx.fillStyle = PALETTE[options.night ? (element.nightFg??element.fg) : element.fg];
    if (element.type === 'mosaic') {
      for (let bit = 0; bit < 6; bit++) if (element.mask & (1 << bit)) {
        const gap = element.separated ? Math.max(1, Math.round(Math.min(cw / 20, ch / 30))) : 0;
        ctx.fillRect(x + (bit % 2) * cw / 2 + gap, y + Math.floor(bit / 2) * h / 3 + gap, cw / 2 - 2 * gap, h / 3 - 2 * gap);
      }
    } else {
      const value = element.type === 'text' ? element.text : fitVariable(variables[element.name] ?? '', count, element.align, element.fill).text;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, count * cw, h); ctx.clip();
      const selectedDouble = size !== 0 ? '"teleFun Teletext Double", monospace' : doubleFont;
      const separateDouble = ((element.height ?? 1) === 2 || size !== 0) && selectedDouble;
      const fontHeight = separateDouble ? 2 : 1;
      ctx.font = `400 ${baseCh * (size !== 0 ? 1 : fontScale) * fontHeight}px ${separateDouble ? selectedDouble : font}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      Array.from(value).slice(0, count).forEach((character, i) => {
        ctx.save(); ctx.translate(x + (i + 0.5) * cw, y + h / 2); ctx.scale(1, zoom * (element.height ?? 1) / fontHeight); ctx.fillText(character, 0, 0, cw); ctx.restore();
      });
      ctx.restore();
    }
  }
  ctx.restore();
}
