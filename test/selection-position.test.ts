import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, firstSheet, type Shape } from '../src/model';
import {
  planSelectionMove,
  measureSelectionPosition,
  positionDraftCurrent,
  type SelectionMoveOptions,
} from '../src/selection-position';
import { resizeOrigins } from '../src/match-size';
import { canvasOverviewBounds } from '../src/viewport';
import { projectScene } from '../src/projection';
import { diagramPaths } from '../src/connector';
import { comment } from '../src/comments';
const a = shape('rect', -15, 42, { id: 'a', z: 1, width: 104, height: 68, angle: 0.34 });
const b = shape('ellipse', 245, 164, { id: 'b', z: 2, width: 135, height: 87, angle: -0.26 });
const selection = ['a', 'b'];
const fresh = (...shapes: Shape[]) => new Board({ version: 1, title: 'Sheet', shapes });
const eq = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-6, x + ' vs ' + y);
function move(board: Board, ids: string[], options: SelectionMoveOptions) {
  const plan = planSelectionMove(board, ids, options);
  assert.ok(plan.ok, plan.ok ? '' : plan.reason);
  assert.ok(plan.apply().ok);
  return plan;
}
test('selection position measures all nine rotated references and translates a whole group once', () => {
  const bounds = canvasOverviewBounds([a, b]);
  for (const [i, origin] of resizeOrigins.entries()) {
    const board = fresh({ ...a, group: 'pair' }, { ...b, group: 'pair' });
    const before = board.graph();
    const base = measureSelectionPosition(board, selection, origin);
    assert.ok(base.ok);
    eq(base.x, bounds.x + (bounds.width * (i % 3)) / 2);
    eq(base.y, bounds.y + (bounds.height * Math.floor(i / 3)) / 2);
    const plan = move(board, ['b', 'a'], { x: 40.25, y: -12.5, origin });
    const now = measureSelectionPosition(board, selection, origin);
    assert.ok(now.ok);
    eq(now.x, 40.25);
    eq(now.y, -12.5);
    for (const s of [a, b]) {
      const changed = board.query().find((v) => v.id === s.id)!;
      eq(changed.x, s.x + plan.dx);
      eq(changed.y, s.y + plan.dy);
      assert.equal(changed.group, 'pair');
      assert.equal(changed.angle, s.angle);
    }
    assert.equal(move(board, selection, { x: 40.25, y: -12.5, origin }).changed.length, 0);
    const after = board.graph();
    board.undo();
    assert.deepEqual(board.graph(), before);
    board.redo();
    assert.deepEqual(board.graph(), after);
    board.destroy();
  }
});
test('selection position uses frame-local coordinates, moves descendants only once, and reports overflow', () => {
  const outer = shape('frame', 480, -210, { id: 'outer', width: 1700, height: 1200, z: 0 });
  const inner = shape('frame', 90, 170, { id: 'inner', parent: 'outer', width: 720, height: 450, z: 1 });
  const board = fresh(outer, inner, { ...a, parent: 'inner' }, { ...b, parent: 'inner' });
  const before = board.graph();
  const plan = move(board, selection, { x: 24, y: 40 });
  assert.ok(!plan.overflow);
  const world = () =>
    canvasOverviewBounds(projectScene(board.query()).filter((v) => selection.includes(v.id)));
  eq(world().x, 480 + 90 + 24);
  eq(world().y, -210 + 170 + 40);
  const original = board.query().find((s) => s.id === 'a');
  const next = move(board, ['inner', 'a', 'b'], { mode: 'offset', x: -150 });
  assert.deepEqual(next.changed, ['inner']);
  assert.ok(next.overflow);
  eq(world().x, 480 + 90 + 24 - 150);
  eq(world().y, -210 + 170 + 40);
  assert.deepEqual(
    board.query().find((s) => s.id === 'a'),
    original,
  );
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('selection position carries connector waypoints and comment pins without rewriting them', () => {
  const edge = wire(a, b, 'elbow');
  edge.waypoints = [
    [0, -60],
    [100, -30],
  ];
  edge.text = 'Approved';
  const pin = { ...comment(0, 0, 'Keep'), anchor: 'a', pin: { u: 0.5, v: 0.25 } };
  const board = fresh(a, b, edge, pin);
  const before = board.graph();
  const projected = () => {
    const scene = projectScene(board.query()),
      ids = new Map(scene.map((v) => [v.id, v]));
    return [ids.get(pin.id)!, ...diagramPaths([edge], ids).get(edge.id)!.points];
  };
  const pts = projected();
  const plan = planSelectionMove(board, selection, { mode: 'offset', x: -45.5, y: 23.25 });
  assert.ok(plan.ok);
  plan.changed.length = 0;
  plan.after.x = 999;
  assert.deepEqual(board.graph(), before);
  assert.ok(plan.apply().ok);
  for (const [i, pt] of projected().entries()) {
    eq(pt.x, pts[i].x - 45.5);
    eq(pt.y, pts[i].y + 23.25);
  }
  const after = board.graph();
  assert.deepEqual(after.relations, before.relations);
  for (const type of ['comment', 'wire'])
    assert.deepEqual(
      after.entities.find((e) => e.type === type),
      before.entities.find((e) => e.type === type),
    );
  assert.deepEqual(new Board(after).graph(), after);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('selection position rejects invalid inputs, protected scopes and overflowing partial moves', () => {
  const board = fresh(a, b),
    original = board.graph();
  for (const options of [
    {},
    { x: NaN },
    { y: Infinity },
    { x: 1, mode: 'bad' },
    { x: 1, origin: 'bad' },
    { x: 99999998, mode: 'offset' },
    { x: '1' },
  ] as unknown as SelectionMoveOptions[])
    assert.ok(!planSelectionMove(board, selection, options).ok);
  for (const ids of [[], ['a', 'a'], ['b', 'missing']]) assert.ok(!measureSelectionPosition(board, ids).ok);
  assert.deepEqual(board.graph(), original);
  assert.equal(board.canUndo(), false);
  const f = shape('frame', 100, 100, { id: 'f', layout: 'horizontal', z: 0 });
  for (const items of [
    [{ ...a, hidden: true }, b],
    [{ ...a, locked: true }, b],
    [a, { ...b, group: 'pair' }, { ...a, id: 'c', group: 'pair', z: 4 }],
    [f, { ...a, parent: 'f' }, b],
    [f, { ...a, parent: 'f' }, { ...b, parent: 'f' }],
    [
      { ...f, layout: 'free', locked: true },
      { ...a, parent: 'f' },
      { ...b, parent: 'f' },
    ],
  ] as Shape[][])
    assert.ok(!planSelectionMove(fresh(...items), selection, { x: 20 }).ok);
  const pages = new Board({
    version: 1,
    title: 'Two',
    pages: [firstSheet, { id: 'other', name: 'Other' }],
    shapes: [a, { ...b, page: 'other' }],
  });
  assert.ok(!planSelectionMove(pages, selection, { x: 10 }).ok);
});
test('selection position detects a peer move but accepts independent text and preserves it on undo', () => {
  const board = fresh(a, b),
    peer = new Board(board.snapshot());
  const base = board.get();
  const stale = planSelectionMove(board, selection, { x: 99 });
  assert.ok(stale.ok);
  peer.update('b', { text: 'Review' });
  board.merge(peer.snapshot());
  assert.ok(positionDraftCurrent(base, board.get(), selection));
  assert.ok(!stale.apply().ok);
  const current = board.graph();
  move(board, selection, { mode: 'offset', y: 18 });
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), board.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), current);
  peer.update('a', { x: 122 });
  board.merge(peer.snapshot());
  assert.ok(!positionDraftCurrent(base, board.get(), selection));
  assert.equal(board.query().find((s) => s.id === 'a')!.x, 122);
});
