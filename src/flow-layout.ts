import { ancestors, firstSheet, validate, type Shape } from './contract';
import { diagramPaths } from './connector';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { canvasOverviewBounds, rotatedBounds, type CanvasViewport as Box } from './viewport';
import type { Board } from './model';

export type FlowLayoutOptions = {
  direction?: 'right' | 'down' | 'left' | 'up';
  /** Space between ranks and between siblings, in page units. */
  gap?: number;
  branchGap?: number;
  /** Translate the whole result to clear other objects. */
  findSpace?: boolean;
};
type Arc = { from: string; to: string };
type Failure = { ok: false; reason: string };
const fail = (reason: string): Failure => ({ ok: false, reason });
const page = (s: Shape) => s.page ?? firstSheet.id;
const center = (r: Box, axis: 'x' | 'y') => (axis === 'x' ? r.x + r.width / 2 : r.y + r.height / 2);
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// Ignore only DFS back edges for ranking. Keep the actual wires, including
// parallel links, untouched. Use an explicit stack even for long cycles.
function ranks(nodes: Shape[], arcs: Arc[]) {
  const children = new Map(nodes.map((s) => [s.id, new Set<string>()]));
  const roots = new Set(children.keys());
  for (const { from, to } of arcs) {
    if (from === to || !children.has(from) || !children.has(to)) continue;
    children.get(from)!.add(to);
    roots.delete(to);
  }
  const done = new Set<string>(),
    active = new Set<string>();
  const post: string[] = [];
  let returns = 0;
  for (const start of [...roots, ...children.keys()]) {
    if (done.has(start)) continue;
    const stack = [{ id: start, next: children.get(start)!.values() }];
    active.add(start);
    while (stack.length) {
      const { id, next } = stack[stack.length - 1];
      const dest = next.next();
      if (dest.done) {
        stack.pop();
        active.delete(id);
        done.add(id);
        post.push(id);
      } else if (active.has(dest.value)) {
        children.get(id)!.delete(dest.value);
        returns++;
      } else if (!done.has(dest.value)) {
        active.add(dest.value);
        stack.push({ id: dest.value, next: children.get(dest.value)!.values() });
      }
    }
  }
  const levels = new Map(nodes.map((s) => [s.id, 0]));
  const parents = new Map(nodes.map((s) => [s.id, new Set<string>()]));
  for (const id of post.reverse()) {
    for (const to of children.get(id)!) {
      levels.set(to, Math.max(levels.get(to)!, levels.get(id)! + 1));
      parents.get(to)!.add(id);
    }
  }
  const columns: Shape[][] = [];
  for (const node of nodes) (columns[levels.get(node.id)!] ??= []).push(node);
  return { columns, parents, returns };
}

export function layoutPositions(
  nodes: Shape[],
  arcs: Arc[],
  direction: NonNullable<FlowLayoutOptions['direction']>,
  gap: number,
  branchGap: number,
) {
  const horizontal = direction === 'right' || direction === 'left';
  const reverse = direction === 'left' || direction === 'up';
  const main = horizontal ? 'width' : 'height',
    cross = horizontal ? 'height' : 'width',
    axis = horizontal ? 'y' : 'x';
  if (!nodes.length) return { nodes: [], levels: 0, returns: 0 };
  const { columns, parents, returns } = ranks(nodes, arcs);
  const boxes = new Map(nodes.map((s) => [s.id, rotatedBounds(s)]));
  const order = new Map<string, number>();
  const remember = (column: Shape[]) => column.forEach((s, i) => order.set(s.id, (i + 0.5) / column.length));
  for (const column of columns) {
    column.sort((a, b) => center(a, axis) - center(b, axis) || byId(a.id, b.id));
    remember(column);
  }
  // Every score depends only on completed ranks. A reverse pass would
  // move earlier siblings after their children were placed, so running
  // Arrange again could unexpectedly swap branches with unequal depths.
  for (const column of columns) {
    if (column.length < 2) continue;
    const scores = new Map<string, number>();
    for (const node of column) {
      const neighbors = parents.get(node.id)!;
      let sum = 0;
      for (const id of neighbors) sum += order.get(id)!;
      scores.set(node.id, neighbors.size ? sum / neighbors.size : order.get(node.id)!);
    }
    column.sort((a, b) => scores.get(a.id)! - scores.get(b.id)!);
    remember(column);
  }
  const sizes = columns.map((column) => {
    let length = 0,
      span = 0;
    for (const node of column) {
      const b = boxes.get(node.id)!;
      length = Math.max(length, b[main]);
      span += b[cross];
    }
    return { length, span: span + (column.length - 1) * branchGap };
  });
  const total = sizes.reduce((a, b) => a + b.length, 0) + (sizes.length - 1) * gap;
  const extent = sizes.reduce((a, b) => Math.max(a, b.span), 0);
  const placed = new Map<string, Shape>();
  let start = 0;
  for (const [i, column] of columns.entries()) {
    const { length, span } = sizes[i];
    let row = (extent - span) / 2;
    const c = reverse ? total - start - length / 2 : start + length / 2;
    for (const s of column) {
      const b = boxes.get(s.id)!;
      const r = row + b[cross] / 2;
      placed.set(s.id, {
        ...s,
        x: (horizontal ? c : r) - s.width / 2,
        y: (horizontal ? r : c) - s.height / 2,
      });
      row += b[cross] + branchGap;
    }
    start += length + gap;
  }
  return { nodes: nodes.map((s) => placed.get(s.id)!), levels: columns.length, returns };
}

