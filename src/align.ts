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
  const gap = values.every((n) => Math.abs(n - values[0]) < 0.001)
    ? Math.round(values[0] * 100) / 100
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
