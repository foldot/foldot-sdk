import {
  ancestors,
  descendants,
  firstSheet,
  maxBoardShapes,
  topicBranch,
  validate,
  type Shape,
} from './contract';
import { connectionProblem, type ConnectionRule } from './connections';
import type { Board } from './model';
import { copyShapes, projectScene, vector } from './scene';
import { canvasOverviewBounds } from './viewport';

export type CopyStep = { dx: number; dy: number; degrees?: number };
export type RepeatOptions = { count: number; rule?: ConnectionRule } & (
  ({ mode?: 'offset' } & CopyStep) | { mode: 'grid'; columns: number; columnGap: number; rowGap: number }
);
type Failure = { ok: false; reason: string };
const fail = (reason: string): Failure => ({ ok: false, reason });
const page = (s: Shape) => s.page ?? firstSheet.id;
const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const turnable = (s: Shape) => s.kind !== 'frame' && s.kind !== 'topic';

// Use document units, not pointer travel. A changed parent, partial move or
// resize invalidates the step instead of silently applying it to other layers.
export function copyStep(originals: readonly Shape[], copies: readonly Shape[]): CopyStep | undefined {
  if (!originals.length || originals.length !== copies.length) return;
  const dx = copies[0].x - originals[0].x,
    dy = copies[0].y - originals[0].y;
  const angle = copies[0].angle - originals[0].angle;
  if (![dx, dy, angle].every(Number.isFinite) || (same(dx, 0) && same(dy, 0) && same(angle, 0))) return;
  if (!same(angle, 0) && (copies.length !== 1 || !turnable(copies[0]))) return;
  for (const [i, s] of copies.entries()) {
    const old = originals[i];
    if (
      s.kind !== old.kind ||
      s.parent !== old.parent ||
      page(s) !== page(old) ||
      s.width !== old.width ||
      s.height !== old.height ||
      !same(s.x - old.x, dx) ||
      !same(s.y - old.y, dy) ||
      !same(s.angle - old.angle, angle)
    )
      return;
  }
  return { dx, dy, degrees: (angle * 180) / Math.PI };
}

export function copyFamily(items: readonly Shape[], selection: readonly string[]) {
  const family = topicBranch(items, descendants(items, selection));
  const layers = items.filter((s) => family.has(s.id) && s.kind !== 'wire' && s.kind !== 'comment');
  const members = new Set(layers.map((s) => s.id));
  const wires = items.filter(
    (w) => w.kind === 'wire' && !w.hidden && members.has(w.from!) && members.has(w.to!),
  );
  return [...layers, ...wires];
}

export function copyRoots(items: readonly Shape[]) {
  const ids = new Set(items.map((s) => s.id));
  return items.filter((s) => s.kind !== 'wire' && (!s.parent || !ids.has(s.parent)));
}

export function checkCopyRules(items: readonly Shape[], copies: readonly Shape[], rule?: ConnectionRule) {
  if (!rule) return;
  const wires = copies.filter((s) => s.kind === 'wire');
  if (!wires.length) return;
  const ids = new Map(copies.map((s) => [s.id, s]));
  const others = items.filter((w) => w.kind === 'wire' && page(w) === page(wires[0]));
  for (const edge of wires) {
    const problem = connectionProblem(rule, {
      routing: edge.routing ?? 'curve',
      dash: edge.dash ?? 'solid',
      label: edge.text || undefined,
      source: ids.get(edge.from!)!,
      target: ids.get(edge.to!)!,
      fromPort: edge.fromPort,
      toPort: edge.toPort,
      wires: others.concat(wires.filter((w) => w !== edge)),
    });
    if (problem) return problem;
  }
}

/** count excludes the original. Each set gets fresh IDs. Children stay in
 * parent coordinates and links inside a copy point to that copy's objects. */