const intersects = (a: Box, b: Box) =>
  a.x < b.x + b.width - 1e-6 &&
  b.x < a.x + a.width - 1e-6 &&
  a.y < b.y + b.height - 1e-6 &&
  b.y < a.y + a.height - 1e-6;
const within = (b: Box, f: Box) =>
  b.x >= f.x - 1e-6 &&
  b.y >= f.y - 1e-6 &&
  b.x + b.width <= f.x + f.width + 1e-6 &&
  b.y + b.height <= f.y + f.height + 1e-6;
function translate<T extends Box>(b: T, dx: number, dy: number): T {
  return { ...b, x: b.x + dx, y: b.y + dy };
}

// Search for the nearest clear translation on each axis. A broad bounding
// box is deliberate here: keep space for the connecting lines too.
function clearOffset(box: Box, peers: Box[], frame?: Box) {
  const candidates: { x: number; y: number }[] = [];
  for (const axis of ['x', 'y'] as const) {
    const size = axis === 'x' ? 'width' : 'height';
    const across = axis === 'x' ? 'y' : 'x',
      span = axis === 'x' ? 'height' : 'width';
    const ranges = peers
      .filter((s) => s[across] < box[across] + box[span] + 12 && s[across] + s[span] + 12 > box[across])
      .map((s) => [s[axis] - box[axis] - box[size] - 12, s[axis] + s[size] + 12 - box[axis]])
      .sort((a, b) => a[0] - b[0]);
    let hi = 0,
      lo = 0;
    for (const [left, right] of ranges) if (left < hi) hi = Math.max(hi, right);
    for (const [left, right] of ranges.sort((a, b) => b[1] - a[1])) if (right > lo) lo = Math.min(lo, left);
    for (const delta of [hi, lo]) {
      const shift = axis === 'x' ? { x: delta, y: 0 } : { x: 0, y: delta };
      if (!frame || within(translate(box, shift.x, shift.y), frame)) candidates.push(shift);
    }
  }
  return candidates.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
}

export type FlowLayoutPlan = {
  ok: true;
  /** Proposed edits in the original coordinate system. */
  nodes: Shape[];
  levels: number;
  returns: number;
  bounds: Box;
  overlaps: string[];
  shifted: boolean;
  changed: number;
  previewSVG: () => string;
  apply: (options?: { allowOverlap?: boolean }) => { ok: true } | Failure;
};

