import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planFlowPrototype, prototypeStarts } from '../src/storyboard';

const step = (id: string, x: number, props: Partial<Shape> = {}) =>
  shape('rect', x, 0, { id, text: id, ...props });
const a = step('Draft', 0),
  b = step('Review', 320),
  c = step('Publish', 640);
const other = step('External', 0, { y: 300 });
const chain = [a, b, c, wire(a, b), wire(b, c)];

test('a terminal step finds its entry without changing the directed prototype or recording a selection', () => {
  const board = new Board({ version: 1, title: 'Release', shapes: chain });
  const before = board.graph();
  const { starts, suggested, entries } = prototypeStarts(board.get().shapes, c.id);
  assert.deepEqual(entries, [a.id]);
  assert.deepEqual(starts, [a.id, b.id]);
  assert.equal(suggested, a.id);
  assert.equal(prototypeStarts(chain, b.id).suggested, b.id);
  assert.deepEqual(prototypeStarts(chain, a.id).starts, [a.id]);
  assert.throws(() => planFlowPrototype(board, c.id), /Connect this step/);
  assert.deepEqual(planFlowPrototype(board, b.id).sources, [b.id, c.id]);
  const plan = planFlowPrototype(board, suggested!);
  assert.deepEqual(plan.sources, [a.id, b.id, c.id]);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  plan.apply();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('two independent entries require a choice while a branch that rejoins has one entry', () => {
  const merge = [...chain, other, wire(other, c), { ...wire(other, c), text: 'Another route' }];
  const result = prototypeStarts(merge, c.id);
  assert.equal(result.suggested, undefined);
  assert.deepEqual(new Set(result.entries), new Set([a.id, other.id]));
  assert.equal(result.starts.length, 3);
  assert.equal(prototypeStarts([...merge, wire(a, other)], c.id).suggested, a.id);
  const loop = [...chain, wire(b, a)];
  assert.equal(prototypeStarts(loop, c.id).suggested, undefined);
  assert.deepEqual(prototypeStarts(loop, c.id).starts, [b.id, a.id]);
  assert.equal(prototypeStarts(loop, a.id).suggested, a.id);
});

test('starting points respect direct links, page boundaries, locked frames and hidden or grouped sources', () => {
  const parent = shape('frame', 0, 0, { id: 'container' });
  const nested = [{ ...a, parent: parent.id, to: b.id }, b, c, wire(b, c)];
  assert.deepEqual(prototypeStarts([...nested, parent], c.id).starts, [a.id, b.id]);
  for (const props of [{ hidden: true }, { locked: true }, { sourceNote: a.id }, { group: 'g' }])
    assert.deepEqual(prototypeStarts([...nested, { ...parent, ...props }], c.id).starts, [b.id]);
  for (const props of [{ hidden: true }, { locked: true }, { page: 'elsewhere' }, { group: 'g' }]) {
    const blocked = [...chain, { ...other, ...props }, wire(other, c)];
    assert.deepEqual(prototypeStarts(blocked, c.id).starts, [a.id, b.id]);
    assert.deepEqual(prototypeStarts(blocked, other.id).starts, []);
  }
  const hidden = [...chain, other, { ...wire(other, b), hidden: true }];
  assert.deepEqual(prototypeStarts(hidden, c.id).starts, [a.id, b.id]);
  assert.deepEqual(prototypeStarts(hidden, 'missing').starts, []);
  assert.deepEqual(prototypeStarts(hidden, other.id).starts, []);
});

test('upstream traversal handles a long chain without recursion and never rewrites a stale plan', () => {
  const steps = Array.from({ length: 15000 }, (_, i) => step(String(i), i, { to: String(i + 1) }));
  const result = prototypeStarts(steps, '14999');
  assert.equal(result.suggested, '0');
  assert.equal(result.starts.length, 14999);
  const board = new Board({ version: 1, title: 'Release', shapes: chain });
  const plan = planFlowPrototype(board, prototypeStarts(board.get().shapes, c.id).suggested!);
  board.update(a.id, { locked: true });
  assert.throws(() => plan.apply(), /changed/);
  assert.deepEqual(prototypeStarts(board.get().shapes, c.id).starts, [b.id]);
  board.destroy();
});
