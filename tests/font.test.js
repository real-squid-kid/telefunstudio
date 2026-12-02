import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

for (const [file, hash] of [
  ['roboto-mono/RobotoMono.ttf','66a80e79d17e4c7cabd162e2916578a4cc08fd19eef6e2a643305eae9c567b2b'],
  ['teletext/teletext_regular.ttf','cbf25b826308f60b8d3bbd8ff2edc17b1212c6667c6900b7265923ebfa88cf6e'],
  ['teletext/teletext_doublesize.ttf','e2335d838e78f180adb640b52ef4e4c5d0b836708488e7633c75e6d1202ae7ef']
]) test(`${file} has the required Latin and Cyrillic glyphs`, () => {
  const b = readFileSync(new URL(`../public/fonts/${file}`, import.meta.url));
  assert.equal(createHash('sha256').update(b).digest('hex'), hash);
  let cmap;
  for (let i = 0; i < b.readUInt16BE(4); i++) { const p = 12 + i * 16; if (b.toString('ascii', p, p + 4) === 'cmap') cmap = b.readUInt32BE(p + 8); }
  assert.ok(cmap);
  const tables = [];
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const p = cmap + 4 + 8 * i, offset = cmap + b.readUInt32BE(p + 4);
    if (b.readUInt16BE(p) === 0 || (b.readUInt16BE(p) === 3 && [1, 10].includes(b.readUInt16BE(p + 2)))) tables.push(offset);
  }
  function has(cp) {
    return tables.some(t => {
      const format = b.readUInt16BE(t);
      if (format === 12) {
        for (let i = 0; i < b.readUInt32BE(t + 12); i++) { const p = t + 16 + i * 12, start = b.readUInt32BE(p), end = b.readUInt32BE(p + 4); if (cp >= start && cp <= end) return b.readUInt32BE(p + 8) + cp - start !== 0; }
      }
      if (format === 4 && cp <= 0xffff) {
        const n = b.readUInt16BE(t + 6) / 2, end = t + 14, start = end + 2 * n + 2, delta = start + 2 * n, range = delta + 2 * n;
        for (let i = 0; i < n; i++) if (cp >= b.readUInt16BE(start + 2 * i) && cp <= b.readUInt16BE(end + 2 * i)) {
          const d = b.readInt16BE(delta + 2 * i), r = b.readUInt16BE(range + 2 * i);
          if (!r) return ((cp + d) & 65535) !== 0;
          const glyph = b.readUInt16BE(range + 2 * i + r + 2 * (cp - b.readUInt16BE(start + 2 * i)));
          return glyph !== 0 && ((glyph + d) & 65535) !== 0;
        }
      }
      return false;
    });
  }
  const required = [...Array.from({length:95}, (_, i) => i + 32), ...Array.from({length:64}, (_, i) => i + 0x410), 0x401, 0x451];
  assert.deepEqual(required.filter(cp => !has(cp)).map(cp => String.fromCodePoint(cp)), []);
});
