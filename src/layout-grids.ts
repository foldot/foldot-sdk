import { ancestors, maxFrameGrids, validLayoutGrid, type LayoutGrid, type Shape } from './contract';
import { projectScene } from './projection';
import type { Board } from './model';

type Dimensions = Pick<Shape, 'width' | 'height'>;
/** All dimensions are in frame coordinates. A stretch grid follows its
 * frame, while fixed tracks keep their size and may be clipped. */
export function measureLayoutGrid(frame: Dimensions, grid: LayoutGrid) {
  if (!validLayoutGrid(grid)) throw Error('Invalid layout grid');
  if (grid.kind === 'square') return { kind: grid.kind, step: grid.size, clipped: false };
  const length = grid.kind === 'columns' ? frame.width : frame.height;
  const size =
    grid.alignment === 'stretch'
      ? (length - 2 * grid.margin - (grid.count - 1) * grid.gutter) / grid.count
      : grid.size;
  const width = grid.count * size + (grid.count - 1) * grid.gutter;
  const start =
    grid.alignment === 'center'
      ? (length - width) / 2
      : grid.alignment === 'end'
        ? length - grid.margin - width
        : grid.margin;
  return {
    kind: grid.kind,
    start,
    size,
    count: grid.count,
    step: size + grid.gutter,
    clipped: size <= 0 || start < -1e-6 || start + width > length + 1e-6,
  };
}

/** No lines are generated outside the frame. Find the adjacent square
 * boundaries arithmetically even on million-unit frames. */
export function gridStops(frame: Shape, axis: 'x' | 'y', edges: readonly number[], zoom: number) {
  const result: { axis: 'x' | 'y'; position: number }[] = [];
  if (frame.kind !== 'frame' || frame.angle || frame.hidden || !frame.layoutGrids) return result;
  const length = axis === 'x' ? frame.width : frame.height;
  function add(n: number) {
    if (n >= -1e-6 && n <= length + 1e-6)
      result.push({ axis, position: frame[axis] + Math.min(length, Math.max(0, n)) });
  }
  for (const grid of frame.layoutGrids) {
    if (grid.hidden || grid.opacity === 0) continue;
    const tracks = measureLayoutGrid(frame, grid);
    if (tracks.kind === 'square') {
      const step = squareStep(tracks.step, zoom);
      for (const edge of edges) add(Math.round((edge - frame[axis]) / step) * step);
    } else if ((axis === 'x') === (tracks.kind === 'columns') && tracks.size > 0) {
      for (let i = 0; i < tracks.count; i++) {
        const start = tracks.start + i * tracks.step;
        add(start);
        add(start + tracks.size);
      }
    }
  }
  return result;
}
// At a distance, show and snap to major lines instead of a solid block.
export function squareStep(size: number, zoom: number) {
  return size * 2 ** Math.max(0, Math.ceil(Math.log2(5 / (size * zoom))));
}

// Loro may return object keys in a different order after a round trip.
export function sameLayoutGrids(a: readonly LayoutGrid[] = [], b: readonly LayoutGrid[] = []) {
  return (
    a.length === b.length &&
    a.every((grid, i) => {
      const other = b[i];
      return (
        Object.entries(grid).every(([k, v]) => other[k as keyof LayoutGrid] === v) &&
        Object.entries(other).every(([k, v]) => grid[k as keyof LayoutGrid] === v)
      );
    })
  );
}

const fail = (reason: string) => ({ ok: false as const, reason });
export function planLayoutGrids(board: Board, selection: readonly string[], grids: readonly LayoutGrid[]) {
  if (!selection.length || new Set(selection).size !== selection.length)
    return fail('Select one or more frames.');
  if (!Array.isArray(grids) || grids.length > maxFrameGrids || !Array.from(grids).every(validLayoutGrid))
    return fail('Check grid sizes, counts, margins and gutters.');
  const base = board.get(),
    ids = new Map(base.shapes.map((s) => [s.id, s]));
  const world = new Map(projectScene(base.shapes).map((s) => [s.id, s]));
  const edits: Shape[] = [];
  let clipped = 0;
  for (const id of selection) {
    const s = ids.get(id);
    if (!s || s.kind !== 'frame' || [s, ...ancestors(s, ids)].some((p) => p.locked || p.hidden))
      return fail('Choose visible, unlocked frames.');
    const frame = world.get(id)!;
    for (const grid of grids) {
      const measure = measureLayoutGrid(frame, grid);
      if (measure.kind !== 'square' && measure.size <= 0 && !grid.hidden)
        return fail('The margins and gutters leave no room. Reduce the count or spacing.');
      if (measure.clipped && !grid.hidden) clipped++;
    }
    if (sameLayoutGrids(s.layoutGrids, grids)) continue;
    const next = { ...s };
    if (grids.length) next.layoutGrids = structuredClone(grids);
    else delete next.layoutGrids;
    edits.push(next);
  }
  return {
    ok: true as const,
    changed: edits.length,
    clipped,
    apply() {
      if (board.get() !== base) return fail('The board changed. Refresh before applying.');
      try {
        if (edits.length) board.edit(edits);
      } catch {
        return fail('Unable to apply layout grids to these frames.');
      }
      return { ok: true as const };
    },
  };
}
