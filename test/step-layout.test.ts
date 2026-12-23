import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planConnectorStep } from '../src/insert-step';
import { projectScene, frameScene, vector } from '../src/scene';

function fixture(overrides: Partial<Shape> = {}, reverse = false, extra: Shape[] = []) {
  const f = shape('frame', 120, 90, {
    id: 'work',
    width: 560,
    height: 168,
    layout: 'horizontal',
    padding: 24,
    gap: 48,
    crossAlign: 'center',
    z: 1,
    ...overrides,
  });
  const a = shape('rect', 50, 75, { id: 'a', text: 'Write', width: 120, height: 80, parent: f.id, z: 10 });
  const b = shape('rect', 330, 25, { id: 'b', text: 'Publish', width: 120, height: 80, parent: f.id, z: 50 });
  const w = { ...wire(reverse ? b : a, reverse ? a : b), id: 'flow', text: 'Ready', z: 99 };
  return new Board({ version: 1, title: 'Studio', shapes: [f, a, b, w, ...extra] });
}
const scene = (b: Board) => new Map(projectScene(b.get().shapes).map((s) => [s.id, s]));
function order(b: Board) {
  return b
    .get()
    .shapes.filter((s) => s.parent === 'work' && !s.hidden)
    .map((s) => s.id);
}
function expectPreview(b: Board, id: string, preview: Shape[]) {
  const after = scene(b);
  for (const s of preview.filter((s) => s.kind !== 'wire')) {
    const actual = after.get(s.id)!;
    for (const key of ['x', 'y', 'width', 'height'] as const)
      assert.equal(actual[key], s[key], id + ' ' + s.id + ' ' + key);
  }
}
test('insert step lays out between siblings, keeps the graph and undoes both links with one edit', () => {
  const board = fixture(),
    before = board.graph(),
    plan = planConnectorStep(board, 'flow', { text: 'Review', kind: 'diamond' });
  assert.ok(plan.ok && plan.layout);
  assert.equal(plan.layout.mode, 'horizontal');
  assert.equal(plan.layout.requiresExpansion, false);
  assert.equal(plan.layout.slots, 1);
  assert.deepEqual(board.graph(), before);
  assert.deepEqual([plan.card.x, plan.card.y, plan.card.parent], [192, 44, 'work']);
  assert.ok(plan.apply().ok);
  assert.deepEqual(order(board), ['a', plan.card.id, 'b']);
  expectPreview(board, plan.card.id, plan.preview);
  const after = board.graph();
  assert.deepEqual(new Board(after).graph(), after);
  const map = scene(board),
    members = frameScene([...map.values()], map.get('work')!);
  assert.equal(members.filter((s) => s.kind === 'wire').length, 2);
  assert.ok(vector(members).svg.includes('Review'));
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('insert step follows vertical reflow in reverse direction, nested hug sizes and fill widths', () => {
  const outer = shape('frame', 130, 90, {
    id: 'root',
    layout: 'vertical',
    sizingX: 'hug',
    sizingY: 'hug',
    padding: 16,
    z: 0,
  });
  const board = fixture({ layout: 'vertical', sizingY: 'hug', width: 240, parent: outer.id }, true, [outer]);
  board.update('b', { sizingX: 'fill' });
  const before = scene(board).get('root')!;
  const plan = planConnectorStep(board, 'flow');
  assert.ok(plan.ok && plan.layout);
  assert.equal(plan.incoming.from, 'b');
  assert.equal(plan.outgoing.to, 'a');
  assert.equal(plan.card.sizingX, 'fill');
  assert.ok(plan.apply().ok);
  const map = scene(board);
  assert.deepEqual(order(board), ['a', plan.card.id, 'b']);
  assert.equal(map.get('root')!.height, before.height + 128);
  assert.equal(map.get(plan.card.id)!.width, 192);
  expectPreview(board, plan.card.id, plan.preview);
});
test('insert step wraps to a new grid row, requires opt-in for fixed size, and leaves room state untouched on rejection', () => {
  const board = fixture({ width: 336, height: 128, layout: 'grid', rowGap: 20 }),
    peer = new Board(board.snapshot());
  const before = board.graph();
  const blocked = planConnectorStep(board, 'flow');
  assert.ok(!blocked.ok && blocked.layout?.requiresExpansion);
  assert.equal(blocked.layout.after.height, 228);
  const denied = planConnectorStep(board, 'flow', {
    expandFrame: true,
    rule: ({ target }) => (target.id === 'b' ? 'Stop' : undefined),
  });
  assert.ok(denied.ok && !denied.apply().ok);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  const plan = planConnectorStep(board, 'flow', { expandFrame: true });
  assert.ok(plan.ok && plan.apply().ok);
  assert.equal(scene(board).get('work')!.height, 228);
  assert.equal(scene(board).get('b')!.y, 214);
  expectPreview(board, plan.card.id, plan.preview);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), board.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), before);
});
test('insert step skips hidden layers, chooses gaps from either end and handles equal layer order', () => {
  for (const reverse of [false, true]) {
    const extras = [
      shape('rect', 0, 0, { id: 'along', width: 84, height: 64, parent: 'work', z: 32 }),
      shape('rect', 0, 0, { id: 'hidden', hidden: true, parent: 'work', z: 22 }),
    ];
    const board = fixture({ sizingX: 'hug' }, reverse, extras);
    board.update('b', { z: 32 });
    const ids = order(board);
    const plan = planConnectorStep(board, 'flow', { slot: 1 });
    assert.ok(plan.ok && plan.layout);
    assert.equal(plan.layout.slots, 2);
    assert.ok(plan.apply().ok);
    ids.splice(reverse ? ids.indexOf('b') : 1, 0, plan.card.id);
    assert.deepEqual(order(board), ids);
    expectPreview(board, plan.card.id, plan.preview);
    assert.equal(planConnectorStep(board, 'flow', { slot: 0 }).ok, false);
  }
});
test('insert step leaves fixed frames and locked siblings alone and blocks stale plans', () => {
  const board = fixture({ width: 352 });
  const before = board.graph();
  const blocked = planConnectorStep(board, 'flow');
  assert.ok(!blocked.ok && blocked.layout);
  assert.equal(blocked.layout.after.width, 504);
  assert.deepEqual(board.graph(), before);
  const plan = planConnectorStep(board, 'flow', { expandFrame: true });
  assert.ok(plan.ok);
  board.update('b', { text: 'Changed' });
  assert.ok(!plan.apply().ok);
  assert.equal(board.get().shapes.length, 4);
  const other = fixture({ sizingX: 'hug' }, false, [
    shape('rect', 0, 0, { id: 'tail', parent: 'work', z: 70, locked: true }),
  ]);
  const unavailable = planConnectorStep(other, 'flow');
  assert.ok(!unavailable.ok);
  assert.match(unavailable.reason, /Unlock/);
});

