import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planSelectionMove, measureSelectionPosition, positionDraftCurrent } from '../src/selection-position';
import { planAlignment } from '../src/alignment';
import { planMatchSize, resizeOrigins } from '../src/match-size';
import { projectScene } from '../src/projection';
import { diagramPaths } from '../src/connector';
import { comment } from '../src/comments';
const panel = shape('frame', -120, 70, { id: 'one', z: 0, width: 380, height: 500, text: 'Cover' });
const other = shape('frame', 560, 110, { id: 'two', z: 1, width: 240, height: 320, text: 'Index' });
const title = shape('text', 64, 24, {
  id: 'title',
  z: 2,
  parent: panel.id,
  width: 110,
  height: 76,
  text: 'Cover',
});
const subtitle = shape('rect', 90, 110, { id: 'subtitle', z: 3, parent: panel.id, width: 85, height: 22 });
const heading = shape('text', 40, 86, {
  id: 'heading',
  z: 4,
  parent: other.id,
  width: 171,
  height: 50,
  text: 'Index',
});
const ids = ['title', 'subtitle', 'heading'];
const fresh = (...items: Shape[]) => new Board({ version: 1, title: 'Posters', shapes: items });
const read = (board: Board, id: string) => board.query().find((s) => s.id === id)!;
const eq = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
test('frame position uses page coordinates across parents and moves pinned notes and waypoints with the selection', () => {
  const line = wire(title, heading);
  line.waypoints = [[0, 40]];
  line.text = 'Next';
  const pin = { ...comment(0, 0, 'Move me'), anchor: 'title', pin: { u: 0.5, v: 0.3 } };
  const b = fresh(panel, other, title, heading, subtitle, pin, line);
  const base = b.graph();
  const start = measureSelectionPosition(b, ids);
  assert.ok(start.ok);
  assert.deepEqual([start.x, start.y, start.parent], [-56, 94, undefined]);
  assert.deepEqual(
    start.frames.map((f) => [f.name, f.x, f.y]),
    [
      ['Cover', 64, 24],
      ['Index', 40, 86],
    ],
  );
  const points = () => {
    const world = new Map(projectScene(b.query()).map((v) => [v.id, v]));
    return [world.get(pin.id)!, ...diagramPaths([line], world).get(line.id)!.points];
  };
  const before = points();
  const plan = planSelectionMove(b, ids, { x: -70, y: 112.5 });
  assert.ok(plan.ok);
  assert.deepEqual(
    plan.moves.map((m) => [m.dx, m.dy]),
    [
      [-14, 18.5],
      [-14, 18.5],
    ],
  );
  assert.equal(plan.overflow, false);
  assert.deepEqual(b.graph(), base);
  plan.moves[0].dx = 999;
  plan.moves[1].after.x = 999;
  assert.ok(plan.apply().ok);
  for (const s of [title, subtitle, heading])
    assert.deepEqual(read(b, s.id), { ...s, x: s.x - 14, y: s.y + 18.5 });
  points().forEach((v, i) => {
    eq(v.x, before[i].x - 14);
    eq(v.y, before[i].y + 18.5);
  });
  assert.deepEqual(b.graph().relations, base.relations);
  const saved = b.graph();
  assert.deepEqual(new Board(saved).graph(), saved);
  b.undo();
  assert.deepEqual(b.graph(), base);
  b.redo();
  assert.deepEqual(b.graph(), saved);
});
test('frame position places local references across nested frames for all nine origins without changing group spacing', () => {
  const host = shape('frame', 220, -333, { id: 'outer', width: 1024, height: 700, z: 7 });
  const pair = [title, subtitle].map((s) => ({ ...s, group: 'label', angle: Math.PI / 6 }));
  for (const origin of resizeOrigins) {
    const board = fresh(host, panel, { ...other, parent: host.id }, ...pair, heading);
    const before = board.graph();
    const p = planSelectionMove(board, ids, { mode: 'each-frame', origin, x: 119.125, y: 162.5 });
    assert.ok(p.ok);
    assert.ok(p.apply().ok);
    const current = measureSelectionPosition(board, ids, origin);
    assert.ok(current.ok);
    for (const f of current.frames) {
      eq(f.x, 119.125);
      eq(f.y, 162.5);
    }
    eq(current.x, p.after.x);
    eq(current.y, p.after.y);
    eq(read(board, 'subtitle').x - read(board, 'title').x, 26);
    eq(read(board, 'subtitle').y - read(board, 'title').y, 86);
    assert.deepEqual(board.graph().relations, before.relations);
    board.undo();
    assert.deepEqual(board.graph(), before);
    board.destroy();
  }
});
test('frame position changes only mismatched layers and reports individual overflow without touching other axes', () => {
  const board = fresh(panel, other, title, heading, subtitle);
  const before = board.graph();
  const p = planSelectionMove(board, ids, { mode: 'each-frame', x: 40 });
  assert.ok(p.ok);
  assert.deepEqual(p.changed, ['title', 'subtitle']);
  assert.ok(p.apply().ok);
  assert.deepEqual(read(board, 'heading'), heading);
  assert.equal(read(board, 'title').y, 24);
  assert.equal(read(board, 'subtitle').x, 66);
  const overflow = planSelectionMove(board, ids, { mode: 'each-frame', x: 88 });
  assert.ok(overflow.ok);
  assert.ok(overflow.overflow);
  assert.deepEqual(
    overflow.moves.filter((v) => v.overflow).map((v) => v.parent),
    ['two'],
  );
  const noop = planSelectionMove(board, ids, { mode: 'each-frame', x: 40 });
  assert.ok(noop.ok);
  assert.deepEqual(noop.changed, []);
  assert.ok(noop.apply().ok);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('frame position supports page and frame roots together but keeps automatic and mixed alignment scopes protected', () => {
  const floating = { ...heading, parent: undefined };
  const board = fresh(panel, title, subtitle, floating);
  const before = board.graph();
  assert.ok(!planSelectionMove(board, ids, { mode: 'each-frame', x: 12 }).ok);
  assert.ok(!planAlignment(board, ids, { horizontal: 'center' }).ok);
  assert.ok(!planMatchSize(board, ids, { axis: 'width' }).ok);
  const p = planSelectionMove(board, ids, { mode: 'offset', x: 18 });
  assert.ok(p.ok);
  assert.ok(p.apply().ok);
  assert.equal(read(board, 'heading').x, 58);
  assert.deepEqual(board.graph().relations, before.relations);
  const next = planSelectionMove(board, ['one', ...ids], { mode: 'offset', y: 25 });
  assert.ok(next.ok);
  assert.deepEqual(next.changed, ['one', 'heading']);
  assert.ok(next.apply().ok);
  assert.equal(read(board, 'title').y, title.y);
  for (const frame of [
    { ...other, hidden: true },
    { ...other, locked: true },
    { ...other, layout: 'vertical' as const },
  ]) {
    const protectedBoard = fresh(panel, frame, title, heading, subtitle);
    assert.equal(planSelectionMove(protectedBoard, ids, { mode: 'offset', x: 1 }).ok, false);
    assert.equal(protectedBoard.canUndo(), false);
  }
});
test('frame position invalidates drafts on parent motion or reparenting and keeps peer changes on shared undo', () => {
  const board = fresh(panel, other, title, subtitle, heading);
  const base = board.get();
  const peer = new Board(board.snapshot());
  const p = planSelectionMove(board, ids, { mode: 'each-frame', x: 24 });
  assert.ok(p.ok);
  peer.update('two', { x: 420 });
  board.merge(peer.snapshot());
  assert.equal(positionDraftCurrent(base, board.get(), ids), false);
  assert.ok(!p.apply().ok);
  const current = board.get();
  peer.update('heading', { text: 'Revised' });
  board.merge(peer.snapshot());
  assert.ok(positionDraftCurrent(current, board.get(), ids));
  const before = board.graph(),
    next = planSelectionMove(board, ids, { mode: 'each-frame', x: 24 });
  assert.ok(next.ok);
  assert.ok(next.apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), board.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), before);
  const old = board.get();
  board.update('heading', { parent: panel.id });
  assert.ok(!positionDraftCurrent(old, board.get(), ids));
});
