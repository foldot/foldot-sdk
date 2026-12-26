import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape, wire, type Shape } from '../src/model';
import { measureMatchSize, planMatchSize, sizeDraftCurrent, type MatchSizeOptions } from '../src/match-size';
import { firstSheet } from '../src/contract';
import { projectScene } from '../src/projection';
import { canvasOverviewBounds, rotatedBounds } from '../src/viewport';
import { comment } from '../src/comments';
import { planFlowPrototype } from '../src/storyboard';

const [a, b, c] = ['a', 'b', 'c'].map((id, i) =>
  shape('rect', [0, 160, 420][i], 30, {
    id,
    text: id,
    width: [100, 180, 90][i],
    height: [80, 120, 165][i],
    z: i + 1,
  }),
);
const middle = { keyId: 'b' };
const ids = ['a', 'b', 'c'];
const boardOf = (...shapes: Shape[]) => new Board({ version: 1, title: 'Review', shapes });
const get = (board: Board, id: string) => board.query().find((s) => s.id === id)!;
function plan(board: Board, options: MatchSizeOptions = {}, keys = ids) {
  const proposal = planMatchSize(board, keys, options);
  assert.ok(proposal.ok, proposal.ok ? '' : proposal.reason);
  return proposal;
}
const eq = (v: number, target: number) => assert.ok(Math.abs(v - target) < 1e-6, v + ' vs ' + target);
test('match size preserves unequal gaps around a key, internal links, source wires and pinned comments', () => {
  const pin = { ...comment(0, 0, 'Read'), id: 'pin', anchor: a.id, pin: { u: 0.5, v: 0.5 } };
  const board = boardOf(a, b, c, wire(a, b), wire(b, c), pin);
  planFlowPrototype(board, 'a').apply();
  const before = board.graph();
  const p = plan(board, { reference: middle }, ['c', 'a', 'b']);
  assert.equal(p.layout, 'horizontal');
  assert.equal(p.keepGaps, true);
  assert.deepEqual(p.changed, ['c', 'a']);
  assert.deepEqual([p.width, p.height], [180, 120]);
  const original = p.previewSVG(true),
    after = p.previewSVG();
  assert.notEqual(original, after);
  assert.equal(original.match(/viewBox="([^"]+)/)![1], after.match(/viewBox="([^"]+)/)![1]);
  assert.deepEqual(board.graph(), before);
  assert.deepEqual(p.apply(), { ok: true });
  const saved = board.graph();
  assert.deepEqual(before.relations, saved.relations);
  assert.ok(saved.relations.some((r) => r.kind === 'sourceWire'));
  assert.deepEqual(get(board, 'b'), b);
  const first = get(board, 'a'),
    last = get(board, 'c');
  assert.equal(first.x, -80);
  assert.equal(first.y, 10);
  assert.equal(b.x - first.x - first.width, 60);
  assert.equal(last.x - b.x - b.width, 80);
  assert.deepEqual([last.width, last.height], [180, 120]);
  const note = projectScene(board.get().shapes).find((s) => s.id === 'pin')!;
  eq(note.x, first.x + first.width * 0.5);
  eq(note.y, first.y + first.height * 0.5);
  assert.deepEqual(new Board(saved).graph(), saved);
  assert.ok(!p.apply().ok);
  assert.deepEqual(plan(board, { reference: middle }).changed, []);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), saved);
});
test('match size handles independent extremes, custom numbers and optional proportional scaling', () => {
  const board = boardOf(a, b, c);
  const maximum = plan(board);
  assert.deepEqual([maximum.width, maximum.height], [180, 165]);
  const smallest = plan(board, { reference: 'smallest' });
  assert.deepEqual([smallest.width, smallest.height], [90, 80]);
  const custom = plan(board, {
    reference: { width: 241.5 },
    axis: 'width',
    proportional: true,
    keepGaps: false,
  });
  assert.ok(custom.apply().ok);
  for (const old of [a, b, c]) {
    const item = get(board, old.id);
    eq(item.width, 241.5);
    eq(item.width / item.height, old.width / old.height);
    eq(item.x + item.width / 2, old.x + old.width / 2);
    eq(item.y + item.height / 2, old.y + old.height / 2);
    assert.equal(item.size, old.size);
  }
  assert.equal(custom.overlap, true);
});
test('match size reflows partial grid rows and keeps mixed horizontal and vertical gaps with a stable anchor', () => {
  const cards = [
    a,
    b,
    c,
    { ...a, id: 'd', y: 257, width: 92 },
    { ...b, id: 'e', x: 146, y: 257, width: 138, height: 62 },
  ];
  const board = boardOf(...cards);
  const p = plan(
    board,
    { reference: { keyId: 'e' } },
    cards.map((s) => s.id),
  );
  assert.equal(p.layout, 'grid');
  assert.ok(p.apply().ok);
  const [o, t, r, q, h] = cards.map((s) => get(board, s.id));
  assert.deepEqual(h, cards[4]);
  assert.equal(o.x, q.x);
  assert.equal(o.y, t.y);
  assert.equal(q.y, h.y);
  assert.equal(t.x - o.x - o.width, 60);
  assert.equal(r.x - t.x - t.width, 80);
  assert.equal(h.x - q.x - q.width, 54);
  assert.equal(q.y - o.y - o.height, 62);
  assert.ok(!p.overlap);
});
test('match size handles rotated cards and a proportional group in a vertical run', () => {
  const one = { ...a, angle: Math.PI / 2, group: 'art' },
    two = { ...a, id: 'part', x: 106, group: 'art' };
  const key = { ...b, x: 5, y: 360, width: 260 };
  const board = boardOf(one, two, key);
  const keys = ['a', 'part', 'b'];
  assert.ok(!planMatchSize(board, keys, { reference: middle, axis: 'width' }).ok);
  const p = plan(board, { reference: middle, axis: 'width', proportional: true }, keys);
  assert.equal(p.layout, 'vertical');
  const old = canvasOverviewBounds([one, two]);
  assert.ok(p.apply().ok);
  const now = canvasOverviewBounds([get(board, 'a'), get(board, 'part')]);
  eq(now.width, key.width);
  eq(now.height / now.width, old.height / old.width);
  eq(now.y + now.height, old.y + old.height);
  assert.equal(get(board, 'a').angle, Math.PI / 2);
  assert.deepEqual(get(board, 'b'), key);
  const solo = boardOf({ ...one, group: undefined }, key);
  assert.ok(plan(solo, { axis: 'height', reference: middle }, ['a', 'b']).apply().ok);
  const changed = get(solo, 'a');
  eq(changed.height, key.height);
  eq(rotatedBounds(changed).width, key.height);
});
test('match size scales vector points and follows nested frame constraints in one undo', () => {
  const frame = shape('frame', 0, 0, { id: 'frame', width: 310, height: 380, z: 1 });
  const target = shape('frame', 420, 0, { id: 'larger', width: 590, height: 600, z: 3 });
  const child = { ...a, parent: 'frame', horizontal: 'end' as const, vertical: 'center' as const };
  const board = boardOf(frame, target, child);
  const before = board.graph();
  const p = plan(board, { reference: { keyId: 'larger' } }, ['frame', 'a', 'larger']);
  assert.ok(p.apply().ok);
  assert.equal(get(board, 'a').x, 280);
  assert.equal(get(board, 'a').y, 140);
  assert.equal(get(board, 'frame').width, target.width);
  board.undo();
  assert.deepEqual(board.graph(), before);
  const path = shape('path', 0, 0, {
    id: 'pen',
    width: 100,
    height: 40,
    points: [
      [0, 0],
      [50, 20],
      [100, 40],
    ],
    z: 2,
  });
  const drawing = boardOf(path, b);
  const resized = plan(drawing, { reference: { width: 200, height: 120 }, keepGaps: false }, ['pen', 'b']);
  assert.ok(resized.apply().ok);
  assert.deepEqual(get(drawing, 'pen').points, [
    [0, 0],
    [100, 60],
    [200, 120],
  ]);
});
test('match size warns on new overlaps and frame overflow without moving hidden neighbours', () => {
  const frame = shape('frame', 900, 650, { id: 'page', width: 522, height: 290, z: 0 });
  const items = [a, b, c].map((s) => ({ ...s, parent: frame.id }));
  const block = { ...a, id: 'block', x: 550, parent: frame.id };
  const p = plan(boardOf(frame, ...items, block), { reference: middle });
  assert.equal(p.overflow, true);
  assert.equal(p.overlap, true);
  assert.equal(
    plan(boardOf(frame, ...items, { ...block, hidden: true }), { reference: middle }).overlap,
    false,
  );
  const stacked = boardOf(a, { ...b, x: 0 }, c);
  assert.equal(plan(stacked).keepGaps, false);
  assert.ok(!planMatchSize(stacked, ids, { keepGaps: true }).ok);
});
test('match size rejects invalid and protected layers without writing to the document', () => {
  const board = boardOf(a, b, c);
  for (const options of [
    { reference: 'no' as never },
    { axis: 'invalid' as never },
    { reference: { keyId: 'gone' } },
    { reference: { width: 400 } },
    { reference: { width: Infinity, height: 100 } },
    { reference: { width: 1e8, height: 200 } },
    { axis: 'height' as const, reference: { height: 0 } },
    { proportional: true },
  ])
    assert.ok(!planMatchSize(board, ids, options).ok);
  for (const item of [
    { ...a, hidden: true },
    { ...a, locked: true },
  ])
    assert.ok(!planMatchSize(boardOf(item, b, c), ids).ok);
  const group = boardOf({ ...a, group: 'one' }, { ...b, group: 'one' }, c);
  assert.ok(!planMatchSize(group, ['a', 'c']).ok);
  const frame = shape('frame', 0, 0, { id: 'f', layout: 'horizontal' });
  const auto = boardOf(frame, { ...a, parent: 'f' }, { ...b, parent: 'f' });
  assert.ok(!planMatchSize(auto, ['a', 'b']).ok);
  const pages = new Board({
    version: 1,
    title: 'Two',
    pages: [firstSheet, { id: 'second', name: 'Two', position: 1 }],
    shapes: [a, b, { ...c, page: 'second' }],
  });
  assert.ok(!planMatchSize(pages, ids).ok);
  assert.equal(board.canUndo(), false);
});
test('match size rejects an old plan and keeps a peer title after shared undo', () => {
  const board = boardOf(a, b, c);
  const peer = new Board(board.snapshot());
  const p = plan(board);
  peer.update('b', { text: 'New title', width: 190 });
  board.merge(peer.snapshot());
  assert.equal(p.apply().ok, false);
  const latest = board.graph();
  const next = plan(board, { reference: middle });
  assert.equal(next.width, 190);
  assert.ok(next.apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), latest);
  assert.deepEqual(peer.graph(), latest);
});

