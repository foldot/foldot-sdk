import { findSpace } from './move-to-frame';
import { measureTextWidth } from './text-layout';
import { connectionPort, wireEnds, type WirePaint } from './connector';
import { nearestConnectionPoint } from './perimeter';
import { isDiagramKind, shape, type Shape, type ConnectionSide, type Kind } from './contract';
import { applyAppearance } from './paint';
import { canvasOverviewBounds, rotatedBounds } from './viewport';

type StepCamera = { scrollX: number; scrollY: number; zoom: { value: number } };
type StepViewport = { width: number; height: number };

export function labelArea(size: StepViewport) {
  const compact = size.width <= 680;
  return {
    left: compact ? 0 : 72,
    top: 72,
    right: size.width,
    bottom: size.height - (compact && size.height > 480 ? 132 : 72),
  };
}

// A continued label and a resized editor both need the active step in view.
// Leave room for the ports when possible, then prioritize the typing area.
export function revealStep(
  view: StepCamera,
  size: StepViewport,
  card: Pick<Shape, 'width' | 'height'>,
  point: { x: number; y: number },
  clearance: number,
) {
  const area = labelArea(size);
  const z = view.zoom.value;
  const inset = (center: number, length: number, start: number, end: number) => {
    const min = start + clearance + (length * z) / 2;
    const max = end - clearance - (length * z) / 2;
    if (min > max) return (start + end) / 2 - center;
    return Math.max(min, Math.min(max, center)) - center;
  };
  const dx = inset((point.x + view.scrollX) * z, card.width, area.left, area.right);
  const dy = inset((point.y + view.scrollY) * z, card.height, area.top, area.bottom);
  return dx || dy ? { ...view, scrollX: view.scrollX + dx / z, scrollY: view.scrollY + dy / z } : view;
}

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

// Stacked markers can hide one another. Keep existing anchors untouched and
// try the closest free point along this side, toward the new branch first.
export function quickStartPort(
  origin: Shape,
  side: ConnectionSide,
  destination: { x: number; y: number },
  paint: WirePaint,
  wires: readonly Shape[],
  routes: ReadonlyMap<string, { x: number; y: number; tx: number; ty: number }>,
) {
  const start = connectionPort(origin, side);
  const marked = wireEnds(paint).startTip !== 'none';
  const radius = marked ? (paint.weight ?? 2) * 3 : 0;
  const occupied: { x: number; y: number; gap: number }[] = [];
  for (const w of wires) {
    if (w.from !== origin.id && w.to !== origin.id) continue;
    const path = routes.get(w.id);
    if (!path) continue;
    const from = w.from === origin.id;
    const tip = from ? wireEnds(w).startTip : wireEnds(w).endTip;
    if (!marked && tip === 'none') continue;
    occupied.push({
      x: from ? path.x : path.tx,
      y: from ? path.y : path.ty,
      gap: radius + (tip === 'none' ? 0 : (w.weight ?? 2) * 3) + 8,
    });
  }
  const clear = (p: { x: number; y: number }) =>
    occupied.every((o) => Math.hypot(p.x - o.x, p.y - o.y) >= o.gap - 1e-6);
  if (clear(start)) return side;
  const dx = -start.normal.y,
    dy = start.normal.x;
  const sign = (destination.x - start.x) * dx + (destination.y - start.y) * dy < 0 ? -1 : 1;
  const extent = (side === 'left' || side === 'right' ? origin.height : origin.width) / 2;
  const step = Math.max(16, radius * 2 + 8);
  for (let i = 1; i <= Math.min(occupied.length + 1, 12); i++) {
    const at = Math.min(i * step, extent * 0.8);
    for (const direction of [sign, -sign]) {
      const point = nearestConnectionPoint(origin, {
        x: start.x + dx * at * direction,
        y: start.y + dy * at * direction,
      });
      const port = connectionPort(origin, point);
      if (port.normal.x * start.normal.x + port.normal.y * start.normal.y > 0.5 && clear(port)) return point;
    }
    if (at >= extent * 0.8) break;
  }
  return side;
}

