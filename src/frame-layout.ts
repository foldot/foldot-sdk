import type { Shape } from './contract';

// Compute primary and cross-axis coordinates in frame space. The persisted
// child geometry remains available when users switch back to free layout.
export function frameLayout(frame: Shape, children: readonly Shape[]) {
  const vertical = frame.layout === 'vertical',
    wrap = frame.layout === 'grid';
  const pad = frame.padding ?? 16,
    gap = frame.gap ?? 12;
  const available = (vertical ? frame.height : frame.width) - 2 * pad;
  const across = (vertical ? frame.width : frame.height) - 2 * pad;
  const rows: { items: Shape[]; extent: number; cross: number }[] = [];
  for (const item of children.slice().sort((a, b) => a.z - b.z)) {
    if (item.hidden) continue;
    const main = vertical ? item.height : item.width;
    const cross = vertical ? item.width : item.height;
    let row = rows.at(-1);
    if (!row || (wrap && row.extent + gap + main > available)) {
      row = { items: [], extent: 0, cross: 0 };
      rows.push(row);
    }
    row.extent += main + (row.items.length ? gap : 0);
    row.cross = Math.max(row.cross, cross);
    row.items.push(item);
  }
  const placed = new Map<string, Shape>();
  let secondary = pad;
  for (const row of rows) {
    const space = Math.max(0, available - row.extent);
    const distance =
      frame.distribute === 'between' && row.items.length > 1 ? gap + space / (row.items.length - 1) : gap;
    let primary = pad + (frame.distribute === 'center' ? space / 2 : frame.distribute === 'end' ? space : 0);
    for (const s of row.items) {
      const room = wrap ? row.cross : across;
      const spare = Math.max(0, room - (vertical ? s.width : s.height));
      const other =
        secondary + (frame.crossAlign === 'center' ? spare / 2 : frame.crossAlign === 'end' ? spare : 0);
      const stretch =
        frame.crossAlign === 'stretch' && room > 0 && !['line', 'arrow', 'path', 'image'].includes(s.kind);
      const width = stretch && vertical ? room : s.width,
        height = stretch && !vertical ? room : s.height;
      placed.set(s.id, {
        ...s,
        x: frame.x + (vertical ? other : primary),
        y: frame.y + (vertical ? primary : other),
        width,
        height,
      });
      primary += (vertical ? s.height : s.width) + distance;
    }
    secondary += row.cross + gap;
  }
  const mainSize = Math.max(1, 2 * pad + rows.reduce((n, r) => Math.max(n, r.extent), 0));
  const crossSize = Math.max(1, secondary + pad - (rows.length ? gap : 0));
  return { placed, width: vertical ? crossSize : mainSize, height: vertical ? mainSize : crossSize };
}

// Use the closest projected slot, retaining local coordinates for free layout.
export function reorderFrame(frame: Shape, children: Shape[], id: string, point: { x: number; y: number }) {
  const slots = children.filter((s) => !s.hidden && s.parent === frame.id);
  const index = slots.findIndex((s) => s.id === id);
  if (index < 0 || !frame.layout || frame.layout === 'free' || frame.locked || slots[index].locked) return [];
  const { placed } = frameLayout(frame, slots);
  let best = Infinity,
    target = index;
  slots.forEach((s, i) => {
    const p = placed.get(s.id)!;
    const distance = Math.hypot(
      frame.layout === 'vertical' ? 0 : p.x + p.width / 2 - point.x,
      frame.layout === 'horizontal' ? 0 : p.y + p.height / 2 - point.y,
    );
    if (distance < best) {
      best = distance;
      target = i;
    }
  });
  if (target === index) return [];
  const reordered = [...slots];
  reordered.splice(target, 0, ...reordered.splice(index, 1));
  const distinct = slots.every((s, i) => !i || slots[i - 1].z < s.z);
  return reordered
    .map((s, i) => ({ ...s, z: distinct ? slots[i].z : i }))
    .filter((s, i) => s.z !== reordered[i].z);
}