test('measure match size reports mixed axes independently and keeps rotated dimensions on undo', () => {
  const board = boardOf(a, { ...b, angle: Math.PI / 2, width: a.width }, c);
  const before = board.get();
  assert.deepEqual(measureMatchSize(board, ['a', 'b']), {
    ok: true,
    count: 2,
    width: 100,
    height: undefined,
  });
  assert.deepEqual(measureMatchSize(board, ids), { ok: true, count: 3, width: undefined, height: undefined });
  assert.equal(before, board.get());
  assert.equal(board.canUndo(), false);
  const proposal = plan(board, { axis: 'height', reference: { height: 125.5 } });
  assert.ok(proposal.apply().ok);
  assert.deepEqual(measureMatchSize(board, ids), { ok: true, count: 3, width: undefined, height: 125.5 });
  assert.equal(get(board, 'b').angle, Math.PI / 2);
  board.undo();
  assert.deepEqual(board.get(), before);
});

test('measure match size counts group envelopes and parent frames once, rejecting protected selections', () => {
  const frame = shape('frame', 420, 0, { id: 'outer', width: 340, height: 260 });
  const group = [
    { ...a, group: 'pair' },
    { ...b, group: 'pair' },
  ];
  const board = boardOf(...group, frame, { ...c, parent: frame.id });
  const keys = [...ids, frame.id];
  assert.deepEqual(measureMatchSize(board, keys), { ok: true, count: 2, width: 340, height: undefined });
  assert.equal(measureMatchSize(board, ['a', frame.id]).ok, false);
  assert.equal(measureMatchSize(board, ['c', frame.id]).ok, false);
  assert.equal(measureMatchSize(boardOf(a, { ...b, locked: true }), ['a', 'b']).ok, false);
  assert.equal(
    measureMatchSize(
      boardOf(
        { ...frame, layout: 'horizontal' },
        ...group.map((s) => ({ ...s, group: undefined, parent: frame.id })),
      ),
      ['a', 'b'],
    ).ok,
    false,
  );
  assert.ok(plan(board, { axis: 'width', reference: { width: 170 }, proportional: true }, keys).apply().ok);
  assert.deepEqual(measureMatchSize(board, keys), { ok: true, count: 2, width: 170, height: undefined });
  assert.equal(get(board, 'c').width, c.width);
});