test('auto layout insert step in a wrapped grid uses distinct positions from either direction and stops at locked ancestors', () => {
  for (const reverse of [false, true]) {
    const mid = shape('rect', 0, 0, { id: 'x', width: 120, height: 80, parent: 'work', z: 30 });
    const board = fixture({ layout: 'grid', width: 336, height: 236, rowGap: 28 }, reverse, [mid]);
    for (const slot of [1, 2]) {
      const plan = planConnectorStep(board, 'flow', { slot });
      assert.ok(plan.ok && plan.layout);
      assert.equal(plan.layout.slots, 2);
      assert.ok(plan.apply('Proof').ok);
      assert.equal(order(board).indexOf(plan.card.id), reverse ? 3 - slot : slot);
      expectPreview(board, plan.card.id, plan.preview);
      board.undo();
    }
    board.update('work', { locked: true });
    assert.equal(planConnectorStep(board, 'flow', { slot: 2, expandFrame: true }).ok, false);
  }
});
test('auto layout insert step does not push a growing frame out of a fixed outer frame', () => {
  const outer = shape('frame', 0, 0, { id: 'root', width: 500, height: 300 });
  const board = fixture({ x: 24, y: 16, width: 336, height: 160, parent: outer.id, sizingX: 'hug' }, false, [
    outer,
  ]);
  const plan = planConnectorStep(board, 'flow', { expandFrame: true });
  assert.ok(!plan.ok);
  assert.match(plan.reason, /enclosing/);
  assert.equal(board.canUndo(), false);
});
test('auto layout insert step keeps the cards in the same nested branches and projects a shared sibling', () => {
  const nested = [
    shape('frame', 0, 0, { id: 'left', parent: 'work', width: 160, height: 112, z: 10 }),
    shape('frame', 0, 0, { id: 'right', parent: 'work', width: 160, height: 112, z: 60 }),
  ];
  const board = fixture({ sizingX: 'hug', sizingY: 'hug' }, false, nested);
  board.update('a', { parent: 'left', x: 10, y: 15 });
  board.update('b', { parent: 'right', x: 10, y: 15 });
  const plan = planConnectorStep(board, 'flow');
  assert.ok(plan.ok);
  assert.equal(plan.card.parent, 'work');
  assert.ok(plan.apply().ok);
  expectPreview(board, plan.card.id, plan.preview);
  assert.deepEqual(order(board), ['left', plan.card.id, 'right']);
});

