import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, firstSheet, type Shape } from '../src/model';
import { reviewQuickLinks } from '../src/quick-link';
import { createsCycle } from '../src/connections';

const make = (...shapes: Shape[]) =>
  new Board({ version: 1, title: 'Route', shapes, pages: [firstSheet, { id: 'other', name: 'Other' }] });
const card = (id: string, options: Partial<Shape> = {}) => shape('rect', 0, 0, { id, text: id, ...options });
test('quick link searches only available steps on the source page and retains frame and layer names', () => {
  const b = make(
    card('start'),
    card('x', { page: 'other' }),
    shape('frame', 0, 0, { id: 'f', text: 'Design' }),
    card('end', { parent: 'f', name: 'Final' }),
    shape('frame', 0, 0, { id: 'g', locked: true }),
    card('nested', { parent: 'g' }),
    card('hidden', { hidden: true }),
    card('locked', { locked: true }),
    shape('text', 0, 0),
  );
  const review = reviewQuickLinks(b, 'start');
  assert.deepEqual(
    review.targets.map((t) => [t.id, t.frame, t.name]),
    [['end', 'Design', 'Final']],
  );
  for (const id of ['start', 'x', 'f', 'hidden', 'nested', 'locked', 'unknown'])
    assert.equal(review.plan(id).ok, false);
  assert.equal(reviewQuickLinks(b, 'nested').targets.length, 0);
  b.destroy();
});
test('quick link previews a return, checks host rules only at commit and undoes just one wire', () => {
  const a = card('a'),
    b = card('b'),
    board = make(a, b, wire(a, b)),
    before = board.graph();
  const r = reviewQuickLinks(board, 'b'),
    plan = r.plan('a', { label: '  Try   again ', fromPort: 'bottom' });
  assert.ok(plan.ok);
  assert.equal(plan.edge.text, 'Try again');
  assert.equal(plan.edge.autoRoute, true);
  assert.deepEqual(board.graph(), before);
  const result = plan.apply((ctx) =>
    createsCycle(ctx) && ctx.label === 'Try again' && ctx.fromPort === 'bottom' ? 'No cycles' : undefined,
  );
  assert.deepEqual(result, { ok: false, reason: 'No cycles' });
  assert.deepEqual(board.graph(), before);
  const done = plan.apply();
  assert.ok(done.ok);
  assert.equal(done.edge.from, 'b');
  assert.equal(done.edge.to, 'a');
  assert.equal(done.edge.text, 'Try again');
  assert.equal(plan.apply().ok, false);
  const after = board.graph();
  assert.deepEqual(new Board(after).graph(), after);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  board.destroy();
});
test('quick link rejects hidden, unnamed and duplicate parallel routes while supporting distinct captions', () => {
  const a = card('a'),
    b = card('b');
  for (const existing of [{ text: 'Same' }, { text: '' }, { text: 'Hidden', hidden: true }]) {
    const board = make(a, b, { ...wire(a, b), ...existing });
    const r = reviewQuickLinks(board, 'a');
    assert.equal(r.plan('b').ok, false);
    assert.equal(r.plan('b', { label: ' Same ' }).ok, false);
    assert.equal(r.plan('b', { label: 'x'.repeat(26) }).ok, false);
    assert.equal(r.plan('b', { label: '🧩'.repeat(25) }).ok, existing.text === 'Same');
    board.destroy();
  }
});
test('a peer edit invalidates the local quick link without leaking a preview or overwriting a lock', () => {
  const b = make(card('a'), card('b')),
    peer = new Board(b.snapshot());
  const r = reviewQuickLinks(b, 'a'),
    plan = r.plan('b');
  assert.ok(plan.ok);
  peer.update('b', { locked: true });
  b.merge(peer.snapshot());
  assert.equal(r.current(), false);
  assert.equal(plan.apply().ok, false);
  assert.equal(r.plan('b').ok, false);
  assert.equal(b.query({ kind: 'wire' }).length, 0);
  assert.equal(reviewQuickLinks(b, 'a').targets.length, 0);
  b.destroy();
  peer.destroy();
});

test('both sides and path are previewed, checked by the host, saved and undone as one wire', () => {
  const a = card('a', { angle: Math.PI / 2 }),
    b = card('b', { x: 300, y: 200 });
  for (const routing of ['curve', 'straight', 'elbow'] as const) {
    const board = make(a, b),
      before = board.graph();
    const review = reviewQuickLinks(board, 'a');
    const result = review.plan('b', { routing, fromPort: 'bottom', toPort: 'left', label: 'Return' });
    assert.ok(result.ok);
    const ends = (edge: Shape) => [edge.fromPort, edge.toPort, edge.routing];
    assert.deepEqual(ends(result.edge), ['bottom', 'left', routing]);
    assert.deepEqual(
      result.apply(({ toPort }) => (toPort === 'left' ? 'Reserved' : undefined)),
      { ok: false, reason: 'Reserved' },
    );
    assert.deepEqual(board.graph(), before);
    const done = result.apply();
    assert.ok(done.ok);
    assert.deepEqual(ends(done.edge), ends(result.edge));
    const copy = new Board(board.graph());
    assert.deepEqual(ends(copy.query({ kind: 'wire' })[0]), ends(result.edge));
    board.undo();
    assert.deepEqual(board.graph(), before);
    copy.destroy();
    board.destroy();
  }
});

