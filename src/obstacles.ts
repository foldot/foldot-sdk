import { ancestors, firstSheet, type Shape } from './contract';
import { rotatedBounds } from './viewport';
import type { Endpoints, Point } from './waypoints';

type Rect = { left: number; right: number; top: number; bottom: number };
type Block = Rect & { shape: Shape };
const intersects = (a: Rect, b: Rect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const sorted = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

export function autoRouting(w: Shape) {
  return w.kind === 'wire' && w.routing !== 'straight' && w.autoRoute === true;
}

// Keep obstacle lookup local even when a page contains many distant objects.
// Sorted right-edge maxima let a backwards scan stop after the last overlap.
export function obstacleIndex(shapes: Iterable<Shape>, shown: (s: Shape) => boolean = () => true) {
  const blocks: Block[] = [];
  for (const s of shapes) {
    if (
      s.hidden ||
      s.opacity === 0 ||
      s.width < 2 ||
      s.height < 2 ||
      ['wire', 'comment', 'line', 'arrow', 'path'].includes(s.kind) ||
      !shown(s)
    )
      continue;
    const r = rotatedBounds(s);
    blocks.push({ shape: s, left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height });
  }
  blocks.sort((a, b) => a.left - b.left);
  const maxRight: number[] = [];
  for (const b of blocks) maxRight.push(Math.max(b.right, maxRight.at(-1) ?? -Infinity));
  return (area: Rect) => {
    let lo = 0,
      hi = blocks.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (blocks[mid].left < area.right) lo = mid + 1;
      else hi = mid;
    }
    const result: Block[] = [];
    for (let i = lo - 1; i >= 0 && maxRight[i] > area.left; i--)
      if (intersects(area, blocks[i])) result.push(blocks[i]);
    return result;
  };
}
export type Obstacles = ReturnType<typeof obstacleIndex>;

function crosses(a: Point, b: Point, r: Rect) {
  let lo = 0,
    hi = 1;
  for (const [x, delta, min, max] of [
    [a.x, b.x - a.x, r.left, r.right],
    [a.y, b.y - a.y, r.top, r.bottom],
  ]) {
    if (!delta) {
      if (x <= min || x >= max) return false;
      continue;
    }
    const i = (min - x) / delta,
      j = (max - x) / delta;
    lo = Math.max(lo, Math.min(i, j));
    hi = Math.min(hi, Math.max(i, j));
    if (lo >= hi) return false;
  }
  return true;
}

type Step = { x: number; y: number; cost: number; prev?: Step };

// Sweep from the first attachment to the second. At each column the best
// path can keep its lane or change lanes along an unobstructed vertical run.
// A turn penalty keeps a small extra distance preferable to a zigzag.
function sweep(start: Point, end: Point, blocks: Rect[], top: number, bottom: number) {
  const lead = Math.min(10, (end.x - start.x) / 4);
  const left = start.x + lead,
    right = end.x - lead;
  const columns = sorted([
    left,
    right,
    ...blocks.flatMap((r) => [r.left, r.right]).filter((v) => v > left && v < right),
  ]);
  const ys = sorted([
    start.y,
    end.y,
    ...blocks.flatMap((r) => [r.top, r.bottom]).filter((y) => y >= top && y <= bottom),
  ]);
  let best = ys.map((y): Step | undefined => (y === start.y ? { x: start.x, y, cost: 0 } : undefined));
  let previous = start.x;
  for (const x of [...columns, end.x]) {
    const active = blocks.filter((r) => r.left < x && r.right > previous);
    const walls = active.filter((r) => r.right > x);
    const direct = best.map((state, i) =>
      state && !active.some((r) => r.top < ys[i] && ys[i] < r.bottom) ? state : undefined,
    );
    if (x === end.x) {
      let step = direct[ys.indexOf(end.y)];
      if (!step) return;
      const turns: Point[] = [];
      while (step?.prev) {
        turns.push({ x: step.x, y: step.y }, { x: step.x, y: step.prev.y });
        step = step.prev;
      }
      turns.reverse();
      // Center turns in open gaps instead of hugging the first possible wall.
      for (let i = 0; i < turns.length; i += 2) {
        const a = turns[i],
          b = turns[i + 1];
        let low = turns[i - 1]?.x ?? start.x,
          high = turns[i + 2]?.x ?? end.x;
        for (const r of blocks) {
          if (r.bottom <= Math.min(a.y, b.y) || r.top >= Math.max(a.y, b.y)) continue;
          if (r.right <= a.x) low = Math.max(low, r.right);
          if (r.left >= a.x) high = Math.min(high, r.left);
        }
        a.x = b.x = Math.min(right, Math.max(left, (low + high) / 2));
      }
      return turns;
    }
    best = direct.slice();
    // An open interval has one cheapest predecessor from each direction.
    // Always read from the previous column, never turn twice in place.
    for (const direction of [1, -1]) {
      let origin: Step | undefined;
      for (let k = 0; k < ys.length; k++) {
        const i = direction === 1 ? k : ys.length - 1 - k,
          y = ys[i];
        if (
          origin &&
          walls.some(
            (r) => r.top < Math.max(y, ys[i - direction]) && r.bottom > Math.min(y, ys[i - direction]),
          )
        )
          origin = undefined;
        const incoming = direct[i];
        if (origin) {
          const cost = origin.cost + Math.abs(y - origin.y) + 48;
          if (cost < (best[i]?.cost ?? Infinity)) best[i] = { x, y, cost, prev: origin };
        }
        if (incoming && (!origin || incoming.cost < origin.cost + Math.abs(y - origin.y))) origin = incoming;
      }
    }
    if (!best.some(Boolean)) return;
    previous = x;
  }
}

