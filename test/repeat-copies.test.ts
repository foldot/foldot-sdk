import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planCopies, copyStep, type RepeatOptions } from '../src/repeat-copies';
import { planFlowPrototype } from '../src/storyboard';
const a = shape('rect', 20, 10, { id: 'a', width: 120, height: 60, text: 'Proof', z: 1 });
const b = shape('ellipse', 220, 10, { id: 'b', text: 'Send', z: 2 });
const line = { ...wire(a, b), id: 'line', text: 'OK', z: 3 };
const options = { count: 2, dx: 140, dy: -12 };
const boardOf = (...shapes: Shape[]) => new Board({ version: 1, title: 'Copies', shapes });
function plan(board: Board, ids: string[], o: RepeatOptions = options) {
  const p = planCopies(board, ids, o);
  assert.ok(p.ok, p.ok ? '' : p.reason);
  return p;
}
const item = (board: Board, id: string) => board.get().shapes.find((s) => s.id === id)!;
test('repeat copies preview, cumulative translation and rotation, undo, redo and graph reload', () => {
  const board = boardOf(a),
    original = board.graph();
  const p = plan(board, ['a'], { ...options, degrees: 45 });
  assert.match(p.previewSVG(), /Proof/);
  assert.deepEqual(board.graph(), original);
  assert.equal(p.apply().ok, true);
  const [one, two] = p.sets.map(([id]) => item(board, id));
  assert.deepEqual(copyStep([one], [two]), { dx: 140, dy: -12, degrees: 45 });
  assert.equal(two.angle, Math.PI / 2);
  assert.deepEqual([two.x, two.y], [300, -14]);
  assert.equal(p.apply().ok, false);
  const after = board.graph();
  assert.deepEqual(new Board(after).graph(), after);
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('repeat copies uses rotated bounds and wraps incomplete rows starting after the original', () => {
  const board = boardOf({ ...a, angle: Math.PI / 2 });
  const p = plan(board, ['a'], { count: 4, mode: 'grid', columns: 3, columnGap: 14, rowGap: 21 });
  assert.ok(p.apply().ok);
  assert.deepEqual(
    p.sets.map(([id]) => {
      const s = item(board, id);
      return [Math.round(s.x), Math.round(s.y)];
    }),
    [
      [94, 10],
      [168, 10],
      [20, 151],
      [94, 151],
    ],
  );
  assert.deepEqual([Math.round(p.extent.width), Math.round(p.extent.height)], [208, 261]);
});
test('repeat copies keeps local coordinates, nested frame children and unique groups, including internal links only', () => {
  const outer = shape('frame', 1080, 970, { id: 'outer', width: 570, height: 400, z: 0 });
  const frame = shape('frame', 55, 50, { id: 'frame', width: 400, height: 200, parent: 'outer', z: 1 });
  const third = { ...b, id: 'c', x: 700 };
  const board = boardOf(
    outer,
    frame,
    ...[a, b].map((s) => ({ ...s, group: 'pair', parent: frame.id })),
    line,
    third,
    wire(b, third),
  );
  const p = plan(board, ['frame', 'b', 'a']);
  assert.deepEqual(p.sources, ['frame']);
  assert.equal(p.overflow, true);
  assert.equal(p.objectCount, 8);
  assert.match(p.previewSVG(), /Proof/);
  assert.ok(p.apply().ok);
  const groups = new Set(['pair']);
  for (const [id] of p.sets) {
    const f = item(board, id);
    assert.equal(f.parent, 'outer');
    const kids = board.query({ parent: id });
    assert.equal(kids.length, 2);
    const left = kids.find((k) => k.kind === 'rect')!;
    assert.equal(left.x, 20);
    assert.equal(left.y, 10);
    assert.ok(left.group && !groups.has(left.group));
    groups.add(left.group);
    assert.equal(kids[1].group, kids[0].group);
    const edges = board.query().filter((w) => w.from === left.id);
    assert.equal(edges.length, 1);
    assert.equal(edges[0].to, kids.find((k) => k.kind === 'ellipse')!.id);
  }
  assert.equal(board.query().filter((w) => w.to === 'c').length, 1);
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
});
test('repeat copies remaps flow source, button and wire relations independently in each set', () => {
  const board = boardOf(a, b, line);
  const frames = planFlowPrototype(board, 'a').apply();
  const p = plan(board, ['a', 'b', ...frames]);
  assert.ok(p.apply().ok);
  for (const ids of p.sets) {
    const entry = board
      .query()
      .find((s) => ids.includes(s.id) && s.kind === 'frame' && item(board, s.sourceNote!).text === 'Proof')!;
    assert.ok(ids.includes(entry.sourceNote!));
    const button = board.query({ parent: entry.id }).find((s) => s.sourceWire)!;
    assert.ok(ids.includes(button.to!));
    assert.notEqual(button.sourceWire, line.id);
    const edge = item(board, button.sourceWire!);
    assert.equal(edge.from, entry.sourceNote);
    assert.equal(edge.to, item(board, button.to!).sourceNote);
  }
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
});
test('repeat copies aborts on a peer edit, a rejected rule, a thrown rule or a rule editing the board', () => {
  const board = boardOf(a, b, line),
    peer = new Board();
  peer.merge(board.snapshot());
  const p = plan(board, ['a', 'b']);
  peer.update('a', { text: 'Changed' });
  board.merge(peer.snapshot());
  assert.equal(p.apply().ok, false);
  assert.equal(item(board, 'a').text, 'Changed');
  let seen = 0;
  const refusal = plan(board, ['a', 'b'], {
    ...options,
    rule: ({ wires }) => {
      assert.equal(wires.length, 2);
      if (++seen === 2) return 'Quota';
    },
  });
  assert.deepEqual(refusal.apply(), { ok: false, reason: 'Quota' });
  assert.equal(
    plan(board, ['a', 'b'], {
      ...options,
      rule: () => {
        throw Error();
      },
    }).apply().ok,
    false,
  );
  const stale = plan(board, ['a', 'b'], {
    ...options,
    rule: () => {
      board.update('b', { text: 'Updated' });
      return undefined;
    },
  });
  assert.equal(stale.apply().ok, false);
  assert.equal(board.get().shapes.length, 3);
});
test('repeat copies rejects missing, repeated, locked, hidden or auto-positioned roots, invalid fields and board limits', () => {
  const board = boardOf(a, b, line);
  for (const ids of [[], ['missing'], ['a', 'a'], ['line']])
    assert.equal(planCopies(board, ids, options).ok, false);
  for (const changes of [
    { count: NaN },
    { count: -1 },
    { count: 1.1 },
    { count: 50000 },
    { dy: Infinity },
    { dx: 1e8 },
    { degrees: NaN },
    { dx: 0, dy: 0, degrees: 360 },
  ]) {
    assert.equal(planCopies(board, ['a'], { ...options, ...changes }).ok, false);
  }
  for (const columns of [0, 4, 1.5, NaN])
    assert.equal(
      planCopies(board, ['a'], { mode: 'grid', count: 2, columns, rowGap: 4, columnGap: 12 }).ok,
      false,
    );
  for (const props of [{ hidden: true }, { locked: true }, { layout: 'horizontal' as const }]) {
    const frame = shape('frame', 0, 0, { id: 'frame', ...props });
    const child = boardOf(frame, { ...a, parent: 'frame' });
    assert.equal(planCopies(child, ['a'], options).ok, false);
  }
  assert.equal(planCopies(board, ['a', 'b'], { ...options, degrees: 5 }).ok, false);
  assert.ok(plan(board, ['a'], { count: 2, dx: 0, dy: 0, degrees: -15 }).apply().ok);
});
test('smart duplicate requires exactly the same rigid step for every root', () => {
  const moved = [a, b].map((s) => ({ ...s, x: s.x - 12, y: s.y + 90 }));
  assert.deepEqual(copyStep([a, b], moved), { dx: -12, dy: 90, degrees: 0 });
  for (const changes of [
    { page: 'other' },
    { parent: 'frame' },
    { x: 55 },
    { width: 20 },
    { angle: Math.PI / 2 },
  ]) {
    assert.equal(copyStep([a, b], [moved[0], { ...moved[1], ...changes }]), undefined);
  }
  assert.equal(copyStep([a], [a]), undefined);
  assert.equal(copyStep([a, b], [moved[0]]), undefined);
});
