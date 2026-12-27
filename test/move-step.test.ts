import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire } from '../src/model';
import type { Shape } from '../src/contract';
import { planStepMove, stepDestinations } from '../src/move-step';
import { prototypeFromNotes, reviewPrototype } from '../src/storyboard';
import { projectScene } from '../src/projection';
import { createsCycle } from '../src/connections';

const [a, x, b, c, d] = ['Ready', 'Inspect', 'Pack', 'Label', 'Dispatch'].map((text, i) =>
  shape(i === 1 ? 'note' : 'rect', i * 340, 0, { text, id: 'axbcd'[i], width: 140, height: 100, z: i + 1 }),
);
const first: Shape = {
  ...wire(a, x),
  id: 'in',
  z: 6,
  text: 'Yes',
  fromPort: 'right',
  toPort: 'left',
  endTip: 'circle',
  dash: 'dash-dot',
  stroke: '#108877',
  weight: 4,
};
const last: Shape = {
  ...wire(x, b),
  id: 'out',
  z: 7,
  text: 'OK',
  endTip: 'diamond',
  toPort: { u: 0, v: 0.25 },
};
const dest: Shape = {
  ...wire(c, d),
  id: 'line',
  z: 8,
  autoRoute: true,
  endTip: 'arrow',
  text: 'Send',
  labelPercent: 25,
  toPort: { u: 0, v: 0.75 },
};
const base = [a, x, b, c, d, first, last, dest];
const load = (shapes = base) => new Board({ version: 1, title: 'Move', shapes });
const get = (board: Board, id: string) => board.query().find((s) => s.id === id)!;
test('move step keeps card, pinned thread, wire IDs and captions. Each target keeps its endpoint and tip', () => {
  const board = load([
    ...base,
    shape('comment', 0, 0, { id: 'pin', anchor: 'x', pin: { u: 0.5, v: 0.5 }, text: 'Keep' }),
  ]);
  const before = board.graph();
  assert.deepEqual(stepDestinations(board.query(), 'x'), [
    { edgeId: 'line', from: 'Label', to: 'Dispatch', label: 'Send' },
  ]);
  const plan = planStepMove(board, 'x', 'line');
  assert.ok(plan.ok);
  assert.equal(plan.redirects, 0);
  assert.equal(board.canUndo(), false);
  const svg = plan.previewSVG();
  assert.ok(svg.includes('Inspect') && svg.includes('Send'));
  assert.deepEqual(
    plan.edges.map((e) => [e.id, e.from, e.to, e.text, e.toPort, e.endTip]),
    [
      ['in', 'a', 'b', 'Yes', last.toPort, 'diamond'],
      ['line', 'c', 'x', 'Send', 'left', 'circle'],
      ['out', 'x', 'd', 'OK', dest.toPort, 'arrow'],
    ],
  );
  plan.edges[0].to = 'c';
  plan.card.text = 'Not applied';
  plan.preview.length = 0;
  assert.deepEqual(board.graph(), before);
  assert.equal(plan.previewSVG(), svg);
  assert.ok(plan.apply().ok);
  assert.equal(plan.apply().ok, false);
  assert.equal(get(board, 'in').to, 'b');
  assert.equal(get(board, 'in').dash, 'dash-dot');
  assert.equal(get(board, 'x').text, 'Inspect');
  assert.equal(get(board, 'pin').anchor, 'x');
  const world = projectScene(board.query());
  assert.equal(world.find((s) => s.id === 'pin')!.x, get(board, 'x').x + 70);
  const after = board.graph();
  assert.deepEqual(new Board(after).graph(), after);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('move step checks the final graph for all three host rules and commits none on denial or a stale draft', () => {
  const board = load(),
    before = board.graph();
  const calls: string[] = [];
  const plan = planStepMove(board, 'x', 'line', {
    rule(ctx) {
      calls.push(ctx.previous!.id);
      assert.equal(ctx.wires.length, 2);
      assert.ok(!ctx.wires.some((s) => s.id === ctx.previous!.id));
      assert.equal(createsCycle(ctx), false);
      assert.equal(ctx.source.id, ctx.previous?.from);
      assert.equal(ctx.label, ctx.previous?.text);
      if (ctx.previous!.id === 'out') return 'No dispatch';
    },
  });
  assert.ok(plan.ok);
  assert.equal(calls.length, 0);
  assert.deepEqual(plan.apply(), { ok: false, reason: 'No dispatch' });
  assert.deepEqual(calls, ['in', 'line', 'out']);
  assert.deepEqual(board.graph(), before);
  const stale = planStepMove(board, 'x', 'line', {
    rule() {
      board.edit([{ ...a, text: 'Changed' }]);
      return undefined;
    },
  });
  assert.ok(stale.ok);
  assert.equal(stale.apply().ok, false);
  assert.equal(plan.apply().ok, false);
  assert.equal(get(board, 'in').to, 'x');
  assert.equal(get(board, 'a').text, 'Changed');
});
test('move step leaves hidden branches, duplicate paths, custom controls and locks alone', () => {
  for (const shapes of [
    [...base, { ...wire(x, d), hidden: true }],
    [...base, { ...wire(a, b), text: 'Yes' }],
    ...[
      { ...x, locked: true },
      { ...x, group: 'team' },
      { ...first, bend: 11 },
      { ...last, waypoints: [[3, 8]] as [number, number][] },
      { ...dest, hidden: true },
      { ...c, locked: true },
      { ...dest, locked: true },
    ].map((t) => base.map((s) => (s.id === t.id ? t : s))),
  ]) {
    const board = load(shapes);
    assert.equal(planStepMove(board, 'x', 'line').ok, false);
    assert.equal(board.canUndo(), false);
  }
  const parallel = load([...base, { ...wire(c, d), text: 'Priority', id: 'second' }]);
  assert.deepEqual(
    stepDestinations(parallel.query(), 'x')
      .map((s) => s.edgeId)
      .sort(),
    ['line', 'second'],
  );
  assert.equal(planStepMove(parallel, 'x', 'line', { percent: Infinity }).ok, false);
  const move = planStepMove(parallel, 'x', 'second', { percent: 70 });
  assert.ok(move.ok && move.apply().ok);
  assert.equal(get(parallel, 'line').to, 'd');
  assert.equal(get(parallel, 'second').to, 'x');
});
test('move step reorders horizontal, vertical and grid slots, preserving fixed frame bounds and locked siblings', () => {
  for (const layout of ['horizontal', 'vertical', 'grid'] as const) {
    const frame = shape('frame', 100, 40, {
      id: 'lane',
      width: 1100,
      height: 1100,
      padding: 12,
      gap: 20,
      layout,
    });
    const members = [a, x, b, c, d].map((s) => ({ ...s, parent: 'lane' }));
    const board = load([frame, ...members, first, last, dest]);
    const original = board.graph();
    const plan = planStepMove(board, 'x', 'line');
    assert.ok(plan.ok, JSON.stringify(plan));
    assert.equal(plan.layout?.mode, layout);
    assert.ok(plan.apply().ok);
    const after = projectScene(board.query());
    assert.deepEqual(
      after
        .filter((s) => s.parent === 'lane')
        .sort((s, t) => s.z - t.z)
        .map((s) => s.id),
      ['a', 'b', 'c', 'x', 'd'],
    );
    for (const s of plan.preview.filter((s) => s.kind !== 'wire')) {
      const actual = after.find((t) => t.id === s.id)!;
      assert.deepEqual([s.x, s.y], [actual.x, actual.y]);
    }
    board.undo();
    assert.deepEqual(board.graph(), original);
    board.edit([{ ...get(board, 'b'), locked: true }]);
    assert.equal(planStepMove(board, 'x', 'line').ok, false);
  }
});
test('move step redirects the three original actions without replacing screens or accepting customized navigation', () => {
  const flow = [a, x, b, d, first, last, { ...dest, from: 'b' }];
  const screens = prototypeFromNotes([a, x, b, d], flow);
  const board = load([...flow, ...screens]);
  const before = board.graph();
  const plan = planStepMove(board, 'x', 'line');
  assert.ok(plan.ok);
  assert.equal(plan.redirects, 3);
  assert.ok(plan.apply().ok);
  for (const w of plan.edges) {
    const action = screens.find((s) => s.sourceWire === w.id)!;
    const updated = get(board, action.id);
    assert.equal(updated.to, screens.find((s) => s.sourceNote === w.to)!.id);
    assert.equal(updated.sourceWire, w.id);
    assert.equal(updated.text, w.text);
    assert.equal(updated.fill, action.fill);
  }
  assert.doesNotThrow(() => reviewPrototype(board, screens.find((s) => s.sourceNote === 'a')!.id));
  board.undo();
  assert.deepEqual(board.graph(), before);
  for (const patch of [{ text: 'Custom action' }, { locked: true }, { hidden: true }]) {
    const custom = load([...flow, ...screens.map((s) => (s.sourceWire === 'line' ? { ...s, ...patch } : s))]);
    assert.equal(planStepMove(custom, 'x', 'line').ok, false);
  }
});
