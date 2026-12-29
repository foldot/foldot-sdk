import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, firstSheet, type Shape } from '../src/model';
import { reviewFrameMove, type FramePlacement } from '../src/move-to-frame';
import { planFlowPrototype } from '../src/storyboard';
import { comment } from '../src/comments';
import { projectScene } from '../src/projection';
import { diagramPaths } from '../src/connector';
import { canvasOverviewBounds } from '../src/viewport';
const host = shape('frame', -350, -200, { id: 'wrapper', text: 'Sketch', z: 1, width: 920, height: 670 });
const f = shape('frame', 80, 75, {
  id: 'left',
  parent: 'wrapper',
  text: 'Cover',
  z: 2,
  width: 480,
  height: 350,
});
const g = shape('frame', 800, 180, { id: 'right', text: 'Publish', z: 3, width: 840, height: 660 });
const a = shape('rect', 40, 52, {
  id: 'draft',
  parent: f.id,
  text: 'Draft',
  group: 'pair',
  z: 4,
  width: 120,
  height: 98,
  angle: Math.PI / 5,
});
const b = shape('ellipse', 274, 68, {
  id: 'send',
  parent: f.id,
  text: 'Send',
  group: 'pair',
  z: 5,
  width: 133,
  height: 105,
});
const pick = [a.id, b.id];
const fresh = (...shapes: Shape[]) => new Board({ version: 1, title: 'Desk', shapes });
const world = (board: Board) => new Map(projectScene(board.query()).map((s) => [s.id, s]));
const eq = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
function review(board: Board, selection = pick) {
  const r = reviewFrameMove(board, selection);
  assert.ok(r.ok, r.ok ? '' : r.reason);
  return r;
}
function plan(board: Board, target: string | null, placement?: FramePlacement, selection = pick) {
  const p = review(board, selection).plan(target, placement);
  assert.ok(p.ok, p.ok ? '' : p.reason);
  return p;
}
test('move to frame transfers grouped rotated layers in local coordinates with pins and waypoints in one undo', () => {
  const line = wire(a, b);
  line.text = 'Connect';
  line.waypoints = [[0, 60]];
  line.dash = 'dash-dot';
  const pin = { ...comment(0, 0, 'Follow'), anchor: a.id, pin: { u: 0.5, v: 0.35 } };
  const board = fresh(host, f, g, a, b, line, pin);
  const before = board.graph();
  const locations = () => {
    const map = world(board);
    return [
      map.get(a.id)!,
      map.get(b.id)!,
      map.get(pin.id)!,
      ...diagramPaths([line], map).get(line.id)!.points,
    ];
  };
  const start = locations();
  const p = plan(board, g.id, 'local');
  assert.ok(!p.overflow && !p.overlap);
  assert.match(p.previewSVG(), /Draft/);
  assert.doesNotMatch(p.previewSVG(), /Follow/);
  p.changed.length = 0;
  p.position.x = 888;
  p.bounds.y = -88;
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  assert.deepEqual(p.apply(), { ok: true, ids: pick });
  for (const [i, pt] of locations().entries()) {
    eq(pt.x - start[i].x, g.x - f.x - host.x);
    eq(pt.y - start[i].y, g.y - f.y - host.y);
  }
  for (const s of [a, b])
    assert.deepEqual(
      board.query().find((v) => v.id === s.id),
      { ...s, parent: g.id },
    );
  const saved = board.graph();
  assert.deepEqual(new Board(saved).graph(), saved);
  const expected = structuredClone(before);
  for (const rel of expected.relations)
    if (rel.kind === 'parent' && pick.includes(rel.from.slice(6))) rel.target = 'shape:right';
  assert.deepEqual(saved, expected);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), saved);
});
test('move to frame extracts a nested frame once, preserves its contents and rules out cycles and same-parent targets', () => {
  const board = fresh(host, f, g, a, b);
  const r = review(board, [f.id, a.id, b.id]);
  assert.equal(r.count, 1);
  assert.equal(r.pageAvailable, true);
  assert.deepEqual(
    r.targets.map((t) => t.id),
    [g.id],
  );
  assert.ok(!r.plan(f.id).ok);
  assert.ok(!r.plan(host.id).ok);
  assert.ok(!review(board, [host.id]).plan(f.id).ok);
  const before = world(board);
  const p = r.plan(null);
  assert.ok(p.ok);
  assert.ok(p.apply().ok);
  const after = world(board);
  for (const s of [f, a, b]) {
    eq(after.get(s.id)!.x, before.get(s.id)!.x);
    eq(after.get(s.id)!.y, before.get(s.id)!.y);
  }
  assert.equal(after.get(f.id)!.parent, undefined);
  assert.deepEqual(
    board.query().find((s) => s.id === a.id),
    a,
  );
  const toFrame = plan(board, g.id, 'canvas', [f.id]);
  assert.ok(toFrame.overflow);
  assert.ok(toFrame.apply().ok);
  eq(world(board).get(a.id)!.x, before.get(a.id)!.x);
});
test('move to frame centers mixed roots or positions their rotated bounds precisely, without mixing pages', () => {
  const loose = { ...b, group: undefined, parent: undefined, x: 121, y: 43 };
  const board = fresh(host, f, g, { ...a, group: undefined }, loose);
  const r = review(board);
  assert.ok(!r.plan(g.id, 'local').ok);
  assert.ok(!r.plan(g.id, { x: NaN, y: 32 }).ok);
  assert.ok(!r.plan(g.id, { x: 1e9, y: 0 }).ok);
  const center = plan(board, g.id, 'center');
  eq(center.bounds.x + center.bounds.width / 2, g.x + g.width / 2);
  eq(center.bounds.y + center.bounds.height / 2, g.y + g.height / 2);
  const custom = plan(board, g.id, { x: 12.25, y: 34.5 });
  assert.ok(custom.apply().ok);
  const map = world(board),
    box = canvasOverviewBounds(pick.map((id) => map.get(id)!));
  eq(box.x, g.x + 12.25);
  eq(box.y, g.y + 34.5);
  const pages = new Board({
    version: 1,
    title: 'Pages',
    pages: [firstSheet, { id: 'other', name: 'Other' }],
    shapes: [host, f, { ...g, page: 'other' }, a, b],
  });
  assert.ok(!review(pages).plan(g.id).ok);
});
test('move to frame finds space around visible objects and refuses an impossible fit without editing', () => {
  const block = shape('rect', 230, 221, {
    id: 'obstacle',
    z: 7,
    width: 371,
    height: 211,
    parent: g.id,
    locked: true,
  });
  const board = fresh(host, f, g, a, b, block);
  assert.ok(plan(board, g.id, 'center').overlap);
  const p = plan(board, g.id, 'space');
  assert.ok(!p.overlap && !p.overflow);
  assert.ok(p.apply().ok);
  assert.deepEqual(
    board.query().find((s) => s.id === block.id),
    block,
  );
  board.undo();
  board.update(block.id, { x: 0, y: 0, width: g.width, height: g.height });
  const before = board.graph();
  const full = review(board);
  assert.ok(!full.plan(g.id, 'space').ok);
  assert.match(full.destinationSVG(g.id)!, /<svg/);
  assert.equal(full.destinationSVG(f.id), undefined);
  full.targets[0].id = 'changed';
  assert.ok(full.plan(g.id).ok);
  assert.ok(!full.plan(null, 'local').ok);
  assert.deepEqual(board.graph(), before);
  board.update(block.id, { hidden: true });
  assert.deepEqual(plan(board, g.id, 'space').position, plan(board, g.id, 'center').position);
});
test('move to frame protects managed or locked layers, incomplete groups and linked slide destinations', () => {
  const board = fresh(host, f, g, a, b);
  assert.ok(!reviewFrameMove(board, [a.id]).ok);
  for (const patch of [{ hidden: true }, { locked: true }, { layout: 'horizontal' }] as Partial<Shape>[]) {
    const locked = fresh({ ...f, parent: undefined }, g, a, b, { ...host, ...patch });
    assert.ok(!review(locked).plan(host.id).ok);
    assert.ok(!reviewFrameMove(fresh(host, { ...f, ...patch }, g, a, b), pick).ok);
  }
  const trigger = shape('button', 0, 0, { id: 'go', to: g.id, parent: f.id, z: 6 });
  const connected = fresh(host, f, g, trigger);
  assert.ok(!review(connected, [g.id]).plan(host.id).ok);
  const moved = plan(connected, g.id, 'local', [trigger.id]);
  assert.ok(moved.apply().ok);
  assert.equal(world(connected).get(trigger.id)!.to, g.id);
});
test('move to frame rejects stale source and destination reviews and keeps peer edits through shared undo', () => {
  const board = fresh(host, f, g, a, b),
    peer = new Board(board.snapshot());
  const r = review(board),
    p = plan(board, g.id, 'local');
  const before = board.graph();
  p.previewSVG();
  assert.deepEqual(peer.graph(), before);
  peer.update(g.id, { x: 44 });
  board.merge(peer.snapshot());
  assert.ok(!r.current());
  assert.equal(r.destinationSVG(g.id), undefined);
  assert.ok(!r.plan(g.id).ok);
  assert.ok(!p.apply().ok);
  const changed = board.graph();
  assert.ok(plan(board, g.id, 'local').apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), board.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), changed);
});

