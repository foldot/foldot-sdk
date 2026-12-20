import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, foldedTopics } from '../src/model';
import { topic, layoutTopics } from '../src/topics';
import { vector } from '../src/scene';
import { copyFragment, pasteFragment } from '../src/fragment';
test('topic branches are portable, acyclic and respect folding', () => {
  const root = topic(10, 20, 'Plan'),
    a = topic(0, 0, 'First', root),
    b = topic(0, 0, 'Second', root),
    c = topic(0, 0, 'Third', a);
  const items = layoutTopics([root, a, b, c], a.id);
  const board = new Board({ title: 'ideas', version: 1, shapes: items });
  assert.equal(board.graph().relations.filter((r) => r.kind === 'branchOf').length, 3);
  assert.ok(items.find((s) => s.id === a.id)!.x > root.x + root.width);
  const copy = pasteFragment(copyFragment(items, [a.id]));
  assert.equal(copy.length, 2);
  assert.equal(copy[0].branchOf, undefined);
  assert.equal(copy[1].branchOf, copy[0].id);
  assert.throws(() => board.update(root.id, { branchOf: c.id }));
  board.update(a.id, { collapsed: true });
  assert.ok(foldedTopics(board.query()).has(c.id));
  assert.ok(!vector(board.query()).svg.includes('Third'));
  const fresh = new Board(board.graph());
  assert.equal(fresh.query().length, 4);
  board.undo();
  assert.ok(vector(board.query()).svg.includes('Third'));
});
