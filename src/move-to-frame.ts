import { positionUnits } from './alignment';
import { ancestors, checkRelations, descendants, firstSheet, validate, type Shape } from './contract';
import { layerTitle } from './layer-names';
import type { Board } from './model';
import { rectIndex } from './obstacles';
import { projectScene, renderVector } from './scene';
import { canvasOverviewBounds, rotatedBounds, type CanvasViewport } from './viewport';

export type FramePlacement = 'space' | 'center' | 'canvas' | 'local' | { x: number; y: number };
const fail = (reason: string) => ({ ok: false as const, reason });
const stale = () => fail('The board changed. Refresh and check the destination.');
export const managedFrameLayer = (s: Shape) =>
  !!(s.storyRoot || s.sourceNote || s.storySlot || s.sourceWire || s.layoutLink || s.designChange);

// Search horizontal gaps in the target frame. A useful row starts at a
// boundary, beside an obstacle or at the requested vertical center.
export function findSpace(
  frame: CanvasViewport,
  size: Pick<CanvasViewport, 'width' | 'height'>,
  boxes: CanvasViewport[],
  preferred?: { x: number; y: number },
) {
  const maxX = frame.x + frame.width - size.width,
    maxY = frame.y + frame.height - size.height;
  if (maxX < frame.x || maxY < frame.y) return;
  const cx = preferred?.x ?? (frame.x + maxX) / 2,
    cy = preferred?.y ?? (frame.y + maxY) / 2;
  boxes.sort((a, b) => a.x - b.x);
  for (const gap of [8, 0]) {
    const left = frame.x + gap,
      right = maxX - gap,
      top = frame.y + gap,
      bottom = maxY - gap;
    if (right < left || bottom < top) continue;
    const rows = [
      ...new Set([
        Math.min(bottom, Math.max(top, cy)),
        top,
        bottom,
        ...boxes.flatMap((b) => [b.y + b.height + gap, b.y - size.height - gap]),
      ]),
    ]
      .filter((y) => y >= top && y <= bottom)
      .sort((a, b) => Math.abs(a - cy) - Math.abs(b - cy));
    let best: { x: number; y: number; distance: number } | undefined;
    for (const y of rows.slice(0, 256)) {
      if (best && Math.abs(y - cy) >= best.distance) break;
      let start = left;
      function offer(end: number) {
        if (start > end) return;
        const x = Math.min(end, Math.max(start, cx));
        const distance = Math.hypot(cx - x, cy - y);
        if (!best || distance < best.distance) best = { x, y, distance };
      }
      for (const b of boxes) {
        if (b.y >= y + size.height + gap || b.y + b.height + gap <= y) continue;
        offer(Math.min(right, b.x - size.width - gap));
        start = Math.max(start, b.x + b.width + gap);
        if (start > right) break;
      }
      offer(right);
    }
    if (best) return best;
  }
}