// A blocked slot can send the row far outside the frame. Before asking
// for a resize, try the nearest empty space on the requested side.
export function fitQuickStep(
  origin: Shape,
  scene: readonly Shape[],
  visible: (s: Shape) => boolean,
  point: { x: number; y: number },
  preferred: { x: number; y: number },
  horizontal: boolean,
  direction: number,
  width = origin.width,
  height = origin.height,
) {
  if (!origin.parent) return point;
  const f = scene.find((s) => s.id === origin.parent);
  if (!f || (f.layout && f.layout !== 'free') || f.angle) return point;
  const x = point.x - width / 2,
    y = point.y - height / 2;
  if (x >= f.x && y >= f.y && x + width <= f.x + f.width && y + height <= f.y + f.height) return point;
  const b = rotatedBounds(origin);
  const region = { x: f.x, y: f.y, width: f.width, height: f.height };
  if (horizontal) {
    if (direction > 0) {
      region.x = Math.max(f.x, b.x + b.width + 24);
      region.width = f.x + f.width - region.x;
    } else region.width = Math.min(f.width, b.x - 24 - f.x);
  } else {
    if (direction > 0) {
      region.y = Math.max(f.y, b.y + b.height + 24);
      region.height = f.y + f.height - region.y;
    } else region.height = Math.min(f.height, b.y - 24 - f.y);
  }
  if (region.width < width || region.height < height) return point;
  const obstacles = scene
    .filter(
      (s) =>
        s.parent === f.id &&
        s.id !== origin.id &&
        s.kind !== 'wire' &&
        s.kind !== 'comment' &&
        s.opacity !== 0 &&
        visible(s),
    )
    .map(rotatedBounds);
  const slot = findSpace(region, { width, height }, obstacles, {
    x: preferred.x - width / 2,
    y: preferred.y - height / 2,
  });
  return slot ? { x: slot.x + width / 2, y: slot.y + height / 2 } : point;
}

/** Align the first child, then fan out on the same side, nearest free slot first. */
export function quickPosition(
  origin: Shape,
  side: ConnectionSide,
  scene: readonly Shape[],
  visible: (s: Shape) => boolean,
  label = '',
) {
  const box = rotatedBounds(origin);
  const { normal } = connectionPort(origin, side);
  const horizontal = Math.abs(normal.x) >= Math.abs(normal.y);
  const direction = Math.sign(horizontal ? normal.x : normal.y);
  const gap = label
    ? Math.max(
        80,
        horizontal ? Math.ceil(measureTextWidth(14, 'Helvetica, Arial, sans-serif', 400, 0)(label)) + 40 : 80,
      )
    : origin.kind === 'note'
      ? 24
      : 80;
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
  if (!positive) return fitQuickStep(origin, scene, visible, { x, y }, { x, y }, horizontal, direction);
  for (const { first, last } of ranges.sort((a, b) => b.last - a.last)) {
    if (last < negative) break;
    negative = Math.min(negative, first - 1);
  }
  const offset = (positive <= -negative ? positive : negative) * stride;
  const point = { x: x + (horizontal ? 0 : offset), y: y + (horizontal ? offset : 0) };
  return fitQuickStep(origin, scene, visible, point, { x, y }, horizontal, direction);
}

/** Show the source and the proposed step together, with space for the
 * measured shape picker. The editor keeps the actual camera unmodified. */
export function quickCreateView(
  origin: Shape,
  point: { x: number; y: number },
  view: { scrollX: number; scrollY: number; zoom: { value: number } },
  size: { width: number; height: number },
  picker: { width: number; height: number },
  neighbors: readonly Shape[] = [],
) {
  const box = canvasOverviewBounds([
    origin,
    {
      x: point.x - origin.width / 2,
      y: point.y - origin.height / 2,
      width: origin.width,
      height: origin.height,
    },
  ]);
  return shapePickerView(box, view, size, picker, neighbors);
}

