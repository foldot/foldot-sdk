import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire } from '../src/model';
import { comment } from '../src/comments';
import { deletePage } from '../src/pages';
function sync(a: Board, b: Board) {
  const left = a.snapshot(),
    right = b.snapshot();
  a.merge(right);
  b.merge(left);
  assert.deepEqual(a.graph(), b.graph());
  const copy = new Board(a.snapshot());
  assert.deepEqual(a.graph(), copy.graph());
  copy.destroy();
}
test('offline wiring to a deleted node stays exportable and undo restores the connection', () => {
  const x = shape('note', 0, 0),
    y = shape('note', 300, 0);
  const a = new Board({ version: 1, title: 'case', shapes: [x, y] }),
    b = new Board(a.snapshot());
  a.edit([], [x.id]);
  b.edit([wire(y, x), { ...y, to: x.id }]);
  sync(a, b);
  assert.equal(a.query().length, 1);
  assert.equal(a.query()[0].to, undefined);
  b.update(y.id, { text: 'Still editable' });
  sync(a, b);
  a.undo();
  sync(a, b);
  assert.equal(b.query({ kind: 'wire' }).length, 1);
  assert.equal(b.query({ kind: 'note' }).find((s) => s.id === y.id)?.to, x.id);
});
test('deleting a thread concurrently with replying does not leave dangling edges', () => {
  const root = comment(100, 200, 'Question');
  const a = new Board({ version: 1, title: 'case', shapes: [root] }),
    b = new Board(a.snapshot());
  a.edit([], [root.id]);
  b.edit([comment(0, 0, 'Reply', undefined, root)]);
  sync(a, b);
  assert.equal(b.query().length, 0);
  a.undo();
  sync(a, b);
  assert.equal(b.query().length, 2);
});
test('concurrent additions on deleted pages are retained on a recovered page', () => {
  const a = new Board({
    version: 1,
    title: 'case',
    shapes: [],
    pages: [
      { id: 'first', name: 'A' },
      { id: 'second', name: 'B' },
    ],
  });
  const b = new Board(a.snapshot());
  deletePage(a, 'second');
  b.edit([shape('note', 1, 2, { page: 'second', text: 'Keep this' })]);
  sync(a, b);
  assert.equal(b.get().pages?.[1].name, 'Recovered page');
  assert.equal(a.get().shapes[0].text, 'Keep this');
  a.undo();
  sync(a, b);
  assert.equal(b.get().pages?.[1].name, 'B');
});
