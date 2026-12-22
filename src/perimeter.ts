import type { Shape, EdgePosition } from './contract';
import { isPolygon, polygonPoints } from './geometry';
import type { Point } from './waypoints';

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
function unit(x: number, y: number) {
  const length = Math.hypot(x, y);
  return length ? { x: x / length, y: y / length } : { x: 1, y: 0 };
}

// Nearest point on an ellipse in the positive quadrant. Solve for the
// Lagrange multiplier on the monotone branch above the smaller pole.
function ellipse(x: number, y: number, w: number, h: number): Point {
  if (w < h) {
    const q = ellipse(y, x, h, w);
    return { x: q.y, y: q.x };
  }
  if (w === h) {
    const n = unit(x, y);
    return { x: n.x * w, y: n.y * h };
  }
  if (y <= Number.EPSILON * 32 * Math.max(w, h)) {
    const u = Math.min(w, (x * w * w) / (w * w - h * h));
    return { x: u, y: h * Math.sqrt(Math.max(0, 1 - (u / w) ** 2)) };
  }
  if (!x) return { x: 0, y: h };
  const delta = w * w - h * h;
  // The solution can be arbitrarily close to zero near the long axis.
  // Bisect the positive bracket on a logarithmic scale to retain precision.
  let lo = h * y,
    hi = Math.hypot(w * x, h * y);
  for (let i = 0; i < 48; i++) {
    const k = Math.sqrt(lo * hi);
    if (((w * x) / (delta + k)) ** 2 + ((h * y) / k) ** 2 > 1) lo = k;
    else hi = k;
  }
  return { x: (w * w * x) / (delta + hi), y: (h * h * y) / hi };
}

function outline(s: Shape, x: number, y: number) {
  const { width, height } = s;
  if (isPolygon(s.kind)) {
    const vertices = polygonPoints(s);
    let nearest = Infinity,
      best = { x: 0, y: 0, normal: { x: 1, y: 0 } };
    for (let i = 0; i < vertices.length; i++) {
      const [a, b] = vertices[i],
        [c, d] = vertices[(i + 1) % vertices.length];
      const dx = c - a,
        dy = d - b;
      const t = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const px = a + t * dx,
        py = b + t * dy;
      const dist = (px - x) ** 2 + (py - y) ** 2;
      if (dist < nearest) {
        nearest = dist;
        const normal = unit(dy, -dx);
        best = { x: px, y: py, normal };
      }
    }
    return best;
  }
  const w = width / 2,
    h = height / 2;
  const dx = Math.abs(x - w),
    dy = Math.abs(y - h);
  const sx = x < w ? -1 : 1,
    sy = y < h ? -1 : 1;
  if (s.kind === 'ellipse') {
    const p = ellipse(dx, dy, w, h);
    return { x: w + sx * p.x, y: h + sy * p.y, normal: unit((sx * p.x) / (w * w), (sy * p.y) / (h * h)) };
  }
  const radius =
    s.radius ??
    (s.kind === 'button' ? 12 : s.kind === 'note' ? 0 : s.outline ? Math.min(32, w / 2, h / 2) : 7);
  const r = Math.min(w, h, radius);
  if (r > 0 && dx > w - r && dy > h - r) {
    const n = unit(dx - w + r, dy - h + r);
    return {
      x: w + sx * (w - r + r * n.x),
      y: h + sy * (h - r + r * n.y),
      normal: { x: sx * n.x, y: sy * n.y },
    };
  }
  if (w - dx < h - dy) return { x: w + sx * w, y: clamp(y, r, height - r), normal: { x: sx, y: 0 } };
  return { x: clamp(x, r, width - r), y: h + sy * h, normal: { x: 0, y: sy } };
}

/** Resolve a stored local position against today's shape, including corner radius changes. */
export function perimeterPoint(s: Shape, position: EdgePosition) {
  const { width, height } = s;
  if (!width || !height) return { x: s.x, y: s.y, normal: { x: 1, y: 0 } };
  const p = outline(s, position.u * width, position.v * height);
  const c = Math.cos(s.angle),
    t = Math.sin(s.angle);
  const x = p.x - width / 2,
    y = p.y - height / 2;
  return {
    x: s.x + width / 2 + c * x - t * y,
    y: s.y + height / 2 + t * x + c * y,
    normal: { x: c * p.normal.x - t * p.normal.y, y: t * p.normal.x + c * p.normal.y },
  };
}

/** Find the closest boundary position for a pointer in board coordinates. */
export function nearestConnectionPoint(s: Shape, p: Point): EdgePosition {
  const c = Math.cos(s.angle),
    t = Math.sin(s.angle);
  const x = p.x - s.x - s.width / 2,
    y = p.y - s.y - s.height / 2;
  const local = outline(s, s.width / 2 + c * x + t * y, s.height / 2 - t * x + c * y);
  return { u: clamp(local.x / s.width, 0, 1), v: clamp(local.y / s.height, 0, 1) };
}
