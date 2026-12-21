import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, firstSheet, shape, wire } from '../src/model';
import { publishGroup, instantiateGroup } from '../src/component-groups';

test('publish and insert a linked group with internal wires across pages', () => {
  const a = shape('note', 10, 20, { text: 'A', z: 1 }),
    b = shape('note', 300, 20, { text: 'B', z: 2 });
  const board = new Board({
    title: 'Cards',
    version: 1,
    pages: [firstSheet, { id: 'next', name: 'Next' }],
    shapes: [a, b, wire(a, b)],
  });
  const group = publishGroup(board, [a.id, b.id]);
  const copy = instantiateGroup(board, group, 500, 600, 'next');
  board.edit(copy);
  const [one, two] = board.query({ page: 'next', kind: 'note' });
  assert.notEqual(one.group, group);
  assert.equal(one.group, two.group);
  const edge = board.query({ page: 'next', kind: 'wire' })[0];
  assert.equal(edge.from, one.id);
  assert.equal(edge.to, two.id);
  board.update(a.id, { text: 'Changed' });
  assert.equal(board.query({ instanceOf: a.id })[0].text, 'Changed');
  board.update(two.id, { text: 'Local' });
  board.update(b.id, { text: 'Changed again' });
  assert.equal(board.query({ instanceOf: b.id })[0].text, 'Local');
  const restored = new Board(board.snapshot());
  assert.deepEqual(restored.graph(), board.graph());
  restored.destroy();
  board.update(a.id, { hidden: true });
  assert.throws(() => instantiateGroup(board, group, 0, 0));
  board.destroy();
});
test('partial and locked groups do not become library groups', () => {
  const a = shape('rect', 0, 0, { group: 'one' }),
    b = shape('rect', 100, 0, { group: 'one' }),
    c = shape('note', 250, 0);
  const board = new Board({ version: 1, title: 'Selection', shapes: [a, b, c] });
  assert.throws(() => publishGroup(board, [a.id, c.id]));
  board.update(b.id, { locked: true });
  assert.throws(() => publishGroup(board, [a.id, b.id]));
  assert.equal(board.query().filter((s) => s.library).length, 0);
  board.destroy();
});

test('nested group copies project to the new page, drop external links and detach on source deletion', () => {
  const frame = shape('frame', 600, 420, { z: 1 });
  const outside = shape('rect', 1100, 40, { z: 2 });
  const a = shape('button', 10, 20, { parent: frame.id, to: outside.id, z: 3 });
  const b = shape('rect', 240, 20, { parent: frame.id, z: 4 });
  const board = new Board({
    version: 1,
    title: 'Nested',
    shapes: [frame, outside, a, b, wire(a, b), wire(b, outside)],
  });
  const group = publishGroup(board, [a.id, b.id]);
  const copy = instantiateGroup(board, group, 0, 0);
  assert.equal(copy.length, 3);
  assert.equal(copy[0].parent, undefined);
  assert.equal(copy[0].to, undefined);
  assert.equal(copy[1].x - copy[0].x, 230);
  board.edit(copy);
  const initial = board.graph();
  board.edit([], [a.id, b.id]);
  assert.equal(board.query().find((s) => s.id === copy[0].id)?.instanceOf, undefined);
  assert.ok(board.query().some((s) => s.id === copy[2].id));
  board.undo();
  assert.deepEqual(board.graph(), initial);
  board.destroy();
});
