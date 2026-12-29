import { nearPolygon, isPolygon } from '../src/geometry';
import { Board } from '../src/model';
import { connectShapes } from '../src/connections';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, wire, type Shape } from '../src/contract';
import {
  connector,
  edgePoint,
  diagramPaths,
  connectorPath,
  connectionEnds,
  arrowTip,
  tipPath,
  inletOffsets,
  linkColor,
} from '../src/connector';
import { projectScene, prototypePaths, vector, lineParts } from '../src/scene';

const numbers = (s: string) =>
  s
    .split(' ')
    .map(Number)
    .filter((n) => Number.isFinite(n));
test('Bézier controls follow the endpoint tangents in every direction without reversing in short gaps', () => {
  for (const vertical of [true, false])
    for (const direction of [1, -1])
      for (const gap of [0.1, 2, 12, 75, 600]) {
        const ends = {
          x: 0,
          y: 0,
          tx: vertical ? 80 : direction * gap,
          ty: vertical ? direction * gap : 80,
          vertical,
        };
        const path = connectorPath(ends);
        assert.match(path, /^M .* C /);
        const coords = numbers(path);
        const [x, y, a, b, c, d, tx, ty] = coords;
        assert.equal(coords.length, 8);
        assert.equal(vertical ? a : b, 0);
        assert.equal(vertical ? c : d, 80);
        assert.ok((vertical ? b : a) * direction > 0);
        assert.ok((vertical ? ty - d : tx - c) * direction > 0);
        for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
          const axis = vertical ? [y, b, d, ty] : [x, a, c, tx];
          const [start, i, j, end] = axis;
          assert.ok(
            direction * ((1 - t) ** 2 * (i - start) + 2 * (1 - t) * t * (j - i) + t ** 2 * (end - j)) > 0,
          );
        }
      }
});
test('curved paths use a shared open tip, exact pivot, round joins and the same stroke weight', () => {
  const a = shape('rect', 0, 0),
    b = shape('rect', 340, 75),
    w = wire(a, b);
  const ids = new Map([a, b].map((s) => [s.id, s]));
  const { svg } = vector([a, b, w]);
  assert.equal(w.routing, 'curve');
  assert.ok(svg.includes('d="' + connector(a, b, ids) + '"'));
  assert.ok(svg.includes('d="' + tipPath + '" fill="none" stroke="' + linkColor + '"'));
  assert.deepEqual(numbers(tipPath).slice(2, 4), [arrowTip.refX, arrowTip.refY]);
  assert.equal(arrowTip.markerWidth * 2, Number(arrowTip.viewBox.split(' ')[2]));
  assert.match(svg, /stroke-linecap="round" stroke-linejoin="round"/);
  assert.match(connector(a, b, ids, 'straight'), / L /);
  assert.match(connector(a, b, ids, 'elbow'), / H .* V .* H /);
  const free = shape('arrow', 0, 0, { dash: 'dashed', reverse: true, flip: true });
  const parts = lineParts(free);
  assert.deepEqual(numbers(parts.shaft).slice(-2), numbers(parts.tip!).slice(2, 4));
  assert.equal((vector([free]).svg.match(/stroke-dasharray=/g) || []).length, 1);
});
test('two links to the same edge have distinct ordered arrowheads and the correct ellipse boundary', () => {
  const a = shape('rect', 0, 0),
    b = shape('rect', 0, 160),
    target = shape('ellipse', 440, 42);
  const ids = new Map([a, b, target].map((s) => [s.id, s]));
  const top = wire(a, target),
    bottom = wire(b, target);
  const offsets = inletOffsets([bottom, top], ids);
  const one = connectionEnds(a, target, ids, offsets.get(top.id));
  const two = connectionEnds(b, target, ids, offsets.get(bottom.id));
  assert.ok(one.ty + 20 < two.ty);
  assert.equal(one.tx, two.tx);
  assert.equal(inletOffsets([top, bottom], ids, (s) => s.id !== b.id).size, 0);
  for (const { tx, ty } of [one, two]) {
    const dx = (tx - target.x - target.width / 2) / (target.width / 2),
      dy = (ty - target.y - target.height / 2) / (target.height / 2);
    assert.ok(Math.abs(dx * dx + dy * dy - 1) < 1e-8);
  }
});
test('side-by-side prototypes leave buttons horizontally and return underneath the row with cubic tangents', () => {
  const a = shape('frame', 0, 200, { width: 360, height: 540 }),
    b = shape('frame', 476, 0, { width: 360, height: 420 });
  const start = shape('button', 30, 430, { parent: a.id, to: b.id, width: 300 }),
    end = shape('button', 30, 340, { parent: b.id, to: a.id, width: 300 });
  const scene = projectScene([a, b, start, end]);
  const paths = prototypePaths(new Map(scene.map((s) => [s.id, s])));
  const go = paths.find((p) => p.source === start.id)!,
    back = paths.find((p) => p.source === end.id)!;
  assert.equal(go.x, 330);
  assert.equal(go.tx, 476);
  assert.equal(go.ty, 210);
  assert.equal(back.ty, 740);
  assert.ok(back.below! > 740);
  assert.equal((back.d.match(/ C /g) || []).length, 2);
  const pts = numbers(back.d);
  assert.equal(pts[2], back.x);
  assert.equal(pts.at(-4), back.tx);
  assert.equal(pts[5], pts[7]);
  assert.equal(pts[7], pts[9]);
});

