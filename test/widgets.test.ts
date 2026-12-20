import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board } from '../src/model';
import { defineWidget } from '../src/widgets';
const widget = defineWidget<{ title: string; score: number; tags: string[] }>({
  id: 'progress',
  label: 'Add progress',
  fallback: () => 'Progress',
  initial: () => ({ title: 'Order', score: 1, tags: ['early'] }),
  parse(input) {
    const value = input as { title: string; score: number; tags: string[] };
    if (typeof value?.title !== 'string' || !Number.isFinite(value.score) || !Array.isArray(value.tags))
      throw Error('Invalid data');
    return value;
  },
  render: () => null,
});
test('typed widget fields merge and undo independently and survive graph exchange', () => {
  const s = widget.create(20, 100),
    a = new Board({ version: 1, title: 'widgets', shapes: [s] }),
    b = new Board(a.snapshot());
  widget.update(a, s.id, { score: 2 });
  widget.update(b, s.id, { title: 'New' });
  b.merge(a.join(b.snapshot())!);
  const read = (board: Board) => widget.read(board.query()[0]);
  assert.deepEqual(read(a), { title: 'New', score: 2, tags: ['early'] });
  assert.deepEqual(read(b), read(new Board(a.graph())));
  a.undo();
  assert.equal(read(a).score, 1);
  assert.equal(read(a).title, 'New');
  const before = a.graph();
  assert.throws(() => widget.update(a, s.id, { score: NaN }));
  assert.deepEqual(before, a.graph());
});
import { shape } from '../src/model';
import { exportWidgets } from '../src/export-widgets';
import { vector } from '../src/scene';
test('custom export keeps rotation, links and fallback isolated', () => {
  const s = shape('embed', 200, 200, {
    width: 100,
    height: 100,
    component: 'test',
    text: 'Fallback',
    angle: Math.PI / 2,
    opacity: 0.5,
  });
  const part = shape('text', 0, 0, { width: 20, height: 20, text: 'Printed & safe', size: 2, opacity: 0.8 });
  const extensions = { test: { label: 'test', create: () => s, picture: () => [part] } };
  const flat = exportWidgets([s], extensions);
  assert.equal(flat[0].id, s.id);
  assert.equal(flat[1].x, 280);
  assert.equal(flat[1].y, 200);
  assert.equal(flat[1].opacity, 0.4);
  assert.match(vector([s], undefined, extensions).svg, /Printed &amp; safe/);
  assert.equal(
    exportWidgets([s], {
      test: {
        ...extensions.test,
        picture: () => {
          throw Error('render');
        },
      },
    })[0],
    s,
  );
  assert.equal(exportWidgets([s], { test: { ...extensions.test, picture: () => [s] } })[0], s);
  assert.equal(s.text, 'Fallback');
});
