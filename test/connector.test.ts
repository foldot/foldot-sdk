import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, wire } from '../src/contract';
import {
  connector,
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
