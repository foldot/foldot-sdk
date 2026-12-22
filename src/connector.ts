import { isPolygon, polygonPoints } from './geometry';
import { rotatedBounds } from './viewport';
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

export function svgArrowTip(id = 'arrow', color = linkColor, both = false) {
  const attributes = Object.entries(both ? { ...arrowTip, orient: 'auto-start-reverse' } : arrowTip)
    .map(([k, v]) => k + '="' + v + '"')
    .join(' ');
  return `<marker id="${id}" ${attributes}><path d="${tipPath}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></marker>`;
}

type Ends = { x: number; y: number; tx: number; ty: number; vertical?: boolean; below?: number };
export type Ports = { start?: number; end?: number; bend?: number };

// Intersect a horizontal or vertical scan line with the painted outline.
// Work in a basis with u pointing out of the shape, v along the edge.
export function edgePoint(s: Shape, vertical: boolean, sign: number, offset = 0) {
  const w = s.width / 2,
    h = s.height / 2;
  const cx = s.x + w,
    cy = s.y + h;
  if (!w || !h) return { x: cx, y: cy };
  const cos = Math.cos(s.angle),
    sin = Math.sin(s.angle);
  const ux = sign * (vertical ? sin : cos),
    uy = sign * (vertical ? cos : -sin);
  const vx = vertical ? cos : sin,
    vy = vertical ? -sin : cos;
  const clamp = (span: number) => Math.max(-span * 0.65, Math.min(span * 0.65, offset));
  let v = clamp(Math.abs(vx) * w + Math.abs(vy) * h);
  let u = -Infinity;
  if (s.kind === 'ellipse') {
    const span = Math.hypot(w * vx, h * vy);
    v = clamp(span);
    const center = ((w * w * ux * vx + h * h * uy * vy) * v) / (span * span);
    u = center + ((w * h) / span) * Math.sqrt(1 - (v / span) ** 2);
  } else if (isPolygon(s.kind)) {
    const points = polygonPoints(s).map(([x, y]) => [
      (x - w) * ux + (y - h) * uy,
      (x - w) * vx + (y - h) * vy,
    ]);
    const across = points.map((p) => p[1]);
    v = clamp(Math.min(Math.max(...across), -Math.min(...across)));
    // A concave outline may cross the same line several times. Take the outside hit.
    for (let i = 0; i < points.length; i++) {
      const [a, b] = points[i],
        [c, d] = points[(i + 1) % points.length];
      if (b > v === d > v) continue;
      u = Math.max(u, a + ((c - a) * (v - b)) / (d - b));
    }
  } else {
    const radius =
      s.radius ??
      (s.kind === 'button' ? 12 : s.kind === 'note' ? 0 : s.outline ? Math.min(32, w / 2, h / 2) : 7);
    const r = Math.min(w, h, radius);
    // Test the two facing sides, then any rounded corner crossing the line.
    if (ux) {
      const t = (Math.sign(ux) * w - v * vx) / ux;
      if (Math.abs(t * uy + v * vy) <= h - r) u = t;
    }
    if (uy) {
      const t = (Math.sign(uy) * h - v * vy) / uy;
      if (Math.abs(t * ux + v * vx) <= w - r) u = Math.max(t, u);
    }
    if (!Number.isFinite(u)) {
      for (const x of [r - w, w - r])
        for (const y of [r - h, h - r]) {
          const d = v - x * vx - y * vy;
          if (Math.abs(d) <= r) u = Math.max(u, x * ux + y * uy + Math.sqrt(r * r - d * d));
        }
    }
  }
  if (!Number.isFinite(u)) u = 0;
  return { x: cx + (vertical ? v : sign * u), y: cy + (vertical ? sign * u : v) };
}

