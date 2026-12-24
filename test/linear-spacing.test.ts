import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, wire, Board } from '../src/model';
import { linearSpacing, selectionSpacing } from '../src/align';
import { rotatedBounds } from '../src/viewport';

for (const direction of ['horizontal', 'vertical'] as const)
  test(
    'linear spacing along a ' + direction + ' selection uses visual edges and preserves paint order',
    () => {
      const h = direction === 'horizontal';
      const axis = h ? 'x' : 'y',
        size = h ? 'width' : 'height';
      const across = h ? 'y' : 'x';
      let start = -141.5;
      const cards = Array.from({ length: 7 }, (_, i) => {
        const s = shape(i === 6 ? 'ellipse' : 'rect', 10, 10, {
          id: 's' + i,
          angle: i * 0.27,
          width: 102 - i * 4,
          height: 87 + i * 7,
          z: 7 - i,
          text: 'Card ' + i,
        });
        const b = rotatedBounds(s);
        s[axis] += start - b[axis];
        start += b[size] + 30.5;
        return s;
      });
      const line = wire(cards[2], cards[3]);
      const board = new Board({ version: 1, title: 'Spacing', shapes: [...cards, line] });
      const before = board.graph();
      const row = linearSpacing(cards.slice().reverse());
      assert.ok(row);
      assert.equal(row.direction, direction);
      assert.equal(row.gap, 30.5);
      assert.ok(Math.abs(row.edge - (-141.5 + rotatedBounds(cards[0])[size])) < 1e-6);
      assert.deepEqual(row.edits(30.5), []);
      for (const value of [0, 5.25, 44, 138, 2000]) {
        const edits = row.edits(value);
        assert.equal(edits.length, cards.length - 1);
        const result = [cards[0], ...edits];
        assert.equal(selectionSpacing(result, direction)?.gap, value);
        for (const [i, s] of result.entries()) {
          assert.deepEqual({ ...s, [axis]: cards[i][axis] }, cards[i]);
          assert.equal(s[across], cards[i][across]);
        }
        assert.deepEqual(board.graph(), before);
        board.edit(edits);
        assert.deepEqual(board.graph().relations, before.relations);
        board.undo();
        assert.deepEqual(board.graph(), before);
      }
      board.destroy();
    },
  );
test('linear spacing excludes uneven and overlapping runs, grids, mixed parents and controlled layers', () => {
  const a = shape('note', 0, 0, { id: 'a', width: 100, height: 75 }),
    b = { ...a, id: 'b', x: 142 },
    c = { ...a, id: 'c', x: 284 };
  assert.equal(linearSpacing([c, b, a])?.gap, 42);
  assert.equal(linearSpacing([a, b])?.gap, 42);
  for (const patch of [
    { hidden: true },
    { locked: true },
    { group: 'g' },
    { page: 'second' },
    { parent: 'nested' },
    { x: 282 },
    { y: 80 },
    { x: 181 },
    { kind: 'frame' as const },
  ]) {
    assert.equal(linearSpacing([a, b, { ...c, ...patch }]), undefined);
  }
  for (const ns of [[], [a], [a, { ...b, y: 105 }], [a, b, { ...c, x: 0, y: 100 }]])
    assert.equal(linearSpacing(ns), undefined);
});

test('a shared edge with floating point residue reports a positive zero', () => {
  const first = shape('rect', 0, 0, { id: 'first', width: 200, height: 100 });
  const second = shape('rect', 200 - 1e-12, 0, { id: 'next', width: 100, height: 100 });
  assert.equal(linearSpacing([first, second])?.gap, 0);
  assert.equal(selectionSpacing([first, second], 'horizontal')?.gap, 0);
});
