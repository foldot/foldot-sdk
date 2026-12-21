import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, firstSheet, toGraph } from '../src/model';
import { pageFragment, placeFragment } from '../src/transfer';
import { comment } from '../src/comments';
import { projectScene } from '../src/scene';
test('portable selections keep internal edges and projected colors without unrelated content', () => {
  const outer = shape('frame', 500, 100);
  const main = shape('note', 0, 0, { page: 'other', text: 'Master' });
  const a = shape('note', 40, 10, { parent: outer.id, text: 'A', style: 'sea', library: true });
  const b = shape('note', 350, 10, { parent: outer.id, instanceOf: main.id });
  const hidden = shape('frame', 0, 0, { hidden: true, parent: outer.id });
  const secret = shape('note', 35, 20, { parent: hidden.id, text: 'Hidden note' });
  const board = new Board({
    version: 1,
    title: 'Private board',
    styles: [{ id: 'sea', name: 'Private style', fill: '#123456' }],
    pages: [firstSheet, { id: 'other', name: 'Private page' }],
    shapes: [outer, main, a, b, hidden, secret, wire(a, b), wire(b, secret), comment(0, 0, 'Discuss')],
  });
  const data = pageFragment(board.get(), 'first', [outer.id]);
  const graph = toGraph(data);
  assert.equal(data.shapes.length, 4);
  assert.doesNotMatch(JSON.stringify(graph), /Private|Discuss|Hidden note|instanceOf|library|sea/);
  assert.equal(data.shapes.find((s) => s.id === a.id)?.fill, '#123456');
  assert.equal(data.shapes.find((s) => s.id === b.id)?.text, 'Master');
  const single = pageFragment(board.get(), 'first', [a.id]);
  assert.equal(single.shapes[0].x, 540);
  const placed = placeFragment(data, projectScene(board.get().shapes), { x: 680, y: 220 });
  const second = placeFragment(data, [], { x: 0, y: 0 }, { x: 200, y: 150 });
  assert.equal(new Set([...placed, ...second].map((s) => s.id)).size, 8);
  const edge = placed.find((s) => s.kind === 'wire')!;
  assert.ok(placed.some((s) => s.id === edge.from));
  assert.ok(placed.some((s) => s.id === edge.to));
  board.edit(placed);
  const copy = new Board(board.snapshot());
  assert.deepEqual(copy.graph(), board.graph());
  board.undo();
  assert.equal(board.get().shapes.length, 9);
  board.destroy();
  copy.destroy();
});
