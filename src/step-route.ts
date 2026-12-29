import { connectionEnds, inletOffsets, wirePath } from './connector';
import type { Shape } from './contract';
import { isPolygon, polygonPoints } from './geometry';
import { autoRouting } from './obstacles';
import { nearestWirePoint, traceWire, wireOffset, type Point } from './waypoints';

export type RoutePointMode = 'keep' | 'reset';
export type RoutePointReview = {
  mode: RoutePointMode;
  total: number;
  /** Points inside a new endpoint or the moved card are absorbed by the shape. */
  covered: number;
};
type World = ReadonlyMap<string, Shape>;
type Offsets = ReturnType<typeof inletOffsets>;
type Stop = { point: Point; percent: number };
export const hasRoutePoints = (w: Shape) => !!(w.waypoints?.length || w.bend);

// Read the path before changing either endpoint. A dragged Bézier midpoint
// is a point on the curve, not a control handle or necessarily 50% of its length.
function stops(w: Shape, world: World, offsets: Offsets): Stop[] {
  if (!hasRoutePoints(w)) return [];
  const path = wirePath(w, world.get(w.from!)!, world.get(w.to!)!, world, offsets.get(w.id));
  if (w.waypoints?.length) {
    const measured = traceWire(path, w.routing, path.bend, w.waypoints, undefined, true);
    return measured.points.map((point, i) => ({ point, percent: measured.pointPercents![i] }));
  }
  const point = path.grips[0];
  return [{ point, percent: nearestWirePoint(w, path, point)?.percent ?? 50 }];
}
function inside(p: Point, s: Shape) {
  const dx = p.x - s.x - s.width / 2,
    dy = p.y - s.y - s.height / 2;
  const cos = Math.cos(s.angle),
    sin = Math.sin(s.angle);
  const x = dx * cos + dy * sin,
    y = dy * cos - dx * sin;
  const w = s.width / 2,
    h = s.height / 2;
  if (Math.abs(x) > w || Math.abs(y) > h) return false;
  if (s.kind === 'ellipse') return (x / w) ** 2 + (y / h) ** 2 <= 1;
  if (isPolygon(s.kind)) {
    const corners = polygonPoints(s);
    let hit = false;
    for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
      const [xi, yi] = corners[i],
        [xj, yj] = corners[j];
      if (yi > y + h !== yj > y + h && x + w < xi + ((xj - xi) * (y + h - yi)) / (yj - yi)) hit = !hit;
    }
    return hit;
  }
  return true;
}

type Split = { line: Shape; cut: number; incoming: Shape; outgoing: Shape };
type Input = {
  mode?: RoutePointMode;
  before: World;
  after: World;
  wires: Shape[];
  offsets: Offsets;
  first: Shape;
  last: Shape;
  joined: Shape;
  split?: Split;
};
type Review = { points?: RoutePointReview; reason?: string };

/** Only write to newly proposed wires. Rebase page positions using final
 * port ranks, including unrelated parallel lines. Never mutate the originals. */
export function transferRoutePoints({
  mode,
  before,
  after,
  wires,
  offsets,
  first,
  last,
  joined,
  split,
}: Input): Review {
  const originals = split ? [first, last, split.line] : [first, last];
  const total = originals.reduce((sum, w) => sum + (w.waypoints?.length ?? 0) + (w.bend ? 1 : 0), 0);
  if (!total) return {};
  // Existing SDK clients must opt in before a formerly blocked edit can succeed.
  if (mode !== 'keep' && mode !== 'reset')
    return { reason: 'Choose whether to keep or reset manual route points.' };
  const points: RoutePointReview = { mode, total, covered: 0 };
  const updated = split ? [joined, split.incoming, split.outgoing] : [joined];
  for (const edge of updated) {
    delete edge.waypoints;
    delete edge.bend;
  }
  if (mode === 'reset') return { points };
  if (
    originals.some(
      (w) =>
        hasRoutePoints(w) &&
        (autoRouting(w) || (w.bend && (w.waypoints?.length || (w.routing ?? 'curve') !== 'curve'))),
    )
  )
    return {
      points,
      reason: 'Some manual points are hidden by routing settings. Show them first or reset the points.',
    };
  const prior = inletOffsets(wires, before);
  const routes: [Shape, Stop[]][] = [
    [joined, [...stops(first, before, prior), ...stops(last, before, prior)]],
  ];
  if (split) {
    const stopsOnLine = stops(split.line, before, prior);
    routes.push(
      [split.incoming, stopsOnLine.filter((p) => p.percent <= split.cut)],
      [split.outgoing, stopsOnLine.filter((p) => p.percent > split.cut)],
    );
  }
  for (const [edge, original] of routes) {
    if (!original.length) continue;
    const from = after.get(edge.from!)!,
      to = after.get(edge.to!)!;
    const ends = connectionEnds(from, to, after, offsets.get(edge.id), true, edge);
    const via: [number, number][] = [];
    for (const { point } of original) {
      if (
        inside(point, from) ||
        inside(point, to) ||
        (split && inside(point, after.get(split.incoming.to!)!))
      ) {
        points.covered++;
        continue;
      }
      via.push(wireOffset(ends, point));
    }
    if (via.length > 32)
      return {
        points,
        reason: 'The joined line would exceed 32 points. Remove some points first or reset them.',
      };
    if (via.length) {
      edge.waypoints = via;
      delete edge.autoRoute;
    }
  }
  return { points };
}