test('relative sizing adds to each object, keeps both unequal gaps and commits one reversible edit', () => {
  const board = boardOf(a, b, c, wire(a, b), wire(b, c));
  const before = board.graph();
  const change = plan(board, { axis: 'width', reference: { delta: 16.5 } });
  assert.equal(change.width, undefined);
  assert.equal(change.layout, 'horizontal');
  assert.deepEqual(change.changed, ids);
  assert.notEqual(change.previewSVG(true), change.previewSVG());
  assert.deepEqual(board.graph(), before);
  assert.ok(change.apply().ok);
  const result = board.graph();
  assert.deepEqual(result.relations, before.relations);
  assert.deepEqual(
    ids.map((id) => {
      const s = get(board, id);
      return [s.x, s.width, s.height];
    }),
    [
      [0, 116.5, 80],
      [176.5, 196.5, 120],
      [453, 106.5, 165],
    ],
  );
  board.undo();
  assert.deepEqual(board.graph(), before);
  assert.ok(!board.canUndo());
  board.redo();
  assert.deepEqual(board.graph(), result);
});

test('relative sizing scales a partial grid from its first edge and keeps unequal gutters', () => {
  const cards = [
    a,
    b,
    c,
    { ...a, id: 'd', y: 257, width: 92 },
    { ...b, id: 'e', x: 146, y: 257, width: 138, height: 62 },
  ];
  const board = boardOf(...cards);
  const keys = cards.map((s) => s.id);
  const change = plan(board, { reference: { scale: 1.25 } }, keys);
  assert.equal(change.layout, 'grid');
  assert.ok(change.apply().ok);
  for (const s of cards) {
    const item = get(board, s.id);
    eq(item.width, s.width * 1.25);
    eq(item.height, s.height * 1.25);
  }
  const [first, second, third, fourth, fifth] = keys.map((id) => get(board, id));
  eq(second.x - first.x - first.width, 60);
  eq(third.x - second.x - second.width, 80);
  eq(fifth.x - fourth.x - fourth.width, 54);
  eq(fourth.y - third.y - third.height, 62);
  eq(first.x, a.x);
  eq(first.y, a.y);
});

