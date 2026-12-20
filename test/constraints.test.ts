import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape } from '../src/model';
import { constrainChild, constrainedEdits } from '../src/constraints';
test('nested frame constraints follow one resize and one undo', () => {
  const outer = shape('frame', 10, 10, { width: 400, height: 400 });
  const inner = shape('frame', 30, 20, {
    width: 340,
    height: 360,
    parent: outer.id,
    horizontal: 'stretch',
    vertical: 'scale',
  });
  const child = shape('button', 150, 260, { parent: inner.id, horizontal: 'end', vertical: 'end' });
  const items = [child, inner, outer];
  const board = new Board({ version: 1, title: 'anchors', shapes: items });
  const resize = { ...outer, width: 600, height: 500 };
  const edits = constrainedEdits(items, [resize]);
  const next = edits.find((s) => s.id === child.id)!;
  assert.equal(next.x, 350);
  assert.equal(next.y, 350);
  board.edit([resize]);
  assert.deepEqual(board.query({ kind: 'button' })[0], next);
  board.undo();
  assert.deepEqual(board.query({ kind: 'button' })[0], child);
  board.redo();
  assert.deepEqual(new Board(board.snapshot()).get(), board.get());
});
test('explicit changes, locks and auto layout take precedence', () => {
  const f = shape('frame', 0, 0),
    child = shape('note', 0, 0, { parent: f.id, horizontal: 'center' });
  const next = { ...f, width: f.width + 120 };
  assert.equal(constrainChild(child, f, next).x, 60);
  assert.equal(constrainedEdits([f, child], [next, { ...child, x: 7 }])[1].x, 7);
  assert.equal(constrainedEdits([f, { ...child, locked: true }], [next]).length, 1);
  assert.equal(constrainedEdits([f, child], [{ ...next, layout: 'grid' }]).length, 1);
});