test('invalid route drafts leave no changes and automatic ends stay unbound', () => {
  const board = make(card('a'), card('b', { x: 400 }));
  const before = board.graph();
  const r = reviewQuickLinks(board, 'a');
  for (const invalid of [
    { toPort: 'middle' },
    { fromPort: 'x' },
    { routing: 'arc' },
    { dash: 'dotdot' },
    { dash: null },
  ]) {
    assert.equal(r.plan('b', invalid as never).ok, false);
  }
  assert.deepEqual(board.graph(), before);
  const plan = r.plan('b');
  assert.ok(plan.ok);
  const result = plan.apply();
  assert.ok(result.ok);
  assert.equal(result.edge.toPort, undefined);
  assert.equal(result.edge.fromPort, undefined);
  board.destroy();
});

test('every pattern works with all three routes, host validation, undo and a graph round trip', () => {
  const source = card('brief');
  const target = card('proof', { x: 420, y: 180 });
  for (const routing of ['straight', 'curve', 'elbow'] as const) {
    for (const dash of ['solid', 'dotted', 'short-dash', 'dashed', 'long-dash', 'dash-dot'] as const) {
      const board = make(source, target);
      const before = board.graph();
      const plan = reviewQuickLinks(board, source.id).plan(target.id, { dash, routing, label: 'Preview' });
      assert.ok(plan.ok);
      assert.equal(plan.edge.dash ?? 'solid', dash);
      assert.equal(plan.edge.routing, routing);
      assert.deepEqual(
        plan.apply((ctx) => (ctx.dash === dash && ctx.routing === routing ? 'Reserved pattern' : undefined)),
        { ok: false, reason: 'Reserved pattern' },
      );
      assert.deepEqual(board.graph(), before);
      const result = plan.apply();
      assert.ok(result.ok);
      assert.equal(result.edge.dash, plan.edge.dash);
      const copy = new Board(board.graph());
      assert.equal(copy.query({ kind: 'wire' })[0].dash ?? 'solid', dash);
      board.undo();
      assert.deepEqual(board.graph(), before);
      copy.destroy();
      board.destroy();
    }
  }
});

test('quick link accepts precise local positions and isolates the approved ports from callers and previews', () => {
  const board = make(card('a', { angle: 1.2 }), shape('ellipse', 340, 220, { id: 'b' }));
  const original = board.graph();
  const fromPort = { u: 1, v: 0.275 },
    toPort = { u: 0.2, v: 0.9 };
  const plan = reviewQuickLinks(board, 'a').plan('b', { fromPort, toPort, label: 'Review', dash: 'dotted' });
  assert.ok(plan.ok);
  fromPort.v = 0;
  toPort.u = 1;
  assert.deepEqual(plan.edge.fromPort, { u: 1, v: 0.275 });
  assert.deepEqual(plan.edge.toPort, { u: 0.2, v: 0.9 });
  if (typeof plan.edge.toPort === 'object') plan.edge.toPort.v = 0;
  const rejected = plan.apply((ctx) =>
    typeof ctx.toPort === 'object' && ctx.toPort.v === 0.9 ? 'Reserved' : undefined,
  );
  assert.deepEqual(rejected, { ok: false, reason: 'Reserved' });
  assert.deepEqual(board.graph(), original);
  const result = plan.apply();
  assert.ok(result.ok);
  assert.deepEqual(result.edge.fromPort, { u: 1, v: 0.275 });
  assert.deepEqual(result.edge.toPort, { u: 0.2, v: 0.9 });
  const copy = new Board(board.graph());
  assert.deepEqual(copy.query({ kind: 'wire' })[0].toPort, result.edge.toPort);
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.redo();
  assert.deepEqual(board.graph(), copy.graph());
  copy.destroy();
  board.destroy();
});

test('quick link rejects malformed positions on either end without adding a wire', () => {
  const board = make(card('a'), card('b', { x: 500 }));
  const before = board.graph();
  const review = reviewQuickLinks(board, 'a');
  for (const port of [
    null,
    {},
    [],
    { u: 0 },
    { u: 0, v: -0.1 },
    { u: 0, v: 1.1 },
    { u: NaN, v: 0 },
    { u: 0, v: Infinity },
    { u: 1, v: 0, extraneous: true },
  ]) {
    for (const field of ['fromPort', 'toPort']) {
      assert.equal(review.plan('b', { [field]: port }).ok, false);
    }
  }
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