/** Review one same-page change of parent. Keep the selected roots together. */
export function reviewFrameMove(board: Board, selection: readonly string[]) {
  const base = board.get();
  const scope = positionUnits(base.shapes, selection);
  if (!scope.ok) return scope;
  const roots = scope.units.flat();
  const page = roots[0].page ?? firstSheet.id;
  const items = base.shapes.filter((s) => (s.page ?? firstSheet.id) === page);
  const ids = new Map(items.map((s) => [s.id, s]));
  const family = descendants(
    items,
    roots.map((s) => s.id),
  );
  if (roots.some((s) => managedFrameLayer(s) || ancestors(s, ids).some(managedFrameLayer)))
    return fail('Choose layers outside generated screens and linked layouts.');
  const scene = projectScene(items);
  const world = new Map(scene.map((s) => [s.id, s]));
  const bounds = canvasOverviewBounds(roots.map((s) => world.get(s.id)!));
  const source = scope.parent && world.get(scope.parent.id);
  const current = () => base === board.get();
  const destinations = items.filter((frame) => {
    if (
      frame.kind !== 'frame' ||
      family.has(frame.id) ||
      frame.id === source?.id ||
      (frame.layout && frame.layout !== 'free')
    )
      return false;
    return ![frame, ...ancestors(frame, ids)].some((f) => f.hidden || f.locked || managedFrameLayer(f));
  });
  const targets = destinations.map((f) => {
    const projected = world.get(f.id)!;
    const name = [...ancestors(f, ids).reverse(), f].map(layerTitle).join(' / ');
    return { id: f.id, name, width: projected.width, height: projected.height };
  });
  const pageAvailable = roots.some((s) => !!s.parent);
  const slides = new Set(
    items.flatMap((s) => (s.kind === 'wire' ? [] : [s.to, s.condition?.otherwise])).filter(Boolean),
  );
  const active = roots.some((s) => s.kind === 'frame' && !s.parent && (s.flowName || slides.has(s.id)));
  function previewArea(crop: CanvasViewport) {
    const margin = Math.max(12, Math.max(crop.width, crop.height) * 0.04);
    return {
      x: crop.x - margin,
      y: crop.y - margin,
      width: crop.width + 2 * margin,
      height: crop.height + 2 * margin,
    };
  }
  function thumbnail(shapes: Shape[], area: CanvasViewport) {
    return renderVector(shapes, undefined, area, undefined, base.paper).svg;
  }
  function plan(
    targetId: string | null,
    placement: FramePlacement = targetId === null ? 'canvas' : 'center',
  ) {
    if (!current()) return stale();
    if (targetId === null && placement !== 'canvas')
      return fail('Keep the canvas position when moving to the page.');
    if (targetId === null && !pageAvailable) return fail('These layers are already on the page.');
    if (targetId !== null && !destinations.some((f) => f.id === targetId))
      return fail('Choose a different unlocked frame in a free layout.');
    if (active && targetId !== null)
      return fail('Keep prototype destinations and starting screens at the top level.');
    const target = targetId === null ? undefined : world.get(targetId);
    const left = target?.x ?? 0,
      top = target?.y ?? 0;
    const boxes = scene
      .filter(
        (s) =>
          s.parent === target?.id &&
          !family.has(s.id) &&
          !s.hidden &&
          s.opacity !== 0 &&
          s.kind !== 'wire' &&
          s.kind !== 'comment',
      )
      .map(rotatedBounds);
    let dx = 0,
      dy = 0;
    if (placement === 'space' && target) {
      const slot = findSpace(target, bounds, boxes);
      if (!slot) return fail('No clear space found. Choose another placement or frame.');
      dx = slot.x - bounds.x;
      dy = slot.y - bounds.y;
    } else if (placement === 'local' && target && source) {
      dx = left - source.x;
      dy = top - source.y;
    } else if (placement === 'center' && target) {
      dx = left + (target.width - bounds.width) / 2 - bounds.x;
      dy = top + (target.height - bounds.height) / 2 - bounds.y;
    } else if (
      placement &&
      typeof placement === 'object' &&
      Number.isFinite(placement.x) &&
      Number.isFinite(placement.y)
    ) {
      dx = left + placement.x - bounds.x;
      dy = top + placement.y - bounds.y;
    } else if (placement !== 'canvas') return fail('Choose a placement or enter valid coordinates.');
    const updates = new Map<string, Shape>();
    for (const item of roots) {
      const view = world.get(item.id)!;
      const x = placement === 'local' ? item.x : view.x + dx - left,
        y = placement === 'local' ? item.y : view.y + dy - top;
      if (item.parent === target?.id && !dx && !dy) continue;
      updates.set(item.id, { ...item, parent: target?.id, x, y });
    }
    const next = base.shapes.map((s) => updates.get(s.id) ?? s);
    try {
      validate({ ...base, shapes: next });
      checkRelations(
        new Map(next.map((s) => [s.id, s])),
        base.pages,
        base.textStyles,
        base.variantSets,
        base.colorModes,
        base.variables,
      );
    } catch {
      return fail('Check the layer hierarchy, connections and board limits.');
    }
    const extent = { ...bounds, x: bounds.x + dx, y: bounds.y + dy };
    const overflow =
      !!target &&
      (extent.x < left - 1e-6 ||
        extent.y < top - 1e-6 ||
        extent.x + extent.width > left + target.width + 1e-6 ||
        extent.y + extent.height > top + target.height + 1e-6);
    const occupied = rectIndex(
      boxes.map((r) => ({ left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height })),
    );
    const overlap = roots.some((s) => {
      const r = rotatedBounds(world.get(s.id)!);
      return !occupied({
        left: r.x + dx + 1e-6,
        top: r.y + dy + 1e-6,
        right: r.x + dx + r.width - 1e-6,
        bottom: r.y + dy + r.height - 1e-6,
      }).next().done;
    });
    const crop = previewArea(canvasOverviewBounds(target ? [target, extent] : [extent]));
    return {
      ok: true as const,
      changed: [...updates.keys()],
      target: target?.id ?? null,
      overflow,
      overlap,
      position: { x: extent.x - left, y: extent.y - top },
      bounds: { ...extent },
      viewport: { ...crop },
      background: target?.fill ?? base.paper,
      matchingInk:
        !!target &&
        !overflow &&
        !target.gradient &&
        !target.outline &&
        roots.some(
          (s) => s.kind === 'text' && s.text.trim() && s.ink.toLowerCase() === target.fill.toLowerCase(),
        ),
      previewSVG() {
        return thumbnail(projectScene(items.map((s) => updates.get(s.id) ?? s)), crop);
      },
      apply() {
        if (!current()) return stale();
        try {
          if (updates.size) board.edit([...updates.values()]);
        } catch {
          return fail('Could not move the layers. Check the frame and try again.');
        }
        return { ok: true as const, ids: roots.map((s) => s.id) };
      },
    };
  }
  return {
    ok: true as const,
    targets,
    pageSize: items.length,
    destinationSVG(id: string) {
      if (!current() || !destinations.some((f) => f.id === id)) return;
      return thumbnail(scene, previewArea(canvasOverviewBounds([world.get(id)!])));
    },
    pageAvailable,
    source: source?.id,
    count: roots.length,
    current,
    plan,
  };
}
