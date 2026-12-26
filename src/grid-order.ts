import type { Shape, ConnectionSide } from './contract';
import { canOrder } from './linear-order';
import { rotatedBounds } from './viewport';

const epsilon = 1e-6;

/**
 * Reorder or space the left-aligned rows produced by gridSelection. All but the last
 * row must have the same length. Work in the free parent's coordinates.
 * Hit testing always uses the original cells, even while a preview reflows.
 */
export function gridOrder(items: readonly Shape[]) {
  if (items.length < 3 || !canOrder(items)) return;
  const cells = items.map((item) => ({ item, box: rotatedBounds(item) }));
  if (
    cells.some(
      ({ box: b }) =>
        ![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width <= epsilon || b.height <= epsilon,
    )
  )
    return;
  cells.sort((a, b) => a.box.y - b.box.y);
  const rows: { top: number; height: number; start: number; cells: typeof cells; gaps: number[] }[] = [];
  let count = 0;
  for (const cell of cells) {
    const { box } = cell;
    let row = rows.at(-1);
    if (!row || box.y - row.top > epsilon) {
      if (row && box.y < row.top + row.height - epsilon) return;
      row = { top: box.y, height: 0, start: count, cells: [], gaps: [] };
      rows.push(row);
    }
    row.height = Math.max(row.height, box.height);
    row.cells.push(cell);
    count++;
  }
  const columns = rows[0].cells.length;
  if (columns < 2 || rows.length < 2) return;
  for (const [r, row] of rows.entries()) {
    if (row.cells.length > columns || (row.cells.length < columns && r !== rows.length - 1)) return;
    row.cells.sort((a, b) => a.box.x - b.box.x);
    if (Math.abs(row.cells[0].box.x - rows[0].cells[0].box.x) > epsilon) return;
    for (const [c, cell] of row.cells.entries()) {
      if (!c) continue;
      const prev = row.cells[c - 1].box;
      const gap = cell.box.x - prev.x - prev.width;
      if (gap < -epsilon) return;
      row.gaps.push(Math.max(0, gap));
    }
  }
  const slots = rows.flatMap((row) => row.cells);
  const ids = slots.map((s) => s.item.id);
  const byId = new Map(ids.map((id, i) => [id, i]));
  function destination(x: number, y: number) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return -1;
    // Split each empty gap at its midpoint, including unequal cells.
    const row = rows[nearest(rows.length, (i) => (rows[i].top + rows[i].height + rows[i + 1].top) / 2, y)];
    const c = nearest(
      row.cells.length,
      (i) => (row.cells[i].box.x + row.cells[i].box.width + row.cells[i + 1].box.x) / 2,
      x,
    );
    return row.start + c;
  }
  function neighbor(i: number, direction: ConnectionSide) {
    if (!Number.isInteger(i) || i < 0 || i >= ids.length) return -1;
    const col = i % columns;
    if (direction === 'left') return col ? i - 1 : -1;
    if (direction === 'right') return col + 1 < columns && i + 1 < ids.length ? i + 1 : -1;
    if (direction === 'top') return i >= columns ? i - columns : -1;
    return i + columns < ids.length ? i + columns : -1;
  }
  function move(id: string, to: number) {
    const from = byId.get(id);
    if (from === undefined || from === to || !Number.isInteger(to) || to < 0 || to >= slots.length) return [];
    const edits: Shape[] = [];
    let offset = 0;
    for (const row of rows) {
      let x = row.cells[0].box.x;
      let height = 0;
      for (let col = 0; col < row.cells.length; col++) {
        const i = row.start + col;
        const { item, box } = slots[i === from ? to : i === to ? from : i];
        const dx = x - box.x,
          dy = row.top + offset - box.y;
        if (Math.abs(dx) > epsilon || Math.abs(dy) > epsilon) {
          const next = { ...item, x: item.x + dx, y: item.y + dy };
          if (![next.x, next.y].every((n) => Number.isFinite(n) && Math.abs(n) < 1e8)) return [];
          edits.push(next);
        }
        height = Math.max(height, box.height);
        x += box.width + (row.gaps[col] ?? 0);
      }
      offset += height - row.height;
    }
    return edits;
  }
  // A column gap is measured within each row. A row gap starts at the
  // tallest visual bottom. Never round or reconstruct the untouched axis.
  function spacing(direction: 'horizontal' | 'vertical') {
    const across = direction === 'horizontal';
    const first = slots[0].box;
    const edge = across ? first.x + first.width : rows[0].top + rows[0].height;
    const gaps = across
      ? rows.flatMap((row) => row.gaps)
      : rows.slice(1).map((row, i) => Math.max(0, row.top - rows[i].top - rows[i].height));
    const gap = gaps.every((g) => Math.abs(g - gaps[0]) < 0.001)
      ? Math.round(gaps[0] * 100) / 100
      : undefined;
    function edits(value: number) {
      if (!Number.isFinite(value) || value < 0) return [];
      const axis = across ? 'x' : 'y';
      const changes: Shape[] = [];
      let y = rows[0].top;
      for (const row of rows) {
        let x = row.cells[0].box.x;
        for (const { item, box } of row.cells) {
          const delta = across ? x - box.x : y - row.top;
          if (Math.abs(delta) > epsilon) {
            const position = item[axis] + delta;
            if (!Number.isFinite(position) || Math.abs(position) >= 1e8) return [];
            changes.push({ ...item, [axis]: position });
          }
          x += box.width + value;
        }
        y += row.height + value;
      }
      return changes;
    }
    return { direction, gap, edge, edits };
  }
  return {
    direction: 'grid' as const,
    ids,
    columns,
    rows: rows.length,
    destination,
    neighbor,
    move,
    horizontal: spacing('horizontal'),
    vertical: spacing('vertical'),
  };
}

function nearest(count: number, boundary: (i: number) => number, point: number) {
  let lo = 0,
    hi = count - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (point < boundary(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