export function planFlowLayout(
  board: Board,
  selection: readonly string[],
  options: FlowLayoutOptions = {},
): FlowLayoutPlan | Failure {
  const base = board.get(),
    selected = new Set(selection);
  const { direction = 'right', gap = 100, branchGap = 64, findSpace = false } = options;
  if (
    !['right', 'down', 'left', 'up'].includes(direction) ||
    ![gap, branchGap].every((n) => Number.isFinite(n) && n >= 0 && n <= 2000)
  )
    return fail('Choose a direction and gaps between 0 and 2,000.');
  const nodes = base.shapes.filter((s) => selected.has(s.id));
  if (nodes.length < 2 || nodes.length !== selected.size)
    return fail('Select at least two available layers.');
  const first = nodes[0];
  const items = base.shapes.filter((s) => page(s) === page(first) && s.kind !== 'comment');
  const ids = new Map(items.map((s) => [s.id, s]));
  const parent = first.parent ? ids.get(first.parent) : undefined;
  if (
    nodes.some(
      (s) =>
        s.kind === 'comment' ||
        s.kind === 'wire' ||
        s.kind === 'topic' ||
        page(s) !== page(first) ||
        s.parent !== first.parent,
    )
  )
    return fail('Choose steps in the same free layout.');
  if (parent?.layout && parent.layout !== 'free')
    return fail('This frame controls its children with auto layout.');
  if (
    nodes.some(
      (s) =>
        s.locked ||
        s.hidden ||
        s.group ||
        s.layoutLink ||
        s.storySlot ||
        ancestors(s, ids).some((f) => f.locked || f.hidden),
    )
  )
    return fail('Show and unlock the steps and their frames. Ungroup linked layers first.');
  const visible = (s: Shape) => !s.hidden && !ancestors(s, ids).some((f) => f.hidden);
  const links = items.filter((s) => s.kind === 'wire' && !s.hidden && s.from && s.to);
  const arcs: Arc[] = [];
  for (const s of [...nodes, ...links]) {
    const from = s.kind === 'wire' ? s.from! : s.id;
    if (s.to && selected.has(s.to) && selected.has(from)) arcs.push({ from, to: s.to });
  }
  const scene = projectScene(items.filter((s) => s.kind !== 'wire')).filter(visible);
  const world = new Map(scene.map((s) => [s.id, s]));
  const layout = layoutPositions(
    nodes.map((s) => world.get(s.id)!),
    arcs,
    direction,
    gap,
    branchGap,
  );
  const original = canvasOverviewBounds(nodes.map((s) => world.get(s.id)!));
  const box = canvasOverviewBounds(layout.nodes);
  const frame = parent ? world.get(parent.id) : undefined;
  if (frame && (box.width > frame.width + 1e-6 || box.height > frame.height + 1e-6))
    return fail('The layout needs more room in this frame. Reduce the gaps or change direction.');
  const x = center(original, 'x') - box.width / 2,
    y = center(original, 'y') - box.height / 2;
  const area = {
    ...box,
    x: frame ? Math.max(frame.x, Math.min(x, frame.x + frame.width - box.width)) : x,
    y: frame ? Math.max(frame.y, Math.min(y, frame.y + frame.height - box.height)) : y,
  };
  const peers = scene
    .filter((s) => s.parent === first.parent && !selected.has(s.id) && s.opacity !== 0)
    .map((s) => ({ id: s.id, ...rotatedBounds(s) }));
  const local = peers.filter((b) => intersects(area, b));
  let dx = area.x - box.x,
    dy = area.y - box.y;
  const boxes = layout.nodes.map((s) => translate(rotatedBounds(s), dx, dy));
  const overlaps = local.filter((b) => boxes.some((s) => intersects(b, s))).map((b) => b.id);
  let shifted = area.x !== x || area.y !== y;
  if (findSpace && overlaps.length) {
    const offset = clearOffset(area, peers, frame);
    if (!offset) return fail('No clear position fits this frame. Reduce the gaps or change direction.');
    dx += offset.x;
    dy += offset.y;
    shifted = true;
    overlaps.length = 0;
  }
  const next = layout.nodes.map((s) => translate(s, dx, dy));
  const edits = nodes.map((s, i) => {
    const at = next[i];
    const x = at.x - (frame?.x ?? 0),
      y = at.y - (frame?.y ?? 0);
    return Math.abs(s.x - x) < 1e-6 && Math.abs(s.y - y) < 1e-6 ? s : { ...s, x, y };
  });
  const changes = edits.filter((s, i) => s !== nodes[i]);
  try {
    validate({ version: 1, title: base.title, shapes: changes });
  } catch {
    return fail('This layout would exceed the board limits.');
  }
  const internal = links.filter((s) => selected.has(s.from!) && selected.has(s.to!));
  return {
    ok: true,
    nodes: structuredClone(edits),
    levels: layout.levels,
    returns: layout.returns,
    bounds: canvasOverviewBounds(next),
    overlaps: [...overlaps],
    shifted,
    changed: changes.length,
    previewSVG() {
      const updated = new Map(edits.map((s) => [s.id, s]));
      const projected = projectScene(
        items.filter((s) => s.kind !== 'wire').map((s) => updated.get(s.id) ?? s),
      ).filter(visible);
      const proposed = new Map(projected.map((s) => [s.id, s]));
      const neighbors = links.filter((s) => selected.has(s.from!) || selected.has(s.to!));
      const paths = diagramPaths(neighbors, proposed);
      const keep = new Set(internal.map((s) => s.id));
      for (const id of paths.keys()) if (!keep.has(id)) paths.delete(id);
      const chosen = projected.filter(
        (s) => selected.has(s.id) || ancestors(s, proposed).some((f) => selected.has(f.id)),
      );
      return renderVector([...chosen.map((s) => ({ ...s, parent: undefined })), ...internal], paths).svg;
    },
    apply({ allowOverlap = false } = {}) {
      if (board.get() !== base) return fail('The board changed. Refresh the preview before arranging.');
      if (overlaps.length && !allowOverlap) return fail('Resolve the overlap before arranging.');
      if (changes.length) {
        try {
          board.edit(changes);
        } catch {
          return fail('Could not apply this layout. Check the available space and try again.');
        }
      }
      return { ok: true };
    },
  };
}
