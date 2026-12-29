import { gridStops } from './layout-grids';
import { snapGuide } from './guides';
import type { RulerGuide } from './contract';
import type { Gap } from './measure';
import { type Shape, uid } from './model';
import { rotatedBounds, canvasOverviewBounds } from './viewport';

export type Point = { x: number; y: number };
export type Grip = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'se' | 'sw';
export const directions: Grip[] = ['nw', 'ne', 'se', 'sw'];
export const gripLabels: Record<Grip, string> = {
  n: 'top edge',
  ne: 'top-right corner',
  e: 'right edge',
  se: 'bottom-right corner',
  s: 'bottom edge',
  sw: 'bottom-left corner',
  w: 'left edge',
  nw: 'top-left corner',
};
const rotate = ({ x, y }: Point, a: number) => ({
  x: x * Math.cos(a) - y * Math.sin(a),
  y: x * Math.sin(a) + y * Math.cos(a),
});
// Local growth directions are -1, 0 or 1 on each axis. The center of
// rotation moves by half the growth in the rotated coordinate system.
export function resizeShift(angle: number, dw: number, dh: number, i: number, j: number) {
  const offset = rotate({ x: (i * dw) / 2, y: (j * dh) / 2 }, angle);
  return { x: offset.x - dw / 2, y: offset.y - dh / 2 };
}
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
  const shift = resizeShift(s.angle, width - s.width, height - s.height, i, j);
  return {
    ...s,
    x: s.x + shift.x,
    y: s.y + shift.y,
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
  lines: readonly RulerGuide[] = [],
  frame?: Shape,
) {
  const b = canvasOverviewBounds(items);
  const siblings = snap && items.every((s) => s.parent === items[0].parent);
  const d = { ...delta },
    guides: Partial<Point> & { gaps?: Gap[] } = {};
  for (const axis of ['x', 'y'] as const) {
    const dim = axis === 'x' ? 'width' : 'height';
    const start = b[axis] + delta[axis];
    const edges = [start, start + b[dim] / 2, start + b[dim]];
    // Explicit page guides accept centers. Column boundaries are margins:
    // a nearby midpoint must not pull the outer edge off its column.
    const match = snapGuide(axis, edges, lines, z);
    if (!match && frame?.layoutGrids) {
      const outer = [start, start + b[dim]];
      const track = snapGuide(axis, outer, gridStops(frame, axis, outer, z), z);
      if (track) {
        d[axis] = track.position - (b[axis] + track.index * b[dim]);
        guides[axis] = track.position;
        continue;
      }
    }
    if (match) {
      d[axis] = match.position - (b[axis] + (match.index * b[dim]) / 2);
      guides[axis] = match.position;
      continue;
    }
    if (grid) {
      d[axis] = snapStep(start) - b[axis];
      continue;
    }
    if (!snap) continue;
    let nearest = 5 / z;
    const cross = axis === 'x' ? 'y' : 'x';
    const span = axis === 'x' ? 'height' : 'width';
    const center = b[cross] + delta[cross] + b[span] / 2;
    let before = -Infinity,
      after = Infinity;
    for (const candidate of peers) {
      const s = rotatedBounds(candidate);
      // Only siblings on the same row or column can bound a spacing guide.
      if (
        siblings &&
        candidate.parent === items[0]?.parent &&
        s[cross] <= center &&
        center <= s[cross] + s[span]
      ) {
        const end = s[axis] + s[dim];
        if (end <= start) before = Math.max(before, end);
        if (s[axis] >= start + b[dim]) after = Math.min(after, s[axis]);
      }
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
    if (!Number.isFinite(before) || !Number.isFinite(after)) continue;
    const gap = (after - before - b[dim]) / 2;
    const adjustment = before + gap - start;
    if (gap > 0 && Math.abs(adjustment) < nearest) {
      delete guides[axis];
      d[axis] = delta[axis] + adjustment;
      const lines = (guides.gaps ??= []);
      for (const pos of [before, after - gap])
        lines.push(
          axis === 'x' ? { x: pos, y: center, dx: gap, dy: 0 } : { x: center, y: pos, dx: 0, dy: gap },
        );
    }
  }
  for (const line of guides.gaps ?? []) {
    if (line.dx) line.y += d.y - delta.y;
    else line.x += d.x - delta.x;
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
export function gridStyle(grid: string, zoom: number, x: number, y: number, cell: number, workspace = false) {
  const tile = (n: number) => n + 'px ' + n + 'px';
  const base = { backgroundPosition: x * zoom + 'px ' + y * zoom + 'px' };
  if (grid === 'plain') return base;
  if (grid === 'dots')
    return {
      ...base,
      backgroundImage: workspace
        ? 'radial-gradient(circle at 1px 1px,var(--fd-ui-grid) 1px, transparent 1.2px)'
        : 'radial-gradient(circle at 1px 1px,#9399a6 1px, transparent 1.2px)',
      backgroundSize: tile(cell),
    };
  return {
    ...base,
    backgroundSize: [cell, cell, cell * 4, cell * 4].map(tile).join(','),
    backgroundImage: [0.022, 0.036]
      .flatMap((a) =>
        ['right', 'bottom'].map((dir) =>
          workspace
            ? 'linear-gradient(to ' +
              dir +
              ',color-mix(in srgb,var(--fd-ui-grid) ' +
              (a < 0.03 ? 34 : 52) +
              '%,transparent) 1px,transparent 1px)'
            : 'linear-gradient(to ' + dir + ',rgb(0 0 0 / ' + a + ') 1px, transparent 1px)',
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
