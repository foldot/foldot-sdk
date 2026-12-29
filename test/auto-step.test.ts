import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { projectScene } from '../src/projection';
import { planFramedStep, type FramedStepOptions } from '../src/framed-step';
import { comment } from '../src/comments';
const stage = shape('frame', 80, 140, {
  id: 'stage',
  layout: 'horizontal',
  width: 672,
  height: 168,
  padding: 32,
  gap: 64,
  z: 1,
});
const card = (id: string, z: number) =>
  shape('rect', 0, 0, { id, z, width: 160, height: 104, text: id, parent: stage.id });
const a = card('order', 2),
  b = card('ready', 3),
  c = card('send', 4);
const next = shape('ellipse', 800, 172, { id: 'inspect', width: 160, height: 104, text: 'Inspect', z: 8 });
const fresh = (...shapes: Shape[]) => new Board({ version: 1, title: 'Orders', shapes });
const world = (board: Board) => new Map(projectScene(board.query()).map((s) => [s.id, s]));
const order = (board: Board) =>
  board
    .query({ parent: stage.id })
    .filter((s) => !s.hidden)
    .map((s) => s.id);
const review = (board: Board, options: FramedStepOptions = {}, from = 'ready', item = next) => {
  const p = planFramedStep(board, from, item, { order: 'after', ...options });
  assert.ok(p.ok, p.ok ? '' : p.reason);
  return p;
};
test('quick create auto layout inserts at either side, start and end and restores existing links on undo', () => {
  const old = wire(a, b),
    pin = { ...comment(0, 0, 'Review'), anchor: c.id, pin: { u: 0.5, v: 0.5 } };
  for (const [pos, from, index] of [
    ['after', 'ready', 2],
    ['before', 'ready', 1],
    ['end', 'ready', 3],
    ['before', 'order', 0],
    ['after', 'send', 3],
  ] as const) {
    const board = fresh(stage, a, b, c, old, pin);
    const before = board.graph(),
      points = world(board);
    const p = review(board, { order: pos, label: 'Yes', dash: 'dotted', routing: 'curve', weight: 3 }, from);
    assert.ok(p.canGrow);
    assert.equal(p.layout?.slot, index + 1);
    assert.equal(p.layout?.slots, 4);
    assert.deepEqual(p.placed, { x: 112 + index * 224, y: 172, width: 160, height: 104 });
    assert.equal(p.frames[0].after.width, 896);
    assert.match(p.previewSVG()!, /Inspect/);
    assert.deepEqual(board.graph(), before);
    assert.equal(board.canUndo(), false);
    let called = 0;
    assert.ok(
      p.apply('frame', (ctx) => {
        called++;
        assert.equal(ctx.target.parent, stage.id);
        assert.equal(ctx.target.x, 32 + index * 224);
        assert.equal(ctx.label, 'Yes');
        assert.equal(ctx.dash, 'dotted');
        return undefined;
      }).ok,
    );
    assert.equal(called, 1);
    const expected = [a.id, b.id, c.id];
    expected.splice(index, 0, next.id);
    assert.deepEqual(order(board), expected);
    const seen = world(board);
    assert.equal(seen.get(next.id)?.x, p.placed!.x);
    assert.equal(seen.get(pin.id)?.x, points.get(pin.id)!.x + (index <= 2 ? 224 : 0));
    assert.deepEqual(seen.get(old.id), points.get(old.id));
    const saved = board.graph();
    assert.deepEqual(new Board(saved).graph(), saved);
    board.undo();
    assert.deepEqual(board.graph(), before);
    board.redo();
    assert.deepEqual(board.graph(), saved);
  }
});
test('quick create auto layout respects wrapped rows, padding, hidden siblings and equal order', () => {
  const f = { ...stage, layout: 'grid' as const, width: 448, height: 168, rowGap: 20 };
  const hidden = { ...card('hidden', 2.4), hidden: true };
  const board = fresh(f, a, { ...b, z: 2 }, hidden);
  const before = board.graph();
  const p = review(board, { order: 'after' }, a.id);
  assert.ok(p.canGrow);
  assert.equal(p.layout?.slot, 2);
  assert.equal(p.layout?.slots, 3);
  assert.equal(p.frames[0].after.height, 292);
  assert.ok(p.apply('frame').ok);
  assert.deepEqual(order(board), [a.id, next.id, b.id]);
  assert.equal(world(board).get(b.id)?.y, 296);
  assert.equal(world(board).get(next.id)?.x, 336);
  assert.equal(world(board).get(hidden.id)?.hidden, true);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('quick create auto layout distinguishes nested hug from fixed expansion and keeps Fill', () => {
  const outer = shape('frame', 50, 40, {
    id: 'outer',
    layout: 'vertical',
    width: 300,
    height: 332,
    padding: 14,
    gap: 12,
    z: 0,
  });
  const f = {
    ...stage,
    layout: 'vertical' as const,
    parent: outer.id,
    sizingY: 'hug' as const,
    sizingX: 'fill' as const,
    gap: 32,
  };
  const start = { ...b, sizingX: 'fill' as const };
  const board = fresh(outer, f, a, start);
  const before = board.graph();
  const p = review(board);
  assert.ok(p.canGrow, p.reason);
  assert.deepEqual(
    p.frames.map((f) => [f.id, f.derived]),
    [
      ['stage', true],
      ['outer', false],
    ],
  );
  assert.equal(p.placed?.width, 208);
  assert.ok(p.apply('frame').ok);
  assert.equal(board.query().find((s) => s.id === next.id)?.sizingX, 'fill');
  assert.equal(world(board).get(next.id)?.y, p.placed?.y);
  assert.equal(world(board).get('outer')?.height, p.frames[1].after.height);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('quick create auto layout recovers from a locked sibling, keeps page placement independent and validates order', () => {
  const board = fresh({ ...stage, width: 990 }, a, b, { ...c, locked: true });
  const before = board.graph(),
    bad = review(board);
  assert.ok(!bad.canGrow);
  assert.match(bad.reason, /Unlock/);
  assert.ok(!bad.apply('frame').ok);
  assert.ok(!planFramedStep(board, b.id, next, { order: 'wrong' } as unknown as FramedStepOptions).ok);
  assert.ok(!planFramedStep(fresh({ ...stage, layout: 'free' }, a, b), b.id, next, { order: 'after' }).ok);
  assert.deepEqual(board.graph(), before);
  const atEnd = review(board, { order: 'end' });
  assert.ok(atEnd.apply('frame').ok);
  assert.equal(world(board).get(c.id)?.x, 560);
  board.undo();
  assert.ok(review(board).apply('page').ok);
  assert.deepEqual(world(board).get(next.id), next);
  assert.equal(world(board).get(stage.id)?.width, 990);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('quick create auto layout rejects overlap, host rejection and stale positions, preserves peer through undo', () => {
  const neighbor = shape('frame', 820, 140, { id: 'neighbor', text: 'Other', width: 400, height: 350, z: 5 });
  const board = fresh(stage, a, b, c, neighbor),
    peer = new Board(board.snapshot());
  const plan = review(board);
  assert.deepEqual(
    plan.overlaps.map((n) => n.id),
    ['neighbor'],
  );
  const before = board.graph();
  plan.overlaps.length = 0;
  assert.ok(!plan.apply('frame').ok);
  assert.ok(!plan.apply('frame', () => 'Not allowed', true).ok);
  assert.deepEqual(board.graph(), before);
  peer.update(c.id, { text: 'Shipped' });
  board.merge(peer.snapshot());
  assert.ok(!plan.apply('frame', undefined, true).ok);
  const updated = board.graph();
  assert.ok(review(board).apply('frame', undefined, true).ok);
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), updated);
});
test('quick create auto layout preserves the source note and inserts an independent note in a hug column', () => {
  const f = { ...stage, layout: 'vertical' as const, sizingY: 'hug' as const };
  const source = { ...b, kind: 'note' as const };
  const target = { ...next, kind: 'note' as const };
  const board = fresh(f, source);
  const p = review(board, { unconnected: true }, source.id, target);
  assert.equal(p.frames[0].derived, true);
  assert.ok(p.apply('frame').ok);
  assert.equal(board.query().length, 3);
  assert.equal(world(board).get(next.id)?.y, 340);
  assert.deepEqual(order(board), [b.id, next.id]);
});
test('quick create auto layout projects a pinned neighbor once when the enclosing free frame grows', () => {
  const outer = shape('frame', 20, 40, { id: 'outer', width: 752, height: 400, z: 0 });
  const row = { ...stage, parent: outer.id };
  const pinned = shape('rect', 652, 10, {
    id: 'badge',
    parent: outer.id,
    width: 80,
    height: 60,
    horizontal: 'end',
    z: 5,
  });
  const board = fresh(outer, row, a, b, c, pinned);
  const before = board.graph();
  const p = review(board);
  assert.ok(p.canGrow, p.reason);
  assert.deepEqual(
    p.frames.map((f) => [f.id, f.after.width]),
    [
      ['stage', 896],
      ['outer', 976],
    ],
  );
  assert.equal(p.layout?.reflow, 2);
  assert.ok(p.apply('frame').ok);
  assert.equal(world(board).get('badge')?.x, 896);
  assert.equal(world(board).get(next.id)?.x, p.placed?.x);
  board.undo();
  assert.deepEqual(board.graph(), before);
});

test('direct append fits fixed space, stretches Hug rows and wraps grids without rewriting a layer', () => {
  for (const frame of [
    { ...stage, width: 1000 },
    { ...stage, sizingX: 'hug' as const },
    { ...stage, layout: 'grid' as const, sizingY: 'hug' as const, rowGap: 32 },
    { ...stage, layout: 'vertical' as const, sizingY: 'hug' as const },
  ]) {
    const board = fresh(frame, a, b, c);
    const before = board.graph();
    const p = review(board, {}, c.id);
    assert.ok(p.canAppend);
    assert.ok(p.current());
    assert.equal(p.layout?.slot, 4);
    assert.equal(p.layout?.reflow, 0);
    assert.ok(!p.apply('frame', () => 'Denied').ok);
    assert.deepEqual(board.graph(), before);
    assert.ok(p.apply('frame').ok);
    assert.equal(p.current(), false);
    assert.deepEqual(
      board.query().filter((s) => [frame.id, a.id, b.id, c.id].includes(s.id)),
      [frame, a, b, c],
    );
    assert.equal(world(board).get(next.id)?.x, p.placed?.x);
    assert.equal(world(board).get(next.id)?.y, p.placed?.y);
    assert.ok(!p.apply('frame').ok);
    board.undo();
    assert.deepEqual(board.graph(), before);
  }
});

test('direct append requires an empty last slot without any fixed growth, reflow or covered content', () => {
  const row = { ...stage, sizingX: 'hug' as const };
  assert.equal(review(fresh(stage, a, b, c), {}, c.id).canAppend, false);
  assert.equal(review(fresh(row, a, b, c), {}, a.id).canAppend, false);
  assert.equal(review(fresh(row, a, b, c), { order: 'end' }, a.id).canAppend, false);
  const fixed = { ...stage, width: 1120 };
  const fill = { ...a, sizingX: 'fill' as const };
  assert.equal(review(fresh(fixed, fill, b, c), {}, c.id).canAppend, false);
  const other = shape('rect', 810, 190, { width: 64, height: 64 });
  for (const frame of [fixed, row]) {
    assert.equal(review(fresh(frame, a, b, c, other), {}, c.id).canAppend, false);
    assert.ok(review(fresh(frame, a, b, c, { ...other, hidden: true }), {}, c.id).canAppend);
  }
  const edge = shape('rect', 920, 140, { width: 48, height: 16 });
  assert.equal(review(fresh(row, a, b, c, edge), {}, c.id).canAppend, false);
  const free = planFramedStep(fresh({ ...stage, layout: 'free' }, b), b.id, next);
  assert.ok(free.ok && !free.canAppend);
});

test('direct append detects an empty sibling frame moving in a nested layout and a peer change', () => {
  const parent = shape('frame', 0, 0, {
    layout: 'horizontal',
    id: 'outer',
    sizingX: 'hug',
    height: 400,
    z: 0,
  });
  const row = { ...stage, parent: parent.id, sizingX: 'hug' as const };
  const board = fresh(parent, row, a, b, c);
  const p = review(board, {}, c.id);
  assert.ok(p.canAppend);
  const peer = new Board(board.snapshot());
  peer.edit([shape('frame', 0, 0, { parent: parent.id, width: 100, height: 100, z: 8 })]);
  board.merge(peer.snapshot());
  assert.ok(!p.current() && !p.apply('frame').ok);
  const updated = review(board, {}, c.id);
  assert.equal(updated.layout?.reflow, 0);
  assert.ok(updated.canGrow && !updated.canAppend);
});

test('placement scenes match the committed page and isolate every draft from edits', () => {
  const connection = wire(b, c);
  const pin = { ...comment(0, 0, 'Review'), anchor: c.id, pin: { u: 0.5, v: 0.5 } };
  for (const mode of ['horizontal', 'vertical', 'grid'] as const) {
    for (const order of ['before', 'after', 'end'] as const) {
      const board = fresh({ ...stage, layout: mode }, a, b, c, pin, connection);
      const before = board.graph();
      const p = review(board, { order, label: 'Check' });
      const preview = p.previewScene()!;
      const expected = structuredClone(preview);
      const placed = preview.find((s) => s.id === next.id)!;
      assert.equal(placed.x, p.placed!.x);
      assert.equal(placed.parent, stage.id);
      const onPage = p.previewScene(true)!.find((s) => s.id === next.id)!;
      assert.equal(onPage.parent, undefined);
      assert.equal(onPage.x, next.x);
      placed.x += 500;
      preview.find((s) => s.id === pin.id)!.pin!.u = 0;
      preview.pop();
      assert.deepEqual(p.previewScene(), expected);
      assert.deepEqual(board.graph(), before);
      assert.equal(board.canUndo(), false);
      assert.ok(p.apply('frame').ok);
      assert.equal(p.previewScene(), undefined);
      assert.equal(p.previewScene(true), undefined);
      // The board omits undefined optional fields, such as the default page of a wire.
      assert.deepEqual(projectScene(board.query()), JSON.parse(JSON.stringify(expected)));
      board.undo();
      assert.deepEqual(board.graph(), before);
    }
  }
});
test('blocked and stale plans never expose a false layout preview', () => {
  const board = fresh(stage, a, b, { ...c, locked: true });
  const p = review(board);
  assert.ok(!p.canGrow);
  assert.equal(p.previewScene(), undefined);
  assert.equal(p.previewScene(true)?.find((s) => s.id === next.id)?.parent, undefined);
  const end = review(board, { order: 'end' });
  assert.equal(end.previewScene()?.find((s) => s.id === next.id)?.x, end.placed?.x);
  board.update(b.id, { text: 'Changed' });
  assert.equal(end.previewScene(), undefined);
  assert.equal(p.previewScene(true), undefined);
});
