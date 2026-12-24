import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, Board, wire, type Shape } from '../src/model';
import { gridSelection } from '../src/align';
import { gridOrder } from '../src/grid-order';
import { comment } from '../src/comments';
import { commentLocation, projectScene } from '../src/projection';
import { rotatedBounds } from '../src/viewport';

const cards = Array.from({ length: 8 }, (_, i) =>
  shape('rect', 50 + (i % 3) * 128, 75 + Math.floor(i / 3) * 94, {
    id: 'card' + i,
    width: 100,
    height: 70,
    text: 'Item ' + i,
    z: 10 - i,
  }),
);
const apply = (items: Shape[], edits: Shape[]) => items.map((s) => edits.find((e) => e.id === s.id) ?? s);

test('grid swap uses the original cells and stops at the short final row', () => {
  const g = gridOrder([...cards].reverse())!;
  assert.equal(g.columns, 3);
  assert.equal(g.rows, 3);
  assert.deepEqual(
    g.ids,
    cards.map((s) => s.id),
  );
  assert.equal(g.neighbor(0, 'top'), -1);
  assert.equal(g.neighbor(2, 'right'), -1);
  assert.equal(g.neighbor(3, 'left'), -1);
  assert.equal(g.neighbor(5, 'bottom'), -1);
  assert.equal(g.neighbor(7, 'right'), -1);
  assert.equal(g.neighbor(4, 'bottom'), 7);
  assert.equal(g.neighbor(7, 'top'), 4);
  assert.equal(g.destination(163, 156), 0);
  assert.equal(g.destination(164, 157), 4);
  assert.equal(g.destination(9999, 9999), 7);
  assert.equal(g.destination(-200, -120), 0);
  assert.equal(g.destination(NaN, 50), -1);
  for (const target of [-1, 0, 0.2, 8, Infinity]) assert.deepEqual(g.move('card0', target), []);
  assert.deepEqual(g.move('none', 1), []);
  const edits = g.move('card1', 4);
  assert.deepEqual(edits, [
    { ...cards[4], y: 75 },
    { ...cards[1], y: 169 },
  ]);
  assert.deepEqual(gridOrder(apply(cards, edits))!.move('card1', 1), [cards[1], cards[4]]);
});

test('grid swap follows a linked card and pin through one undo, redo and graph reload', () => {
  const pin = {
    ...comment(0, 0, 'Keep this'),
    ...commentLocation({ x: 200, y: 82 }, cards[1]),
    id: 'pin',
    z: 20,
  };
  const board = new Board({ version: 1, title: 'Proof', shapes: [...cards, pin, wire(cards[0], cards[1])] });
  const before = board.graph();
  const edits = gridOrder(cards)!.move('card1', 7);
  assert.deepEqual(before, board.graph());
  board.edit(edits);
  const after = board.graph();
  assert.deepEqual(after.relations, before.relations);
  const byId = new Map(projectScene(board.query()).map((s) => [s.id, s]));
  assert.equal(byId.get('pin')!.y, 270);
  const copy = new Board(after);
  assert.deepEqual(copy.graph(), after);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  copy.destroy();
  board.destroy();
});

test('grid swap keeps uneven slot gaps and reflows only positions after unequal height and width changes', () => {
  const mixed = cards.map((s, i) => ({ ...s, width: 75 + i * 5, height: 50 + i * 2, parent: 'page-frame' }));
  const g = gridOrder(mixed)!;
  const next = apply(mixed, g.move('card0', 6));
  assert.equal(next[6].x, 50);
  assert.equal(next[6].y, 75);
  assert.equal(next[1].x, 208);
  assert.equal(next[3].y, 177);
  assert.equal(next[0].y, 271);
  assert.equal(next[7].x, 148);
  const back = apply(next, gridOrder(next)!.move('card0', 0));
  assert.deepEqual(back, mixed);
});

test('grid swap accepts Apply grid with rotated mixed shapes and round trips every destination', () => {
  const input = cards.map((s, i) => ({ ...s, angle: i * 0.18, width: 70 + i * 9, height: 62 + i * 5 }));
  for (const gap of [0, 4.5, 83]) {
    const grid = apply(input, gridSelection(input, 3, gap));
    const g = gridOrder(grid)!;
    for (const card of grid)
      for (const [i, id] of g.ids.entries()) {
        const b = rotatedBounds(grid.find((s) => s.id === id)!);
        assert.equal(g.destination(b.x + b.width / 2, b.y + b.height / 2), i);
        const next = apply(grid, g.move(card.id, i));
        const second = gridOrder(next)!;
        assert.equal(second.ids[i], card.id);
        const restored = apply(next, second.move(card.id, g.ids.indexOf(card.id)));
        for (const [j, s] of restored.entries()) {
          assert.ok(Math.hypot(s.x - grid[j].x, s.y - grid[j].y) < 1e-6);
          assert.deepEqual({ ...s, x: grid[j].x, y: grid[j].y }, grid[j]);
        }
      }
  }
});

