import type { Shape } from './contract';
type XY = number[];
const plus = (a: XY, b: XY) => [a[0] + b[0], a[1] + b[1]];
const minus = (a: XY, b: XY) => [a[0] - b[0], a[1] - b[1]];
const half = (a: XY, b: XY) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export function controls(p: XY) {
  return [plus(p, [p[2] ?? 0, p[3] ?? 0]), plus(p, [p[4] ?? 0, p[5] ?? 0])];
}
export function segmentMidpoint(a: XY, b: XY) {
  if (a.length === 2 && b.length === 2) return half(a, b);
  const c = controls(a)[1],
    d = controls(b)[0];
  return half(half(half(a, c), half(c, d)), half(half(c, d), half(d, b)));
}
// Split one cubic at t = 1/2 with de Casteljau interpolation.
export function bisect(a: XY, b: XY) {
  if (a.length === 2 && b.length === 2) return [a, half(a, b), b];
  const [prev, c] = controls(a),
    [d, next] = controls(b);
  const ac = half(a, c),
    cd = half(c, d),
    db = half(d, b);
  const x = half(ac, cd),
    y = half(cd, db),
    mid = half(x, y);
  return [
    [a[0], a[1], ...minus(prev, a), ...minus(ac, a)],
    [...mid, ...minus(x, mid), ...minus(y, mid)],
    [b[0], b[1], ...minus(db, b), ...minus(next, b)],
  ];
}
export function pathData(s: Pick<Shape, 'points' | 'closed'>) {
  const points = s.points ?? [];
  if (!points.length) return '';
  let d = 'M ' + points[0][0] + ' ' + points[0][1];
  for (let i = 1; i < points.length + Number(!!s.closed); i++) {
    const a = points[i - 1],
      b = points[i % points.length];
    if (a.length === 6 || b.length === 6)
      d += ' C ' + [...controls(a)[1], ...controls(b)[0], b[0], b[1]].join(' ');
    else d += ' L ' + b[0] + ' ' + b[1];
  }
  return d + (s.closed ? ' Z' : '');
}
