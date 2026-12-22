import { ancestors } from './contract';
import { bisect, controls } from './curves';
import { shape } from './contract';
import type { Shape } from './contract';

export function vertices(s: Shape): number[][] {
  if (s.kind === 'path') return s.points?.map((p) => [...p]) ?? [];
  if (s.kind !== 'line' && s.kind !== 'arrow') return [];
  const x = s.reverse ? s.width : 0,
    y = s.flip ? s.height : 0;
  return [
    [x, y],
    [s.width - x, s.height - y],
  ];
}

// Rebase local bounds around their new center without moving untouched points in world space.
function reframe(s: Shape, points: number[][]): Shape {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const p of points)
    for (const [x, y] of p.length === 6 ? [p, ...controls(p)] : [p]) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw Error('Invalid vertex');
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  const width = Math.max(0.001, right - left),
    height = Math.max(0.001, bottom - top);
  const dx = left + (width - s.width) / 2,
    dy = top + (height - s.height) / 2;
  const cos = Math.cos(s.angle),
    sin = Math.sin(s.angle);
  const result = {
    ...s,
    width,
    height,
    x: s.x + (s.width - width) / 2 + cos * dx - sin * dy,
    y: s.y + (s.height - height) / 2 + sin * dx + cos * dy,
  };
  if (s.kind === 'path')
    return { ...result, points: points.map(([x, y, ...handles]) => [x - left, y - top, ...handles]) };
  return { ...result, reverse: points[0][0] > points[1][0], flip: points[0][1] > points[1][1] };
}
export function moveVertex(s: Shape, index: number, delta: { x: number; y: number }): Shape {
  const points = vertices(s);
  if (!Number.isInteger(index) || !points[index]) throw Error('Invalid vertex');
  const cos = Math.cos(s.angle),
    sin = Math.sin(s.angle);
  points[index][0] += cos * delta.x + sin * delta.y;
  points[index][1] += cos * delta.y - sin * delta.x;
  return reframe(s, points);
}
export function createPath(points: number[][], closed = false): Shape {
  if (
    points.length < (closed ? 3 : 2) ||
    points.length > 50000 ||
    points.some((p) => ![2, 6].includes(p.length) || !p.every(Number.isFinite))
  )
    throw Error('Invalid path');
  return reframe(shape('path', 0, 0, { closed }), points);
}
export function moveControl(
  s: Shape,
  index: number,
  side: 0 | 1,
  delta: { x: number; y: number },
  mirror = false,
) {
  const points = vertices(s),
    p = points[index];
  if (s.kind !== 'path' || !p || p.length !== 6 || ![0, 1].includes(side)) throw Error('Invalid control');
  const k = 2 + side * 2,
    c = Math.cos(s.angle),
    d = Math.sin(s.angle);
  p[k] += c * delta.x + d * delta.y;
  p[k + 1] += c * delta.y - d * delta.x;
  if (mirror) {
    p[6 - k] = -p[k];
    p[7 - k] = -p[k + 1];
  }
  return reframe(s, points);
}
export function splitSegment(s: Shape, index: number): Shape {
  const points = vertices(s),
    next = (index + 1) % points.length;
  if (
    s.kind !== 'path' ||
    points.length >= 50000 ||
    !Number.isInteger(index) ||
    !points[index] ||
    (!next && !s.closed)
  )
    throw Error('Invalid segment');
  const [a, mid, b] = bisect(points[index], points[next]);
  points[index] = a;
  points[next] = b;
  points.splice(index + 1, 0, mid);
  return { ...s, points };
}
export function removeVertex(s: Shape, index: number): Shape {
  const points = vertices(s);
  if (s.kind !== 'path' || points.length <= (s.closed ? 3 : 2) || !Number.isInteger(index) || !points[index])
    throw Error('Invalid vertex');
  points.splice(index, 1);
  return reframe(s, points);
}

// A source owns its entire action. Never silently displace an existing relation.
export function reconnect(
  shapes: readonly Shape[],
  id: string,
  end: 'start' | 'end' | 'otherwise',
  target: string,
): Shape[] {
  const items = new Map(shapes.map((s) => [s.id, s]));
  const a = items.get(id),
    b = items.get(target);
  const locked = (s: Shape) => s.locked || ancestors(s, items).some((f) => f.locked);
  if (!a?.to || !b || locked(a) || a.id === target || a.to === target || a.page !== b.page) return [];
  if (b.kind === 'wire' || b.kind === 'comment' || b.hidden || ancestors(b, items).some((s) => s.hidden))
    return [];
  if (end !== 'start') {
    if (a.condition) {
      const frame = ancestors(b, items).at(-1) ?? b;
      const owner = ancestors(a, items).at(-1);
      if (
        frame.kind !== 'frame' ||
        frame.id === owner?.id ||
        frame.id === a.to ||
        frame.id === a.condition.otherwise
      )
        return [];
      return [
        end === 'otherwise'
          ? { ...a, condition: { ...a.condition, otherwise: frame.id } }
          : { ...a, to: frame.id },
      ];
    }
    if (end === 'otherwise') return [];
    const to =
      b.kind !== 'frame' && a.kind === 'button' && b.parent && b.parent !== a.parent ? b.parent : b.id;
    return [{ ...a, to }];
  }
  if (locked(b) || b.to || b.interaction || a.condition?.otherwise === b.id) return [];
  const { interaction, condition, ...source } = a;
  return [
    { ...source, to: undefined },
    { ...b, to: a.to, ...(condition && { condition }), ...(interaction && { interaction }) },
  ];
}

export function toggleSmooth(s: Shape, index: number) {
  const points = vertices(s),
    p = points[index];
  if (s.kind !== 'path' || points.length < 2 || !Number.isInteger(index) || !p) throw Error('Invalid vertex');
  if (p.length === 6) points[index] = p.slice(0, 2);
  else {
    const prev = points[index - 1] ?? (s.closed ? points.at(-1)! : p);
    const next = points[index + 1] ?? (s.closed ? points[0] : p);
    const dx = (next[0] - prev[0]) / 6,
      dy = (next[1] - prev[1]) / 6;
    points[index] = [
      ...p,
      prev === p ? 0 : -dx,
      prev === p ? 0 : -dy,
      next === p ? 0 : dx,
      next === p ? 0 : dy,
    ];
  }
  return reframe(s, points);
}
