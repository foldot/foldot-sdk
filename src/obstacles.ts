import { ancestors, firstSheet, type Shape } from './contract';
import { rotatedBounds } from './viewport';
import type { Endpoints, Point } from './waypoints';

export type Rect = { left: number; right: number; top: number; bottom: number };
type Block = Rect & { shape: Shape };
export const intersects = (a: Rect, b: Rect) =>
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
  const nearby = rectIndex(blocks);
  return (area: Rect) => Array.from(nearby(area));
}

export function rectIndex<T extends Rect>(blocks: T[]) {
  blocks.sort((a, b) => a.left - b.left);
  const maxRight: number[] = [];
  for (const b of blocks) maxRight.push(Math.max(b.right, maxRight.at(-1) ?? -Infinity));
  return function* (area: Rect) {
    let lo = 0,
      hi = blocks.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (blocks[mid].left < area.right) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo - 1; i >= 0 && maxRight[i] > area.left; i--)
      if (intersects(area, blocks[i])) yield blocks[i];
  };
}
export type Obstacles = ReturnType<typeof obstacleIndex>;

export function crosses(a: Point, b: Point, r: Rect) {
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
function sweep(
  start: Point,
  end: Point,
  blocks: Rect[],
  top: number,
  bottom: number,
  lead = Math.min(10, (end.x - start.x) / 4),
) {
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
  for (const [k, x] of [...columns, end.x].entries()) {
    const active = blocks.filter((r) => r.left < x && r.right > previous);
    const walls = active.filter((r) => r.right > x);
    const direct = best.map((state, i) =>
      state && !active.some((r) => r.top < ys[i] && ys[i] < r.bottom) ? state : undefined,
    );
    if (k === columns.length) {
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

/** A card that already blocks this route should remain an obstacle when
 * dragged over the detour. Inserting it is still possible via the dialog. */
export function blocksRoute(shape: Shape, samples: Point[], weight?: number) {
  const box = rotatedBounds(shape);
  const pad = 20 + (weight ?? 2) / 2;
  const rect = {
    left: box.x - pad,
    top: box.y - pad,
    right: box.x + box.width + pad,
    bottom: box.y + box.height + pad,
  };
  return samples.some((p, i) => i > 0 && crosses(samples[i - 1], p, rect));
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
  const margin = ends.outgoing ? 320 + pad : pad;
  const area = {
    left: start.x - margin,
    right: end.x + margin,
    top: low - 320 - pad,
    bottom: high + 320 + pad,
  };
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
    if (!ends.outgoing && (rect.left >= end.x || rect.right <= start.x)) continue;
    blocks.push(rect);
    if (!blocked) blocked = path.some((p, i) => i > 0 && crosses(path[i - 1], p, rect));
  }
  if (ends.outgoing && ends.incoming) {
    const dx = last.x - first.x,
      dy = last.y - first.y;
    const facing =
      ends.outgoing.x * dx + ends.outgoing.y * dy > 0 && ends.incoming.x * dx + ends.incoming.y * dy < 0;
    if (!blocked && facing && w.routing !== 'elbow') return;
    if (blocks.length > 64) return null;
    return portTurns(
      first,
      last,
      ends.outgoing,
      ends.incoming,
      a,
      b,
      blocks.map(orient),
      frame,
      pad,
      w.routing === 'elbow',
    );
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

// A fixed side can face away from its peer. Exit both endpoint boxes first,
// then try the same forward search in both axes between the two lead points.
function portTurns(
  from: Point,
  to: Point,
  out: Point,
  into: Point,
  a: Shape,
  b: Shape,
  walls: Rect[],
  frame: Shape | undefined,
  clearance: number,
  elbow: boolean,
): Point[] | null | undefined {
  if (from.x > to.x || (from.x === to.x && from.y > to.y)) {
    const reverse = portTurns(to, from, into, out, b, a, walls, frame, clearance, elbow);
    return reverse ? reverse.reverse() : reverse;
  }
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const gap = Math.min(20, distance(from, to) / 6);
  const box = (s: Shape) => {
    const r = rotatedBounds(s);
    return { left: r.x - gap, top: r.y - gap, right: r.x + r.width + gap, bottom: r.y + r.height + gap };
  };
  const startBox = box(a),
    endBox = box(b);
  function exit(p: Point, normal: Point, r: Rect) {
    const n = elbow
      ? Math.abs(normal.x) >= Math.abs(normal.y)
        ? { x: Math.sign(normal.x), y: 0 }
        : { x: 0, y: Math.sign(normal.y) }
      : normal;
    if (n.x === 0) return { x: p.x, y: n.y > 0 ? r.bottom : r.top };
    if (n.y === 0) return { x: n.x > 0 ? r.right : r.left, y: p.y };
    const dx = n.x ? ((n.x > 0 ? r.right : r.left) - p.x) / n.x : Infinity;
    const dy = n.y ? ((n.y > 0 ? r.bottom : r.top) - p.y) / n.y : Infinity;
    const k = Math.max(0, Math.min(dx, dy)) + 0.000001;
    return { x: p.x + n.x * k, y: p.y + n.y * k };
  }
  const first = exit(from, out, startBox),
    last = exit(to, into, endBox);
  const limit = frame
    ? {
        left: frame.x + 4,
        top: frame.y + 4,
        right: frame.x + frame.width - 4,
        bottom: frame.y + frame.height - 4,
      }
    : undefined;
  if (
    limit &&
    [first, last].some((p) => p.x < limit.left || p.x > limit.right || p.y < limit.top || p.y > limit.bottom)
  )
    return null;
  if (walls.some((r) => crosses(from, first, r) || crosses(last, to, r))) return null;
  // In a row of equal cards the middle card's keep-out area extends
  // half a stroke beyond the leads. Try one common lane before adding
  // two tiny bends on each side of that card.
  if (
    out.x === into.x &&
    out.y === into.y &&
    ((out.x === 0 && first.y === last.y) || (out.y === 0 && first.x === last.x)) &&
    gap === 20 &&
    walls.some((r) => crosses(first, last, r))
  ) {
    const extend = (p: Point) => ({
      x: p.x + out.x * (clearance - gap),
      y: p.y + out.y * (clearance - gap),
    });
    const left = extend(first),
      right = extend(last);
    if (
      (!limit ||
        [left, right].every(
          (p) => p.x >= limit.left && p.x <= limit.right && p.y >= limit.top && p.y <= limit.bottom,
        )) &&
      !walls.some((r) => crosses(first, left, r) || crosses(left, right, r) || crosses(right, last, r))
    )
      return [left, right];
  }
  const obstacles = [startBox, endBox, ...walls];
  let best: Point[] | undefined,
    cost = Infinity;
  for (const vertical of [false, true]) {
    const project = (p: Point) => (vertical ? { x: p.y, y: p.x } : p);
    const flipped = project(first).x > project(last).x;
    const start = project(flipped ? last : first),
      end = project(flipped ? first : last);
    const blocks = vertical
      ? obstacles.map((r) => ({ left: r.top, top: r.left, right: r.bottom, bottom: r.right }))
      : obstacles;
    const low = limit ? (vertical ? limit.left : limit.top) : Math.min(start.y, end.y) - 320;
    const high = limit ? (vertical ? limit.right : limit.bottom) : Math.max(start.y, end.y) + 320;
    const turns = sweep(start, end, blocks, low, high, 0);
    if (!turns) continue;
    const route = [from, first, ...(flipped ? turns.reverse() : turns).map(project), last, to];
    const clean: Point[] = [];
    for (const p of route) {
      const q = clean.at(-1),
        r = clean.at(-2);
      if (q && q.x === p.x && q.y === p.y) continue;
      if (
        q &&
        r &&
        ((r.x === q.x && q.x === p.x) || (r.y === q.y && q.y === p.y)) &&
        Math.abs(distance(r, q) + distance(q, p) - distance(r, p)) < 1e-7
      )
        clean.pop();
      clean.push(p);
    }
    const score = clean.reduce((total, p, i) => (i ? total + distance(p, clean[i - 1]) + 24 : 0), 0);
    if (score < cost) {
      best = clean;
      cost = score;
    }
  }
  return !best ? null : best.length < 3 ? undefined : best.slice(1, -1);
}
