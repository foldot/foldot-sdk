import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, connectionSides, type Shape, fromGraph } from '../src/model';
import { connectShapes } from '../src/connections';
import { connectionPort, connectionPorts, diagramPaths } from '../src/connector';
import { nearPolygon, isPolygon } from '../src/geometry';
import { projectScene, vector } from '../src/scene';
import { copyFragment, pasteFragment } from '../src/fragment';
import { presentationDocument } from '../src/presentation';
import { wireLabelPercent } from '../src/waypoints';
const draw = (w: Shape, items: Shape[]) => diagramPaths([w], new Map(items.map((s) => [s.id, s]))).get(w.id)!;
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.00001, a + ' differs from ' + b);
test('named sides rotate with the shape and stay on polygon and ellipse outlines when resized', () => {
  for (const kind of [
    'rect',
    'note',
    'triangle',
    'ellipse',
    'diamond',
    'polygon',
    'star',
    'callout',
    'chevron',
  ] as const)
    for (const angle of [0, 0.28, -0.45, Math.PI / 2, Math.PI, 4.87])
      for (const [width, height] of [
        [110, 82],
        [240, 60],
        [64, 202],
      ]) {
        const s = shape(kind, -124, 68, { width, height, angle });
        const ports = connectionPorts(s);
        assert.deepEqual(
          ports.map((p) => p.side),
          connectionSides,
        );
        for (const p of ports) {
          const x = p.x - s.x - width / 2,
            y = p.y - s.y - height / 2;
          const a = x * Math.cos(angle) + y * Math.sin(angle),
            b = y * Math.cos(angle) - x * Math.sin(angle);
          if (isPolygon(kind)) assert.ok(nearPolygon(s, a + width / 2, b + height / 2, 0.00001));
          else close(Math.hypot((a * 2) / width, (b * 2) / height), 1);
          close(Math.hypot(p.normal.x, p.normal.y), 1);
          if (p.side === 'right' || p.side === 'left') close(b, 0);
          else close(a, 0);
        }
      }
});
test('all fixed side pairs reverse without moving their endpoints, including return paths around both objects', () => {
  const a = shape('rect', 12, 40, { id: 'a', width: 162, height: 82 }),
    b = shape('rect', 576, 170, { id: 'b', width: 143, height: 102 });
  for (const fromPort of connectionSides)
    for (const toPort of connectionSides)
      for (const routing of ['curve', 'elbow', 'straight'] as const)
        for (const angle of [0, Math.PI / 2, 0.28]) {
          const t = { ...b, angle },
            nodes = [a, t];
          const edge = { ...wire(a, t, routing), fromPort, toPort, labelPercent: 30, autoRoute: true };
          const p = draw(edge, nodes),
            q = draw(
              { ...edge, from: t.id, to: a.id, fromPort: toPort, toPort: fromPort, labelPercent: 70 },
              nodes,
            );
          const from = connectionPort(a, fromPort),
            to = connectionPort(t, toPort);
          close(p.x, from.x);
          close(p.y, from.y);
          close(p.tx, to.x);
          close(p.ty, to.y);
          close(q.x, p.tx);
          close(q.y, p.ty);
          close(q.tx, p.x);
          close(q.ty, p.y);
          close(q.mx, p.mx);
          close(q.my, p.my);
          close(q.length, p.length);
          assert.doesNotMatch(p.d, /NaN|Infinity/);
          if (routing === 'straight') assert.match(p.d, / L /);
          if (routing === 'elbow') assert.doesNotMatch(p.d, / C | L /);
          if (routing === 'curve') assert.match(p.d, / C /);
          assert.equal(wireLabelPercent(edge, p, { x: p.mx, y: p.my }), 30);
        }
});
test('rules receive proposed sides before commit and can reject a side-only edit without modifying undo history', () => {
  const a = shape('note', 0, 0),
    b = shape('note', 420, 22),
    c = shape('note', 600, 320);
  const board = new Board({ version: 1, title: 'Links', shapes: [a, b, c] });
  const result = connectShapes(board, a.id, b.id, {
    fromPort: 'right',
    toPort: 'left',
    rule: ({ fromPort, toPort }) => (fromPort === 'right' && toPort === 'left' ? undefined : 'No'),
  });
  assert.ok(result.ok);
  const edgeId = result.edge.id,
    before = board.graph();
  const reject = connectShapes(board, a.id, b.id, {
    edgeId,
    toPort: 'top',
    rule: ({ previous, toPort }) =>
      previous?.toPort === 'left' && toPort === 'top' ? 'Use the input side' : undefined,
  });
  assert.deepEqual(reject, { ok: false, reason: 'Use the input side' });
  assert.deepEqual(board.graph(), before);
  const current = () => board.query({ kind: 'wire' })[0];
  assert.ok(connectShapes(board, a.id, b.id, { edgeId, toPort: 'top' }).ok);
  assert.equal(current().toPort, 'top');
  board.undo();
  assert.deepEqual(board.graph(), before);
  assert.ok(connectShapes(board, b.id, a.id, { edgeId }).ok);
  assert.deepEqual([current().fromPort, current().toPort], ['left', 'right']);
  assert.ok(connectShapes(board, b.id, c.id, { edgeId }).ok);
  assert.deepEqual([current().fromPort, current().toPort], ['left', undefined]);
  assert.ok(connectShapes(board, b.id, c.id, { edgeId, fromPort: null }).ok);
  assert.equal(current().fromPort, undefined);
  board.undo();
  assert.equal(current().fromPort, 'left');
  assert.throws(() => board.update(c.id, { fromPort: 'top' }));
  assert.throws(() => board.update(edgeId, { toPort: 'north' as never }));
  assert.equal(connectShapes(board, b.id, c.id, { edgeId, toPort: 'north' as never }).ok, false);
  board.destroy();
});
test('side preferences survive independent edits, paste, graph, automatic layout projection, and a presentation', () => {
  const f = shape('frame', 0, 0, { width: 980, height: 600, layout: 'horizontal', padding: 60, gap: 290 });
  const a = shape('rect', 22, 82, { parent: f.id }),
    b = shape('ellipse', 511, 120, { parent: f.id, angle: 0.3 });
  const w = wire(a, b);
  const board = new Board({ version: 1, title: 'Test', shapes: [f, a, b, w] });
  const peer = new Board(board.snapshot());
  assert.ok(connectShapes(board, a.id, b.id, { edgeId: w.id, fromPort: 'bottom' }).ok);
  assert.ok(connectShapes(peer, a.id, b.id, { edgeId: w.id, toPort: 'left' }).ok);
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  const reopened = fromGraph(board.graph());
  const scene = projectScene(reopened.shapes);
  const line = scene.find((s) => s.kind === 'wire')!;
  assert.deepEqual([line.fromPort, line.toPort], ['bottom', 'left']);
  const resolved = draw(line, scene);
  const start = connectionPort(
    scene.find((s) => s.id === a.id)!,
    'bottom',
  );
  close(resolved.x, start.x);
  close(resolved.y, start.y);
  assert.ok(vector(scene).svg.includes('d="' + resolved.d + '"'));
  const slides = projectScene(presentationDocument(reopened).data.shapes);
  assert.equal(
    draw(
      slides.find((s) => s.kind === 'wire')!,
      slides,
    ).d,
    resolved.d,
  );
  const pasted = projectScene(pasteFragment(copyFragment(reopened.shapes, [f.id])));
  const moved = draw(
    pasted.find((s) => s.kind === 'wire')!,
    pasted,
  );
  close(moved.tx, resolved.tx + 28);
  close(moved.ty, resolved.ty + 28);
  board.undo();
  assert.equal(board.query({ kind: 'wire' })[0].toPort, 'left');
  assert.equal(board.query({ kind: 'wire' })[0].fromPort, undefined);
  board.destroy();
  peer.destroy();
});