export function shapePickerView(
  box: ReturnType<typeof canvasOverviewBounds>,
  view: { scrollX: number; scrollY: number; zoom: { value: number } },
  size: { width: number; height: number },
  picker: { width: number; height: number },
  neighbors: readonly Shape[] = [],
  dockRight = false,
) {
  const gap = 12;
  const compact = size.width <= 680;
  const minX = compact ? gap : 84;
  const top = 84;
  // In portrait place the picker below the preview. On a wider canvas use
  // the side farther from the flow and keep the selection still if it fits.
  const below =
    compact && (dockRight ? size.width <= 480 || size.height >= 520 : size.height - picker.height > top + 64);
  const leftSide =
    !dockRight && !below && (box.x + box.width / 2 + view.scrollX) * view.zoom.value > size.width / 2;
  const left = leftSide ? minX + picker.width + gap : minX;
  const right = below || leftSide ? size.width - gap : size.width - picker.width - gap * 2;
  const maxY = size.height - picker.height - (below && size.height >= 760 ? 136 : gap);
  const bottom = below ? maxY - gap : size.height - 84;
  const width = right - left,
    height = bottom - top;
  if (Math.min(width, height) < 32 || !picker.width || !picker.height) return;
  const scale = Math.max(0.01, Math.min(view.zoom.value, width / box.width, height / box.height));
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));
  const place = (at: number, length: number, scroll: number, start: number, end: number) => {
    const x = (at + length / 2 + scroll) * view.zoom.value - (length * scale) / 2;
    return clamp(x, start, end - length * scale);
  };
  const x = place(box.x, box.width, view.scrollX, left, right);
  const y = place(box.y, box.height, view.scrollY, top, bottom);
  const camera = { scrollX: x / scale - box.x, scrollY: y / scale - box.y, zoom: { value: scale } };
  if (below) return { camera, left: (size.width - picker.width) / 2, top: maxY };

  // On a short landscape screen the document and view bars occupy opposite
  // corners. Keep the compact picker in the strip between them whenever possible.
  const freeHeight = size.height - picker.height;
  const margin = compact ? gap : Math.max(gap, Math.min(76, freeHeight / 2));
  // The compact view hides its bottom toolbar but keeps document controls above.
  const maxTop = Math.max(gap, freeHeight - margin);
  const minTop = compact ? Math.min(76, maxTop) : margin;
  const pickerY = clamp(y + (box.height * scale - picker.height) / 2, minTop, maxTop);
  if (dockRight)
    return { camera, left: size.width - picker.width - gap, top: clamp(freeHeight / 2, minTop, maxTop) };
  const near = leftSide ? x - picker.width - gap : x + box.width * scale + gap;
  // Prefer the current side, then try the other side without panning or rescaling.
  const far = leftSide ? minX : size.width - picker.width - gap;
  const overlaps = (start: number, top: number) =>
    neighbors.some((s) => {
      const b = rotatedBounds(s);
      const px = (b.x + camera.scrollX) * scale,
        py = (b.y + camera.scrollY) * scale;
      return (
        px < start + picker.width &&
        px + b.width * scale > start &&
        py < top + picker.height &&
        py + b.height * scale > top
      );
    });
  const opposite = leftSide ? x + box.width * scale + gap : x - picker.width - gap;
  const oppositeEdge = leftSide ? size.width - picker.width - gap : minX;
  const candidates = [near, far];
  if (opposite >= minX && opposite + picker.width <= size.width - gap)
    candidates.push(opposite, oppositeEdge);
  // Try the upper and lower edges before moving the preview. A turn can
  // leave a whole row of completed steps behind the default picker.
  for (const top of new Set([pickerY, minTop, maxTop])) {
    const left = candidates.find((start) => !overlaps(start, top));
    if (left !== undefined) return { camera, left, top };
  }
  // The opposite side may be just too narrow. Shift only this temporary
  // camera by the missing space, keeping the preview at its current scale.
  const dx = oppositeEdge - opposite;
  if ((leftSide ? dx < 0 : dx > 0) && !overlaps(opposite, pickerY)) {
    return {
      camera: { ...camera, scrollX: camera.scrollX + dx / scale },
      left: oppositeEdge,
      top: pickerY,
    };
  }
  return { camera, left: near, top: pickerY };
}

// A sibling always starts at the single incoming step. Do not guess at
// merges. Resolve the side in the source's local coordinates after rotation.
export function siblingBranch(child: Shape, wires: readonly Shape[], ids: ReadonlyMap<string, Shape>) {
  const incoming = wires.filter((w) => w.kind === 'wire' && !w.hidden && w.to === child.id);
  if (incoming.length !== 1) return;
  const edge = incoming[0],
    origin = ids.get(edge.from!);
  if (!origin || edge.locked || origin.hidden || origin.locked || child.hidden || child.locked) return;
  let side: ConnectionSide;
  if (typeof edge.fromPort === 'string') side = edge.fromPort;
  else {
    const delta = edge.fromPort
      ? connectionPort(origin, edge.fromPort).normal
      : {
          x: child.x + child.width / 2 - origin.x - origin.width / 2,
          y: child.y + child.height / 2 - origin.y - origin.height / 2,
        };
    const c = Math.cos(origin.angle),
      t = Math.sin(origin.angle);
    const x = delta.x * c + delta.y * t,
      y = delta.y * c - delta.x * t;
    side = Math.abs(x) >= Math.abs(y) ? (x >= 0 ? 'right' : 'left') : y >= 0 ? 'bottom' : 'top';
  }
  return { origin, side, edge };
}
