import type { Shape } from './contract';

export type Point = { x: number; y: number };
export type Endpoints = Point & {
  tx: number;
  ty: number;
  vertical?: boolean;
  below?: number;
  outgoing?: Point;
  incoming?: Point;
};
const subdivisions = 24;
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const mix = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const point = (x: number, y: number) => ({ x, y });

// Use the same geometry for the path, the insertion grips, label projection
// and SVG bounds. No browser APIs are needed by a headless SDK consumer.
export function traceWire(
  ends: Endpoints,
  routing: Shape['routing'] = 'curve',
  bend = 0,
  via: Shape['waypoints'] = [],
  labelPercent?: number,
  measure = false,
  detour?: Point[] | null,
) {
  const { x, y, tx, ty, vertical } = ends;
  const center = point((x + tx) / 2, (y + ty) / 2);
  const start = point(x, y),
    end = point(tx, ty);
  const points = via.map(([dx, dy]) => point(center.x + dx, center.y + dy));
  const vertices = [start, ...points, end];
  const grips: Point[] = [];
  const samples = [start];
  // Store where each authored waypoint occurs in traversal order. Nearest
  // coordinates alone cannot distinguish two visits to the same crossing.
  const stops: number[] | undefined = measure && via.length ? [] : undefined;
  const sample = !!ends.outgoing || measure || points.length > 0 || labelPercent !== undefined || !!detour;
  let d = 'M ' + x + ' ' + y;
  const line = (p: Point, axis?: 'H' | 'V') => {
    d += axis === 'H' ? ' H ' + p.x : axis === 'V' ? ' V ' + p.y : ' L ' + p.x + ' ' + p.y;
    if (sample) samples.push(p);
  };
  function cubic(a: Point, c: Point, h: Point, b: Point) {
    d += ' C ' + [c.x, c.y, h.x, h.y, b.x, b.y].join(' ');
    if (!sample) return;
    for (let j = 1; j <= subdivisions; j++) {
      const t = j / subdivisions,
        u = 1 - t;
      samples.push(
        point(
          u * u * u * a.x + 3 * u * u * t * c.x + 3 * u * t * t * h.x + t * t * t * b.x,
          u * u * u * a.y + 3 * u * u * t * c.y + 3 * u * t * t * h.y + t * t * t * b.y,
        ),
      );
    }
  }
  // Interior handles have the same tangent and length on both sides. Limit
  // them by the shorter neighbor so a short span cannot inherit a long loop.
  function tangent(i: number) {
    const here = vertices[i],
      prev = vertices[i - 1],
      next = vertices[i + 1];
    if (!prev || !next) {
      const n = prev ?? next;
      const normal = prev ? ends.incoming : ends.outgoing;
      if (normal) {
        const scale = distance(n, here) * 0.38 * (prev ? -1 : 1);
        return point(normal.x * scale, normal.y * scale);
      }
      const main = vertical ? n.y - here.y : n.x - here.x;
      const side = vertical ? ty - y : tx - x;
      const size =
        Math.sign(side || main * (prev ? -1 : 1) || 1) *
        Math.min(distance(here, n) * 0.4, Math.max(8, Math.abs(main) * 0.55));
      return vertical ? point(0, size) : point(size, 0);
    }
    const len = Math.min(distance(prev, here), distance(here, next)) / 3;
    const scale = len / (distance(prev, next) || 1);
    return point((next.x - prev.x) * scale, (next.y - prev.y) * scale);
  }
  const mid = point(center.x + (vertical ? bend : 0), center.y + (vertical ? 0 : bend));
  if (detour) {
    // Round only the corners of the collision-free polyline. A radius of
    // 32 keeps each quarter turn within the obstacle clearance.
    let last = start;
    for (let i = 0; i < detour.length; i++) {
      const c = detour[i],
        prev = detour[i - 1] ?? start,
        next = detour[i + 1] ?? end;
      const before = distance(c, prev),
        after = distance(c, next);
      const radius = routing === 'curve' ? Math.min(32, before / 2, after / 2) : 0;
      const enter = radius ? mix(c, prev, radius / before) : c;
      const leave = radius ? mix(c, next, radius / after) : c;
      if (distance(enter, last) > 0.00001)
        line(enter, enter.y === last.y ? 'H' : enter.x === last.x ? 'V' : undefined);
      if (radius) cubic(enter, mix(enter, c, 0.55228475), mix(leave, c, 0.55228475), leave);
      last = leave;
    }
    line(end, last.y === end.y ? 'H' : last.x === end.x ? 'V' : undefined);
  } else if (routing === 'curve' && !via.length && ends.outgoing && ends.incoming) {
    const len = distance(start, end) * 0.42;
    const c = point(x + ends.outgoing.x * len, y + ends.outgoing.y * len);
    const h = point(tx + ends.incoming.x * len, ty + ends.incoming.y * len);
    // Split at the natural midpoint so a drag keeps both endpoint tangents.
    const delta = point(((c.x - x + h.x - tx) * 3) / 8, ((c.y - y + h.y - ty) * 3) / 8);
    const join = point(mid.x + delta.x, mid.y + delta.y);
    if (bend) {
      const u = point((tx - x + h.x - c.x) / 8, (ty - y + h.y - c.y) / 8);
      cubic(start, mix(start, c, 0.5), point(join.x - u.x, join.y - u.y), join);
      cubic(join, point(join.x + u.x, join.y + u.y), mix(h, end, 0.5), end);
    } else cubic(start, c, h, end);
    grips.push(join);
  } else if (routing === 'curve' && !via.length) {
    // Preserve the single-bend route when there are no explicit waypoints.
    const main = vertical ? ty - y : tx - x;
    const across = vertical ? tx - x : ty - y;
    const k = main * (0.43 + 0.19 * Math.min(1, Math.abs(across) / (Math.abs(main) || 1)));
    const hx = vertical ? 0 : k,
      hy = vertical ? k : 0;
    if (bend) {
      const dx = (tx - x - hx) / 4,
        dy = (ty - y - hy) / 4;
      cubic(start, point(x + hx / 2, y + hy / 2), point(mid.x - dx, mid.y - dy), mid);
      cubic(mid, point(mid.x + dx, mid.y + dy), point(tx - hx / 2, ty - hy / 2), end);
    } else cubic(start, point(x + hx, y + hy), point(tx - hx, ty - hy), end);
    grips.push(mid);
  } else {
    for (let i = 1; i < vertices.length; i++) {
      const a = vertices[i - 1],
        b = vertices[i],
        m = mix(a, b, 0.5);
      if (routing === 'curve') {
        const u = tangent(i - 1),
          v = tangent(i);
        cubic(a, point(a.x + u.x, a.y + u.y), point(b.x - v.x, b.y - v.y), b);
        grips.push(samples[samples.length - 1 - subdivisions / 2]);
      } else {
        const firstVertical =
          i === 1 && ends.outgoing ? Math.abs(ends.outgoing.y) > Math.abs(ends.outgoing.x) : !!vertical;
        const lastVertical =
          i === vertices.length - 1 && ends.incoming
            ? Math.abs(ends.incoming.y) > Math.abs(ends.incoming.x)
            : !!vertical;
        if (routing === 'straight') line(b);
        else if (firstVertical !== lastVertical) {
          const corner = firstVertical ? point(a.x, b.y) : point(b.x, a.y);
          line(corner, firstVertical ? 'V' : 'H');
          line(b, firstVertical ? 'H' : 'V');
          grips.push(corner);
          if (i <= points.length) stops?.push(samples.length - 1);
          continue;
        } else if (firstVertical) {
          line(point(a.x, m.y), 'V');
          line(point(b.x, m.y), 'H');
          line(b, 'V');
        } else {
          line(point(m.x, a.y), 'H');
          line(point(m.x, b.y), 'V');
          line(b, 'H');
        }
        grips.push(m);
      }
      if (i <= points.length) stops?.push(samples.length - 1);
    }
  }
  let length = 0;
  let stop = 0;
  for (let i = 1; i < samples.length; i++) {
    length += distance(samples[i - 1], samples[i]);
    if (stops && i === stops[stop]) stops[stop++] = length;
  }
  const atPercent = (percent: number) => pointAlongWire(samples, length, percent, mid);
  if (detour) grips.push(atPercent(50));
  const label =
    (via.length || detour || ends.outgoing || labelPercent !== undefined) && length
      ? atPercent(labelPercent ?? 50)
      : mid;
  let bounds;
  if (via.length || detour || ends.outgoing) {
    const xs = samples.map((p) => p.x),
      ys = samples.map((p) => p.y);
    const left = Math.min(...xs),
      top = Math.min(...ys);
    bounds = { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  }
  return {
    ...ends,
    detour,
    d,
    mx: label.x,
    my: label.y,
    bend,
    points,
    grips,
    bounds,
    length:
      via.length || measure || detour || ends.outgoing
        ? length
        : routing === 'elbow'
          ? Math.abs(tx - x) + Math.abs(ty - y)
          : distance(start, mid) + distance(mid, end),
    samples: measure ? samples : undefined,
    ...(stops && { pointPercents: stops.map((d) => (length ? (100 * d) / length : 0)) }),
  };
}

export function pointAlongWire(samples: readonly Point[], length: number, percent: number, mid: Point) {
  let remaining = (length * percent) / 100;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i],
      span = distance(a, b);
    if (span && remaining <= span) {
      return mix(a, b, remaining / span);
    }
    remaining -= span;
  }
  return mid;
}

