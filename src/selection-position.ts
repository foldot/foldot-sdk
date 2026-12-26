import { positionUnits } from './alignment';
import { firstSheet, projectFrames, type DocumentData } from './contract';
import { resizeOrigins, type ResizeOrigin } from './match-size';
import type { Board } from './model';
import { canvasOverviewBounds } from './viewport';

export type SelectionMoveOptions = {
  /** Coordinates in the parent frame, or on the page for top-level layers. */
  x?: number;
  y?: number;
  mode?: 'absolute' | 'offset';
  /** A point on the combined visual bounds, independent of the resize origin. */
  origin?: ResizeOrigin;
};

const fail = (reason: string) => ({ ok: false as const, reason });
function geometry(data: DocumentData, ids: readonly string[]) {
  const scope = positionUnits(data.shapes, ids);
  if (!scope.ok) return scope;
  const roots = scope.units.flat();
  const page = roots[0].page ?? firstSheet.id;
  const projected = new Map(
    projectFrames(data.shapes.filter((s) => (s.page ?? firstSheet.id) === page)).map((s) => [s.id, s]),
  );
  const parent = scope.parent && projected.get(scope.parent.id);
  const layers = roots.map((s) => {
    const { x, y, width, height, angle } = projected.get(s.id)!;
    return { id: s.id, x: x - (parent?.x ?? 0), y: y - (parent?.y ?? 0), width, height, angle };
  });
  const bounds = canvasOverviewBounds(layers);
  return { ok: true as const, roots, layers, bounds, page, parent };
}

function point(box: { x: number; y: number; width: number; height: number }, index: number) {
  return { x: box.x + (box.width * (index % 3)) / 2, y: box.y + (box.height * Math.floor(index / 3)) / 2 };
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
        s.x === t.x &&
        s.y === t.y &&
        s.angle === t.angle &&
        s.width === t.width &&
        s.height === t.height
      );
    })
  );
}

export function planSelectionMove(board: Board, ids: readonly string[], options: SelectionMoveOptions) {
  if (!options || typeof options !== 'object') return fail('Enter a position or distance.');
  const { x, y, mode = 'absolute', origin = 'top-left' } = options;
  const index = resizeOrigins.indexOf(origin);
  if (index < 0 || (mode !== 'absolute' && mode !== 'offset'))
    return fail('Choose a reference point and move mode.');
  if ((x === undefined && y === undefined) || [x, y].some((n) => n !== undefined && !Number.isFinite(n)))
    return fail('Enter a valid position or distance.');
  const base = board.get();
  const g = geometry(base, ids);
  if (!g.ok) return g;
  const before = point(g.bounds, index);
  function delta(n: number | undefined, start: number) {
    if (n === undefined) return 0;
    const value = mode === 'offset' ? n : n - start;
    return Math.abs(value) < 1e-8 ? 0 : value;
  }
  const dx = delta(x, before.x),
    dy = delta(y, before.y);
  const edits = dx || dy ? g.roots.map((s) => ({ ...s, x: s.x + dx, y: s.y + dy })) : [];
  if (
    edits.some(
      (s) => !Number.isFinite(s.x) || !Number.isFinite(s.y) || Math.max(Math.abs(s.x), Math.abs(s.y)) >= 1e8,
    )
  )
    return fail('The move would exceed the board limits.');
  const left = g.bounds.x + dx,
    top = g.bounds.y + dy;
  const overflow =
    !!g.parent &&
    (left < -1e-6 ||
      top < -1e-6 ||
      left + g.bounds.width > g.parent.width + 1e-6 ||
      top + g.bounds.height > g.parent.height + 1e-6);
  return {
    ok: true as const,
    dx,
    dy,
    overflow,
    before,
    after: { x: before.x + dx, y: before.y + dy },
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
