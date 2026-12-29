import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire } from '../src/model';
import type { Shape } from '../src/contract';
import { planStepRemoval } from '../src/remove-step';
import { prototypeFromNotes, reviewPrototype } from '../src/storyboard';
import { projectScene } from '../src/projection';
import { createsCycle } from '../src/connections';

const a = shape('rect', 0, 0, { text: 'Inspect', id: 'a', z: 1 });
const b = shape('note', 350, 0, { text: 'Pack', id: 'b', z: 2 });
const c = shape('ellipse', 700, 0, { text: 'Ship', id: 'c', z: 3 });
const left: Shape = {
  ...wire(a, b),
  id: 'in',
  z: 4,
  fromPort: 'right',
  dash: 'dash-dot',
  stroke: '#116677',
  weight: 5,
  startTip: 'diamond',
  autoRoute: true,
};
const right: Shape = { ...wire(b, c), id: 'out', z: 5, toPort: { u: 0, v: 0.5 }, endTip: 'arrow' };
const chain = [a, b, c, left, right];
const load = (shapes: Shape[] = chain) => new Board({ version: 1, title: 'Test', shapes });
const get = (board: Board, id: string) => board.get().shapes.find((s) => s.id === id)!;
test('step removal keeps a retargeted wire, still cascades deleted endpoints and still rejects conflicts', () => {
  const board = load(),
    before = board.graph();
  for (const [change, removed] of [
    [left, ['b']],
    [{ ...left, to: 'c' }, ['b', 'in']],
    [{ ...left, to: 'missing' }, ['b']],
  ] as [Shape, string[]][]) {
    assert.throws(() => board.edit([change], removed));
    assert.deepEqual(board.graph(), before);
  }
  board.edit([{ ...left, to: 'c' }], ['b']);
  assert.deepEqual(
    board.query({ kind: 'wire' }).map((s) => [s.id, s.to]),
    [['in', 'c']],
  );
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.edit([], ['b']);
  assert.equal(board.query({ kind: 'wire' }).length, 0);
});
test('step removal previews independently and keeps outer ports, tips, style, labels and pinned comments in one undo', () => {
  const board = load([
    a,
    b,
    c,
    left,
    { ...right, text: 'Approved', labelPercent: 74 },
    shape('comment', 5, 6, { id: 'pin', text: 'Keep', anchor: 'b', pin: { u: 0.5, v: 0.25 } }),
  ]);
  const before = board.graph(),
    pin = projectScene(board.get().shapes).find((s) => s.id === 'pin')!;
  let calls = 0;
  const plan = planStepRemoval(board, 'b', {
    rule(ctx) {
      calls++;
      assert.equal(ctx.previous?.id, 'in');
      assert.equal(ctx.wires.length, 0);
      assert.equal(ctx.label, 'Approved');
      assert.equal(ctx.dash, 'dash-dot');
      assert.equal(ctx.endTip, 'arrow');
      assert.equal(ctx.target.id, 'c');
      if (typeof ctx.toPort === 'object') ctx.toPort.u = 1;
    },
  });
  assert.ok(plan.ok);
  assert.ok(plan.previewSVG().includes('Ship'));
  assert.equal(calls, 0);
  plan.edge.to = 'a';
  plan.target.text = 'Never';
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  assert.deepEqual(plan.apply(), { ok: true });
  assert.equal(calls, 1);
  const edge = get(board, 'in');
  for (const k of ['id', 'stroke', 'weight', 'startTip', 'fromPort', 'dash', 'routing', 'autoRoute'] as const)
    assert.equal(edge[k], left[k]);
  assert.equal(edge.text, 'Approved');
  assert.equal(edge.labelPercent, 74);
  assert.equal(edge.to, 'c');
  assert.deepEqual(edge.toPort, right.toPort);
  assert.equal(edge.endTip, 'arrow');
  assert.equal(get(board, 'c').text, 'Ship');
  assert.equal(get(board, 'pin').anchor, undefined);
  assert.equal(get(board, 'pin').x, pin.x);
  assert.equal(get(board, 'pin').y, pin.y);
  const after = board.graph();
  assert.deepEqual(new Board(after).graph(), after);
  assert.equal(plan.apply().ok, false);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('step removal rejects ambiguous or protected routes without touching the board', () => {
  const bad: Shape[][] = [
    [...chain, { ...wire(a, b), hidden: true }],
    [a, b, c, left, { ...right, to: a.id }],
    [a, b, c, { ...left, text: 'Yes' }, { ...right, text: 'No' }],
    [a, b, c, { ...left, locked: true }, right],
    [a, b, c, left, { ...right, waypoints: [[20, 30]] }],
    [a, b, c, { ...left, bend: 37 }, right],
    [a, b, { ...c, hidden: true }, left, right],
    [a, { ...b, group: 'g' }, c, left, right],
    [a, { ...b, component: 'module' }, c, left, right],
    [...chain, wire(a, c)],
    [...chain, shape('button', 40, 200, { to: 'b' })],
  ];
  for (const shapes of bad) {
    const board = load(shapes),
      before = board.graph();
    assert.equal(planStepRemoval(board, 'b').ok, false);
    assert.deepEqual(board.graph(), before);
    assert.equal(board.canUndo(), false);
  }
});
test('step removal preserves distinct parallel labels, checks cycles and detects a board changed inside a rule', () => {
  const board = load([...chain, { ...wire(a, c), text: 'Direct' }, wire(c, a)]),
    before = board.graph();
  for (const rule of [
    () => {
      throw Error('no');
    },
    (ctx: Parameters<typeof createsCycle>[0]) => (createsCycle(ctx) ? 'Loop' : undefined),
  ]) {
    const p = planStepRemoval(board, 'b', { rule });
    assert.ok(p.ok);
    assert.equal(p.apply().ok, false);
    assert.deepEqual(board.graph(), before);
  }
  const stale = planStepRemoval(board, 'b');
  const p = planStepRemoval(board, 'b', {
    rule() {
      board.edit([{ ...c, text: 'Dispatch' }]);
      return undefined;
    },
  });
  assert.ok(p.ok && stale.ok);
  assert.equal(p.apply().ok, false);
  assert.equal(stale.apply().ok, false);
  assert.equal(get(board, 'c').text, 'Dispatch');
  assert.ok(get(board, 'b'));
  const next = planStepRemoval(board, 'b');
  assert.ok(next.ok && next.apply().ok);
  assert.equal(board.query({ kind: 'wire' }).length, 3);
});
test('step removal checks projected auto layout including locked siblings', () => {
  const frame = shape('frame', 55, 87, {
    id: 'lane',
    layout: 'horizontal',
    sizingX: 'hug',
    gap: 60,
    padding: 16,
  });
  const row = [a, b, c, shape('rect', 0, 0, { id: 'other', locked: true, z: 6 })].map((s) => ({
    ...s,
    parent: 'lane',
  }));
  const board = load([frame, ...row, left, right]);
  const bad = planStepRemoval(board, 'b');
  assert.ok(!bad.ok);
  assert.match(bad.reason, /locked/);
  board.edit([{ ...get(board, 'other'), locked: false }]);
  const before = projectScene(board.get().shapes).find((s) => s.id === 'c')!.x;
  const plan = planStepRemoval(board, 'b');
  assert.ok(plan.ok && plan.apply().ok);
  assert.equal(projectScene(board.get().shapes).find((s) => s.id === 'c')!.x, before - b.width - 60);
});
test('step removal redirects an unchanged generated button and preserves the detached screen artwork and future reviews', () => {
  const screens = prototypeFromNotes([a, b, c], chain);
  const frame = (id: string) => screens.find((s) => s.sourceNote === id)!;
  const button = screens.find((s) => s.sourceWire === 'in')!;
  const board = load([...chain, ...screens]);
  const before = board.graph();
  const plan = planStepRemoval(board, 'b');
  assert.ok(plan.ok);
  assert.equal(plan.detachedScreen, frame('b').id);
  assert.ok(plan.apply().ok);
  const changed = get(board, button.id);
  assert.equal(changed.to, frame('c').id);
  assert.equal(changed.sourceWire, 'in');
  assert.equal(changed.text, 'Ship');
  assert.equal(changed.storySlot?.value, 'Ship');
  const detached = get(board, frame('b').id);
  assert.equal(detached.sourceNote, undefined);
  assert.equal(detached.storyRoot, undefined);
  assert.ok(board.query().some((s) => s.parent === detached.id && s.text === 'Pack'));
  assert.doesNotThrow(() => reviewPrototype(board, frame('a').id));
  board.undo();
  assert.deepEqual(board.graph(), before);
  for (const patch of [{ text: 'Custom' }, { locked: true }, { sourceWire: undefined }]) {
    const edited = load([...chain, ...screens.map((s) => (s === button ? { ...s, ...patch } : s))]);
    assert.equal(planStepRemoval(edited, 'b').ok, false);
  }
});
