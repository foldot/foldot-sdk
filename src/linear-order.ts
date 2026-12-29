import { rotatedBounds } from './viewport';
import type { Shape } from './contract';

/**
 * Order siblings in a horizontal or vertical band. Gaps belong to positions.
 * Only the visual coordinates of the affected interval change. The caller
 * checks parent layout and permissions, then commits the edits in one batch.
 */
export function linearOrder(items: readonly Shape[]) {
  if (!canOrder(items)) return;
  const rows = items.map((item) => ({ item, box: rotatedBounds(item) }));
  for (const direction of ['horizontal', 'vertical'] as const) {
    const horizontal = direction === 'horizontal';
    const axis = horizontal ? 'x' : 'y',
      size = horizontal ? 'width' : 'height';
    const across = horizontal ? 'y' : 'x',
      span = horizontal ? 'height' : 'width';
    let lo = -Infinity,
      hi = Infinity;
    for (const { box } of rows) {
      lo = Math.max(lo, box[across]);
      hi = Math.min(hi, box[across] + box[span]);
    }
    if (lo >= hi) continue;
    rows.sort((a, b) => a.box[axis] - b.box[axis]);
    const gaps = rows.slice(1).map(({ box }, i) => box[axis] - rows[i].box[axis] - rows[i].box[size]);
    if (gaps.some((g) => g < -1e-6)) continue;
    const ids = rows.map(({ item }) => item.id);
    const index = new Map(ids.map((id, i) => [id, i]));
    // Hit the original centers, including when a large card crosses small ones.
    // Preview positions move during the drag and would cause oscillation.
    const centers = rows.map(({ box }) => box[axis] + box[size] / 2);
    function destination(id: string, delta: number) {
      const from = index.get(id);
      if (from === undefined || !Number.isFinite(delta)) return -1;
      const at = centers[from] + delta;
      let low = 0,
        high = centers.length - 1;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (at < (centers[mid] + centers[mid + 1]) / 2) high = mid;
        else low = mid + 1;
      }
      return low;
    }
    function move(id: string, to: number) {
      const from = index.get(id);
      if (from === undefined || !Number.isInteger(to) || to < 0 || to >= rows.length || from === to)
        return [];
      const start = Math.min(from, to),
        end = Math.max(from, to);
      const sequence = rows.slice(start, end + 1);
      const [card] = sequence.splice(from - start, 1);
      sequence.splice(to - start, 0, card);
      let pos = rows[start].box[axis];
      const changes: Shape[] = [];
      for (const [offset, { item, box }] of sequence.entries()) {
        const n = item[axis] + (pos - box[axis]);
        if (!Number.isFinite(n) || Math.abs(n) >= 1e8) return [];
        changes.push({ ...item, [axis]: n });
        pos += box[size] + (gaps[start + offset] ?? 0);
      }
      return changes;
    }
    return { direction, ids, move, destination };
  }
}

/** Shared guard for spatial ordering. Parent permissions are checked by the host. */
export function canOrder(items: readonly Shape[]) {
  if (items.length < 2 || new Set(items.map((s) => s.id)).size !== items.length) return false;
  const first = items[0];
  return items.every(
    (s) =>
      s.parent === first.parent &&
      (s.page ?? 'first') === (first.page ?? 'first') &&
      !s.locked &&
      !s.hidden &&
      !s.group &&
      !s.layoutLink &&
      !s.storySlot &&
      !['topic', 'frame', 'wire', 'comment'].includes(s.kind),
  );
}
