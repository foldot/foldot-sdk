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
