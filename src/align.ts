import { rotatedBounds } from './viewport';
import type { Shape } from './contract';
import { arrangeBoxes } from './arrange';
export type Alignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' | 'horizontal' | 'vertical';
function siblings(items: readonly Shape[]) {
  return (
    items.length > 1 &&
    items.every(
      (s) =>
        !s.locked &&
        s.parent === items[0].parent &&
        (s.page ?? 'first') === (items[0].page ?? 'first') &&
        s.kind !== 'wire' &&
        s.kind !== 'comment',
    )
  );
}
export function gridSelection(items: readonly Shape[], columns = 0, gap = 24) {
  if (!siblings(items) || !Number.isInteger(columns) || columns < 0 || !Number.isFinite(gap) || gap < 0)
    return [];
  const boxes = items.map((s) => ({ ...rotatedBounds(s), id: s.id }));
  const layout = arrangeBoxes(boxes, 'grid', columns, gap);
  const result: Shape[] = [];
  for (let i = 0; i < items.length; i++) {
    const s = items[i],
      next = layout.get(s.id);
    if (!next) return [];
    const x = s.x + (next.x - boxes[i].x),
      y = s.y + (next.y - boxes[i].y);
    if (Math.abs(x) >= 1e8 || Math.abs(y) >= 1e8) return [];
    if (Math.abs(x - s.x) > 1e-6 || Math.abs(y - s.y) > 1e-6) result.push({ ...s, x, y });
  }
  return result;
}
export function alignSelection(items: readonly Shape[], mode: Alignment) {
  if (!siblings(items)) return [];
  const boxes = items.map((s) => ({ ...rotatedBounds(s), id: s.id }));
  const horizontal = ['left', 'center', 'right', 'horizontal'].includes(mode);
  const axis = horizontal ? 'x' : 'y',
    dimension = horizontal ? 'width' : 'height';
  if (mode === 'horizontal' || mode === 'vertical') {
    const edits = arrangeBoxes(boxes, mode, 0, 0);
    return items.flatMap((s, i) => {
      const next = edits.get(s.id);
      return !next ? [] : [{ ...s, [axis]: s[axis] + next[axis] - boxes[i][axis] }];
    });
  }
  const low = Math.min(...boxes.map((b) => b[axis]));
  const high = Math.max(...boxes.map((b) => b[axis] + b[dimension]));
  const ratio = mode === 'left' || mode === 'top' ? 0 : mode === 'right' || mode === 'bottom' ? 1 : 0.5;
  return items.map((s, i) => ({
    ...s,
    [axis]: s[axis] + low + (high - low - boxes[i][dimension]) * ratio - boxes[i][axis],
  }));
}

// Resolve free-layout spacing in visual order without changing paint order.
export function selectionSpacing(items: readonly Shape[], direction: 'horizontal' | 'vertical') {
  if (!siblings(items)) return;
  const axis = direction === 'horizontal' ? 'x' : 'y',
    size = axis === 'x' ? 'width' : 'height';
  const ordered = items
    .map((item) => ({ item, box: rotatedBounds(item) }))
    .sort((a, b) => a.box[axis] - b.box[axis] || a.box[size] - b.box[size]);
  const values = ordered
    .slice(1)
    .map(({ box }, i) => box[axis] - ordered[i].box[axis] - ordered[i].box[size]);
  // Rotation can produce a tiny negative residue at a shared edge. Expose one canonical zero.
  const gap = values.every((n) => Math.abs(n - values[0]) < 0.001)
    ? Math.round(values[0] * 100) / 100 || 0
    : undefined;
  const edits = (value: number) => {
    if (!Number.isFinite(value) || value < 0) return [];
    let next = ordered[0].box[axis];
    const result: Shape[] = [];
    for (const { item, box } of ordered) {
      const position = item[axis] + (next - box[axis]);
      if (Math.abs(position) >= 1e8) return [];
      if (Math.abs(item[axis] - position) > 0.000001) result.push({ ...item, [axis]: position });
      next += box[size] + value;
    }
    return result;
  };
  return { gap, edits };
}

// Stable category order and visual bounds keep a repeated clustering action idempotent.
export function clusterNotes(items: readonly Shape[], by: 'color' | 'tag') {
  if (!siblings(items) || items.some((s) => s.kind !== 'note' || s.group)) return [];
  const entries = items
    .map((item) => ({ item, box: rotatedBounds(item) }))
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  const groups = new Map<string, typeof entries>();
  for (const row of entries) {
    const s = row.item;
    const key =
      by === 'color'
        ? s.fill.toLowerCase()
        : (s.text.match(/(?:^|\s)#([\p{L}\p{M}\p{N}_-]+)/u)?.[1] ?? '').normalize().toLowerCase();
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  if (groups.size < 2) return [];
  const edits: Shape[] = [];
  let left = Math.min(...entries.map((row) => row.box.x));
  const top = entries[0].box.y;
  for (const [, group] of [...groups].sort(([a], [b]) => (a === b ? 0 : !a ? 1 : !b ? -1 : a < b ? -1 : 1))) {
    let nextY = top,
      width = 0;
    for (const { item, box } of group) {
      const x = item.x + (left - box.x),
        y = item.y + (nextY - box.y);
      if (Math.abs(x) >= 1e8 || Math.abs(y) >= 1e8) return [];
      if (Math.abs(x - item.x) > 1e-6 || Math.abs(y - item.y) > 1e-6) edits.push({ ...item, x, y });
      nextY += box.height + 24;
      width = Math.max(width, box.width);
    }
    left += width + 72;
  }
  return edits;
}

/** Detect a row or column with a common cross section and equal clear gaps.
 * Coordinates are local to the shared parent, as in selectionSpacing. */
export function linearSpacing(items: readonly Shape[]) {
  if (
    !siblings(items) ||
    items.some(
      (s) => s.hidden || s.group || s.storySlot || s.layoutLink || s.kind === 'topic' || s.kind === 'frame',
    )
  )
    return;
  const boxes = items.map(rotatedBounds);
  for (const direction of ['horizontal', 'vertical'] as const) {
    const horizontal = direction === 'horizontal';
    const axis = horizontal ? 'x' : 'y',
      size = horizontal ? 'width' : 'height';
    const across = horizontal ? 'y' : 'x',
      span = horizontal ? 'height' : 'width';
    let lo = -Infinity,
      hi = Infinity,
      first = boxes[0];
    for (const box of boxes) {
      lo = Math.max(lo, box[across]);
      hi = Math.min(hi, box[across] + box[span]);
      if (box[axis] < first[axis]) first = box;
    }
    if (lo >= hi) continue;
    const spacing = selectionSpacing(items, direction)!;
    if (spacing.gap === undefined || spacing.gap < 0) continue;
    return { direction, gap: spacing.gap, edge: first[axis] + first[size], edits: spacing.edits };
  }
}
