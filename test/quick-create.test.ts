import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape } from '../src/contract';
import { quickPosition, quickCard, dropCard } from '../src/quick-create';
const source = shape('rect', 0, 0, {
  width: 120,
  height: 80,
  text: 'Review',
  fill: '#1957b7',
  page: 'work',
  ink: '#ffffff',
  bold: true,
});
const visible = (s: typeof source) => !s.hidden;
test('quick create fans out on all four sides without filling hidden slots or crossing existing cards', () => {
  for (const [side, x, y, dx, dy] of [
    ['right', 260, 40, 0, 104],
    ['left', -140, 40, 0, 104],
    ['top', 60, -120, 144, 0],
    ['bottom', 60, 200, 144, 0],
  ] as const) {
    const scene = [
      source,
      shape('frame', -500, -500, { width: 1000, height: 1000 }),
      shape('rect', x - 40, y - 30, { hidden: true }),
    ];
    for (const n of [0, 1, -1, 2, -2]) {
      const point = quickPosition(source, side, scene, visible);
      assert.deepEqual(point, { x: x + n * dx, y: y + n * dy });
      scene.push({ ...quickCard(source), x: point.x - 60, y: point.y - 40, locked: true });
    }
  }
});
test('quick create uses the rotated side normal, short note spacing and appearance without content or actions', () => {
  assert.deepEqual(quickPosition({ ...source, angle: Math.PI / 2 }, 'right', [], visible), { x: 60, y: 220 });
  const note = shape('note', 0, 0);
  assert.deepEqual(quickPosition(note, 'right', [], visible), { x: 312, y: 96 });
  const fresh = quickCard({ ...source, group: 'other', locked: true, to: 'flow' }, 'ellipse');
  assert.notEqual(fresh.id, source.id);
  assert.deepEqual(
    [
      fresh.width,
      fresh.height,
      fresh.text,
      fresh.kind,
      fresh.page,
      fresh.fill,
      fresh.ink,
      fresh.bold,
      fresh.group,
      fresh.to,
      !!fresh.locked,
    ],
    [120, 80, '', 'ellipse', 'work', '#1957b7', '#ffffff', true, undefined, undefined, false],
  );
});

test('a port drop preserves diagram size across kinds but never brings along the source content', () => {
  for (const kind of [
    'rect',
    'ellipse',
    'diamond',
    'triangle',
    'polygon',
    'star',
    'chevron',
    'callout',
  ] as const) {
    const card = dropCard({ ...source, group: 'batch', angle: 0.7 }, kind, true, {});
    assert.deepEqual(
      [card.kind, card.width, card.height, card.fill, card.page, card.text, card.group, card.angle],
      [kind, 120, 80, source.fill, 'work', '', undefined, 0],
    );
    assert.notEqual(card.id, source.id);
  }
});
test('dropping across note and diagram types keeps the target defaults and page', () => {
  const note = dropCard(source, 'note', true, { fill: '#fff1a8' });
  assert.deepEqual([note.width, note.height, note.fill, note.page], [192, 192, '#fff1a8', 'work']);
  const shapeFromNote = dropCard(note, 'ellipse', true, { outline: true });
  assert.deepEqual(
    [shapeFromNote.width, shapeFromNote.height, shapeFromNote.outline, shapeFromNote.page],
    [140, 140, true, 'work'],
  );
  const fromMenu = dropCard(source, 'ellipse', false, {});
  assert.deepEqual([fromMenu.width, fromMenu.height, fromMenu.fill], [140, 140, source.fill]);
});
