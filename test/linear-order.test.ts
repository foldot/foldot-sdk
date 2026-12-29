import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, wire, Board } from '../src/model';
import { linearOrder } from '../src/linear-order';
import { comment } from '../src/comments';
import { commentLocation, projectScene } from '../src/projection';
import { rotatedBounds } from '../src/viewport';

for (const direction of ['horizontal', 'vertical'] as const) {
  test(
    'reorder selection ' +
      direction +
      ' keeps rotated bounds, individual gaps, layer order, links and comments',
    () => {
      const h = direction === 'horizontal',
        axis = h ? 'x' : 'y',
        size = h ? 'width' : 'height';
      let edge = -319.5;
      const gaps = [0, 24.5, 124.25, 8, 90.25, 31.75];
      const cards = gaps.map((gap, i) => {
        const s = shape(i === 2 ? 'note' : 'rect', 0, 0, {
          id: 's' + i,
          angle: i * 0.24,
          width: 80 + i * 9,
          height: 105 - i * 4,
          z: 9 - i,
          text: 'Item ' + i,
        });
        const box = rotatedBounds(s);
        s[axis] += edge - box[axis];
        edge += gap + box[size];
        return s;
      });
      const a = cards[0],
        links = cards.slice(1).map((s, i) => ({ ...wire(cards[i], s), id: 'w' + i, z: 20 + i }));
      const pin = {
        ...comment(0, 0, 'Review'),
        id: 'pin',
        z: 30,
        ...commentLocation({ x: a.x + 13, y: a.y + 12 }, a),
      };
      const b = new Board({ version: 1, title: 'Studio', shapes: [...cards, ...links, pin] });
      const old = b.graph();
      const run = linearOrder(cards.slice().reverse());
      assert.ok(run);
      assert.equal(run.direction, direction);
      assert.deepEqual(
        run.ids,
        cards.map((s) => s.id),
      );
      const edits = run.move(a.id, 4);
      assert.equal(edits.length, 5);
      assert.deepEqual(old, b.graph());
      b.edit(edits);
      const after = b.graph();
      assert.deepEqual(after.relations, old.relations);
      assert.deepEqual(
        after.entities.map((s) => s.id),
        old.entities.map((s) => s.id),
      );
      const items = projectScene(b.query());
      const byId = new Map(items.map((s) => [s.id, s]));
      const moved = cards
        .map((s) => byId.get(s.id)!)
        .sort((a, b) => rotatedBounds(a)[axis] - rotatedBounds(b)[axis]);
      assert.deepEqual(
        moved.map((s) => s.id),
        ['s1', 's2', 's3', 's4', 's0', 's5'],
      );
      const boxes = moved.map(rotatedBounds);
      assert.ok(Math.abs(boxes[0][axis] + 319.5) < 1e-6);
      for (const [i, r] of boxes.slice(1).entries())
        assert.ok(Math.abs(r[axis] - boxes[i][axis] - boxes[i][size] - gaps[i]) < 1e-6);
      for (const s of edits) {
        const initial = cards.find((x) => x.id === s.id)!;
        assert.deepEqual({ ...s, [axis]: initial[axis] }, initial);
      }
      assert.ok(Math.abs(byId.get('pin')![axis] - byId.get('s0')![axis] - (h ? 13 : 12)) < 1e-6);
      b.undo();
      assert.deepEqual(b.graph(), old);
      b.redo();
      assert.deepEqual(b.graph(), after);
      b.destroy();
    },
  );
}
test('reorder selection compares original slots even for very different widths and reversible moves', () => {
  const cards = [
    shape('rect', 50, 0, { id: 'large', width: 400 }),
    ...Array.from({ length: 6 }, (_, i) => shape('rect', 456 + i * 34, 3, { id: 'n' + i, width: 24 })),
  ];
  const run = linearOrder(cards)!;
  assert.equal(run.destination('large', 0), 0);
  for (const [i, s] of cards.entries()) {
    for (const [j, t] of cards.entries()) {
      const d = t.x + t.width / 2 - s.x - s.width / 2;
      assert.equal(run.destination(s.id, d), j);
      const edits = run.move(s.id, j);
      const changed = cards.map((c) => edits.find((v) => v.id === c.id) ?? c);
      const next = linearOrder(changed)!;
      assert.equal(next.ids[j], s.id);
      const reverse = next.move(s.id, i);
      assert.deepEqual(
        changed.map((c) => reverse.find((v) => v.id === c.id) ?? c),
        cards,
      );
    }
  }
  assert.equal(run.destination('missing', 90), -1);
  assert.equal(run.destination('large', NaN), -1);
  for (const n of [-1, 0, 1.5, 7, Infinity]) assert.deepEqual(run.move('large', n), []);
  assert.deepEqual(run.move('missing', 1), []);
});
test('reorder selection rejects overlapping, mixed-parent, hidden, controlled and duplicate layers', () => {
  const a = shape('note', 0, 10, { id: 'a', width: 140, height: 100 }),
    b = { ...a, id: 'b', x: 160, parent: 'frame' };
  assert.deepEqual(linearOrder([b, { ...a, parent: 'frame' }])?.ids, ['a', 'b']);
  for (const patch of [
    {},
    { parent: 'other' },
    { id: 'a' },
    { parent: undefined, x: 128 },
    { parent: undefined, y: 200 },
    { parent: undefined, locked: true },
    { parent: undefined, hidden: true },
    { parent: undefined, group: 'test' },
    { parent: undefined, page: 'second' },
    { parent: undefined, kind: 'frame' as const },
  ]) {
    assert.equal(linearOrder([a, { ...b, ...patch }]), undefined);
  }
  assert.equal(linearOrder([a, a]), undefined);
  assert.equal(linearOrder([a, wire(a, { ...b, parent: undefined })]), undefined);
  assert.equal(linearOrder([a]), undefined);
});
