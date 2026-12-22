import type { Shape } from './contract';

type Point = { x: number; y: number };
export type Endpoints = Point & { tx: number; ty: number; vertical?: boolean; below?: number };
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
) {
  const { x, y, tx, ty, vertical } = ends;
  const center = point((x + tx) / 2, (y + ty) / 2);
  const start = point(x, y),
    end = point(tx, ty);
  const points = via.map(([dx, dy]) => point(center.x + dx, center.y + dy));
  const vertices = [start, ...points, end];
  const grips: Point[] = [];
  const samples = [start];
  const sample = measure || points.length > 0 || labelPercent !== undefined;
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
  if (routing === 'curve' && !via.length) {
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
        if (routing === 'straight') line(b);
        else if (vertical) {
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
    }
  }
  let length = 0;
  for (let i = 1; i < samples.length; i++) length += distance(samples[i - 1], samples[i]);
  let label = mid;
  if ((via.length || labelPercent !== undefined) && length) {
    let remaining = (length * (labelPercent ?? 50)) / 100;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i],
        span = distance(a, b);
      if (span && remaining <= span) {
        label = mix(a, b, remaining / span);
        break;
      }
      remaining -= span;
    }
  }
  let bounds;
  if (via.length) {
    const xs = samples.map((p) => p.x),
      ys = samples.map((p) => p.y);
    const left = Math.min(...xs),
      top = Math.min(...ys);
    bounds = { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  }
  return {
    ...ends,
    d,
    mx: label.x,
    my: label.y,
    bend,
    points,
    grips,
    bounds,
    length:
      via.length || measure
        ? length
        : routing === 'elbow'
          ? Math.abs(tx - x) + Math.abs(ty - y)
          : distance(start, mid) + distance(mid, end),
    samples: measure ? samples : undefined,
  };
}

/** Nearest position along the rendered wire, expressed as a whole percent. */
export function wireLabelPercent(w: Shape, ends: Endpoints & { bend: number }, target: Point) {
  const { samples, length } = traceWire(ends, w.routing, ends.bend, w.waypoints, undefined, true);
  if (!samples || !length) return w.labelPercent ?? 50;
  let closest = Infinity,
    at = 0,
    before = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const span = distance(a, b);
    if (!span) continue;
    const t = Math.max(0, Math.min(1, ((target.x - a.x) * dx + (target.y - a.y) * dy) / (span * span)));
    const dist = distance(mix(a, b, t), target);
    if (dist < closest) {
      closest = dist;
      at = before + t * span;
    }
    before += span;
  }
  return Math.max(5, Math.min(95, Math.round((100 * at) / length)));
}

/** A relative waypoint moves with a translated pair and survives copy/paste. */
export function wireOffset(ends: Endpoints, position: Point): [number, number] {
  return [position.x - (ends.x + ends.tx) / 2, position.y - (ends.y + ends.ty) / 2];
}