test('relative sizing respects rotated group envelopes, center anchors and nested constraints', () => {
  const part = { ...a, group: 'art', angle: Math.PI / 3 };
  const second = { ...b, group: 'art' };
  const frame = shape('frame', 500, 0, { id: 'frame', width: 300, height: 250 });
  const child = { ...c, parent: frame.id, horizontal: 'end' as const, x: 120 };
  const board = boardOf(part, second, frame, child);
  const keys = [...ids, frame.id];
  const bounds = () => canvasOverviewBounds([get(board, 'a'), get(board, 'b')]);
  const before = bounds();
  assert.ok(!planMatchSize(board, keys, { axis: 'height', reference: { delta: -10 } }).ok);
  const change = plan(
    board,
    { axis: 'height', reference: { delta: -10 }, proportional: true, keepGaps: false },
    keys,
  );
  assert.ok(change.apply().ok);
  const after = bounds();
  eq(after.height, before.height - 10);
  eq(after.width / after.height, before.width / before.height);
  eq(after.x + after.width / 2, before.x + before.width / 2);
  eq(after.y + after.height / 2, before.y + before.height / 2);
  eq(get(board, 'frame').width, 288);
  eq(get(board, 'c').x, 108);
  eq(get(board, 'c').width, child.width);
  board.undo();
  assert.deepEqual(get(board, 'c'), child);
});

