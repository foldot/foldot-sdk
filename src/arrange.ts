type Box = { id: string; x: number; y: number; width: number; height: number };
export type Arrangement = 'horizontal' | 'vertical' | 'grid' | 'width' | 'height';

// Work in drawing coordinates. Never change paint order, element IDs or bindings.
export function arrangeBoxes(items: readonly Box[], mode: Arrangement, columns: number, spacing: number) {
  const result = new Map<string, Box>();
  if (
    items.length < 2 ||
    items.some((item) => ![item.x, item.y, item.width, item.height].every(Number.isFinite))
  )
    return result;
  if (mode === 'width' || mode === 'height') {
    const reference = items[0][mode];
    if (reference <= 0 || items.some((item) => Math.min(item.width, item.height) <= 0)) return result;
    for (const item of items) {
      const scale = reference / item[mode];
      result.set(item.id, { ...item, width: item.width * scale, height: item.height * scale });
    }
  } else if (mode === 'grid') {
    const count = Math.max(
      1,
      Math.min(items.length, Math.floor(columns) || Math.ceil(Math.sqrt(items.length))),
    );
    const gap = Math.max(0, Number.isFinite(spacing) ? spacing : 0);
    const order = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
    const left = Math.min(...items.map((item) => item.x));
    let y = order[0].y;
    for (let i = 0; i < order.length; i += count) {
      const row = order.slice(i, i + count).sort((a, b) => a.x - b.x);
      let x = left;
      for (const item of row) {
        result.set(item.id, { ...item, x, y });
        x += item.width + gap;
      }
      y += Math.max(...row.map((item) => item.height)) + gap;
    }
  } else if (items.length >= 3) {
    const axis = mode === 'horizontal' ? 'x' : 'y';
    const size = mode === 'horizontal' ? 'width' : 'height';
    const order = [...items].sort((a, b) => a[axis] - b[axis]);
    const last = order[order.length - 1];
    const start = order[0][axis];
    const gap =
      (last[axis] + last[size] - start - order.reduce((sum, item) => sum + item[size], 0)) /
      (order.length - 1);
    // An overlapping selection cannot be distributed without moving the endpoints.
    if (gap < 0) return result;
    let next = start + order[0][size] + gap;
    for (const item of order.slice(1, -1)) {
      result.set(item.id, { ...item, [axis]: next });
      next += item[size] + gap;
    }
  }
  return result;
}

export function noteLines(text?: string) {
  const lines =
    text
      ?.split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean) ?? [];
  return lines.length >= 2 &&
    lines.length <= 500 &&
    lines.every((line) => !line.includes('\t') && line.length <= 256)
    ? lines
    : [];
}
