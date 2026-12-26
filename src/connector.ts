import { measureTextWidth } from './text-layout';
import { perimeterPoint } from './perimeter';
import { autoRouting, detourFor, obstacleIndex, type Obstacles } from './obstacles';
import { traceWire, type Endpoints as Ends } from './waypoints';
import { isPolygon, polygonPoints } from './geometry';
import { rotatedBounds } from './viewport';
import { connectionSides, type ConnectionPort, type WireTip, type Shape } from './contract';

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

type PaintedTip = Exclude<WireTip, 'none'>;
export const tipPaths: Record<PaintedTip, string> = {
  open: tipPath,
  arrow: 'M 2 1.5 L 10 6 L 2 10.5 Z',
  triangle: 'M 10 1.5 L 2 6 L 10 10.5 Z',
  diamond: 'M 1.5 6 L 5.75 2 L 10 6 L 5.75 10 Z',
  circle: 'M 10 6 A 4 4 0 1 1 2 6 A 4 4 0 1 1 10 6 Z',
  bar: 'M 10 1.5 V 10.5',
};
// Keep the shaft cap inside the tip by using the shaft's radius for the
// outer join. The reference stays on the attachment even for a dashed path.
export function tipPaint(tip: PaintedTip, color: string) {
  return {
    d: tipPaths[tip],
    fill: tip === 'open' || tip === 'bar' ? 'none' : color,
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
}

export function wireEnds(s: Pick<Shape, 'arrowheads' | 'startTip' | 'endTip'>): {
  startTip: WireTip;
  endTip: WireTip;
} {
  return {
    startTip: s.startTip ?? (s.arrowheads === 'both' ? 'open' : 'none'),
    endTip: s.endTip ?? (s.arrowheads === 'none' ? 'none' : 'open'),
  };
}

// A source marker uses auto-start-reverse. Reuse its definition on the
// other end when the tips match, and the shared open arrow when possible.
export function wireMarkers(s: WirePaint, local: string, shared: string) {
  const { startTip, endTip } = wireEnds(s);
  const defs: { id: string; tip: PaintedTip; reverse: boolean }[] = [];
  if (startTip !== 'none') defs.push({ id: local, tip: startTip, reverse: true });
  const start = defs[0]?.id;
  let end: string | undefined;
  if (endTip !== 'none') {
    if (endTip === startTip) end = start;
    else if (endTip === 'open' && !s.stroke) end = shared;
    else {
      end = local + '-end';
      defs.push({ id: end, tip: endTip, reverse: false });
    }
  }
  return { start, end, defs };
}

export function svgArrowTip(id = 'arrow', color = linkColor, reverse = false, tip: PaintedTip = 'open') {
  const attributes = Object.entries(reverse ? { ...arrowTip, orient: 'auto-start-reverse' } : arrowTip)
    .map(([k, v]) => k + '="' + v + '"')
    .join(' ');
  const p = tipPaint(tip, color);
  return `<marker id="${id}" ${attributes}><path d="${p.d}" fill="${p.fill}" stroke="${p.stroke}" stroke-width="${p.strokeWidth}" stroke-linecap="${p.strokeLinecap}" stroke-linejoin="${p.strokeLinejoin}"/></marker>`;
}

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

/** Project a named local side onto the real, rotated outline in page coordinates. */
export function connectionPort<T extends ConnectionPort>(s: Shape, side: T) {
  if (typeof side !== 'string') return { side, ...perimeterPoint(s, side) };
  const vertical = side === 'top' || side === 'bottom',
    sign = side === 'top' || side === 'left' ? -1 : 1;
  const local = edgePoint({ ...s, angle: 0 }, vertical, sign);
  const cx = s.x + s.width / 2,
    cy = s.y + s.height / 2;
  const c = Math.cos(s.angle),
    t = Math.sin(s.angle);
  const normal = { x: (vertical ? -t : c) * sign, y: (vertical ? c : t) * sign };
  return {
    side,
    normal,
    x: cx + (local.x - cx) * c - (local.y - cy) * t,
    y: cy + (local.x - cx) * t + (local.y - cy) * c,
  };
}
export function connectionPorts(s: Shape) {
  return connectionSides.map((side) => connectionPort(s, side));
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
  wire?: Pick<Shape, 'fromPort' | 'toPort'>,
): Ends {
  const { vertical, sign, below } = direction(a, b, ids, diagram);
  const start = edgePoint(a, vertical, sign, ports.start);
  const end = edgePoint(b, vertical, below === undefined ? -sign : 1, ports.end);
  const first = wire?.fromPort && connectionPort(a, wire.fromPort);
  const last = wire?.toPort && connectionPort(b, wire.toPort);
  if (!first && !last) return { ...start, tx: end.x, ty: end.y, vertical, below };
  const n = vertical ? { x: 0, y: sign } : { x: sign, y: 0 };
  return {
    x: first?.x ?? start.x,
    y: first?.y ?? start.y,
    tx: last?.x ?? end.x,
    ty: last?.y ?? end.y,
    vertical,
    outgoing: first?.normal ?? n,
    incoming: last?.normal ?? { x: -n.x, y: -n.y },
  };
}

// Rank both ends of a diagram wire together, including opposite directions.
// Prototype hotspots keep their single outgoing port.
export function inletOffsets(
  links: readonly {
    id: string;
    from?: string;
    to?: string;
    kind?: Shape['kind'];
    hidden?: boolean;
    fromPort?: ConnectionPort;
    toPort?: ConnectionPort;
  }[],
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
    if (link.kind === 'wire' && !link.fromPort) add(a, b, 'start', sign);
    if (!link.toPort) add(b, a, 'end', below === undefined ? -sign : 1);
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
  const { x, y, tx, ty, below } = ends;
  if (routing === 'curve' && below !== undefined) return aroundRow(x, y, tx, ty, below);
  return traceWire(ends, routing, bend).d;
}
export function connector(a: Shape, b: Shape, ids: ReadonlyMap<string, Shape>, routing?: Shape['routing']) {
  return connectorPath(connectionEnds(a, b, ids), routing);
}

export function wirePath(
  w: Shape,
  a: Shape,
  b: Shape,
  ids: ReadonlyMap<string, Shape>,
  ports?: Ports,
  blocks?: Obstacles,
) {
  const ends = connectionEnds(a, b, ids, ports, true, w);
  const auto = autoRouting(w);
  const bend = (w.routing ?? 'curve') === 'curve' ? ((auto ? undefined : w.bend) ?? ports?.bend ?? 0) : 0;
  if ((auto && blocks) || (ends.outgoing && w.routing !== 'straight' && !w.waypoints?.length && !bend)) {
    const direct = traceWire(ends, w.routing, bend, undefined, w.labelPercent, true);
    const turns = detourFor(w, a, b, ends, direct.samples!, ids, auto && blocks ? blocks : () => []);
    return traceWire(ends, w.routing, turns ? 0 : bend, undefined, w.labelPercent, false, turns);
  }
  return routeWire(ends, w.routing, bend, auto ? undefined : w.waypoints, w.labelPercent);
}
export function routeWire(
  ends: Ends,
  routing: Shape['routing'],
  bend: number,
  waypoints?: Shape['waypoints'],
  labelPercent?: number,
) {
  return traceWire(
    ends,
    routing,
    waypoints?.length || routing === 'elbow' || routing === 'straight' ? 0 : bend,
    waypoints,
    labelPercent,
  );
}

/** Layout visible diagram wires against projected nodes on one page. Pass wires in paint order. */
export function diagramPaths(
  wires: readonly Shape[],
  ids: ReadonlyMap<string, Shape>,
  shown: (s: Shape) => boolean = () => true,
) {
  const offsets = inletOffsets(wires, ids, shown);
  const blocks = wires.some(autoRouting) ? obstacleIndex(ids.values(), shown) : undefined;
  const paths = new Map<string, ReturnType<typeof wirePath>>();
  for (const w of wires) {
    const a = ids.get(w.from!),
      b = ids.get(w.to!);
    if (w.kind === 'wire' && !w.hidden && a && b && shown(a) && shown(b))
      paths.set(w.id, wirePath(w, a, b, ids, offsets.get(w.id), blocks));
  }
  return paths;
}

// Connector labels are horizontal, even on steep curves. Use document
// units, including the white stroke around the 14 px text.
export function wireCaptionSize() {
  const measure = measureTextWidth(14, 'system-ui, sans-serif', 400, 0);
  return (text: string) => ({ rx: Math.ceil(measure(text) / 2) + 6, ry: 13 });
}

export function captionBounds(paths: ReturnType<typeof diagramPaths>, wires: readonly Shape[]) {
  const boxes = [];
  const size = wireCaptionSize();
  for (const w of wires) {
    if (!w.text.trim()) continue;
    const p = paths.get(w.id);
    if (!p) continue;
    const { rx, ry } = size(w.text);
    boxes.push({ x: p.mx - rx, y: p.my - ry, width: 2 * rx, height: 2 * ry });
  }
  return boxes;
}

export function diagramBounds(paths: ReturnType<typeof diagramPaths>, wires: readonly Shape[]) {
  return [...bendBounds(paths), ...captionBounds(paths, wires)];
}

// Bound both middle handles, as well as the join, on the displaced axis.
export function bendBounds(paths: ReturnType<typeof diagramPaths>) {
  const bounds = [];
  for (const p of paths.values()) {
    if (p.bounds) {
      bounds.push(p.bounds);
      continue;
    }
    if (!p.bend) continue;
    const dx = p.vertical ? Math.abs(p.tx - p.x) / 4 : 0,
      dy = p.vertical ? 0 : Math.abs(p.ty - p.y) / 4;
    bounds.push({ x: p.grips[0].x - dx, y: p.grips[0].y - dy, width: dx * 2, height: dy * 2 });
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
export type WirePaint = Pick<Shape, 'stroke' | 'weight' | 'dash' | 'arrowheads' | 'startTip' | 'endTip'>;
export function wireWidth(s: WirePaint, length: number, zoom: number, selected = false) {
  const requested = ((s.weight ?? 2) + (selected ? 0.5 : 0)) / zoom;
  // A marker spans at most six stroke widths. Keep short links readable
  // when zooming out, without changing their stored weight.
  const { startTip, endTip } = wireEnds(s);
  const count = Number(startTip !== 'none') + Number(endTip !== 'none');
  return count && length > 0 ? Math.min(requested, length / (arrowTip.markerWidth * count)) : requested;
}
export function wirePaint(s: WirePaint, path: ReturnType<typeof wirePath>, zoom = 1, selected = false) {
  const { length } = path;
  const stroke =
    s.stroke && /^#[0-9a-f]{6}$/i.test(s.stroke) ? s.stroke : selected ? selectedLinkColor : linkColor;
  const strokeWidth = wireWidth(s, length, zoom, selected);
  const { startTip, endTip } = wireEnds(s);
  return { stroke, strokeWidth, ...wireDashes(s.dash, strokeWidth, length, startTip, endTip) };
}

// Distances in stroke widths from the attachment to the back of each marker.
// Center the first and last painted runs here. Centering on a filled tip's
// point can hide the entire run under the marker, leaving it detached.
const inset: Record<WireTip, number> = {
  none: 0,
  open: 0,
  bar: 0.5,
  circle: 4.5,
  diamond: 4.75,
  arrow: 4.5,
  triangle: 4.5,
};
export function wireDashes(
  dash: Shape['dash'],
  weight: number,
  length: number,
  start: WireTip,
  end: WireTip,
) {
  const pattern = patterns[dash ?? 'solid'].map((n) => n * weight);
  const period = pattern.reduce((a, b) => a + b, 0);
  if (!period || !length) return {};
  const head = inset[start] * weight;
  const span = length - head - inset[end] * weight;
  if (span <= 0) return {};
  const runs = Math.max(1, Math.round(span / period));
  const pathLength = period * runs * (length / span);
  return {
    strokeDasharray: pattern.join(' '),
    strokeDashoffset: pattern[0] / 2 - head * (pathLength / length),
    pathLength,
  };
}
