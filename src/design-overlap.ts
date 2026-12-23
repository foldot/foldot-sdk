import clipping, { type MultiPolygon, type Pair } from 'polygon-clipping';
import { polygons } from './boolean';
import type { Shape } from './contract';
import { isPolygon } from './geometry';
import { rotatedBounds } from './viewport';

type Bounds = ReturnType<typeof rotatedBounds>;
type Footprint = { rings: MultiPolygon; bounds: Bounds; approximate: boolean };

const boxesMeet = (a: Bounds, b: Bounds) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

function rectangle({ x, y, width, height }: Bounds): MultiPolygon {
  return [
    [
      [
        [x, y],
        [x + width, y],
        [x + width, y + height],
        [x, y + height],
      ],
    ],
  ];
}

function extent(rings: MultiPolygon) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const polygon of rings)
    for (const ring of polygon)
      for (const [x, y] of ring) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

// Use the same sampled contours as boolean operations. Text and raster images
// reserve their layout boxes. Bound the work for imported vector artwork.
function footprint(s: Shape): Footprint {
  const box = rotatedBounds(s);
  const fallback = () => ({ bounds: box, rings: rectangle(box), approximate: true });
  if (s.kind === 'path' && (!s.closed || !s.interior || !s.points || s.points.length > 512))
    return fallback();
  if (
    s.kind === 'compound' &&
    (!s.contours || s.contours.reduce((n, p) => n + p.reduce((m, r) => m + r.length, 0), 0) > 4096)
  )
    return fallback();
  if (s.kind === 'wire' || s.kind === 'arrow') return fallback();
  if (s.kind === 'line') {
    const length = Math.hypot(s.width, s.height),
      thickness = s.weight ?? 2;
    const rings = polygons({
      ...s,
      kind: 'rect',
      x: s.x + (s.width - length - thickness) / 2,
      y: s.y + (s.height - thickness) / 2,
      width: length + thickness,
      height: thickness,
      radius: thickness / 2,
      angle: s.angle + Math.atan2(s.flip ? -s.height : s.height, s.reverse ? -s.width : s.width),
    });
    return { rings, bounds: extent(rings), approximate: true };
  }
  const vector =
    isPolygon(s.kind) ||
    s.kind === 'compound' ||
    s.kind === 'path' ||
    s.kind === 'ellipse' ||
    s.kind === 'rect';
  const rounded = s.kind === 'button' || s.kind === 'frame' || s.kind === 'image';
  const outer = vector
    ? s
    : { ...s, kind: 'rect' as const, radius: rounded ? (s.radius ?? (s.kind === 'button' ? 12 : 7)) : 0 };
  const rings = polygons(outer);
  if (!rings[0]?.[0] || rings[0][0].length < 3) return fallback();
  const bounds = extent(rings);
  if (s.outline && !s.text && (s.kind === 'rect' || s.kind === 'ellipse')) {
    const w = s.weight ?? 2;
    if (s.width > 2 * w && s.height > 2 * w) {
      const radius = s.radius ?? Math.min(32, s.width / 4, s.height / 4);
      const inner = polygons({
        ...s,
        x: s.x + w,
        y: s.y + w,
        width: s.width - 2 * w,
        height: s.height - 2 * w,
        radius: Math.max(0, radius - w),
      });
      rings[0].push(inner[0][0]);
    }
  }
  return {
    rings,
    bounds,
    approximate:
      !vector ||
      s.kind === 'ellipse' ||
      s.kind === 'path' ||
      !!s.outline ||
      (s.kind === 'rect' && s.radius !== 0) ||
      !!s.stroke,
  };
}

export type DesignOverlap = {
  /** Polygons in the layers' common coordinate system, including holes. */
  regions: MultiPolygon;
  approximate: boolean;
};

