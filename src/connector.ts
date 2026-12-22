import type { Shape } from './contract';

// A round, open tip. Its vertex sits exactly on the shaft endpoint and both
// strokes have the same weight. One marker unit equals half a stroke width.
export const linkColor = '#6358db';
export const selectedLinkColor = '#295be0';
export const arrowTip = {
  markerWidth: 6,
  markerHeight: 6,
  viewBox: '0 0 12 12',
  refX: 10,
  refY: 6,
  orient: 'auto',
};
export const tipPath = 'M 3 1.5 L 10 6 L 3 10.5';

export function svgArrowTip() {
  const attributes = Object.entries(arrowTip)
    .map(([k, v]) => k + '="' + v + '"')
    .join(' ');
  return `<marker id="arrow" ${attributes}><path d="${tipPath}" fill="none" stroke="${linkColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></marker>`;
}

type Ends = { x: number; y: number; tx: number; ty: number; vertical?: boolean; below?: number };
export function connectionEnds(a: Shape, b: Shape, ids: ReadonlyMap<string, Shape>, offset = 0): Ends {
  const ax = a.x + a.width / 2,
    ay = a.y + a.height / 2,
    bx = b.x + b.width / 2,
    by = b.y + b.height / 2;
  const frame = a.parent && ids.get(a.parent);
  if (frame && b.kind === 'frame' && b.x < frame.x) {
    return {
      x: ax,
      y: a.y + a.height,
      tx: bx + offset,
      ty: b.y + b.height,
      below: Math.max(frame.y + frame.height, b.y + b.height) + 46,
    };
  }
  // Prefer the side with actual space, including tall screens and wide cards.
  const gapX = Math.abs(bx - ax) - (a.width + b.width) / 2;
  const gapY = Math.abs(by - ay) - (a.height + b.height) / 2;
  // A hotspot in a neighboring screen needs to leave through the side
  // facing the next screen, even if the button sits near the bottom.
  const neighbors =
    frame &&
    b.kind === 'frame' &&
    b.x >= frame.x + frame.width &&
    frame.y < b.y + b.height &&
    b.y < frame.y + frame.height;
  const vertical = !neighbors && gapY > gapX;
  const sign = vertical ? (by >= ay ? 1 : -1) : bx >= ax ? 1 : -1;
  const half = (vertical ? b.width : b.height) / 2;
  const shift = Math.max(-half * 0.65, Math.min(half * 0.65, offset));
  const extent = (vertical ? b.height : b.width) / 2;
  const radius = b.kind === 'ellipse' && half ? extent * Math.sqrt(1 - (shift / half) ** 2) : extent;
  if (vertical)
    return { x: ax, y: ay + (sign * a.height) / 2, tx: bx + shift, ty: by - sign * radius, vertical: true };
  return { x: ax + (sign * a.width) / 2, y: ay, tx: bx - sign * radius, ty: by + shift };
}

// Keep multiple incoming links in source order. Never move an endpoint off
// a polygon's vertex or across a rounded corner.
export function inletOffsets(
  links: readonly { id: string; from?: string; to?: string }[],
  ids: ReadonlyMap<string, Shape>,
  shown: (s: Shape) => boolean = () => true,
) {
  const groups = new Map<string, { id: string; position: number; space: number }[]>();
  const offsets = new Map<string, number>();
  for (const link of links) {
    const a = link.from && ids.get(link.from),
      b = link.to && ids.get(link.to);
    if (
      !a ||
      !b ||
      !shown(a) ||
      !shown(b) ||
      !['rect', 'frame', 'button', 'ellipse', 'note', 'embed', 'table', 'image'].includes(b.kind)
    )
      continue;
    const ends = connectionEnds(a, b, ids);
    const horizontalEdge = ends.vertical || ends.below !== undefined;
    const key =
      b.id +
      ':' +
      (horizontalEdge ? (ends.ty === b.y ? 'top' : 'bottom') : ends.tx === b.x ? 'left' : 'right');
    const span = horizontalEdge ? b.width : b.height;
    const corner = b.kind === 'ellipse' ? 0 : Math.min(b.radius ?? 8, b.width / 2, b.height / 2);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push({
      id: link.id,
      position: horizontalEdge ? ends.x : ends.y,
      space: Math.max(0, span - 2 * corner - 12),
    });
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const middle = (group.length - 1) / 2;
    const gap = Math.min(32, group[0].space / (group.length - 1));
    group.sort((a, b) => a.position - b.position).forEach(({ id }, i) => offsets.set(id, (i - middle) * gap));
  }
  return offsets;
}

export function aroundRow(x: number, y: number, tx: number, ty: number, below: number) {
  const turn =
    Math.sign(tx - x) * Math.min(Math.abs(tx - x) / 4, Math.max(12, (below - Math.max(y, ty)) * 1.4));
  const mid = (tx + x) / 2;
  // Both cubics meet with a horizontal tangent. The ends enter the frames vertically.
  return `M ${x} ${y} C ${x} ${below} ${x + turn} ${below} ${mid} ${below} C ${tx - turn} ${below} ${tx} ${below} ${tx} ${ty}`;
}
export function connectorPath(ends: Ends, routing: Shape['routing'] = 'curve') {
  const { x, y, tx, ty, vertical, below } = ends;
  if (routing === 'straight') return `M ${x} ${y} L ${tx} ${ty}`;
  if (routing === 'elbow')
    return vertical
      ? `M ${x} ${y} V ${(y + ty) / 2} H ${tx} V ${ty}`
      : `M ${x} ${y} H ${(x + tx) / 2} V ${ty} H ${tx}`;
  if (below !== undefined) return aroundRow(x, y, tx, ty, below);
  // A fixed minimum handle turns short connections inside out. Scale both
  // handles by the gap, adapting the shoulder for steep approaches.
  const main = vertical ? ty - y : tx - x;
  const across = vertical ? tx - x : ty - y;
  const k = main * (0.43 + 0.19 * Math.min(1, Math.abs(across) / (Math.abs(main) || 1)));
  return vertical
    ? `M ${x} ${y} C ${x} ${y + k} ${tx} ${ty - k} ${tx} ${ty}`
    : `M ${x} ${y} C ${x + k} ${y} ${tx - k} ${ty} ${tx} ${ty}`;
}
export function connector(
  a: Shape,
  b: Shape,
  ids: ReadonlyMap<string, Shape>,
  routing: Shape['routing'] = 'curve',
  offset = 0,
) {
  return connectorPath(connectionEnds(a, b, ids, offset), routing);
}

// Center a dash on each endpoint so a dashed arrow never floats in a gap.
export function dashLength({ x, y, tx, ty, below }: Ends) {
  const length = below !== undefined ? Math.abs(tx - x) + 2 * below - y - ty : Math.hypot(tx - x, ty - y);
  return 12 * Math.max(1, Math.round(length / 12));
}
