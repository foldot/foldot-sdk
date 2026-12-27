import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire } from '../src/model';
import type { Shape } from '../src/contract';
import { planStepMove, stepDestinations } from '../src/move-step';
import { planStepRemoval } from '../src/remove-step';
import { diagramPaths } from '../src/connector';
import { projectScene } from '../src/projection';

const [a, x, b, c, d] = ['Draft', 'Review', 'Send', 'Approve', 'Print'].map((text, i) =>
  shape('rect', [80, 516, 952, 80, 952][i], i < 3 ? 204 : 568, {
    text,
    id: 'axbcd'[i],
    width: 164,
    height: 96,
    z: i + 1,
  }),
);
const first: Shape = {
  ...wire(a, x),
  id: 'one',
  z: 6,
  bend: -88,
  stroke: '#116677',
  weight: 4,
  fromPort: 'right',
};
const last: Shape = {
  ...wire(x, b),
  id: 'two',
  z: 7,
  waypoints: [[0, -88]],
  toPort: 'left',
  endTip: 'diamond',
};
const line: Shape = {
  ...wire(c, d),
  id: 'dest',
  z: 8,
  waypoints: [
    [-210, 88],
    [210, 88],
  ],
  text: 'Priority',
  labelPercent: 20,
};
const load = (edges: Shape[] = [first, last, line], cards: Shape[] = [a, x, b, c, d]) =>
  new Board({ version: 1, title: 'Routes', shapes: [...cards, ...edges] });
const paths = (board: Board) =>
  diagramPaths(board.query({ kind: 'wire' }), new Map(projectScene(board.query()).map((s) => [s.id, s])));
