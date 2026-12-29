import { quickPosition } from '../src/quick-create';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape, wire, type Shape } from '../src/model';
import { projectScene } from '../src/projection';
import { comment } from '../src/comments';
import { planFramedStep, type FramedStepOptions } from '../src/framed-step';

const frame = shape('frame', 100, 50, { id: 'frame', width: 380, height: 240, z: 1, text: 'Frame' });
const source = shape('rect', 200, 64, {
  id: 'source',
  parent: frame.id,
  width: 120,
  height: 88,
  z: 2,
  text: 'Pick',
});
const target = shape('ellipse', 500, 114, { id: 'target', width: 120, height: 88, z: 9, text: 'Ship' });
const board = (...shapes: Shape[]) => new Board({ version: 1, title: 'Steps', shapes });
const projected = (b: Board) => new Map(projectScene(b.query()).map((s) => [s.id, s]));
function review(b: Board, card = target, options: FramedStepOptions = {}) {
  const plan = planFramedStep(b, source.id, card, options);
  assert.ok(plan.ok, plan.ok ? '' : plan.reason);
  return plan;
}
test('framed step previews the expanded and page placements and applies one styled wire and frame edit', () => {
  const b = board(frame, source);
  const before = b.graph();
  const options: FramedStepOptions = {
    fromPort: { u: 1, v: 0.5 },
    routing: 'elbow',
    label: '  Ship  now  ',
    dash: 'dash-dot',
    stroke: '#2444bb',
    startTip: 'circle',
    endTip: 'arrow',
    weight: 4,
  };
  const candidate = structuredClone(target);
  const p = review(b, candidate, options);
  assert.ok(p.canGrow);
  assert.deepEqual(
    p.frames.map((f) => [f.id, f.after.width, f.after.height]),
    [['frame', 544, 240]],
  );
  assert.match(p.previewSVG()!, /Ship now/);
  assert.notEqual(p.previewSVG(), p.previewSVG(true));
  assert.deepEqual(b.graph(), before);
  assert.ok(!b.canUndo());
  candidate.x = 0;
  p.frames[0].after.width = 99;
  if (typeof options.fromPort === 'object') options.fromPort.u = 0;
  let checks = 0;
  const outcome = p.apply('frame', (ctx) => {
    checks++;
    assert.equal(ctx.target.parent, frame.id);
    assert.equal(ctx.target.x, 400);
    assert.equal(ctx.routing, 'elbow');
    assert.equal(ctx.label, 'Ship now');
    assert.deepEqual(ctx.fromPort, { u: 1, v: 0.5 });
    return undefined;
  });
  assert.ok(outcome.ok);
  assert.equal(checks, 1);
  assert.equal(projected(b).get(target.id)!.x, 500);
  assert.equal(projected(b).get(frame.id)!.width, 544);
  const e = b.query().find((s) => s.kind === 'wire')!;
  assert.deepEqual(
    [e.from, e.to, e.text, e.stroke, e.weight, e.startTip, e.endTip, e.dash, e.autoRoute],
    ['source', 'target', 'Ship now', '#2444bb', 4, 'circle', 'arrow', 'dash-dot', true],
  );
  const saved = b.graph();
  assert.deepEqual(new Board(saved).graph(), saved);
  assert.ok(!p.apply('page').ok);
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.redo();
  assert.deepEqual(b.graph(), saved);
  b.undo();
  assert.ok(review(b).apply('page').ok);
  assert.equal(projected(b).get(target.id)?.parent, undefined);
  assert.equal(projected(b).get(frame.id)?.width, 380);
});
test('framed step keeps nested artwork, constraints, comments and wires still on every edge', () => {
  const outer = shape('frame', -100, 40, { id: 'outer', width: 420, height: 310, z: 0 });
  const inner = { ...frame, parent: outer.id, x: 20, y: 30 };
  const pinned = shape('rect', 40, 120, {
    parent: frame.id,
    id: 'pin',
    horizontal: 'end',
    vertical: 'stretch',
    z: 3,
    width: 50,
    height: 50,
    angle: 0.32,
  });
  const banner = shape('text', 6, 2, {
    parent: outer.id,
    id: 'banner',
    horizontal: 'scale',
    vertical: 'center',
    text: 'Heading',
    z: 4,
  });
  const edge = wire(pinned, source);
  const pin = { ...comment(0, 0, 'Review'), anchor: pinned.id, pin: { u: 0.2, v: 0.5 } };
  for (const [x, y] of [
    [-240, 110],
    [30, -100],
    [360, 90],
    [20, 355],
    [-230, -100],
  ]) {
    const b = board(outer, inner, source, pinned, banner, pin, edge);
    const start = projected(b),
      before = b.graph();
    const p = review(b, { ...target, x, y });
    assert.equal(p.frames.length, 2);
    assert.ok(p.apply('frame').ok);
    const seen = projected(b);
    for (const item of [source, pinned, banner, pin, edge])
      assert.deepEqual(seen.get(item.id), start.get(item.id));
    assert.deepEqual([seen.get(target.id)?.x, seen.get(target.id)?.y], [x, y]);
    b.undo();
    assert.deepEqual(b.graph(), before);
  }
});
test('framed step handles an exact fit, a center inside with a clipped edge, and new visible overlaps', () => {
  const neighbor = shape('frame', 560, 54, { id: 'next', width: 200, height: 320, z: 3 });
  const under = { ...neighbor, x: 380, id: 'under' };
  const hidden = { ...neighbor, id: 'hidden', hidden: true };
  const b = board(frame, source, neighbor, hidden, under);
  const exact = review(b, { ...target, x: 360 });
  assert.equal(exact.frames.length, 0);
  const partial = review(b, { ...target, x: 405 });
  assert.equal(partial.frames[0].after.width, 449);
  const growth = review(b);
  assert.deepEqual(growth.overlaps, [{ id: 'next', name: neighbor.text || 'frame' }]);
  growth.overlaps.length = 0;
  assert.ok(!growth.apply('frame').ok);
  assert.equal(b.canUndo(), false);
  assert.ok(growth.apply('frame', undefined, true).ok);
  assert.deepEqual(projected(b).get('next'), neighbor);
});
test('framed step protects affected locked layers, linked frames, invalid targets and automatic layouts', () => {
  const locked = shape('note', 1, 0, { id: 'locked', parent: frame.id, locked: true, z: 4 });
  const b = board(frame, source, locked);
  const before = b.graph();
  const p = review(b, { ...target, x: -150 });
  assert.ok(!p.canGrow && !p.apply('frame').ok);
  assert.deepEqual(b.graph(), before);
  assert.ok(p.apply('page').ok);
  b.undo();
  for (const altered of [
    { ...frame, locked: true },
    { ...frame, hidden: true },
    { ...frame, layout: 'horizontal' as const },
  ]) {
    assert.ok(!planFramedStep(board(altered, source), source.id, target).ok);
  }
  const master = { ...frame, id: 'master' };
  assert.ok(!review(board(master, { ...frame, instanceOf: 'master', layoutLink: {} }, source)).canGrow);
  for (const card of [
    source,
    { ...target, x: NaN },
    { ...target, id: frame.id },
    { ...target, page: 'other' },
    { ...target, parent: frame.id },
  ]) {
    assert.ok(!planFramedStep(b, source.id, card).ok);
  }
  assert.ok(!planFramedStep(b, source.id, target, { label: 'x'.repeat(26) }).ok);
  assert.ok(!planFramedStep(b, source.id, target, { unconnected: true }).ok);
  assert.deepEqual(b.graph(), before);
});
test('framed step preserves plain sticky note continuation without creating a connector', () => {
  const b = board(frame, { ...source, kind: 'note' });
  const p = review(b, { ...target, kind: 'note' }, { unconnected: true });
  assert.ok(p.apply('frame').ok);
  assert.equal(b.query().length, 3);
  assert.equal(projected(b).get(target.id)?.parent, frame.id);
  b.undo();
  assert.equal(b.query().length, 2);
});
test('framed step rechecks the host rule and refuses stale plans after a peer edit', () => {
  const b = board(frame, source),
    peer = new Board(b.snapshot());
  const p = review(b),
    before = b.graph();
  assert.deepEqual(
    p.apply('frame', () => 'No dispatch'),
    { ok: false, reason: 'No dispatch' },
  );
  assert.ok(
    !p.apply('page', () => {
      throw Error('bad rule');
    }).ok,
  );
  assert.deepEqual(b.graph(), before);
  peer.update(source.id, { text: 'Ready' });
  b.merge(peer.snapshot());
  assert.ok(!p.current() && !p.apply('frame').ok && !p.apply('page').ok);
  assert.equal(p.previewSVG(), undefined);
  const updated = b.graph();
  assert.ok(review(b).apply('frame').ok);
  peer.merge(b.snapshot());
  assert.deepEqual(peer.graph(), b.graph());
  b.undo();
  peer.merge(b.snapshot());
  assert.deepEqual(peer.graph(), updated);
  assert.ok(
    !review(b).apply('frame', () => {
      b.update(source.id, { text: 'Wait' });
      return undefined;
    }).ok,
  );
  assert.equal(b.query().length, 2);
  assert.equal(projected(b).get(frame.id)?.width, 380);
});

test('framed step prefers the nearest available slot on the requested side before resizing', () => {
  const f = shape('frame', 0, 0, { width: 740, height: 440, id: 'f' });
  const start = shape('rect', 40, 200, { parent: 'f', width: 140, height: 100 });
  const blocker = shape('rect', 246, 0, { parent: 'f', width: 180, height: 440, locked: true });
  const scene = [f, start, blocker];
  const v = () => true;
  const point = quickPosition(start, 'right', scene, v);
  assert.ok(point.x >= 496 && point.x <= 670);
  assert.equal(point.y, 250);
  const other = { ...blocker, x: 426, width: 314 };
  const crowded = quickPosition(start, 'right', [...scene, other], v);
  assert.ok(crowded.y < 50 || crowded.y > 390);
  for (const [side, x, y] of [
    ['left', -110, 250],
    ['bottom', 110, 382],
    ['top', 110, 70],
  ] as const) {
    const choice = quickPosition(start, side, scene, v);
    assert.deepEqual(choice, { x, y });
  }
});
