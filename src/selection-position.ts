import { positionUnits } from './alignment';
import { firstSheet, projectFrames, type DocumentData, type Shape } from './contract';
import { resizeOrigins, type ResizeOrigin } from './match-size';
import type { Board } from './model';
import { canvasOverviewBounds, type CanvasViewport } from './viewport';

export type SelectionMoveOptions = {
  /** The common frame's coordinates, or page coordinates across different parents. */
  x?: number;
  y?: number;
  /** Each frame places its own selection at the requested local coordinates. */
  mode?: 'absolute' | 'offset' | 'each-frame';
  /** A point on the combined visual bounds, independent of the resize origin. */
  origin?: ResizeOrigin;
};

const fail = (reason: string) => ({ ok: false as const, reason });
function point(box: CanvasViewport, index: number) {
  return { x: box.x + (box.width * (index % 3)) / 2, y: box.y + (box.height * Math.floor(index / 3)) / 2 };
}

function geometry(data: DocumentData, ids: readonly string[]) {
  const scope = positionUnits(data.shapes, ids);
  if (!scope.ok) return scope;
  const roots = scope.units.flat();
  const page = roots[0].page ?? firstSheet.id;
  const projected = new Map(
    projectFrames(data.shapes.filter((s) => (s.page ?? firstSheet.id) === page)).map((s) => [s.id, s]),
  );
  const parent = scope.parent && projected.get(scope.parent.id);
  // Membership and stored coordinates remain local. Only the bounding box
  // for a mixed selection needs to be measured in page space.
  const buckets = new Map<string | undefined, Shape[]>();
  const layers = roots.map((s) => {
    const layer = projected.get(s.id)!;
    const siblings = buckets.get(s.parent) ?? [];
    siblings.push(layer);
    buckets.set(s.parent, siblings);
    return {
      id: s.id,
      parent: s.parent,
      x: layer.x - (parent?.x ?? 0),
      y: layer.y - (parent?.y ?? 0),
      width: layer.width,
      height: layer.height,
      angle: layer.angle,
    };
  });
  const frames = [...buckets].map(([id, items]) => {
    const frame = id ? projected.get(id) : undefined;
    const box = canvasOverviewBounds(items);
    return { frame, box: { ...box, x: box.x - (frame?.x ?? 0), y: box.y - (frame?.y ?? 0) } };
  });
  const bounds = canvasOverviewBounds(layers);
  return { ok: true as const, roots, layers, bounds, page, parent, frames };
}

export function measureSelectionPosition(
  board: Board,
  ids: readonly string[],
  origin: ResizeOrigin = 'top-left',
) {
  const index = resizeOrigins.indexOf(origin);
  if (index < 0) return fail('Choose a reference point.');
  const g = geometry(board.get(), ids);
  if (!g.ok) return g;
  return {
    ok: true as const,
    ...point(g.bounds, index),
    width: g.bounds.width,
    height: g.bounds.height,
    parent: g.parent?.id,
    frames: g.frames.map(({ frame, box }) => ({
      parent: frame?.id,
      name: frame ? frame.name?.trim() || frame.text.trim() || 'Untitled frame' : 'Page',
      ...point(box, index),
      width: box.width,
      height: box.height,
    })),
  };
}

// Rebuild over unrelated edits but never treat a different selection geometry as reviewed.
export function positionDraftCurrent(before: DocumentData, after: DocumentData, ids: readonly string[]) {
  if (before === after) return true;
  const a = geometry(before, ids),
    b = geometry(after, ids);
  return (
    a.ok &&
    b.ok &&
    a.page === b.page &&
    a.parent?.id === b.parent?.id &&
    a.layers.length === b.layers.length &&
    a.layers.every((s, i) => {
      const t = b.layers[i];
      return (
        t.id === s.id &&
        t.parent === s.parent &&
        s.x === t.x &&
        s.y === t.y &&
        s.angle === t.angle &&
        s.width === t.width &&
        s.height === t.height
      );
    }) &&
    a.frames.every(({ frame, box }, i) => {
      const next = b.frames[i];
      return (
        frame?.width === next.frame?.width &&
        frame?.height === next.frame?.height &&
        box.x === next.box.x &&
        box.y === next.box.y
      );
    })
  );
}

export function planSelectionMove(board: Board, ids: readonly string[], options: SelectionMoveOptions) {
  if (!options || typeof options !== 'object') return fail('Enter a position or distance.');
  const { x, y, mode = 'absolute', origin = 'top-left' } = options;
  const index = resizeOrigins.indexOf(origin);
  if (index < 0 || !['absolute', 'offset', 'each-frame'].includes(mode))
    return fail('Choose a reference point and move mode.');
  if ((x === undefined && y === undefined) || [x, y].some((n) => n !== undefined && !Number.isFinite(n)))
    return fail('Enter a valid position or distance.');
  const base = board.get();
  const g = geometry(base, ids);
  if (!g.ok) return g;
  if (mode === 'each-frame' && g.frames.some((entry) => !entry.frame))
    return fail('Select layers inside frames to use frame coordinates.');
  const before = point(g.bounds, index);
  function delta(n: number | undefined, start: number) {
    if (n === undefined) return 0;
    const value = mode === 'offset' ? n : n - start;
    return Math.abs(value) < 1e-8 ? 0 : value;
  }
  const moves = g.frames.map(({ frame, box }) => {
    const local = point(box, index);
    const reference = mode === 'each-frame' ? local : before;
    const dx = delta(x, reference.x),
      dy = delta(y, reference.y);
    const left = box.x + dx,
      top = box.y + dy;
    const overflow =
      !!frame &&
      (left < -1e-6 ||
        top < -1e-6 ||
        left + box.width > frame.width + 1e-6 ||
        top + box.height > frame.height + 1e-6);
    return {
      parent: frame?.id,
      dx,
      dy,
      overflow,
      before: local,
      after: { x: local.x + dx, y: local.y + dy },
    };
  });
  const byParent = new Map(moves.map((m) => [m.parent, m]));
  const edits: Shape[] = [];
  const placed = g.layers.map((item, i) => {
    const { dx, dy } = byParent.get(item.parent)!;
    const s = g.roots[i];
    if (dx || dy) edits.push({ ...s, x: s.x + dx, y: s.y + dy });
    return { ...item, x: item.x + dx, y: item.y + dy };
  });
  if (
    edits.some(
      (s) => !Number.isFinite(s.x) || !Number.isFinite(s.y) || Math.max(Math.abs(s.x), Math.abs(s.y)) >= 1e8,
    )
  )
    return fail('The move would exceed the board limits.');
  const after = point(canvasOverviewBounds(placed), index);
  return {
    ok: true as const,
    dx: mode === 'each-frame' ? after.x - before.x : moves[0].dx,
    dy: mode === 'each-frame' ? after.y - before.y : moves[0].dy,
    overflow: moves.some((m) => m.overflow),
    moves,
    before,
    after,
    changed: edits.map((s) => s.id),
    apply() {
      if (board.get() !== base) return fail('The board changed. Review the position again.');
      if (edits.length) {
        try {
          board.edit(edits);
        } catch {
          return fail('Could not move the selection. Check the board and try again.');
        }
      }
      return { ok: true as const };
    },
  };
}
