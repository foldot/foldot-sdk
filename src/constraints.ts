import type { Constraint, Shape } from './contract';
function dimension(start: number, length: number, before: number, after: number, mode: Constraint = 'start') {
  const d = after - before;
  switch (mode) {
    case 'end':
      return [start + d, length];
    case 'center':
      return [start + d / 2, length];
    case 'stretch':
      return [start, Math.max(1, length + d)];
    case 'scale':
      return [(start * after) / before, Math.max(0.001, (length * after) / before)];
    default:
      return [start, length];
  }
}
export function constrainChild(item: Shape, before: Shape, after: Shape) {
  const [x, width] = dimension(item.x, item.width, before.width, after.width, item.horizontal);
  const [y, height] = dimension(item.y, item.height, before.height, after.height, item.vertical);
  if (x === item.x && y === item.y && width === item.width && height === item.height) return item;
  const changed = { ...item, x, y, width, height };
  if (item.points && (width !== item.width || height !== item.height)) {
    changed.points = item.points.map((p) =>
      p.map((n, i) => (i % 2 ? (n * height) / item.height : (n * width) / item.width)),
    );
  }
  return changed;
}
// Explicit child edits win. Geometry propagation follows the original hierarchy,
// so one gesture, including nested constraints, remains one commit.
export function constrainedEdits(
  original: readonly Shape[],
  changes: Shape[],
  removed: readonly string[] = [],
) {
  if (!changes.some((s) => s.kind === 'frame' && (!s.layout || s.layout === 'free'))) return changes;
  const prior = new Map(original.map((s) => [s.id, s]));
  const pending = changes.filter((s) => {
    const old = prior.get(s.id);
    return s.kind === 'frame' && old && (old.width !== s.width || old.height !== s.height);
  });
  if (!pending.length) return changes;
  const explicit = new Set([...removed, ...changes.map((s) => s.id)]);
  const children = new Map<string, Shape[]>();
  for (const s of original) {
    if (!s.parent || s.locked || explicit.has(s.id) || (!s.horizontal && !s.vertical)) continue;
    if (!children.has(s.parent)) children.set(s.parent, []);
    children.get(s.parent)!.push(s);
  }
  const edits = changes.slice();
  for (const frame of pending) {
    if (frame.layout && frame.layout !== 'free') continue;
    const old = prior.get(frame.id)!;
    for (const item of children.get(frame.id) ?? []) {
      const next = constrainChild(item, old, frame);
      if (next === item) continue;
      edits.push(next);
      if (item.kind === 'frame') pending.push(next);
    }
  }
  return edits;
}
