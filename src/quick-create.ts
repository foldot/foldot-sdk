import { connectionPort } from './connector';
import { isDiagramKind, shape, type Shape, type ConnectionSide, type Kind } from './contract';
import { applyAppearance } from './paint';
import { rotatedBounds } from './viewport';

/** A new card only inherits appearance and dimensions, never identity or behavior. */
export function quickCard(origin: Shape, kind: Kind = origin.kind) {
  const { width, height, page, sides, innerRadius } = origin;
  return applyAppearance(
    origin,
    shape(kind, 0, 0, {
      page,
      width,
      height,
      ...(kind === origin.kind ? { sides, innerRadius } : {}),
    }),
  );
}

/** Free drops use the same card factory for the local preview and the confirmed edit. */
export function dropCard(origin: Shape, kind: Kind, fromPort: boolean, paint: Partial<Shape>) {
  const matches = origin.kind === kind || (isDiagramKind(origin.kind) && isDiagramKind(kind));
  if (fromPort && matches) return quickCard(origin, kind);
  const fresh = shape(kind, 0, 0, { ...paint, page: origin.page });
  return matches ? applyAppearance(origin, fresh) : fresh;
}

/** Align the first child, then fan out on the same side, nearest free slot first. */
export function quickPosition(
  origin: Shape,
  side: ConnectionSide,
  scene: readonly Shape[],
  visible: (s: Shape) => boolean,
) {
  const box = rotatedBounds(origin);
  const { normal } = connectionPort(origin, side);
  const horizontal = Math.abs(normal.x) >= Math.abs(normal.y);
  const direction = Math.sign(horizontal ? normal.x : normal.y);
  const gap = origin.kind === 'note' ? 24 : 80;
  const x = box.x + box.width / 2 + (horizontal ? direction * (box.width / 2 + origin.width / 2 + gap) : 0);
  const y =
    box.y + box.height / 2 + (horizontal ? 0 : direction * (box.height / 2 + origin.height / 2 + gap));
  const stride = (horizontal ? origin.height : origin.width) + 24;
  // Each obstacle covers a contiguous range of integer slots on the cross axis.
  // Search the two sides without scanning every slot of a very large obstacle.
  const ranges = [];
  for (const item of scene) {
    if (
      item.id === origin.id ||
      item.kind === 'frame' ||
      item.kind === 'wire' ||
      item.kind === 'comment' ||
      !visible(item)
    )
      continue;
    const b = rotatedBounds(item);
    const dx = b.x + b.width / 2 - x,
      dy = b.y + b.height / 2 - y;
    const rx = (origin.width + b.width) / 2 + 8,
      ry = (origin.height + b.height) / 2 + 8;
    if (horizontal ? Math.abs(dx) >= rx : Math.abs(dy) >= ry) continue;
    const d = horizontal ? dy : dx,
      r = horizontal ? ry : rx;
    const first = Math.floor((d - r) / stride) + 1,
      last = Math.ceil((d + r) / stride) - 1;
    if (first <= last) ranges.push({ first, last });
  }
  let positive = 0,
    negative = 0;
  for (const { first, last } of ranges.sort((a, b) => a.first - b.first)) {
    if (first > positive) break;
    positive = Math.max(positive, last + 1);
  }
  if (!positive) return { x, y };
  for (const { first, last } of ranges.sort((a, b) => b.last - a.last)) {
    if (last < negative) break;
    negative = Math.min(negative, first - 1);
  }
  const offset = (positive <= -negative ? positive : negative) * stride;
  return { x: x + (horizontal ? 0 : offset), y: y + (horizontal ? offset : 0) };
}