export function planCopies(board: Board, selection: readonly string[], options: RepeatOptions) {
  const base = board.get();
  const byId = new Map(base.shapes.map((s) => [s.id, s]));
  const selected = selection.map((id) => byId.get(id));
  if (
    !selection.length ||
    new Set(selection).size !== selection.length ||
    selected.some((s) => !s || s.kind === 'wire' || s.kind === 'comment')
  )
    return fail('Select one or more available layers.');
  const originals = copyFamily(base.shapes, selection),
    roots = copyRoots(originals);
  const first = roots[0];
  if (
    !first ||
    roots.some(
      (s) =>
        page(s) !== page(first) ||
        s.parent !== first.parent ||
        s.layoutLink ||
        s.locked ||
        s.hidden ||
        ancestors(s, byId).some((a) => a.locked || a.hidden),
    )
  )
    return fail('Show and unlock the selection and choose layers in the same free layout.');
  const frame = first.parent ? byId.get(first.parent) : undefined;
  if (frame?.layout && frame.layout !== 'free') return fail('The parent frame controls these positions.');
  const { count, rule } = options;
  const available = Math.floor((maxBoardShapes - base.shapes.length) / originals.length);
  if (available < 1) return fail('The board has no room for this selection.');
  if (!Number.isInteger(count) || count < 1 || count > available)
    return fail('Enter a copy count from 1 to ' + available + '.');
  const grid = options.mode === 'grid';
  const canTurn = roots.length === 1 && turnable(first);
  const angle = grid ? 0 : ((options.degrees ?? 0) * Math.PI) / 180;
  if (grid) {
    if (
      !Number.isInteger(options.columns) ||
      options.columns < 1 ||
      options.columns > count + 1 ||
      ![options.columnGap, options.rowGap].every((n) => Number.isFinite(n) && n >= 0)
    )
      return fail('Check columns and enter nonnegative gaps.');
  } else {
    if (options.mode !== undefined && options.mode !== 'offset') return fail('Choose Offset or Grid.');
    if (![options.dx, options.dy, angle].every(Number.isFinite))
      return fail('Enter a horizontal offset, vertical offset and angle.');
    if (angle && !canTurn) return fail('Select a single object to repeat a rotation.');
    if (!options.dx && !options.dy && same(Math.sin(angle / 2), 0))
      return fail('Change the offset or rotation to separate the copies.');
  }
  const bounds = canvasOverviewBounds(roots);
  const created: Shape[] = [];
  const sets: string[][] = [];
  const rootIds = new Set(roots.map((s) => s.id));
  const z = base.shapes.reduce((max, s) => Math.max(max, s.z), Date.now()) + 1;
  for (let i = 1; i <= count; i++) {
    const dx = grid ? (i % options.columns) * (bounds.width + options.columnGap) : i * options.dx;
    const dy = grid ? Math.floor(i / options.columns) * (bounds.height + options.rowGap) : i * options.dy;
    const copies = copyShapes(originals, dx, dy);
    const next: string[] = [];
    for (const [j, s] of copies.entries()) {
      s.z = z + created.length;
      if (rootIds.has(originals[j].id)) {
        if (angle) s.angle = first.angle + i * angle;
        next.push(s.id);
      }
      created.push(s);
    }
    sets.push(next);
  }
  try {
    validate({ version: 1, title: base.title, shapes: created });
  } catch {
    return fail('The copies would exceed the board limits. Reduce the distance or count.');
  }
  const included = new Set([...rootIds, ...sets.flat()]);
  const extent = canvasOverviewBounds([...roots, ...created.filter((s) => included.has(s.id))]);
  const overflow =
    !!frame &&
    (extent.x < 0 ||
      extent.y < 0 ||
      extent.x + extent.width > frame.width ||
      extent.y + extent.height > frame.height);
  return {
    ok: true as const,
    count,
    canTurn,
    overflow,
    extent,
    sets,
    sources: roots.map((s) => s.id),
    objectCount: created.length,
    previewSVG() {
      // Only show the original group and proposed copies, in their shared
      // local coordinate system, even when nested several frames deep.
      const layers = [...originals, ...created].map((s) =>
        included.has(s.id) ? { ...s, parent: undefined } : s,
      );
      return vector(projectScene(layers)).svg;
    },
    apply() {
      const stale = () => fail('The board changed. Refresh before repeating.');
      if (board.get() !== base) return stale();
      const reason = checkCopyRules(base.shapes, created, rule);
      if (reason) return fail(reason);
      if (board.get() !== base) return stale();
      try {
        board.edit(created);
      } catch {
        return fail('Could not create the copies. Check the selection.');
      }
      return { ok: true as const };
    },
  };
}
