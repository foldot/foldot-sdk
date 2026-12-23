import { descendants, type Shape } from './contract';
import { rotatedBounds, type CanvasViewport as Box } from './viewport';

export type StepClearance = {
  /** Page bounds of the expanded outer frame before any optional move. */
  frameId: string;
  bounds: Box;
  /** New intersections with visible objects at page level, in page coordinates. */
  overlaps: { id: string; bounds: Box }[];
  /** A safe translation of the frame, if growing in the opposite direction fits. */
  offset?: { x: number; y: number };
  moved: boolean;
};

function bounds(item: Shape): Box {
  const { x, y, width, height } = rotatedBounds(item);
  return { x, y, width, height };
}
const intersects = (a: Box, b: Box) =>
  a.x < b.x + b.width - 1e-6 &&
  b.x < a.x + a.width - 1e-6 &&
  a.y < b.y + b.height - 1e-6 &&
  b.y < a.y + a.height - 1e-6;

// Frame placement uses layout boxes, including empty space inside frames.
// Compare only new overlaps. Touching edges and existing backdrops are quiet.
export function stepClearance(
  root: Shape,
  items: Shape[],
  world: ReadonlyMap<string, Shape>,
  projected: ReadonlyMap<string, Shape>,
): StepClearance | undefined {
  const before = bounds(world.get(root.id)!);
  const after = bounds(projected.get(root.id)!);
  const dx = Math.min(0, before.width - after.width);
  const dy = Math.min(0, before.height - after.height);
  if (!dx && !dy) return;
  const peers: StepClearance['overlaps'] = [];
  for (const item of world.values()) {
    if (!item.parent && item.id !== root.id && item.opacity !== 0)
      peers.push({ id: item.id, bounds: bounds(item) });
  }
  const overlaps = peers.filter(({ bounds: box }) => intersects(after, box) && !intersects(before, box));
  if (!overlaps.length) return;
  const review: StepClearance = { frameId: root.id, bounds: after, overlaps, moved: false };
  if (root.group || root.angle || root.layoutLink) return review;
  const members = descendants(items, [root.id]);
  if (items.some((s) => s.locked && members.has(s.id))) return review;
  // Do not move unrelated layers, or jump over an obstruction. Keep the
  // opposite edge fixed on one or both axes and prefer the shortest move.
  const candidates = [
    { x: dx, y: 0 },
    { x: 0, y: dy },
    { x: dx, y: dy },
  ]
    .filter(({ x, y }) => x || y)
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  review.offset = candidates.find(({ x, y }) => {
    const next = { ...after, x: after.x + x, y: after.y + y };
    return Math.abs(next.x) < 1e8 && Math.abs(next.y) < 1e8 && !peers.some((p) => intersects(next, p.bounds));
  });
  return review;
}