test('grid swap rejects ambiguous rows, overlap, controlled layers and bad coordinates', () => {
  for (const patch of [
    { id: 'card2' },
    { group: 'g' },
    { parent: 'frame' },
    { page: 'other' },
    { locked: true },
    { hidden: true },
    { layoutLink: 'x' },
    { kind: 'comment' as const },
    { height: 102 },
    { x: NaN },
    { width: 0 },
    { y: 76 },
    { x: 51 },
  ]) {
    assert.equal(gridOrder([{ ...cards[0], ...patch }, ...cards.slice(1)]), undefined);
  }
  for (const invalid of [
    cards.slice(0, 3),
    cards.filter((_, i) => i !== 3),
    cards.filter((_, i) => i !== 5),
    [cards[0], cards[3], cards[6]],
  ])
    assert.equal(gridOrder(invalid), undefined);
});

test('grid gaps pin each row start and the top row, and never flatten a short row', () => {
  const grid = gridOrder([...cards].reverse())!;
  assert.deepEqual(
    [grid.horizontal.edge, grid.horizontal.gap, grid.vertical.edge, grid.vertical.gap],
    [150, 28, 145, 24],
  );
  assert.deepEqual(grid.horizontal.edits(28), []);
  assert.deepEqual(grid.vertical.edits(24), []);
  for (const axis of [grid.horizontal, grid.vertical]) {
    for (const bad of [-1, NaN, Infinity, 1e8, 5e7]) assert.deepEqual(axis.edits(bad), []);
  }
  const a = apply(cards, grid.horizontal.edits(0));
  const b = apply(a, gridOrder(a)!.vertical.edits(10.5));
  assert.deepEqual(
    b,
    cards.map((s, i) => ({ ...s, x: 50 + (i % 3) * 100, y: 75 + Math.floor(i / 3) * 80.5 })),
  );
  assert.deepEqual(gridOrder(b)!.ids, grid.ids);
});

test('mixed gaps stay mixed on the untouched axis including after a swap', () => {
  const mixed = cards.map((s, i) => ({ ...s, width: 77 + i, height: 41 + i }));
  const grid = gridOrder(mixed)!;
  assert.equal(grid.horizontal.gap, undefined);
  assert.equal(grid.vertical.gap, undefined);
  const h = apply(mixed, grid.horizontal.edits(7.5));
  assert.equal(gridOrder(h)!.vertical.gap, undefined);
  const v = apply(mixed, grid.vertical.edits(0));
  assert.equal(gridOrder(v)!.horizontal.gap, undefined);
  assert.deepEqual(
    v.map((s) => s.y),
    [75, 75, 75, 118, 118, 118, 164, 164],
  );
  const hv = apply(h, gridOrder(h)!.vertical.edits(0));
  assert.deepEqual(hv, apply(v, gridOrder(v)!.horizontal.edits(7.5)));
  const swapped = gridOrder(apply(hv, gridOrder(hv)!.move('card2', 7)))!;
  assert.equal(swapped.horizontal.gap, 7.5);
  assert.equal(swapped.vertical.gap, 0);
});

test('rotated visual edges give independent decimal gaps without position drift', () => {
  const shapes = cards.map((s, i) => ({ ...s, angle: i * 0.4, width: 53 + i * 7, parent: 'free' }));
  const packed = apply(shapes, gridSelection(shapes, 3, 0));
  const g = gridOrder(packed)!;
  assert.equal(g.vertical.gap, 0);
  assert.equal(g.horizontal.gap, 0);
  for (const axis of [g.horizontal, g.vertical]) {
    const next = apply(packed, axis.edits(9.25));
    const measured = gridOrder(next)![axis.direction];
    assert.equal(measured.gap, 9.25);
    assert.deepEqual(measured.edits(9.25), []);
    const key = axis.direction === 'horizontal' ? 'x' : 'y';
    for (const [i, s] of next.entries()) assert.deepEqual({ ...s, [key]: packed[i][key] }, packed[i]);
  }
});

test('grid gap updates preserve the document, anchors and other shapes across undo and reload', () => {
  const extra = shape('rect', 500, 10, { id: 'extra' });
  const board = new Board({
    version: 1,
    title: 'Space',
    shapes: [...cards, extra, wire(cards[0], cards[4])],
  });
  const before = board.graph();
  board.edit(gridOrder(cards)!.vertical.edits(91));
  const after = board.graph();
  assert.deepEqual(after.relations, before.relations);
  const copy = new Board(after);
  assert.deepEqual(copy.graph(), after);
  assert.equal(gridOrder(copy.query().filter((s) => s.id.startsWith('card')))!.vertical.gap, 91);
  assert.deepEqual(
    copy.query().find((s) => s.id === 'extra'),
    board.query().find((s) => s.id === 'extra'),
  );
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  board.destroy();
  copy.destroy();
});
