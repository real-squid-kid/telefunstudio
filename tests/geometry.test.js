import test from 'node:test';
import assert from 'node:assert/strict';
import { validateElements, elementWidth } from '../src/engine/geometry.js';

const text = (x, y, value, height = 1) => ({ type: 'text', x, y, text: value, fg: 'w', bg: 'k', height });
test('body boundaries and Unicode code points', () => {
  assert.equal(elementWidth(text(0, 1, '😀')), 1);
  assert.deepEqual(validateElements([text(39, 23, 'Я')]), []);
  assert.ok(validateElements([text(0, 0, 'A'), text(39, 23, 'AB'), text(0, 23, 'A', 2)]).length === 3);
});
test('double height reserves both rows', () => {
  assert.ok(validateElements([text(2, 1, 'AB', 2), text(3, 2, 'X')]).some(error => error.includes('пересечение')));
});
test('mosaic mask and colours are bounded', () => {
  assert.deepEqual(validateElements(Array.from({ length: 64 }, (_, mask) => ({ type: 'mosaic', x: mask % 40, y: 1 + Math.floor(mask / 40), mask, fg: 'c', bg: 'k' }))), []);
  assert.ok(validateElements([{ type: 'mosaic', x: 0, y: 1, mask: 64, fg: 'c', bg: 'k' }]).length);
});