test('move to frame excludes generated children, linked layouts, locked ancestors and deleted targets', () => {
  const start = shape('rect', 0, 0, { id: 'start', text: 'Start' }),
    end = shape('rect', 320, 0, { id: 'end', text: 'End' });
  const board = fresh(start, end, wire(start, end), g);
  const [screen] = planFlowPrototype(board, start.id).apply();
  const before = board.graph();
  const children = board.query({ parent: screen });
  assert.ok(children.some((s) => s.sourceWire));
  for (const item of children) assert.ok(!reviewFrameMove(board, [item.id]).ok);
  assert.ok(!reviewFrameMove(board, [screen]).ok);
  assert.ok(!review(board, [start.id]).plan(screen).ok);
  assert.deepEqual(board.graph(), before);
  const instance = { ...host, instanceOf: g.id, layoutLink: {} };
  for (const outer of [instance, { ...host, locked: true }]) {
    const guarded = fresh(outer, f, g, a, b, start);
    assert.ok(!reviewFrameMove(guarded, pick).ok);
    assert.ok(!review(guarded, [start.id]).plan(f.id).ok);
  }
  const free = fresh(host, f, g, a, b);
  const pending = plan(free, g.id);
  free.edit([], [g.id]);
  assert.ok(!pending.apply().ok);
  assert.ok(!review(free).plan(g.id).ok);
});