test('relative sizing rejects impossible results, invalid or ambiguous requests and skips zero edits', () => {
  const board = boardOf(a, b, c);
  const before = board.get();
  for (const reference of [
    { delta: -90 },
    { delta: NaN },
    { delta: Infinity },
    { scale: 0 },
    { scale: NaN },
    { scale: -1 },
    { scale: Infinity },
    { scale: 1e6 },
    { scale: 1.2, delta: 1 },
    { delta: 1, keyId: 'a' },
    { width: 90, delta: 10 },
  ]) {
    assert.ok(!planMatchSize(board, ids, { axis: 'width', reference }).ok, JSON.stringify(reference));
  }
  for (const reference of [{ delta: 0 }, { scale: 1 }]) {
    const result = plan(board, { reference });
    assert.deepEqual(result.changed, []);
    assert.ok(result.apply().ok);
  }
  assert.equal(board.get(), before);
  assert.equal(board.canUndo(), false);
});

test('relative sizing refreshes from peer geometry and undo preserves the peer revision', () => {
  const board = boardOf(a, b, c);
  const peer = new Board(board.snapshot());
  const options = { axis: 'width' as const, reference: { scale: 1.5 } };
  const stale = plan(board, options);
  peer.update('b', { width: 165, text: 'Peer' });
  board.merge(peer.snapshot());
  const latest = board.graph();
  assert.ok(!stale.apply().ok);
  assert.ok(plan(board, options).apply().ok);
  peer.merge(board.snapshot());
  eq(get(peer, 'b').width, 247.5);
  assert.deepEqual(board.graph(), peer.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), latest);
});

test('object dimensions scale Bézier controls and the rendered path without moving its origin', () => {
  const curve = shape('path', 110, 140, {
    id: 'curve',
    width: 240,
    height: 120,
    angle: Math.PI / 6,
    weight: 5,
    z: 1,
    points: [
      [0, 120, 0, 0, 80, 0],
      [240, 0, -80, 0, 0, 0],
    ],
  });
  const board = boardOf(curve);
  const original = board.graph();
  const p = plan(board, { axis: 'width', reference: { width: 420 } }, [curve.id]);
  assert.equal(p.keepGaps, false);
  assert.ok(p.previewSVG().includes('M 0 120 C 140 120 280 0 420 0'));
  assert.deepEqual(board.graph(), original);
  assert.ok(p.apply().ok);
  assert.deepEqual(get(board, curve.id), {
    ...curve,
    width: 420,
    points: [
      [0, 120, 0, 0, 140, 0],
      [420, 0, -140, 0, 0, 0],
    ],
  });
  board.undo();
  assert.deepEqual(board.graph(), original);
  const grow = plan(board, { axis: 'height', reference: { scale: 1.5 }, proportional: true }, [curve.id]);
  assert.ok(grow.apply().ok);
  assert.deepEqual(get(board, curve.id), {
    ...curve,
    width: 360,
    height: 180,
    points: [
      [0, 180, 0, 0, 120, 0],
      [360, 0, -120, 0, 0, 0],
    ],
  });
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
});

