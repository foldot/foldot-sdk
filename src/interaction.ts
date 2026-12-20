import { type Shape, uid } from './model';
import { rotatedBounds, canvasOverviewBounds } from './viewport';

export type Point = { x: number; y: number };
export type Grip = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'se' | 'sw';
export const directions: Grip[] = ['nw', 'ne', 'se', 'sw'];
const rotate = ({ x, y }: Point, a: number) => ({
  x: x * Math.cos(a) - y * Math.sin(a),
  y: x * Math.sin(a) + y * Math.cos(a),
});
/** Keep the opposite corner fixed, even when the object has been rotated. */
export function resizeFrom(s: Shape, grip: Grip, d: Point, uniform = false) {
  const v = rotate(d, -s.angle);
  const i = grip.endsWith('e') ? 1 : grip.endsWith('w') ? -1 : 0,
    j = grip.startsWith('s') ? 1 : grip.startsWith('n') ? -1 : 0;
  let width = Math.max(2, s.width + i * v.x),
    height = Math.max(2, s.height + j * v.y);
  if (uniform) {
    const ratio = Math.max(
      2 / Math.min(s.width, s.height),
      !j || (!!i && Math.abs(v.x / s.width) > Math.abs(v.y / s.height)) ? width / s.width : height / s.height,
    );
    width = s.width * ratio;
    height = s.height * ratio;
  }
  const offset = rotate({ x: (i * (width - s.width)) / 2, y: (j * (height - s.height)) / 2 }, s.angle);
  return {
    ...s,
    x: s.x + (s.width - width) / 2 + offset.x,
    y: s.y + (s.height - height) / 2 + offset.y,
    width,
    height,
    points: s.points?.map((p) => p.map((n, i) => (i % 2 ? (n * height) / s.height : (n * width) / s.width))),
  };
}
export const snapStep = (n: number) => Math.round(n / 20) * 20;
export function alignMove(
  items: Shape[],
  peers: Shape[],
  delta: Point,
  z: number,
  grid: boolean,
  snap: boolean,
) {
  const b = canvasOverviewBounds(items);
  const d = { ...delta },
    guides: Partial<Point> = {};
  for (const axis of ['x', 'y'] as const) {
    const dim = axis === 'x' ? 'width' : 'height';
    const start = b[axis] + delta[axis];
    if (grid) {
      d[axis] = snapStep(start) - b[axis];
      continue;
    }
    if (!snap) continue;
    let nearest = 5 / z;
    for (const candidate of peers) {
      const s = rotatedBounds(candidate);
      for (const pos of [s[axis], s[axis] + s[dim] / 2, s[axis] + s[dim]]) {
        for (const edge of [start, start + b[dim] / 2, start + b[dim]]) {
          const dist = pos - edge;
          if (Math.abs(dist) < nearest) {
            nearest = Math.abs(dist);
            d[axis] = delta[axis] + dist;
            guides[axis] = pos;
          }
        }
      }
    }
  }
  return { d, guides };
}
export function transitiveIds(items: Shape[], ids: string[]) {
  const original = new Set(ids);
  const groups = new Set(items.filter((s) => original.has(s.id) && s.group).map((s) => s.group));
  return items.filter((s) => original.has(s.id) || (s.group && groups.has(s.group))).map((s) => s.id);
}
export function layerOrder(items: Shape[], ids: Set<string>, up: boolean, end: boolean) {
  const result = [...items],
    prior = new Map(items.map((s) => [s.id, s.z]));
  if (up) result.reverse();
  if (end) result.sort((a, b) => Number(ids.has(b.id)) - Number(ids.has(a.id)));
  else
    for (let i = 1; i < result.length; i++)
      if (ids.has(result[i].id) && !ids.has(result[i - 1].id))
        [result[i - 1], result[i]] = [result[i], result[i - 1]];
  if (up) result.reverse();
  return result.map((s, z) => ({ ...s, z })).filter((s) => s.z !== prior.get(s.id));
}
export function makeGroup(items: Shape[], ungroup = false) {
  const group = ungroup ? undefined : uid();
  return items.map((s) => ({ ...s, group }));
}
export function gridStyle(grid: string, zoom: number, x: number, y: number, cell: number) {
  const tile = (n: number) => n + 'px ' + n + 'px';
  const base = { backgroundPosition: x * zoom + 'px ' + y * zoom + 'px' };
  if (grid === 'plain') return base;
  if (grid === 'dots')
    return {
      ...base,
      backgroundImage: 'radial-gradient(circle at 1px 1px,#9399a6 1px, transparent 1.2px)',
      backgroundSize: tile(cell),
    };
  return {
    ...base,
    backgroundSize: [cell, cell, cell * 4, cell * 4].map(tile).join(','),
    backgroundImage: [0.022, 0.036]
      .flatMap((a) =>
        ['right', 'bottom'].map(
          (dir) => 'linear-gradient(to ' + dir + ',rgb(0 0 0 / ' + a + ') 1px, transparent 1px)',
        ),
      )
      .join(','),
  };
}

/** Transform siblings together around a fixed point in their parent coordinates. */
export function transformSelection(items: readonly Shape[], origin: Point, scale: number, angle: number) {
  if (
    !Number.isFinite(scale) ||
    scale <= 0 ||
    !Number.isFinite(angle) ||
    !items.every((s) => s.parent === items[0].parent && !s.locked && s.kind !== 'frame')
  )
    throw Error('Invalid selection transform');
  return items.map((s) => {
    const offset = rotate(
      { x: (s.x + s.width / 2 - origin.x) * scale, y: (s.y + s.height / 2 - origin.y) * scale },
      angle,
    );
    const width = s.width * scale,
      height = s.height * scale;
    return {
      ...s,
      width,
      height,
      x: origin.x + offset.x - width / 2,
      y: origin.y + offset.y - height / 2,
      angle: s.angle + angle,
      size: Math.min(500, Math.max(1, s.size * scale)),
      ...(s.points ? { points: s.points.map((p) => p.map((v) => v * scale)) } : {}),
      ...(s.radius !== undefined ? { radius: Math.min(10000, s.radius * scale) } : {}),
      ...(s.weight !== undefined ? { weight: Math.min(40, Math.max(1, s.weight * scale)) } : {}),
    };
  });
}
