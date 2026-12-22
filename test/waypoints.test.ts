import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, fromGraph, validate, type Shape } from '../src/model';
import { diagramPaths, wirePaint } from '../src/connector';
import { wireLabelPercent, wireOffset } from '../src/waypoints';
import { connectShapes } from '../src/connections';
import { copyFragment, pasteFragment } from '../src/fragment';
import { projectScene, vector } from '../src/scene';

const pathFor = (shapes: Shape[]) => {
  const nodes = projectScene(shapes),
    w = nodes.find((s) => s.kind === 'wire')!;
  return diagramPaths([w], new Map(nodes.map((s) => [s.id, s]))).get(w.id)!;
};
function sample(routing: Shape['routing'] = 'curve', vertical = false) {
  const a = shape('rect', 0, 40, { id: 'a', angle: -0.13 });
  const b = shape('ellipse', vertical ? 20 : 720, vertical ? 680 : 92, { id: 'b', angle: 0.28 });
  const w = wire(a, b, routing);
  w.waypoints = vertical
    ? [
        [-87, -104],
        [12, 0],
        [84, 118],
      ]
    : [
        [-163, 58],
        [11, -98],
        [142, 120],
      ];
  w.labelPercent = 28;
  w.text = 'Ready';
  w.dash = 'dotted';
  return { a, b, w, shapes: [a, b, w] };
}
test('waypoint curves interpolate every grip with equal join tangents, fixed ends and reversible labels', () => {
  for (const vertical of [false, true])
    for (const routing of ['curve', 'straight', 'elbow'] as const) {
      const { a, b, w, shapes } = sample(routing, vertical);
      const p = pathFor(shapes);
      assert.equal(p.points.length, 3);
      assert.equal(p.grips.length, 4);
      for (const [i, pt] of p.points.entries()) {
        const offsets = wireOffset(p, pt);
        assert.ok(offsets.every((n, j) => Math.abs(n - w.waypoints![i][j]) < 1e-8));
      }
      assert.equal(wireLabelPercent(w, p, { x: p.mx, y: p.my }), 28);
      assert.equal(wireLabelPercent(w, p, { x: p.x, y: p.y }), 5);
      assert.equal(wireLabelPercent(w, p, { x: p.tx, y: p.ty }), 95);
      if (routing === 'curve') {
        const curves = p.d
          .split(' C ')
          .slice(1)
          .map((s) => s.split(' ').map(Number));
        assert.equal(curves.length, 4);
        assert.equal(curves[0][vertical ? 0 : 1], vertical ? p.x : p.y);
        assert.equal(curves[3][vertical ? 2 : 3], vertical ? p.tx : p.ty);
        for (let i = 0; i < 3; i++) {
          const [, , cx, cy, x, y] = curves[i],
            [u, v] = curves[i + 1];
          assert.ok(Math.abs(cx + u - 2 * x) < 1e-8 && Math.abs(cy + v - 2 * y) < 1e-8);
          assert.deepEqual({ x, y }, p.points[i]);
        }
      }
      const doc = new Board({ version: 1, title: 'Routes', shapes });
      assert.equal(connectShapes(doc, b.id, a.id, { edgeId: w.id }).ok, true);
      const back = pathFor(doc.get().shapes);
      assert.deepEqual(back.points, p.points.slice().reverse());
      assert.ok(Math.abs(back.mx - p.mx) < 1e-8 && Math.abs(back.my - p.my) < 1e-8);
      assert.ok(Math.abs(back.length - p.length) < 1e-8);
      assert.equal(doc.query({ kind: 'wire' })[0].labelPercent, 72);
      doc.undo();
      assert.equal(pathFor(doc.get().shapes).d, p.d);
      doc.destroy();
    }
});
test('copying the endpoints carries one translated route with the remapped endpoint IDs', () => {
  const { a, b, w, shapes } = sample();
  const before = pathFor(shapes);
  const data = copyFragment(shapes, [a.id, b.id]);
  const copy = pasteFragment(data);
  const after = pathFor(copy);
  const link = copy.find((s) => s.kind === 'wire')!;
  assert.notEqual(link.id, w.id);
  assert.notEqual(link.from, a.id);
  assert.notEqual(link.to, b.id);
  for (const [i, p] of after.points.entries())
    assert.ok(
      Math.abs(p.x - before.points[i].x - 28) < 1e-7 && Math.abs(p.y - before.points[i].y - 28) < 1e-7,
    );
  assert.deepEqual(link.waypoints, w.waypoints);
  assert.equal(link.labelPercent, w.labelPercent);
  assert.equal(copyFragment(shapes, [a.id]).shapes.length, 1);
});
test('extreme routes fit an uncropped SVG, explicit frames retain their own viewport and dashes stay aligned', () => {
  const { w, shapes } = sample('curve');
  w.waypoints = [
    [-90, -550],
    [68, 930],
    [85, 930],
  ];
  const p = pathFor(shapes);
  const { svg } = vector(shapes);
  const [x, y, width, height] = svg
    .match(/viewBox="([^"]+)"/)![1]
    .split(' ')
    .map(Number);
  assert.ok(svg.includes('d="' + p.d + '"'));
  assert.ok(svg.includes('x="' + p.mx + '" y="' + p.my + '"'));
  for (const q of [...p.grips, ...p.points])
    assert.ok(q.x > x && q.y > y && q.x < x + width && q.y < y + height);
  assert.equal(vector(shapes, { x: 0, y: 0, width: 400, height: 300 }).w, 400);
  const stroke = wirePaint(w, p);
  assert.ok(Math.abs(stroke.pathLength! - p.length) < 3);
});
test('manual routes and labels merge independently and reject invalid positions without touching history', () => {
  const { a, w, shapes } = sample();
  const board = new Board({ version: 1, title: 'Flow', shapes }),
    peer = new Board(board.snapshot());
  const initial = board.graph();
  for (const bad of [
    [],
    [[0]],
    [[1, 2, 3]],
    [[null, 2]],
    [[NaN, 0]],
    [[0, Infinity]],
    Array(33).fill([0, 2]),
    Array(2),
  ]) {
    assert.throws(() => validate({ version: 1, title: 'test', shapes: [{ ...w, waypoints: bad } as Shape] }));
  }
  for (const n of [0, 4, 40.5, 96, NaN]) assert.throws(() => board.update(w.id, { labelPercent: n }));
  assert.throws(() => board.update(a.id, { waypoints: [[3, 3]] }));
  assert.deepEqual(board.graph(), initial);
  board.update(w.id, { waypoints: [[66, -88]] });
  peer.update(w.id, { labelPercent: 56 });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  const saved = fromGraph(board.graph()).shapes.find((s) => s.kind === 'wire')!;
  assert.deepEqual(saved.waypoints, [[66, -88]]);
  assert.equal(saved.labelPercent, 56);
  board.undo();
  assert.equal(board.query({ kind: 'wire' })[0].labelPercent, 56);
  assert.deepEqual(board.query({ kind: 'wire' })[0].waypoints, w.waypoints);
  board.destroy();
  peer.destroy();
});
test('selected routing is used when creating a link and zero-length spans stay finite', () => {
  const { a, b } = sample();
  const doc = new Board({ version: 1, title: 'Routing', shapes: [a, b] });
  const result = connectShapes(doc, a.id, b.id, { routing: 'elbow' });
  assert.ok(result.ok);
  assert.equal(result.edge.routing, 'elbow');
  for (const routing of ['curve', 'straight', 'elbow'] as const) {
    doc.update(result.edge.id, {
      routing,
      waypoints: [
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      labelPercent: 50,
    });
    const p = pathFor(doc.get().shapes);
    assert.ok(Number.isFinite(p.length) && Number.isFinite(p.mx) && Number.isFinite(p.my));
    assert.doesNotMatch(p.d, /NaN|Infinity/);
  }
  doc.destroy();
});
test('dragging a label alone leaves both dash phase and pattern frequency unchanged', () => {
  for (const route of ['curve', 'straight', 'elbow'] as const) {
    const { w, shapes } = sample(route);
    delete w.waypoints;
    delete w.labelPercent;
    w.bend = 74;
    const before = pathFor(shapes),
      stroke = wirePaint(w, before);
    w.labelPercent = 72;
    const after = pathFor(shapes);
    assert.equal(after.d, before.d);
    assert.deepEqual(wirePaint(w, after), stroke);
    assert.ok(before.length > 0 && after.length > 0);
  }
});