test('rotated rounded boxes, ellipses and polygons meet their actual outline even at a shifted port', () => {
  for (const kind of [
    'ellipse',
    'rect',
    'triangle',
    'diamond',
    'polygon',
    'star',
    'callout',
    'chevron',
  ] as const) {
    for (const angle of [0, 0.12, -0.33, Math.PI / 4, Math.PI / 2, 1.9, Math.PI, -2.62]) {
      const s = shape(kind, 83, -174, { width: 186, height: 92, angle, radius: 36 });
      for (const vertical of [true, false])
        for (const sign of [-1, 1])
          for (const shift of [-200, -17, 0, 9, 180]) {
            const end = edgePoint(s, vertical, sign, shift);
            const dx = end.x - s.x - 93,
              dy = end.y - s.y - 46;
            const x = dx * Math.cos(angle) + dy * Math.sin(angle),
              y = dy * Math.cos(angle) - dx * Math.sin(angle);
            const msg = [kind, angle, sign, vertical, shift, x, y].join(' ');
            if (isPolygon(s.kind)) assert.ok(nearPolygon(s, x + 93, y + 46, 1e-6), msg);
            else if (kind === 'ellipse') assert.ok(Math.abs((x / 93) ** 2 + (y / 46) ** 2 - 1) < 1e-7, msg);
            else
              assert.ok(
                Math.abs(Math.hypot(Math.max(0, Math.abs(x) - 57), Math.max(0, Math.abs(y) - 10)) - 36) <
                  1e-7,
                msg,
              );
          }
    }
  }
  const chevron = shape('chevron', 0, 0, { width: 200, height: 100 });
  assert.equal(edgePoint(chevron, false, -1).x, 50);
  assert.equal(edgePoint(chevron, false, 1).x, 200);
});

test('parallel and reciprocal paths get separate ports and label positions without persisting automatic bends', () => {
  for (const vertical of [true, false]) {
    const a = shape('rect', 0, 0),
      b = shape('ellipse', vertical ? 24 : 460, vertical ? 460 : -12);
    const ids = new Map([a, b].map((s) => [s.id, s]));
    const out = wire(a, b),
      back = wire(b, a),
      third = wire(a, b);
    const wires = [out, back, third];
    const paths = diagramPaths(wires, ids);
    assert.equal(new Set([...paths.values()].map((p) => (vertical ? p.mx : p.my))).size, 3);
    const p = paths.get(out.id)!,
      q = paths.get(back.id)!;
    assert.ok(vertical ? p.x < q.tx && p.tx < q.x : p.y < q.ty && p.ty < q.y);
    assert.equal(out.bend, undefined);
    assert.equal(diagramPaths([out, { ...back, hidden: true }], ids).get(out.id)!.bend, 0);
    assert.equal(diagramPaths(wires, ids, (s) => s.id !== b.id).size, 0);
    assert.equal(diagramPaths([{ ...out, bend: 0 }, back], ids).get(out.id)!.bend, 0);
  }
});

