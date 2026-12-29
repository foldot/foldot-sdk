import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { comment } from '../src/comments';
import { commentLocation, projectScene } from '../src/projection';
import { planFlowLayout, layoutPositions, type FlowLayoutOptions } from '../src/flow-layout';
import { diagramPaths } from '../src/connector';
import { canvasOverviewBounds, rotatedBounds } from '../src/viewport';
import { planFlowPrototype } from '../src/storyboard';
const names = ['draft', 'proof', 'print', 'web', 'review', 'publish'];
function fixture(extra: Shape[] = [], cycle = false, turn = false) {
  const cards = names.map((id, i) =>
    shape(
      i === 0 ? 'note' : i === 1 ? 'diamond' : 'rect',
      1780 + i * 260,
      1280 + [0, 105, -90, 141, 100, -15][i],
      {
        id,
        z: i + 1,
        text: id,
        width: 120 + i * 7,
        height: 80 + i * 6,
        angle: turn ? i * 0.21 : 0,
        fill: '#D8EFA4',
        bold: true,
      },
    ),
  );
  const pin = {
    ...comment(0, 0, 'Revise'),
    id: 'pin',
    z: 30,
    ...commentLocation({ x: cards[2].x + 49, y: cards[2].y + 42 }, cards[2]),
  };
  const arcs = [
    [0, 1],
    [1, 2],
    [1, 3],
    [2, 4],
    [3, 4],
    [4, 5],
  ];
  if (cycle) arcs.push([4, 1]);
  const links = arcs.map(([a, b], i) => ({
    ...wire(cards[a], cards[b]),
    id: 'path' + i,
    z: 50 + i,
    text: 'Open ' + i,
    autoRoute: true,
    stroke: '#224455',
    weight: 3,
  }));
  return new Board({ version: 1, title: 'Studio', shapes: [...cards, pin, ...links, ...extra] });
}
const find = (b: Board, id: string) => b.query().find((s) => s.id === id)!;
const hit = (a: Shape, b: Shape) => {
  const r = rotatedBounds(a),
    s = rotatedBounds(b);
  return (
    r.x < s.x + s.width - 1e-5 &&
    r.x + r.width > s.x + 1e-5 &&
    r.y < s.y + s.height - 1e-5 &&
    r.y + r.height > s.y + 1e-5
  );
};
function sameCenter(
  first: ReturnType<typeof canvasOverviewBounds>,
  last: ReturnType<typeof canvasOverviewBounds>,
) {
  assert.ok(Math.abs(first.x + first.width / 2 - last.x - last.width / 2) < 1e-5);
  assert.ok(Math.abs(first.y + first.height / 2 - last.y - last.height / 2) < 1e-5);
}
for (const direction of ['right', 'down', 'left', 'up'] as const)
  test(
    'arrange flow ' +
      direction +
      ' keeps rotated bounds clear and preserves the center, layers, pin, links and history',
    () => {
      const board = fixture([], false, true),
        peer = new Board(board.snapshot()),
        before = board.graph();
      const existing = names.map((id) => find(board, id));
      const plan = planFlowLayout(board, names, { direction, gap: 68.5, branchGap: 37.5 });
      assert.ok(plan.ok);
      assert.deepEqual(board.graph(), before);
      assert.equal(board.canUndo(), false);
      assert.equal(plan.levels, 5);
      assert.equal(plan.returns, 0);
      assert.equal(plan.overlaps.length, 0);
      sameCenter(canvasOverviewBounds(existing), plan.bounds);
      const axis = direction === 'right' || direction === 'left' ? 'x' : 'y';
      const sign = direction === 'right' || direction === 'down' ? 1 : -1;
      assert.ok((plan.nodes[5][axis] - plan.nodes[0][axis]) * sign > 0);
      const [first, second] = plan.nodes.slice(0, 2).map(rotatedBounds);
      const length = axis === 'x' ? 'width' : 'height';
      assert.ok(
        Math.abs(
          (sign > 0
            ? second[axis] - first[axis] - first[length]
            : first[axis] - second[axis] - second[length]) - 68.5,
        ) < 1e-5,
      );
      for (const [i, s] of plan.nodes.entries())
        for (const t of plan.nodes.slice(i + 1)) assert.ok(!hit(s, t));
      const svg = plan.previewSVG();
      assert.doesNotMatch(svg, /Revise/);
      plan.nodes[0].text = 'Tampered';
      assert.ok(plan.apply().ok);
      const after = board.graph();
      const projected = new Map(projectScene(board.query()).map((s) => [s.id, s]));
      for (const path of diagramPaths(board.query({ kind: 'wire' }), projected).values())
        assert.ok(svg.includes('d="' + path.d + '"'));
      assert.deepEqual(before.relations, after.relations);
      for (const id of names) {
        const old = existing.find((s) => s.id === id)!,
          next = find(board, id);
        assert.deepEqual(next, { ...old, x: next.x, y: next.y });
      }
      assert.deepEqual(board.query({ kind: 'wire' }), peer.query({ kind: 'wire' }));
      assert.deepEqual(board.query({ kind: 'comment' }), peer.query({ kind: 'comment' }));
      assert.equal(projected.get('pin')!.x, projected.get('print')!.x + 49);
      const same = planFlowLayout(board, names, { direction, gap: 68.5, branchGap: 37.5 });
      assert.ok(same.ok && same.changed === 0);
      peer.merge(board.snapshot());
      assert.deepEqual(peer.graph(), after);
      board.undo();
      peer.merge(board.snapshot());
      assert.deepEqual(peer.graph(), before);
      board.redo();
      assert.deepEqual(board.graph(), after);
      assert.deepEqual(new Board(after).graph(), after);
    },
  );
