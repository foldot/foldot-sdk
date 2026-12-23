import clipping, { type MultiPolygon, type Pair } from 'polygon-clipping';
import { shape, ancestors, type Shape, type Board } from './model';
import { isPolygon, polygonPoints } from './geometry';
import { controls } from './curves';
export type BooleanOperation = 'union' | 'difference' | 'intersection' | 'xor';
export function compoundPath(s: Shape) {
  return (
    s.contours
      ?.flatMap((polygon) =>
        polygon.map(
          (ring) => 'M ' + ring.map(([x, y]) => x * s.width + ' ' + y * s.height).join(' L ') + ' Z',
        ),
      )
      .join(' ') ?? ''
  );
}
function ellipse(s: Shape): Pair[] {
  const w = s.width / 2,
    h = s.height / 2;
  return Array.from({ length: 128 }, (_, i) => {
    const angle = (i * Math.PI) / 64;
    return [w + w * Math.cos(angle), h + h * Math.sin(angle)];
  });
}
function rect(s: Shape): Pair[] {
  const { width: w, height: h } = s,
    r = Math.min(w / 2, h / 2, s.radius ?? (s.outline ? Math.min(32, w / 4, h / 4) : 7));
  if (!r)
    return [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ];
  const result: Pair[] = [];
  for (const [i, [x, y]] of [
    [w - r, r],
    [w - r, h - r],
    [r, h - r],
    [r, r],
  ].entries()) {
    for (let n = 0; n <= 16; n++) {
      const a = ((i - 1 + n / 16) * Math.PI) / 2;
      result.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
  }
  return result;
}
function flatten(points: number[][]) {
  const out: Pair[] = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    out.push([p[0], p[1]]);
    if (p.length === 2 && q.length === 2) return;
    const a = controls(p)[1],
      b = controls(q)[0];
    for (let n = 1; n < 32; n++) {
      const t = n / 32,
        v = 1 - t;
      out.push(
        [0, 1].map(
          (k) => v ** 3 * p[k] + 3 * v * v * t * a[k] + 3 * t * t * v * b[k] + t ** 3 * q[k],
        ) as Pair,
      );
    }
  });
  return out;
}
export function polygons(s: Shape): MultiPolygon {
  let rings: MultiPolygon;
  if (s.kind === 'compound')
    rings = s.contours!.map((polygon) =>
      polygon.map((ring) => ring.map(([x, y]) => [x * s.width, y * s.height])),
    );
  else {
    const points =
      s.kind === 'ellipse'
        ? ellipse(s)
        : s.kind === 'rect'
          ? rect(s)
          : s.kind === 'path'
            ? flatten(s.points!)
            : (polygonPoints(s) as Pair[]);
    rings = [[points]];
  }
  const c = Math.cos(s.angle),
    d = Math.sin(s.angle);
  return rings.map((polygon) =>
    polygon.map((ring) =>
      ring.map(([x, y]) => {
        const u = x - s.width / 2,
          v = y - s.height / 2;
        return [s.x + s.width / 2 + c * u - d * v, s.y + s.height / 2 + d * u + c * v];
      }),
    ),
  );
}
export function canCombine(items: readonly Shape[]) {
  return (
    items.length >= 2 &&
    items.length <= 100 &&
    items.every(
      (s) =>
        s.page === items[0].page &&
        s.parent === items[0].parent &&
        !s.text &&
        !s.instanceOf &&
        !s.library &&
        !s.hidden &&
        !s.locked &&
        !s.to &&
        (isPolygon(s.kind) ||
          s.kind === 'rect' ||
          s.kind === 'ellipse' ||
          s.kind === 'compound' ||
          (s.kind === 'path' && s.closed)),
    )
  );
}
export function combineShapes(items: readonly Shape[], operation: BooleanOperation) {
  if (!canCombine(items)) throw Error('Choose unlocked sibling shapes without labels or links');
  const geometry = items.map(polygons);
  if (geometry.flat(2).length > 50000) throw Error('Too many points');
  const result = clipping[operation](geometry[0], ...geometry.slice(1));
  if (!result.length) return undefined;
  const points = result.flat(2);
  if (points.length > 50000) throw Error('Too many points');
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const x = Math.min(...xs),
    y = Math.min(...ys),
    width = Math.max(...xs) - x,
    height = Math.max(...ys) - y;
  if (width <= 0 || height <= 0) return undefined;
  const first = items[0];
  return shape('compound', x, y, {
    width,
    height,
    page: first.page,
    parent: first.parent,
    z: first.z,
    fill: first.interior ?? first.fill,
    ink: first.ink,
    stroke: first.stroke,
    gradient: first.gradient,
    opacity: first.opacity,
    weight: first.weight,
    dash: first.dash,
    outline: first.outline,
    contours: result.map((poly) =>
      poly.map((ring) => ring.map(([a, b]) => [(a - x) / width, (b - y) / height])),
    ),
  });
}
export function combineSelection(board: Board, items: Shape[], operation: BooleanOperation) {
  const ids = new Set(items.map((s) => s.id));
  const all = board.get().shapes;
  const current = new Map(all.map((s) => [s.id, s]));
  if (ids.size !== items.length || items.some((s) => !current.has(s.id))) throw Error('Invalid selection');
  items = items.map((s) => current.get(s.id)!);
  if (items.some((s) => ancestors(s, current).some((f) => f.hidden || f.locked)))
    throw Error('Parent is locked');
  if (
    items.some((s) => s.parent && current.get(s.parent)?.layout && current.get(s.parent)?.layout !== 'free')
  )
    throw Error('Choose a free layout');
  if (all.some((s) => [s.from, s.to, s.instanceOf].some((id) => id && ids.has(id))))
    throw Error('Unlink or detach related objects first');
  const combined = combineShapes(items, operation);
  if (!combined) return;
  board.edit([combined], [...ids]);
  return combined;
}