test('object dimensions keep comments, connectors, other layers and manual sizing together through undo', () => {
  const pin = { ...comment(0, 0, 'Pin'), id: 'pin', anchor: a.id, pin: { u: 1, v: 0.5 } };
  const board = boardOf(a, b, wire(a, b), pin);
  const original = board.graph();
  const change = plan(board, { axis: 'width', reference: { delta: 80 } }, ['a']);
  assert.ok(change.overlap);
  assert.ok(change.apply().ok);
  assert.deepEqual(get(board, 'a'), { ...a, width: 180 });
  assert.deepEqual(get(board, 'b'), b);
  assert.deepEqual(board.graph().relations, original.relations);
  const projected = projectScene(board.get().shapes).find((s) => s.id === 'pin')!;
  eq(projected.x, 180);
  eq(projected.y, 70);
  board.undo();
  assert.deepEqual(board.graph(), original);
  assert.ok(!board.canUndo());
});

test('object dimensions resolve fill and hug before changing just the requested axes', () => {
  const frame = shape('frame', 45, 80, {
    id: 'frame',
    width: 360,
    height: 300,
    layout: 'vertical',
    sizingY: 'hug',
    padding: 20,
    z: 1,
  });
  const child = { ...a, parent: frame.id, sizingX: 'fill' as const };
  const board = boardOf(frame, child);
  const original = board.graph();
  assert.deepEqual(measureMatchSize(board, ['a']), { ok: true, count: 1, width: 320, height: 80 });
  assert.deepEqual(measureMatchSize(board, ['frame']), { ok: true, count: 1, width: 360, height: 120 });
  const tall = plan(board, { axis: 'height', reference: { delta: 20 } }, ['a']);
  assert.ok(!tall.overflow);
  assert.ok(tall.apply().ok);
  assert.deepEqual(get(board, 'a'), { ...child, height: 100, sizingY: 'fixed' });
  assert.deepEqual(measureMatchSize(board, ['frame']), { ok: true, count: 1, width: 360, height: 140 });
  board.undo();
  const grow = plan(board, { axis: 'width', reference: { scale: 0.5 }, proportional: true }, ['a']);
  assert.ok(grow.apply().ok);
  assert.deepEqual(get(board, 'a'), { ...child, width: 160, height: 40, sizingX: 'fixed', sizingY: 'fixed' });
  board.undo();
  assert.deepEqual(board.graph(), original);
  assert.ok(plan(board, { axis: 'height', reference: { delta: 15 } }, ['frame']).apply().ok);
  assert.equal(get(board, 'frame').height, 135);
  assert.equal(get(board, 'frame').sizingY, 'fixed');
});

test('object dimensions do not apply stale changes, hidden parents, locked layers or invalid results', () => {
  const frame = shape('frame', 0, 0, { id: 'frame', width: 320, height: 200 });
  for (const state of [{ locked: true }, { hidden: true }]) {
    const hidden = boardOf({ ...frame, ...state }, { ...a, parent: frame.id });
    assert.ok(!measureMatchSize(hidden, ['a']).ok);
    assert.ok(!planMatchSize(hidden, ['a'], { axis: 'width', reference: { delta: 1 } }).ok);
    assert.ok(!planMatchSize(boardOf({ ...a, ...state }), ['a']).ok);
  }
  const edge = wire(a, b);
  const board = boardOf(a, b, edge, comment(0, 0, 'Note'));
  for (const key of [edge.id, 'missing', board.get().shapes.find((s) => s.kind === 'comment')!.id]) {
    assert.ok(!measureMatchSize(board, [key]).ok);
  }
  assert.ok(!planMatchSize(board, ['a'], { axis: 'width', reference: { delta: -100 } }).ok);
  const stale = plan(board, { axis: 'height', reference: { height: 90 } }, ['a']);
  const peer = new Board(board.snapshot());
  peer.update('a', { width: 125, text: 'Other editor' });
  board.merge(peer.snapshot());
  const latest = board.graph();
  assert.ok(!stale.apply().ok);
  assert.ok(plan(board, { axis: 'width', reference: { delta: 25 } }, ['a']).apply().ok);
  peer.merge(board.snapshot());
  assert.equal(get(peer, 'a').width, 150);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), latest);
});