function direction(a: Shape, b: Shape, ids: ReadonlyMap<string, Shape>, diagram = false) {
  const frame = !diagram && a.parent && ids.get(a.parent);
  if (frame && b.kind === 'frame' && b.x < frame.x)
    return { vertical: true, sign: 1, below: Math.max(frame.y + frame.height, b.y + b.height) + 46 };
  const dx = b.x + b.width / 2 - a.x - a.width / 2,
    dy = b.y + b.height / 2 - a.y - a.height / 2;
  const first = rotatedBounds(a),
    last = rotatedBounds(b);
  const gapX = Math.abs(dx) - (first.width + last.width) / 2;
  const gapY = Math.abs(dy) - (first.height + last.height) / 2;
  const neighbors =
    frame &&
    b.kind === 'frame' &&
    b.x >= frame.x + frame.width &&
    frame.y < b.y + b.height &&
    b.y < frame.y + frame.height;
  const vertical = !neighbors && gapY > gapX;
  return { vertical, sign: (vertical ? dy : dx) >= 0 ? 1 : -1 };
}
export function connectionEnds(
  a: Shape,
  b: Shape,
  ids: ReadonlyMap<string, Shape>,
  ports: Ports = {},
  diagram = false,
): Ends {
  const { vertical, sign, below } = direction(a, b, ids, diagram);
  const start = edgePoint(a, vertical, sign, ports.start);
  const end = edgePoint(b, vertical, below === undefined ? -sign : 1, ports.end);
  return { ...start, tx: end.x, ty: end.y, vertical, below };
}

