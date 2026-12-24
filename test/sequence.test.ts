import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planSequence, type SequenceOrder } from '../src/sequence';
import { planFlowPrototype } from '../src/storyboard';
import { createsCycle } from '../src/connections';
import { comment } from '../src/comments';
const names = ['draft', 'proof', 'print', 'bind', 'dry', 'send'];
const cards = names.map((id, i) =>
  shape(i % 2 ? 'note' : 'rect', 60 + (i % 3) * 268, 130 + Math.floor(i / 3) * 205, {
    id,
    width: 155,
    height: 95,
    z: 8 - i,
    text: id,
  }),
);
const boardOf = (items: Shape[] = cards) => new Board({ version: 1, title: 'Studio', shapes: items });
function plan(b: Board, order: SequenceOrder = 'rows') {
  const p = planSequence(b, names.slice().reverse(), { order });
  assert.ok(p.ok);
  return p;
}
test('sequence order uses reading bands, columns, alternating rows or explicit selection order', () => {
  const b = boardOf();
  const before = b.graph();
  assert.deepEqual(plan(b).ids, names);
  assert.deepEqual(plan(b, 'columns').ids, ['draft', 'bind', 'proof', 'dry', 'print', 'send']);
  assert.deepEqual(plan(b, 'snake').ids, ['draft', 'proof', 'print', 'send', 'dry', 'bind']);
  assert.deepEqual(plan(b, 'selection').ids, [...names].reverse());
  const p = plan(b);
  assert.ok(p.previewSVG().includes('proof'));
  assert.deepEqual(b.graph(), before);
  assert.ok(p.added.every((s) => s.routing === 'curve' && s.autoRoute));
  b.destroy();
});
test('one commit preserves source cards, comments and graph order through a prototype, undo, redo and reload', () => {
  const b = boardOf([...cards, { ...comment(100, 50, 'Check'), anchor: 'print' }]);
  const before = b.graph();
  const p = plan(b, 'snake');
  const ids = [...p.ids];
  p.added[0].to = 'bind';
  p.ids.reverse();
  assert.ok(p.apply().ok);
  const after = b.graph();
  assert.deepEqual(
    after.entities.filter((s) => s.type !== 'wire'),
    before.entities,
  );
  assert.deepEqual(planFlowPrototype(b, ids[0]).sources, ids);
  assert.equal(plan(b, 'snake').added.length, 0);
  const copy = new Board(after);
  assert.deepEqual(copy.graph(), after);
  assert.deepEqual(planFlowPrototype(copy, ids[0]).sources, ids);
  assert.ok(!p.apply().ok);
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.redo();
  assert.deepEqual(b.graph(), after);
  b.destroy();
  copy.destroy();
});
test('existing links, labels, parallel connectors and branches remain unchanged', () => {
  const one = { ...wire(cards[0], cards[1], 'elbow'), text: 'Check', locked: true };
  const two = { ...wire(cards[0], cards[1]), text: 'Again' };
  const branch = wire(cards[0], cards[3]);
  const b = boardOf([cards[0], { ...cards[1], to: 'print' }, ...cards.slice(2), one, two, branch]);
  const p = planSequence(b, names, { routing: 'straight' });
  assert.ok(p.ok);
  assert.equal(p.added.length, 3);
  assert.equal(p.reused, 2);
  assert.equal(p.other, 1);
  assert.ok(p.added.every((s) => s.routing === 'straight' && !s.autoRoute));
  const before = b.graph();
  assert.ok(p.apply().ok);
  const again = plan(b);
  assert.equal(again.added.length, 0);
  assert.ok(again.apply().ok);
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.destroy();
});
test('sequence refuses invalid selections, equal IDs, hidden connectors and inaccessible layers', () => {
  for (const patch of [{ hidden: true }, { locked: true }, { kind: 'text' as const }, { group: 'keep' }]) {
    const b = boardOf([{ ...cards[0], ...patch }, ...cards.slice(1)]);
    assert.ok(!planSequence(b, names).ok);
    b.destroy();
  }
  const b = boardOf([...cards, { ...wire(cards[0], cards[1]), hidden: true }]);
  for (const ids of [[], ['draft'], ['draft', 'draft'], ['none', 'dry'], names])
    assert.ok(!planSequence(b, ids).ok);
  assert.ok(!planSequence(b, ['print', 'bind'], { order: 'bad' as SequenceOrder }).ok);
  assert.ok(!planSequence(b, ['print', 'bind'], { routing: 'bad' as Shape['routing'] }).ok);
  b.destroy();
});
test('sequence uses world positions in nested frames and keeps selection on a single page', () => {
  const outer = shape('frame', 900, 400, { id: 'outer', z: 1 }),
    inner = shape('frame', 50, 5, { id: 'inner', z: 2, parent: outer.id });
  const right = { ...cards[0], parent: inner.id, x: 0, y: 0, angle: 0.31 };
  const left = { ...cards[1], y: 400 };
  const c = { ...cards[2], page: 'other' };
  const b = new Board({
    version: 1,
    title: 'Nest',
    pages: [
      { id: 'first', name: 'A' },
      { id: 'other', name: 'B' },
    ],
    shapes: [outer, inner, right, left, c],
  });
  const p = planSequence(b, ['draft', 'proof']);
  assert.ok(p.ok);
  assert.deepEqual(p.ids, ['proof', 'draft']);
  assert.ok(!planSequence(b, ['draft', 'print']).ok);
  b.update('outer', { locked: true });
  assert.ok(!p.apply().ok);
  assert.ok(!planSequence(b, ['draft', 'proof']).ok);
  b.destroy();
});
test('all proposed wires participate in connection rules and a rejection adds nothing', () => {
  const b = boardOf([...cards, wire(cards[5], cards[0])]);
  const before = b.graph();
  let calls = 0;
  const p = planSequence(b, names, {
    rule: (c) => {
      calls++;
      assert.equal(c.wires.length, 5);
      (c.source as Shape).text = 'private';
      if (c.source.id === 'print' && createsCycle(c)) return 'No loops';
    },
  });
  assert.ok(p.ok);
  assert.equal(calls, 0);
  assert.deepEqual(p.apply(), { ok: false, reason: 'No loops' });
  assert.equal(calls, 3);
  assert.deepEqual(b.graph(), before);
  b.destroy();
});
test('a concurrent label edit invalidates the plan before or during validation', () => {
  const b = boardOf();
  const p = plan(b);
  b.update('draft', { text: 'Revised' });
  assert.ok(!p.apply().ok);
  const q = planSequence(b, names, {
    rule: () => {
      b.update('proof', { text: 'Peer' });
      return undefined;
    },
  });
  assert.ok(q.ok);
  assert.ok(!q.apply().ok);
  assert.equal(b.query().length, 6);
  assert.equal(b.query().find((s) => s.id === 'proof')!.text, 'Peer');
  b.destroy();
});
