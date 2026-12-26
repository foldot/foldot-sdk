import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape, wire, type Shape } from '../src/model';
import { similarAttributes, similarLayers } from '../src/similar';
import { topic } from '../src/topics';

const rect = (id: string, extra: Partial<Shape> = {}) => shape('rect', 0, 0, { id, z: 1, ...extra });
const frame = (id: string, extra: Partial<Shape> = {}) => shape('frame', 0, 0, { id, z: 0, ...extra });
test('similar layers match every property in page, enclosing frame or siblings without editing history', () => {
  const a = rect('a', { parent: 'f' });
  const b = rect('b', { parent: 'f', width: 72 });
  const c = rect('c', { parent: 'n', fill: a.fill.toUpperCase() });
  const d = rect('d');
  const board = new Board({
    version: 1,
    title: 'Selection',
    shapes: [frame('f'), frame('n', { parent: 'f' }), a, b, c, d, wire(a, b)],
  });
  const doc = board.get(),
    before = board.graph(),
    shapes = doc.shapes;
  assert.deepEqual(similarLayers(shapes, 'a', ['type']).sort(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(similarLayers(shapes, 'a', ['fill', 'size'], 'frame').sort(), ['a', 'c']);
  assert.deepEqual(similarLayers(shapes, 'a', ['type'], 'siblings').sort(), ['a', 'b']);
  assert.deepEqual(similarLayers(shapes, 'd', ['type'], 'siblings'), ['d']);
  assert.deepEqual(similarLayers(shapes, 'd', ['type'], 'frame'), []);
  assert.deepEqual(similarLayers(shapes, 'a', ['name']), []);
  assert.deepEqual(similarLayers(shapes, 'a', []), []);
  assert.deepEqual(similarLayers(shapes, 'gone', ['type']), []);
  assert.equal(board.get(), doc);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  board.destroy();
});
test('similar layers skip inaccessible descendants, other pages, wires, comments and folded branches', () => {
  const a = rect('a');
  const hidden = [{ locked: true }, { hidden: true }, { opacity: 0 }].flatMap((extra, i) => [
    frame('f' + i, extra),
    frame('n' + i, { parent: 'f' + i }),
    rect('child' + i, { parent: 'n' + i }),
    rect('blocked' + i, extra),
  ]);
  const layers = [
    a,
    ...hidden,
    rect('other', { page: 'elsewhere' }),
    wire(a, hidden[2]),
    shape('comment', 0, 0),
  ];
  assert.deepEqual(similarLayers(layers, 'a', ['opacity']), ['a']);
  for (const s of hidden) assert.deepEqual(similarLayers(layers, s.id, ['type']), []);
  const root = topic(0, 0, 'Root'),
    child = topic(0, 0, 'Child', root);
  assert.deepEqual(similarLayers([{ ...root, collapsed: true }, child], root.id, ['type']), [root.id]);
});
test('similar size uses laid out width before rotation, keeps every match beyond the first preview batch', () => {
  const f = frame('f', { layout: 'horizontal', padding: 0, width: 314 });
  const ref = rect('ref', { parent: 'f', sizingX: 'fill', width: 100 });
  const matches = Array.from({ length: 88 }, (_, i) => rect('id' + i, { width: 314, angle: Math.PI / 2 }));
  const shapes = [f, ref, ...matches, rect('authored', { width: 100 })];
  const copy = structuredClone(shapes);
  assert.deepEqual(similarLayers(shapes, 'ref', ['size']), ['ref', ...matches.map((s) => s.id)]);
  assert.deepEqual(shapes, copy);
});
test('similar paint resolves gradients, stroke fallbacks, outlines, and paths without a visible stroke', () => {
  const a = rect('a', { gradient: { type: 'linear', color: '#FFFFFF', angle: 90 } });
  const same = { ...a, id: 'same', gradient: { ...a.gradient!, color: '#ffffff' } };
  const different = { ...a, id: 'different', gradient: { ...a.gradient!, angle: 91 } };
  assert.deepEqual(similarLayers([a, same, different, rect('flat')], 'a', ['fill']), ['a', 'same']);
  const outline = rect('ref', { ink: '#aabbcc', outline: true });
  const items = [
    outline,
    rect('edge', { stroke: '#AABBCC' }),
    shape('diamond', 0, 0, { id: 'diamond', ink: '#AaBBCC' }),
    shape('line', 0, 0, { id: 'line', fill: '#aabbcc' }),
    shape('path', 0, 0, { id: 'path', fill: '#aabbcc', noStroke: true }),
    rect('ink', { ink: '#aabbcc' }),
  ];
  assert.ok(!similarAttributes(outline).includes('fill'));
  assert.deepEqual(similarLayers(items, 'ref', ['stroke']), ['ref', 'edge', 'diamond', 'line']);
});
test('similar labels distinguish content, explicit layer names, typography, component identity and opacity', () => {
  const a = shape('text', 0, 0, { id: 'label', text: 'Go', name: 'CTA', library: true });
  const items = [
    a,
    { ...a, id: 'copy', text: 'GO', library: undefined, instanceOf: 'label' },
    { ...a, id: 'subtitle', name: 'Title', opacity: 1 },
    { ...a, id: 'fade', opacity: 0.5, size: 36 },
  ];
  assert.deepEqual(similarLayers(items, 'label', ['component']), ['label', 'copy']);
  assert.deepEqual(similarLayers(items, 'label', ['name', 'opacity']), ['label', 'copy']);
  assert.deepEqual(similarLayers(items, 'label', ['text', 'text style']), ['label', 'subtitle']);
  assert.deepEqual(similarLayers(items, 'label', ['text', 'name']), ['label', 'fade']);
});