// A clear connector is left byte-for-byte unchanged. Reversing uses the same
// canonical sweep. Confined frames cannot silently route outside the slide.
export function detourFor(
  w: Shape,
  a: Shape,
  b: Shape,
  ends: Endpoints,
  samples: Point[],
  ids: ReadonlyMap<string, Shape>,
  index: Obstacles,
) {
  const pad = 20 + (w.weight ?? 2) / 2;
  const first = { x: ends.x, y: ends.y },
    last = { x: ends.tx, y: ends.ty };
  const project = (p: Point) => (ends.vertical ? { x: p.y, y: p.x } : p);
  const reverse = project(first).x > project(last).x;
  const start = project(reverse ? last : first),
    end = project(reverse ? first : last);
  const low = Math.min(start.y, end.y),
    high = Math.max(start.y, end.y);
  const area = { left: start.x - pad, right: end.x + pad, top: low - 320 - pad, bottom: high + 320 + pad };
  const orient = (r: Rect): Rect =>
    ends.vertical ? { left: r.top, right: r.bottom, top: r.left, bottom: r.right } : r;
  const source = ancestors(a, ids),
    target = ancestors(b, ids);
  const ignored = new Set([a.id, b.id, ...source.map((f) => f.id), ...target.map((f) => f.id)]);
  const frame = source.find((f) => target.some((t) => t.id === f.id));
  const page = a.page ?? firstSheet.id;
  const blocks: Rect[] = [];
  const path = samples.map(project);
  let blocked = false;
  for (const entry of index(orient(area))) {
    const s = entry.shape;
    if (ignored.has(s.id) || (s.page ?? firstSheet.id) !== page) continue;
    if (frame && !ancestors(s, ids).some((f) => f.id === frame.id)) continue;
    const box = orient(entry);
    // A background surrounding both nodes is not a wall.
    if (
      box.left <= start.x &&
      box.right >= end.x &&
      box.top <= low &&
      box.bottom >= high &&
      entry.shape.width >= a.width &&
      entry.shape.height >= a.height &&
      entry.shape.width >= b.width &&
      entry.shape.height >= b.height
    )
      continue;
    const rect = {
      left: box.left - pad,
      right: box.right + pad,
      top: box.top - pad,
      bottom: box.bottom + pad,
    };
    if (rect.left >= end.x || rect.right <= start.x) continue;
    blocks.push(rect);
    if (!blocked) blocked = path.some((p, i) => i > 0 && crosses(path[i - 1], p, rect));
  }
  if (!blocked) return;
  // Bound work for unusually dense corridors. The ordinary route remains editable.
  if (blocks.length > 64 || end.x - start.x < 12) return null;
  const floor = frame
    ? orient({ left: frame.x, right: frame.x + frame.width, top: frame.y, bottom: frame.y + frame.height })
    : area;
  let turns = sweep(
    start,
    end,
    blocks,
    Math.max(area.top, floor.top + pad),
    Math.min(area.bottom, floor.bottom - pad),
  );
  if (!turns?.length) {
    // A narrow passage may still fit the stroke. Keep the corner and arrow clearance.
    const tighter = blocks.map((r) => ({
      left: r.left + 10,
      right: r.right - 10,
      top: r.top + 10,
      bottom: r.bottom - 10,
    }));
    turns = sweep(
      start,
      end,
      tighter,
      Math.max(area.top, floor.top + pad - 10),
      Math.min(area.bottom, floor.bottom - pad + 10),
    );
    if (!turns?.length) return null;
  }
  return (reverse ? turns.reverse() : turns).map(project);
}
