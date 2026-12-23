import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, diagramKinds, type Shape, reviewDocument } from '../src/model';
import { shapeLabelLayout } from '../src/label-layout';
import { changeShapes } from '../src/change-shape';
import { quickCard } from '../src/quick-create';
import { polygonPoints } from '../src/geometry';
import { projectScene, vector } from '../src/scene';

function label(opts: Partial<Shape> = {}) {
  return shape('diamond', 120, 84, {
    id: 'proof',
    text: '编辑团队是否已经确认最终版式？',
    size: 30,
    width: 344,
    height: 238,
    fitText: true,
    ...opts,
  });
}
function inside(s: Shape, x: number, y: number) {
  if (s.kind === 'rect') return x >= 0 && x <= s.width && y >= 0 && y <= s.height;
  if (s.kind === 'ellipse') return Math.hypot(x / s.width - 0.5, y / s.height - 0.5) < 0.5;
  const points = polygonPoints(s);
  let count = 0;
  for (let i = 0; i < points.length; i++) {
    const [a, b] = points[i],
      [c, d] = points[(i + 1) % points.length];
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) count++;
  }
  return count % 2 === 1;
}
test('fitted labels occupy safe interior bands in all eight outlines, including concave stars', () => {
  for (const kind of diagramKinds)
    for (const [width, height] of [
      [342, 224],
      [232, 330],
      [508, 132],
    ])
      for (const count of [3, 4, 5, 6, 9, 16, 31, 32]) {
        const s = label({
          kind,
          width,
          height,
          ...(['star', 'polygon'].includes(kind) ? { sides: count } : {}),
          ...(kind === 'star' ? { innerRadius: 0.43 } : {}),
        });
        const fit = shapeLabelLayout(s)!;
        assert.ok(fit.size <= s.size && fit.size >= 6);
        assert.ok(fit.lines.length > 0, kind);
        for (let i = 0; i <= 10; i++)
          for (let j = 0; j <= 10; j++) {
            const x = fit.x + (fit.width * i) / 10,
              y = fit.y + (fit.height * j) / 10;
            assert.ok(inside(s, x, y), kind + ' ' + count + ' ' + x + ',' + y);
          }
        assert.deepEqual(shapeLabelLayout({ ...s, x: -600, angle: 1.75 }), fit);
      }
});
test('fitted labels respect word boundaries, explicit lines, graphemes and rich text offsets', () => {
  const s = label(),
    fit = shapeLabelLayout(s)!;
  assert.equal(fit.lines.map((l) => l.text).join(''), s.text);
  assert.ok(fit.lines.some((l) => l.text.includes('是否')));
  assert.ok(fit.lines.every((l) => !l.text.startsWith('？')));
  const text = 'Ready\n\n👩🏽‍💻 Café と确认';
  const rich = label({
    kind: 'rect',
    text,
    width: 210,
    height: 140,
    size: 28,
    marks: [{ format: 'italic', start: text.indexOf('Cafe'), end: text.indexOf('Cafe') + 5 }],
  });
  const lines = shapeLabelLayout(rich)!.lines;
  assert.deepEqual(lines.slice(0, 2), [
    { text: 'Ready', start: 0 },
    { text: '', start: 6 },
  ]);
  assert.ok(lines.some((l) => l.text.includes('👩🏽‍💻')));
  assert.ok(lines.some((l) => l.text.includes('Café')));
  for (const l of lines) assert.equal(text.slice(l.start, l.start + l.text.length), l.text);
  const svg = vector([rich]).svg;
  assert.match(svg, /font-style="italic">Café/);
  assert.equal((svg.match(/<text /g) ?? []).length, lines.length);
});
test('fitted labels are opt-in, resize from the original font, and flag omitted text', () => {
  const s = label({ kind: 'rect', width: 80, height: 52 });
  assert.equal(shapeLabelLayout({ ...s, fitText: undefined }), undefined);
  assert.equal(shapeLabelLayout({ ...s, text: '' }), undefined);
  const small = shapeLabelLayout(s)!;
  assert.ok(small.size < s.size);
  assert.equal(shapeLabelLayout({ ...s, width: 700, height: 200 })!.size, 30);
  assert.equal(s.size, 30);
  const dense = label({ text: '一二三四五六七八九十'.repeat(500), kind: 'rect', width: 72, height: 72 });
  const fit = shapeLabelLayout(dense)!;
  assert.ok(fit.truncated && fit.lines.at(-1)!.text.endsWith('…'));
  assert.equal(dense.text.length, 5000);
  assert.ok(shapeLabelLayout({ ...dense, width: 2, height: 2 })!.truncated);
});
test('fitted labels survive change shape, appearance, shared typography, review, undo and collaboration', () => {
  const card = label({ kind: 'rect', fitText: undefined }),
    board = new Board({ version: 1, title: 'Studio', shapes: [card] });
  const style = board.saveTextStyle('Title', card, ['proof']);
  const initial = board.graph(),
    peer = new Board(board.snapshot());
  board.update('proof', { fitText: true });
  assert.equal(board.get().textStyles![0].size, 30);
  assert.ok(changeShapes(board, ['proof'], 'triangle').ok);
  const changed = board.query()[0];
  assert.equal(changed.fitText, true);
  assert.equal(changed.textStyle, style);
  assert.equal(quickCard(changed, 'ellipse').fitText, true);
  assert.equal(quickCard(changed, 'note').fitText, undefined);
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
  assert.equal(reviewDocument(board.get()).shapes[0].fitText, true);
  peer.update('proof', { text: 'Revised by peer' });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  board.undo();
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(board.query()[0].text, 'Revised by peer');
  assert.equal(board.query()[0].fitText, undefined);
  assert.equal(board.query()[0].kind, 'rect');
  assert.equal(initial.entities.find((e) => e.id === 'shape:proof')!.properties.fitText, undefined);
});
test('fitted labels use projected layout width, retain local style overrides and reject invalid data', () => {
  const parent = shape('frame', 0, 0, {
    id: 'parent',
    width: 194,
    height: 190,
    padding: 12,
    layout: 'horizontal',
  });
  const s = label({ kind: 'rect', parent: 'parent', sizingX: 'fill', width: 700, height: 118 });
  const b = new Board({ version: 1, title: 'Review', shapes: [parent, s] });
  const displayed = projectScene(b.query()).find((i) => i.id === 'proof')!;
  assert.ok(shapeLabelLayout(displayed)!.size < shapeLabelLayout(s)!.size);
  assert.throws(() => b.update('proof', { fitText: 1 as unknown as boolean }));
  assert.throws(() => b.update('parent', { fitText: true }));
  const copy = label({ id: 'copy', kind: 'rect', fitText: undefined, instanceOf: 'proof' });
  b.edit([copy]);
  assert.equal(b.query({ instanceOf: 'proof' })[0].fitText, true);
  b.update('copy', { fitText: false });
  assert.equal(b.query({ instanceOf: 'proof' })[0].fitText, false);
  assert.equal(b.query({ parent: 'parent' })[0].fitText, true);
  b.undo();
  assert.equal(b.query({ instanceOf: 'proof' })[0].fitText, true);
});
