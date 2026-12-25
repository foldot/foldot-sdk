import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape } from '../src/contract';
import { shapePickerView, quickCreateView, quickPosition, quickCard, dropCard } from '../src/quick-create';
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

test('quick create frames a rotated source and each proposed branch without moving the saved view', () => {
  const origin = { ...source, angle: Math.PI / 6 };
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [680, 820],
    [844, 390],
    [1360, 840],
    [1440, 900],
  ]) {
    const picker = { width: 268, height: height <= 620 ? 268 : 350 };
    for (const scale of [0.5, 1, 2, 10]) {
      const view = {
        scrollX: width / (scale * 2) - 60,
        scrollY: height / (scale * 2) - 40,
        zoom: { value: scale },
      };
      const before = structuredClone(view);
      for (const side of ['right', 'bottom', 'left', 'top'] as const) {
        const point = quickPosition(origin, side, [origin], visible);
        const fit = quickCreateView(origin, point, view, { width, height }, picker);
        assert.ok(fit);
        const { camera, left, top } = fit;
        assert.ok(
          left >= 11.99 &&
            top >= 11.99 &&
            left + picker.width <= width - 11.99 &&
            top + picker.height <= height - 11.99,
        );
        assert.ok(camera.zoom.value <= scale);
        for (const box of [origin, { ...source, x: point.x - 60, y: point.y - 40 }]) {
          const x = (box.x + camera.scrollX) * camera.zoom.value,
            y = (box.y + camera.scrollY) * camera.zoom.value;
          const right = x + box.width * camera.zoom.value,
            bottom = y + box.height * camera.zoom.value;
          assert.ok(x >= 11.99 && right <= width - 11.99 && y >= 83.99 && bottom < height);
          assert.ok(right <= left - 11.99 || x >= left + picker.width + 11.99 || bottom <= top - 11.99);
        }
        assert.deepEqual(view, before);
      }
    }
  }
});

test('quick create moves the picker to the free edge before covering the previous step', () => {
  const peer = { ...source, id: 'peer', x: -200 };
  const fit = quickCreateView(
    source,
    { x: 260, y: 40 },
    { scrollX: 590, scrollY: 340, zoom: { value: 1 } },
    { width: 1360, height: 840 },
    { width: 268, height: 342 },
    [peer],
  );
  assert.ok(fit);
  assert.ok(fit.left + 268 <= peer.x + fit.camera.scrollX);
});

test('quick create switches sides when both positions cover the previous step', () => {
  const picker = { width: 268, height: 352 };
  const size = { width: 1256, height: 768 };
  const view = { scrollX: 0, scrollY: 0, zoom: { value: 1 } };
  for (const reverse of [false, true]) {
    const left = reverse ? 388 : 450;
    const previous = { ...source, id: 'previous', x: reverse ? 840 : 182, y: 310, width: 180 };
    const origin = { ...previous, id: 'source', x: reverse ? left + 240 : left };
    const point = { x: reverse ? left + 90 : left + 330, y: 350 };
    const result = quickCreateView(origin, point, view, size, picker, [previous]);
    assert.ok(result);
    assert.deepEqual(result.camera, view);
    assert.ok(reverse ? result.left + picker.width <= left - 12 : result.left >= left + 420 + 12);
  }
});

test('change shape reserves space for the entire selection and never writes the camera', () => {
  const bounds = { x: -830, y: 175, width: 930, height: 462 };
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [680, 820],
    [844, 390],
    [1360, 840],
  ]) {
    const picker = { width: 288, height: height < 620 ? 256 : 292 };
    for (const value of [0.25, 1, 2, 8]) {
      const view = { scrollX: 420, scrollY: 37, zoom: { value } };
      const initial = structuredClone(view);
      const next = shapePickerView(bounds, view, { width, height }, picker);
      assert.ok(next);
      const { left, top, camera } = next;
      const z = camera.zoom.value;
      const x = (bounds.x + camera.scrollX) * z,
        y = (bounds.y + camera.scrollY) * z;
      assert.ok(z <= value);
      assert.ok(
        x >= 11.99 && x + bounds.width * z <= width - 11.99 && y >= 83.99 && y + bounds.height * z <= height,
      );
      assert.ok(
        left >= 11.99 &&
          left + picker.width <= width - 11.99 &&
          top >= 11.99 &&
          top + picker.height <= height - 11.99,
      );
      assert.ok(
        x + bounds.width * z <= left - 11.99 ||
          x >= left + picker.width + 11.99 ||
          y + bounds.height * z <= top - 11.99,
      );
      assert.deepEqual(view, initial);
    }
  }
});
