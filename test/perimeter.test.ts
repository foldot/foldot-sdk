import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, fromGraph, validate, type Shape, type EdgePosition } from '../src/model';
import { connectionPort, diagramPaths } from '../src/connector';
import { nearestConnectionPoint } from '../src/perimeter';
import { nearestPort } from '../src/connection-handles';
import { connectShapes } from '../src/connections';
import { polygonPoints, nearPolygon } from '../src/geometry';
import { vector, projectScene } from '../src/scene';
import { copyFragment, pasteFragment } from '../src/fragment';
import { presentationDocument } from '../src/presentation';

const close = (a: number, b: number, tolerance = 0.00001) =>
  assert.ok(Math.abs(a - b) < tolerance, a + ' ≠ ' + b);
function pagePoint(s: Shape, u: number, v: number) {
  const dx = (u - 0.5) * s.width,
    dy = (v - 0.5) * s.height;
  return {
    x: s.x + s.width / 2 + dx * Math.cos(s.angle) - dy * Math.sin(s.angle),
    y: s.y + s.height / 2 + dx * Math.sin(s.angle) + dy * Math.cos(s.angle),
  };
}
function route(shapes: Shape[]) {
  const items = projectScene(shapes),
    w = items.find((s) => s.kind === 'wire')!;
  return diagramPaths([w], new Map(items.map((s) => [s.id, s]))).get(w.id)!;
}
test('edge coordinates interpolate every straight segment of rotated built-in polygons including concavities', () => {
  for (const kind of ['triangle', 'diamond', 'polygon', 'star', 'callout', 'chevron'] as const)
    for (const angle of [0, 0.28, -1.3, Math.PI / 2]) {
      const a = shape(kind, -245, 43, { width: 250, height: 130, angle });
      const vertices = polygonPoints(a);
      for (let i = 0; i < vertices.length; i++)
        for (const t of [0.01, 0.23, 0.55, 0.98]) {
          const [x, y] = vertices[i],
            [tx, ty] = vertices[(i + 1) % vertices.length];
          const pt = pagePoint(a, (x + (tx - x) * t) / a.width, (y + (ty - y) * t) / a.height);
          const uv = nearestConnectionPoint(a, pt);
          const hit = connectionPort(a, uv);
          close(hit.x, pt.x);
          close(hit.y, pt.y);
          close(Math.hypot(hit.normal.x, hit.normal.y), 1);
          const next = { ...a, x: 2, y: 86, width: 110, height: 400, angle: angle + 0.7 };
          const out = connectionPort(next, uv);
          const expected = pagePoint(next, uv.u, uv.v);
          close(out.x, expected.x);
          close(out.y, expected.y);
          assert.ok(nearPolygon(next, uv.u * next.width, uv.v * next.height, 0.00001));
        }
    }
});
test('ellipse projection finds the nearest real outline and aligns the normal in world space', () => {
  for (const [w, h] of [
    [84, 84],
    [460, 52],
    [60, 285],
  ])
    for (const angle of [0, 0.74, -0.45]) {
      const a = shape('ellipse', 160, 40, { width: w, height: h, angle });
      for (let i = 0; i < 64; i++) {
        const t = (Math.PI * i) / 32;
        const pt = pagePoint(a, 0.5 + Math.cos(t) / 2, 0.5 + Math.sin(t) / 2);
        const p = connectionPort(a, { u: 0.5 + Math.cos(t) / 2, v: 0.5 + Math.sin(t) / 2 });
        const target = { x: pt.x + p.normal.x * 12, y: pt.y + p.normal.y * 12 };
        const uv = nearestConnectionPoint(a, target),
          hit = connectionPort(a, uv);
        close(hit.x, pt.x);
        close(hit.y, pt.y);
        close(Math.hypot((uv.u - 0.5) * 2, (uv.v - 0.5) * 2), 1);
        const tangentX = -w * Math.sin(t) * Math.cos(angle) - h * Math.cos(t) * Math.sin(angle);
        const tangentY = -w * Math.sin(t) * Math.sin(angle) + h * Math.cos(t) * Math.cos(angle);
        close(tangentX * hit.normal.x + tangentY * hit.normal.y, 0);
      }
      for (const [u, v] of [
        [0.5, 0.5],
        [0.5, 0.6],
        [0.51, 0.5],
        [0.2, 0.3],
        [0.03, 0.96],
        [0.52, 0.0001],
      ]) {
        const q = pagePoint(a, u, v);
        const p = connectionPort(a, nearestConnectionPoint(a, q));
        const dist = Math.hypot(q.x - p.x, q.y - p.y);
        for (let i = 0; i < 720; i++) {
          const other = pagePoint(
            a,
            0.5 + Math.cos((i * Math.PI) / 360) / 2,
            0.5 + Math.sin((i * Math.PI) / 360) / 2,
          );
          assert.ok(
            dist <= Math.hypot(q.x - other.x, q.y - other.y) + 0.001,
            JSON.stringify({ w, h, angle, u, v, p, q, dist, other }),
          );
        }
      }
    }
});
test('rounded corners, automatic center drops and named snapping remain distinct at all zoom levels', () => {
  const s = shape('rect', 35, 80, { width: 180, height: 120, radius: 36, angle: 0.45 });
  assert.equal(nearestPort(s, pagePoint(s, 0.5, 0.5), 16, 10), undefined);
  assert.equal(nearestPort(s, pagePoint(s, 1, 0.48), 16, 10), 'right');
  const exact = nearestPort(s, pagePoint(s, 1, 0.48), 16, 0) as EdgePosition;
  close(exact.u, 1);
  close(exact.v, 0.48);
  for (let i = 0; i < 4; i++) {
    const uv = nearestConnectionPoint(s, pagePoint(s, i % 2, Math.floor(i / 2)));
    const x = uv.u * 180,
      y = uv.v * 120;
    close(Math.hypot(Math.min(x, 180 - x) - 36, Math.min(y, 120 - y) - 36), 36);
    const c = connectionPort(s, uv);
    close(Math.hypot(c.normal.x, c.normal.y), 1);
    const moved = { ...s, radius: 0, angle: -0.9 };
    const out = connectionPort(moved, uv);
    const projected = nearestConnectionPoint(moved, out);
    assert.ok([projected.u, projected.v].some((v) => v < 1e-6 || v > 1 - 1e-6));
  }
});
test('precise ports survive reversing, merging a peer edit, clipboard remapping and presentation playback', () => {
  const frame = shape('frame', 0, 0, { width: 1000, height: 620 });
  const a = shape('rect', 40, 100, { width: 200, height: 200, parent: frame.id }),
    b = shape('ellipse', 650, 30, { parent: frame.id, angle: -0.2 });
  const board = new Board({ version: 1, title: 'Patch', shapes: [frame, a, b] });
  const start = { u: 1, v: 0.2 },
    end = { u: 0.1, v: 0.8 };
  const result = connectShapes(board, a.id, b.id, { fromPort: start, toPort: end, autoRoute: true });
  assert.ok(result.ok);
  const edgeId = result.edge.id,
    original = route(board.get().shapes);
  const peer = new Board(board.snapshot());
  assert.ok(connectShapes(board, a.id, b.id, { edgeId, fromPort: { u: 1, v: 0.36 } }).ok);
  assert.ok(connectShapes(peer, a.id, b.id, { edgeId, toPort: { u: 0.1, v: 0.2 } }).ok);
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  const copied = fromGraph(board.graph());
  const current = copied.shapes.find((s) => s.kind === 'wire')!;
  assert.deepEqual(current.fromPort, { u: 1, v: 0.36 });
  assert.deepEqual(current.toPort, { u: 0.1, v: 0.2 });
  const path = route(copied.shapes);
  assert.notEqual(path.d, original.d);
  assert.equal(route(presentationDocument(copied).data.shapes).d, path.d);
  assert.ok(vector(projectScene(copied.shapes)).svg.includes('d="' + path.d + '"'));
  const moved = route(pasteFragment(copyFragment(copied.shapes, [frame.id])));
  close(moved.tx, path.tx + 28);
  close(moved.ty, path.ty + 28);
  assert.ok(connectShapes(board, b.id, a.id, { edgeId }).ok);
  const reversed = route(board.get().shapes);
  close(reversed.tx, path.x);
  close(reversed.ty, path.y);
  close(reversed.mx, path.mx);
  close(reversed.my, path.my);
  board.undo();
  assert.deepEqual(board.graph(), peer.graph());
  board.destroy();
  peer.destroy();
});
test('malformed fractional ports and rejected rule proposals leave both data and history untouched', () => {
  const a = shape('note', 0, 0),
    b = shape('rect', 500, 0),
    w = wire(a, b);
  const data = { version: 1 as const, title: 'Rules', shapes: [a, b, w] },
    board = new Board(data);
  const before = board.graph();
  for (const bad of [
    {},
    { u: 0 },
    { u: NaN, v: 0 },
    { u: 0, v: Infinity },
    { u: -1, v: 0.5 },
    { u: 0.25, v: 1.1 },
    { u: 1, v: 0, extra: true },
    ['left'],
    { u: '1', v: 0 },
  ]) {
    assert.throws(() => validate({ ...data, shapes: [a, b, { ...w, toPort: bad as never }] }));
    assert.equal(connectShapes(board, a.id, b.id, { edgeId: w.id, fromPort: bad as never }).ok, false);
  }
  assert.throws(() => board.update(a.id, { toPort: { u: 0, v: 1 } }));
  const pt = { u: 0, v: 0.28 };
  const result = connectShapes(board, a.id, b.id, {
    edgeId: w.id,
    toPort: pt,
    rule: ({ toPort }) => {
      if (typeof toPort === 'object') {
        toPort.v = 0.5;
        return 'Input is reserved';
      }
    },
  });
  assert.deepEqual(result, { ok: false, reason: 'Input is reserved' });
  assert.equal(pt.v, 0.28);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  board.destroy();
});