test('a loop and parallel wires keep their identity while the layout follows the forward steps', () => {
  const board = fixture([], true);
  board.edit([
    { ...wire(find(board, 'proof'), find(board, 'print')), id: 'other', text: 'Proof again', z: 101 },
  ]);
  const original = board.query({ kind: 'wire' });
  const plan = planFlowLayout(board, names);
  assert.ok(plan.ok);
  assert.equal(plan.returns, 1);
  assert.equal(plan.levels, 5);
  assert.ok(plan.apply().ok);
  assert.deepEqual(board.query({ kind: 'wire' }), original);
  assert.equal(planFlowPrototype(board, 'draft').sources.length, 6);
  assert.ok(find(board, 'review').x > find(board, 'proof').x);
});
test('a nearby object needs consent or a clear move, and a stale plan cannot apply', () => {
  const base = fixture(),
    target = planFlowLayout(base, names);
  assert.ok(target.ok);
  const pos = target.nodes[0];
  const other = shape('rect', pos.x, pos.y, {
    id: 'book',
    z: 80,
    width: 98,
    height: 72,
    text: 'Notes',
    locked: true,
  });
  const board = fixture([other]),
    before = board.graph();
  const plan = planFlowLayout(board, names);
  assert.ok(plan.ok);
  assert.deepEqual(plan.overlaps, ['book']);
  plan.overlaps.length = 0;
  assert.equal(plan.apply().ok, false);
  assert.deepEqual(board.graph(), before);
  const safe = planFlowLayout(board, names, { findSpace: true });
  assert.ok(safe.ok && safe.shifted);
  assert.ok(safe.nodes.every((s) => !hit(s, other)));
  assert.ok(safe.apply().ok);
  assert.deepEqual(find(board, 'book'), other);
  board.undo();
  assert.deepEqual(board.graph(), before);
  const accept = planFlowLayout(board, names);
  assert.ok(accept.ok && accept.apply({ allowOverlap: true }).ok);
  assert.ok(hit(find(board, 'draft'), other));
  board.undo();
  const stale = planFlowLayout(board, names, { findSpace: true });
  assert.ok(stale.ok);
  const peer = new Board(board.snapshot());
  peer.update('web', { text: 'Online' });
  board.merge(peer.snapshot());
  assert.equal(stale.apply().ok, false);
  assert.equal(find(board, 'web').text, 'Online');
});
test('free frames keep local coordinates, constrain the proposed bounds and reject fixed auto layouts', () => {
  const f = shape('frame', 800, 920, { id: 'f', z: 0, width: 1400, height: 480 });
  const board = fixture([f]);
  board.edit(names.map((id, i) => ({ ...find(board, id), parent: 'f', x: 10 + i * 170, y: 100 })));
  const before = board.graph();
  const plan = planFlowLayout(board, names, { gap: 60 });
  assert.ok(plan.ok);
  assert.ok(plan.bounds.x >= 800 && plan.bounds.y >= 920);
  assert.ok(plan.nodes.every((s) => s.x >= 0 && s.y >= 0 && s.parent === 'f'));
  assert.ok(plan.apply().ok);
  assert.deepEqual(find(board, 'f'), f);
  board.undo();
  assert.deepEqual(board.graph(), before);
  assert.equal(planFlowLayout(board, names, { direction: 'down' }).ok, false);
  board.update('f', { layout: 'horizontal' });
  assert.equal(planFlowLayout(board, names).ok, false);
});
test('invalid inputs, mixed parents and locked or missing layers cannot be moved', () => {
  const b = fixture(),
    before = b.graph();
  for (const opt of [
    { gap: -0.1 },
    { branchGap: 2001 },
    { gap: NaN },
    { direction: 'invalid' },
  ] as FlowLayoutOptions[])
    assert.equal(planFlowLayout(b, names, opt).ok, false);
  for (const invalid of [
    [],
    ['draft'],
    ['draft', 'draft'],
    ['draft', 'missing'],
    ['draft', 'pin'],
    ['draft', 'path0'],
  ])
    assert.equal(planFlowLayout(b, invalid).ok, false);
  assert.deepEqual(b.graph(), before);
  for (const patch of [{ hidden: true }, { locked: true }, { group: 'other' }]) {
    const fresh = fixture();
    fresh.update('print', patch);
    const old = fresh.graph();
    assert.equal(planFlowLayout(fresh, names).ok, false);
    assert.deepEqual(fresh.graph(), old);
  }
  const f = shape('frame', 80, 70, { id: 'work', z: 0, width: 2000, height: 1400 });
  const inside = fixture([f]);
  inside.update('draft', { parent: f.id });
  assert.equal(planFlowLayout(inside, names).ok, false);
});
test('layout ranks a long cycle iteratively and keeps an isolated card clear of all the others', () => {
  const cards = Array.from({ length: 12000 }, (_, i) =>
    shape('rect', 0, i, { id: 'n' + i, width: 90, height: 60 }),
  );
  const edges = cards.map((s, i) => ({ from: s.id, to: cards[(i + 1) % cards.length].id }));
  const result = layoutPositions([...cards, shape('note', 123, 100, { id: 'loose' })], edges, 'right', 20, 8);
  assert.equal(result.returns, 1);
  assert.equal(result.levels, 12000);
  assert.ok(result.nodes[11999].x > 1e6);
  assert.ok(!hit(result.nodes[0], result.nodes.at(-1)!));
});

test('arranging branches with uneven depths a second time is a no-op', () => {
  for (const n of [19, 37, 100, 161]) {
    const cards = Array.from({ length: n }, (_, i) =>
      shape('rect', (i % 8) * 214, Math.floor(i / 8) * 215 + ((i * 29) % 52), {
        id: 'p' + i,
        z: i + 1,
        width: 150,
        height: 90,
      }),
    );
    const wires = cards.slice(1).map((s, i) => ({ ...wire(cards[Math.floor(i / 2)], s), z: 1000 + i }));
    const b = new Board({ version: 1, title: 'Studio', shapes: [...cards, ...wires] });
    const seeds = cards.map((s) => s.id);
    for (const direction of ['right', 'left', 'up', 'down'] as const) {
      const first = planFlowLayout(b, seeds, { direction });
      assert.ok(first.ok && first.apply().ok);
      const again = planFlowLayout(b, seeds, { direction });
      assert.ok(again.ok);
      assert.equal(again.changed, 0);
    }
    b.destroy();
  }
});