const get = (board: Board, id: string) => board.query().find((s) => s.id === id)!;
const keep = { routePoints: 'keep' as const };
test('route points join in page coordinates and split in path order, including pinned tips and a manual bend', () => {
  const board = load(),
    before = board.graph(),
    prior = paths(board);
  assert.deepEqual(stepDestinations(board.query(), 'x'), []);
  assert.deepEqual(
    stepDestinations(board.query(), 'x', keep).map((s) => s.edgeId),
    ['dest'],
  );
  const plan = planStepMove(board, 'x', 'dest', keep);
  assert.ok(plan.ok);
  assert.deepEqual(plan.points, { mode: 'keep', total: 4, covered: 0 });
  assert.equal(board.canUndo(), false);
  assert.ok(Math.abs(plan.card.x - 516) < 1e-8);
  assert.ok(plan.card.y > 600);
  const svg = plan.previewSVG();
  plan.edges[0].waypoints![0][0] = 9000;
  assert.ok(plan.apply().ok);
  const after = paths(board);
  assert.deepEqual(after.get('one')!.points, [prior.get('one')!.grips[0], ...prior.get('two')!.points]);
  assert.deepEqual([...after.get('dest')!.points, ...after.get('two')!.points], prior.get('dest')!.points);
  for (const id of ['one', 'two', 'dest']) assert.ok(svg.includes(after.get(id)!.d));
  assert.equal(get(board, 'one').bend, undefined);
  assert.equal(get(board, 'one').endTip, 'diamond');
  assert.equal(get(board, 'dest').text, 'Priority');
  assert.equal(get(board, 'dest').labelPercent, 20);
  const changed = board.graph();
  assert.deepEqual(new Board(changed).graph(), changed);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), changed);
});
test('route points stay available on removal, including straight and elbow routes and rank changes on parallel lines', () => {
  for (const routing of ['straight', 'curve', 'elbow'] as const) {
    const board = load([
      {
        ...first,
        fromPort: undefined,
        routing,
        bend: undefined,
        waypoints: [
          [-20, 66],
          [40, 72],
        ],
      },
      { ...last, routing, toPort: undefined },
      { ...wire(a, b), text: 'Other' },
    ]);
    const before = board.graph(),
      prior = paths(board);
    const p = planStepRemoval(board, 'x', keep);
    assert.ok(p.ok);
    assert.equal(p.points?.total, 3);
    assert.equal(p.edge.routing, routing);
    assert.ok(p.apply().ok);
    const after = paths(board).get('one')!;
    assert.deepEqual(after.points, [...prior.get('one')!.points, ...prior.get('two')!.points]);
    assert.ok(p.previewSVG().includes(after.d));
    board.undo();
    assert.deepEqual(board.graph(), before);
  }
});
test('route points count stops covered by the new card and leave automatic detours out of stored geometry', () => {
  const board = load([
    { ...first, bend: undefined, autoRoute: true },
    last,
    {
      ...line,
      waypoints: [
        [-210, 0],
        [0, 0],
        [210, 0],
      ],
    },
  ]);
  const plan = planStepMove(board, 'x', 'dest', keep);
  assert.ok(plan.ok);
  assert.deepEqual(plan.points, { mode: 'keep', total: 4, covered: 1 });
  assert.ok(plan.apply().ok);
  assert.equal(get(board, 'one').autoRoute, undefined);
  for (const w of board.query({ kind: 'wire' })) assert.equal(w.waypoints?.length, 1);
});
test('route points respect hidden controls, stale plans and a host rejection before any write', () => {
  const board = load([{ ...first, autoRoute: true }, last, line]),
    before = board.graph();
  const rejected = planStepMove(board, 'x', 'dest', keep);
  assert.ok(!rejected.ok && rejected.points);
  assert.match(rejected.reason, /hidden/);
  const reset = planStepMove(board, 'x', 'dest', {
    routePoints: 'reset',
    rule: (ctx) => (ctx.previous?.id === 'two' ? 'Denied' : undefined),
  });
  assert.ok(reset.ok);
  assert.deepEqual(reset.apply(), { ok: false, reason: 'Denied' });
  assert.deepEqual(board.graph(), before);
  const retry = planStepRemoval(board, 'x', { routePoints: 'reset' });
  assert.ok(retry.ok);
  board.edit([{ ...last, weight: 6 }]);
  assert.equal(retry.apply().ok, false);
  assert.equal(get(board, 'one').bend, -88);
});
test('route points allow exactly 32, reject overflow without truncation, and support an explicit reset and undo', () => {
  const many = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [i, 75 + i]);
  for (const n of [16, 17]) {
    const board = load([
      { ...first, bend: undefined, waypoints: many(n) },
      { ...last, waypoints: many(16) },
      line,
    ]);
    const before = board.graph();
    const p = planStepRemoval(board, 'x', keep);
    if (n === 16) assert.ok(p.ok && p.edge.waypoints?.length === 32);
    else {
      assert.ok(!p.ok && p.points?.total === 33);
      assert.match(p.reason, /32/);
    }
    assert.deepEqual(board.graph(), before);
    const reset = planStepMove(board, 'x', 'dest', { routePoints: 'reset' });
    assert.ok(reset.ok && reset.apply().ok);
    for (const w of board.query({ kind: 'wire' })) {
      assert.equal(w.waypoints, undefined);
      assert.equal(w.bend, undefined);
    }
    board.undo();
    assert.deepEqual(board.graph(), before);
  }
});
test('route points rebase after automatic layout reflows and avoid covered points', () => {
  const frame = shape('frame', 120, 80, {
    id: 'frame',
    layout: 'horizontal',
    width: 1400,
    height: 270,
    gap: 100,
    padding: 32,
  });
  const cards = [frame, ...[a, x, b, c, d].map((s) => ({ ...s, parent: 'frame' }))];
  const board = load([first, last, line], cards);
  const prior = paths(board);
  const p = planStepMove(board, 'x', 'dest', keep);
  assert.ok(p.ok);
  assert.ok(p.apply().ok);
  assert.deepEqual(paths(board).get('one')!.points, [
    prior.get('one')!.grips[0],
    ...prior.get('two')!.points,
  ]);
});
test('route points in empty corners survive rotated diamonds and ellipses', () => {
  for (const kind of ['ellipse', 'diamond'] as const) {
    const card = { ...x, kind, angle: Math.PI / 2 };
    const board = load(
      [
        first,
        last,
        {
          ...line,
          routing: 'straight',
          waypoints: [
            [-40, 72],
            [40, -72],
          ],
        },
      ],
      [a, card, b, c, d],
    );
    const prior = paths(board).get('dest')!;
    const p = planStepMove(board, 'x', 'dest', keep);
    assert.ok(p.ok);
    assert.equal(p.points?.covered, 0);
    assert.ok(p.apply().ok);
    const result = paths(board);
    assert.deepEqual([...result.get('dest')!.points, ...result.get('two')!.points], prior.points);
  }
});
