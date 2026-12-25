import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planAlignment, type AlignmentOptions } from '../src/alignment';
import { firstSheet } from '../src/contract';
import { projectScene } from '../src/projection';
import { rotatedBounds, canvasOverviewBounds } from '../src/viewport';
import { alignmentViewport } from '../src/alignment-tools';
import { comment } from '../src/comments';
const [a, b, c] = ['draft', 'review', 'ship'].map((id, i) =>
  shape('rect', [16, 287, 629][i], [35, 190, 370][i], {
    id,
    z: i + 1,
    width: 110 + i * 14,
    height: 91 + i * 11,
    text: id,
    angle: [Math.PI / 2, Math.PI / 9, 0][i],
  }),
);
const ids = [a.id, b.id, c.id];
const boardOf = (...shapes: Shape[]) => new Board({ version: 1, title: 'Studio', shapes });
const get = (board: Board, id: string) => board.get().shapes.find((s) => s.id === id)!;
const world = (board: Board) => projectScene(board.get().shapes);
const eq = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
function align(board: Board, keys: string[], options: AlignmentOptions) {
  const p = planAlignment(board, keys, options);
  assert.ok(p.ok, p.ok ? '' : p.reason);
  assert.ok(p.apply().ok);
  return p;
}
test('alignment uses rotated visual edges and centers with a stationary key in any selection order', () => {
  for (const [i, horizontal] of (['left', 'center', 'right'] as const).entries()) {
    for (const [j, vertical] of (['top', 'middle', 'bottom'] as const).entries()) {
      const board = boardOf(a, b, c, wire(a, b), wire(b, c));
      const original = board.graph();
      const ref = get(board, b.id);
      const p = align(board, [c.id, b.id, a.id], { horizontal, vertical, reference: { keyId: b.id } });
      assert.deepEqual(
        p.moves.map((m) => m.id),
        [c.id, a.id],
      );
      const target = rotatedBounds(ref);
      for (const id of ids) {
        const r = rotatedBounds(get(board, id));
        eq(r.x + (r.width * i) / 2, target.x + (target.width * i) / 2);
        eq(r.y + (r.height * j) / 2, target.y + (target.height * j) / 2);
      }
      assert.deepEqual(get(board, b.id), ref);
      assert.deepEqual(board.graph().relations, original.relations);
      const after = board.graph();
      assert.deepEqual(new Board(after).graph(), after);
      board.undo();
      assert.deepEqual(board.graph(), original);
      board.redo();
      assert.deepEqual(board.graph(), after);
      assert.equal(align(board, ids, { horizontal, vertical, reference: { keyId: b.id } }).moves.length, 0);
    }
  }
});
test('alignment moves a complete group by one delta and a group key keeps every member fixed', () => {
  const one = { ...a, group: 'together' },
    two = { ...b, group: 'together' };
  const board = boardOf(one, two, c);
  const expected = canvasOverviewBounds([a, b]);
  assert.ok(!planAlignment(board, [a.id, c.id], { vertical: 'middle' }).ok);
  const first = align(board, ids, { reference: { keyId: b.id }, vertical: 'middle' });
  assert.deepEqual(
    first.moves.map((m) => m.id),
    [c.id],
  );
  eq(get(board, c.id).y + c.height / 2, expected.y + expected.height / 2);
  board.undo();
  const p = align(board, ids, { reference: { keyId: c.id }, horizontal: 'right' });
  assert.equal(p.moves.length, 2);
  eq(p.moves[0].dx, p.moves[1].dx);
  eq(get(board, b.id).x - get(board, a.id).x, b.x - a.x);
  assert.equal(get(board, a.id).group, one.group);
});
test('parent alignment moves a selection as a block in nested local coordinates and keeps a pin attached', () => {
  const frame = shape('frame', 540, -708, { id: 'host', z: 0, width: 1490, height: 940 });
  const inner = shape('frame', 35, 98, { id: 'child', z: 1, width: 950, height: 700, parent: 'host' });
  const pin = {
    ...comment(0, 0, 'Move with the artwork'),
    id: 'pin',
    anchor: 'draft',
    pin: { u: 0.5, v: 0.5 },
  };
  const board = boardOf(frame, inner, ...[a, b, c].map((s) => ({ ...s, parent: 'child' })), pin);
  const p = align(board, ids, { reference: 'parent', horizontal: 'right', vertical: 'bottom' });
  assert.equal(p.moves.length, 3);
  assert.ok(p.moves.every((m) => m.dx === p.moves[0].dx && m.dy === p.moves[0].dy));
  const extent = canvasOverviewBounds(world(board).filter((s) => ids.includes(s.id)));
  eq(extent.x + extent.width, frame.x + inner.x + inner.width);
  eq(extent.y + extent.height, frame.y + inner.y + inner.height);
  const note = world(board).find((s) => s.id === 'pin')!;
  eq(note.x, frame.x + inner.x + get(board, a.id).x + a.width / 2);
  eq(note.y, frame.y + inner.y + get(board, a.id).y + a.height / 2);
  board.undo();
  align(board, [b.id], { horizontal: 'center', vertical: 'middle' });
  eq(get(board, b.id).x + b.width / 2, inner.width / 2);
  eq(get(board, b.id).y + b.height / 2, inner.height / 2);
});
test('alignment moves selected frames once and leaves descendants untouched', () => {
  const f = shape('frame', 10, 10, { id: 'container', width: 200, height: 200, z: 0 });
  const board = boardOf(f, { ...a, parent: f.id }, c);
  const p = align(board, [a.id, f.id, c.id], { horizontal: 'right' });
  assert.deepEqual(
    p.moves.map((i) => i.id),
    [f.id],
  );
  assert.equal(get(board, a.id).x, a.x);
  eq(get(board, f.id).x + f.width, c.x + c.width);
});
test('alignment refuses mixed scopes, unavailable or partial targets, invalid axes and constrained children', () => {
  const board = boardOf(a, b, c);
  const before = board.graph();
  for (const keys of [[], [a.id], ['missing', b.id], [a.id, a.id]])
    assert.ok(!planAlignment(board, keys, { horizontal: 'left' }).ok);
  for (const options of [
    {},
    { horizontal: 'top' as never },
    { vertical: 'left' as never },
    { horizontal: 'left', reference: 'parent' },
    { vertical: 'top', reference: { keyId: 'gone' } },
  ] as AlignmentOptions[])
    assert.ok(!planAlignment(board, ids, options).ok);
  for (const override of [{ locked: true }, { hidden: true }])
    assert.ok(!planAlignment(boardOf({ ...a, ...override }, b, c), ids, { horizontal: 'left' }).ok);
  assert.deepEqual(board.graph(), before);
  const other = new Board({
    version: 1,
    title: 'Pages',
    pages: [firstSheet, { id: 'other', name: 'Other', position: 1 }],
    shapes: [a, b, { ...c, page: 'other' }],
  });
  assert.ok(!planAlignment(other, ids, { horizontal: 'right' }).ok);
  for (const override of [{ layout: 'horizontal' as const }, { locked: true }, { hidden: true }]) {
    const f = shape('frame', 0, 0, { ...override, id: 'host' });
    const nested = boardOf(f, { ...a, parent: f.id }, b);
    assert.ok(!planAlignment(nested, [a.id], { horizontal: 'left' }).ok);
    assert.ok(!planAlignment(nested, [a.id, b.id], { vertical: 'top' }).ok);
  }
});
test('a peer revision invalidates an alignment and undo only reverts the confirmed move', () => {
  const board = boardOf(a, b, c);
  const peer = new Board(board.snapshot());
  const p = planAlignment(board, ids, { vertical: 'top' });
  assert.ok(p.ok);
  peer.update('review', { text: 'Peer', y: 225 });
  board.merge(peer.snapshot());
  assert.ok(!p.apply().ok);
  const merged = board.graph();
  align(board, ids, { vertical: 'middle', reference: { keyId: 'review' } });
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), board.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), merged);
  assert.deepEqual(peer.graph(), merged);
});
test('the alignment dock leaves room for the whole selection at phone and landscape sizes', () => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [680, 820],
  ]) {
    const frame = { width, height },
      side = width > 680;
    const view = { zoom: { value: 2 }, scrollX: -123, scrollY: 128 };
    const bounds = canvasOverviewBounds([a, b, c]);
    const next = alignmentViewport(view, bounds, frame, side),
      z = next.zoom.value;
    assert.ok((bounds.x + next.scrollX) * z >= (side ? 84 : 16) - 0.01);
    assert.ok((bounds.y + next.scrollY) * z >= (side ? 84 : 196) - 0.01);
    assert.ok((bounds.x + next.scrollX + bounds.width) * z <= width - (side ? 224 : 16) + 0.01);
    assert.ok((bounds.y + next.scrollY + bounds.height) * z <= height - (side ? 84 : 156) + 0.01);
    assert.equal(view.zoom.value, 2);
  }
});