function intersect(a: Footprint, b: Footprint): DesignOverlap | undefined {
  const l = a.bounds,
    r = b.bounds;
  if (!boxesMeet(l, r)) return;
  try {
    const regions = clipping.intersection(a.rings, b.rings);
    if (regions.length) return { regions, approximate: a.approximate || b.approximate };
  } catch {
    // Invalid self-intersections should not silently approve a collision.
    const x = Math.max(l.x, r.x),
      y = Math.max(l.y, r.y);
    return {
      regions: rectangle({
        x,
        y,
        width: Math.min(l.x + l.width, r.x + r.width) - x,
        height: Math.min(l.y + l.height, r.y + r.height) - y,
      }),
      approximate: true,
    };
  }
}

/** Compare siblings in parent coordinates, or two shapes projected into one scene. */
export function layerOverlap(a: Shape, b: Shape): DesignOverlap | undefined {
  if (a.hidden || b.hidden || a.opacity === 0 || b.opacity === 0) return;
  return intersect(footprint(a), footprint(b));
}

// One cache per read-only review. Reusing these paths also makes a repeated
// search through the same screen independent of the number of preview clicks.
export function placementGeometry() {
  const cache = new WeakMap<Shape, Footprint>();
  const get = (s: Shape) => {
    let f = cache.get(s);
    if (!f) {
      f = footprint(s);
      cache.set(s, f);
    }
    return f;
  };
  function overlap(a: Shape, b: Shape) {
    if (a.hidden || b.hidden || a.opacity === 0 || b.opacity === 0) return;
    return intersect(get(a), get(b));
  }
  function inside(item: Shape, parent: Shape) {
    const b = get(item).bounds;
    return (
      b.x >= -1e-7 &&
      b.y >= -1e-7 &&
      b.x + b.width <= parent.width + 1e-7 &&
      b.y + b.height <= parent.height + 1e-7
    );
  }
  function suggest(item: Shape, parent: Shape, others: Shape[]) {
    const obstacles = others.filter(
      (s) => !s.hidden && s.opacity !== 0 && s.id !== item.id && s.parent === item.parent,
    );
    const b = get(item).bounds;
    if (b.width > parent.width || b.height > parent.height) return;
    const clampX = (x: number) => Math.max(0, Math.min(x, parent.width - b.width));
    const clampY = (y: number) => Math.max(0, Math.min(y, parent.height - b.height));
    const xs = new Set([clampX(b.x), 0, parent.width - b.width]);
    const ys = new Set([clampY(b.y), 0, parent.height - b.height]);
    for (const s of obstacles) {
      const o = get(s).bounds;
      for (const gap of [8, 0]) {
        xs.add(clampX(o.x - b.width - gap));
        xs.add(clampX(o.x + o.width + gap));
        ys.add(clampY(o.y - b.height - gap));
        ys.add(clampY(o.y + o.height + gap));
      }
    }
    const nearest = (values: Set<number>, from: number) =>
      [...values].sort((a, b) => Math.abs(a - from) - Math.abs(b - from)).slice(0, 20);
    const targets: Pair[] = [];
    for (const x of nearest(xs, b.x)) for (const y of nearest(ys, b.y)) targets.push([x, y]);
    const distance = ([x, y]: Pair) => Math.hypot(x - b.x, y - b.y);
    targets.sort((a, b) => distance(a) - distance(b));
    let tight: Shape | undefined;
    for (const [x, y] of targets) {
      const candidate = { ...item, x: item.x + (x - b.x), y: item.y + (y - b.y) };
      if (!inside(candidate, parent) || obstacles.some((s) => overlap(candidate, s))) continue;
      // Prefer a small gutter if it fits. A flush alignment is a last resort.
      if (
        obstacles.some((s) =>
          boxesMeet(get(s).bounds, { x: x - 4, y: y - 4, width: b.width + 8, height: b.height + 8 }),
        )
      ) {
        tight ??= candidate;
        continue;
      }
      return candidate;
    }
    return tight;
  }
  return { overlap, inside, suggest, outline: (s: Shape) => get(s).rings };
}