test('object dimensions propagate free-frame constraints once and preserve locked children', () => {
  const frame = shape('frame', 120, 45, { id: 'canvas', width: 400, height: 200, z: 0 });
  const child = { ...a, parent: frame.id, horizontal: 'end' as const, vertical: 'center' as const };
  const board = boardOf(frame, child, { ...b, locked: true, parent: frame.id, horizontal: 'end' as const });
  const before = board.graph();
  assert.ok(plan(board, { reference: { scale: 1.5 } }, [frame.id]).apply().ok);
  assert.deepEqual(get(board, 'canvas'), { ...frame, width: 600, height: 300 });
  assert.deepEqual(get(board, 'a'), { ...child, x: 200, y: 80 });
  assert.equal(get(board, 'b').x, b.x);
  board.undo();
  assert.deepEqual(board.graph(), before);
});

test('resize origin keeps every local anchor fixed through rotation, nested placement and undo', () => {
  const frame = shape('frame', 824, -96, { id: 'frame', width: 700, height: 500, z: 0 });
  for (const angle of [0, Math.PI / 2, -Math.PI / 3, 2.34]) {
    for (const origin of [
      'top-left',
      'top',
      'top-right',
      'left',
      'center',
      'right',
      'bottom-left',
      'bottom',
      'bottom-right',
    ] as const) {
      const step = { ...a, x: 210, y: 105, angle, parent: frame.id };
      const u = origin.includes('left') ? 0 : origin.includes('right') ? 1 : 0.5;
      const v = origin.includes('top') ? 0 : origin.includes('bottom') ? 1 : 0.5;
      const pin = { ...comment(0, 0, 'Fixed'), id: 'pin', anchor: step.id, pin: { u, v } };
      const board = boardOf(frame, step, pin);
      const before = board.graph();
      const position = () => projectScene(board.get().shapes).find((s) => s.id === 'pin')!;
      const original = position();
      const update = plan(board, { origin, reference: { width: 144.5, height: 37.25 } }, ['a']);
      assert.notEqual(update.previewSVG(), update.previewSVG(true));
      assert.deepEqual(board.graph(), before);
      assert.ok(update.apply().ok);
      eq(position().x, original.x);
      eq(position().y, original.y);
      const resized = get(board, 'a');
      assert.deepEqual([resized.width, resized.height, resized.angle], [144.5, 37.25, angle]);
      assert.deepEqual(board.graph().relations, before.relations);
      board.undo();
      assert.deepEqual(board.graph(), before);
      assert.ok(!board.canUndo());
    }
  }
});

test('resize origin moves a free frame once and keeps its end-constrained child in place', () => {
  const frame = shape('frame', 240, 400, { id: 'page', width: 440, height: 300, z: 0 });
  const child = {
    ...a,
    parent: frame.id,
    x: 300,
    y: 170,
    horizontal: 'end' as const,
    vertical: 'end' as const,
  };
  const board = boardOf(frame, child);
  const before = board.graph();
  const proposal = plan(board, { reference: { scale: 1.25 }, origin: 'bottom-right' }, ['page']);
  assert.ok(proposal.apply().ok);
  assert.deepEqual(get(board, 'page'), { ...frame, x: 130, y: 325, width: 550, height: 375 });
  assert.deepEqual(get(board, 'a'), { ...child, x: 410, y: 245 });
  board.undo();
  assert.deepEqual(board.graph(), before);
});

test('resize origin follows the actual height of a wrapping frame and excludes its placed children', () => {
  const frame = shape('frame', 20, 160, {
    id: 'grid',
    layout: 'grid',
    padding: 10,
    gap: 10,
    width: 260,
    height: 600,
    sizingY: 'hug',
    z: 0,
  });
  const board = boardOf(frame, { ...a, parent: 'grid' }, { ...b, width: 100, parent: 'grid' });
  const before = board.graph();
  const info = () => projectScene(board.get().shapes).find((s) => s.id === 'grid')!;
  const previous = info();
  assert.equal(previous.height, 140);
  const options = { origin: 'bottom' as const, axis: 'width' as const, reference: { width: 155 } };
  assert.ok(!planMatchSize(board, ['a'], options).ok);
  assert.ok(plan(board, options, ['grid']).apply().ok);
  const current = info();
  assert.equal(current.height, 230);
  eq(current.y + current.height, previous.y + previous.height);
  eq(current.x + current.width / 2, previous.x + previous.width / 2);
  assert.equal(get(board, 'grid').sizingY, 'hug');
  board.undo();
  assert.deepEqual(board.graph(), before);
});

