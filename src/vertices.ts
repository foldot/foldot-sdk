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
  for (const [x, y] of points) {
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
  if (s.kind === 'path') return { ...result, points: points.map(([x, y]) => [x - left, y - top]) };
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
export function splitSegment(s: Shape, index: number): Shape {
  const points = vertices(s);
  if (
    s.kind !== 'path' ||
    points.length >= 50000 ||
    !Number.isInteger(index) ||
    !points[index] ||
    !points[index + 1]
  )
    throw Error('Invalid segment');
  points.splice(
    index + 1,
    0,
    points[index].map((v, k) => (v + points[index + 1][k]) / 2),
  );
  return { ...s, points };
}
export function removeVertex(s: Shape, index: number): Shape {
  const points = vertices(s);
  if (s.kind !== 'path' || points.length <= 2 || !Number.isInteger(index) || !points[index])
    throw Error('Invalid vertex');
  points.splice(index, 1);
  return reframe(s, points);
}

// A source has one outgoing relation. Never silently displace an existing relation.
export function reconnect(
  shapes: readonly Shape[],
  id: string,
  end: 'start' | 'end',
  target: string,
): Shape[] {
  const items = new Map(shapes.map((s) => [s.id, s]));
  const a = items.get(id),
    b = items.get(target);
  const locked = (s: Shape) => s.locked || (s.parent && items.get(s.parent)?.locked);
  if (!a?.to || !b || locked(a) || a.id === target || a.to === target || a.page !== b.page) return [];
  if (end === 'end')
    return [
      {
        ...a,
        to: b.kind !== 'frame' && a.kind === 'button' && b.parent && b.parent !== a.parent ? b.parent : b.id,
      },
    ];
  if (locked(b) || b.to) return [];
  return [
    { ...a, to: undefined },
    { ...b, to: a.to },
  ];
}
