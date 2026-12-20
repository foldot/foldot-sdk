import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, type Shape } from '../src/model';
import { vertices, moveVertex, splitSegment, removeVertex } from '../src/vertices';
function world(s: Shape) {
  const c = Math.cos(s.angle),
    d = Math.sin(s.angle);
  return vertices(s).map(([x, y]) => [
    s.x + s.width / 2 + c * (x - s.width / 2) - d * (y - s.height / 2),
    s.y + s.height / 2 + d * (x - s.width / 2) + c * (y - s.height / 2),
  ]);
}
for (const kind of ['line', 'arrow', 'path'] as const)
  test(kind + ' respects rotated coordinates and crossings', () => {
    for (const angle of [0, 0.8, Math.PI, Math.PI / 2]) {
      const s = shape(kind, 35, 80, {
        width: 60,
        height: 100,
        angle,
        ...(kind === 'path'
          ? {
              points: [
                [0, 0],
                [60, 100],
                [2, 30],
              ],
            }
          : {}),
      });
      const before = world(s),
        after = world(moveVertex(s, 1, { x: -200, y: 220 }));
      for (const [i, p] of before.entries()) {
        assert.ok(Math.abs(after[i][0] - p[0] + (i === 1 ? 200 : 0)) < 1e-7);
        assert.ok(Math.abs(after[i][1] - p[1] - (i === 1 ? 220 : 0)) < 1e-7);
      }
      assert.deepEqual(world(s), before);
    }
  });
test('split and remove preserve endpoints and validate limits', () => {
  const s = shape('path', 1, 2, {
    points: [
      [0, 0],
      [40, 80],
    ],
    width: 40,
    height: 80,
  });
  const mid = splitSegment(s, 0);
  assert.deepEqual(mid.points?.[1], [20, 40]);
  assert.deepEqual(removeVertex(mid, 1), s);
  assert.throws(() => removeVertex(s, 1));
  assert.throws(() => splitSegment(s, 1));
  assert.throws(() => moveVertex(s, 0, { x: Infinity, y: 0 }));
});
import { reconnect } from '../src/vertices';
test('rewiring preserves occupied sources and respects parent locks', () => {
  const a = shape('note', 0, 0, { id: 'a', to: 'b' }),
    b = shape('note', 0, 0, { id: 'b' }),
    c = shape('note', 0, 0, { id: 'c' });
  assert.deepEqual(reconnect([a, b, c], 'a', 'end', 'c'), [{ ...a, to: 'c' }]);
  assert.deepEqual(reconnect([a, b, c], 'a', 'start', 'c'), [
    { ...a, to: undefined },
    { ...c, to: 'b' },
  ]);
  for (const candidate of [
    { ...c, to: 'a' },
    { ...c, locked: true },
    { ...c, parent: 'b' },
  ])
    assert.deepEqual(reconnect([a, { ...b, locked: true }, candidate], 'a', 'start', 'c'), []);
});
import { createPath, moveControl } from '../src/vertices';
import { controls, pathData } from '../src/curves';
import { resizeFrom } from '../src/interaction';
test('subdividing a cubic preserves the original curve for every sample', () => {
  const s = createPath(
    [
      [0, 0, 0, 0, 25, -30],
      [80, 60, -40, 60, 0, 0],
      [50, 90],
    ],
    true,
  );
  const split = splitSegment(s, 0);
  const at = (a: number[], b: number[], t: number) => {
    const c = controls(a)[1],
      d = controls(b)[0],
      v = 1 - t;
    return [0, 1].map((i) => v ** 3 * a[i] + 3 * v * v * t * c[i] + 3 * v * t * t * d[i] + t ** 3 * b[i]);
  };
  for (let i = 0; i <= 100; i++) {
    const t = i / 100,
      k = t < 0.5 ? 0 : 1;
    const before = at(s.points![0], s.points![1], t);
    const after = at(split.points![k], split.points![k + 1], 2 * t - k);
    assert.ok(before.every((v, j) => Math.abs(v - after[j]) < 1e-7));
  }
  assert.equal(splitSegment(s, 2).points?.length, 4);
  assert.match(pathData(s), / C .* Z$/);
  const moved = moveControl(s, 0, 1, { x: 10, y: 5 }, true);
  assert.deepEqual(moved.points![0].slice(2), [-35, 25, 35, -25]);
  assert.equal(resizeFrom(s, 'se', { x: s.width, y: s.height }).points![0][4], 50);
  assert.throws(() => removeVertex(s, 0));
});
import { toggleSmooth } from '../src/vertices';
test('toggle corner handles without moving anchor coordinates', () => {
  const s = createPath([
    [0, 0],
    [45, 100],
    [100, 0],
  ]);
  const smooth = toggleSmooth(s, 1);
  assert.equal(smooth.points![1].length, 6);
  assert.match(pathData(smooth), / C /);
  const sharp = toggleSmooth(smooth, 1);
  assert.deepEqual(world(sharp), world(s));
  assert.equal(sharp.points![1].length, 2);
});
import { parsePathData } from '../src/import-svg';
test('SVG path parser converts quadratics, transformed arcs and relative commands to editable anchors', () => {
  const s = parsePathData('M5 10h20v30h-20z', 'translate(12 7)');
  assert.deepEqual([s.x, s.y, s.width, s.height], [17, 17, 20, 30]);
  assert.equal(s.closed, true);
  const curve = parsePathData('M10 20Q40 60 100 20');
  assert.match(pathData(curve), / C /);
  const arc = parsePathData('M0 50a50 50 0 1 1 100 0');
  assert.ok(arc.points!.some((p) => p.length === 6));
  assert.throws(() => parsePathData('M0 0L1 1M5 5Z'));
  assert.throws(() => parsePathData('M abc'));
});
import { inkStroke } from '../src/brush';
test('pressure controls width, a tap draws a dot, and repeated points remain finite', () => {
  const a = inkStroke(
    [
      { x: 0, y: 0, pressure: 0 },
      { x: 0, y: 0, pressure: 0 },
      { x: 30, y: 0, pressure: 1 },
    ],
    10,
    '#010101',
  );
  assert.equal(a.height, 10);
  assert.equal(a.closed, true);
  assert.equal(a.interior, '#010101');
  const dot = inkStroke([{ x: 30, y: 50, pressure: 1 }], 8, '#123456');
  assert.equal(dot.width, 8);
  assert.equal(dot.height, 8);
  assert.ok(dot.points!.every((row) => row.every(Number.isFinite)));
});