test('a wire bend preserves end tangents, a smooth join, label placement and whole-board export bounds', () => {
  for (const vertical of [false, true])
    for (const bend of [-430, 617]) {
      const a = shape('rect', 10, 20),
        b = shape('rect', vertical ? 64 : 520, vertical ? 520 : 64);
      const ids = new Map([a, b].map((s) => [s.id, s]));
      const w = { ...wire(a, b), bend, text: 'Bend' };
      const path = diagramPaths([w], ids).get(w.id)!;
      const [x, y, hx, hy, cx, cy, mx, my, dx, dy, kx, ky, tx, ty] = numbers(path.d);
      assert.equal(vertical ? hx : hy, vertical ? x : y);
      assert.equal(vertical ? kx : ky, vertical ? tx : ty);
      assert.ok(Math.abs(2 * mx - cx - dx) < 1e-7 && Math.abs(2 * my - cy - dy) < 1e-7);
      assert.equal(path.mx, mx);
      assert.equal(path.my, my);
      assert.equal(vertical ? mx : my, (vertical ? x + tx : y + ty) / 2 + bend);
      const { svg } = vector([a, b, w]);
      assert.ok(svg.includes('d="' + path.d + '"') && svg.includes(`<text x="${mx}" y="${my}"`));
      const [left, top, width, height] = numbers(svg.match(/viewBox="([^"]+)"/)![1]);
      assert.ok(mx > left && mx < left + width && my > top && my < top + height);
      for (const routing of ['straight', 'elbow'] as const) {
        const other = diagramPaths([{ ...w, routing }], ids).get(w.id)!;
        assert.equal(other.bend, 0);
        assert.equal(other.d, connector(a, b, ids, routing));
      }
    }
});

test('manual wire bends merge with a concurrent label, preserve position on reverse and undo independently', () => {
  const a = shape('rect', 0, 0),
    b = shape('rect', 440, 0),
    edge = wire(a, b);
  const data = { title: 'Review', version: 1 as const, shapes: [a, b, edge] };
  for (const bend of [Infinity, NaN, 1e6, -10001])
    assert.throws(() => new Board({ ...data, shapes: [a, b, { ...edge, bend }] }));
  assert.throws(() => new Board({ ...data, shapes: [{ ...a, bend: 3 }, b, edge] }));
  const board = new Board(data),
    peer = new Board(board.snapshot());
  board.update(edge.id, { bend: 61 });
  peer.update(edge.id, { text: 'Proof' });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  const current = () => board.query({ kind: 'wire' })[0];
  const ids = new Map([a, b].map((s) => [s.id, s]));
  const path = () => diagramPaths([current()], ids).get(edge.id)!;
  const before = path();
  assert.ok(connectShapes(board, b.id, a.id, { edgeId: edge.id }).ok);
  assert.equal(path().my, before.my);
  assert.equal(path().x, before.tx);
  board.undo();
  assert.equal(path().d, before.d);
  board.undo();
  assert.equal(current().text, 'Proof');
  assert.equal(current().bend, undefined);
  board.redo();
  assert.equal(current().bend, 61);
  const reopened = new Board(board.graph());
  assert.equal(reopened.query({ kind: 'wire' })[0].bend, 61);
  for (const doc of [board, peer, reopened]) doc.destroy();
});

