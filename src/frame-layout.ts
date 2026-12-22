import type { Shape } from './contract';

export function frameInsets(frame: Shape) {
  const pad = frame.padding ?? 16;
  return frame.insets ?? { top: pad, right: pad, bottom: pad, left: pad };
}

// Keep intrinsic dimensions for Fit content. Layout only changes the projected scene.
export function frameLayout(frame: Shape, children: readonly Shape[]) {
  const vertical = frame.layout === 'vertical',
    wrap = frame.layout === 'grid';
  const { left, right, top, bottom } = frameInsets(frame);
  const start = vertical ? top : left,
    before = vertical ? left : top;
  const mainPadding = vertical ? top + bottom : left + right;
  const crossPadding = vertical ? left + right : top + bottom;
  const gap = frame.gap ?? 12,
    rowGap = frame.rowGap ?? gap;
  const mainAxis = vertical ? 'sizingY' : 'sizingX',
    crossAxis = vertical ? 'sizingX' : 'sizingY';
  const main = vertical ? 'height' : 'width',
    cross = vertical ? 'width' : 'height';
  const available = frame[main] - mainPadding;
  const rows: { items: Shape[]; extent: number; cross: number; flexible: number; fixed: number }[] = [];
  for (const item of children.slice().sort((a, b) => a.z - b.z)) {
    if (item.hidden) continue;
    let row = rows.at(-1);
    if (!row || (wrap && frame.sizingX !== 'hug' && row.extent + gap + item.width > available)) {
      row = { items: [], extent: 0, cross: 0, flexible: 0, fixed: 0 };
      rows.push(row);
    }
    row.extent += item[main] + (row.items.length ? gap : 0);
    row.cross = Math.max(row.cross, item[cross]);
    if (item[mainAxis] === 'fill' && frame[mainAxis] !== 'hug') row.flexible++;
    else row.fixed += item[main];
    row.items.push(item);
  }
  const intrinsic = rows.reduce((n, row) => Math.max(n, row.extent), 0);
  const stacked = rows.reduce((n, row, i) => n + row.cross + (i ? rowGap : 0), 0);
  const across = frame[crossAxis] === 'hug' ? stacked : frame[cross] - crossPadding;
  const placed = new Map<string, Shape>();
  let secondary = before;
  for (const row of rows) {
    const remaining = available - row.fixed - gap * (row.items.length - 1);
    const share = row.flexible ? Math.max(1, remaining / row.flexible) : 0;
    const space = row.flexible || frame[mainAxis] === 'hug' ? 0 : Math.max(0, available - row.extent);
    const distance =
      frame.distribute === 'between' && row.items.length > 1 ? gap + space / (row.items.length - 1) : gap;
    let primary =
      start + (frame.distribute === 'center' ? space / 2 : frame.distribute === 'end' ? space : 0);
    for (const s of row.items) {
      const room = wrap ? row.cross : across;
      const stretch =
        s[crossAxis] === 'fill' ||
        (s[crossAxis] === undefined &&
          frame.crossAlign === 'stretch' &&
          !['line', 'arrow', 'path', 'image'].includes(s.kind));
      const size = share && s[mainAxis] === 'fill' ? share : s[main];
      const breadth = stretch && room > 0 ? room : s[cross];
      const spare = Math.max(0, room - breadth);
      const other =
        secondary + (frame.crossAlign === 'center' ? spare / 2 : frame.crossAlign === 'end' ? spare : 0);
      placed.set(s.id, {
        ...s,
        x: frame.x + (vertical ? other : primary),
        y: frame.y + (vertical ? primary : other),
        width: vertical ? breadth : size,
        height: vertical ? size : breadth,
      });
      primary += size + distance;
    }
    secondary += row.cross + rowGap;
  }
  const mainSize = Math.max(1, mainPadding + intrinsic),
    crossSize = Math.max(1, crossPadding + stacked);
  return { placed, width: vertical ? crossSize : mainSize, height: vertical ? mainSize : crossSize };
}

// Use the closest projected slot, retaining local coordinates for free layout.
export function reorderFrame(
  frame: Shape,
  children: Shape[],
  id: string,
  point: { x: number; y: number },
  projected?: ReadonlyMap<string, Shape>,
) {
  const slots = children.filter((s) => !s.hidden && s.parent === frame.id);
  const index = slots.findIndex((s) => s.id === id);
  if (index < 0 || !frame.layout || frame.layout === 'free' || frame.locked || slots[index].locked) return [];
  const placed = projected ?? frameLayout(frame, slots).placed;
  let best = Infinity,
    target = index;
  slots.forEach((s, i) => {
    const p = placed.get(s.id);
    if (!p) return;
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