test('auto layout insert step prevents fill collapse and asks before growing a fixed row', () => {
  const board = fixture({ width: 88, height: 300, gap: 16 });
  for (const id of ['a', 'b']) board.update(id, { sizingX: 'fill' });
  const before = board.graph();
  const blocked = planConnectorStep(board, 'flow', { kind: 'note' });
  assert.ok(!blocked.ok && blocked.layout?.requiresExpansion);
  assert.deepEqual(board.graph(), before);
  const plan = planConnectorStep(board, 'flow', { kind: 'note', expandFrame: true });
  assert.ok(plan.ok && plan.apply().ok);
  const map = scene(board);
  for (const id of ['a', 'b', plan.card.id]) assert.ok(map.get(id)!.width >= plan.card.size + 20);
  expectPreview(board, plan.card.id, plan.preview);
  board.undo();
  assert.deepEqual(board.graph(), before);
});

test('auto layout insert step uses only the required extra space for text and leaves normal Fill rows fixed', () => {
  for (const width of [82, 88, 120, 240, 480]) {
    const board = fixture({ width, height: 300, gap: 16 });
    for (const id of ['a', 'b']) board.update(id, { sizingX: 'fill' });
    const plan = planConnectorStep(board, 'flow', { kind: 'note', expandFrame: true });
    assert.ok(plan.ok && plan.layout);
    assert.equal(plan.layout.after.width, Math.max(width, 48 + 2 * 16 + 3 * (plan.card.size + 20)));
    assert.equal(plan.layout.requiresExpansion, width < 212);
  }
});

test('insert step lets an editor recover from a blocked gap without moving a locked layer', () => {
  const middle = shape('rect', 0, 0, {
    id: 'proof',
    parent: 'work',
    width: 100,
    height: 64,
    z: 20,
    locked: true,
  });
  const board = fixture({ sizingX: 'hug' }, false, [middle]);
  const blocked = planConnectorStep(board, 'flow', { slot: 1 });
  assert.ok(!blocked.ok);
  assert.deepEqual(blocked.gap, { slot: 1, slots: 2 });
  const next = planConnectorStep(board, 'flow', { slot: 2 });
  assert.ok(next.ok && next.apply().ok);
  assert.deepEqual(order(board), ['a', 'proof', next.card.id, 'b']);
});

test('existing step insertion in a fixed grid requires consent and does not count the moved card twice', () => {
  const old = shape('rect', 580, 300, { id: 'review', text: 'Proof', width: 120, height: 80, z: 70 });
  const b = fixture({ layout: 'grid', width: 348, height: 140, gap: 40 }, false, [old]);
  const before = b.graph();
  const need = planConnectorStep(b, 'flow', { existingId: 'review' });
  assert.ok(!need.ok && need.layout?.requiresExpansion);
  assert.deepEqual(b.graph(), before);
  const plan = planConnectorStep(b, 'flow', { existingId: 'review', expandFrame: true });
  assert.ok(plan.ok && plan.layout?.requiresExpansion);
  assert.equal(plan.layout.clearance, undefined);
  assert.ok(plan.apply().ok);
  assert.deepEqual(order(b), ['a', 'review', 'b']);
  expectPreview(b, 'review', plan.preview);
  assert.equal(b.query().length, 6);
  b.undo();
  assert.deepEqual(b.graph(), before);
});

test('reuse a sibling in either layout direction, keeping its sizing through reordering', () => {
  for (const reverse of [true, false]) {
    const old = shape('note', 500, 240, {
      id: 'review',
      text: 'Proof',
      parent: 'work',
      width: 100,
      height: 80,
      z: 80,
      sizingX: 'fixed',
    });
    const b = fixture({ width: 600 }, reverse, [old]);
    const before = b.graph();
    const plan = planConnectorStep(b, 'flow', { existingId: 'review' });
    assert.ok(plan.ok);
    assert.ok(plan.apply().ok);
    assert.deepEqual(order(b), ['a', 'review', 'b']);
    assert.equal(b.query().find((s) => s.id === 'review')?.sizingX, 'fixed');
    expectPreview(b, 'review', plan.preview);
    b.undo();
    assert.deepEqual(b.graph(), before);
  }
});