test('all route and dash combinations round-trip and export with colored, oriented markers', () => {
  const a = shape('rect', 12, 20),
    b = shape('ellipse', 440, 200);
  for (const route of ['curve', 'straight', 'elbow'] as const)
    for (const dash of ['solid', 'dotted', 'short-dash', 'dashed', 'long-dash', 'dash-dot'] as const)
      for (const arrowheads of ['both', 'end', 'none'] as const) {
        const edge = { ...wire(a, b, route), stroke: '#d30867', weight: 4, dash, arrowheads, bend: 37 };
        const board = new Board({ version: 1, title: 'Links', shapes: [a, b, edge] });
        const copy = new Board(board.graph());
        const current = copy.query({ kind: 'wire' })[0];
        assert.deepEqual(
          [current.dash, current.arrowheads, current.stroke, current.routing, current.weight],
          [dash, arrowheads, '#d30867', route, 4],
        );
        const { svg } = vector(copy.get().shapes);
        assert.equal(svg.includes('stroke-dasharray'), dash !== 'solid');
        assert.equal(svg.includes('marker-start='), arrowheads === 'both');
        assert.equal(svg.includes('marker-end='), arrowheads !== 'none');
        assert.equal(svg.includes('auto-start-reverse'), arrowheads === 'both');
        assert.ok(svg.includes('stroke="#d30867" stroke-width="4"'));
        board.destroy();
        copy.destroy();
      }
});
test('connector-only settings reject invalid values and never change other kinds', () => {
  const a = shape('rect', 12, 20),
    b = shape('ellipse', 440, 200);
  const edge = wire(a, b);
  const board = new Board({ version: 1, title: 'Links', shapes: [a, b, edge] });
  const before = board.graph();
  assert.throws(() => board.update(a.id, { dash: 'dash-dot' }));
  assert.throws(() => board.update(a.id, { arrowheads: 'end' }));
  assert.throws(() => board.update(edge.id, { dash: 'bad' as never }));
  assert.throws(() => board.update(edge.id, { arrowheads: 'bad' as never }));
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('a stacked return leaves the button sideways, clears both screens and stays in an uncropped SVG', () => {
  const top = shape('frame', 112, 408, { width: 320, height: 432 });
  const bottom = shape('frame', 112, 940, { width: 320, height: 432 });
  const restart = shape('button', 24, 358, {
    width: 272,
    height: 48,
    parent: bottom.id,
    to: top.id,
    text: 'Restart',
  });
  const left = shape('frame', -233, 900, { width: 328, height: 62 });
  const right = shape('frame', 448, 900, { width: 320, height: 62 });
  const routes = (items: Shape[]) => {
    const scene = projectScene(items);
    const [path] = prototypePaths(new Map(scene.map((s) => [s.id, s])), (s) => !s.hidden);
    const svg = vector(scene).svg;
    assert.ok(svg.includes('d="' + path.d + '"'));
    return path;
  };
  const items = [top, bottom, restart];
  const path = routes(items);
  assert.equal(path.x, 136);
  assert.equal(path.tx, 112);
  assert.equal(path.ty, 624);
  assert.equal(path.y, 1322);
  assert.match(path.d, / L 88 /);
  assert.ok(
    numbers(path.d)
      .filter((_, i) => i % 2 === 0)
      .every((x) => x >= 80 && x <= 136),
  );
  const between = shape('frame', 112, 868, { width: 320, height: 48 });
  assert.equal(routes([...items, between]).d, path.d);
  const flipped = routes([...items, left]);
  assert.equal(flipped.x, 408);
  assert.equal(flipped.tx, 432);
  assert.match(flipped.d, / L 456 /);
  assert.equal(routes([...items, { ...left, hidden: true }]).d, path.d);
  assert.equal(routes([...items, left, right]).ty, 840);
  assert.equal(routes([top, bottom, { ...restart, routing: 'straight' }]).ty, 840);
  assert.equal(routes([top, bottom, { ...restart, y: 16 }]).ty, 840);
});