test('resize origin rejects ambiguous and stale requests and preserves peer changes through undo', () => {
  const board = boardOf(a, b, wire(a, b));
  const peer = new Board(board.snapshot());
  const opts = {
    origin: 'right' as const,
    axis: 'width' as const,
    reference: { delta: 100 },
    proportional: true,
  };
  assert.ok(!planMatchSize(board, ['a', 'b'], opts).ok);
  for (const origin of ['top left', '', false, null, 4])
    assert.ok(!planMatchSize(board, ['a'], { ...opts, origin: origin as never }).ok);
  assert.ok(plan(board, { ...opts, reference: { delta: 0 } }, ['a']).apply().ok);
  assert.ok(!board.canUndo());
  const stale = plan(board, opts, ['a']);
  peer.update('a', { text: 'Reviewed', x: 15 });
  board.merge(peer.snapshot());
  const latest = board.graph();
  assert.ok(!stale.apply().ok);
  const next = plan(board, opts, ['a']);
  assert.ok(!next.overlap);
  assert.ok(next.apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.deepEqual(board.graph().relations, latest.relations);
  assert.deepEqual(get(peer, 'a'), { ...a, text: 'Reviewed', width: 200, height: 160, x: -85, y: -10 });
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), latest);
});

test('a numeric draft survives a peer edit outside its free layer but old plans remain invalid', () => {
  const board = boardOf(a, b, wire(a, b));
  const before = board.get();
  const peer = new Board(board.snapshot());
  const opts = { axis: 'width' as const, reference: { delta: 35 }, origin: 'right' as const };
  const old = plan(board, opts, ['a']);
  peer.update('b', { y: 97, text: 'Reviewed' });
  board.merge(peer.snapshot());
  const latest = board.graph();
  assert.equal(sizeDraftCurrent(before, board.get(), ['a']), true);
  assert.equal(sizeDraftCurrent(before, board.get(), ['b']), false);
  assert.equal(sizeDraftCurrent(before, board.get(), ['a', 'b']), false);
  assert.ok(!old.apply().ok);
  assert.ok(plan(board, opts, ['a']).apply().ok);
  eq(get(board, 'a').x, -35);
  assert.equal(get(board, 'b').text, 'Reviewed');
  board.undo();
  assert.deepEqual(board.graph(), latest);
});

test('numeric drafts reject changed content, a moved parent, managed layouts and deleted layers', () => {
  const parent = shape('frame', 10, 20, { id: 'parent', width: 320, height: 200 });
  const child = { ...a, parent: parent.id };
  const base = boardOf(parent, child, b).get();
  const changed = { ...base, shapes: [parent, child, { ...b, y: 90 }] };
  assert.ok(sizeDraftCurrent(base, changed, ['a']));
  assert.ok(!sizeDraftCurrent(base, changed, ['parent']));
  for (const shapes of [
    [parent, b],
    [parent, { ...child, text: 'Other' }, b],
    [parent, { ...child, width: 300 }, b],
    [parent, { ...child, locked: true }, b],
    [{ ...parent, x: 80 }, child, b],
    [{ ...parent, locked: true }, child, b],
  ])
    assert.ok(!sizeDraftCurrent(base, { ...base, shapes }, ['a']));
  const managed = { ...parent, layout: 'horizontal' as const };
  assert.ok(
    !sizeDraftCurrent(
      { ...base, shapes: [managed, child, b] },
      { ...base, shapes: [managed, child, { ...b, y: 15 }] },
      ['a'],
    ),
  );
});