type RoutedEnds = Endpoints & { bend: number; detour?: Point[] | null };

/** Project a page point onto a displayed connector. Percent is unrounded
 * for long routes. At a crossing, the first equally close leg wins. */
export function nearestWirePoint(w: Shape, ends: RoutedEnds, target: Point) {
  if (!Number.isFinite(target.x) || !Number.isFinite(target.y)) return;
  const { samples, length } = traceWire(
    ends,
    w.routing,
    ends.bend,
    w.autoRoute && w.routing !== 'straight' ? undefined : w.waypoints,
    undefined,
    true,
    ends.detour,
  );
  if (!samples || !length) return;
  let closest = Infinity,
    before = 0;
  let hit: (Point & { percent: number; vertical: boolean }) | undefined;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const span = distance(a, b);
    if (!span) continue;
    const t = Math.max(0, Math.min(1, ((target.x - a.x) * dx + (target.y - a.y) * dy) / (span * span)));
    const projected = mix(a, b, t);
    const dist = distance(projected, target);
    if (dist < closest) {
      closest = dist;
      hit = {
        ...projected,
        percent: (100 * (before + t * span)) / length,
        vertical: Math.abs(dy) > Math.abs(dx),
      };
    }
    before += span;
  }
  return hit;
}

/** Nearest position along the rendered wire, expressed as a whole percent. */
export function wireLabelPercent(w: Shape, ends: RoutedEnds, target: Point) {
  const hit = nearestWirePoint(w, ends, target);
  return hit ? Math.max(5, Math.min(95, Math.round(hit.percent))) : (w.labelPercent ?? 50);
}

/** A relative waypoint moves with a translated pair and survives copy/paste. */
export function wireOffset(ends: Endpoints, position: Point): [number, number] {
  return [position.x - (ends.x + ends.tx) / 2, position.y - (ends.y + ends.ty) / 2];
}