// Rank both ends of a diagram wire together, including opposite directions.
// Prototype hotspots keep their single outgoing port.
export function inletOffsets(
  links: readonly { id: string; from?: string; to?: string; kind?: Shape['kind']; hidden?: boolean }[],
  ids: ReadonlyMap<string, Shape>,
  shown: (s: Shape) => boolean = () => true,
) {
  type Port = { id: string; side: 'start' | 'end'; position: number; peer: string };
  const groups = new Map<string, { space: number; ports: Port[] }>();
  const offsets = new Map<string, Ports>();
  for (const link of links) {
    const a = link.from && ids.get(link.from),
      b = link.to && ids.get(link.to);
    if (link.hidden || !a || !b || !shown(a) || !shown(b)) continue;
    const { vertical, sign, below } = direction(a, b, ids, link.kind === 'wire');
    function add(s: Shape, peer: Shape, side: Port['side'], facing: number) {
      const key = s.id + (vertical ? ':v' : ':h') + facing;
      if (!groups.has(key)) {
        const bounds = rotatedBounds(s);
        const span = vertical ? bounds.width : bounds.height;
        groups.set(key, { space: Math.max(0, Math.min(span * 0.65, span - 12)), ports: [] });
      }
      const position = vertical ? peer.x + peer.width / 2 : peer.y + peer.height / 2;
      groups.get(key)!.ports.push({ id: link.id, side, position, peer: peer.id });
    }
    if (link.kind === 'wire') add(a, b, 'start', sign);
    add(b, a, 'end', below === undefined ? -sign : 1);
  }
  for (const { space, ports } of groups.values()) {
    if (ports.length < 2) continue;
    const gap = Math.min(32, space / (ports.length - 1));
    ports.sort((a, b) => a.position - b.position || (a.peer < b.peer ? -1 : a.peer > b.peer ? 1 : 0));
    for (let i = 0; i < ports.length;) {
      let j = i + 1;
      while (j < ports.length && ports[j].peer === ports[i].peer) j++;
      for (let k = i; k < j; k++) {
        const { id, side } = ports[k];
        const at = offsets.get(id) ?? {};
        at[side] = (k - (ports.length - 1) / 2) * gap;
        if (j - i > 1) at.bend = (k - (i + j - 1) / 2) * 24;
        offsets.set(id, at);
      }
      i = j;
    }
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
export function connectorPath(ends: Ends, routing: Shape['routing'] = 'curve', bend = 0) {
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
  if (bend) {
    // Split the automatic cubic at t=.5 and shift the join and its handles
    // together. The tip keeps its tangent, even on a very short connector.
    const mx = (x + tx) / 2 + (vertical ? bend : 0),
      my = (y + ty) / 2 + (vertical ? 0 : bend);
    const dx = (tx - x - (vertical ? 0 : k)) / 4,
      dy = (ty - y - (vertical ? k : 0)) / 4;
    const hx = vertical ? 0 : k / 2,
      hy = vertical ? k / 2 : 0;
    return `M ${x} ${y} C ${x + hx} ${y + hy} ${mx - dx} ${my - dy} ${mx} ${my} C ${mx + dx} ${my + dy} ${tx - hx} ${ty - hy} ${tx} ${ty}`;
  }
  return vertical
    ? `M ${x} ${y} C ${x} ${y + k} ${tx} ${ty - k} ${tx} ${ty}`
    : `M ${x} ${y} C ${x + k} ${y} ${tx - k} ${ty} ${tx} ${ty}`;
}
export function connector(a: Shape, b: Shape, ids: ReadonlyMap<string, Shape>, routing?: Shape['routing']) {
  return connectorPath(connectionEnds(a, b, ids), routing);
}

export function wirePath(w: Shape, a: Shape, b: Shape, ids: ReadonlyMap<string, Shape>, ports?: Ports) {
  const ends = connectionEnds(a, b, ids, ports, true);
  const bend = (w.routing ?? 'curve') === 'curve' ? (w.bend ?? ports?.bend ?? 0) : 0;
  return routeWire(ends, w.routing, bend);
}
export function routeWire(ends: Ends, routing: Shape['routing'], bend: number) {
  const { x, y, tx, ty, vertical } = ends;
  const mx = (x + tx) / 2 + (vertical ? bend : 0),
    my = (y + ty) / 2 + (vertical ? 0 : bend);
  return { ...ends, mx, my, bend, d: connectorPath(ends, routing, bend) };
}

/** Layout visible diagram wires against projected nodes on one page. Pass wires in paint order. */
export function diagramPaths(
  wires: readonly Shape[],
  ids: ReadonlyMap<string, Shape>,
  shown: (s: Shape) => boolean = () => true,
) {
  const offsets = inletOffsets(wires, ids, shown);
  const paths = new Map<string, ReturnType<typeof wirePath>>();
  for (const w of wires) {
    const a = ids.get(w.from!),
      b = ids.get(w.to!);
    if (w.kind === 'wire' && !w.hidden && a && b && shown(a) && shown(b))
      paths.set(w.id, wirePath(w, a, b, ids, offsets.get(w.id)));
  }
  return paths;
}

// Bound both middle handles, as well as the join, on the displaced axis.
export function bendBounds(paths: ReturnType<typeof diagramPaths>) {
  const bounds = [];
  for (const p of paths.values()) {
    if (!p.bend) continue;
    const dx = p.vertical ? Math.abs(p.tx - p.x) / 4 : 0,
      dy = p.vertical ? 0 : Math.abs(p.ty - p.y) / 4;
    bounds.push({ x: p.mx - dx, y: p.my - dy, width: dx * 2, height: dy * 2 });
  }
  return bounds;
}

// Center a dash on each endpoint so a dashed arrow never floats in a gap.
export function dashLength({ x, y, tx, ty, below }: Ends) {
  const length = below !== undefined ? Math.abs(tx - x) + 2 * below - y - ty : Math.hypot(tx - x, ty - y);
  return 12 * Math.max(1, Math.round(length / 12));
}

// Dash runs use stroke-width units. Center a painted run on the start and
// choose a whole number of periods so each tip meets a painted endpoint.
export const patterns = {
  solid: [],
  dotted: [0.08, 2.4],
  'short-dash': [2, 2.5],
  dashed: [4, 3],
  'long-dash': [8, 4],
  'dash-dot': [5, 2.5, 0.08, 2.5],
};
export function wirePaint(s: Shape, path: ReturnType<typeof wirePath>, zoom = 1, selected = false) {
  const { x, y, mx, my, tx, ty } = path;
  const stroke =
    s.stroke && /^#[0-9a-f]{6}$/i.test(s.stroke) ? s.stroke : selected ? selectedLinkColor : linkColor;
  const strokeWidth = ((s.weight ?? 2) + (selected ? 0.5 : 0)) / zoom;
  const pattern = patterns[s.dash ?? 'solid'].map((n) => n * strokeWidth);
  const period = pattern.reduce((a, b) => a + b, 0);
  const length =
    s.routing === 'elbow'
      ? Math.abs(tx - x) + Math.abs(ty - y)
      : Math.hypot(mx - x, my - y) + Math.hypot(tx - mx, ty - my);
  return {
    stroke,
    strokeWidth,
    ...(period
      ? {
          strokeDasharray: pattern.join(' '),
          strokeDashoffset: pattern[0] / 2,
          pathLength: period * Math.max(1, Math.round(length / period)),
        }
      : {}),
  };
}
